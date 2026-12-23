import PosterTile, { GRID } from "./PosterTile";

function ClubsView({ posters, onDetails, onRemoveSamples, onRestoreSamples })
{
	const others = posters.filter((poster) => !poster.mine);

	return (
		<div className="px-4 pt-20 pb-32 wide:px-8">
			<h2 className="display text-4xl wide:text-6xl">Every club</h2>
			{posters.length > 0
				? <ul className={GRID}>{posters.map((poster) => <PosterTile key={poster.id} poster={poster} onDetails={onDetails} />)}</ul>
				: <p className="mt-3 max-w-md text-lg">No clubs yet.</p>}
			<p className="mt-8 text-sm text-(--soft-ink)">
				{others.length > 0 ? posters.length > others.length ? "Some of these clubs are examples." : "These clubs are examples." : "The example clubs are hidden."}
				<button type="button" onClick={others.length > 0 ? onRemoveSamples : onRestoreSamples} className="ml-1 h-11 px-2 font-semibold text-(--ink) underline underline-offset-4">
					{others.length > 0 ? "Remove examples" : "Bring them back"}
				</button>
			</p>
		</div>
	);
}

export default ClubsView;
