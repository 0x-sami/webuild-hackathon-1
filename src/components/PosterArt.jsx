import { useId, useRef } from "react";
import gsap from "gsap";
import { pointer, useFrame, useWide } from "../lib/motion";

// Every drawing is a 1000 x 1000 square. Tall spaces crop it; wide ones show all of it, so
// backgrounds run far past both sides. `Shape` renders it once; `move` then
// nudges the named parts each frame. Colours are tones of the poster's theme (see lib/theme.js). x and y run from -1 to 1 around the centre of the drawing.

const clamp = gsap.utils.clamp(-1, 1);
const set = (el, attributes) => { for (const name in attributes) el.setAttribute(name, attributes[name]); };

const robot = {
	Shape: () => (
		<>
			<circle cx="500" cy="470" r="455" fill="var(--a95)" />
			<g className="enter-up"><g transform="translate(60 110) scale(.89)">
				<path d="M150 1000V930c0-90 70-150 160-150h380c90 0 160 60 160 150v70Z" fill="var(--a50)" />
				<path d="M420 700h160v110H420z" fill="var(--a40)" />
				<circle cx="320" cy="890" r="30" fill="var(--b85)" />
				<path d="M400 890h270" stroke="var(--b70)" strokeWidth="24" strokeLinecap="round" />
				<g data-part="head">
					<path data-part="aerial" d="M500 250V110" stroke="var(--a30)" strokeWidth="20" strokeLinecap="round" fill="none" />
					<circle data-part="bulb" cx="500" cy="100" r="42" fill="var(--b85)" />
					<rect x="112" y="400" width="110" height="190" rx="50" fill="var(--a30)" />
					<rect x="778" y="400" width="110" height="190" rx="50" fill="var(--a30)" />
					<rect x="170" y="230" width="660" height="520" rx="150" fill="var(--n99)" />
					<path d="M680 230c83 0 150 67 150 150v220c0 83-67 150-150 150h-70c83 0 130-67 130-150V380c0-83-47-150-130-150Z" fill="var(--a90)" />
					<rect x="235" y="315" width="530" height="240" rx="120" fill="var(--a30)" />
					<g data-part="eyes">
						<ellipse data-part="left" cx="375" cy="435" rx="72" ry="72" fill="var(--b85)" />
						<ellipse data-part="right" cx="625" cy="435" rx="72" ry="72" fill="var(--b85)" />
						<g data-part="pupils" fill="var(--a30)">
							<circle cx="375" cy="435" r="30" />
							<circle cx="625" cy="435" r="30" />
						</g>
					</g>
					<g data-part="mouth" fill="var(--b70)">
						{[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x={368 + i * 40} y="635" width="22" height="30" rx="11" />)}
					</g>
				</g>
			</g></g>
		</>
	),
	move(p, x, y, t)
	{
		const blink = t % 4.3 > 4.15 ? 0.08 : 1;
		p.head.setAttribute("transform", `translate(${x * 18} ${y * 12}) rotate(${x * 7} 500 760)`);
		p.eyes.setAttribute("transform", `translate(${x * 34} ${y * 18})`);
		p.pupils.setAttribute("transform", `translate(${x * 34} ${y * 34})`);
		p.pupils.style.opacity = blink < 1 ? 0 : 1;
		set(p.left, { ry: 72 * blink });
		set(p.right, { ry: 72 * blink });
		set(p.aerial, { d: `M500 250Q500 170 ${500 - x * 60} 110` });
		set(p.bulb, { cx: 500 - x * 60 });
		[...p.mouth.children].forEach((bar, i) =>
		{
			const height = 22 + 52 * Math.abs(Math.sin(t * 5 + i * 1.7) * Math.sin(t * 1.3 + i));
			set(bar, { height, y: 650 - height / 2 });
		});
	},
};

