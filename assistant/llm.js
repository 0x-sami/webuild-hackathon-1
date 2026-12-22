import { OPENROUTER_MODEL_CHAIN } from "./aiModels.js";

const PAID_OR_UNAVAILABLE =
  /no longer free|not (?:a )?free model|requires credits|insufficient credits|payment required|purchase credits|negative credit|model.*not found|does not exist|only available to paid|must purchase|no longer offered/i;

const TRANSIENT =
  /rate.?limit|overloaded|temporarily unavailable|capacity|timeout|unreachable|quota exceeded|retry in \d|provider returned error/i;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function httpStatusFromError(message) {
  const match = message.match(/^openrouter_http_(\d+)$/);
  return match ? Number(match[1]) : null;
}

function isTransientProbeError(status, message) {
  if (message === "openrouter_empty_response" || message === "openrouter_network_error") {
    return true;
  }
  if (status === 408 || status === 429 || (status != null && status >= 500)) return true;
  return TRANSIENT.test(message);
}

function extractMessageContent(content) {
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";

  return content
    .map((part) => {
      if (!part || typeof part !== "object") return "";
      if (typeof part.text === "string") return part.text;
      if (typeof part.content === "string") return part.content;
      return "";
    })
    .join("")
    .trim();
}

function extractReasoningText(message) {
  const parts = [];

  if (typeof message.reasoning === "string") {
    parts.push(message.reasoning);
  }

  if (Array.isArray(message.reasoning_details)) {
    for (const detail of message.reasoning_details) {
      if (!detail || typeof detail !== "object") continue;
      if (typeof detail.text === "string") parts.push(detail.text);
    }
  }

  return parts.filter(Boolean).join("\n").trim();
}

function extractOpenRouterMessageText(body) {
  const choice = body?.choices?.[0];
  const message = choice?.message;
  if (!message) return "";

  const content = extractMessageContent(message.content);
  if (content) {
    return sanitizeLlmText(content);
  }

  // Some providers only populate reasoning fields; never merge both or users see chain-of-thought.
  return sanitizeLlmText(extractReasoningText(message));
}

function parseRateLimit(headers) {
  const remaining = Number(headers.get("x-ratelimit-remaining"));
  const limit = Number(headers.get("x-ratelimit-limit"));
  return {
    requestsRemaining: Number.isFinite(remaining) ? remaining : undefined,
    requestsLimit: Number.isFinite(limit) ? limit : undefined,
  };
}

async function postOpenRouterChat(payload, apiKey) {
  let response;
  try {
    response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://serne.app",
        "X-Title": "Serne",
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error("openrouter_network_error");
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorBody = body?.error;
    const message =
      typeof errorBody?.message === "string"
        ? errorBody.message
        : `openrouter_http_${response.status}`;
    throw new Error(message);
  }

  return { body, rateLimit: parseRateLimit(response.headers) };
}

function extractUsage(body) {
  const usage = body?.usage;
  if (!usage || typeof usage !== "object") return undefined;
  const inputTokens = Number(usage.prompt_tokens ?? 0);
  const outputTokens = Number(usage.completion_tokens ?? 0);
  const totalTokens = Number(usage.total_tokens ?? inputTokens + outputTokens);
  if (!Number.isFinite(inputTokens) && !Number.isFinite(outputTokens)) return undefined;
  return {
    inputTokens: Number.isFinite(inputTokens) ? inputTokens : 0,
    outputTokens: Number.isFinite(outputTokens) ? outputTokens : 0,
    totalTokens: Number.isFinite(totalTokens) ? totalTokens : 0,
  };
}

function resolveUsedModel(body, models) {
  const used = typeof body.model === "string" ? body.model : models[0];
  const index = models.findIndex(
    (model) =>
      model === used ||
      model.replace(/:free$/, "") === used.replace(/:free$/, ""),
  );
  return {
    model: used,
    usedFallback: index > 0,
  };
}

async function openrouterComplete(model, messages, apiKey, options = {}) {
  const { body, rateLimit } = await postOpenRouterChat(
    {
      model,
      messages,
      temperature: options.probe ? 0 : 0.35,
      max_tokens: options.maxTokens ?? (options.probe ? 32 : 4096),
    },
    apiKey,
  );

  const text = extractOpenRouterMessageText(body);
  if (!text) {
    throw new Error("openrouter_empty_response");
  }
  return { text, rateLimit };
}

/**
 * OpenRouter model routing — see:
 * https://openrouter.ai/docs/guides/routing/model-fallbacks
 *
 * Pass the primary model plus the full ordered chain in `models`. OpenRouter
 * automatically tries the next model on provider errors, rate limits, etc.
 */
