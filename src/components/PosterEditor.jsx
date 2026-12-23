import { useEffect, useId, useRef, useState } from "react";
import { Camera, Check, ImagePlus, Pipette, Trash2, UserPlus, X } from "lucide-react";
import { LIMITS } from "../lib/limits";
import { newId } from "../lib/posters";
import { preparePhoto } from "../lib/photos";
import { SHAPES, shapeId } from "../lib/shapes";
import { SEEDS, colorsFromPhoto, theme } from "../lib/theme";
import { FONTS, DEFAULT_FONT, fontStyle } from "../lib/fonts";
import { CLOSE, SHEET } from "./ClubDetails";
import { Avatar } from "./Hosts";
import { FILLED, TONAL } from "./Poster";
import { DRAWINGS } from "./PosterArt";
import PosterCard from "./PosterCard";

const INPUT = "w-full border-2 border-(--ink) bg-(--surface) px-4 py-3.5 text-base outline-none transition-shadow placeholder:text-(--soft-ink)/80 focus:ring-2 focus:ring-(--accent)";
const MAX_HOSTS = 12;
const between = (value, low, high) => Math.min(high, Math.max(low, value));

function Count({ value, max, className = "" })
{
	return <span className={`text-sm tabular-nums ${value.length >= max ? "font-semibold text-(--accent)" : "text-(--soft-ink)"} ${className}`}>{value.length}/{max}</span>;
}

function Field({ label, area = false, className = "", onChange, ...props })
{
	const id = useId();
	const Input = area ? "textarea" : "input";
	return (
		<div className={className}>
			<div className="mb-1.5 flex items-baseline justify-between gap-3 px-1 text-sm">
				<label htmlFor={id} className="font-semibold">{label}{!props.required && <span className="font-normal text-(--soft-ink)"> (optional)</span>}</label>
				{props.maxLength && <Count value={props.value} max={props.maxLength} />}
			</div>
			<Input id={id} rows={area ? 3 : undefined} className={`${INPUT} ${area ? "block resize-none" : ""}`} onChange={(e) => onChange(e.target.value)} {...props} />
		</div>
	);
}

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
		<div className="flex flex-col gap-4 pb-3 wide:h-full wide:min-h-0 wide:w-[44%] wide:shrink-0 wide:overflow-y-auto wide:border-l-2 wide:border-(--ink)">
			<div
				onDragOver={(e) => { e.preventDefault(); setOver(true); }}
				onDragLeave={() => setOver(false)}
				onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files[0]) onPhoto(e.dataTransfer.files[0]); }}
				className={`relative h-72 shrink-0 overflow-hidden rounded-2xl transition-shadow wide:h-auto wide:min-h-56 wide:flex-1 wide:rounded-2xl border-b-2 border-(--ink) ${over ? "ring-4 ring-(--accent) ring-inset" : ""}`}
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
				<button type="button" onClick={() => file.current.click()} disabled={busy} className={`press absolute flex h-12 items-center gap-2 whitespace-nowrap border-2 border-(--ink) bg-(--surface) px-5 font-semibold ${movable || art.kind === "drawing" ? "right-3 bottom-3" : "top-1/2 left-1/2 -translate-1/2"}`}>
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
						<button key={id} type="button" aria-label={label} aria-pressed={shapeId(art.shape) === id} onClick={() => onArt(() => ({ shape: id }))} className={`grid size-12 place-items-center rounded-lg transition-colors ${shapeId(art.shape) === id ? "bg-(--ink)" : "hover:bg-(--tonal)"}`}>
							<span className={`size-8 ${shapeId(art.shape) === id ? "bg-(--surface)" : "bg-(--ink)"}`} style={style} />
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
							<button key={seed} type="button" aria-label={`Colour ${seed}`} aria-pressed={chosen} onClick={() => onSeed(seed)} className="grid size-11 place-items-center border-2 border-(--ink)" style={{ background: theme(seed)["--card"] }}>
								{chosen && <span className="grid size-6 place-items-center bg-(--surface)"><Check size={16} strokeWidth={3} aria-hidden="true" /></span>}
							</button>
						);
					})}
					<label className="relative grid size-11 cursor-pointer place-items-center rounded-lg border-2 border-(--ink) bg-(--surface) focus-within:ring-2 focus-within:ring-(--accent)">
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
							<button key={id} type="button" aria-label={label} aria-pressed={chosen} onClick={() => onArt(() => ({ kind: "drawing", drawing: id }))} className={`rounded-lg p-0.5 ring-2 transition-shadow ${chosen ? "ring-(--accent)" : "ring-transparent"}`}>
								<PosterCard still poster={{ art: { kind: "drawing", drawing: id, shape: "full" } }} className="relative size-14 rounded-lg" />
							</button>
						);
					})}
					{art.kind === "drawing" && art.photo && (
						<button type="button" onClick={() => onArt(() => ({ kind: "photo" }))} className="press h-14 bg-(--tonal) px-4 text-sm font-semibold">Back to my photo</button>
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
						className={`min-w-0 border-2 border-(--ink) px-4 py-3 text-left transition-colors ${value === id ? "bg-(--accent) text-(--on-accent)" : "bg-(--surface) hover:bg-(--tonal)"}`}
					>
						<span style={fontStyle(id)} className="block h-9 truncate text-2xl leading-9">{title.trim() || "Your title"}</span>
						<span className="block text-sm opacity-80">{label}</span>
					</button>
				))}
			</div>
		</fieldset>
	);
}

