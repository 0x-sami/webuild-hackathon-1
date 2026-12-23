import { useEffect, useState } from "react";
import { signedOut } from "./account";

const API = "/api/community";
const RETRY_MS = 4000;

const ERRORS = {
	too_fast: "That's a lot at once. Wait a few seconds and try again.",
	not_found: "That message was deleted.",
	full: "The community is full right now. Try again later.",
};

async function post(path, body)
{
	let response;
	let result;
	try
	{
		response = await fetch(`${API}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
		result = await response.json();
	}
	catch { throw new Error("Couldn't reach the community. Check your connection and try again."); }
	if (response.status === 401) signedOut();
	if (!response.ok) throw new Error(ERRORS[result.error] ?? "That didn't work. Try again.");
	return result;
}

export const sendMessage = (room, text, parent) => post("messages", { room, text, parent });
export const likeMessage = (id, liked) => post("likes", { id, liked });
export const deleteMessage = (id) => post("remove", { id });

async function checkLogin()
{
	try
	{
		const { user } = await (await fetch("/api/auth/me")).json();
		if (!user) signedOut();
	}
	catch { /* Offline; the room keeps trying. */ }
}

const EMPTY = { room: null, messages: [], online: 0, status: "connecting" };

// A live view of one room; pass null to listen to nothing.
export function useRoom(room)
{
	const [state, setState] = useState(EMPTY);

	useEffect(() =>
	{
		if (!room) return;
		let source;
		let retry;
		const update = (change) => setState((now) => ({ ...(now.room === room ? now : { ...EMPTY, room }), ...change(now.room === room ? now : EMPTY) }));
		const on = (event, change) => source.addEventListener(event, ({ data }) => update((now) => change(JSON.parse(data), now)));

		const connect = () =>
		{
			source = new EventSource(`${API}/stream?${new URLSearchParams({ room })}`);
			on("init", (messages) => ({ messages, status: "live" }));
			on("online", (online) => ({ online }));
			on("add", (message, now) => ({ messages: [...now.messages, message] }));
			on("change", (message, now) => ({ messages: now.messages.map((other) => (other.id === message.id ? message : other)) }));
			on("remove", (ids, now) => ({ messages: now.messages.filter(({ id }) => !ids.includes(id)) }));
			on("person", (person, now) => ({ messages: now.messages.map((other) => (other.author === person.author ? { ...other, ...person } : other)) }));
			source.onerror = () =>
			{
				update(() => ({ status: "offline" }));
				// Browsers reconnect by themselves, except after an error answer. That may mean the login ended.
				if (source.readyState !== EventSource.CLOSED) return;
				retry = setTimeout(connect, RETRY_MS);
				checkLogin();
			};
		};
		connect();
		return () =>
		{
			clearTimeout(retry);
			source.close();
		};
	}, [room]);

	return state.room === room ? state : EMPTY;
}

export const clock = (at) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export function ago(at)
{
	const minutes = Math.max(0, Math.floor((Date.now() - at) / 60_000));
	if (minutes < 1) return "now";
	if (minutes < 60) return `${minutes}m`;
	if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h`;
	return `${Math.floor(minutes / 60 / 24)}d`;
}
