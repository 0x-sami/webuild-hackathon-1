import {
  completeForTask,
  probeOpenRouterModels,
  taskProviderConfigured,
} from "../_shared/llm.js";
import { assistantSystemPrompt, manualItemParseSystemPrompt, productInsightSystemPrompt, shoppingOptimizerSystemPrompt } from "../_shared/prompts.js";
import { lookupTopics } from "../_shared/webLookup.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function productInsightMessages(payload) {
  const locale = payload.locale?.trim() || "en";
  const userPayload = {
    locale,
    userContext: payload.userContext ?? { goals: payload.enabledGoals ?? [] },
    product: payload.product ?? null,
    ratingHints: payload.ratingHints ?? payload.rating ?? null,
    alternatives: payload.alternatives ?? null,
    uiAlreadyShows: payload.uiAlreadyShows ?? null,
  };

  return [
    { role: "system", content: productInsightSystemPrompt(locale) },
    { role: "user", content: JSON.stringify(userPayload) },
  ];
}

function normalizeLinkedProducts(linkedProducts, linkedProduct) {
  if (Array.isArray(linkedProducts) && linkedProducts.length > 0) {
    return linkedProducts;
  }
  if (linkedProduct) {
    return [linkedProduct];
  }
  return [];
}

function collectLookupTopics(linkedItems, lastUserMessage) {
  const topics = [];
  const message = lastUserMessage.toLowerCase();

  for (const linkedProduct of linkedItems) {
    if (!linkedProduct || typeof linkedProduct !== "object") continue;
    const linked = linkedProduct;
    const product = linked.product;
    const ingredients = typeof product?.ingredients === "string" ? product.ingredients : "";
    if (!ingredients.trim()) {
      topics.push(String(linked.name ?? product?.name ?? "").trim());
    }

    const additives = product?.additives;
    if (Array.isArray(additives)) {
      for (const additive of additives.slice(0, 2)) {
        if (additive && typeof additive === "object" && typeof additive.name === "string") {
          topics.push(String(additive.name));
        }
      }
    }
  }

  const additiveMatch = message.match(/\b(e\d{3,4}[a-z]?)\b/i);
  if (additiveMatch) topics.push(additiveMatch[1]);

  if (/\bwhat is\b/i.test(message)) {
    const tail = message.replace(/^.*\bwhat is\b/i, "").trim();
    if (tail.length > 2 && tail.length < 80) topics.push(tail);
  }

  return topics.filter(Boolean);
}

async function enrichAssistantContext(appContext, linkedItems, lastUserMessage) {
  const topics = collectLookupTopics(linkedItems, lastUserMessage);
  if (topics.length === 0) return appContext;

  const webReferences = await lookupTopics(topics, 3);
  if (webReferences.length === 0) return appContext;

  const base =
    appContext && typeof appContext === "object"
      ? { ...appContext }
      : {};

  return { ...base, webReferences };
}

async function assistantMessages(payload) {
  const locale = payload.locale?.trim() || "en";
  const history = (payload.messages ?? [])
    .filter((message) => message.role === "user" || message.role === "assistant")
    .map((message) => ({
      role: message.role,
      content: String(message.content ?? "").trim(),
    }))
    .filter((message) => message.content.length > 0)
    .slice(-20);

  const linkedItems = normalizeLinkedProducts(payload.linkedProducts, payload.linkedProduct);
  const legacyLinkedProduct =
    linkedItems.length > 0
      ? linkedItems
      : payload.product || payload.rating
        ? [
            {
              product: payload.product ?? null,
              rating: payload.rating ?? null,
            },
          ]
        : [];

  const lastUserMessage =
    [...history].reverse().find((message) => message.role === "user")?.content ?? "";

  if (history.length === 0) return null;

  const appContext = await enrichAssistantContext(
    payload.appContext ?? null,
    legacyLinkedProduct,
    lastUserMessage,
  );

  return [
    {
      role: "system",
      content: assistantSystemPrompt(
        locale,
        appContext,
        legacyLinkedProduct.length > 0 ? legacyLinkedProduct : null,
      ),
    },
    ...history,
  ];
}

function shoppingOptimizerMessages(payload) {
  const notes = payload.notes?.trim();
  if (!notes) return null;

  const locale = payload.locale?.trim() || "en";
  const userPayload = {
    locale,
    notes,
    modes: payload.modes ?? [],
    listItems: payload.listItems ?? [],
    enabledGoals: payload.enabledGoals ?? [],
    avoidIngredients: payload.avoidIngredients ?? [],
    dietaryProfiles: payload.dietaryProfiles ?? [],
  };

  return [
    { role: "system", content: shoppingOptimizerSystemPrompt(locale) },
    { role: "user", content: JSON.stringify(userPayload) },
  ];
}

function manualItemParseMessages(payload) {
  const itemName = payload.itemName?.trim();
  if (!itemName) return null;

  const locale = payload.locale?.trim() || "en";
  return [
    { role: "system", content: manualItemParseSystemPrompt(locale) },
    { role: "user", content: JSON.stringify({ locale, itemName }) },
  ];
}

async function resolveMessages(payload) {
  if (payload.task === "product_insight") {
    return productInsightMessages(payload);
  }
  if (payload.task === "assistant") {
    return assistantMessages(payload);
  }
  if (payload.task === "shopping_optimizer") {
    return shoppingOptimizerMessages(payload);
  }
  if (payload.task === "manual_item_parse") {
    return manualItemParseMessages(payload);
  }
  return null;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return json(405, { error: "method_not_allowed" });
  }

  const keys = {
    openrouter: Deno.env.get("OPENROUTER_API_KEY") ?? "",
  };

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json(400, { error: "invalid_json" });
  }

  if (!payload.task) {
    return json(400, { error: "invalid_task" });
  }

  if (payload.task === "model_status") {
    if (!keys.openrouter?.trim()) {
      return json(503, { error: "ai_not_configured" });
    }
    const status = await probeOpenRouterModels(keys.openrouter);
    return json(200, {
      models: status.models,
      rateLimit: status.rateLimit,
      key: status.key,
    });
  }

  if (!taskProviderConfigured(payload.task, keys)) {
    return json(503, { error: "ai_not_configured" });
  }

  if (
    payload.task !== "product_insight" &&
    payload.task !== "assistant" &&
    payload.task !== "shopping_optimizer" &&
    payload.task !== "manual_item_parse"
  ) {
    return json(400, { error: "invalid_task" });
  }

  const messages = await resolveMessages(payload);
  if (!messages) {
    return json(400, { error: "invalid_messages" });
  }

  try {
    const result = await completeForTask(payload.task, messages, keys);
    return json(200, {
      text: result.text,
      provider: result.provider,
      model: result.model,
      usedFallback: result.usedFallback,
      usage: result.usage,
      task: payload.task,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "ai_completion_failed";
    return json(502, { error: message });
  }
});

