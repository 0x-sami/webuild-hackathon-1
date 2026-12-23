import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createApp } from "./app.js";
import { startFake42 } from "./fake42.js";

const UID = "u-test-0123456789abcdef";
const SECRET = "s-test-0123456789abcdef";

async function start(t, { data = mkdtempSync(join(tmpdir(), "clubhub-")), extra = {} } = {}) {
  const fake = await startFake42({ uid: UID, secret: SECRET });
  let app;
  const server = createServer((request, response) => app.handle(request, response, () => response.writeHead(404).end("site")));
  await new Promise((done) => server.listen(0, "localhost", done));
  const base = `http://localhost:${server.address().port}`;
  const env = { CLUBHUB_DATA: data, FORTYTWO_UID: UID, FORTYTWO_SECRET: SECRET, FORTYTWO_API_URL: fake.url, FORTYTWO_REDIRECT_URI: `${base}/api/auth/callback/42`, ...extra };
  app = createApp({ env });
  t.after(() => {
    app.close();
    fake.close();
    server.closeAllConnections();
    server.close();
    rmSync(data, { recursive: true, force: true });
  });

  // A browser: keeps cookies and does not follow redirects by itself.
  const browser = () => {
    const jar = new Map();
    const go = async (path, options = {}) => {
      const response = await fetch(new URL(path, base), { redirect: "manual", ...options, headers: { cookie: [...jar].map((pair) => pair.join("=")).join("; "), ...options.headers } });
      for (const line of response.headers.getSetCookie()) {
        const [, name, value] = line.match(/^([^=]+)=([^;]*)/);
        if (value) jar.set(name, value);
        else jar.delete(name);
      }
      return response;
    };
    const post = async (path, body = {}, headers = { "Content-Type": "application/json" }) => {
      const response = await go(path, { method: "POST", headers, body: JSON.stringify(body) });
      return { status: response.status, body: await response.json() };
    };
    const login = async (name) => {
      fake.next.login = name;
      const first = await go("/auth/login");
      const second = await fetch(first.headers.get("location"), { redirect: "manual" });
      return go(second.headers.get("location"));
    };
    const listen = async (room) => {
      const response = await go(`/api/community/stream?room=${encodeURIComponent(room)}`);
      if (!response.ok) return { status: response.status };
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      const until = async (event, check = () => true) => {
        for (;;) {
          const end = buffer.indexOf("\n\n");
          if (end < 0) {
            const { value, done } = await reader.read();
            if (done) return "ended";
            buffer += value;
            continue;
          }
          const [first, second] = buffer.slice(0, end).split("\n");
          buffer = buffer.slice(end + 2);
          const value = second && JSON.parse(second.slice(6));
          if (first === `event: ${event}` && check(value)) return value;
        }
      };
      return { until };
    };
    return { jar, go, post, login, listen, me: async () => (await go("/api/auth/me")).json(), say: (room, text, parent) => post("/api/community/messages", { room, text, parent }) };
  };
  return { app, base, browser, data, fake };
}

test("logging in with 42 gives a session with the 42 login and photo", async (t) => {
  const { browser, data } = await start(t);
  const sam = browser();
  assert.equal((await sam.me()).user, null);
  const back = await sam.login("samriver");
  assert.equal(new URL(back.headers.get("location")).search, "");
  assert.match(back.headers.getSetCookie().find((line) => line.startsWith("clubhub_session")), /HttpOnly; SameSite=Lax/);
  const { user } = await sam.me();
  assert.equal(user.login, "samriver");
  assert.match(user.photo, /^\/api\/auth\/photo\?id=\d+&v=/);
  assert.equal(user.campus, "Lyon");
  assert.equal(readFileSync(join(data, "accounts.json"), "utf8").includes(sam.jar.get("clubhub_session")), false);
  assert.equal(statSync(join(data, "accounts.json")).mode & 0o077, 0);
});

