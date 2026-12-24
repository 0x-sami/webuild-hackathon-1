import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { ago } from "../lib/community";
import { photoUrl } from "../lib/photos";
import { loadIdeas, reviewIdea } from "../lib/sparklers";
import ClubBanner from "./ClubBanner";
import { IdeaAnswers } from "./IdeaDetails";
import PersonAvatar from "./PersonAvatar";
import { DANGER, FILLED, TONAL } from "./Poster";

const REFRESH_MS = 20_000;
const GROUPS = [["pending", "Waiting for you", "Nothing is waiting."], ["approved", "Approved", null]];

function Idea({ idea, onReview })
{
	const { id, name, logo, banner, author, at, status } = idea;
	const [asking, setAsking] = useState(false);
	return (
		<li className="rounded-3xl bg-(--surface-high) p-2">
			<ClubBanner key={banner} club={name} banner={banner} />
			<div className="p-3">
				<div className="mt-1 flex items-center gap-3">
					{logo && <img src={photoUrl(logo)} alt="Logo" className="size-14 shrink-0 rounded-md object-cover" />}
					<h4 className="display min-w-0 text-3xl wrap-anywhere">{name}</h4>
				</div>
				<p className="mt-3 flex items-center gap-3 text-sm"><PersonAvatar person={author} className="size-9 text-xs" /><span><b className="font-semibold">{author.name}</b> <span className="text-(--soft-ink)">{ago(at)}</span></span></p>
				<IdeaAnswers idea={idea} />
				{asking ? (
					<div className="mt-6">
						<p role="alert" className="font-semibold wrap-anywhere">Disapprove {name}? This removes it for good{status === "approved" && ", with its votes"}.</p>
						<div className="mt-3 flex flex-wrap gap-2">
							<button type="button" autoFocus onClick={() => setAsking(false)} className={`${TONAL} flex-1 sm:flex-none`}>Cancel</button>
							<button type="button" onClick={() => onReview(id, "declined")} className={`${DANGER} flex-1 sm:flex-none`}>Disapprove</button>
						</div>
					</div>
				) : <div className="mt-6 flex flex-wrap gap-2">
					{status !== "approved" && <button type="button" onClick={() => onReview(id, "approved")} aria-label={`Approve ${name}`} className={`${FILLED} flex-1 sm:flex-none`}><Check size={20} aria-hidden="true" /> Approve</button>}
					<button type="button" onClick={() => setAsking(true)} aria-label={`Disapprove ${name}`} className={`${TONAL} flex-1 sm:flex-none`}><X size={20} aria-hidden="true" /> Disapprove</button>
				</div>}
			</div>
		</li>
	);
}

// Every club idea, first the ones nobody decided on yet. Approved ones can still be taken down.
function IdeaReview()
{
	const [ideas, setIdeas] = useState(null);
	const [error, setError] = useState(null);
	const show = (next) => { setIdeas(next); setError(null); };
	const fail = (problem) => setError(problem.message);

	useEffect(() =>
	{
		const load = () => loadIdeas().then(show, fail);
		load();
		const timer = setInterval(load, REFRESH_MS);
		return () => clearInterval(timer);
	}, []);

	return (
		<>
			<h2 className="display text-4xl wide:text-6xl">Club ideas</h2>
			<p className="mt-3 max-w-lg text-lg">Students only see an idea after you approve it.</p>
			{error && <p role="alert" className="mt-4 font-semibold text-(--error)">{error}</p>}
			{ideas && GROUPS.map(([status, title, empty]) =>
			{
				const group = ideas.filter((idea) => idea.status === status).sort((a, b) => a.at - b.at);
				if (group.length === 0 && !empty) return null;
				return (
					<section key={status} aria-label={title} className="mt-10">
						<h3 className="display text-2xl wide:text-3xl">{title}{group.length > 0 && ` (${group.length})`}</h3>
						{group.length === 0 ? <p className="mt-3 text-(--soft-ink)">{empty}</p>
							: <ul className="mt-4 grid items-start gap-3 sm:grid-cols-2">{group.map((idea) => <Idea key={idea.id} idea={idea} onReview={(...answer) => reviewIdea(...answer).then(show, fail)} />)}</ul>}
					</section>
				);
			})}
		</>
	);
}

export default IdeaReview;