async function openrouterCompleteWithFallback(models, messages, apiKey) {
  const { body } = await postOpenRouterChat(
    {
      model: models[0],
      models: [...models],
      messages,
      temperature: 0.35,
      max_tokens: 4096,
    },
    apiKey,
  );

  const text = extractOpenRouterMessageText(body);
  if (!text) {
    throw new Error("openrouter_empty_response");
  }

  const { model, usedFallback } = resolveUsedModel(body, models);
  return { text, model, usedFallback, usage: extractUsage(body) };
}

const THINK_TAG_BLOCK = new RegExp(`<${"think"}>[\\s\\S]*?<\\/${"think"}>`, "gi");
const REDACTED_THINKING_BLOCK = new RegExp(
  "<think>[\\s\\S]*?<\\/redacted_thinking>",
  "gi",
);

export function sanitizeLlmText(text) {
  return text.replace(THINK_TAG_BLOCK, "").replace(REDACTED_THINKING_BLOCK, "").trim();
}

export function taskProviderConfigured(_task, keys) {
  return Boolean(keys.openrouter?.trim());
}

export async function completeForTask(_task, messages, keys) {
  const apiKey = keys.openrouter?.trim() ?? "";
  if (!apiKey) {
    throw new Error("openrouter_not_configured");
  }

  const models = OPENROUTER_MODEL_CHAIN;
  const result = await openrouterCompleteWithFallback(models, messages, apiKey);
  return {
    text: result.text,
    provider: "openrouter",
    model: result.model,
    usedFallback: result.usedFallback,
    usage: result.usage,
  };
}

function classifyProbeFailure(status, message) {
  if (status === 402 || PAID_OR_UNAVAILABLE.test(message)) return "not_free";
  return "unavailable";
}

async function probeSingleModel(model, apiKey) {
  const probeMessages = [
    { role: "user", content: "Reply with the single word OK." },
  ];

  let lastMessage = "openrouter_request_failed";

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { rateLimit } = await openrouterComplete(model, probeMessages, apiKey, {
        probe: true,
        maxTokens: 32,
      });
      return { entry: { model, status: "available" }, rateLimit };
    } catch (error) {
      const message = error instanceof Error ? error.message : "openrouter_request_failed";
      lastMessage = message;
      const status = httpStatusFromError(message);

      if (attempt < 2 && isTransientProbeError(status, message)) {
        await sleep(900 * (attempt + 1));
        continue;
      }

      return {
        entry: {
          model,
          status: classifyProbeFailure(status, message),
          detail: message.slice(0, 240),
        },
        rateLimit: {},
      };
    }
  }

  const status = httpStatusFromError(lastMessage);
  return {
    entry: {
      model,
      status: classifyProbeFailure(status, lastMessage),
      detail: lastMessage.slice(0, 240),
    },
    rateLimit: {},
  };
}

export async function probeOpenRouterModels(apiKey) {
  if (!apiKey.trim()) {
    return {
      models: OPENROUTER_MODEL_CHAIN.map((model) => ({
        model,
        status: "not_configured",
      })),
      rateLimit: {},
    };
  }

  const models = [];
  let rateLimit = {};
  for (const model of OPENROUTER_MODEL_CHAIN) {
    const result = await probeSingleModel(model, apiKey);
    models.push(result.entry);
    if (result.rateLimit.requestsRemaining != null || result.rateLimit.requestsLimit != null) {
      rateLimit = result.rateLimit;
    }
  }

  const key = await fetchOpenRouterKeyInfo(apiKey);
  return { models, rateLimit, key };
}

export async function fetchOpenRouterKeyInfo(apiKey) {
  if (!apiKey.trim()) return undefined;
  try {
    const response = await fetch("https://openrouter.ai/api/v1/key", {
      method: "GET",
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!response.ok) return undefined;
    const payload = await response.json().catch(() => ({}));
    const data = payload.data;
    if (!data || typeof data !== "object") return undefined;

    const toNumberOrNull = (value) =>
      typeof value === "number" && Number.isFinite(value) ? value : null;

    return {
      isFreeTier: Boolean(data.is_free_tier),
      usage: typeof data.usage === "number" ? data.usage : 0,
      usageDaily: typeof data.usage_daily === "number" ? data.usage_daily : undefined,
      limit: toNumberOrNull(data.limit),
      limitRemaining: toNumberOrNull(data.limit_remaining),
    };
  } catch {
    return undefined;
  }
}

export function aiProvidersConfigured(keys) {
  return Boolean(keys.openrouter?.trim());
}

