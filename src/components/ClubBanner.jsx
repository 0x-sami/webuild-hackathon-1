import { useState } from "react";

// The club's banner, or the club's name in large letters while there is no picture.
function ClubBanner({ club, banner, logo })
{
	const [missing, setMissing] = useState(false);
	return (
		<span className={`@container relative grid aspect-video w-full shrink-0 place-items-center overflow-hidden border-b border-(--line) ${logo && !missing ? "bg-(--ink)" : "bg-(--card)"}`} aria-hidden="true">
			{missing
				? <span className="display text-[14cqw]">{club}</span>
				: <img src={`${import.meta.env.BASE_URL}${banner}`} alt="" draggable="false" onError={() => setMissing(true)} className={`absolute inset-0 size-full ${logo ? "object-contain p-[8%]" : "object-cover"}`} />}
		</span>
	);
}

export default ClubBanner;