test("a login answer only works in the browser that started it, and once", async (t) => {
  const { browser, fake } = await start(t);
  const [sam, thief] = [browser(), browser()];
  const first = await sam.go("/auth/login");
  const answer = (await fetch(first.headers.get("location"), { redirect: "manual" })).headers.get("location");
  assert.match((await thief.go(answer)).headers.get("location"), /login=expired/);
  await thief.go("/auth/login");
  assert.match((await thief.go(answer)).headers.get("location"), /login=expired/);
  assert.doesNotMatch((await sam.go(answer)).headers.get("location"), /login=/);
  assert.match((await sam.go(answer)).headers.get("location"), /login=expired/);
  assert.equal((await thief.me()).user, null);
  fake.next.deny = true;
  assert.match((await thief.login("x")).headers.get("location"), /login=denied/);
});

test("on Railway the login address and data folder come from Railway", async (t) => {
  const data = mkdtempSync(join(tmpdir(), "clubhub-"));
  t.after(() => rmSync(data, { recursive: true, force: true }));
  const app = createApp({ env: { RAILWAY_PUBLIC_DOMAIN: "clubhub.up.railway.app", RAILWAY_VOLUME_MOUNT_PATH: data, FORTYTWO_UID: UID, FORTYTWO_SECRET: SECRET } });
  t.after(() => app.close());
  assert.deepEqual(app.redirects, ["https://clubhub.up.railway.app/api/auth/callback/42"]);
  const headers = {};
  await app.handle({ method: "GET", url: "/auth/login", headers: { host: "clubhub.up.railway.app" } }, { writeHead: (status, sent) => Object.assign(headers, sent), end() {} });
  assert.match(headers["Set-Cookie"], /; Secure$/);
  assert.equal(new URL(headers.Location).searchParams.get("redirect_uri"), app.redirects[0]);
});

test("each address logs in through its own callback, exactly as registered", async (t) => {
  const data = mkdtempSync(join(tmpdir(), "clubhub-"));
  t.after(() => rmSync(data, { recursive: true, force: true }));
  const visit = async (extra, host) => {
    const app = createApp({ env: { CLUBHUB_DATA: data, FORTYTWO_UID: UID, FORTYTWO_SECRET: SECRET, WITTRO_URI: "https://wittro.com/api/auth/callback/42", ...extra } });
    t.after(() => app.close());
    let headers;
    await app.handle({ method: "GET", url: "/auth/login", headers: { host } }, { writeHead: (status, sent) => { headers = sent; }, end() {} });
    const to = new URL(headers.Location);
    return [to.searchParams.get("redirect_uri") ?? to.href, /; Secure/.test(headers["Set-Cookie"] ?? "")];
  };
  const railway = { RAILWAY_PUBLIC_DOMAIN: "clubhub.up.railway.app" };
  assert.deepEqual(await visit({}, "localhost:5173"), ["http://localhost:5173/api/auth/callback/42", false]);
  assert.deepEqual(await visit({}, "127.0.0.1:5173"), ["http://localhost:5173/auth/login", false]);
  assert.deepEqual(await visit(railway, "wittro.com"), ["https://wittro.com/api/auth/callback/42", true]);
  assert.deepEqual(await visit(railway, "clubhub.up.railway.app"), ["https://wittro.com/auth/login", false]);
});

test("nothing works without logging in", async (t) => {
  const { browser } = await start(t);
  const guest = browser();
  assert.equal((await guest.listen("global")).status, 401);
  for (const path of ["community/messages", "community/likes", "community/remove", "auth/settings", "auth/delete", "v1/chat"]) {
    assert.equal((await guest.post(`/api/${path}`, { room: "global", text: "hi" })).status, 401, path);
  }
  guest.jar.set("clubhub_session", "made-up");
  assert.equal((await guest.say("global", "hi")).status, 401);
});