function HostInput({ label, placeholder, max, value, onChange })
{
	return (
		<div className="relative">
			<input aria-label={label} placeholder={placeholder} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} className={`${INPUT} pr-16`} />
			<Count value={value} max={max} className="pointer-events-none absolute inset-y-0 right-4 flex items-center" />
		</div>
	);
}

function HostEditor({ hosts, onChange, onError })
{
	const change = (id, part) => onChange((now) => now.map((host) => (host.id === id ? { ...host, ...part } : host)));

	const addPhoto = async (id, file) =>
	{
		if (!file) return;
		try { change(id, { photo: await preparePhoto(file, { max: 256, square: true }) }); }
		catch (error) { onError(error.message); }
	};

	return (
		<fieldset>
			<legend className="display mb-3 text-2xl">Who's behind it</legend>
			<ul className="flex flex-col gap-2">
				{hosts.map((host, i) => (
					<li key={host.id} className="flex items-center gap-2">
						<label className="relative cursor-pointer rounded-xl focus-within:ring-2 focus-within:ring-(--accent)">
							{host.photo || host.name.trim()
								? <Avatar host={host} className="size-13" />
								: <span className="grid size-13 place-items-center border-2 border-(--ink)"><Camera size={20} aria-hidden="true" /></span>}
							<input type="file" accept="image/*" aria-label={`Photo of person ${i + 1}`} className="absolute inset-0 size-full cursor-pointer opacity-0 file:cursor-pointer" onChange={(e) => { addPhoto(host.id, e.target.files[0]); e.target.value = ""; }} />
						</label>
						<div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
							<HostInput label={`Name of person ${i + 1}`} placeholder="Name" max={LIMITS.hostName} value={host.name} onChange={(name) => change(host.id, { name })} />
							<HostInput label={`Role of person ${i + 1}`} placeholder="Role" max={LIMITS.hostRole} value={host.role} onChange={(role) => change(host.id, { role })} />
						</div>
						<button type="button" aria-label={`Remove person ${i + 1}`} onClick={() => onChange((now) => now.filter(({ id }) => id !== host.id))} className="grid size-11 shrink-0 place-items-center rounded-lg transition-colors hover:bg-(--tonal)"><X size={18} /></button>
					</li>
				))}
			</ul>
			{hosts.length < MAX_HOSTS && (
				<button type="button" onClick={() => onChange((now) => [...now, { id: newId(), name: "", role: "", photo: null }])} className="press mt-3 flex h-12 items-center gap-2 border-2 border-(--ink) px-5 font-semibold hover:bg-(--tonal)">
					<UserPlus size={18} aria-hidden="true" /> Add a person
				</button>
			)}
		</fieldset>
	);
}

