import { useEffect, useRef, useState } from "react";
import { Check, ImagePlus, Pipette, Search, Trash2, X } from "lucide-react";
import { asHost, findPeople } from "../lib/account";
import { LIMITS } from "../lib/limits";
import { photoBlob, preparePhoto } from "../lib/photos";
import { SHAPES, shapeId } from "../lib/shapes";
import { SEEDS, colorsFromPhoto, theme } from "../lib/theme";
import { FONTS, DEFAULT_FONT, fontStyle } from "../lib/fonts";
import { CLOSE, SHEET } from "./ClubDetails";
import Field, { Count, INPUT } from "./Field";
import { Avatar } from "./Hosts";
import { DANGER, FILLED, TONAL } from "./Poster";
import { DRAWINGS } from "./PosterArt";
import PosterCard from "./PosterCard";

const MAX_HOSTS = 12;
const SEARCH_DELAY_MS = 200;
// A start is a date and time, only a date, or nothing yet.
const startOf = (date, time) => (time ? `${date}T${time.slice(0, 5)}` : date);
const between = (value, low, high) => Math.min(high, Math.max(low, value));

// The card on the poster, editable in place: drop or choose a photo, then drag it into position.
function CardStudio({ draft, onArt, onSeed, photoColors, onPhoto, busy })
{
	const { art } = draft;
	const file = useRef(null);
	const drag = useRef(null);
	const [over, setOver] = useState(false);
	const movable = art.kind === "photo" && art.photo;

	const nudge = (dx, dy) => onArt((now) => ({ x: between(now.x + dx, 0, 100), y: between(now.y + dy, 0, 100) }));

	const onKeyDown = (e) =>
	{
		const step = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key];
		if (!step || !movable) return;
		e.preventDefault();
		nudge(...step);
	};

	return (
		<div className="flex flex-col gap-4 pb-3 wide:h-full wide:min-h-0 wide:w-[44%] wide:shrink-0 wide:overflow-y-auto wide:border-l wide:border-(--line)">
			<div
				onDragOver={(e) => { e.preventDefault(); setOver(true); }}
				onDragLeave={() => setOver(false)}
				onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files[0]) onPhoto(e.dataTransfer.files[0]); }}
				className={`relative h-72 shrink-0 overflow-hidden rounded-2xl transition-shadow wide:h-auto wide:min-h-56 wide:flex-1 ${over ? "ring-4 ring-(--accent) ring-inset" : ""}`}
			>
				<PosterCard poster={draft} still className="absolute inset-0" />
				{movable && (
					<div
						role="group"
						tabIndex={0}
						aria-label="Photo position. Drag, or use the arrow keys."
						onKeyDown={onKeyDown}
						onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; }}
						onPointerMove={(e) =>
						{
							if (!drag.current) return;
							const { width, height } = e.currentTarget.getBoundingClientRect();
							nudge((drag.current.x - e.clientX) / width * 100, (drag.current.y - e.clientY) / height * 100);
							drag.current = { x: e.clientX, y: e.clientY };
						}}
						onPointerUp={() => { drag.current = null; }}
						onPointerCancel={() => { drag.current = null; }}
						className="absolute inset-0 cursor-grab touch-none rounded-[inherit] focus-visible:-outline-offset-4 active:cursor-grabbing"
					/>
				)}
				<button type="button" onClick={() => file.current.click()} disabled={busy} className={`press absolute flex h-12 items-center gap-2 whitespace-nowrap bg-(--tonal) px-5 font-semibold text-(--on-tonal) ${movable || art.kind === "drawing" ? "right-3 bottom-3" : "top-1/2 left-1/2 -translate-1/2"}`}>
					<ImagePlus size={20} aria-hidden="true" /> {busy ? "Adding photo" : movable ? "Change photo" : "Add your photo"}
				</button>
				<input ref={file} type="file" accept="image/*" hidden data-testid="photo" onChange={(e) => { if (e.target.files[0]) onPhoto(e.target.files[0]); e.target.value = ""; }} />
			</div>

			{movable && (
				<label className="flex items-center gap-3 px-4 text-sm font-semibold">
					Zoom
					<input type="range" min="1" max="3" step="0.02" value={art.zoom} onChange={(e) => onArt(() => ({ zoom: Number(e.target.value) }))} className="h-11 flex-1 accent-(--accent)" />
				</label>
			)}

			<fieldset className="px-4">
				<legend className="mb-2 text-sm font-semibold">Shape</legend>
				<div className="flex flex-wrap gap-1.5">
					{SHAPES.map(({ id, label, style }) => (
						<button key={id} type="button" aria-label={label} aria-pressed={shapeId(art.shape) === id} onClick={() => onArt(() => ({ shape: id }))} className={`press grid size-12 place-items-center rounded-2xl ${shapeId(art.shape) === id ? "bg-(--accent)" : "bg-(--surface-high)"}`}>
							<span className={`size-8 ${shapeId(art.shape) === id ? "bg-(--on-accent)" : "bg-(--soft-ink)"}`} style={style} />
						</button>
					))}
				</div>
			</fieldset>

			<fieldset className="px-4">
				<legend className="mb-2 text-sm font-semibold">{photoColors.length > 0 ? "Colour, starting with the ones in your photo" : "Colour"}</legend>
				<div className="flex flex-wrap gap-1.5">
					{[...new Set([...photoColors, ...SEEDS])].slice(0, SEEDS.length).map((seed) =>
					{
												const chosen = draft.seed.toLowerCase() === seed.toLowerCase();
						return (
							<button key={seed} type="button" aria-label={`Colour ${seed}`} aria-pressed={chosen} onClick={() => onSeed(seed)} className="grid size-11 place-items-center" style={{ background: theme(seed)["--art"] }}>
								{chosen && <span className="grid size-6 place-items-center rounded-md bg-(--surface)"><Check size={16} strokeWidth={3} aria-hidden="true" /></span>}
							</button>
						);
					})}
					<label className="relative grid size-11 cursor-pointer place-items-center rounded-md bg-(--tonal) text-(--on-tonal) focus-within:ring-2 focus-within:ring-(--accent)">
						<Pipette size={18} aria-hidden="true" />
						<input type="color" value={draft.seed} aria-label="Pick any colour" onChange={(e) => onSeed(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
					</label>
				</div>
			</fieldset>

			<fieldset className="px-4 pb-2">
				<legend className="mb-2 text-sm font-semibold">No photo? Use a drawing</legend>
				<div className="flex flex-wrap gap-1.5">
					{DRAWINGS.map(({ id, label }) =>
					{
						const chosen = art.kind === "drawing" && art.drawing === id;
						return (
							<button key={id} type="button" aria-label={label} aria-pressed={chosen} onClick={() => onArt(() => ({ kind: "drawing", drawing: id }))} className={`rounded-2xl p-0.5 ring-2 transition-shadow ${chosen ? "ring-(--accent)" : "ring-transparent"}`}>
								<PosterCard still poster={{ art: { kind: "drawing", drawing: id, shape: "full" } }} className="relative size-14 rounded-xl" />
							</button>
						);
					})}
					{art.kind === "drawing" && art.photo && (
						<button type="button" onClick={() => onArt(() => ({ kind: "photo" }))} className="press h-14 bg-(--tonal) px-5 text-sm text-(--on-tonal) font-semibold">Back to my photo</button>
					)}
				</div>
			</fieldset>
		</div>
	);
}