const debate = {
	Shape: () => (
		<>
			<g className="enter-left">
				<path data-part="yes" fill="var(--n99)" />
				<g data-part="yesText"><text className="art-text" textAnchor="middle" fill="var(--a30)">Yes</text></g>
			</g>
			<g className="enter-right">
				<path data-part="no" fill="var(--a30)" />
				<g data-part="noText"><text className="art-text" textAnchor="middle" fill="var(--n99)">No</text></g>
			</g>
		</>
	),
	move(p, x, y, t)
	{
		// The two sides share the room: the one the pointer is on gets louder.
		const sway = Math.sin(t * 1.4) * 10;
		const middle = 490 - clamp(y * 1.1 + x * 0.25) * 130 + sway;
		const bubble = (top, bottom, left, right, tail) =>
		{
			const r = Math.min(110, (bottom - top) / 2.4);
			const low = tail < 500 ? `H${tail + 130}L${tail - 30} ${bottom + 95}L${tail + 10} ${bottom}` : `H${tail - 10}L${tail + 30} ${bottom + 95}L${tail - 130} ${bottom}`;
			return `M${left + r} ${top}H${right - r}Q${right} ${top} ${right} ${top + r}V${bottom - r}Q${right} ${bottom} ${right - r} ${bottom}${low}H${left + r}Q${left} ${bottom} ${left} ${bottom - r}V${top + r}Q${left} ${top} ${left + r} ${top}Z`;
		};
		const fit = (el, natural, cx, top, bottom, width) =>
		{
			const height = (bottom - top) * 0.6;
			el.setAttribute("transform", `translate(${cx} ${(top + bottom) / 2 + height / 2}) scale(${width / natural} ${height / 72})`);
		};
		set(p.yes, { d: bubble(90, middle - 30, 130, 800, 260) });
		set(p.no, { d: bubble(middle + 40, 860, 210, 880, 740) });
		fit(p.yesText, 200, 465, 90, middle - 30, 500);
		fit(p.noText, 165, 545, middle + 40, 860, 480);
	},
};

const STARS = [[90, 120, 7], [210, 300, 4], [150, 610, 6], [310, 70, 5], [700, 60, 7], [890, 210, 5], [930, 480, 8], [840, 700, 5], [60, 430, 4], [540, 90, 4], [930, 90, 4], [250, 800, 5], [760, 850, 4]];

const moon = {
	Shape: ({ id }) => (
		<>
			<rect x="-1000" y="-1000" width="3000" height="3000" fill="var(--a80)" />
			<g data-part="stars" fill="var(--n99)">
				{STARS.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />)}
			</g>
			<g className="enter-up">
			<circle cx="500" cy="440" r="400" fill="var(--a85)" />
			<clipPath id={`${id}-moon`}><circle cx="500" cy="440" r="320" /></clipPath>
			<g clipPath={`url(#${id}-moon)`}>
				<rect x="180" y="120" width="640" height="640" fill="var(--b95)" />
				<g data-part="craters">
					<g fill="var(--b85)">
						<circle cx="390" cy="320" r="78" /><circle cx="610" cy="480" r="104" /><circle cx="420" cy="590" r="50" />
						<circle cx="620" cy="260" r="38" /><circle cx="290" cy="470" r="34" /><circle cx="560" cy="680" r="34" />
					</g>
					<g fill="var(--b90)">
						<circle cx="400" cy="332" r="58" /><circle cx="624" cy="496" r="80" /><circle cx="427" cy="597" r="35" />
					</g>
				</g>
				<path data-part="shadow" fill="var(--a50)" />
			</g>
			</g>
			<path d="M-1000 1000V905H0Q260 850 520 900T1000 880H2000v120Z" fill="var(--a60)" />
			<g data-part="scope">
				<rect x="205" y="812" width="230" height="58" rx="12" fill="var(--b65)" />
				<rect x="405" y="800" width="54" height="82" rx="14" fill="var(--n99)" />
				<rect x="168" y="826" width="44" height="30" rx="8" fill="var(--n99)" />
			</g>
			<path d="M300 850 235 1000M300 850l70 150M300 850v150" stroke="var(--n99)" strokeWidth="14" strokeLinecap="round" />
		</>
	),
	move(p, x, y, t)
	{
		// The pointer is the sun: the far side of the moon falls into shadow.
		const r = 322;
		const amount = Math.min(0.86, Math.abs(x) * 0.95);
		const side = x > 0 ? 0 : 1;
		const inner = r * (1 - 2 * amount);
		set(p.shadow, { d: `M500 ${440 - r}A${r} ${r} 0 0 ${side} 500 ${440 + r}A${Math.abs(inner)} ${r} 0 0 ${inner > 0 ? 1 - side : side} 500 ${440 - r}Z` });
		p.craters.setAttribute("transform", `translate(${x * 16} ${y * 12})`);
		p.stars.setAttribute("transform", `translate(${x * -22} ${y * -16})`);
		p.scope.setAttribute("transform", `rotate(${-46 + x * 12 + y * 6} 300 850)`);
		[...p.stars.children].forEach((star, i) => { star.style.opacity = 0.65 + 0.35 * Math.sin(t * 2 + i * 1.9); });
	},
};

