const MAX_BODY_BYTES = 16 * 1024;

export function fail(status, code) {
  const error = new Error(code);
  error.statusCode = status;
  return error;
}

export function sendJson(response, status, body, headers = {}) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  response.end(JSON.stringify(body));
}

export function sendError(response, error) {
  if (!error.statusCode) console.error(error);
  sendJson(response, error.statusCode ?? 500, { error: error.statusCode ? error.message : "unavailable" });
}

export async function readBody(request, max) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > max) throw fail(413, "request_too_large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// Only JSON is accepted, which also keeps other websites from posting on a visitor's behalf: browsers
// ask first before sending JSON to another site, and that question is never answered.
export async function readJson(request) {
  if (!request.headers["content-type"]?.toLowerCase().startsWith("application/json")) {
    throw fail(415, "unsupported_media_type");
  }
  const bytes = await readBody(request, MAX_BODY_BYTES);
  try {
    const body = JSON.parse(bytes.toString("utf8"));
    if (body && typeof body === "object") return body;
  } catch { /* reported below */ }
  throw fail(400, "invalid_json");
}

// Returns a check that throws once someone has done something `limit` times within `windowMs`. The check
// returns a function that takes that one time back.
export function rateLimit(limit, windowMs) {
  const recent = new Map();
  return (key) => {
    const now = Date.now();
    for (const [other, times] of recent) if (times.at(-1) < now - windowMs) recent.delete(other);
    const times = (recent.get(key) ?? []).filter((time) => time > now - windowMs);
    if (times.length >= limit) throw fail(429, "too_fast");
    recent.set(key, [...times, now]);
    return () => {
      const counted = recent.get(key) ?? [];
      const at = counted.indexOf(now);
      const left = counted.filter((_, i) => i !== at);
      if (left.length > 0) recent.set(key, left);
      else recent.delete(key);
    };
  };
}
