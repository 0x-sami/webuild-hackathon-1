import { useEffect, useState } from "react";
import { Check, Pencil, Plus, X } from "lucide-react";
import { decide, refreshClubs } from "../lib/clubs";
import { ago } from "../lib/community";
import { eventDate } from "../lib/posters";
import { theme } from "../lib/theme";
import ClubEditor from "./ClubEditor";
import { FILLED, TONAL } from "./Poster";

const REFRESH_MS = 20_000;
const CARD = "overflow-hidden rounded-md bg-(--surface-high)";
const HEADING = "display text-2xl wide:text-3xl";
const SMALL = "h-11! text-sm";
const EMPTY = "px-4 py-5 text-(--soft-ink)";

function Row({ title, note, seed, onEdit })
{
	return (
		<li className="flex items-center gap-3 border-t border-(--line) py-2 pr-2 pl-4 first:border-t-0">
			<span style={theme(seed)} className="size-4 shrink-0 bg-(--art)" aria-hidden="true" />
			<span className="min-w-0 flex-1 leading-snug"><span className="block truncate font-semibold">{title}</span><span className="block truncate text-sm text-(--soft-ink)">{note}</span></span>
			<button type="button" onClick={onEdit} aria-label={`Edit ${title}`} className="press flex h-11 shrink-0 items-center gap-2 px-3 text-sm font-semibold text-(--accent)"><Pencil size={16} aria-hidden="true" /> Edit</button>
		</li>
	);
}

function Request({ request, onDecide })
{
	const { id, name, login, why, experience, added, status, at } = request;
	return (
		<li className="border-t border-(--line) p-4 first:border-t-0">
			<p className="leading-snug"><b className="font-semibold">{name}</b>{login && login !== name && <span className="text-(--soft-ink)"> {login}</span>} {added ? "was added by the Sparklers" : "wants to join"} <span className="text-sm text-(--soft-ink)">{ago(at)}</span></p>
			{why && <p className="mt-2 leading-snug whitespace-pre-line wrap-anywhere">{why}</p>}
			{experience && <p className="mt-2 text-sm leading-snug whitespace-pre-line text-(--soft-ink) wrap-anywhere"><b className="font-semibold">Done before:</b> {experience}</p>}
			<div className="mt-3 flex flex-wrap items-center gap-2">
				{status === "pending" ? (
					<>
						<button type="button" onClick={() => onDecide(id, "accepted")} className={`${FILLED} ${SMALL}`}><Check size={18} aria-hidden="true" /> Accept</button>
						<button type="button" onClick={() => onDecide(id, "declined")} className={`${TONAL} ${SMALL}`}><X size={18} aria-hidden="true" /> Decline</button>
					</>
				) : (
					<>
						<span className="text-sm font-semibold">{status === "accepted" ? "Accepted" : "Declined"}</span>
						<button type="button" onClick={() => onDecide(id, "pending")} className="press h-11 px-4 text-sm font-semibold text-(--accent)">Undo</button>
					</>
				)}
			</div>
		</li>
	);
}

// What only a club's admins have: its events, its communities, and the people asking to join it.
function DashboardView({ club, clubs, events, requests, onCreate, onEdit })
{
	const [editing, setEditing] = useState(null);
	const [error, setError] = useState(null);
	const pending = requests.filter(({ status }) => status === "pending");
	const answered = requests.filter(({ status }) => status !== "pending");
	const members = requests.filter(({ status }) => status === "accepted").length;

	// Requests can come in while this is open.
	useEffect(() =>
	{
		refreshClubs();
		const timer = setInterval(refreshClubs, REFRESH_MS);
		return () => clearInterval(timer);
	}, []);

	const onDecide = (id, status) => decide(id, status).then(() => setError(null), (problem) => setError(problem.message));

	return (
		<div className="mx-auto max-w-6xl px-4 pt-20 pb-32 wide:px-8">
			<h2 className="display text-4xl wide:text-6xl">Dashboard</h2>
			<p className="mt-3 text-lg">You manage <b className="font-semibold">{club}</b>, with {members} {members === 1 ? "member" : "members"}.</p>
			<div className="mt-6 grid items-start gap-8 lg:grid-cols-3 lg:gap-5">
				<section aria-labelledby="dashboard-events">
					<h3 id="dashboard-events" className={HEADING}>Events</h3>
					<button type="button" onClick={onCreate} className={`${FILLED} my-4 w-full`}><Plus size={20} aria-hidden="true" /> Add an event</button>
					<div className={CARD}>
						{events.length === 0 ? <p className={EMPTY}>No events yet.</p>
							: <ul>{events.map((poster) => <Row key={poster.id} title={poster.event.title} note={eventDate(poster.event) || "Date to be announced"} seed={poster.seed} onEdit={() => onEdit(poster)} />)}</ul>}
					</div>
				</section>

				<section aria-labelledby="dashboard-communities">
					<h3 id="dashboard-communities" className={HEADING}>Communities</h3>
					<button type="button" onClick={() => setEditing({ community: null })} className={`${FILLED} my-4 w-full`}><Plus size={20} aria-hidden="true" /> Create a community</button>
					<div className={CARD}>
						{clubs.length === 0 ? <p className={EMPTY}>No communities yet.</p>
							: <ul>{clubs.map((community) => <Row key={community.room} title={community.name} note="Open to everyone" seed={community.seed} onEdit={() => setEditing({ community })} />)}</ul>}
					</div>
				</section>

				<section aria-labelledby="dashboard-requests">
					<h3 id="dashboard-requests" className={HEADING}>Join requests{pending.length > 0 && ` (${pending.length})`}</h3>
					{error && <p role="alert" className="mt-3 font-semibold text-(--error)">{error}</p>}
					<div className={`${CARD} mt-4`}>
						{pending.length === 0 ? <p className={EMPTY}>Nobody is waiting. Requests from the Clubs page land here.</p>
							: <ul>{pending.map((request) => <Request key={request.id} request={request} onDecide={onDecide} />)}</ul>}
					</div>
					{answered.length > 0 && (
						<details className={`${CARD} mt-3`}>
							<summary className="cursor-pointer px-4 py-3 font-semibold">Answered ({answered.length})</summary>
							<ul className="border-t border-(--line)">{answered.map((request) => <Request key={request.id} request={request} onDecide={onDecide} />)}</ul>
						</details>
					)}
				</section>
			</div>
			{editing && <ClubEditor club={editing.community} owner={club} onClose={() => setEditing(null)} />}
		</div>
	);
}

export default DashboardView;
