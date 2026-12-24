import { useSyncExternalStore } from "react";
import { signedOut } from "./account";
import { MAX_IDEAS } from "./limits";

const API = "/api/clubs";

export const ERRORS = {
	too_fast: "That's a lot at once. Wait a minute and try again.",
	too_many_ideas: `You have ${MAX_IDEAS} ideas in already. Withdraw one to send another.`,
	name_taken: "There is already a community with that name.",
	already_asked: "You already asked to join this club.",
	not_found: "That was removed in the meantime.",
	full: "There's no room for more.",
	forbidden: "Only admins can do that.",
	not_your_club: "That belongs to another club.",
	invalid_text: "Some of the text is missing or too long.",
	invalid_host: "Someone you added is no longer on Spark. Remove them and try again.",
	invalid_date: "That date isn't valid.",
	request_too_large: "That picture is too big.",
};

// The chat for everyone, shown above the clubs' own communities.
export const GENERAL = { room: "global", name: "General", about: "Everyone on Spark, about anything.", seed: "#8A8A80" };

// The clubs' communities, events, members and achievements, and requests to join: those for their club for admins, otherwise your own.
// `ideas` are everyone's approved ideas for new clubs, and all of your own.
let state = { clubs: [], posters: [], members: [], achievements: [], requests: [], ideas: [], status: "loading" };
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
	catch { throw new Error("Couldn't reach Spark. Check your connection and try again."); }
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
export async function uploaded(photo)
{
	if (!photo || typeof photo === "string") return photo ?? null;
	return (await ask("/photos", { method: "POST", headers: { "Content-Type": photo.type }, body: photo })).photo;
}

export async function saveEvent(poster)
{
	await post("/poster", { ...poster, art: { ...poster.art, photo: await uploaded(poster.art.photo) } });
}

export const removeEvent = (id) => post("/poster-remove", { id });
export const saveClub = async (club) => post("/club", { ...club, banner: await uploaded(club.banner) });
export const saveAchievement = (achievement) => post("/achievement", achievement);
export const removeAchievement = (id) => post("/achievement-remove", { id });
export const askToJoin = (form) => post("/join", form);
export const submitIdea = async (idea) => post("/idea", { ...idea, logo: await uploaded(idea.logo), banner: await uploaded(idea.banner) });
export const voteIdea = (id, vote) => post("/vote", { id, vote });
export const removeIdea = (id) => post("/idea-remove", { id });
export const decide = (id, status) => post("/decide", { id, status });
export const markSeen = (ids) => post("/seen", { ids });

// The two ideas to show: the one with the highest score, and the newest of the others. Of equal scores the oldest wins.
export function featuredIdeas(ideas)
{
	if (ideas.length === 0) return [];
	const top = ideas.reduce((best, idea) => (idea.score > best.score || (idea.score === best.score && idea.at < best.at) ? idea : best));
	const others = ideas.filter((idea) => idea !== top);
	if (others.length === 0) return [{ label: "Most upvoted", idea: top }];
	return [{ label: "Most upvoted", idea: top }, { label: "Newest", idea: others.reduce((latest, idea) => (idea.at > latest.at ? idea : latest)) }];
}

export const isSameClub = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