test("missing or wrong credentials are reported, not crashed on", async (t) => {
  const none = await start(t, { extra: { FORTYTWO_UID: "", FORTYTWO_SECRET: "", UID: "1000" } });
  assert.equal((await none.browser().me()).configured, false);
  assert.match((await none.browser().go("/auth/login")).headers.get("location"), /login=setup/);
  const wrong = await start(t, { extra: { FORTYTWO_SECRET: "s-wrong-0123456789abcdef" } });
  assert.match((await wrong.browser().login("samriver")).headers.get("location"), /login=failed/);
  const short = await start(t, { extra: { FORTYTWO_UID: "", FORTYTWO_SECRET: "", UID, SECRET } });
  assert.doesNotMatch((await short.browser().login("samriver")).headers.get("location"), /login=/);
});

test("messages carry the 42 login whatever the browser claims, and stay in their room", async (t) => {
  const { browser } = await start(t);
  const [sam, lina] = [browser(), browser()];
  await sam.login("samriver");
  await lina.login("lcosta");
  const chat = await lina.listen("global");
  assert.deepEqual(await chat.until("init"), []);
  await sam.say("poster:1", "in a thread");
  await sam.post("/api/community/messages", { room: "global", text: "  hello  ", name: "lcosta", author: "1" });
  const message = await chat.until("add");
  assert.equal(message.text, "hello");
  assert.equal(message.name, "samriver");
  assert.match(message.photo, /^\/api\/auth\/photo\?/);
  assert.equal(message.fullName, null);
});

test("each community keeps its own discussion", async (t) => {
  const { browser } = await start(t);
  const sam = browser();
  await sam.login("sam");
  assert.equal((await sam.say("community:off-topic", "coffee?")).status, 200);
  assert.equal((await sam.say("community:", "nowhere")).status, 400);
  const texts = async (room) => (await (await sam.listen(room)).until("init")).map(({ text }) => text);
  assert.deepEqual(await texts("community:off-topic"), ["coffee?"]);
  assert.deepEqual(await texts("community:help"), []);
  assert.deepEqual(await texts("global"), []);
});

test("settings change what others see, on old messages too", async (t) => {
  const { browser } = await start(t);
  const [sam, lina] = [browser(), browser()];
  await sam.login("samriver");
  await lina.login("lcosta");
  await sam.say("global", "hello");
  const chat = await lina.listen("global");
  await sam.post("/api/auth/settings", { showPhoto: false, showName: true });
  const person = await chat.until("person");
  assert.deepEqual([person.photo, person.fullName], [null, "samriver Full Name"]);
  const [message] = await (await lina.listen("global")).until("init");
  assert.deepEqual([message.photo, message.fullName], [null, "samriver Full Name"]);
  assert.equal((await sam.post("/api/auth/settings", { login: "root" })).status, 400);
  assert.equal((await sam.post("/api/auth/settings", { showPhoto: "yes" })).status, 400);
  await sam.login("samriver");
  assert.equal((await sam.me()).user.settings.showName, true);
});

test("photos come through us, only to logged-in people, and only while shown", async (t) => {
  const { browser, fake } = await start(t);
  const [sam, lina, guest, bare] = [browser(), browser(), browser(), browser()];
  await sam.login("samriver");
  await lina.login("lcosta");
  await bare.login("nophoto");
  const { photo } = (await sam.me()).user;
  assert.equal((await fetch(`${fake.url}/photos/samriver.jpg`)).status, 403);
  const seen = await lina.go(photo);
  assert.equal(seen.headers.get("content-type"), "image/png");
  assert.equal(await seen.text(), "a picture");
  assert.equal((await guest.go(photo)).status, 401);
  assert.equal((await lina.go("/api/auth/photo?id=constructor")).status, 404);
  assert.equal((await bare.go((await bare.me()).user.photo)).status, 404);
  await sam.post("/api/auth/settings", { showPhoto: false });
  assert.equal((await lina.go(photo)).status, 404);
  assert.equal((await sam.go(photo)).status, 200);
});