const sunset = {
	Shape: () => (
		<>
			<rect data-part="sky" x="-1000" y="-1000" width="3000" height="3000" />
			<g className="enter-up">
			<g data-part="sun">
				<circle data-part="halo" r="300" />
				<circle r="190" fill="var(--n99)" />
				<path d="M60-180A190 190 0 0 1 60 180A215 215 0 0 0 60-180Z" fill="var(--a95)" />
			</g>
			</g>
			<path data-part="far" d="M-1000 700-560 520l180 130 160-120 140 110L130 480l150 110 190-190 210 200 150-100 260 190 180-130 230 170 270-160v700H-1000Z" fill="var(--a70)" />
			<path data-part="mid" d="M-1100 720Q-500 840-80 760Q160 580 420 700T1080 640T2100 700v500H-1100Z" fill="var(--a60)" />
			<g data-part="near">
				<path d="M-1100 860Q-500 980-80 900Q300 700 640 800T1080 790T2100 850v400H-1100Z" fill="var(--a40)" />
				<g fill="var(--a40)">
					<circle cx="600" cy="588" r="30" />
					<path d="M566 632q34-22 68 0l12 84-14 4 6 88h-28l-12-70-12 70h-28l6-150Z" />
					<path d="M630 640l50-34 8 14-48 46Z" /><rect x="664" y="578" width="54" height="38" rx="7" /><circle cx="720" cy="597" r="13" />
				</g>
			</g>
			<g className="enter-focus" style={{ transformOrigin: "500px 430px" }}>
			<g data-part="finder" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
				<path d="M-170-70v-60h60M170-70v-60h-60M-170 70v60h60M170 70v60h-60" />
				<circle r="8" fill="#fff" />
			</g>
			</g>
		</>
	),
	move(p, x, y)
	{
		const low = (y + 1) / 2;
		p.sky.style.fill = `color-mix(in oklab, var(--a80) ${(low * 100).toFixed(0)}%, var(--b90))`;
		p.halo.style.fill = `color-mix(in oklab, var(--a85) ${(low * 100).toFixed(0)}%, var(--b95))`;
		p.sun.setAttribute("transform", `translate(${440 + x * 40} ${250 + low * 400})`);
		p.far.setAttribute("transform", `translate(${x * -14} 0)`);
		p.mid.setAttribute("transform", `translate(${x * -30} 0)`);
		p.near.setAttribute("transform", `translate(${x * -50} ${y * -8})`);
		p.finder.setAttribute("transform", `translate(${500 + x * 210} ${430 + y * 210})`);
	},
};

