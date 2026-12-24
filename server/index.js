import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
import { createApp } from "./app.js";

// Serves the built site (`npm run build`) and its server side on one address.
const SITE = resolve("dist");
const TYPES = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".jpg": "image/jpeg",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const TEXT = new Set([".css", ".html", ".js", ".json", ".svg"]);
const SECURITY = {
  "Content-Security-Policy": "frame-ancestors 'none'",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Content-Type-Options": "nosniff",
};
const compress = promisify(gzip);

const app = createApp({ env: process.env });
console.info(`Logging in returns to ${app.redirects.join(" or ")}. The 42 app must list exactly the same.`);
if (!app.configured) console.warn("Only admins can log in yet: set FORTYTWO_UID and FORTYTWO_SECRET.");
if (process.env.RAILWAY_ENVIRONMENT_NAME && !process.env.RAILWAY_VOLUME_MOUNT_PATH && !process.env.CLUBHUB_DATA) {
  console.warn("No volume is attached: accounts and messages will be lost on every deploy.");
}

// The site never changes while the server runs, so each file is read and compressed once.
const files = new Map();
async function load(file) {
  const body = await readFile(file);
  return { body, zipped: TEXT.has(extname(file)) ? await compress(body) : null };
}

async function serveFile(request, response) {
  try {
    const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const file = resolve(SITE, `.${path === "/" ? "/index.html" : path}`);
    if (!file.startsWith(SITE + sep)) throw new Error("outside the site");
    const { body, zipped } = files.get(file) ?? await load(file);
    files.set(file, { body, zipped });
    const small = zipped && /\bgzip\b/.test(request.headers["accept-encoding"] ?? "");
    response.writeHead(200, {
      ...SECURITY,
      "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
      "Cache-Control": path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
      ...(zipped ? { Vary: "Accept-Encoding" } : {}),
      ...(small ? { "Content-Encoding": "gzip" } : {}),
    });
    response.end(small ? zipped : body);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain" });
    response.end("Not found");
  }
}

const port = Number(process.env.PORT ?? 5173);
const host = process.env.HOST ?? "127.0.0.1";
createServer((request, response) => {
  if (request.url === "/health") return response.writeHead(200, { "Content-Type": "text/plain" }).end("ok");
  app.handle(request, response, () => serveFile(request, response));
}).listen(port, host, () => console.info(`ClubHub is running on http://${host}:${port}`));

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    app.close();
    process.exit(0);
  });
}
