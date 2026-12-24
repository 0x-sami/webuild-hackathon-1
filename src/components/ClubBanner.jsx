import { useState } from "react";
import { photoUrl } from "../lib/photos";

// The club's banner, or the club's name in large letters while there is no picture.
function ClubBanner({ club, banner, logo })
{
	const [missing, setMissing] = useState(!banner);
	return (
		<span className={`@container relative grid aspect-video w-full shrink-0 place-items-center overflow-hidden rounded-2xl ${logo && !missing ? "bg-[#111]" : "bg-(--card) text-(--on-card)"}`} aria-hidden="true">
			{missing
				? <span className={`display px-[5cqw] text-center ${club.length > 12 ? "text-[9cqw]" : "text-[14cqw]"}`}>{club}</span>
				: <img src={photoUrl(banner)} alt="" draggable="false" onError={() => setMissing(true)} className={`absolute inset-0 size-full ${logo ? "object-contain p-[8%]" : "object-cover"}`} />}
		</span>
	);
}

export default ClubBanner;
