import { CalendarDays, MessagesSquare } from "lucide-react";
import { CLUBS } from "../lib/communities";
import { eventDate } from "../lib/posters";
import { theme } from "../lib/theme";
import ClubBanner from "./ClubBanner";

const ROW = "press flex w-full items-center gap-3 rounded-none border-t border-(--line) px-4 py-3 text-left hover:bg-(--tonal) focus-visible:-outline-offset-4";

// Every club, with its events and the way into its community.
function ClubsView({ posters, onDetails, onCommunity })
{
	return (
		<div className="mx-auto max-w-4xl px-4 pt-20 pb-32">
			<h2 className="display text-4xl wide:text-6xl">Clubs</h2>
			<ul className="mt-5 grid gap-3 sm:grid-cols-2">
				{CLUBS.map(({ room, name, club, banner, logo, seed }) =>
				{
					const events = posters.filter((poster) => poster.club.name.trim().toLowerCase() === club.toLowerCase());
					return (
						<li key={room} style={theme(seed)} className="flex flex-col overflow-hidden rounded-2xl border border-(--line) bg-(--surface) text-(--ink)">
							<ClubBanner club={club} banner={banner} logo={logo} />
							<h3 className="display flex-1 px-4 py-3 text-2xl">{club}</h3>
							{events.map((poster) => (
								<button key={poster.id} type="button" onClick={() => onDetails(poster)} className={ROW}>
									<CalendarDays size={20} className="shrink-0" aria-hidden="true" />
									<span className="min-w-0 flex-1 truncate font-semibold">{poster.event.title}</span>
									<span className="shrink-0 text-sm text-(--soft-ink)">{eventDate(poster.event) || "Date TBA"}</span>
								</button>
							))}
							<button type="button" onClick={() => onCommunity(room)} className={ROW}>
								<MessagesSquare size={20} className="shrink-0" aria-hidden="true" />
								<span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
								<span className="shrink-0 text-sm text-(--soft-ink)">Community</span>
							</button>
						</li>
					);
				})}
			</ul>
		</div>
	);
}

export default ClubsView;
