import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { ban, loadClubs, loadUsers } from "../lib/sparklers";
import { INPUT } from "./Field";
import PersonAvatar from "./PersonAvatar";
import { DANGER, TONAL } from "./Poster";

const REFRESH_MS = 20_000;
const SHARED = { admin: "Club admin, a shared login", sparklers: "Shared login for all Sparklers" };

// Everyone who has logged in, with the clubs they are in. The shared logins are not people, so they can't be banned.
function UsersView()
{
	const [users, setUsers] = useState(null);
	const [members, setMembers] = useState([]);
	const [query, setQuery] = useState("");
	// The username that is about to be banned.
	const [asking, setAsking] = useState(null);
	const [error, setError] = useState(null);
	const fail = (problem) => setError(problem.message);

	useEffect(() =>
	{
		const load = () => Promise.all([loadUsers(), loadClubs()]).then(([everyone, clubs]) =>
		{
			setUsers(everyone);
			setMembers(clubs.members);
			setError(null);
		}, fail);
		load();
		// People can log in for the first time while this is open.
		const timer = setInterval(load, REFRESH_MS);
		return () => clearInterval(timer);
	}, []);

	const wanted = query.trim().toLowerCase();
	const shown = (users ?? []).filter(({ name, fullName }) => `${name} ${fullName ?? ""}`.toLowerCase().includes(wanted));
	const clubsOf = (id) => members.filter(({ author }) => author === id).map(({ club, role }) => (role ? `${club} (${role})` : club)).join(", ");
	const onBan = (login) => ban(login).then(loadUsers).then((next) => { setUsers(next); setAsking(null); setError(null); }, fail);

	return (
		<>
			<h2 className="display text-4xl wide:text-6xl">Users{users && ` (${users.length})`}</h2>
			<p className="mt-3 max-w-lg text-lg">Everyone who has logged in to Spark at least once.</p>
			{error && <p role="alert" className="mt-4 font-semibold text-(--error)">{error}</p>}
			<div className="max-w-2xl">
				<div className="relative mt-8">
					<Search size={18} className="pointer-events-none absolute inset-y-0 left-4 my-auto text-(--soft-ink)" aria-hidden="true" />
					<input type="search" aria-label="Search users" placeholder="Search users" autoCapitalize="none" spellCheck="false" value={query} onChange={(e) => setQuery(e.target.value)} className={`${INPUT} pl-11`} />
				</div>
				{users && shown.length === 0 && <p className="mt-4 text-(--soft-ink)">{wanted ? "Nobody by that name." : "Nobody has logged in yet."}</p>}
				{shown.length > 0 && (
					<ul aria-label="All users" className="mt-4 overflow-hidden rounded-3xl bg-(--surface-high)">
						{shown.map((user) => (
							<li key={user.author} className="flex flex-wrap items-center gap-3 border-t border-(--line) p-3 first:border-t-0">
								<PersonAvatar person={user} />
								<span className="min-w-0 flex-1 leading-snug">
									<span className="block truncate"><b className="font-semibold">{user.name}</b>{user.fullName && ` ${user.fullName}`}</span>
									<span className="block text-sm text-(--soft-ink)">{SHARED[user.shared] ?? (clubsOf(user.author) || "No clubs")}</span>
								</span>
								{!user.shared && (user.banned ? <span className="px-3 text-sm font-semibold text-(--error)">Banned</span>
									: asking === user.name ? (
										<span className="flex gap-2">
											<button type="button" autoFocus onClick={() => setAsking(null)} className={`${TONAL} h-11! text-sm`}>Cancel</button>
											<button type="button" onClick={() => onBan(user.name)} aria-label={`Confirm banning ${user.name}`} className={`${DANGER} h-11! text-sm`}>Ban</button>
										</span>
									) : <button type="button" onClick={() => setAsking(user.name)} aria-label={`Ban ${user.name}`} className="press h-11 px-3 text-sm font-semibold text-(--error)">Ban</button>)}
							</li>
						))}
					</ul>
				)}
			</div>
		</>
	);
}

export default UsersView;
