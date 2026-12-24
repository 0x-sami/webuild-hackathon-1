import { useState } from "react";
import { ArrowBigDown, ArrowBigUp } from "lucide-react";
import { voteIdea } from "../lib/clubs";

// Up, the score, and down. Pressing the vote you gave takes it back.
function IdeaVotes({ idea: { id, name, score, vote } })
{
	const [error, setError] = useState(null);
	const give = (wanted) => voteIdea(id, vote === wanted ? 0 : wanted).then(() => setError(null), (problem) => setError(problem.message));
	const arrow = (wanted, label, Icon) => (
		<button type="button" onClick={() => give(wanted)} aria-label={`${label} ${name}`} aria-pressed={vote === wanted} className="press grid size-11 place-items-center">
			<Icon size={24} aria-hidden="true" className={vote === wanted ? "fill-(--accent) text-(--accent)" : ""} />
		</button>
	);

	return (
		<div className="flex flex-wrap items-center gap-x-3">
			<div className="flex w-fit items-center rounded-md bg-(--ink)/7">
				{arrow(1, "Upvote", ArrowBigUp)}
				<span className="min-w-6 text-center font-semibold tabular-nums"><span className="sr-only">Score </span>{score}</span>
				{arrow(-1, "Downvote", ArrowBigDown)}
			</div>
			{error && <p role="alert" className="text-sm font-semibold text-(--error)">{error}</p>}
		</div>
	);
}

export default IdeaVotes;
