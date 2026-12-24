import { useState } from "react";
import { CalendarDays, Clock, MessagesSquare, X } from "lucide-react";
import { askToJoin, isSameClub } from "../lib/clubs";
import { eventDate } from "../lib/posters";
import { theme } from "../lib/theme";
import ClubBanner from "./ClubBanner";
import { INPUT } from "./Field";
import { BLANK_JOIN, JoinFields } from "./JoinForm";
import { FILLED } from "./Poster";
import Ticket from "./Ticket";

const HEADING = "display mt-12 mb-4 text-2xl wide:text-3xl";
const LINK = "press flex w-full items-center gap-3 px-3 py-3 text-left focus-visible:-outline-offset-4";

function ClubCard({ communities, posters, onDetails, onCommunity })
{
	const [first] = communities;
	return (
		<li style={theme(first.seed)} className="flex flex-col rounded-3xl bg-(--surface-high) p-2 text-(--ink)">
			<ClubBanner key={first.banner} club={first.club} banner={first.banner} logo={first.logo} />
			<h4 className="display flex-1 px-3 py-3 text-2xl">{first.club}</h4>
			{posters.filter((poster) => isSameClub(poster.club.name, first.club)).map((poster) => (
				<button key={poster.id} type="button" onClick={() => onDetails(poster)} className={LINK}>
					<CalendarDays size={20} className="shrink-0" aria-hidden="true" />
					<span className="min-w-0 flex-1 truncate font-semibold">{poster.event.title}</span>
					<span className="shrink-0 text-sm text-(--soft-ink)">{eventDate(poster.event) || "Date TBA"}</span>
				</button>
			))}
			{communities.map(({ room, name }) => (
				<button key={room} type="button" onClick={() => onCommunity(room)} className={LINK}>
					<MessagesSquare size={20} className="shrink-0" aria-hidden="true" />
					<span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
					<span className="shrink-0 text-sm text-(--soft-ink)">Community</span>
				</button>
			))}
		</li>
	);
}

// The form to join a club, for the ones in `open`: neither joined nor waiting for an answer.
function JoinSection({ user, open })
{
	const [club, setClub] = useState("");
	const [form, setForm] = useState(BLANK_JOIN);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState(null);
	const [sentTo, setSentTo] = useState(null);

	const submit = async (e) =>
	{
		e.preventDefault();
		setBusy(true);
		setError(null);
		setSentTo(null);
		try
		{
			await askToJoin({ ...form, club });
			setSentTo(club);
			setClub("");
			setForm(BLANK_JOIN);
		}
		catch (problem) { setError(problem.message); }
		setBusy(false);
	};

	return (
		<section aria-labelledby="space-join" className="mx-auto max-w-2xl">
			<h3 id="space-join" className={`${HEADING} text-center`}>Join a club</h3>
			{sentTo && <p role="status" className="mb-3 rounded-xl bg-(--tertiary) px-4 py-3 font-semibold text-(--on-tertiary)">Your request went to {sentTo}. You'll get a notification when they answer.</p>}
			{open.length === 0 ? <p className="text-(--soft-ink)">You've joined or asked every club there is.</p> : (
				<form onSubmit={submit} className="grid gap-4 rounded-3xl bg-(--surface-high) p-5">
					<div>
						<label htmlFor="space-club" className="mb-1.5 block px-1 text-sm font-semibold">Club</label>
						<select id="space-club" required value={club} onChange={(e) => setClub(e.target.value)} className={`${INPUT} rounded-md`}>
							<option value="" disabled>Pick a club</option>
							{open.map((name) => <option key={name}>{name}</option>)}
						</select>
					</div>
					<JoinFields user={user} form={form} onChange={setForm} />
					{error && <p role="alert" className="font-semibold text-(--error)">{error}</p>}
					<button type="submit" disabled={busy} className={`${FILLED} w-full`}>{busy ? "One moment" : "Send request"}</button>
				</form>
			)}
		</section>
	);
}

// What belongs to one person: their tickets, their clubs, and their requests to join more.
function MySpaceView({ user, clubs, posters, joined, requests, onDetails, onCommunity })
{
	const tickets = posters.filter(({ id }) => joined.includes(id));
	const groups = [...Map.groupBy(clubs, ({ club }) => club).values()];
	const statusOf = (club) => requests.find((request) => request.club === club)?.status;
	const mine = groups.filter(([{ club }]) => statusOf(club) === "accepted");
	const open = groups.map(([{ club }]) => club).filter((club) => [undefined, "declined"].includes(statusOf(club)));
	const unsettled = requests.filter(({ status }) => status !== "accepted");

	return (
		<div className="mx-auto max-w-6xl px-4 pt-20 pb-32 wide:px-8">
			<h2 className="display text-4xl wide:text-6xl">My Space</h2>

			<section aria-labelledby="space-tickets">
				<h3 id="space-tickets" className={`${HEADING} mt-8!`}>Your tickets</h3>
				{tickets.length > 0 ? (
					<ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
						{tickets.map((poster) => <li key={poster.id} className="grid"><Ticket poster={poster} onOpen={() => onDetails(poster)} /></li>)}
					</ul>
				) : <p className="max-w-md text-(--soft-ink)">None yet. Swipe a poster up, or press "I'm in", and its ticket lands here.</p>}
			</section>

			{/* Admins run a club instead of joining one, and `requests` holds other people's for them. */}
			{!user.admin && (
				<>
					<section aria-labelledby="space-clubs">
						<h3 id="space-clubs" className={HEADING}>Your clubs</h3>
						{mine.length > 0 ? (
							<ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
								{mine.map((communities) => <ClubCard key={communities[0].club} communities={communities} posters={posters} onDetails={onDetails} onCommunity={onCommunity} />)}
							</ul>
						) : <p className="max-w-md text-(--soft-ink)">None yet. Ask to join one below.</p>}
					</section>

					{unsettled.length > 0 && (
						<section aria-labelledby="space-requests" className="max-w-2xl">
							<h3 id="space-requests" className={HEADING}>Your requests</h3>
							<ul className="grid gap-1">
								{unsettled.map(({ id, club, status }) =>
								{
									const Icon = status === "pending" ? Clock : X;
									return (
										<li key={id} className="flex items-center gap-3 rounded-xl bg-(--surface-high) px-4 py-3">
											<Icon size={20} className="shrink-0" aria-hidden="true" />
											<span className="min-w-0 flex-1 truncate font-semibold">{club}</span>
											<span className="text-sm text-(--soft-ink)">{status === "pending" ? "Waiting for an answer" : "Not accepted"}</span>
										</li>
									);
								})}
							</ul>
						</section>
					)}

					<hr className="mt-12 border-(--line)" />
					<JoinSection user={user} open={open} />
				</>
			)}
		</div>
	);
}

export default MySpaceView;
