import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { seed } from "./clubs-seed.js";
import { fail, rateLimit, readBody, readJson, sendError, sendJson } from "./http.js";
import { loadJson, saveJson } from "./store.js";

const BASE = "/api/clubs";
const PHOTOS = `${BASE}/photos/`;
const PHOTO_FILE = /^[\w-]{1,64}\.(webp|jpg|png)$/;
const PHOTO_TYPES = { webp: "image/webp", jpg: "image/jpeg", png: "image/png" };
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_HOSTS = 12;
const MAX_POSTERS = 500;
const MAX_CLUBS = 100;
const ID = /^[\w-]{1,64}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const START = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;

const text = (value, max, required = false) => {
  const clean = typeof value === "string" ? value.trim() : "";
  if (clean.length > max || (required && !clean)) throw fail(400, "invalid_text");
  return clean;
};
const matching = (value, pattern, fallback) => (typeof value === "string" && pattern.test(value) ? value : fallback);
const number = (value, low, high, fallback) => (Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback);
// Either an uploaded photo or a file in public/.
const photo = (value) => matching(value, /^(api\/clubs\/photos\/)?[\w-]{1,64}\.(webp|jpg|png)$/, null);
// Admins only manage their own club.
const checkOwn = (club, user) => { if (club !== user.club) throw fail(403, "not_your_club"); };

// `readHost` turns what the browser sent about one person into what is stored.
function readPoster(input, club, createdAt, readHost) {
  if (!ID.test(input?.id ?? "")) throw fail(400, "invalid_poster");
  const { event = {}, club: { description, about } = {}, art = {}, hosts } = input;
  const start = text(event.start, 16);
  if (start && (!START.test(start) || Number.isNaN(Date.parse(start)))) throw fail(400, "invalid_date");
  return {
    id: input.id,
    createdAt,
    seed: matching(input.seed, COLOR, "#6C6BD0"),
    font: matching(input.font, ID, null),
    club: { name: club, description: text(description, 90), about: text(about, 200) },
    event: {
      title: text(event.title, 28, true),
      summary: text(event.summary, 90),
      details: text(event.details, 400),
      start,
      location: text(event.location, 30),
    },
    art: {
      kind: art.kind === "drawing" ? "drawing" : "photo",
      drawing: matching(art.drawing, ID, "robot"),
      photo: photo(art.photo),
      shape: matching(art.shape, ID, "full"),
      x: number(art.x, 0, 100, 50),
      y: number(art.y, 0, 100, 50),
      zoom: number(art.zoom, 1, 3, 1),
    },
    hosts: (Array.isArray(hosts) ? hosts : []).slice(0, MAX_HOSTS).map(readHost),
  };
}