// Each choice shows the poster's own title, so picking a font is picking a look.
function FontPicker({ title, value, onChange })
{
	return (
		<fieldset className="col-span-2 min-w-0">
			<legend className="mb-1.5 px-1 text-sm font-semibold">Title font</legend>
			<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
				{FONTS.map(({ id, label }) => (
					<button
						key={id}
						type="button"
						aria-label={`${label} font`}
						aria-pressed={value === id}
						onClick={() => onChange(id)}
						className={`press min-w-0 rounded-2xl px-4 py-3 text-left ${value === id ? "bg-(--accent) text-(--on-accent)" : "bg-(--surface-high)"}`}
					>
						<span style={fontStyle(id)} className="block h-9 truncate text-2xl leading-9">{title.trim() || "Your title"}</span>
						<span className="block text-sm opacity-80">{label}</span>
					</button>
				))}
			</div>
		</fieldset>
	);
}

// Finds people by username. `taken` are the accounts that were already added.
function PeopleSearch({ taken, onPick })
{
	const [query, setQuery] = useState("");
	// The last answer, with the text it was for.
	const [found, setFound] = useState({ query: "", people: [], error: null });
	const wanted = query.trim();

	useEffect(() =>
	{
		if (!wanted) return;
		const controller = new AbortController();
		const timer = setTimeout(() => findPeople(wanted, controller.signal).then(
			(people) => setFound({ query: wanted, people, error: null }),
			(error) => { if (!controller.signal.aborted) setFound({ query: wanted, people: [], error: error.message }); },
		), SEARCH_DELAY_MS);
		return () =>
		{
			clearTimeout(timer);
			controller.abort();
		};
	}, [wanted]);

	const people = wanted ? found.people.filter(({ author }) => !taken.includes(author)) : [];
	const answered = wanted !== "" && found.query === wanted;
	const pick = (person) =>
	{
		onPick(person);
		setQuery("");
	};

	return (
		<div className="mt-3">
			<div className="relative">
				<Search size={18} className="pointer-events-none absolute inset-y-0 left-4 my-auto text-(--soft-ink)" aria-hidden="true" />
				<input
					type="search"
					aria-label="Add a person by username"
					placeholder="Add a person by username"
					autoComplete="off"
					autoCapitalize="none"
					spellCheck="false"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					onKeyDown={(e) =>
					{
						// Enter would otherwise save the whole poster.
						if (e.key !== "Enter") return;
						e.preventDefault();
						if (answered && people.length > 0) pick(people[0]);
					}}
					className={`${INPUT} pl-11`}
				/>
			</div>
			{people.length > 0 && (
				<ul aria-label="People found" className="mt-1 rounded-xl bg-(--surface-high) p-1">
					{people.map((person) => (
						<li key={person.author}>
							<button type="button" onClick={() => pick(person)} className="press flex w-full items-center gap-3 px-3 py-2 text-left">
								<Avatar host={asHost(person)} className="size-9 text-xs" />
								<span className="min-w-0 flex-1 truncate"><b className="font-semibold">{person.name}</b>{person.fullName && <span className="text-(--soft-ink)"> {person.fullName}</span>}</span>
								{person.role && <span className="shrink-0 text-sm text-(--soft-ink)">{person.role}</span>}
							</button>
						</li>
					))}
				</ul>
			)}
			<p role="status" className="mt-2 px-1 text-sm text-(--soft-ink) empty:hidden">
				{answered && people.length === 0 && (found.error ?? (found.people.length > 0 ? "They're already on the list." : `Nobody called "${wanted}" has logged in to SPARK yet.`))}
			</p>
		</div>
	);
}

