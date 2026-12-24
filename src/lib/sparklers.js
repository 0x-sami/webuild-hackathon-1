import { signedOut } from "./account";
import { ERRORS as CLUB_ERRORS, uploaded } from "./clubs";

const ERRORS = {
	...CLUB_ERRORS,
	too_fast: "That's a lot at once. Wait a minute and try again.",
	not_found: "That was changed or removed in the meantime. Reload and try again.",
	invalid_login: "That isn't a 42 username.",
	forbidden: "Admin accounts can't be banned.",
};

async function ask(path, body)
{
	let response;
	let result;
	try
	{
		response = await fetch(`/api/${path}`, body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
		result = await response.json();
	}
	catch { throw new Error("Couldn't reach Spark. Check your connection and try again."); }
	if (response.status === 401) signedOut();
	if (!response.ok) throw new Error(ERRORS[result.error] ?? "That didn't work. Try again.");
	return result;
}

// What only Sparklers can do: decide on club ideas, change events and who is in a club, and keep people out.
export const loadIdeas = async () => (await ask("clubs")).ideas;
export const reviewIdea = async (id, status) => (await ask("clubs/review", { id, status })).ideas;
// { posters, clubs, members }, where `clubs` are names and every member has a `club` and a `role` in it.
export const loadClubs = () => ask("clubs");
export const changeEvent = async (poster) => ask("clubs/poster", { ...poster, art: { ...poster.art, photo: await uploaded(poster.art.photo) } });
export const deleteEvent = (id) => ask("clubs/poster-remove", { id });
export const addMember = (club, user) => ask("clubs/member-add", { club, user });
export const removeMember = (club, user) => ask("clubs/member-remove", { club, user });
export const setRole = (club, user, role) => ask("clubs/member-role", { club, user, role });
// Everyone who has logged in, with the shared logins last.
export const loadUsers = async () => (await ask("auth/users")).users;
export const loadBans = async () => (await ask("auth/bans")).bans;
export const ban = async (login) => (await ask("auth/ban", { login })).bans;
export const unban = async (login) => (await ask("auth/unban", { login })).bans;
