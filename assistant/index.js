import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { authenticateRequest, validateAuthConfiguration } from "./auth.js";
import { validateChatRequest } from "./contracts.js";
import { completeChat, isProviderConfigured } from "./llm.js";
import { buildChatMessages } from "./prompts.js";
import { parseAssistantOutput } from "./response.js";

const MAX_BODY_BYTES = 1024 * 1024;
const MAX_ATTEMPTS = 2;
const CHAT_PATH = "/api/v1/chat";

function jsonResponse(response, status, body, corsHeaders = {}) {
  response.writeHead(status, {
    ...corsHeaders,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(body));
}

function allowedOrigins(env) {
  return (env.ASSISTANT_ALLOWED_ORIGINS ?? "http://localhost:5173,http://127.0.0.1:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function getCorsHeaders(request, env) {
  const origin = request.headers.origin;
  const configuredOrigins = allowedOrigins(env);
  if (!origin) return {};
  if (!configuredOrigins.includes(origin)) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

async function readJsonBody(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > MAX_BODY_BYTES) {
      const error = new Error("request_too_large");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("invalid_json");
    error.statusCode = 400;
    throw error;
  }
}

function publicError(status, error) {
  return { error };
}

export function createAssistantServer({
  env = process.env,
  complete = completeChat,
  authenticate = authenticateRequest,
} = {}) {
  validateAuthConfiguration(env);

  return createServer(async (request, response) => {
    const corsHeaders = getCorsHeaders(request, env);
    if (corsHeaders === null) {
      jsonResponse(response, 403, publicError(403, "origin_not_allowed"));
      return;
    }

    if (request.method === "OPTIONS") {
      response.writeHead(204, corsHeaders ?? {});
      response.end();
      return;
    }

    const requestUrl = new URL(request.url ?? "/", "http://localhost");
    if (requestUrl.pathname !== CHAT_PATH) {
      jsonResponse(response, 404, publicError(404, "not_found"), corsHeaders ?? {});
      return;
    }
    if (request.method !== "POST") {
      jsonResponse(response, 405, publicError(405, "method_not_allowed"), corsHeaders ?? {});
      return;
    }
    if (!request.headers["content-type"]?.toLowerCase().startsWith("application/json")) {
      jsonResponse(response, 415, publicError(415, "unsupported_media_type"), corsHeaders ?? {});
      return;
    }

    try {
      const user = await authenticate(request, env);
      if (!user) {
        jsonResponse(response, 401, publicError(401, "unauthorized"), corsHeaders ?? {});
        return;
      }

      const payload = validateChatRequest(await readJsonBody(request));
      if (!isProviderConfigured(env)) {
        jsonResponse(response, 503, publicError(503, "ai_not_configured"), corsHeaders ?? {});
        return;
      }

      const messages = buildChatMessages(payload);
      let answer = null;
      for (let attempt = 0; !answer && attempt < MAX_ATTEMPTS; attempt += 1) {
        answer = parseAssistantOutput(await complete(messages, env), payload.context);
      }
      // Anything that is not the agreed JSON is an error, never shown as if it were an answer.
      if (!answer) throw new Error("openrouter_invalid_output");
      jsonResponse(response, 200, { version: 2, ...answer }, corsHeaders ?? {});
    } catch (error) {
      const providerFailure =
        typeof error?.message === "string" && error.message.startsWith("openrouter_");
      // Nothing was asked, so the browser can keep trying until this works.
      const unreachable = error?.message === "openrouter_network_error";
      const status = Number.isInteger(error?.statusCode)
        ? error.statusCode
        : unreachable
          ? 504
          : providerFailure
            ? 502
            : 500;
      const knownErrors = new Set([
        "invalid_json",
        "request_too_large",
        "invalid_request",
        "invalid_messages",
        "invalid_context",
      ]);
      const errorCode = knownErrors.has(error?.message)
        ? error.message
        : unreachable
          ? "ai_unreachable"
          : providerFailure
            ? "ai_completion_failed"
            : "assistant_unavailable";
      jsonResponse(response, status, publicError(status, errorCode), corsHeaders ?? {});
    }
  });
}

export function startAssistantServer(env = process.env) {
  const server = createAssistantServer({ env });
  const port = Number(env.ASSISTANT_PORT ?? 8787);
  const host = env.ASSISTANT_HOST ?? "127.0.0.1";
  server.listen(port, host, () => {
    console.info(`SPARK assistant listening on http://${host}:${port}`);
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startAssistantServer();
}
