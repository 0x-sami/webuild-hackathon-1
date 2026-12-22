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
				<div ref={front} className="absolute inset-0 flex flex-col overflow-clip">
					<section className="rounded-t-xl border border-white/20 bg-white/15 px-3 pt-3 text-white shadow-lg backdrop-blur-md backdrop-saturate-150 flex-1">
						{club.image
							? <img src={club.image} alt="" draggable="false" className="min-h-0 w-full flex-1 rounded-xl object-cover" />
							: <div className="w-full h-full grid flex-1 place-items-center rounded-t-2xl" style={{ background: club.color }} />}
					</section>
					<section className="relative rounded-b-xl bg-[#0F0F0F] flex-2 border border-white/20">
							<div className="absolute bottom-[103%] left-2">
								<span className="bg-[#0F0F0F] text-green-500 py-2 px-8 rounded-2xl"></span>
							</div>
					</section>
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