// Mounted fresh for every poster it opens, so `poster` is only read once.
function PosterEditor({ poster, isNew, onSave, onDelete, onClose })
{
	const dialog = useRef(null);
	const upload = useRef(0);
	const [draft, setDraft] = useState(poster);
	const [photoColors, setPhotoColors] = useState([]);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const [asking, setAsking] = useState(null);
	const dirty = draft !== poster;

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
		colorsFromPhoto(poster.art.photo).then((colors) => live && setPhotoColors(colors)).catch(() => {});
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

	const submit = (e) =>
	{
		e.preventDefault();
		const trim = (fields) => Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value.trim()]));
		const event = trim(draft.event);
		const club = trim(draft.club);
		if (!event.title || !event.location || !club.name) return setError("Add a title, a place and a club name first.");
		onSave({ ...draft, event, club, hosts: draft.hosts.map((host) => ({ ...host, name: host.name.trim(), role: host.role.trim() })).filter((host) => host.name) });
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
							<Field label="When" required type="datetime-local" value={draft.event.start} onChange={setEvent("start")} className="col-span-2 sm:col-span-1" />
							<Field label="Where" required maxLength={LIMITS.location} placeholder="South lawn" value={draft.event.location} onChange={setEvent("location")} className="col-span-2 sm:col-span-1" />
							<Field label="In one sentence" maxLength={LIMITS.summary} placeholder="What will people do there?" value={draft.event.summary} onChange={setEvent("summary")} className="col-span-2" />
							<Field label="Details" area maxLength={LIMITS.details} placeholder="What to bring, how it runs, who it's for" value={draft.event.details} onChange={setEvent("details")} className="col-span-2" />
						</div>
						<fieldset className="grid gap-4">
							<legend className="display mb-3 text-2xl">Your club</legend>
							<Field label="Club name" required maxLength={LIMITS.clubName} value={draft.club.name} onChange={setClub("name")} />
							<Field label="About the club" area maxLength={LIMITS.about} value={draft.club.about} onChange={setClub("about")} />
						</fieldset>
						<HostEditor hosts={draft.hosts} onChange={(change) => setDraft((now) => ({ ...now, hosts: change(now.hosts) }))} onError={setError} />
					</div>
				</div>

				{/* Also at the top, so finishing never means hunting for the end of the form. */}
				{!asking && <button type="submit" disabled={busy} className={`${FILLED} absolute top-4 right-18 z-10 h-12!`}><Check size={20} strokeWidth={2.5} aria-hidden="true" /> {isNew ? "Finish" : "Save"}</button>}
				<button type="button" onClick={close} aria-label="Close editor" className={CLOSE}><X size={22} /></button>
				<div className="flex flex-wrap items-center gap-2 border-t-2 border-(--ink) p-4 pb-[max(1rem,env(safe-area-inset-bottom))] wide:px-8">
					{error && <p role="alert" className="w-full rounded-2xl border-2 border-[#B3261E] bg-(--surface) px-4 py-3 font-semibold text-[#B3261E]">{error}</p>}
					{asking ? (
						<>
							<p role="alert" className="mr-auto font-semibold">{asking === "discard" ? "Leave without saving?" : "Delete this poster for good?"}</p>
							<button type="button" autoFocus onClick={() => setAsking(null)} className={TONAL}>Keep it</button>
							<button type="button" onClick={asking === "discard" ? onClose : () => onDelete(poster)} className={FILLED}>{asking === "discard" ? "Leave" : "Delete"}</button>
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
