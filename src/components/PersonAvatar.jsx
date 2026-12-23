import { useState } from "react";
import { SEEDS, theme } from "../lib/theme";

// Someone's 42 photo, or the start of their login if they have none. The colour behind it comes from
// their id, so it is the same everywhere.
function PersonAvatar({ person, className = "size-11 text-sm" })
{
	const [broken, setBroken] = useState(null);
	const sum = [...person.author].reduce((total, letter) => total + letter.charCodeAt(0), 0);
	return (
		<span style={theme(SEEDS[sum % SEEDS.length])} className={`relative grid shrink-0 place-items-center overflow-hidden rounded-lg border border-(--line) bg-(--card) font-semibold text-(--ink) uppercase ${className}`} aria-hidden="true">
			{person.photo && person.photo !== broken
				? <img src={person.photo} alt="" draggable="false" onError={() => setBroken(person.photo)} className="absolute inset-0 size-full object-cover" />
				: person.name.slice(0, 2)}
		</span>
	);
}

export default PersonAvatar;