// The people behind an event. Names and photos come from their accounts; only the role is typed.
function HostEditor({ hosts, canAdd, onChange })
{
	return (
		<fieldset>
			<legend className="display mb-3 text-2xl">Who's behind it</legend>
			<ul className="flex flex-col gap-2">
				{hosts.map((host) => (
					<li key={host.id} className="flex items-center gap-3">
						<Avatar host={host} className="size-11 text-sm" />
						<div className="grid min-w-0 flex-1 items-center gap-x-3 gap-y-1 sm:grid-cols-2">
							<span className="truncate font-semibold">{host.name}</span>
							<div className="relative">
								<input aria-label={`Role of ${host.name}`} placeholder="Role" maxLength={LIMITS.hostRole} value={host.role} onChange={(e) => onChange((now) => now.map((other) => (other.id === host.id ? { ...other, role: e.target.value } : other)))} className={`${INPUT} pr-16`} />
								<Count value={host.role} max={LIMITS.hostRole} className="pointer-events-none absolute inset-y-0 right-4 flex items-center" />
							</div>
						</div>
						<button type="button" aria-label={`Remove ${host.name}`} onClick={() => onChange((now) => now.filter(({ id }) => id !== host.id))} className="press grid size-11 shrink-0 place-items-center"><X size={18} /></button>
					</li>
				))}
			</ul>
			{canAdd && hosts.length < MAX_HOSTS && <PeopleSearch taken={hosts.map(({ user }) => user)} onPick={(person) => onChange((now) => [...now, asHost(person)])} />}
		</fieldset>
	);
}

