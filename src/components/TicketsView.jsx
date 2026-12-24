import Ticket from "./Ticket";

// The events this person said they are coming to.
function TicketsView({ posters, joined, onDetails })
{
	const tickets = posters.filter(({ id }) => joined.includes(id));
	return (
		<div className="mx-auto max-w-6xl px-4 pt-20 pb-32 wide:px-8">
			<h2 className="display text-4xl wide:text-6xl">Tickets</h2>
			{tickets.length > 0 ? (
				<ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
					{tickets.map((poster) => <li key={poster.id} className="grid"><Ticket poster={poster} onOpen={() => onDetails(poster)} /></li>)}
				</ul>
			) : <p className="mt-3 max-w-md text-lg">None yet. Swipe a poster up, or press "I'm in", and its ticket lands here.</p>}
		</div>
	);
}

export default TicketsView;
