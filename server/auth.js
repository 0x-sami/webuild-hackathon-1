import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { CLUB_NAMES } from "./clubs-seed.js";
import { fail, rateLimit, readJson, sendError, sendJson } from "./http.js";
import { createPhotos } from "./photos.js";
import { loadJson, saveJson } from "./store.js";

const SESSION_COOKIE = "clubhub_session";
const LOGIN_COOKIE = "clubhub_login";
const SESSION_SECONDS = 14 * 24 * 60 * 60;
const LOGIN_SECONDS = 10 * 60;
const TIMEOUT_MS = 10_000;
const CALLBACK = "/api/auth/callback/42";
const LOCAL = `http://localhost:5173${CALLBACK}`;
// The code is public, and so is this password: see adminPassword for how to replace it on a live site.
const ADMIN_PASSWORD = "verycoolpassword";
const SPARKLERS = "sparklers";
const LOGIN = /^[a-z0-9][a-z0-9_-]{1,31}$/;
const MAX_BANS = 5000;
const MAX_ROLE = 24;
const MAX_FOUND = 8;
export const DEFAULT_SETTINGS = { showPhoto: true, showName: false, animations: true };

const secret = () => randomBytes(32).toString("base64url");
const hash = (value) => createHash("sha256").update(value).digest("base64url");
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// `UID` and `SECRET` work too. Some shells set UID to a short number of their own, so that is skipped.
const credential = (...values) => values.map((value) => value?.trim() ?? "").find((value) => value.length >= 20);

// Each club has one admin account. Ids from 42 are numbers, so nobody else can have one of these.
const slug = (club) => club.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const adminOf = (club) => ({
  id: `admin-${slug(club)}`,
  login: `${club} admin`,
  name: `${club} admin`,
  photo: null,
  campus: null,
  admin: true,
  club,
});

function cookies(request) {
  return Object.fromEntries((request.headers.cookie ?? "").split(/;\s*/).map((pair) => {
    const at = pair.indexOf("=");
    return [pair.slice(0, at), pair.slice(at + 1)];
  }));
}

// The addresses 42 may send people back to, which must match the ones on intra letter for letter. The
// first is used for visitors who came through any other address, such as Railway's own.
function redirectAddresses(env) {
  const given = [env.FORTYTWO_REDIRECT_URI, env.WITTRO_URI].flatMap((value) => value?.split(",") ?? [])
    .map((value) => value.trim()).filter(Boolean);
  const railway = env.RAILWAY_PUBLIC_DOMAIN;
  if (railway && given.length === 0) given.push(`https://${railway}${CALLBACK}`);
  const local = given.filter((address) => new URL(address).hostname === "localhost");
  const all = railway ? given : [...local, ...(local.length > 0 ? [] : [LOCAL]), ...given];
  return [...new Set(all)].map((address) => new URL(address));
}

function readProfile(me) {
  if (!Number.isInteger(me?.id) || typeof me.login !== "string") throw new Error("42 sent an unexpected profile");
  const campus = me.campus?.find(({ id }) => id === me.campus_users?.find((link) => link.is_primary)?.campus_id) ?? me.campus?.[0];
  return {
    id: String(me.id),
    login: me.login,
    name: me.usual_full_name || me.displayname || me.login,
    photo: me.image?.versions?.medium ?? me.image?.link ?? null,
    campus: typeof campus?.name === "string" ? campus.name : null,
  };
}

