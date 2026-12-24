import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { asHost, findPeople } from "../lib/account";
import { INPUT } from "./Field";
import { Avatar } from "./Hosts";

const SEARCH_DELAY_MS = 200;

// Finds people by username. `taken` are the accounts that were already added. With `onUnknown`, a
// username that nobody here has can be used too.
function PeopleSearch({ label, taken, onPick, onUnknown })
{
	const [query, setQuery] = useState("");
	// The last answer, with the text it was for.
	const [found, setFound] = useState({ query: "", people: [], error: null });
	const wanted = query.trim();

	useEffect(() =>
	{
		if (!wanted) return;
		const controller = new AbortController();
		const timer = setTimeout(() => findPeople(wanted, controller.signal).then(
			(people) => setFound({ query: wanted, people, error: null }),
			(error) => { if (!controller.signal.aborted) setFound({ query: wanted, people: [], error: error.message }); },
		), SEARCH_DELAY_MS);
		return () =>
		{
			clearTimeout(timer);
			controller.abort();
		};
	}, [wanted]);

	const people = wanted ? found.people.filter(({ author }) => !taken.includes(author)) : [];
	const answered = wanted !== "" && found.query === wanted;
	const pick = (person) =>
	{
		onPick(person);
		setQuery("");
	};

	return (
		<div className="mt-3">
			<div className="relative">
				<Search size={18} className="pointer-events-none absolute inset-y-0 left-4 my-auto text-(--soft-ink)" aria-hidden="true" />
				<input
					type="search"
					aria-label={label}
					placeholder={label}
					autoComplete="off"
					autoCapitalize="none"
					spellCheck="false"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					onKeyDown={(e) =>
					{
						// Enter would otherwise save the whole poster.
						if (e.key !== "Enter") return;
						e.preventDefault();
						if (answered && people.length > 0) pick(people[0]);
					}}
					className={`${INPUT} pl-11`}
				/>
			</div>
			{people.length > 0 && (
				<ul aria-label="People found" className="mt-1 rounded-xl bg-(--surface-high) p-1">
					{people.map((person) => (
						<li key={person.author}>
							<button type="button" onClick={() => pick(person)} className="press flex w-full items-center gap-3 px-3 py-2 text-left">
								<Avatar host={asHost(person)} className="size-9 text-xs" />
								<span className="min-w-0 flex-1 truncate"><b className="font-semibold">{person.name}</b>{person.fullName && <span className="text-(--soft-ink)"> {person.fullName}</span>}</span>
								{person.role && <span className="shrink-0 text-sm text-(--soft-ink)">{person.role}</span>}
							</button>
						</li>
					))}
				</ul>
			)}
			<p role="status" className="mt-2 px-1 text-sm text-(--soft-ink) empty:hidden">
				{answered && people.length === 0 && (found.error ?? (found.people.length > 0 ? "They're already on the list." : `Nobody called "${wanted}" has logged in to Spark yet.`))}
			</p>
			{onUnknown && answered && !found.error && found.people.length === 0 && (
				<button type="button" onClick={() => { onUnknown(wanted); setQuery(""); }} className="press h-11 px-3 text-sm font-semibold text-(--accent)">Use "{wanted}" anyway</button>
			)}
		</div>
	);
}

export default PeopleSearch;
