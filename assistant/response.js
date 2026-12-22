const MAX_ACTIONS = 5;
const MAX_TEXT_LENGTH = 8000;
const MAX_ACTION_VALUE_LENGTH = 160;

function shortString(value) {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized && normalized.length <= MAX_ACTION_VALUE_LENGTH ? normalized : null;
}

function validateAction(action) {
  if (!action || typeof action !== "object" || Array.isArray(action)) return null;
  if (
    action.type === "navigate" &&
    ["clubs", "events"].includes(action.destination)
  ) {
    return { type: "navigate", destination: action.destination };
  }
  if (
    action.type === "find" &&
    ["clubs", "events"].includes(action.entity) &&
    shortString(action.query)
  ) {
    return { type: "find", entity: action.entity, query: shortString(action.query) };
  }
  if (action.type === "join_club" && shortString(action.clubName)) {
    return { type: "join_club", clubName: shortString(action.clubName) };
  }
  if (action.type === "register_event" && shortString(action.eventName)) {
    return { type: "register_event", eventName: shortString(action.eventName) };
  }
  return null;
}

function removeWidgetBlocks(value) {
  return value
    .replace(/```(?:serne-widget|widget)[\s\S]*?```/gi, "")
    .replace(/<\/?think>/gi, "")
    .trim();
}

export function parseAssistantOutput(rawOutput) {
  const raw = typeof rawOutput === "string" ? rawOutput.trim() : "";
  let parsed;
  try {
    const unfenced = raw.replace(/^```(?:json)?\s*|\s*```$/gi, "");
    parsed = JSON.parse(unfenced);
  } catch {
    parsed = null;
  }

  const text =
    parsed && typeof parsed.assistantText === "string"
      ? parsed.assistantText
      : raw;
  const assistantText = removeWidgetBlocks(text).slice(0, MAX_TEXT_LENGTH);
  const actions = Array.isArray(parsed?.actions)
    ? parsed.actions.slice(0, MAX_ACTIONS).map(validateAction).filter(Boolean)
    : [];
  return { assistantText, actions };
}
