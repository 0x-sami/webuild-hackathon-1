import { theme } from "../lib/theme";
import { Avatar } from "./Hosts";
import PosterCard from "./PosterCard";
import { TONAL } from "./Poster";
import Ticket from "./Ticket";

const HEADING = "display text-4xl wide:text-6xl";

function Tile({ poster, onDetails })
{
	return (
		<li>
			<button
				type="button"
				onClick={() => onDetails(poster)}
				style={theme(poster.seed)}
				className="flex aspect-[3/4.3] rounded-none w-full flex-col overflow-hidden border-2 border-(--ink) bg-(--surface) text-left text-(--ink) transition-colors hover:bg-(--card)"
			>
				<PosterCard poster={poster} still className="relative min-h-0 w-full flex-1 border-b-2 border-(--ink)" />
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

function ClubsView({ posters, joined, onDetails, onCreate, onRemoveSamples, onRestoreSamples })
{
	const tickets = posters.filter(({ id }) => joined.includes(id));
	const mine = posters.filter((poster) => poster.mine);
	const others = posters.filter((poster) => !poster.mine);
	const grid = "mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6";

	return (
		<div className="px-4 pt-20 pb-32 wide:px-8">
			<h2 className={HEADING}>Your tickets</h2>
			{tickets.length > 0 ? (
				<ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
					{tickets.map((poster) => (
						<li key={poster.id} className="grid">
							<Ticket poster={poster} onOpen={() => onDetails(poster)} />
						</li>
					))}
				</ul>
			) : (
				<p className="mt-3 max-w-md text-lg">None yet. Swipe a poster up, or press "I'm in", and its ticket lands here.</p>
			)}

			<h2 className={`${HEADING} mt-14`}>Your posters</h2>
			{mine.length > 0
				? <ul className={grid}>{mine.map((poster) => <Tile key={poster.id} poster={poster} onDetails={onDetails} />)}</ul>
				: (
					<>
						<p className="mt-3 max-w-md text-lg">Running something? Give it a poster with your own photo and colours.</p>
						<button type="button" onClick={onCreate} className={`${TONAL} mt-4`}>Create a poster</button>
					</>
				)}

			{others.length > 0 && (
				<>
					<h2 className={`${HEADING} mt-14`}>Every club</h2>
					<ul className={grid}>{others.map((poster) => <Tile key={poster.id} poster={poster} onDetails={onDetails} />)}</ul>
				</>
			)}
			<p className="mt-8 text-sm text-(--soft-ink)">
				{others.length > 0 ? "These clubs are examples." : "The example clubs are hidden."}
				<button type="button" onClick={others.length > 0 ? onRemoveSamples : onRestoreSamples} className="ml-1 h-11 px-2 font-semibold text-(--ink) underline underline-offset-4">
					{others.length > 0 ? "Remove examples" : "Bring them back"}
				</button>
			</p>
		</div>
	);
}

export default ClubsView;
