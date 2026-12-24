import { useId, useState } from "react";
import { CalendarDays, ChevronDown, MessagesSquare } from "lucide-react";
import { eventDate } from "../lib/posters";
import { theme } from "../lib/theme";
import ClubBanner from "./ClubBanner";
import Membership from "./Membership";

const LINK = "press flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left focus-visible:-outline-offset-4";

const counted = (amount, one, many) => (amount > 0 ? `${amount} ${amount === 1 ? one : many}` : null);

// A club in the list, with a way to join. Its events and communities are folded away until asked for.
// `communities` has at least one, which gives the banner and colour.
function ClubCard({ ref, communities, events, user, status, onOpen, onDetails, onCommunity })
{
	const [expanded, setExpanded] = useState(false);
	const list = useId();
	const [first] = communities;

	return (
		<li ref={ref} style={theme(first.seed)} className="flex flex-col rounded-3xl bg-(--surface-high) p-2 text-(--ink)">
			<button type="button" onClick={() => onOpen(first.club)} aria-label={`Open the page of ${first.club}`} className="press block w-full rounded-2xl">
				<ClubBanner key={first.banner} club={first.club} banner={first.banner} logo={first.logo} />
			</button>
			<h4 className="display px-3 pt-3 pb-1 text-2xl">{first.club}</h4>
			<button type="button" onClick={() => setExpanded(!expanded)} aria-expanded={expanded} aria-controls={list} className={LINK}>
				<span className="min-w-0 flex-1 font-semibold">{[counted(events.length, "event", "events"), counted(communities.length, "community", "communities")].filter(Boolean).join(", ")}</span>
				<ChevronDown size={20} className={`shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
				<span className="sr-only"> of {first.club}</span>
			</button>
			<div id={list} hidden={!expanded}>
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
			</div>
			{!user.admin && <div className="mt-1"><Membership club={first} user={user} status={status} /></div>}
		</li>
	);
}

export default ClubCard;
