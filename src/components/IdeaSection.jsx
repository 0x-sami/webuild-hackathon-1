import { useState } from "react";
import { Lightbulb, X } from "lucide-react";
import { removeIdea } from "../lib/clubs";
import { MAX_IDEAS } from "../lib/limits";
import { photoUrl } from "../lib/photos";
import IdeaDetails from "./IdeaDetails";
import IdeaForm from "./IdeaForm";
import { FILLED } from "./Poster";

const IDEA_STATUS = { pending: "Waiting for approval", declined: "Not approved" };

// Where a student suggests a new club, and sees the ones they suggested.
function IdeaSection({ ideas, heading })
{
	const [writing, setWriting] = useState(false);
	const [openId, setOpenId] = useState(null);
	const [sent, setSent] = useState(null);
	const [error, setError] = useState(null);
	const remove = (id) => removeIdea(id).then(() => { setError(null); setSent(null); }, (problem) => setError(problem.message));

	return (
		<section aria-labelledby="space-idea" className="max-w-2xl">
			<h3 id="space-idea" className={heading}>Submit club idea</h3>
			<p className="mb-4 text-(--soft-ink)">Missing a club at 1337? Say what it would be, and once the Sparklers approve it, everyone can vote on it under Clubs.</p>
			{sent && <p role="status" className="mb-3 rounded-xl bg-(--tertiary) px-4 py-3 font-semibold text-(--on-tertiary)">Your idea for {sent} was submitted. It goes up for votes once the Sparklers approve it.</p>}
			{error && <p role="alert" className="mb-3 font-semibold text-(--error)">{error}</p>}
			{ideas.length > 0 && (
				<ul aria-label="Your ideas" className="mb-4 grid gap-1">
					{ideas.map(({ id, name, logo, score, status }) => (
						<li key={id} className="flex items-center gap-3 rounded-xl bg-(--surface-high) pr-2">
							<button type="button" disabled={status === "declined"} onClick={() => setOpenId(id)} aria-label={`Open ${name}`} className="press flex min-h-15 min-w-0 flex-1 items-center gap-3 rounded-xl pr-3 pl-4 text-left focus-visible:-outline-offset-4">
								{logo ? <img src={photoUrl(logo)} alt="" className="size-9 shrink-0 rounded-md object-cover" /> : <Lightbulb size={20} className="shrink-0" aria-hidden="true" />}
								<span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
								<span className="text-sm text-(--soft-ink)">{status === "approved" ? `${score} ${Math.abs(score) === 1 ? "vote" : "votes"}` : IDEA_STATUS[status]}</span>
							</button>
							<button type="button" onClick={() => remove(id)} aria-label={`${status === "declined" ? "Dismiss" : "Withdraw"} ${name}`} className="press grid size-11 shrink-0 place-items-center"><X size={18} aria-hidden="true" /></button>
						</li>
					))}
				</ul>
			)}
			{ideas.filter(({ status }) => status !== "declined").length >= MAX_IDEAS ? <p className="text-(--soft-ink)">You have {MAX_IDEAS} ideas in, which is the most there can be. Withdraw one to submit another.</p>
				: <button type="button" onClick={() => { setSent(null); setWriting(true); }} className={`${FILLED} w-full sm:w-auto`}><Lightbulb size={20} aria-hidden="true" /> Submit club idea</button>}
			<IdeaDetails idea={ideas.find(({ id }) => id === openId) ?? null} onClose={() => setOpenId(null)} />
			{writing && <IdeaForm onSent={setSent} onClose={() => setWriting(false)} />}
		</section>
	);
}

export default IdeaSection;
