import { clubSummary as posterSummary } from "./lib/posters";

const CHAT_ENDPOINT =
  import.meta.env.VITE_ASSISTANT_API_URL || "/api/v1/chat";

// The API accepts at most 20 turns; an odd count keeps the window starting on a user turn.
const MAX_HISTORY_TURNS = 19;

async function optionalIntegrationValue(integration, methodName) {
  const method = integration?.[methodName];
  if (typeof method !== "function") return undefined;
  return method.call(integration);
}

export async function sendAssistantMessage(messages, { signal } = {}) {
  const integration = window.clubhubAssistant;
  const accessToken = await optionalIntegrationValue(integration, "getAccessToken");
  // Without an upstream summary, Lea is told about the clubs and events on the posters.
  const clubSummary = (await optionalIntegrationValue(integration, "getClubSummary")) || posterSummary() || undefined;
  const userData = await optionalIntegrationValue(integration, "getAssistantUserData");
  const context = {};
  if (typeof clubSummary === "string") context.clubSummary = clubSummary;
  if (userData !== undefined) context.userData = userData;

  const headers = { "Content-Type": "application/json" };
  if (typeof accessToken === "string" && accessToken.trim()) {
    headers.Authorization = `Bearer ${accessToken.trim()}`;
  }

  let response;
  try {
    response = await fetch(CHAT_ENDPOINT, {
      method: "POST",
      signal,
      headers,
      body: JSON.stringify({
        version: 1,
        messages: messages.slice(-MAX_HISTORY_TURNS),
        ...(Object.keys(context).length > 0 ? { context } : {}),
      }),
    });
  } catch {
    throw new Error("Could not reach Lea. Check your connection and try again.");
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("Lea returned an unreadable response. Please try again.");
  }
  if (!response.ok) {
    const messagesByError = {
      unauthorized: "Please sign in again to chat with Lea.",
      too_fast: "That's a lot of questions. Give Lea a few minutes.",
      ai_not_configured: "Lea is not configured yet. Please try again later.",
      origin_not_allowed: "This app is not allowed to use the Lea service.",
    };
    throw new Error(messagesByError[result?.error] ?? "Lea could not respond. Please try again.");
  }
  if (typeof result?.assistantText !== "string" || !Array.isArray(result.actions)) {
    throw new Error("Lea returned an invalid response. Please try again.");
  }
  return { ...result, widgets: Array.isArray(result.widgets) ? result.widgets : [] };
}
