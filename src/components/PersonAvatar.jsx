import { useState } from "react";

// Someone's 42 photo, or the start of their login if they have none. Behind it is the colour of the page.
function PersonAvatar({ person, className = "size-11 text-sm" })
{
	const [broken, setBroken] = useState(null);
	return (
		<span className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-(--card) font-semibold text-(--on-card) uppercase ${className}`} aria-hidden="true">
			{person.photo && person.photo !== broken
				? <img src={person.photo} alt="" draggable="false" onError={() => setBroken(person.photo)} className="absolute inset-0 size-full object-cover" />
				: person.name.slice(0, 2)}
		</span>
	);
}

export default PersonAvatar;
