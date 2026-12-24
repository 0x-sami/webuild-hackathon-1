import { randomUUID } from "node:crypto";
import { fail, rateLimit, readJson, sendError, sendJson } from "./http.js";
import { loadJson, saveJson } from "./store.js";

const BASE = "/api/community/";
const ROOM = /^(global|(poster|community|idea):[\w-]{1,64})$/;
const MAX_TEXT = 500;
const MAX_PER_ROOM = 500;
const MAX_TOTAL = 20_000;
const MAX_STREAMS = 1000;
const MAX_STREAMS_EACH = 12;
const SAVE_DELAY_MS = 200;
const HEARTBEAT_MS = 25_000;

// The communities (the first one is "global") and the thread under each poster and club idea. All are rooms of messages: people read a
// room as a live stream (server-sent events) and write to it with small POST requests. Everything here
// needs a login, and the server decides who a message is from.
export function createCommunity({ file, auth }) {
  const messages = new Map(loadJson(file, { messages: [] }).messages.map((message) => [message.id, message]));
  const streams = new Set();
  const checkRate = rateLimit(20, 10_000);
  let saveTimer = null;

  const inRoom = (room) => [...messages.values()].filter((message) => message.room === room);
  // Names and photos are looked up when read, so a new photo or setting also applies to old messages.
  const withPerson = (message) => ({ ...message, ...auth.person(message.author) });

  const save = () => {
    clearTimeout(saveTimer);
    saveTimer = null;
    saveJson(file, { version: 1, messages: [...messages.values()] });
  };
  const saveSoon = () => {
    saveTimer ??= setTimeout(() => {
      try {
        save();
      } catch (error) {
        console.error(`Community messages could not be saved: ${error.message}`);
      }
    }, SAVE_DELAY_MS);
  };

  const write = (response, event, data) => response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  const publish = (room, event, data) => {
    for (const stream of streams) if (stream.room === room) write(stream.response, event, data);
  };
  // Someone with two tabs open counts once.
  const online = (room) => new Set([...streams].filter((stream) => stream.room === room).map(({ user }) => user)).size;

  const erase = (message) => {
    const ids = inRoom(message.room).filter(({ id, parent }) => id === message.id || parent === message.id).map(({ id }) => id);
    ids.forEach((id) => messages.delete(id));
    publish(message.room, "remove", ids);
  };

  auth.on("change", (person) => { for (const { response } of streams) write(response, "person", person); });
  auth.on("remove", (author, { messages: erasing }) => {
    // Streams opened by a session that no longer exists stop too.
    for (const stream of streams) if (stream.user === author && !auth.userOf(stream.request)) stream.response.end();
    if (!erasing) return;
    for (const message of messages.values()) {
      if (message.author === author) {
        if (messages.has(message.id)) erase(message);
      } else if (message.likes.includes(author)) {
        message.likes = message.likes.filter((other) => other !== author);
        if (messages.has(message.id)) publish(message.room, "change", withPerson(message));
      }
    }
    save();
  });

  const actions = {
    messages(user, { room, text, parent }) {
      if (typeof room !== "string" || !ROOM.test(room)) throw fail(400, "invalid_room");
      const clean = typeof text === "string" ? text.trim() : "";
      if (!clean || clean.length > MAX_TEXT) throw fail(400, "invalid_text");
      const message = { id: randomUUID(), room, author: user.id, name: user.login, text: clean, at: Date.now(), likes: [] };
      if (parent !== undefined) {
        const target = messages.get(parent);
        if (target?.room !== room) throw fail(404, "not_found");
        // Threads are one level deep: answering a reply adds to the same thread.
        message.parent = target.parent ?? target.id;
      }
      if (messages.size >= MAX_TOTAL) throw fail(503, "full");
      messages.set(message.id, message);
      publish(room, "add", withPerson(message));
      const all = inRoom(room);
      if (all.length > MAX_PER_ROOM) erase(all.find((other) => !other.parent));
      return withPerson(message);
    },

    likes(user, { id, liked }) {
      const message = messages.get(id);
      if (!message) throw fail(404, "not_found");
      const others = message.likes.filter((other) => other !== user.id);
      message.likes = liked === true ? [...others, user.id] : others;
      publish(message.room, "change", withPerson(message));
      return withPerson(message);
    },

    remove(user, { id }) {
      const message = messages.get(id);
      if (!message) throw fail(404, "not_found");
      if (message.author !== user.id) throw fail(403, "not_yours");
      erase(message);
      return {};
    },
  };

  const openStream = (user, request, response, room) => {
    if (!ROOM.test(room ?? "")) throw fail(400, "invalid_room");
    const own = [...streams].filter((stream) => stream.user === user.id).length;
    if (streams.size >= MAX_STREAMS || own >= MAX_STREAMS_EACH) throw fail(503, "full");
    response.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    });
    const stream = { room, request, response, user: user.id };
    streams.add(stream);
    write(response, "init", inRoom(room).map(withPerson));
    publish(room, "online", online(room));
    response.on("close", () => {
      streams.delete(stream);
      publish(room, "online", online(room));
    });
  };

  const heartbeat = setInterval(() => {
    for (const { request, response } of streams) {
      if (auth.userOf(request)) response.write(": still here\n\n");
      else response.end();
    }
  }, HEARTBEAT_MS);
  heartbeat.unref();

  return {
    async handle(request, response, next) {
      const url = new URL(request.url ?? "/", "http://localhost");
      if (!url.pathname.startsWith(BASE)) return next();
      try {
        const user = auth.requireUser(request);
        const name = url.pathname.slice(BASE.length);
        if (name === "stream" && request.method === "GET") return openStream(user, request, response, url.searchParams.get("room"));
        if (!Object.hasOwn(actions, name)) throw fail(404, "not_found");
        if (request.method !== "POST") throw fail(405, "method_not_allowed");
        checkRate(user.id);
        const result = actions[name](user, await readJson(request));
        saveSoon();
        sendJson(response, 200, result);
      } catch (error) {
        sendError(response, error);
      }
    },
    close() {
      clearInterval(heartbeat);
      if (saveTimer) save();
      for (const { response } of streams) response.end();
    },
  };
}
