import { signedOut } from "./account";

const ERRORS = {
	too_fast: "That's a lot at once. Wait a minute and try again.",
	not_found: "That idea was withdrawn in the meantime.",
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
	catch { throw new Error("Couldn't reach SPARK. Check your connection and try again."); }
	if (response.status === 401) signedOut();
	if (!response.ok) throw new Error(ERRORS[result.error] ?? "That didn't work. Try again.");
	return result;
}

// What only Sparklers can do: decide on club ideas, and keep people out.
export const loadIdeas = async () => (await ask("clubs")).ideas;
export const reviewIdea = async (id, status) => (await ask("clubs/review", { id, status })).ideas;
export const loadBans = async () => (await ask("auth/bans")).bans;
export const ban = async (login) => (await ask("auth/ban", { login })).bans;
export const unban = async (login) => (await ask("auth/unban", { login })).bans;
