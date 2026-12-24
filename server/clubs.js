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
const MAX_ACHIEVEMENTS = 500;
const MAX_IDEAS = 1000;
const MAX_OWN_IDEAS = 3;
const ID = /^[\w-]{1,64}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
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

// The clubs with their communities, events, members and achievements, and requests to join. Everyone who is
// logged in can read all but the requests, and ask to join. Admins change what belongs to their club and see the requests for it.
export function createClubs({ folder, auth }) {
  const file = join(folder, "clubs.json");
  const photos = join(folder, "photos");
  const data = loadJson(file, seed());
  // Files from before there were achievements and ideas.
  data.achievements ??= [];
  data.ideas ??= [];
  const checkRate = rateLimit(60, 60_000);
  // Students only need photos for a club idea. Files take up space, so they get far fewer than admins.
  const checkStudentPhotos = rateLimit(20, 60 * 60_000);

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
    achievements: data.achievements,
    // Who voted what stays here; everyone gets the score and their own vote.
    // Ideas are for everyone once a Sparkler approved them, and until then only for whoever sent them.
    ideas: data.ideas.flatMap(({ user: id, votes = {}, status = "pending", ...idea }) => {
      const visible = status === "approved" || id === user.id || (user.sparkler && status === "pending");
      const author = visible && auth.person(id);
      const score = Object.values(votes).reduce((sum, vote) => sum + vote, 0);
      return author ? { ...idea, status, author, mine: id === user.id, score, vote: votes[user.id] ?? 0 } : [];
    }),
    // Whoever was accepted, without what they wrote to the admins.
    members: data.requests.flatMap(({ club, user: id, status, role = "" }) => {
      const person = status === "accepted" && auth.person(id);
      return person ? { club, role, ...person } : [];
    }),
    requests: user.admin
      ? data.requests.filter(({ club }) => club === user.club).map((request) => ({ ...request, login: auth.person(request.user)?.name ?? null }))
      : data.requests.filter((request) => request.user === user.id),
  });

  auth.on("remove", (id, { messages: erasing }) => {
    const isTheirs = ({ user }) => user === id;
    const voted = ({ votes }) => votes?.[id] !== undefined;
    if (!erasing || !(data.requests.some(isTheirs) || data.ideas.some((idea) => isTheirs(idea) || voted(idea)) || data.posters.some(({ hosts }) => hosts.some(isTheirs)))) return;
    data.requests = data.requests.filter((request) => !isTheirs(request));
    data.ideas = data.ideas.filter((idea) => !isTheirs(idea));
    for (const idea of data.ideas.filter(voted)) delete idea.votes[id];
    data.posters = data.posters.map((poster) => ({ ...poster, hosts: poster.hosts.filter((host) => !isTheirs(host)) }));
    save();
  });

  const forPosters = {
    poster(input, user) {
      const at = data.posters.findIndex(({ id }) => id === input.id);
      // Sparklers change any event, but events are made by the clubs.
      if (at < 0 && user.sparkler) throw fail(404, "not_found");
      if (at >= 0 && !user.sparkler) checkOwn(data.posters[at].club.name, user);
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
      const poster = readPoster(input, user.sparkler ? old.club.name : user.club, old?.createdAt ?? Date.now(), readHost);
      if (at < 0) data.posters.push(poster);
      else data.posters[at] = poster;
    },

    "poster-remove"({ id }, user) {
      const old = data.posters.find((poster) => poster.id === id);
      if (!old) throw fail(404, "not_found");
      if (!user.sparkler) checkOwn(old.club.name, user);
      data.posters = data.posters.filter((poster) => poster.id !== id);
    },
  };

  const forAdmins = {
    ...forPosters,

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

    // Without an id this adds a new one.
    achievement(input, user) {
      const old = data.achievements.find(({ id }) => id === input.id);
      if (input.id && !old) throw fail(404, "not_found");
      if (old) checkOwn(old.club, user);
      if (!old && data.achievements.length >= MAX_ACHIEVEMENTS) throw fail(503, "full");
      const date = text(input.date, 10);
      if (date && (!DAY.test(date) || Number.isNaN(Date.parse(date)))) throw fail(400, "invalid_date");
      const achievement = { id: old?.id ?? randomUUID(), club: user.club, title: text(input.title, 60, true), date, details: text(input.details, 300) };
      if (old) Object.assign(old, achievement);
      else data.achievements.push(achievement);
    },

    "achievement-remove"({ id }, user) {
      const old = data.achievements.find((achievement) => achievement.id === id);
      if (!old) throw fail(404, "not_found");
      checkOwn(old.club, user);
      data.achievements = data.achievements.filter((achievement) => achievement !== old);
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

    // An idea for a new club, for everyone to vote on after a Sparkler approves it.
    idea(input, user) {
      if (user.admin) throw fail(403, "forbidden");
      if (data.ideas.length >= MAX_IDEAS) throw fail(503, "full");
      if (data.ideas.filter((idea) => idea.user === user.id && idea.status !== "declined").length >= MAX_OWN_IDEAS) throw fail(409, "too_many_ideas");
      data.ideas.push({
        id: randomUUID(),
        user: user.id,
        login: user.login,
        name: text(input.name, 30, true),
        purpose: text(input.purpose, 500, true),
        need: text(input.need, 500, true),
        audience: text(input.audience, 500, true),
        logo: photo(input.logo),
        banner: photo(input.banner),
        status: "pending",
        votes: {},
        at: Date.now(),
      });
    },

    // 1 is up, -1 is down, and 0 takes a vote back.
    vote({ id, vote }, user) {
      const idea = data.ideas.find((other) => other.id === id && other.status === "approved");
      if (!idea) throw fail(404, "not_found");
      if (![1, 0, -1].includes(vote)) throw fail(400, "invalid_vote");
      idea.votes ??= {};
      if (vote === 0) delete idea.votes[user.id];
      else idea.votes[user.id] = vote;
    },

    "idea-remove"({ id }, user) {
      const idea = data.ideas.find((other) => other.id === id && other.user === user.id);
      if (!idea) throw fail(404, "not_found");
      data.ideas = data.ideas.filter((other) => other !== idea);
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

  const viewForSparklers = (user) => {
    const { ideas, clubs, members, posters } = view(user);
    return { ideas, posters, clubs: [...new Set(clubs.map(({ club }) => club))], members };
  };
  const membership = ({ club, user }) => {
    const found = data.requests.find((request) => request.club === club && request.user === user && request.status === "accepted");
    if (!found) throw fail(404, "not_found");
    return found;
  };

  const forSparklers = {
    ...forPosters,

    // Being a member is having an accepted request, so this accepts theirs or makes one.
    "member-add"({ club, user: id }, user) {
      if (typeof id !== "string" || !auth.canHost(id, user) || !data.clubs.some((other) => other.club === club)) throw fail(404, "not_found");
      const old = data.requests.find((request) => request.club === club && request.user === id);
      if (old?.status === "accepted") return;
      if (old) Object.assign(old, { status: "accepted", seen: false });
      else data.requests.push({ id: randomUUID(), club, user: id, name: auth.person(id).name, why: "", experience: "", added: true, status: "accepted", seen: false, at: Date.now() });
    },
    // They can ask to join again.
    "member-remove"(input) {
      const old = membership(input);
      data.requests = data.requests.filter((request) => request !== old);
    },
    "member-role"(input) {
      membership(input).role = text(input.role, 24);
    },

    // Declining removes an idea for good. Only its name is left, to tell whoever sent it.
    review({ id, status }) {
      const at = data.ideas.findIndex((other) => other.id === id && other.status !== "declined");
      if (at < 0) throw fail(404, "not_found");
      if (!["approved", "declined"].includes(status)) throw fail(400, "invalid_status");
      const { user, name, at: sentAt } = data.ideas[at];
      if (status === "approved") data.ideas[at].status = status;
      else data.ideas[at] = { id, user, name, status, at: sentAt };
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
        const user = auth.requireAnyone(request);
        if (request.method === "GET") {
          if (pathname === BASE) return sendJson(response, 200, user.sparkler ? viewForSparklers(user) : view(user));
          if (pathname.startsWith(PHOTOS)) return await sendPhoto(response, pathname.slice(PHOTOS.length));
          throw fail(404, "not_found");
        }
        if (request.method !== "POST") throw fail(405, "method_not_allowed");
        checkRate(user.id);
        const name = pathname.slice(BASE.length + 1);
        // Sparklers decide on ideas, events and who is in a club, and change nothing else.
        if (!user.sparkler && Object.hasOwn(forSparklers, name) && !Object.hasOwn(forAdmins, name)) throw fail(403, "forbidden");
        if (user.sparkler && name !== "photos") {
          if (!Object.hasOwn(forSparklers, name)) throw fail(403, "forbidden");
          forSparklers[name](await readJson(request), user);
          save();
          return sendJson(response, 200, viewForSparklers(user));
        }
        const adminOnly = Object.hasOwn(forAdmins, name);
        if (!adminOnly && name !== "photos" && !Object.hasOwn(forEveryone, name)) throw fail(404, "not_found");
        if (adminOnly && !user.admin) throw fail(403, "forbidden");
        if (name === "photos") {
          if (!user.admin && !user.sparkler) checkStudentPhotos(user.id);
          return await upload(request, response);
        }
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
