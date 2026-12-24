import { withRetry } from "./lib/retry";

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

// Longer than the service ever takes. By then the connection was lost without the browser noticing.
const TIMEOUT_MS = 90_000;

// Failures that may be gone a moment later, so the question is sent again before anyone hears of them.
const temporary = (message, connection = !navigator.onLine) => Object.assign(new Error(message), { temporary: true, connection });
const unreachable = () => temporary("Could not reach Lea. Check your connection and try again.", true);

// Stops a request as soon as the browser goes offline, since its answer can no longer arrive.
function whileOnline(signal) {
  const lost = new AbortController();
  const stop = () => lost.abort();
  window.addEventListener("offline", stop);
  return {
    signal: AbortSignal.any([lost.signal, AbortSignal.timeout(TIMEOUT_MS), ...(signal ? [signal] : [])]),
    done: () => window.removeEventListener("offline", stop),
  };
}

function recent(messages) {
  let left = MAX_CHARACTERS;
  let start = messages.length;
  while (start > 0 && messages.length - start < MAX_TURNS && messages[start - 1].content.length <= left) {
    start -= 1;
    left -= messages[start].content.length;
  }
  return messages.slice(start);
}

// `messages` are { role, content, widgets } turns ending with the question; `getContext` gives the data from
// lib/lea.js, fresh for every try. `onRetry` hears "connection" or "service" each time the question will be sent again.
export const sendAssistantMessage = (messages, { getContext, signal, onRetry } = {}) =>
  withRetry(() => ask(messages, { getContext, signal }), { signal, onRetry });

async function ask(messages, { getContext, signal }) {
  const context = await getContext?.();
  const accessToken = await window.clubhubAssistant?.getAccessToken?.();
  const headers = { "Content-Type": "application/json" };
  if (typeof accessToken === "string" && accessToken.trim()) {
    headers.Authorization = `Bearer ${accessToken.trim()}`;
  }

  const online = whileOnline(signal);
  let response;
  let result;
  try {
    response = await fetch(CHAT_ENDPOINT, {
      method: "POST",
      signal: online.signal,
      headers,
      body: JSON.stringify({ version: 2, messages: recent(messages), context }),
    });
    result = await response.json();
  } catch (error) {
    throw error instanceof SyntaxError ? temporary("Lea returned an unreadable response. Please try again.") : unreachable();
  } finally {
    online.done();
  }
  if (!response.ok) {
    // The server is there, but has no connection of its own.
    if (result?.error === "ai_unreachable") throw unreachable();
    const message = ERRORS[result?.error] ?? "Lea could not respond. Please try again.";
    // Being logged out, over the limit or not configured does not pass by asking again.
    const passing = response.status >= 500 && result?.error !== "ai_not_configured";
    throw passing ? temporary(message) : new Error(message);
  }
  if (typeof result?.assistantText !== "string" || !Array.isArray(result.widgets)) {
    throw temporary("Lea returned an invalid response. Please try again.");
  }
  return result;
}
