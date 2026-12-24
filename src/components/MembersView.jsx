import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { LIMITS } from "../lib/limits";
import { addMember, loadClubs, removeMember, setRole } from "../lib/sparklers";
import { INPUT } from "./Field";
import PeopleSearch from "./PeopleSearch";
import PersonAvatar from "./PersonAvatar";
import { DANGER, TONAL } from "./Poster";

// One member, with a role that is saved with the button or Enter.
function Member({ member, onRole, onRemove })
{
	const [role, setDraft] = useState(member.role);
	const [asking, setAsking] = useState(false);
	if (asking) return (
		<li className="flex flex-wrap items-center gap-2 border-t border-(--line) p-3 first:border-t-0">
			<p role="alert" className="mr-auto font-semibold wrap-anywhere">Remove {member.name} from {member.club}?</p>
			<button type="button" autoFocus onClick={() => setAsking(false)} className={`${TONAL} h-11! text-sm`}>Keep</button>
			<button type="button" onClick={onRemove} className={`${DANGER} h-11! text-sm`}>Remove</button>
		</li>
	);
	return (
		<li className="flex items-center gap-3 border-t border-(--line) p-3 first:border-t-0">
			<PersonAvatar person={member} />
			<form onSubmit={(e) => { e.preventDefault(); onRole(role.trim()); }} className="grid min-w-0 flex-1 items-center gap-x-3 gap-y-1 sm:grid-cols-2">
				<span className="truncate font-semibold">{member.name}</span>
				<span className="flex gap-2">
					<input aria-label={`Role of ${member.name}`} placeholder="Member" maxLength={LIMITS.hostRole} value={role} onChange={(e) => setDraft(e.target.value)} className={`${INPUT} min-w-0 py-2.5!`} />
					{role.trim() !== member.role && <button type="submit" className={`${TONAL} h-auto! px-4! text-sm`}>Save</button>}
				</span>
			</form>
			<button type="button" onClick={() => setAsking(true)} aria-label={`Remove ${member.name}`} className="press grid size-11 shrink-0 place-items-center"><X size={18} aria-hidden="true" /></button>
		</li>
	);
}

// Who is in which club, and what they do there.
function MembersView()
{
	const [data, setData] = useState(null);
	const [picked, setPicked] = useState(null);
	const [error, setError] = useState(null);
	const show = (next) => { setData(next); setError(null); };
	const fail = (problem) => setError(problem.message);

	useEffect(() => { loadClubs().then(show, fail); }, []);

	const club = picked ?? data?.clubs[0];
	const members = (data?.members ?? []).filter((member) => member.club === club).sort((a, b) => a.name.localeCompare(b.name));

	return (
		<>
			<h2 className="display text-4xl wide:text-6xl">Members</h2>
			<p className="mt-3 max-w-lg text-lg">Change who is in a club, and their role in it. Everyone sees both on the club's page.</p>
			{error && <p role="alert" className="mt-4 font-semibold text-(--error)">{error}</p>}
			{club && (
				<div className="max-w-2xl">
					<label htmlFor="members-club" className="mt-8 mb-1.5 block px-1 text-sm font-semibold">Club</label>
					<select id="members-club" value={club} onChange={(e) => setPicked(e.target.value)} className={`${INPUT} rounded-md`}>
						{data.clubs.map((name) => <option key={name}>{name}</option>)}
					</select>
					<h3 className="display mt-10 text-2xl wide:text-3xl">{club}{members.length > 0 && ` (${members.length})`}</h3>
					<PeopleSearch key={club} label="Add a member by username" taken={members.map(({ author }) => author)} onPick={({ author }) => addMember(club, author).then(show, fail)} />
					{members.length === 0 ? <p className="mt-3 text-(--soft-ink)">No members yet.</p> : (
						<ul aria-label={`Members of ${club}`} className="mt-4 overflow-hidden rounded-3xl bg-(--surface-high)">
							{members.map((member) => (
								<Member
									key={`${club} ${member.author} ${member.role}`}
									member={member}
									onRole={(role) => setRole(club, member.author, role).then(show, fail)}
									onRemove={() => removeMember(club, member.author).then(show, fail)}
								/>
							))}
						</ul>
					)}
				</div>
			)}
		</>
	);
}

export default MembersView;
