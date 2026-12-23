import { useRef } from "react";
import { pointer, useFrame } from "../lib/motion";
import { photoUrl } from "../lib/photos";
import { shapeId, shapeStyle } from "../lib/shapes";
import PosterArt from "./PosterArt";

const DRIFT = 1.4;

function Photo({ art, still })
{
	const frame = useRef(null);

	useFrame(frame, (time) =>
	{
		if (still || time === 0) return;
		const x = (pointer.x / innerWidth - 0.5) * -2 * DRIFT;
		const y = (pointer.y / innerHeight - 0.5) * -2 * DRIFT;
		frame.current.style.transform = `translate(${x.toFixed(2)}%, ${y.toFixed(2)}%)`;
	});

	return (
		<div ref={frame} className="absolute -inset-[2%]">
			<img
				src={photoUrl(art.photo)}
				alt=""
				draggable="false"
				className="size-full object-cover"
				style={{
					objectPosition: `${art.x}% ${art.y}%`,
					transform: `scale(${art.zoom})`,
					transformOrigin: `${art.x}% ${art.y}%`,
				}}
			/>
		</div>
	);
}

// The draughtsman's mark for "picture goes here".
export function EmptyPicture()
{
	return (
		<svg className="absolute inset-0 size-full" preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden="true">
			<path d="M0 0 100 100M100 0 0 100" stroke="var(--ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
		</svg>
	);
}

// The picture side of a poster: the owner's photo or a drawing, in the shape they chose.
function PosterCard({ poster, still = false, className = "", children })
{
	const { art } = poster;
	const full = shapeId(art.shape) === "full";
	const picture = art.kind === "drawing"
		? <PosterArt key={art.drawing} name={art.drawing} still={still} className="absolute inset-0 size-full" />
		: art.photo && <div className="enter-shutter absolute inset-0"><Photo art={art} still={still} /></div>;

	return (
		<div className={`overflow-hidden bg-(--card) ${className}`}>
			{!picture && <EmptyPicture />}
			{picture && full && picture}
			{picture && !full && (
				<div className="absolute inset-0 grid place-items-center [container-type:size]">
					<div className="relative size-[min(88cqw,88cqh)] overflow-hidden bg-(--n99)" style={shapeStyle(art.shape)}>{picture}</div>
				</div>
			)}
			{children}
		</div>
	);
}

export default PosterCard;
