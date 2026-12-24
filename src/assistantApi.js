const CHAT_ENDPOINT =
  import.meta.env.VITE_ASSISTANT_API_URL || "/api/v1/chat";

// The API accepts 40 turns and 60,000 characters. Beyond that the oldest are left out.
const MAX_TURNS = 40;
const MAX_CHARACTERS = 60_000;

const ERRORS = {
  unauthorized: "Please sign in again to chat with Lea.",
  too_fast: "That's a lot of questions. Give Lea a few minutes.",
  ai_not_configured: "Lea is not configured yet. Please try again later.",
  origin_not_allowed: "This app is not allowed to use the Lea service.",
  ai_completion_failed: "Lea couldn't come up with an answer. Please try again.",
};

function recent(messages) {
  let left = MAX_CHARACTERS;
  let start = messages.length;
  while (start > 0 && messages.length - start < MAX_TURNS && messages[start - 1].content.length <= left) {
    start -= 1;
    left -= messages[start].content.length;
  }
  return messages.slice(start);
}

// `messages` are { role, content, widgets } turns ending with the question; `context` is from lib/lea.js.
export async function sendAssistantMessage(messages, { context, signal } = {}) {
  const accessToken = await window.clubhubAssistant?.getAccessToken?.();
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
      body: JSON.stringify({ version: 2, messages: recent(messages), context }),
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
    throw new Error(ERRORS[result?.error] ?? "Lea could not respond. Please try again.");
  }
  if (typeof result?.assistantText !== "string" || !Array.isArray(result.widgets)) {
    throw new Error("Lea returned an invalid response. Please try again.");
  }
  return result;
}
