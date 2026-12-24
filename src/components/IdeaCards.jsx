import { useEffect, useState } from "react";
import { ChevronDown, MessageCircle } from "lucide-react";
import { featuredIdeas, refreshClubs } from "../lib/clubs";
import { ago } from "../lib/community";
import { photoUrl } from "../lib/photos";
import ClubBanner from "./ClubBanner";
import IdeaDetails from "./IdeaDetails";
import IdeaVotes from "./IdeaVotes";
import { TONAL } from "./Poster";

// Clubs that students would like to exist: the one with the most votes, and next to it the newest. The others
// are behind a button, best first.
function IdeaCards({ ideas })
{
	const [openId, setOpenId] = useState(null);
	const [expanded, setExpanded] = useState(false);
	const featured = featuredIdeas(ideas);
	const others = ideas.filter((idea) => !featured.some((other) => other.idea === idea)).sort((a, b) => b.score - a.score || b.at - a.at);
	const shown = expanded ? [...featured, ...others.map((idea) => ({ idea }))] : featured;

	// Votes change all the time, so these are as they are now.
	useEffect(() => { refreshClubs(); }, []);

	const toggle = ({ currentTarget }) =>
	{
		setExpanded(!expanded);
		// The page gets shorter, which would leave people far below the cards.
		if (expanded) requestAnimationFrame(() => currentTarget.scrollIntoView({ block: "center" }));
	};

	return (
		<section aria-labelledby="ideas" className="mt-6">
			<h3 id="ideas" className="display text-2xl wide:text-3xl">Up for creation</h3>
			{shown.length === 0 && <p className="mt-2 text-(--soft-ink)">No ideas yet. Students can submit one in My Space.</p>}
			<ul id="idea-list" className="mt-4 grid gap-3 sm:grid-cols-2">
				{shown.map(({ label, idea }) => (
					<li key={idea.id} className="relative flex min-w-0 flex-col rounded-3xl bg-(--surface-high) p-2">
						{/* Covers the card, under the votes. */}
						<button type="button" onClick={() => setOpenId(idea.id)} aria-label={`Open the idea for ${idea.name}`} className="press absolute inset-0 z-10 rounded-3xl" />
						<ClubBanner key={idea.banner} club={idea.name} banner={idea.banner} />
						{label && <span className="absolute top-4 left-4 rounded-md bg-(--accent) px-2.5 py-1 text-sm font-semibold text-(--on-accent)">{label}</span>}
						<div className="flex flex-1 flex-col px-3 pt-3 pb-1">
							<div className="flex items-center gap-3">
								{idea.logo && <img src={photoUrl(idea.logo)} alt="" className="size-12 shrink-0 rounded-md object-cover" />}
								<div className="min-w-0">
									<h4 className="display truncate py-0.5 text-2xl">{idea.name}</h4>
									<p className="truncate text-sm text-(--soft-ink)">{idea.author.name}, {ago(idea.at)}</p>
								</div>
							</div>
							<p className="mt-3 mb-3 line-clamp-3 leading-snug wrap-anywhere">{idea.purpose}</p>
							<div className="mt-auto flex items-center justify-between gap-3">
								<div className="relative z-20"><IdeaVotes idea={idea} /></div>
								<span className="flex items-center gap-2 text-sm font-semibold"><MessageCircle size={18} aria-hidden="true" /> Discuss</span>
							</div>
						</div>
					</li>
				))}
			</ul>
			{others.length > 0 && (
				<button type="button" onClick={toggle} aria-expanded={expanded} aria-controls="idea-list" className={`${TONAL} mt-3 w-full`}>
					{expanded ? "Show fewer" : `Show ${others.length} more`}
					<ChevronDown size={20} className={expanded ? "rotate-180" : ""} aria-hidden="true" />
				</button>
			)}
			<IdeaDetails idea={ideas.find(({ id }) => id === openId) ?? null} onClose={() => setOpenId(null)} />
		</section>
	);
}

export default IdeaCards;
