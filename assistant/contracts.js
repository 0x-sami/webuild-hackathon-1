const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_HISTORY_LENGTH = 20000;
const MAX_SUMMARY_LENGTH = 6000;
const MAX_USER_DATA_BYTES = 8000;
const MAX_CONTEXT_DEPTH = 5;

function invalid(code = "invalid_request") {
  const error = new Error(code);
  error.statusCode = 400;
  return error;
}

function assertJsonValue(value, depth = 0, counters = { bytes: 0, keys: 0 }) {
  if (depth > MAX_CONTEXT_DEPTH) throw invalid("invalid_context");
  if (value === null || typeof value === "boolean" || typeof value === "number") return counters;
  if (typeof value === "string") {
    counters.bytes += Buffer.byteLength(value, "utf8");
    if (counters.bytes > MAX_USER_DATA_BYTES) throw invalid("invalid_context");
    return counters;
  }
  if (Array.isArray(value)) {
    for (const item of value) assertJsonValue(item, depth + 1, counters);
    return counters;
  }
  if (typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) {
    throw invalid("invalid_context");
  }

  for (const [key, nestedValue] of Object.entries(value)) {
    counters.keys += 1;
    if (
      counters.keys > 100 ||
      key === "__proto__" ||
      key === "constructor" ||
      key === "prototype"
    ) {
      throw invalid("invalid_context");
    }
    counters.bytes += Buffer.byteLength(key, "utf8");
    assertJsonValue(nestedValue, depth + 1, counters);
  }
  if (counters.bytes > MAX_USER_DATA_BYTES) throw invalid("invalid_context");
  return counters;
}

export function validateChatRequest(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || value.version !== 1) {
    throw invalid();
  }
  const { messages, context } = value;
  if (
    !Array.isArray(messages) ||
    messages.length === 0 ||
    messages.length > MAX_MESSAGES
  ) {
    throw invalid("invalid_messages");
  }

  let totalLength = 0;
  const cleanMessages = messages.map((message) => {
    if (
      !message ||
      typeof message !== "object" ||
      !["user", "assistant"].includes(message.role) ||
      typeof message.content !== "string"
    ) {
      throw invalid("invalid_messages");
    }
    const content = message.content.trim();
    if (!content || content.length > MAX_MESSAGE_LENGTH) throw invalid("invalid_messages");
    totalLength += content.length;
    if (totalLength > MAX_HISTORY_LENGTH) throw invalid("invalid_messages");
    return { role: message.role, content };
  });

  if (cleanMessages.at(-1).role !== "user") throw invalid("invalid_messages");
  if (context !== undefined && (!context || typeof context !== "object" || Array.isArray(context))) {
    throw invalid("invalid_context");
  }

  const cleanContext = {};
  if (context?.clubSummary !== undefined) {
    if (
      typeof context.clubSummary !== "string" ||
      context.clubSummary.length > MAX_SUMMARY_LENGTH
    ) {
      throw invalid("invalid_context");
    }
    cleanContext.clubSummary = context.clubSummary.trim();
  }
  if (context?.userData !== undefined) {
    assertJsonValue(context.userData);
    cleanContext.userData = context.userData;
  }
  if (context) {
    for (const key of Object.keys(context)) {
      if (!["clubSummary", "userData"].includes(key)) throw invalid("invalid_context");
    }
  }

  return { version: 1, messages: cleanMessages, context: cleanContext };
}
