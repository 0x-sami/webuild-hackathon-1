const MAX_ACTIONS = 5;
const MAX_TEXT_LENGTH = 8000;
const MAX_ACTION_VALUE_LENGTH = 160;
const MAX_WIDGETS = 2;
const MAX_WIDGET_ITEMS = 5;

// Each widget's payload is one list; field values are the maximum text lengths.
const WIDGET_SCHEMAS = {
  club_list: {
    list: "clubs",
    fields: { title: 160, description: 300, details: 1500 },
  },
  event_list: {
    list: "events",
    fields: {
      title: 160,
      description: 300,
      date: 80,
      time: 80,
      location: 160,
      clubName: 160,
      details: 1500,
    },
  },
};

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

function validateWidget(widget, contextText) {
  if (widget?.type !== "widget" || !Object.hasOwn(WIDGET_SCHEMAS, widget.name)) return null;
  const { list, fields } = WIDGET_SCHEMAS[widget.name];
  const items = widget.payload?.[list];
  if (!Array.isArray(items)) return null;

  const cleanItems = items
    .map((item) => {
      const clean = {};
      for (const [field, maxLength] of Object.entries(fields)) {
        const value = typeof item?.[field] === "string" ? item[field].trim() : "";
        if (value) clean[field] = value.slice(0, maxLength);
      }
      return clean;
    })
    // Drop clubs and events the model made up: titles must come from the supplied context.
    .filter(({ title }) =>
      title && contextText.includes(JSON.stringify(title).slice(1, -1).toLowerCase()))
    .slice(0, MAX_WIDGET_ITEMS);
  return cleanItems.length > 0
    ? { type: "widget", name: widget.name, payload: { [list]: cleanItems } }
    : null;
}

// Recovers the answer when the model's JSON was cut off or is otherwise invalid.
function salvageText(raw) {
  const match = raw.match(/"assistantText"\s*:\s*("(?:[^"\\]|\\.)*")/);
  if (!match) return raw;
  try {
    return JSON.parse(match[1].replace(/\r?\n/g, "\\n"));
  } catch {
    return raw;
  }
}

function removeWidgetBlocks(value) {
  return value
    .replace(/```(?:serne-widget|widget)[\s\S]*?```/gi, "")
    .replace(/<\/?think>/gi, "")
    .trim();
}

export function parseAssistantOutput(rawOutput, context = {}) {
  const raw = typeof rawOutput === "string" ? rawOutput.trim() : "";
  let parsed;
  try {
    // Models sometimes add fences or prose around the JSON object.
    const start = raw.search(/\{\s*"assistantText"/);
    parsed = JSON.parse(raw.slice(Math.max(start, 0), raw.lastIndexOf("}") + 1));
  } catch {
    parsed = null;
  }

  const text =
    parsed && typeof parsed.assistantText === "string"
      ? parsed.assistantText
      : salvageText(raw);
  const actions = Array.isArray(parsed?.actions)
    ? parsed.actions.slice(0, MAX_ACTIONS).map(validateAction).filter(Boolean)
    : [];
  const contextText = JSON.stringify(context).toLowerCase();
  const widgets = Array.isArray(parsed?.widgets)
    ? parsed.widgets
      .map((widget) => validateWidget(widget, contextText))
      .filter(Boolean)
      .slice(0, MAX_WIDGETS)
    : [];
  // Clients send this text back as history, where an empty message is invalid.
  const assistantText =
    removeWidgetBlocks(text).slice(0, MAX_TEXT_LENGTH) ||
    (widgets.length > 0 ? "Here is what I found." : "");
  return { assistantText, actions, widgets };
}
