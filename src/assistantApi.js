const CHAT_ENDPOINT =
  import.meta.env.VITE_ASSISTANT_API_URL || "http://localhost:8787/api/v1/chat";

async function optionalIntegrationValue(integration, methodName) {
  const method = integration?.[methodName];
  if (typeof method !== "function") return undefined;
  return method.call(integration);
}

export async function sendAssistantMessage(messages) {
  const integration = window.clubhubAssistant;
  const accessToken = await optionalIntegrationValue(integration, "getAccessToken");
  const clubSummary = await optionalIntegrationValue(integration, "getClubSummary");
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
      headers,
      body: JSON.stringify({
        version: 1,
        messages,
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
      ai_not_configured: "Lea is not configured yet. Please try again later.",
      origin_not_allowed: "This app is not allowed to use the Lea service.",
    };
    throw new Error(messagesByError[result?.error] ?? "Lea could not respond. Please try again.");
  }
  if (typeof result?.assistantText !== "string" || !Array.isArray(result.actions)) {
    throw new Error("Lea returned an invalid response. Please try again.");
  }
  return result;
}

export async function askLea(messages) {
  const result = await sendAssistantMessage(messages);
  return result.assistantText;
}