const POT_TOP = 170;
const POT_BOTTOM = 800;
const STEPS = 36;
const DOTS = 11;

const pot = {
	Shape: ({ id }) => (
		<>
			<circle cx="500" cy="480" r="440" fill="var(--a95)" />
			<path d="M60 860h880v140H60z" fill="var(--a50)" />
			<ellipse cx="500" cy="860" rx="440" ry="74" fill="var(--a50)" />
			<ellipse cx="500" cy="836" rx="440" ry="74" fill="var(--b80)" />
			<ellipse cx="500" cy="832" rx="330" ry="50" fill="var(--b70)" />
			<ellipse data-part="foot" cx="500" cy="818" ry="26" fill="var(--b50)" />
			<g className="enter-tall" style={{ transformOrigin: "500px 815px" }}>
			<clipPath id={`${id}-pot`}><path data-part="clip" /></clipPath>
			<g clipPath={`url(#${id}-pot)`}>
				<rect x="60" y="100" width="880" height="760" fill="var(--n99)" />
				<path data-part="bandTop" fill="var(--a70)" />
				<path data-part="bandMiddle" fill="var(--a70)" />
				<path data-part="bandLow" fill="var(--a50)" />
				<g data-part="dots">{Array.from({ length: DOTS }, (_, i) => <ellipse key={i} fill="var(--n99)" />)}</g>
				<g data-part="leaves">{Array.from({ length: DOTS }, (_, i) => <path key={i} d="M0-62C44-26 44 26 0 62C-44 26-44-26 0-62Z" fill="var(--a70)" />)}</g>
				<path data-part="shade" fill="var(--a50)" opacity=".16" />
			</g>
			<ellipse data-part="lip" cx="500" cy={POT_TOP} fill="var(--a50)" />
			</g>
		</>
	),
	move(p, x, y, t)
	{
		// The pointer shapes the clay: sideways widens the belly, up and down moves it.
		const bell = (v, at, spread) => Math.exp(-((v - at) ** 2) / spread);
		const belly = 170 + x * 85;
		const at = 0.56 + y * 0.17;
		const radius = (v) => 105 + belly * bell(v, at, 0.055) + (48 - x * 20) * bell(v, 0, 0.012) + 28 * bell(v, 1, 0.01);
		const level = (v) => POT_TOP + (POT_BOTTOM - POT_TOP) * v;

		const side = (from, to, scale) => Array.from({ length: STEPS + 1 }, (_, i) =>
		{
			const v = from + ((to - from) * i) / STEPS;
			return `${(500 + radius(v) * scale).toFixed(1)} ${level(v).toFixed(1)}`;
		});
		const outline = `M${[...side(0, 1, 1), ...side(1, 0, -1)].join("L")}Z`;
		set(p.clip, { d: outline });
		set(p.shade, { d: `M${[...side(0, 1, 1.1), ...side(1, 0, 0.45)].join("L")}Z` });

		// Bands curve down in the middle, because we look at the pot slightly from above.
		const band = (from, to) =>
		{
			const a = radius(from) + 4;
			const b = radius(to) + 4;
			return `M${500 - a} ${level(from)}Q500 ${level(from) + a * 0.2} ${500 + a} ${level(from)}L${500 + b} ${level(to)}Q500 ${level(to) + b * 0.2} ${500 - b} ${level(to)}Z`;
		};
		set(p.bandTop, { d: band(0.12, 0.17) });
		set(p.bandMiddle, { d: band(0.3, 0.42) });
		set(p.bandLow, { d: band(0.8, 1.05) });

		const spin = (group, v, speed, place) => [...group.children].forEach((el, i) =>
		{
			const angle = t * speed + (i / DOTS) * Math.PI * 2;
			const depth = Math.cos(angle);
			el.style.display = depth > 0 ? "" : "none";
			if (depth > 0) place(el, 500 + Math.sin(angle) * radius(v), level(v) + depth * radius(v) * 0.1, depth);
		});
		spin(p.dots, 0.36, 0.9, (el, cx, cy, depth) => set(el, { cx, cy, rx: 20 * depth, ry: 20 }));
		spin(p.leaves, 0.61, 0.9, (el, cx, cy, depth) => el.setAttribute("transform", `translate(${cx} ${cy}) scale(${depth} 1)`));
		set(p.lip, { rx: radius(0), ry: radius(0) * 0.17 });
		set(p.foot, { rx: radius(1) + 40 });
	},
};

