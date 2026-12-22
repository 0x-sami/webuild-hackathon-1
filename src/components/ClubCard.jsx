import { useEffect, useRef } from "react";

const FACE = "absolute inset-0 flex flex-col rounded-[32px] shadow-2xl shadow-black/50 bg-[#E9E5DD] p-5 text-[#2E2E2E] [backface-visibility:hidden]";
const BUTTON = "shrink-0 rounded-full bg-[#2E2E2E] py-3 text-sm text-[#E9E5DD]";

function ClubCard({ club, flipped, onFlip })
{
	const front = useRef(null);
	const back = useRef(null);

	useEffect(() =>
	{
		front.current.inert = flipped;
		back.current.inert = !flipped;
	}, [flipped]);

	return (
		<div className="h-full select-none perspective-midrange">
			<div
				className="relative h-full transition-transform duration-700 transform-3d motion-reduce:transition-none"
				style={{ transform: `rotateY(${flipped ? 180 : 0}deg)` }}
			>
				<div ref={front} className={`${FACE} gap-3`}>
					{club.image
						? <img src={club.image} alt="" draggable="false" className="min-h-0 w-full flex-1 rounded-2xl object-cover" />
						: <div className="grid min-h-0 flex-1 place-items-center rounded-2xl" style={{ background: club.color }}>
							<div className="h-20 w-20 rounded-full bg-[#E9E5DD]" />
						</div>}
					<h2 className="text-2xl font-semibold">{club.title}</h2>
					<p className="text-sm text-[#2E2E2E]/70">{club.description}</p>
					<button type="button" onClick={onFlip} className={`${BUTTON}`}>Learn more</button>
				</div>

				<div ref={back} className={`${FACE} gap-3 transform-[rotateY(180deg)]`}>
					<h2 className="text-xl font-semibold">{club.title}</h2>
					<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain whitespace-pre-line text-sm leading-relaxed scrollbar-none [&::-webkit-scrollbar]:hidden">
						{club.details}
					</div>
					<button type="button" onClick={onFlip} className={BUTTON}>Back</button>
				</div>
			</div>
		</div>
	);
}

export default ClubCard;
