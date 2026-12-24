import { useEffect, useRef } from "react";
import { CalendarDays, MessagesSquare } from "lucide-react";
import { isSameClub } from "../lib/clubs";
import { useTwoColumns } from "../lib/motion";
import { eventDate } from "../lib/posters";
import { theme } from "../lib/theme";
import ClubBanner from "./ClubBanner";
import IdeaCards from "./IdeaCards";
import Membership from "./Membership";

const LINK = "press flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left focus-visible:-outline-offset-4";

// What every card has, its banner and name, in heights of a row.
const BASE_ROWS = 7;

// Puts each card under the shortest column so far, so that it moves up beside a taller one.
function intoColumns(cards, count, rowsOf)
{
	const columns = Array.from({ length: count }, () => ({ rows: 0, cards: [] }));
	for (const card of cards)
	{
		const shortest = columns.reduce((best, column) => (column.rows < best.rows ? column : best));
		shortest.cards.push(card);
		shortest.rows += rowsOf(card);
	}
	return columns.map((column) => column.cards);
}

// The ideas for new clubs, and every club, with its events, its communities and a way to join. The banner opens the club's page. `focus` is { club } to scroll to.
function ClubsView({ focus, user, clubs, posters, requests, ideas, onOpen, onDetails, onCommunity })
{
	const target = useRef(null);
	const twoColumns = useTwoColumns();
	useEffect(() => { if (focus) target.current?.scrollIntoView({ block: "center" }); }, [focus]);
	const groups = [...Map.groupBy(clubs, ({ club }) => club.toLowerCase()).values()];
	const eventsOf = ({ club }) => posters.filter((poster) => isSameClub(poster.club.name, club));
	const columns = intoColumns(groups, twoColumns ? 2 : 1, (communities) => BASE_ROWS + communities.length + eventsOf(communities[0]).length);

	return (
		<div className="mx-auto max-w-4xl px-4 pt-20 pb-32">
			<h2 className="display text-4xl wide:text-6xl">Clubs</h2>
			<IdeaCards ideas={ideas} />
			<h3 className="display mt-12 text-2xl wide:text-3xl">All clubs</h3>
			{groups.length === 0 && <p className="mt-3 text-lg">No clubs yet.</p>}
			<div className="mt-4 flex items-start gap-3">
				{columns.map((column, i) => (
					<ul key={i} className="flex min-w-0 flex-1 flex-col gap-3">
						{column.map((communities) =>
						{
							const [first] = communities;
							const events = eventsOf(first);
							const request = requests.find(({ club }) => club === first.club);
							return (
								<li key={first.room} ref={first.club === focus?.club ? target : undefined} style={theme(first.seed)} className="flex flex-col rounded-3xl bg-(--surface-high) p-2 text-(--ink)">
									<button type="button" onClick={() => onOpen(first.club)} aria-label={`Open the page of ${first.club}`} className="press block w-full rounded-2xl">
										<ClubBanner key={first.banner} club={first.club} banner={first.banner} logo={first.logo} />
									</button>
									<h4 className="display flex-1 px-3 py-3 text-2xl">{first.club}</h4>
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
									{!user.admin && <Membership club={first} user={user} status={request?.status} />}
								</li>
							);
						})}
					</ul>
				))}
			</div>
		</div>
	);
}

export default ClubsView;