const RINGS = ["var(--a40)", "var(--n99)", "var(--a40)", "var(--b80)", "var(--b90)", "var(--a40)"];

const speaker = {
	Shape: () => (
		<>
			<rect x="110" y="-40" width="780" height="1100" rx="60" fill="var(--a70)" />
			<path d="M800-40h30a60 60 0 0 1 60 60v1040h-90Z" fill="var(--a60)" />
			{[[165, 60], [745, 60], [165, 940], [745, 940]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="17" fill="var(--a50)" />)}
			<g className="enter-grow" style={{ transformOrigin: "455px 175px" }}><g data-part="small">{RINGS.slice(0, 5).map((fill, i) => <circle key={i} fill={fill} />)}</g></g>
			<g className="enter-grow" style={{ transformOrigin: "455px 610px", "--later": "120ms" }}><g data-part="big">{RINGS.map((fill, i) => <circle key={i} fill={fill} />)}</g></g>
		</>
	),
	move(p, x, y, t)
	{
		// Rings slide towards the pointer by depth, which reads as a cone; the beat pushes them out.
		const beat = 0.5 + 0.5 * Math.sin(t * 3.2);
		const cone = (group, cx, cy, sizes, travel, push) => [...group.children].forEach((ring, i) =>
		{
			const depth = i / (sizes.length - 1);
			set(ring, { cx: cx + x * travel * depth, cy: cy + y * travel * depth, r: sizes[i] * (1 + push * beat * depth) });
		});
		cone(p.big, 455, 610, [300, 272, 236, 172, 96, 52], 62, 0.07);
		cone(p.small, 455, 175, [122, 106, 82, 48, 20], 24, 0.05);
	},
};

const ART = { robot, debate, moon, sunset, pot, speaker };

export const DRAWINGS = [
	{ id: "robot", label: "Robot" },
	{ id: "debate", label: "Debate" },
	{ id: "moon", label: "Moon" },
	{ id: "sunset", label: "Sunset" },
	{ id: "pot", label: "Pottery" },
	{ id: "speaker", label: "Speaker" },
];

// `still` draws a version that does not follow the pointer.
function PosterArt({ name, still = false, className = "" })
{
	const id = useId();
	const svg = useRef(null);
	const parts = useRef(null);
	const { Shape, move } = ART[name] ?? ART.robot;
	const whole = !useWide() && !still;

	useFrame(svg, (time) =>
	{
		if (still && parts.current) return;
		parts.current ??= Object.fromEntries([...svg.current.querySelectorAll("[data-part]")].map((el) => [el.dataset.part, el]));
		if (still || time === 0) return move(parts.current, 0.3, -0.1, 1);

		const rect = svg.current.getBoundingClientRect();
		const reach = Math.max(rect.width, innerWidth * 0.5);
		move(
			parts.current,
			clamp((pointer.x - rect.left - rect.width / 2) / (reach / 2)),
			clamp((pointer.y - rect.top - rect.height / 2) / (rect.height / 2)),
			time,
		);
	});

	return (
		<svg
			ref={svg}
			viewBox={whole ? "0 -30 1000 1030" : "0 0 1000 1000"}
			preserveAspectRatio={whole ? "xMidYMax meet" : "xMidYMid slice"}
			className={className}
			aria-hidden="true"
		>
			<Shape id={id} />
		</svg>
	);
}

export default PosterArt;