// Mounted fresh for every poster it opens, so `poster` is only read once. `onSave` may throw, and then the
// editor stays open with everything still in it.
// `club` is given when the poster can only be for that one.
function PosterEditor({ poster, isNew, club: fixedClub, onSave, onDelete, onClose })
{
	const dialog = useRef(null);
	const upload = useRef(0);
	const [draft, setDraft] = useState(poster);
	const [photoColors, setPhotoColors] = useState([]);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const [asking, setAsking] = useState(null);
	const dirty = draft !== poster;
	const [date, time = ""] = draft.event.start.split("T");

	useEffect(() =>
	{
		const element = dialog.current;
		element.showModal();
		return () => element.close();
	}, []);

	useEffect(() =>
	{
		if (!poster.art.photo) return;
		let live = true;
		photoBlob(poster.art.photo).then(colorsFromPhoto).then((colors) => live && setPhotoColors(colors)).catch(() => {});
		return () => { live = false; };
	}, [poster]);

	const setArt = (change) => setDraft((now) => ({ ...now, art: { ...now.art, ...change(now.art) } }));
	const setSeed = (seed) => setDraft((now) => ({ ...now, seed }));
	const setEvent = (name) => (value) => setDraft((now) => ({ ...now, event: { ...now.event, [name]: value } }));
	const setClub = (name) => (value) => setDraft((now) => ({ ...now, club: { ...now.club, [name]: value } }));

	const addPhoto = async (file) =>
	{
		const turn = ++upload.current;
		setBusy(true);
		setError("");
		try
		{
			const photo = await preparePhoto(file);
			const colors = await colorsFromPhoto(photo).catch(() => []);
			if (turn !== upload.current) return;
			setPhotoColors(colors);
			setDraft((now) => ({ ...now, seed: colors[0] ?? now.seed, art: { ...now.art, kind: "photo", photo, x: 50, y: 50, zoom: 1 } }));
		}
		catch (problem)
		{
			if (turn === upload.current) setError(problem.message);
		}
		finally
		{
			if (turn === upload.current) setBusy(false);
		}
	};

	const finish = isNew ? "Finish poster" : "Save changes";
	const close = () => (dirty ? setAsking("discard") : onClose());

	const submit = async (e) =>
	{
		e.preventDefault();
		const trim = (fields) => Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value.trim()]));
		const event = trim(draft.event);
		const club = trim(draft.club);
		if (!event.title || !club.name) return setError("Add a title and a club name first.");
		if (event.start.startsWith("T")) return setError("Add a date to go with the time.");
		setBusy(true);
		setError("");
		try { await onSave({ ...draft, event, club, hosts: draft.hosts.map((host) => ({ ...host, role: host.role.trim() })) }); }
		catch (problem)
		{
			setError(problem.message);
			setBusy(false);
		}
	};

	return (
		<dialog ref={dialog} aria-label={isNew ? "New poster" : "Edit poster"} onCancel={(e) => { e.preventDefault(); close(); }} style={theme(draft.seed)} className={`${SHEET} transition-colors duration-150`}>
			<form onSubmit={submit} className="relative flex h-full flex-col">
				<div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain wide:flex-row-reverse wide:overflow-hidden">
					<CardStudio draft={draft} onArt={setArt} onSeed={setSeed} photoColors={photoColors} onPhoto={addPhoto} busy={busy} />
					<div className="flex flex-1 flex-col gap-8 p-5 wide:min-h-0 wide:overflow-y-auto wide:p-8">
						<h2 className="display hidden text-5xl wide:block">{isNew ? "New poster" : "Edit poster"}</h2>
						<div className="grid grid-cols-2 gap-4">
							<Field label="Title" required maxLength={LIMITS.title} placeholder="Garden picnic" value={draft.event.title} onChange={setEvent("title")} className="col-span-2" />
							<FontPicker title={draft.event.title} value={draft.font ?? DEFAULT_FONT} onChange={(font) => setDraft((now) => ({ ...now, font }))} />
							<Field label="Date" type="date" value={date} onChange={(value) => setEvent("start")(startOf(value, time))} />
							<Field label="Time" type="time" value={time} onChange={(value) => setEvent("start")(startOf(date, value))} />
							<Field label="Where" maxLength={LIMITS.location} placeholder="South lawn" value={draft.event.location} onChange={setEvent("location")} className="col-span-2" />
							<p className="col-span-2 -mt-1 px-1 text-sm text-(--soft-ink)">Leave out what isn't decided yet. The poster then says it is to be announced.</p>
							<Field label="In one sentence" maxLength={LIMITS.summary} placeholder="What will people do there?" value={draft.event.summary} onChange={setEvent("summary")} className="col-span-2" />
							<Field label="Details" area maxLength={LIMITS.details} placeholder="What to bring, how it runs, who it's for" value={draft.event.details} onChange={setEvent("details")} className="col-span-2" />
						</div>
						<fieldset className="grid gap-4">
							<legend className="display mb-3 text-2xl">{fixedClub ?? "The club"}</legend>
							{!fixedClub && <Field label="Club name" required maxLength={LIMITS.clubName} value={draft.club.name} onChange={setClub("name")} />}
							<Field label="About the club" area maxLength={LIMITS.about} value={draft.club.about} onChange={setClub("about")} />
						</fieldset>
						{/* Old posters that only exist in this browser have no accounts to search. */}
						{(fixedClub || draft.hosts.length > 0) && <HostEditor hosts={draft.hosts} canAdd={fixedClub !== undefined} onChange={(change) => setDraft((now) => ({ ...now, hosts: change(now.hosts) }))} />}
					</div>
				</div>

				{/* Also at the top, so finishing never means hunting for the end of the form. */}
				{!asking && <button type="submit" disabled={busy} className={`${FILLED} absolute top-4 right-18 z-10 h-12!`}><Check size={20} strokeWidth={2.5} aria-hidden="true" /> {isNew ? "Finish" : "Save"}</button>}
				<button type="button" onClick={close} aria-label="Close editor" className={CLOSE}><X size={22} /></button>
				<div className="flex flex-wrap items-center gap-2 border-t border-(--line) p-4 pb-[max(1rem,env(safe-area-inset-bottom))] wide:px-8">
					{error && <p role="alert" className="w-full rounded-2xl bg-(--error-container) px-4 py-3 font-semibold text-(--on-error-container)">{error}</p>}
					{asking ? (
						<>
							<p role="alert" className="mr-auto font-semibold">{asking === "discard" ? "Leave without saving?" : "Delete this poster for good?"}</p>
							<button type="button" autoFocus onClick={() => setAsking(null)} className={TONAL}>Keep it</button>
							<button type="button" onClick={asking === "discard" ? onClose : () => onDelete(poster)} className={DANGER}>{asking === "discard" ? "Leave" : "Delete"}</button>
						</>
					) : (
						<>
							<button type="submit" disabled={busy} className={`${FILLED} flex-1 wide:flex-none wide:px-10`}>{finish}</button>
							{!isNew && <button type="button" onClick={() => setAsking("delete")} aria-label="Delete poster" className={TONAL}><Trash2 size={20} aria-hidden="true" /></button>}
						</>
					)}
				</div>
			</form>
		</dialog>
	);
}

export default PosterEditor;
