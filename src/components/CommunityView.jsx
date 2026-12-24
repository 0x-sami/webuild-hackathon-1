import { ChevronRight, MessagesSquare } from "lucide-react";
import { GENERAL } from "../lib/clubs";
import { theme } from "../lib/theme";
import ClubBanner from "./ClubBanner";
import CommunityChat from "./CommunityChat";

const CARD = "press overflow-hidden rounded-2xl border border-(--line) bg-(--surface) text-left text-(--ink) hover:bg-(--tonal)";

// The chat for everyone and the clubs' communities, or the discussion of the one that was picked.
function CommunityView({ clubs, room, onOpen })
{
	const community = [GENERAL, ...clubs].find((other) => other.room === room);
	if (community) return <CommunityChat key={room} community={community} onBack={() => onOpen(null)} />;

	return (
		<div className="mx-auto max-w-4xl px-4 pt-20 pb-32">
			<h2 className="display text-4xl wide:text-6xl">Communities</h2>
			<p className="mt-3 max-w-md text-lg">Pick one to join the discussion.</p>
			<ul className="mt-5 grid grid-cols-2 gap-3">
				<li className="col-span-2 grid">
					<button type="button" onClick={() => onOpen(GENERAL.room)} style={theme(GENERAL.seed)} className={`${CARD} flex items-center gap-4 p-4 wide:p-6`}>
						<span className="grid size-16 shrink-0 place-items-center rounded-xl bg-(--card)" aria-hidden="true"><MessagesSquare size={30} strokeWidth={2} /></span>
						<span className="min-w-0 flex-1">
							<span className="display block text-2xl wide:text-3xl">{GENERAL.name}</span>
							<span className="mt-1 block leading-snug text-(--soft-ink)">{GENERAL.about}</span>
						</span>
						<ChevronRight size={22} className="shrink-0" aria-hidden="true" />
					</button>
				</li>
				{clubs.map(({ room: id, name, club, banner, logo, seed }) => (
					<li key={id} className="grid">
						<button type="button" onClick={() => onOpen(id)} style={theme(seed)} className={`${CARD} flex flex-col`}>
							<ClubBanner key={banner} club={club} banner={banner} logo={logo} />
							<span className="flex w-full items-center gap-2 p-3 wide:p-4">
								<span className="min-w-0 flex-1">
									<span className="display block py-0.5 text-lg wide:text-2xl">{name}</span>
									<span className="block truncate text-sm text-(--soft-ink)">Made by {club}</span>
								</span>
								<ChevronRight size={20} className="hidden shrink-0 sm:block" aria-hidden="true" />
							</span>
						</button>
					</li>
				))}
			</ul>
		</div>
	);
}

export default CommunityView;
