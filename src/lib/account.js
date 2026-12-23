import { useSyncExternalStore } from "react";
import { allowMotion } from "./motion";

// Who is logged in. `status` is "loading", "in", "out" or "offline".
const listeners = new Set();
let state = { status: "loading", user: null, configured: true, clubs: [] };

const update = (next) =>
{
	state = { ...state, ...next };
	allowMotion(state.user?.settings.animations ?? true);
	listeners.forEach((listener) => listener());
};

export const useAccount = () => useSyncExternalStore((listener) =>
{
	listeners.add(listener);
	return () => listeners.delete(listener);
}, () => state);

export async function loadAccount()
{
	update({ status: "loading" });
	try
	{
		const response = await fetch("/api/auth/me");
		if (!response.ok) throw new Error();
		const { user, configured, clubs } = await response.json();
		update({ status: user ? "in" : "out", user, configured, clubs });
	}
	catch { update({ status: "offline" }); }
}

// Called when the server says the session has ended.
export const signedOut = () => update({ status: "out", user: null });

async function post(path, body = {})
{
	let response;
	try { response = await fetch(`/api/auth/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); }
	catch { throw new Error("Couldn't reach ClubHub. Check your connection and try again."); }
	if (response.status === 401) signedOut();
	if (!response.ok) throw new Error("That didn't work. Try again.");
	return response.json();
}

const LOGIN_ERRORS = { 403: "That's not the password.", 429: "Too many tries. Wait a minute." };

export async function logInAsAdmin(club, password)
{
	let response;
	try { response = await fetch("/api/auth/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ club, password }) }); }
	catch { throw new Error("The server can't be reached right now."); }
	if (!response.ok) throw new Error(LOGIN_ERRORS[response.status] ?? "That didn't work. Try again.");
	update({ status: "in", user: await response.json() });
}

export const changeSettings = async (settings) => update({ user: await post("settings", settings) });

export async function logOut(everywhere = false)
{
	await post("logout", { everywhere });
	signedOut();
}

export async function deleteAccount()
{
	await post("delete");
	signedOut();
}

// The logged-in user in the shape messages use.
export const asPerson = ({ id, login, photo }) => ({ author: id, name: login, photo });
