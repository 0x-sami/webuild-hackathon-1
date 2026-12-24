import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, Pencil, Plus, Trophy } from "lucide-react";
import { isSameClub, refreshClubs } from "../lib/clubs";
import { eventFullDate } from "../lib/posters";
import { theme } from "../lib/theme";
import { hasPassed } from "../lib/time";
import AchievementForm from "./AchievementForm";
import ClubBanner from "./ClubBanner";
import Membership from "./Membership";
import PersonAvatar from "./PersonAvatar";
import { TONAL } from "./Poster";

const HEADING = "display text-2xl wide:text-3xl";
const LIST = "mt-4 overflow-hidden rounded-3xl bg-(--surface-high)";
const EMPTY = "mt-4 text-(--soft-ink)";

const newestFirst = (dateOf) => (a, b) => dateOf(b).localeCompare(dateOf(a));

// One club: who is in it, what it achieved, and the events it has held. `club` is one of its communities,
// for the banner and colour. Its own admins change the achievements here.
function ClubPage({ club, user, posters, members, achievements, status, onDetails, onBack })
{
	const top = useRef(null);
	const [editing, setEditing] = useState(null);
	const name = club.club;
	const isTheirs = user.admin && user.club === name;
	const people = members.filter((member) => member.club === name).sort((a, b) => a.name.localeCompare(b.name));
	const achieved = achievements.filter((achievement) => achievement.club === name).sort(newestFirst(({ date }) => date));
	const past = posters.filter((poster) => isSameClub(poster.club.name, name) && hasPassed(poster.event)).sort(newestFirst(({ event }) => event.start));

	useEffect(() =>
	{
		// The list of clubs may have been scrolled down.
		top.current.scrollIntoView();
		refreshClubs();
	}, []);

	return (
		<div ref={top} style={theme(club.seed)} className="min-h-full bg-(--bg) text-(--ink)">
			<div className="mx-auto max-w-4xl px-4 pt-20 pb-32">
				<button type="button" autoFocus onClick={onBack} className="press -ml-3 mb-3 flex h-11 items-center gap-2 px-3 font-semibold"><ArrowLeft size={20} aria-hidden="true" /> All clubs</button>
				<ClubBanner key={club.banner} club={name} banner={club.banner} logo={club.logo} />
				<h2 className="display mt-5 text-4xl wide:text-6xl">{name}</h2>
				{!user.admin && <div className="mt-4 rounded-2xl bg-(--surface-high) p-2"><Membership club={club} user={user} status={status} /></div>}

				<section aria-labelledby="club-members" className="mt-10">
					<h3 id="club-members" className={HEADING}>Members{people.length > 0 && ` (${people.length})`}</h3>
					{people.length === 0 ? <p className={EMPTY}>No members yet.</p> : (
						<ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
							{people.map((person) => (
								<li key={person.author} className="flex min-w-0 items-center gap-3">
									<PersonAvatar person={person} />
									<span className="min-w-0 leading-tight">
										<span className="block truncate font-semibold">{person.name}</span>
										{(person.role || person.fullName) && <span className="block truncate text-sm text-(--soft-ink)">{[person.role, person.fullName].filter(Boolean).join(", ")}</span>}
									</span>
								</li>
							))}
						</ul>
					)}
				</section>

				<section aria-labelledby="club-achievements" className="mt-10">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<h3 id="club-achievements" className={HEADING}>Achievements</h3>
						{isTheirs && <button type="button" onClick={() => setEditing({ achievement: null })} className={`${TONAL} h-11! text-sm`}><Plus size={18} aria-hidden="true" /> Add an achievement</button>}
					</div>
					{achieved.length === 0 ? <p className={EMPTY}>{isTheirs ? "None yet. Add what your club is proud of." : "None yet."}</p> : (
						<ul className={LIST}>
							{achieved.map((achievement) => (
								<li key={achievement.id} className="flex items-start gap-3 border-t border-(--line) p-4 first:border-t-0">
									<Trophy size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
									<div className="min-w-0 flex-1 leading-snug wrap-anywhere">
										<p className="font-semibold">{achievement.title}</p>
										{achievement.date && <p className="text-sm text-(--soft-ink)">{eventFullDate({ start: achievement.date })}</p>}
										{achievement.details && <p className="mt-1 whitespace-pre-line">{achievement.details}</p>}
									</div>
									{isTheirs && <button type="button" onClick={() => setEditing({ achievement })} aria-label={`Edit ${achievement.title}`} className="press -my-2 -mr-2 grid size-11 shrink-0 place-items-center"><Pencil size={18} aria-hidden="true" /></button>}
								</li>
							))}
						</ul>
					)}
				</section>

				<section aria-labelledby="club-past" className="mt-10">
					<h3 id="club-past" className={HEADING}>Past events</h3>
					{past.length === 0 ? <p className={EMPTY}>None yet.</p> : (
						<ul className={LIST}>
							{past.map((poster) => (
								<li key={poster.id} className="border-t border-(--line) first:border-t-0">
									<button type="button" onClick={() => onDetails(poster)} className="press flex w-full items-center gap-3 rounded-none p-4 text-left focus-visible:-outline-offset-4">
										<span className="min-w-0 flex-1 leading-snug">
											<span className="block truncate font-semibold">{poster.event.title}</span>
											<span className="block truncate text-sm text-(--soft-ink)">{[eventFullDate(poster.event), poster.event.location].filter(Boolean).join(", ")}</span>
										</span>
										<ChevronRight size={20} className="shrink-0" aria-hidden="true" />
									</button>
								</li>
							))}
						</ul>
					)}
				</section>
			</div>
			{editing && <AchievementForm achievement={editing.achievement} seed={club.seed} onClose={() => setEditing(null)} />}
		</div>
	);
}

export default ClubPage;
