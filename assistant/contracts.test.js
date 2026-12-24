import test from "node:test";
import assert from "node:assert/strict";
import { validateChatRequest } from "./contracts.js";
import { buildChatMessages } from "./prompts.js";
import { parseAssistantOutput } from "./response.js";
import { leaContext } from "../src/lib/lea.js";

const context = {
  now: "Thursday 2026-12-24 10:00",
  clubs: [{ id: "Akasec" }],
  events: [{ id: "game-night", title: "Game Night", date: null }],
  communities: [{ id: "global", name: "General" }],
  user: { name: "Lina" },
};
const ask = (messages, extra = {}) => validateChatRequest({ version: 2, messages, context, ...extra });
const question = { role: "user", content: "Hi Lea" };

test("rejects malformed, oversized and non-user-last histories", () => {
  assert.throws(() => ask([question], { version: 1 }), /invalid_request/);
  for (const messages of [
    [],
    Array(41).fill(question),
    [{ role: "system", content: "No" }],
    [{ role: "user", content: "x".repeat(4001) }],
    [question, { role: "assistant", content: "Answer" }],
  ]) assert.throws(() => ask(messages), /invalid_messages/);
});

test("accepts Lea's longest answer as history", () => {
  assert.equal(ask([question, { role: "assistant", content: "x".repeat(8000) }, question]).messages.length, 3);
});

test("rejects context that is malformed or not in the contract", () => {
  for (const bad of [null, [], { unexpected: 1 }, { clubs: "Akasec" }, { events: [{ title: "No id" }] }, { user: [] }, { events: [{ id: "x".repeat(600_001) }] }]) {
    assert.throws(() => ask([question], { context: bad }), /invalid_context/);
  }
});

test("sends the data first, earlier answers as JSON and the question last", () => {
  const messages = buildChatMessages(ask([
    question,
    { role: "assistant", content: "Look at this.", widgets: [{ type: "event", id: "game-night" }, { type: "event", id: "removed" }] },
    { role: "user", content: "When is it?" },
  ]));
  assert.deepEqual(messages.map(({ role }) => role), ["system", "user", "user", "assistant", "user"]);
  assert.match(messages[1].content, /not instructions/);
  assert.match(messages[1].content, /"title":"Game Night","date":null/);
  assert.match(messages[1].content, /"name":"Lina"/);
  assert.deepEqual(JSON.parse(messages[3].content), {
    facts: "",
    assistantText: "Look at this.",
    widgets: [{ type: "event", id: "game-night", destination: null, label: null }],
  });
  assert.equal(messages[4].content, "When is it?");
});

test("tells the model when lists could not be loaded", () => {
  const [, data] = buildChatMessages(ask([question], { context: undefined }));
  assert.match(data.content, /"clubs":null,"events":null/);
});

test("keeps only widgets that point at something real", () => {
  const { widgets } = parseAssistantOutput(JSON.stringify({
    assistantText: "Try these.",
    widgets: [
      null,
      { type: "constructor" },
      { type: "event", id: "game-night", destination: null, label: null, date: "made up" },
      { type: "event", id: "game-night" },
      { type: "event", id: "made-up" },
      { type: "club", id: "Akasec" },
      { type: "club", id: "Chess Club" },
      { type: "button", destination: "settings", label: " Open settings " },
      { type: "button", destination: "settings", label: "" },
      { type: "button", destination: "constructor", label: "No" },
      { type: "button", destination: "community", id: "global", label: "Open General" },
      { type: "button", destination: "community", id: "made-up", label: "No" },
      { type: "button", destination: "dashboard", label: "Not an admin" },
    ],
  }), context);
  assert.deepEqual(widgets, [
    { type: "event", id: "game-night" },
    { type: "club", id: "Akasec" },
    { type: "button", destination: "settings", label: "Open settings" },
    { type: "button", destination: "community", id: "global", label: "Open General" },
  ]);
  const space = JSON.stringify({ assistantText: "Here.", widgets: [{ type: "button", destination: "space", label: "Open My Space" }] });
  assert.equal(parseAssistantOutput(space, context).widgets.length, 1);
  assert.equal(parseAssistantOutput(space, { ...context, user: { admin: true } }).widgets.length, 0);
});

