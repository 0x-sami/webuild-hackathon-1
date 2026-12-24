import { RESPONSE_SCHEMA } from "./response.js";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "deepseek/deepseek-chat";

function configuredModels(env) {
  const primary = env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL;
  const fallbacks = (env.OPENROUTER_FALLBACK_MODELS ?? "")
    .split(",")
    .map((model) => model.trim())
    .filter(Boolean);
  return primary ? [primary, ...fallbacks.filter((model) => model !== primary)] : [];
}

export function isProviderConfigured(env) {
  return Boolean(env.OPENROUTER_API_KEY?.trim() && configuredModels(env).length);
}

export async function completeChat(messages, env, fetchImpl = fetch) {
  const apiKey = env.OPENROUTER_API_KEY?.trim();
  const models = configuredModels(env);
  if (!apiKey || models.length === 0) {
    throw new Error("openrouter_not_configured");
  }

  let response;
  try {
    response = await fetchImpl(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: models[0],
        ...(models.length > 1 ? { models } : {}),
        messages,
        // Only providers that can hold the model to the schema are used.
        response_format: { type: "json_schema", json_schema: { name: "lea_answer", strict: true, schema: RESPONSE_SCHEMA } },
        provider: { require_parameters: true },
        temperature: 0.2,
        max_tokens: 2500,
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    throw new Error(error?.name === "TimeoutError" ? "openrouter_timeout" : "openrouter_network_error");
  }

  if (!response.ok) throw new Error(`openrouter_http_${response.status}`);

  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error("openrouter_invalid_response");
  }

  const content = body?.choices?.[0]?.message?.content;
  const text = Array.isArray(content)
    ? content
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("")
      .trim()
    : typeof content === "string"
      ? content.trim()
      : "";
  if (!text) {
    throw new Error("openrouter_empty_response");
  }
  return text;
}

export { configuredModels };
