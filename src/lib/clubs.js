import { useSyncExternalStore } from "react";
import { signedOut } from "./account";

const API = "/api/clubs";

const ERRORS = {
	too_fast: "That's a lot at once. Wait a minute and try again.",
	name_taken: "There is already a community with that name.",
	already_asked: "You already asked to join this club.",
	not_found: "That was removed in the meantime.",
	full: "There's no room for more.",
	forbidden: "Only admins can do that.",
	not_your_club: "That belongs to another club.",
	invalid_text: "Some of the text is missing or too long.",
	invalid_date: "That date isn't valid.",
	request_too_large: "That picture is too big.",
};

// The chat for everyone, shown above the clubs' own communities.
export const GENERAL = { room: "global", name: "General", about: "Everyone on ClubHub, about anything.", seed: "#8A8A80" };

// The clubs' communities, their events, and requests to join: those for their club for admins, otherwise your own.
let state = { clubs: [], posters: [], requests: [], status: "loading" };
const listeners = new Set();
const update = (next) =>
{
	state = { ...state, ...next };
	listeners.forEach((listener) => listener());
};
const subscribe = (listener) =>
{
	listeners.add(listener);
	return () => listeners.delete(listener);
};
export const useClubs = () => useSyncExternalStore(subscribe, () => state);
export const clubsNow = () => state;

async function ask(path, options)
{
	let response;
	let result;
	try
	{
		response = await fetch(`${API}${path}`, options);
		result = await response.json();
	}
	catch { throw new Error("Couldn't reach ClubHub. Check your connection and try again."); }
	if (response.status === 401) signedOut();
	if (!response.ok) throw new Error(ERRORS[result.error] ?? "That didn't work. Try again.");
	return result;
}

const post = async (path, body) =>
{
	const data = await ask(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
	update({ ...data, status: "ready" });
};

export async function refreshClubs()
{
	try { update({ ...await ask(""), status: "ready" }); }
	// What was loaded before is still worth showing.
	catch { if (state.status !== "ready") update({ status: "offline" }); }
}

// Photos chosen in a form are blobs; ones that are already on the server are paths.
async function uploaded(photo)
{
	if (!photo || typeof photo === "string") return photo ?? null;
	return (await ask("/photos", { method: "POST", headers: { "Content-Type": photo.type }, body: photo })).photo;
}

export async function saveEvent(poster)
{
	const [photo, hosts] = await Promise.all([
		uploaded(poster.art.photo),
		Promise.all(poster.hosts.map(async (host) => ({ ...host, photo: await uploaded(host.photo) }))),
	]);
	await post("/poster", { ...poster, art: { ...poster.art, photo }, hosts });
}

export const removeEvent = (id) => post("/poster-remove", { id });
export const saveClub = async (club) => post("/club", { ...club, banner: await uploaded(club.banner) });
export const askToJoin = (form) => post("/join", form);
export const decide = (id, status) => post("/decide", { id, status });
export const markSeen = (ids) => post("/seen", { ids });

export const isSameClub = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
