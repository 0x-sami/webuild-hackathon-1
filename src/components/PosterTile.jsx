import { theme } from "../lib/theme";
import { Avatar } from "./Hosts";
import PosterCard from "./PosterCard";

export const GRID = "mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6";

function PosterTile({ poster, onDetails })
{
	return (
		<li>
			<button
				type="button"
				onClick={() => onDetails(poster)}
				style={theme(poster.seed)}
				className="flex aspect-[3/4.3] rounded-2xl w-full flex-col press overflow-hidden bg-(--surface-high) text-left text-(--ink)"
			>
				<PosterCard poster={poster} still className="relative min-h-0 w-full flex-1" />
				<span className="w-full p-2.5 pb-1.5">
					<span className="display line-clamp-1 text-lg leading-tight">{poster.club.name}</span>
					<span className="mt-0.5 line-clamp-1 text-sm text-(--soft-ink)">{poster.event.title}</span>
					<span className="mt-2 flex gap-0.5">
						{poster.hosts.slice(0, 4).map((host) => <Avatar key={host.id} host={host} className="size-7 text-[0.625rem]" />)}
					</span>
				</span>
			</button>
		</li>
	);
}

export default PosterTile;
