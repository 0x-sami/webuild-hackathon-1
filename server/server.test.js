import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createApp } from "./app.js";
import { startFake42 } from "./fake42.js";
import { rateLimit } from "./http.js";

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
  for (const path of ["community/messages", "community/likes", "community/remove", "auth/settings", "auth/delete", "clubs/join", "clubs/poster", "clubs/club", "clubs/decide", "clubs/achievement", "clubs/idea", "clubs/vote", "clubs/review", "clubs/member-add", "clubs/photos", "auth/ban", "auth/unban", "v1/chat"]) {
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

test("a time that is taken back does not count towards a limit", () => {
  const check = rateLimit(2, 60_000);
  check("sam");
  const takeBack = check("sam");
  assert.throws(() => check("sam"), /too_fast/);
  takeBack();
  check("sam");
  assert.throws(() => check("sam"), /too_fast/);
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

const EVENT = { id: "new-event", club: { name: "Akasec" }, event: { title: "Capture the flag", start: "2027-02-01T18:00" }, art: {}, hosts: [] };
const PNG = Buffer.from("89504e470d0a1a0a0000", "hex");

test("the password logs in as admin, and only the right one", async (t) => {
  const { browser } = await start(t, { extra: { FORTYTWO_UID: "", FORTYTWO_SECRET: "" } });
  const admin = browser();
  assert.equal((await admin.post("/api/auth/password", { club: "Akasec", password: "wrong" })).status, 403);
  assert.equal((await admin.post("/api/auth/password", { club: "Akasec" })).status, 403);
  assert.equal((await admin.post("/api/auth/password", { club: "Nope", password: "verycoolpassword" })).status, 400);
  assert.equal((await admin.me()).user, null);
  assert.equal((await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" })).status, 200);
  assert.equal((await admin.me()).user.admin, true);
  assert.equal((await admin.post("/api/auth/delete")).status, 403);
  await admin.post("/api/auth/logout");
  assert.equal((await admin.me()).user, null);
  const own = await start(t, { extra: { ADMIN_PASSWORD: "another", ADMIN_PASSWORD_CP_Z3R0: "leet" } });
  assert.equal((await own.browser().post("/api/auth/password", { club: "CP-Z3R0", password: "another" })).status, 403);
  assert.equal((await own.browser().post("/api/auth/password", { club: "CP-Z3R0", password: "leet" })).status, 200);
  assert.equal((await own.browser().post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" })).status, 403);
  assert.equal((await own.browser().post("/api/auth/password", { club: "Akasec", password: "another" })).status, 200);
  const statuses = [];
  for (let i = 0; i < 25; i++) statuses.push((await own.browser().post("/api/auth/password", { club: "Akasec", password: "guess" })).status);
  assert.equal(statuses.at(-1), 429);
});

test("Sparklers have their own login, and nothing but their dashboard", async (t) => {
  const { browser } = await start(t);
  const [sparkler, admin] = [browser(), browser()];
  assert.equal((await sparkler.post("/api/auth/sparklers", { password: "wrong" })).status, 403);
  assert.equal((await sparkler.post("/api/auth/sparklers", { password: "verycoolpassword" })).body.sparkler, true);
  assert.deepEqual(Object.keys(await (await sparkler.go("/api/clubs")).json()), ["ideas", "posters", "clubs", "members"]);
  for (const path of ["clubs/join", "clubs/club", "clubs/decide", "clubs/idea", "clubs/vote", "auth/settings", "auth/delete", "v1/chat"]) {
    assert.equal((await sparkler.post(`/api/${path}`, {})).status, 403, path);
  }
  assert.equal((await sparkler.say("global", "hi")).status, 403);
  await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  assert.deepEqual((await (await admin.go("/api/auth/people?q=spark")).json()).people, []);

  // On a live site the public password does not work.
  const live = await start(t, { extra: { NODE_ENV: "production" } });
  assert.equal((await live.browser().post("/api/auth/sparklers", { password: "verycoolpassword" })).status, 503);
  const own = await start(t, { extra: { NODE_ENV: "production", SPARKLERS_PASSWORD: "shiny" } });
  assert.equal((await own.browser().post("/api/auth/sparklers", { password: "verycoolpassword" })).status, 403);
  assert.equal((await own.browser().post("/api/auth/sparklers", { password: "shiny" })).status, 200);
});

test("Sparklers change who is in a club, and their roles", async (t) => {
  const { browser } = await start(t);
  const [sparkler, sam, lina, admin] = [browser(), browser(), browser(), browser()];
  await sam.login("samriver");
  await lina.login("lcosta");
  await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  await sparkler.post("/api/auth/sparklers", { password: "verycoolpassword" });
  const user = (await sam.me()).user.id;
  const change = (who, path, extra) => who.post(`/api/clubs/member${path}`, { club: "Akasec", user, ...extra });
  const members = async () => (await (await lina.go("/api/clubs")).json()).members.map(({ club, name, role }) => [club, name, role]);
  for (const who of [sam, lina, admin]) assert.equal((await change(who, "-add")).status, 403);
  assert.equal((await change(sparkler, "-add", { club: "Nope" })).status, 404);
  for (const other of ["nobody", "admin-akasec", "sparklers"]) assert.equal((await change(sparkler, "-add", { user: other })).status, 404, other);
  assert.equal((await change(sparkler, "-role", { role: "President" })).status, 404);

  await change(sparkler, "-add");
  assert.equal((await change(sparkler, "-add")).body.members.length, 1);
  assert.equal((await (await sam.go("/api/clubs")).json()).requests[0].seen, false);
  assert.equal((await change(sparkler, "-role", { role: "x".repeat(25) })).status, 400);
  await change(sparkler, "-role", { role: " President " });
  assert.deepEqual(await members(), [["Akasec", "samriver", "President"]]);
  await change(sparkler, "-remove");
  assert.deepEqual(await members(), []);

  // Adding someone who asked accepts them, and keeps what they wrote for the admin.
  await sam.post("/api/clubs/join", { club: "Akasec", why: "I like puzzles" });
  await change(sparkler, "-add");
  const { requests } = await (await admin.go("/api/clubs")).json();
  assert.deepEqual(requests.map(({ why, status }) => [why, status]), [["I like puzzles", "accepted"]]);
});

test("Sparklers edit any event but make none, and see every user", async (t) => {
  const { browser } = await start(t);
  const [sparkler, sam, admin] = [browser(), browser(), browser()];
  await sam.login("samriver");
  await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  await sparkler.post("/api/auth/sparklers", { password: "verycoolpassword" });
  const user = (await sam.me()).user.id;
  assert.equal((await sparkler.post("/api/clubs/poster", EVENT)).status, 404);
  const { photo } = await (await sparkler.go("/api/clubs/photos", { method: "POST", headers: { "Content-Type": "image/png" }, body: PNG })).json();
  const { posters } = await (await sparkler.go("/api/clubs")).json();
  const old = posters.find(({ id }) => id === "cataleet-chess-open");
  const { body } = await sparkler.post("/api/clubs/poster", { ...old, club: { name: "Akasec" }, event: { ...old.event, title: "Chess Final" }, art: { ...old.art, photo }, hosts: [{ user, role: "Referee" }] });
  const changed = body.posters.find(({ id }) => id === old.id);
  // It stays with its club and keeps its place.
  assert.deepEqual([changed.event.title, changed.club.name, changed.createdAt, changed.art.photo, changed.hosts[0].name], ["Chess Final", "Cataleet", old.createdAt, photo, "samriver"]);
  assert.equal((await admin.post("/api/clubs/poster", changed)).status, 403);
  assert.equal((await sam.post("/api/clubs/poster-remove", { id: old.id })).status, 403);
  const { body: after } = await sparkler.post("/api/clubs/poster-remove", { id: old.id });
  assert.equal(after.posters.length, posters.length - 1);

  for (const who of [sam, admin]) assert.equal((await who.go("/api/auth/users")).status, 403);
  await sparkler.post("/api/auth/ban", { login: "samriver" });
  const { users } = await (await sparkler.go("/api/auth/users")).json();
  assert.deepEqual(users.map(({ name, shared, banned }) => [name, shared, banned]), [["samriver", null, true], ["Akasec admin", "admin", false], ["Sparklers", "sparklers", false]]);
});

test("a ban logs someone out and keeps them out, until it is lifted", async (t) => {
  const { browser, data } = await start(t);
  const [sparkler, sam, lina, admin] = [browser(), browser(), browser(), browser()];
  await sam.login("samriver");
  await lina.login("lcosta");
  await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  await sparkler.post("/api/auth/sparklers", { password: "verycoolpassword" });
  const ban = (who, login) => who.post("/api/auth/ban", { login });
  for (const who of [lina, admin]) {
    assert.equal((await ban(who, "samriver")).status, 403);
    assert.equal((await who.post("/api/auth/unban", { login: "samriver" })).status, 403);
    assert.equal((await who.go("/api/auth/bans")).status, 403);
  }
  assert.equal((await ban(sparkler, "Akasec admin")).status, 403);
  assert.equal((await ban(sparkler, "Sparklers")).status, 403);
  assert.equal((await ban(sparkler, "not a login!")).status, 400);

  const chat = await sam.listen("global");
  await chat.until("init");
  await ban(sparkler, "SamRiver");
  assert.deepEqual((await ban(sparkler, "samriver")).body.bans.map(({ login }) => login), ["samriver"]);
  assert.equal(await chat.until("never"), "ended");
  assert.equal((await sam.me()).user, null);
  assert.match((await sam.login("samriver")).headers.get("location"), /login=banned/);
  assert.equal((await sam.me()).user, null);
  assert.equal(JSON.parse(readFileSync(join(data, "accounts.json"), "utf8")).bans.length, 1);

  // Someone who deleted their account, or was never here, can be banned by name.
  await lina.post("/api/auth/delete");
  await ban(sparkler, "lcosta");
  assert.match((await lina.login("lcosta")).headers.get("location"), /login=banned/);
  assert.deepEqual((await sparkler.post("/api/auth/unban", { login: "samriver" })).body.bans.map(({ login }) => login), ["lcosta"]);
  await sam.login("samriver");
  assert.equal((await sam.me()).user.login, "samriver");
});

test("only admins can change events and communities", async (t) => {
  const { app, browser, data } = await start(t);
  const [admin, sam] = [browser(), browser()];
  await sam.login("samriver");
  await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  assert.equal((await sam.me()).user.admin, undefined);
  for (const path of ["poster", "poster-remove", "club", "decide"]) {
    assert.equal((await sam.post(`/api/clubs/${path}`, EVENT)).status, 403, path);
  }

  const { body: added } = await admin.post("/api/clubs/poster", EVENT);
  assert.equal(added.posters.at(-1).event.title, "Capture the flag");
  assert.equal((await admin.post("/api/clubs/poster", { ...EVENT, event: { title: "" } })).status, 400);
  assert.equal((await admin.post("/api/clubs/poster", { ...EVENT, event: { title: "x", start: "tomorrow" } })).status, 400);
  const seen = await (await sam.go("/api/clubs")).json();
  assert.equal(seen.posters.length, 13);

  const akasec = seen.clubs.find(({ club }) => club === "Akasec");
  const { body: renamed } = await admin.post("/api/clubs/club", { ...akasec, name: "Hackers", club: "WeBuild" });
  const changed = renamed.clubs.find(({ room }) => room === akasec.room);
  assert.deepEqual([changed.name, changed.club], ["Hackers", "Akasec"]);
  const { body: made } = await admin.post("/api/clubs/club", { name: "Chess", banner: "../accounts.json" });
  assert.match(made.clubs.at(-1).room, /^community:[\w-]+$/);
  assert.equal(made.clubs.at(-1).banner, null);
  assert.equal((await sam.say(made.clubs.at(-1).room, "e4")).status, 200);
  assert.equal((await admin.post("/api/clubs/club", { name: "chess" })).status, 409);

  app.close();
  const again = await start(t, { data });
  const later = again.browser();
  await later.login("samriver");
  assert.equal((await (await later.go("/api/clubs")).json()).clubs.length, 7);
});

test("the people behind an event are picked by username", async (t) => {
  const { browser } = await start(t);
  const [admin, other, sam, lina] = [browser(), browser(), browser(), browser()];
  await sam.login("samriver");
  await lina.login("lcosta");
  await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  await other.post("/api/auth/password", { club: "WeBuild", password: "verycoolpassword" });
  const find = async (who, q) => (await who.go(`/api/auth/people?q=${q}`)).json();
  assert.equal((await sam.go("/api/auth/people?q=l")).status, 403);
  assert.equal((await browser().go("/api/auth/people?q=l")).status, 401);
  assert.deepEqual((await find(admin, "")).people, []);
  const { people: [found] } = await find(admin, "MRIV");
  assert.deepEqual([found.name, found.fullName, found.role], ["samriver", null, ""]);

  // A role is for admins only, and other clubs' admins are not found.
  assert.equal((await sam.post("/api/auth/settings", { role: "Boss" })).status, 400);
  assert.equal((await admin.post("/api/auth/settings", { role: "x".repeat(25) })).status, 400);
  assert.equal((await admin.post("/api/auth/settings", { role: " President " })).body.settings.role, "President");
  const { people: admins } = await find(admin, "admin");
  assert.deepEqual(admins.map(({ name, role }) => [name, role]), [["Akasec admin", "President"]]);

  const save = (hosts) => admin.post("/api/clubs/poster", { ...EVENT, hosts });
  assert.equal((await save([{ name: "Made up", role: "Boss" }])).status, 400);
  assert.equal((await save([{ user: "admin-webuild" }])).status, 400);
  const { body } = await save([{ user: found.author, name: "Made up", role: "Mentor" }]);
  const [host] = body.posters.at(-1).hosts;
  assert.deepEqual([host.name, host.role, host.photo.startsWith("api/auth/photo")], ["samriver", "Mentor", true]);

  const read = async () => (await (await lina.go("/api/clubs")).json()).posters.at(-1).hosts;
  await sam.post("/api/auth/settings", { showPhoto: false });
  assert.equal((await read())[0].photo, null);
  await sam.post("/api/auth/delete");
  assert.deepEqual(await read(), []);
});

test("names typed in before people had accounts can stay on an event", async (t) => {
  const data = mkdtempSync(join(tmpdir(), "clubhub-"));
  const typed = { id: "h1", name: "Old Name", role: "Host", photo: null };
  writeFileSync(join(data, "clubs.json"), JSON.stringify({ version: 1, clubs: [], requests: [], posters: [{ ...EVENT, hosts: [typed] }] }));
  const { browser } = await start(t, { data });
  const admin = browser();
  await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  const save = async (hosts) => (await admin.post("/api/clubs/poster", { ...EVENT, hosts })).body.posters[0].hosts;
  assert.deepEqual(await save([{ ...typed, name: "Changed", role: "Mentor" }]), [{ ...typed, role: "Mentor" }]);
});

test("photos can be uploaded, and nothing else gets in or out", async (t) => {
  const { browser } = await start(t);
  const [admin, sam] = [browser(), browser()];
  await sam.login("samriver");
  await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  const send = (body, type = "image/png") => admin.go("/api/clubs/photos", { method: "POST", headers: { "Content-Type": type }, body });
  const { photo } = await (await send(PNG)).json();
  const got = await sam.go(`/${photo}`);
  assert.equal(got.headers.get("content-type"), "image/png");
  assert.deepEqual(Buffer.from(await got.arrayBuffer()), PNG);
  assert.equal((await send("<svg onload=alert(1)>")).status, 415);
  assert.equal((await send(PNG, "text/plain")).status, 415);
  assert.equal((await sam.go("/api/clubs/photos/..%2Faccounts.json")).status, 404);
  assert.equal((await browser().go(`/${photo}`)).status, 401);
  // Students need them for club ideas, but get fewer.
  const statuses = [];
  for (let i = 0; i < 21; i += 1) statuses.push((await sam.go("/api/clubs/photos", { method: "POST", headers: { "Content-Type": "image/png" }, body: PNG })).status);
  assert.deepEqual([statuses[19], statuses[20]], [200, 429]);
});

test("people ask to join a club once, and admins decide", async (t) => {
  const { browser } = await start(t);
  const [admin, sam, lina] = [browser(), browser(), browser()];
  await sam.login("samriver");
  await lina.login("lcosta");
  await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  const form = { club: "Akasec", name: "Sam River", why: "I like puzzles", status: "accepted" };
  assert.equal((await sam.post("/api/clubs/join", { ...form, why: " " })).status, 400);
  assert.equal((await sam.post("/api/clubs/join", { ...form, club: "Nope" })).status, 404);
  const { body } = await sam.post("/api/clubs/join", form);
  assert.equal(body.requests[0].status, "pending");
  // Whatever name the browser sends, the request carries the 42 login.
  assert.equal(body.requests[0].name, "samriver");
  assert.equal((await sam.post("/api/clubs/join", form)).status, 409);
  assert.deepEqual((await (await lina.go("/api/clubs")).json()).requests, []);

  const { requests: [request] } = await (await admin.go("/api/clubs")).json();
  assert.equal(request.login, "samriver");
  const decide = (status) => admin.post("/api/clubs/decide", { id: request.id, status });
  assert.equal((await decide("maybe")).status, 400);
  await decide("declined");
  assert.equal((await (await sam.go("/api/clubs")).json()).requests[0].status, "declined");
  assert.equal((await sam.post("/api/clubs/join", form)).status, 200);
  await sam.post("/api/auth/delete");
  assert.deepEqual((await (await admin.go("/api/clubs")).json()).requests, []);
});

test("an answer stays news until the person who asked has seen it", async (t) => {
  const { browser } = await start(t);
  const [admin, sam, lina] = [browser(), browser(), browser()];
  await sam.login("samriver");
  await lina.login("lcosta");
  await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  const mine = async () => (await (await sam.go("/api/clubs")).json()).requests[0];
  const { body } = await sam.post("/api/clubs/join", { club: "Akasec", name: "Sam River", why: "I like puzzles" });
  const { id } = body.requests[0];
  const decide = (status) => admin.post("/api/clubs/decide", { id, status });
  assert.equal((await mine()).seen, undefined);

  await decide("accepted");
  assert.equal((await mine()).seen, false);
  await lina.post("/api/clubs/seen", { ids: [id] });
  await admin.post("/api/clubs/seen", { ids: [id] });
  assert.equal((await mine()).seen, false);
  assert.equal((await sam.post("/api/clubs/seen", {})).status, 400);
  assert.equal((await sam.post("/api/clubs/seen", { ids: [id] })).body.requests[0].seen, true);

  // The same answer again is not news, but a different one is.
  await decide("accepted");
  assert.equal((await mine()).seen, true);
  await decide("pending");
  assert.equal((await mine()).seen, undefined);
  await decide("declined");
  assert.equal((await mine()).seen, false);
});

test("everyone sees who was accepted into a club, but not what they wrote", async (t) => {
  const { browser } = await start(t);
  const [admin, sam, lina] = [browser(), browser(), browser()];
  await sam.login("samriver");
  await lina.login("lcosta");
  await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  const { body: { requests: [{ id }] } } = await sam.post("/api/clubs/join", { club: "Akasec", why: "a secret reason" });
  const seen = async () => (await lina.go("/api/clubs")).json();
  assert.deepEqual((await seen()).members, []);
  await admin.post("/api/clubs/decide", { id, status: "accepted" });
  const view = await seen();
  assert.deepEqual(view.members.map(({ club, name, fullName }) => [club, name, fullName]), [["Akasec", "samriver", null]]);
  assert.doesNotMatch(JSON.stringify(view), /secret reason/);
  await sam.post("/api/auth/settings", { showPhoto: false });
  assert.equal((await seen()).members[0].photo, null);
  await admin.post("/api/clubs/decide", { id, status: "declined" });
  assert.deepEqual((await seen()).members, []);
});

test("admins manage only their own club's achievements", async (t) => {
  // A file from before there were achievements.
  const data = mkdtempSync(join(tmpdir(), "clubhub-"));
  writeFileSync(join(data, "clubs.json"), JSON.stringify({ version: 1, clubs: [], posters: [], requests: [] }));
  const { browser } = await start(t, { data });
  const [admin, other, sam] = [browser(), browser(), browser()];
  await sam.login("samriver");
  await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  await other.post("/api/auth/password", { club: "WeBuild", password: "verycoolpassword" });
  const save = (who, input) => who.post("/api/clubs/achievement", input);
  const won = { title: " Won a CTF ", date: "2026-05-02", club: "WeBuild" };
  assert.equal((await save(sam, won)).status, 403);
  for (const bad of [{ title: " " }, { title: "x".repeat(61) }, { title: "x", date: "2026-99-99" }, { title: "x", date: "May" }]) assert.equal((await save(admin, bad)).status, 400);
  const { body: { achievements: [saved] } } = await save(admin, won);
  assert.deepEqual({ ...saved, id: "" }, { id: "", club: "Akasec", title: "Won a CTF", date: "2026-05-02", details: "" });
  assert.equal((await save(other, saved)).status, 403);
  assert.equal((await other.post("/api/clubs/achievement-remove", { id: saved.id })).status, 403);
  assert.equal((await save(admin, { ...saved, id: "nope" })).status, 404);
  await save(admin, { ...saved, details: "In Rabat" });
  assert.deepEqual((await (await sam.go("/api/clubs")).json()).achievements, [{ ...saved, details: "In Rabat" }]);
  assert.deepEqual((await admin.post("/api/clubs/achievement-remove", { id: saved.id })).body.achievements, []);
});

test("students send ideas for clubs, and everyone votes once a Sparkler approved them", async (t) => {
  const { browser, data } = await start(t);
  const [admin, sam, lina] = [browser(), browser(), browser()];
  await sam.login("samriver");
  await lina.login("lcosta");
  await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  const { photo } = await (await sam.go("/api/clubs/photos", { method: "POST", headers: { "Content-Type": "image/png" }, body: PNG })).json();
  const idea = { name: " Chess Club ", purpose: "Playing chess", need: "There is none", audience: "Everyone", logo: photo, banner: "https://elsewhere.com/x.png", login: "lcosta" };
  const send = (who, extra) => who.post("/api/clubs/idea", { ...idea, ...extra });
  for (const key of ["name", "purpose", "need", "audience"]) assert.equal((await send(sam, { [key]: " " })).status, 400, key);
  assert.equal((await send(admin)).status, 403);
  const { body: { ideas: [saved] } } = await send(sam);
  assert.deepEqual([saved.name, saved.author.name, saved.logo, saved.banner], ["Chess Club", "samriver", photo, null]);
  // Until then, only whoever sent it can see it.
  const sparkler = browser();
  assert.equal((await sparkler.post("/api/auth/sparklers", { password: "verycoolpassword" })).status, 200);
  const seen = async (who) => (await (await who.go("/api/clubs")).json()).ideas.map(({ status }) => status);
  const review = (who, status, id = saved.id) => who.post("/api/clubs/review", { id, status });
  assert.deepEqual([await seen(sam), await seen(lina), await seen(admin), await seen(sparkler)], [["pending"], [], [], ["pending"]]);
  assert.equal((await lina.post("/api/clubs/vote", { id: saved.id, vote: 1 })).status, 404);
  for (const who of [sam, lina, admin]) assert.equal((await review(who, "approved")).status, 403);
  assert.equal((await review(sparkler, "great")).status, 400);
  assert.equal((await review(sparkler, "approved", "nope")).status, 404);
  await review(sparkler, "approved");
  assert.deepEqual(await seen(lina), ["approved"]);
  const vote = async (who, value) => (await who.post("/api/clubs/vote", { id: saved.id, vote: value })).body.ideas?.[0];
  assert.equal((await vote(lina, 1)).score, 1);
  assert.equal((await vote(lina, 1)).score, 1);
  assert.equal((await vote(admin, 1)).score, 2);
  const down = await vote(lina, -1);
  assert.deepEqual([down.score, down.vote, down.mine, down.votes, down.user], [0, -1, false, undefined, undefined]);
  assert.equal((await vote(lina, 0)).score, 1);
  assert.equal(await vote(lina, 100), undefined);
  assert.equal((await lina.post("/api/clubs/vote", { id: "nope", vote: 1 })).status, 404);
  await vote(lina, 1);
  await lina.say(`idea:${saved.id}`, "I would join");
  assert.equal((await (await sam.listen(`idea:${saved.id}`)).until("init"))[0].text, "I would join");
  assert.equal((await lina.post("/api/clubs/idea-remove", { id: saved.id })).status, 404);
  for (let i = 0; i < 2; i += 1) assert.equal((await send(sam)).status, 200);
  assert.equal((await send(sam)).status, 409);
  assert.equal((await sam.post("/api/clubs/idea-remove", { id: saved.id })).body.ideas.length, 2);
  const left = (await (await sam.go("/api/clubs")).json()).ideas[0].id;
  await review(sparkler, "approved", left);
  assert.equal((await lina.post("/api/clubs/vote", { id: left, vote: 1 })).body.ideas[0].score, 1);
  await lina.post("/api/auth/delete");
  assert.equal((await (await sam.go("/api/clubs")).json()).ideas[0].score, 0);
  // Declining, even after approving, removes it for good. Whoever sent it only sees that, and can send another.
  await review(sparkler, "declined", left);
  assert.equal((await review(sparkler, "approved", left)).status, 404);
  assert.deepEqual([await seen(sam), await seen(sparkler)], [["declined", "pending"], ["pending"]]);
  const stored = JSON.parse(readFileSync(join(data, "clubs.json"), "utf8")).ideas.find(({ id }) => id === left);
  assert.deepEqual(Object.keys(stored), ["id", "user", "name", "status", "at"]);
  for (const status of [200, 200, 409]) assert.equal((await send(sam)).status, status);
  await sam.post("/api/auth/delete");
  assert.deepEqual(JSON.parse(readFileSync(join(data, "clubs.json"), "utf8")).ideas, []);
});

test("an admin cannot touch another club", async (t) => {
  const { browser } = await start(t);
  const [akasec, webuild, sam] = [browser(), browser(), browser()];
  await sam.login("samriver");
  await akasec.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  await webuild.post("/api/auth/password", { club: "WeBuild", password: "verycoolpassword" });
  await sam.post("/api/clubs/join", { club: "WeBuild", name: "Sam", why: "To build" });
  const read = async (who) => (await who.go("/api/clubs")).json();
  const before = await read(webuild);
  const [request] = before.requests;
  const theirs = before.posters.find(({ club }) => club.name === "WeBuild");
  const community = before.clubs.find(({ club }) => club === "WeBuild");

  assert.deepEqual((await read(akasec)).requests, []);
  for (const [path, body] of [
    ["poster", { ...theirs, event: { title: "Taken over" } }],
    ["poster-remove", { id: theirs.id }],
    ["club", { ...community, name: "Taken over" }],
    ["decide", { id: request.id, status: "accepted" }],
  ]) assert.equal((await akasec.post(`/api/clubs/${path}`, body)).status, 403, path);
  assert.deepEqual(await read(webuild), before);

  // Whatever the browser claims, a new event belongs to the admin's own club.
  const { body } = await akasec.post("/api/clubs/poster", { ...EVENT, club: { name: "WeBuild" } });
  assert.equal(body.posters.at(-1).club.name, "Akasec");
  assert.equal((await webuild.post("/api/clubs/decide", { id: request.id, status: "accepted" })).body.requests[0].status, "accepted");
});

test("an admin account without a club is logged out", async (t) => {
  const { app, browser, data } = await start(t);
  const admin = browser();
  await admin.post("/api/auth/password", { club: "Akasec", password: "verycoolpassword" });
  app.close();
  const file = join(data, "accounts.json");
  writeFileSync(file, readFileSync(file, "utf8").replace('"club":"Akasec"', '"club":"Gone"'));
  const later = (await start(t, { data })).browser();
  later.jar.set("clubhub_session", admin.jar.get("clubhub_session"));
  assert.equal((await later.me()).user, null);
  assert.equal((await later.post("/api/clubs/poster", EVENT)).status, 401);
});
