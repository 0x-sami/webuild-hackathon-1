import { useEffect, useRef } from "react";
import { isSameClub } from "../lib/clubs";
import { useTwoColumns } from "../lib/motion";
import ClubCard from "./ClubCard";
import IdeaCards from "./IdeaCards";

// The ideas for new clubs, and every club. `focus` is { club } to scroll to.
function ClubsView({ focus, user, clubs, posters, requests, ideas, onOpen, onDetails, onCommunity })
{
	const target = useRef(null);
	const twoColumns = useTwoColumns();
	useEffect(() => { if (focus) target.current?.scrollIntoView({ block: "center" }); }, [focus]);
	const groups = [...Map.groupBy(clubs, ({ club }) => club.toLowerCase()).values()];
	// Real columns, so that a card moves up beside an expanded one, and none changes sides when that happens.
	const columns = twoColumns ? [0, 1].map((side) => groups.filter((_, i) => i % 2 === side)) : [groups];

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
							const { club, room } = communities[0];
							return (
								<ClubCard
									key={room}
									ref={club === focus?.club ? target : undefined}
									communities={communities}
									events={posters.filter((poster) => isSameClub(poster.club.name, club))}
									user={user}
									status={requests.find((request) => request.club === club)?.status}
									onOpen={onOpen}
									onDetails={onDetails}
									onCommunity={onCommunity}
								/>
							);
						})}
					</ul>
				))}
			</div>
		</div>
	);
}

export default ClubsView;