// Log in with 42. The browser is sent to 42 and comes back with a one-time code, which this server
// swaps for the person's profile. After that only our own session cookie is used; 42's token is dropped.
export function createAuth({ env, file }) {
  const clientId = credential(env.FORTYTWO_UID, env.UID);
  const clientSecret = credential(env.FORTYTWO_SECRET, env.SECRET);
  const api = env.FORTYTWO_API_URL?.trim() || "https://api.intra.42.fr";
  const photos = createPhotos({ api, clientId, clientSecret });
  const redirects = redirectAddresses(env);
  const redirectOf = (request) => redirects.find(({ host }) => host === request.headers.host) ?? redirects[0];
  const configured = Boolean(clientId && clientSecret);
  // ADMIN_PASSWORD_AKASEC is for that club alone, ADMIN_PASSWORD for all clubs without their own.
  const adminPassword = (club) =>
    env[`ADMIN_PASSWORD_${slug(club).toUpperCase().replaceAll("-", "_")}`]?.trim() || env.ADMIN_PASSWORD?.trim() || ADMIN_PASSWORD;
  // Sparklers can ban anyone, so the public password only works while developing.
  const live = Boolean(env.RAILWAY_ENVIRONMENT_NAME || env.RAILWAY_PUBLIC_DOMAIN || env.NODE_ENV === "production");
  const sparklersPassword = env.SPARKLERS_PASSWORD?.trim() || (live ? null : ADMIN_PASSWORD);
  const checkGuesses = rateLimit(20, 60_000);
  // Bans go by 42 login, and by id where it is known, so deleting an account does not undo one.
  const { users, sessions, bans = [] } = loadJson(file, { users: {}, sessions: {} });
  const isBanned = ({ id, login }) => bans.some((ban) => ban.id === id || ban.login === login.toLowerCase());
  const listeners = { change: [], remove: [] };

  const save = () => {
    for (const [key, { expires }] of Object.entries(sessions)) if (expires < Date.now()) delete sessions[key];
    saveJson(file, { version: 1, users, sessions, bans });
  };

  const cookie = (request, name, value, seconds) =>
    `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${redirectOf(request).protocol === "https:" ? "; Secure" : ""}`;

  const sessionKey = (request) => {
    const token = cookies(request)[SESSION_COOKIE];
    return token ? hash(token) : null;
  };
  const userOf = (request) => {
    const session = sessions[sessionKey(request)];
    const user = session && session.expires > Date.now() ? users[session.user] : null;
    // An admin without a club that still exists has nothing to manage, and must log in again.
    return user && (!user.admin || CLUB_NAMES.includes(user.club)) ? user : null;
  };
  const requireAnyone = (request) => {
    const user = userOf(request);
    if (!user) throw fail(401, "unauthorized");
    return user;
  };
  // Sparklers only have their dashboard; the rest of the app is closed to them.
  const requireUser = (request) => {
    const user = requireAnyone(request);
    if (user.sparkler) throw fail(403, "forbidden");
    return user;
  };
  const requireSparkler = (request) => {
    const user = requireAnyone(request);
    if (!user.sparkler) throw fail(403, "forbidden");
    return user;
  };

  // Photos are served by us (see photos.js). The last part changes with the photo, so browsers can keep it.
  const photoPath = ({ id, photo }) => (photos.accepts(photo) ? `/api/auth/photo?id=${id}&v=${hash(photo).slice(0, 8)}` : null);
  const own = (user) => user && { ...user, photo: photoPath(user) };

  // What everyone else may see of someone.
  const person = (id) => {
    const user = Object.hasOwn(users, id) ? users[id] : null;
    return user && {
      author: user.id,
      name: user.login,
      fullName: user.settings.showName ? user.name : null,
      photo: user.settings.showPhoto ? photoPath(user) : null,
    };
  };

  // People an admin may put behind an event: anyone who has logged in with 42, and the admin's own account.
  const canHost = (id, admin) => Object.hasOwn(users, id) && !users[id].sparkler && (!users[id].admin || id === admin.id);
  const findPeople = (admin, query) => {
    if (!admin.admin && !admin.sparkler) throw fail(403, "forbidden");
    const wanted = query.trim().toLowerCase();
    if (!wanted) return [];
    const at = ({ login }) => login.toLowerCase().indexOf(wanted);
    return Object.values(users)
      .filter((user) => canHost(user.id, admin) && at(user) >= 0)
      .sort((a, b) => at(a) - at(b) || a.login.localeCompare(b.login))
      .slice(0, MAX_FOUND)
      .map(({ id, settings }) => ({ ...person(id), role: settings.role ?? "" }));
  };

  // Everyone who has logged in, for Sparklers. Their settings still decide what is shown. `shared` says what the
  // logins with a password are for; admins of a club that is gone cannot log in any more.
  const listUsers = () => Object.values(users)
    .filter((user) => !user.admin || CLUB_NAMES.includes(user.club))
    .map((user) => ({ ...person(user.id), shared: user.admin ? "admin" : user.sparkler ? "sparklers" : null, banned: isBanned(user) }))
    .sort((a, b) => Boolean(a.shared) - Boolean(b.shared) || a.name.localeCompare(b.name));

  const goHome = (request, response, problem, extra = []) => {
    response.writeHead(302, {
      Location: `${redirectOf(request).origin}/${problem ? `?login=${problem}` : ""}`,
      "Set-Cookie": [cookie(request, LOGIN_COOKIE, "", 0), ...extra],
      "Cache-Control": "no-store",
    });
    response.end();
  };

  // Remembers who logged in and returns the cookie for their browser.
  const startSession = (request, profile) => {
    users[profile.id] = { ...profile, settings: { ...DEFAULT_SETTINGS, ...users[profile.id]?.settings } };
    delete sessions[sessionKey(request)];
    const token = secret();
    sessions[hash(token)] = { user: profile.id, expires: Date.now() + SESSION_SECONDS * 1000 };
    save();
    listeners.change.forEach((listener) => listener(person(profile.id)));
    return cookie(request, SESSION_COOKIE, token, SESSION_SECONDS);
  };

  const startLogin = (request, response) => {
    if (!configured) return goHome(request, response, "setup");
    const redirect = redirectOf(request);
    // The cookie set here must come back on the redirect address, so start from that address.
    if (request.headers.host !== redirect.host) {
      response.writeHead(302, { Location: `${redirect.origin}/auth/login`, "Cache-Control": "no-store" });
      return response.end();
    }
    const state = secret();
    const verifier = secret();
    const url = new URL("/oauth/authorize", api);
    url.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirect.href,
      response_type: "code",
      scope: "public",
      state,
      code_challenge: hash(verifier),
      code_challenge_method: "S256",
    });
    response.writeHead(302, {
      Location: url.href,
      "Set-Cookie": cookie(request, LOGIN_COOKIE, `${state}.${verifier}`, LOGIN_SECONDS),
      "Cache-Control": "no-store",
    });
    response.end();
  };

  const ask42 = async (path, options) => {
    const response = await fetch(new URL(path, api), { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body) throw new Error(`42 answered ${response.status} to ${path}${body?.error ? ` (${body.error})` : ""}`);
    return body;
  };

  const finishLogin = async (request, response, query) => {
    const [state = "", verifier = ""] = (cookies(request)[LOGIN_COOKIE] ?? "").split(".");
    // Proves this answer belongs to a login that was started in this browser.
    if (!state || !same(state, query.get("state") ?? "")) return goHome(request, response, "expired");
    if (query.get("error") === "access_denied") return goHome(request, response, "denied");
    const code = query.get("code");
    if (!code) return goHome(request, response, "failed");

    let profile;
    try {
      const { access_token: token } = await ask42("/oauth/token", {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: redirectOf(request).href,
          code_verifier: verifier,
        }),
      });
      profile = readProfile(await ask42("/v2/me", { headers: { Authorization: `Bearer ${token}` } }));
    } catch (error) {
      console.error(`Login failed: ${error.message}`);
      return goHome(request, response, "failed");
    }

    if (isBanned(profile)) return goHome(request, response, "banned");
    goHome(request, response, null, [startSession(request, profile)]);
  };

  const endSessions = (id) => {
    for (const [key, { user }] of Object.entries(sessions)) if (user === id) delete sessions[key];
  };
  const signedOut = (request, response) => sendJson(response, 200, {}, { "Set-Cookie": cookie(request, SESSION_COOKIE, "", 0) });

  const sendPhoto = async (request, response, id) => {
    const viewer = requireAnyone(request);
    const user = Object.hasOwn(users, id ?? "") ? users[id] : null;
    const visible = user && (user.settings.showPhoto || user.id === viewer.id) && photos.accepts(user.photo);
    const photo = visible ? await photos.get(user.photo) : null;
    if (!photo) throw fail(404, "not_found");
    response.writeHead(200, {
      "Content-Type": photo.type,
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(photo.body);
  };

  const listBans = () => bans.map(({ login, at }) => ({ login, at })).sort((a, b) => b.at - a.at);

  const actions = {
    async password(request, response) {
      const { club, password } = await readJson(request);
      if (!CLUB_NAMES.includes(club)) throw fail(400, "invalid_club");
      checkGuesses(club);
      if (typeof password !== "string" || !same(hash(password), hash(adminPassword(club)))) throw fail(403, "wrong_password");
      const admin = adminOf(club);
      const session = startSession(request, admin);
      sendJson(response, 200, own(users[admin.id]), { "Set-Cookie": session });
    },
    async sparklers(request, response) {
      const { password } = await readJson(request);
      if (!sparklersPassword) throw fail(503, "not_configured");
      checkGuesses(SPARKLERS);
      if (typeof password !== "string" || !same(hash(password), hash(sparklersPassword))) throw fail(403, "wrong_password");
      const session = startSession(request, { id: SPARKLERS, login: "Sparklers", name: "Sparklers", photo: null, campus: null, sparkler: true });
      sendJson(response, 200, own(users[SPARKLERS]), { "Set-Cookie": session });
    },
    // Keeps someone from logging in, and logs them out everywhere.
    async ban(request, response) {
      requireSparkler(request);
      const { login } = await readJson(request);
      const wanted = typeof login === "string" ? login.trim().toLowerCase() : "";
      const user = Object.values(users).find((other) => other.login.toLowerCase() === wanted);
      if (user?.admin || user?.sparkler) throw fail(403, "forbidden");
      if (!LOGIN.test(wanted)) throw fail(400, "invalid_login");
      if (bans.length >= MAX_BANS) throw fail(503, "full");
      if (!bans.some((ban) => ban.login === wanted)) bans.push({ id: user?.id ?? null, login: wanted, at: Date.now() });
      if (user) endSessions(user.id);
      save();
      // Closes what they have open, and leaves what they wrote.
      if (user) listeners.remove.forEach((listener) => listener(user.id, { messages: false }));
      sendJson(response, 200, { bans: listBans() });
    },
    async unban(request, response) {
      requireSparkler(request);
      const { login } = await readJson(request);
      const at = bans.findIndex((ban) => ban.login === login);
      if (at >= 0) bans.splice(at, 1);
      save();
      sendJson(response, 200, { bans: listBans() });
    },
    async settings(request, response) {
      const user = requireUser(request);
      const body = await readJson(request);
      for (const [key, value] of Object.entries(body)) {
        // Only admins have a role: what they are in their club, for the events they make.
        const valid = key === "role" ? user.admin && typeof value === "string" && value.trim().length <= MAX_ROLE
          : Object.hasOwn(DEFAULT_SETTINGS, key) && typeof value === "boolean";
        if (!valid) throw fail(400, "invalid_settings");
      }
      Object.assign(user.settings, body);
      if (user.settings.role !== undefined) user.settings.role = user.settings.role.trim();
      save();
      listeners.change.forEach((listener) => listener(person(user.id)));
      sendJson(response, 200, own(user));
    },
    async logout(request, response) {
      const { everywhere } = await readJson(request);
      const user = userOf(request);
      if (everywhere === true && user) endSessions(user.id);
      delete sessions[sessionKey(request)];
      save();
      if (user) listeners.remove.forEach((listener) => listener(user.id, { messages: false }));
      signedOut(request, response);
    },
    async delete(request, response) {
      const user = requireUser(request);
      await readJson(request);
      // A club's admins share one account, so one of them must not erase it.
      if (user.admin) throw fail(403, "forbidden");
      endSessions(user.id);
      delete users[user.id];
      save();
      listeners.remove.forEach((listener) => listener(user.id, { messages: true }));
      signedOut(request, response);
    },
  };

  return {
    configured,
    redirects: redirects.map(({ href }) => href),
    origins: redirects.map(({ origin }) => origin),
    userOf,
    requireUser,
    requireAnyone,
    person,
    canHost,
    // "change" passes someone's public profile; "remove" passes an id, and whether their messages go too.
    on: (event, listener) => listeners[event].push(listener),
    async handle(request, response, next) {
      const url = new URL(request.url ?? "/", "http://localhost");
      try {
        if (request.method === "GET" && url.pathname === "/auth/login") return startLogin(request, response);
        if (request.method === "GET" && url.pathname === redirectOf(request).pathname) {
          return await finishLogin(request, response, url.searchParams);
        }
        if (!url.pathname.startsWith("/api/auth/")) return next();
        const name = url.pathname.slice("/api/auth/".length);
        if (name === "me" && request.method === "GET") return sendJson(response, 200, { user: own(userOf(request)), configured, clubs: CLUB_NAMES });
        if (name === "people" && request.method === "GET") return sendJson(response, 200, { people: findPeople(requireAnyone(request), url.searchParams.get("q") ?? "") });
        if ((name === "bans" || name === "users") && request.method === "GET") {
          requireSparkler(request);
          return sendJson(response, 200, name === "bans" ? { bans: listBans() } : { users: listUsers() });
        }
        if (name === "photo" && request.method === "GET") return await sendPhoto(request, response, url.searchParams.get("id"));
        if (!Object.hasOwn(actions, name)) throw fail(404, "not_found");
        if (request.method !== "POST") throw fail(405, "method_not_allowed");
        await actions[name](request, response);
      } catch (error) {
        sendError(response, error);
      }
    },
  };
}
