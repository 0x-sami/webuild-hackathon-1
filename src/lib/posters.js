import { useSyncExternalStore } from "react";
import { DEFAULT_FONT } from "./fonts";
import { DEFAULT_SEED } from "./theme";

// Posters live in this browser's IndexedDB, photos included. To share them between people, replace
// `readAll`, `write` and `erase` with calls to a server; nothing else knows where posters come from.
const DATABASE = "clubhub";
const SAMPLES_URL = `${import.meta.env.BASE_URL}sample-posters.json`;
const SAMPLES_LOADED = "clubhub.samples-loaded";

let state = { posters: [], ready: false };
const listeners = new Set();
let database = null;
let loading = null;

const publish = (posters) =>
{
	state = { posters, ready: true };
	listeners.forEach((listener) => listener());
};

const settle = (request) => new Promise((resolve, reject) =>
{
	request.onsuccess = () => resolve(request.result);
	request.onerror = () => reject(request.error);
});

function openDatabase()
{
	const request = indexedDB.open(DATABASE, 1);
	request.onupgradeneeded = () => request.result.createObjectStore("posters", { keyPath: "id" });
	return settle(request);
}

function finished(transaction)
{
	return new Promise((resolve, reject) =>
	{
		transaction.oncomplete = resolve;
		transaction.onerror = transaction.onabort = () => reject(transaction.error);
	});
}

const readAll = () => settle(database.transaction("posters").objectStore("posters").getAll());

async function write(posters)
{
	if (!database) throw new Error("no storage");
	const transaction = database.transaction("posters", "readwrite");
	posters.forEach((poster) => transaction.objectStore("posters").put(poster));
	await finished(transaction);
}

async function erase(ids)
{
	if (!database) return;
	const transaction = database.transaction("posters", "readwrite");
	ids.forEach((id) => transaction.objectStore("posters").delete(id));
	await finished(transaction);
}

const ordered = (posters) => [...posters].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0) || String(a.id).localeCompare(String(b.id)));

async function fetchSamples()
{
	const response = await fetch(SAMPLES_URL);
	if (!response.ok) throw new Error("no samples");
	return response.json();
}

async function load()
{
	let posters = [];
	try
	{
		database = await openDatabase();
		posters = await readAll();
	}
	catch
	{
		// Storage can be blocked, for example in private windows. Posters then last for this visit.
		database = null;
	}

	try
	{
		if (!localStorage.getItem(SAMPLES_LOADED))
		{
			const samples = await fetchSamples();
			await write(samples).catch(() => {});
			localStorage.setItem(SAMPLES_LOADED, "yes");
			posters = [...posters, ...samples];
		}
	}
	catch { /* The app works without samples. */ }

	publish(ordered(posters));
}

export const loadPosters = () => (loading ??= load());

// Resolves to false when the poster is on screen but could not be stored for next time.
export async function savePoster(poster)
{
	publish(ordered([...state.posters.filter(({ id }) => id !== poster.id), poster]));
	try
	{
		await write([poster]);
		return true;
	}
	catch
	{
		return false;
	}
}

export async function removePosters(ids)
{
	publish(state.posters.filter(({ id }) => !ids.includes(id)));
	await erase(ids).catch(() => {});
}

export async function restoreSamples()
{
	const samples = await fetchSamples();
	publish(ordered([...state.posters.filter((poster) => poster.mine), ...samples]));
	await write(samples).catch(() => {});
}

const subscribe = (listener) =>
{
	listeners.add(listener);
	return () => listeners.delete(listener);
};

export const usePosters = () => useSyncExternalStore(subscribe, () => state);

// crypto.randomUUID only exists on secure pages, which a phone testing over Wi-Fi is not.
export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export const blankPoster = () => ({
	id: newId(),
	mine: true,
	createdAt: Date.now(),
	seed: DEFAULT_SEED,
	font: DEFAULT_FONT,
	club: { name: "", description: "", about: "" },
	event: { title: "", summary: "", details: "", start: "", location: "" },
	art: { kind: "photo", drawing: "robot", photo: null, shape: "full", x: 50, y: 50, zoom: 1 },
	hosts: [{ id: newId(), name: "", role: "", photo: null }],
});

const SUMMARY_LIMIT = 6000;

// Plain-text facts for Lea, which only names clubs and events it has been given. Hosts are left out:
// people's names have no business being sent to a language model.
export const clubSummary = () => state.posters.map(({ club, event }) =>
	[
		`${club.name}: ${club.description} ${club.about}`,
		`Next event: "${event.title}" on ${eventDate(event)} at ${eventTime(event)}, ${event.location}. ${event.summary} ${event.details}`,
	].join(" "),
).join("\n").slice(0, SUMMARY_LIMIT);

const format = (options) =>
{
	const formatter = new Intl.DateTimeFormat("en-GB", options);
	return ({ start }) =>
	{
		const date = new Date(start);
		return Number.isNaN(date.getTime()) ? "" : formatter.format(date);
	};
};

export const eventDate = format({ weekday: "short", day: "numeric", month: "short" });
export const eventDay = format({ day: "numeric" });
export const eventWeekday = format({ weekday: "short" });
export const eventMonth = format({ month: "long", year: "numeric" });
export const eventLongWeekday = format({ weekday: "long" });
export const eventTime = format({ hour: "2-digit", minute: "2-digit" });
