import { cleanWidgets } from "./response.js";

const MAX_MESSAGES = 40;
const MAX_USER_LENGTH = 4000;
// Lea's own answers come back as history, so everything she may write has to fit.
export const MAX_ANSWER_LENGTH = 8000;
const MAX_HISTORY_LENGTH = 60_000;
const MAX_CONTEXT_LENGTH = 600_000;
const CONTEXT_FIELDS = ["now", "clubs", "events", "communities", "user"];

function invalid(code = "invalid_request") {
  const error = new Error(code);
  error.statusCode = 400;
  return error;
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

// Lists are null when the app could not load them, which is not the same as there being none.
function validateContext(context) {
  if (context === undefined) return {};
  if (!isObject(context) || JSON.stringify(context).length > MAX_CONTEXT_LENGTH) throw invalid("invalid_context");
  for (const [key, value] of Object.entries(context)) {
    if (!CONTEXT_FIELDS.includes(key)) throw invalid("invalid_context");
    if (key === "now" && typeof value !== "string") throw invalid("invalid_context");
    if (key === "user" && !isObject(value)) throw invalid("invalid_context");
    if (["clubs", "events", "communities"].includes(key) && value !== null) {
      if (!Array.isArray(value) || !value.every((item) => isObject(item) && typeof item.id === "string")) {
        throw invalid("invalid_context");
      }
    }
  }
  return context;
}

export function validateChatRequest(value) {
  if (!isObject(value) || value.version !== 2) throw invalid();
  const { messages } = value;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) {
    throw invalid("invalid_messages");
  }
  const context = validateContext(value.context);

  let totalLength = 0;
  const cleanMessages = messages.map((message) => {
    if (!["user", "assistant"].includes(message?.role) || typeof message.content !== "string") {
      throw invalid("invalid_messages");
    }
    const content = message.content.trim();
    const max = message.role === "user" ? MAX_USER_LENGTH : MAX_ANSWER_LENGTH;
    if (!content || content.length > max) throw invalid("invalid_messages");
    totalLength += content.length;
    if (totalLength > MAX_HISTORY_LENGTH) throw invalid("invalid_messages");
    return message.role === "user"
      ? { role: "user", content }
      : { role: "assistant", content, widgets: cleanWidgets(message.widgets, context) };
  });

  if (cleanMessages.at(-1).role !== "user") throw invalid("invalid_messages");
  return { version: 2, messages: cleanMessages, context };
}
