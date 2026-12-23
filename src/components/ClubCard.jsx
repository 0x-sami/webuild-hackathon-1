import { useEffect, useRef } from "react";

const FACE = "absolute inset-0 flex flex-col overflow-hidden rounded-[32px] bg-white text-[#1F2421] ring-1 ring-black/5 shadow-[0_24px_48px_-20px_rgb(31_36_33/0.28)] [backface-visibility:hidden]";
const BUTTON = "flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full text-sm! font-medium! transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2";

// A gradient from the bottom edge up: solid until `from` px, clear at `to` px. The stops follow
// a smootherstep curve, because a plain two-stop gradient has visible edges where it starts and ends.
function fade(color, from, to)
{
	const stops = Array.from({ length: 13 }, (_, i) =>
	{
		const t = i / 12;
		const alpha = 1 - t * t * t * (t * (t * 6 - 15) + 10);
		return `color-mix(in srgb, ${color} ${(alpha * 100).toFixed(1)}%, transparent) ${Math.round(from + (to - from) * t)}px`;
	});
	return `linear-gradient(to top, ${stops.join(", ")})`;
}

// Each layer is blurrier and starts lower than the last, so the image goes gradually out of focus.
// Heights are in pixels because the text is about 240px tall however tall the card is.
const BLURS = [
	{ filter: "blur(3px)", maskImage: fade("#000", 280, 440) },
	{ filter: "blur(10px)", maskImage: fade("#000", 200, 380) },
	{ filter: "blur(24px)", maskImage: fade("#000", 100, 320) },
];
const TINT_MASK = fade("#000", 200, 470);

const ICONS =
{
	calendar: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
	pin: "M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
	next: "M5 12h14M13 6l6 6-6 6",
	back: "M19 12H5M11 6l-6 6 6 6",
};

function Icon({ name })
{
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0" aria-hidden="true">
			<path d={ICONS[name]} />
		</svg>
	);
}

// The club's image, blurred to fill whatever space it is given.
function Backdrop({ club })
{
	return (
		<div className="absolute inset-0" style={{ background: club.color }} aria-hidden="true">
			{club.image && <img src={club.image} alt="" draggable="false" className="size-full scale-125 object-cover blur-2xl" />}
			<div className="absolute inset-0 bg-white/20" />
		</div>
	);
}

function Meta({ icon, children })
{
	return (
		<p className="flex min-w-0 items-center gap-2">
			<Icon name={icon} />
			<span className="min-w-0 wrap-anywhere">{children}</span>
		</p>
	);
}

function ClubCard({ club, flipped, onFlip })
{
	const front = useRef(null);
	const back = useRef(null);
	const { announcement } = club;

	useEffect(() =>
	{
		front.current.inert = flipped;
		back.current.inert = !flipped;
	}, [flipped]);

	return (
		<div className="h-full select-none perspective-distant">
			<div
				className="relative h-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] transform-3d motion-reduce:transition-none"
				style={{ transform: `rotateY(${flipped ? 180 : 0}deg)` }}
			>
				<div ref={front} className={`${FACE} justify-end text-white`} style={{ background: club.color }}>
					{club.image ? (
						<>
							<img src={club.image} alt="" draggable="false" className="absolute inset-0 size-full object-cover object-top" />
							{BLURS.map((style) => (
								<img key={style.filter} src={club.image} alt="" draggable="false" className="absolute inset-0 size-full object-cover object-top" style={style} />
							))}
						</>
					) : (
						<div className="absolute inset-x-0 top-[12%] text-center text-8xl font-semibold" aria-hidden="true">{club.title[0]}</div>
					)}
					<div
						className="absolute inset-0 opacity-70"
						style={{ background: `color-mix(in oklab, ${club.color} 20%, #101412)`, maskImage: TINT_MASK }}
					/>

					<section className="relative flex flex-col gap-3 p-5">
						<p className="text-xs font-medium text-white/90">{club.title}</p>
						<h2 className="-mb-1 line-clamp-2 pb-1 text-[1.75rem] leading-[1.15] font-semibold tracking-tight text-balance">{announcement.title}</h2>
						<p className="line-clamp-2 text-sm leading-relaxed text-white/90">{announcement.summary}</p>
						<div className="flex gap-4 text-xs font-medium">
							<Meta icon="calendar">{announcement.date}</Meta>
							<Meta icon="pin">{announcement.location}</Meta>
						</div>
						<button type="button" onClick={onFlip} className={`${BUTTON} mt-1 bg-white text-[#1F2421] hover:bg-white/90 focus-visible:outline-white`}>
							More details
							<Icon name="next" />
						</button>
					</section>
				</div>

				<div ref={back} className={`${FACE} transform-[rotateY(180deg)]`}>
					<header className="relative flex shrink-0 items-center gap-3 overflow-hidden p-5">
						<Backdrop club={club} />
						<div className="absolute inset-0 bg-white/55" />
						{club.image && <img src={club.image} alt="" draggable="false" className="relative size-12 rounded-2xl object-cover shadow-md shadow-black/10" />}
						<div className="relative min-w-0">
							<h2 className="truncate font-semibold tracking-tight">{club.title}</h2>
							<p className="truncate text-xs text-[#1F2421]/75">{club.description}</p>
						</div>
					</header>

					<div tabIndex={0} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain p-5 text-sm leading-relaxed focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1F2421]">
						<section className="flex flex-col gap-2">
							<h3 className="text-xl leading-tight font-semibold tracking-tight text-balance">{announcement.title}</h3>
							<p className="whitespace-pre-line text-[#1F2421]/75">{announcement.details}</p>
						</section>
						<div className="flex flex-col gap-2 rounded-2xl bg-[#F4F5F1] p-4 font-medium">
							<Meta icon="calendar">{announcement.date}, {announcement.time}</Meta>
							<Meta icon="pin">{announcement.location}</Meta>
						</div>
						<section className="flex flex-col gap-1">
							<h3 className="font-semibold">About the club</h3>
							<p className="whitespace-pre-line text-[#1F2421]/75">{club.details}</p>
						</section>
					</div>

					<div className="shrink-0 border-t border-black/5 p-5 pt-4">
						<button type="button" onClick={onFlip} className={`${BUTTON} bg-[#1F2421] text-white hover:bg-[#363D39] focus-visible:outline-[#1F2421]`}>
							<Icon name="back" />
							Back
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}

export default ClubCard;
