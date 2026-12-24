import { useEffect, useState } from "react";
import { ago } from "../lib/community";
import { ban, loadBans, unban } from "../lib/sparklers";
import PeopleSearch from "./PeopleSearch";
import { DANGER, TONAL } from "./Poster";

// Who can't log in, and a search to add someone.
function BansView()
{
	const [bans, setBans] = useState(null);
	// The username that is about to be banned.
	const [asking, setAsking] = useState(null);
	const [error, setError] = useState(null);
	const show = (next) => { setBans(next); setAsking(null); setError(null); };
	const fail = (problem) => setError(problem.message);

	useEffect(() => { loadBans().then(show, fail); }, []);

	return (
		<>
			<h2 className="display text-4xl wide:text-6xl">Bans</h2>
			<p className="mt-3 max-w-lg text-lg">Someone who is banned is logged out everywhere and can't log in again. What they wrote stays.</p>
			{error && <p role="alert" className="mt-4 font-semibold text-(--error)">{error}</p>}

			<section aria-labelledby="ban-someone" className="mt-10 max-w-2xl">
				<h3 id="ban-someone" className="display text-2xl wide:text-3xl">Ban someone</h3>
				{asking ? (
					<div className="mt-4 flex flex-wrap items-center gap-2 rounded-3xl bg-(--surface-high) p-4">
						<p role="alert" className="mr-auto font-semibold wrap-anywhere">Ban {asking}?</p>
						<button type="button" autoFocus onClick={() => setAsking(null)} className={TONAL}>Cancel</button>
						<button type="button" onClick={() => ban(asking).then(show, fail)} className={DANGER}>Ban</button>
					</div>
				) : <PeopleSearch label="Search by username" taken={[]} onPick={({ name }) => setAsking(name)} onUnknown={setAsking} />}
			</section>

			<section aria-labelledby="banned" className="mt-10 max-w-2xl">
				<h3 id="banned" className="display text-2xl wide:text-3xl">Banned{bans?.length > 0 && ` (${bans.length})`}</h3>
				{bans?.length === 0 && <p className="mt-3 text-(--soft-ink)">Nobody is banned.</p>}
				{bans?.length > 0 && (
					<ul className="mt-4 overflow-hidden rounded-3xl bg-(--surface-high)">
						{bans.map(({ login, at }) => (
							<li key={login} className="flex items-center gap-3 border-t border-(--line) py-2 pr-2 pl-4 first:border-t-0">
								<span className="min-w-0 flex-1 truncate font-semibold">{login}</span>
								<span className="text-sm text-(--soft-ink)">{ago(at)}</span>
								<button type="button" onClick={() => unban(login).then(show, fail)} aria-label={`Unban ${login}`} className="press h-11 px-3 text-sm font-semibold text-(--accent)">Unban</button>
							</li>
						))}
					</ul>
				)}
			</section>
		</>
	);
}

export default BansView;