test("replies stay one level deep and go with their comment", async (t) => {
  const { browser } = await start(t);
  const sam = browser();
  await sam.login("samriver");
  const { body: comment } = await sam.say("poster:1", "first");
  const { body: reply } = await sam.say("poster:1", "second", comment.id);
  assert.equal((await sam.say("poster:1", "third", reply.id)).body.parent, comment.id);
  assert.equal((await sam.say("poster:2", "wrong room", comment.id)).status, 404);
  await sam.post("/api/community/remove", { id: comment.id });
  assert.deepEqual(await (await sam.listen("poster:1")).until("init"), []);
});

test("people can only delete their own, and a like counts once", async (t) => {
  const { browser } = await start(t);
  const [sam, lina] = [browser(), browser()];
  await sam.login("samriver");
  await lina.login("lcosta");
  const { body: { id } } = await sam.say("global", "mine");
  assert.equal((await lina.post("/api/community/remove", { id })).status, 403);
  await lina.post("/api/community/likes", { id, liked: true });
  assert.equal((await lina.post("/api/community/likes", { id, liked: true })).body.likes.length, 1);
  assert.equal((await lina.post("/api/community/likes", { id, liked: false })).body.likes.length, 0);
});

test("bad input and flooding are refused", async (t) => {
  const { browser } = await start(t);
  const sam = browser();
  await sam.login("samriver");
  assert.equal((await sam.say("global", "   ")).status, 400);
  assert.equal((await sam.say("global", "x".repeat(501))).status, 400);
  assert.equal((await sam.say("../etc", "hi")).status, 400);
  assert.equal((await sam.post("/api/community/messages", {}, { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await sam.post("/api/community/constructor")).status, 404);
  const results = [];
  for (let i = 0; i < 25; i += 1) results.push((await sam.say("global", `${i}`)).status);
  assert.equal(results.at(0), 200);
  assert.equal(results.at(-1), 429);
});

test("two tabs count once, and logging out ends the session and its streams", async (t) => {
  const { browser } = await start(t);
  const [sam, lina] = [browser(), browser()];
  await sam.login("samriver");
  await lina.login("lcosta");
  const mine = await sam.listen("global");
  await sam.listen("global");
  const hers = await lina.listen("global");
  assert.equal(await hers.until("online"), 2);
  await sam.post("/api/auth/logout");
  assert.equal(await mine.until("never"), "ended");
  assert.equal(await hers.until("online", (count) => count === 1), 1);
  assert.equal((await sam.say("global", "hi")).status, 401);
});

test("logging out everywhere ends other devices too", async (t) => {
  const { browser } = await start(t);
  const [phone, laptop] = [browser(), browser()];
  await phone.login("samriver");
  await laptop.login("samriver");
  await phone.post("/api/auth/logout", { everywhere: true });
  assert.equal((await laptop.me()).user, null);
});

test("deleting an account removes its messages and likes", async (t) => {
  const { browser, data } = await start(t);
  const [sam, lina] = [browser(), browser()];
  await sam.login("samriver");
  await lina.login("lcosta");
  const { body: hers } = await lina.say("global", "hello");
  await sam.say("global", "bye");
  await sam.post("/api/community/likes", { id: hers.id, liked: true });
  await sam.post("/api/auth/delete");
  const left = await (await lina.listen("global")).until("init");
  assert.deepEqual(left.map(({ text, likes }) => [text, likes]), [["hello", []]]);
  assert.equal(readFileSync(join(data, "accounts.json"), "utf8").includes("samriver"), false);
});

test("data survives a restart, and a damaged file is never overwritten", async (t) => {
  const { app, browser, data } = await start(t);
  const sam = browser();
  await sam.login("samriver");
  await sam.say("global", "still here");
  app.close();
  const again = await start(t, { data });
  const later = again.browser();
  later.jar.set("clubhub_session", sam.jar.get("clubhub_session"));
  assert.equal((await (await later.listen("global")).until("init"))[0].text, "still here");
  writeFileSync(join(data, "community.json"), "{broken");
  assert.throws(() => createApp({ env: { CLUBHUB_DATA: data } }));
  assert.equal(readFileSync(join(data, "community.json"), "utf8"), "{broken");
});
