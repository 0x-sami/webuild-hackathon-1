const MAX_TEXT_LENGTH = 8000;
const MAX_LABEL_LENGTH = 40;
const MAX_WIDGETS = 6;

// Screens a button can open. Those with a list also need the id of something in it.
const DESTINATIONS = {
  discover: null,
  events: null,
  clubs: null,
  communities: null,
  tickets: null,
  space: null,
  profile: null,
  settings: null,
  dashboard: null,
  event: "events",
  club: "clubs",
  community: "communities",
};

const nullable = (schema) => ({ anyOf: [schema, { type: "null" }] });

// What the model must answer with. Strict schemas need every field to be present, hence the nulls.
export const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    // Written first and never shown: looking the facts up before answering keeps the answer honest.
    facts: { type: "string", description: "Notes to yourself: the exact entries and fields that answer this, and which are null or missing." },
    assistantText: { type: "string", description: "The answer, in simple Markdown." },
    widgets: {
      type: "array",
      description: "Cards and buttons shown below the answer. Empty when none help.",
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["event", "club", "button"] },
          id: { ...nullable({ type: "string" }), description: "An id copied exactly from the reference data." },
          destination: { ...nullable({ type: "string", enum: Object.keys(DESTINATIONS) }), description: "Buttons only: the screen to open." },
          label: { ...nullable({ type: "string" }), description: "Buttons only: a few words." },
        },
        required: ["type", "id", "destination", "label"],
        additionalProperties: false,
      },
    },
  },
  required: ["facts", "assistantText", "widgets"],
  additionalProperties: false,
};

function cleanWidget(widget, context) {
  const known = (list, id) => Array.isArray(context[list]) && context[list].some((item) => item.id === id);
  if (widget?.type === "event" || widget?.type === "club") {
    return known(`${widget.type}s`, widget.id) ? { type: widget.type, id: widget.id } : null;
  }
  if (widget?.type !== "button" || !Object.hasOwn(DESTINATIONS, widget.destination ?? "")) return null;
  const label = typeof widget.label === "string" ? widget.label.trim().slice(0, MAX_LABEL_LENGTH) : "";
  if (!label || (widget.destination === "dashboard" && context.user?.admin !== true)) return null;
  // Admins run a club instead of joining one, so they have no My Space.
  if (widget.destination === "space" && context.user?.admin === true) return null;
  const list = DESTINATIONS[widget.destination];
  if (!list) return { type: "button", destination: widget.destination, label };
  return known(list, widget.id) ? { type: "button", destination: widget.destination, id: widget.id, label } : null;
}

// Keeps the widgets that point at something real. They only carry ids: the app shows its own data, so
// a card can never contain a date or place the model made up.
export function cleanWidgets(widgets, context = {}) {
  const seen = new Set();
  return (Array.isArray(widgets) ? widgets : [])
    .map((widget) => cleanWidget(widget, context))
    .filter((widget) => {
      const key = widget && `${widget.type} ${widget.destination} ${widget.id}`;
      if (!widget || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_WIDGETS);
}

// Returns null when the model did not answer with the JSON it was asked for.
export function parseAssistantOutput(rawOutput, context = {}) {
  const raw = typeof rawOutput === "string" ? rawOutput : "";
  // Some models still put a fence or a sentence around the object.
  const start = raw.search(/\{\s*"(facts|assistantText|widgets)"/);
  let parsed;
  try {
    parsed = JSON.parse(raw.slice(start, raw.lastIndexOf("}") + 1));
  } catch {
    return null;
  }
  if (typeof parsed?.assistantText !== "string") return null;
  const widgets = cleanWidgets(parsed.widgets, context);
  // Clients send this text back as history, where an empty message is invalid.
  const assistantText = parsed.assistantText.trim().slice(0, MAX_TEXT_LENGTH) || (widgets.length > 0 ? "Here is what I found." : "");
  return assistantText ? { assistantText, widgets } : null;
}