function photoKind(body) {
  if (body.subarray(0, 4).toString("latin1") === "RIFF" && body.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  if (body.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (body.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return "png";
  throw fail(415, "unsupported_media_type");
}

// The clubs with their communities, their events, and requests to join. Everyone who is logged in can
// read the first two and ask to join. Admins change what belongs to their club and see the requests for it.
export function createClubs({ folder, auth }) {
  const file = join(folder, "clubs.json");
  const photos = join(folder, "photos");
  const data = loadJson(file, seed());
  const checkRate = rateLimit(60, 60_000);

  const save = () => saveJson(file, { version: 1, ...data });
  // People behind an event are stored by account, so their name and photo are always what they show now.
  const withPeople = (poster) => ({
    ...poster,
    hosts: poster.hosts.flatMap((host) => {
      if (!host.user) return host;
      const person = auth.person(host.user);
      return person ? { ...host, name: person.name, photo: person.photo?.slice(1) ?? null } : [];
    }),
  });
  const view = (user) => ({
    clubs: data.clubs,
    posters: data.posters.map(withPeople),
    requests: user.admin
      ? data.requests.filter(({ club }) => club === user.club).map((request) => ({ ...request, login: auth.person(request.user)?.name ?? null }))
      : data.requests.filter((request) => request.user === user.id),
  });

  auth.on("remove", (id, { messages: erasing }) => {
    const isTheirs = ({ user }) => user === id;
    if (!erasing || !(data.requests.some(isTheirs) || data.posters.some(({ hosts }) => hosts.some(isTheirs)))) return;
    data.requests = data.requests.filter((request) => !isTheirs(request));
    data.posters = data.posters.map((poster) => ({ ...poster, hosts: poster.hosts.filter((host) => !isTheirs(host)) }));
    save();
  });

  const forAdmins = {
    poster(input, user) {
      const at = data.posters.findIndex(({ id }) => id === input.id);
      if (at >= 0) checkOwn(data.posters[at].club.name, user);
      if (at < 0 && data.posters.length >= MAX_POSTERS) throw fail(503, "full");
      const old = data.posters[at];
      const readHost = (host) => {
        const role = text(host?.role, 24);
        if (typeof host?.user === "string" && (auth.canHost(host.user, user) || old?.hosts.some((other) => other.user === host.user))) {
          return { id: matching(host.id, ID, randomUUID()), user: host.user, role };
        }
        // Names typed in before people were picked by username can stay, but not be added.
        const typed = !host?.user && old?.hosts.find((other) => !other.user && other.id === host?.id);
        if (!typed) throw fail(400, "invalid_host");
        return { ...typed, role };
      };
      const poster = readPoster(input, user.club, old?.createdAt ?? Date.now(), readHost);
      if (at < 0) data.posters.push(poster);
      else data.posters[at] = poster;
    },

    "poster-remove"({ id }, user) {
      const old = data.posters.find((poster) => poster.id === id);
      if (!old) throw fail(404, "not_found");
      checkOwn(old.club.name, user);
      data.posters = data.posters.filter((poster) => poster.id !== id);
    },

    // Without a room this makes a new community. The room never changes, since it holds the messages.
    club(input, user) {
      const old = data.clubs.find(({ room }) => room === input.room);
      if (input.room && !old) throw fail(404, "not_found");
      if (old) checkOwn(old.club, user);
      if (!old && data.clubs.length >= MAX_CLUBS) throw fail(503, "full");
      const club = {
        room: old?.room ?? `community:${randomUUID()}`,
        name: text(input.name, 30, true),
        club: user.club,
        seed: matching(input.seed, COLOR, "#6C6BD0"),
        banner: photo(input.banner),
        logo: input.logo === true,
      };
      if (data.clubs.some((other) => other !== old && other.name.toLowerCase() === club.name.toLowerCase())) throw fail(409, "name_taken");
      if (old) Object.assign(old, club);
      else data.clubs.push(club);
    },

    decide({ id, status }, user) {
      const request = data.requests.find((other) => other.id === id);
      if (!request) throw fail(404, "not_found");
      checkOwn(request.club, user);
      if (!["pending", "accepted", "declined"].includes(status)) throw fail(400, "invalid_status");
      if (request.status === status) return;
      request.status = status;
      // An answer is news to the person who asked, until they have seen it.
      if (status === "pending") delete request.seen;
      else request.seen = false;
    },
  };

  const forEveryone = {
    // Marks answers as read. Only the ones listed, so one that arrives meanwhile is still news.
    seen({ ids }, user) {
      if (!Array.isArray(ids)) throw fail(400, "invalid_request");
      for (const request of data.requests) {
        if (request.user === user.id && request.seen === false && ids.includes(request.id)) request.seen = true;
      }
    },

    join({ club, why, experience }, user) {
      if (user.admin) throw fail(403, "forbidden");
      if (!data.clubs.some((other) => other.club === club)) throw fail(404, "not_found");
      const old = data.requests.find((request) => request.user === user.id && request.club === club);
      if (old && old.status !== "declined") throw fail(409, "already_asked");
      const request = {
        id: randomUUID(),
        club,
        user: user.id,
        // From the login, never from the browser.
        name: user.login,
        why: text(why, 500, true),
        experience: text(experience, 300),
        status: "pending",
        at: Date.now(),
      };
      data.requests = [...data.requests.filter((other) => other !== old), request];
    },
  };

  const upload = async (request, response) => {
    // Browsers ask first before sending this type from another website, and are never told yes.
    if (!request.headers["content-type"]?.startsWith("image/")) throw fail(415, "unsupported_media_type");
    const body = await readBody(request, MAX_PHOTO_BYTES);
    const name = `${randomUUID()}.${photoKind(body)}`;
    mkdirSync(photos, { recursive: true });
    writeFileSync(join(photos, name), body, { mode: 0o600 });
    sendJson(response, 200, { photo: `${PHOTOS}${name}`.slice(1) });
  };

  const sendPhoto = async (response, name) => {
    if (!PHOTO_FILE.test(name)) throw fail(404, "not_found");
    const body = await readFile(join(photos, name)).catch(() => { throw fail(404, "not_found"); });
    response.writeHead(200, {
      "Content-Type": PHOTO_TYPES[name.split(".")[1]],
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(body);
  };

  return {
    async handle(request, response, next) {
      const { pathname } = new URL(request.url ?? "/", "http://localhost");
      if (pathname !== BASE && !pathname.startsWith(`${BASE}/`)) return next();
      try {
        const user = auth.requireUser(request);
        if (request.method === "GET") {
          if (pathname === BASE) return sendJson(response, 200, view(user));
          if (pathname.startsWith(PHOTOS)) return await sendPhoto(response, pathname.slice(PHOTOS.length));
          throw fail(404, "not_found");
        }
        if (request.method !== "POST") throw fail(405, "method_not_allowed");
        checkRate(user.id);
        const name = pathname.slice(BASE.length + 1);
        const adminOnly = name === "photos" || Object.hasOwn(forAdmins, name);
        if (!adminOnly && !Object.hasOwn(forEveryone, name)) throw fail(404, "not_found");
        if (adminOnly && !user.admin) throw fail(403, "forbidden");
        if (name === "photos") return await upload(request, response);
        const input = await readJson(request);
        (adminOnly ? forAdmins : forEveryone)[name](input, user);
        save();
        sendJson(response, 200, view(user));
      } catch (error) {
        sendError(response, error);
      }
    },
  };
}
