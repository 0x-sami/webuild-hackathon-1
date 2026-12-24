import { useEffect, useRef, useState } from "react";
import { CalendarDays, Clock, MessagesSquare, UserCheck, UserPlus } from "lucide-react";
import { isSameClub } from "../lib/clubs";
import { eventDate } from "../lib/posters";
import { theme } from "../lib/theme";
import ClubBanner from "./ClubBanner";
import JoinForm from "./JoinForm";

const ROW = "flex w-full items-center gap-3 rounded-none border-t border-(--line) px-4 py-3 text-left focus-visible:-outline-offset-4";
const LINK = `press ${ROW} hover:bg-(--tonal)`;

// Where someone stands with a club: a member, waiting for an answer, or free to ask.
function Membership({ status, onJoin })
{
	if (status === "accepted") return <p className={ROW}><UserCheck size={20} className="shrink-0" aria-hidden="true" /><span className="font-semibold">You're a member</span></p>;
	if (status === "pending") return <p className={ROW}><Clock size={20} className="shrink-0" aria-hidden="true" /><span className="font-semibold">Request sent</span><span className="ml-auto text-sm text-(--soft-ink)">Waiting for an answer</span></p>;
	return (
		<button type="button" onClick={onJoin} className={LINK}>
			<UserPlus size={20} className="shrink-0" aria-hidden="true" />
			<span className="flex-1 font-semibold">{status === "declined" ? "Ask again" : "Join this club"}</span>
			{status === "declined" && <span className="text-sm text-(--soft-ink)">Not accepted</span>}
		</button>
	);
}

// Every club, with its events, its communities and a way to join. `focus` is { club } to scroll to.
function ClubsView({ focus, user, clubs, posters, requests, onDetails, onCommunity })
{
	const [joining, setJoining] = useState(null);
	const target = useRef(null);
	useEffect(() => { if (focus) target.current?.scrollIntoView({ block: "center" }); }, [focus]);
	const groups = [...Map.groupBy(clubs, ({ club }) => club.toLowerCase()).values()];

	return (
		<div className="mx-auto max-w-4xl px-4 pt-20 pb-32">
			<h2 className="display text-4xl wide:text-6xl">Clubs</h2>
			{groups.length === 0 && <p className="mt-3 text-lg">No clubs yet.</p>}
			<ul className="mt-5 grid gap-3 sm:grid-cols-2">
				{groups.map((communities) =>
				{
					const [first] = communities;
					const events = posters.filter((poster) => isSameClub(poster.club.name, first.club));
					const request = requests.find(({ club }) => club === first.club);
					return (
						<li key={first.room} ref={first.club === focus?.club ? target : undefined} style={theme(first.seed)} className="flex flex-col overflow-hidden rounded-2xl border border-(--line) bg-(--surface) text-(--ink)">
							<ClubBanner key={first.banner} club={first.club} banner={first.banner} logo={first.logo} />
							<h3 className="display flex-1 px-4 py-3 text-2xl">{first.club}</h3>
							{events.map((poster) => (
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
							{!user.admin && <Membership status={request?.status} onJoin={() => setJoining(first)} />}
						</li>
					);
				})}
			</ul>
			{joining && <JoinForm club={joining} user={user} onClose={() => setJoining(null)} />}
		</div>
	);
}

export default ClubsView;