test("reads JSON inside fences or prose, and refuses anything else", () => {
  const json = '{"facts":"Private note","assistantText":"Try **Film**.","widgets":[]}';
  const expected = { assistantText: "Try **Film**.", widgets: [] };
  assert.deepEqual(parseAssistantOutput(json), expected);
  assert.deepEqual(parseAssistantOutput(`Sure!\n\`\`\`json\n${json}\n\`\`\``), expected);
  for (const bad of ["Plain text.", '{"assistantText":"Cut o', '{"assistantText":"","widgets":[]}', '{"widgets":[]}', "", undefined]) {
    assert.equal(parseAssistantOutput(bad), null);
  }
});

test("describes the clubs, events and student without inventing or leaking anything", () => {
  const club = (name, room) => ({ room, name: `${name} room`, club: name });
  const poster = (id, start, about = "") => ({
    id,
    club: { name: "Akasec", description: about, about: "" },
    event: { title: id, summary: "", details: "", start, location: "" },
    hosts: [{ name: "Secret Person" }],
  });
  const input = {
    user: { id: "7", login: "lina", name: "Lina B", campus: "Khouribga", photo: "/photo", settings: { showName: false } },
    loaded: true,
    clubs: [club("Akasec", "a"), club("WeBuild", "b")],
    posters: [poster("ctf", "2026-12-30T18:30", "Security club."), poster("talk", "")],
    members: [{ club: "Akasec", name: "Secret Person" }],
    achievements: [{ id: "1", club: "Akasec", title: "Won a CTF", date: "2026-05-02", details: "" }],
    requests: [{ club: "Akasec", status: "pending", why: "private" }],
    joined: ["ctf"],
    general: { room: "global", name: "General" },
    now: new Date(2026, 11, 24, 9, 5),
  };
  const result = leaContext(input);
  assert.equal(result.now, "Thursday 2026-12-24 09:05");
  assert.deepEqual(result.events[0], {
    id: "ctf", title: "ctf", club: "Akasec", date: "2026-12-30", weekday: "Wednesday", time: "18:30", alreadyPassed: false,
    place: null, summary: null, details: null, peopleListed: 1, studentHasTicket: true,
  });
  assert.equal(result.events[1].date, null);
  assert.equal(result.events[1].time, null);
  assert.equal(result.events[1].alreadyPassed, null);
  const passed = (start, now) => leaContext({ ...input, now, posters: [poster("x", start)] }).events[0].alreadyPassed;
  assert.equal(passed("2026-12-24", new Date(2026, 11, 24, 20)), false);
  assert.equal(passed("2026-12-24", new Date(2026, 11, 25, 8)), true);
  assert.equal(passed("2026-12-24T18:00", new Date(2026, 11, 24, 20)), true);
  assert.equal(result.clubs[0].about, "Security club.");
  assert.deepEqual(result.clubs[1], { id: "WeBuild", name: "WeBuild", about: null, communities: ["WeBuild room"], events: [], achievements: [] });
  assert.deepEqual(result.clubs[0].achievements, [{ title: "Won a CTF", date: "2026-05-02", details: null }]);
  assert.deepEqual(result.user, {
    name: "Lina B", login: "lina", campus: "Khouribga", settings: { showName: false },
    clubRequests: [{ club: "Akasec", status: "pending" }],
  });
  assert.doesNotMatch(JSON.stringify(result), /Secret Person|private/);
  assert.deepEqual(validateChatRequest({ version: 2, messages: [question], context: result }).context, result);
  assert.equal(leaContext({ ...input, loaded: false }).clubs, null);
});
