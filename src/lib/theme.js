import { Hct, QuantizerCelebi, SchemeTonalSpot, Score, TonalPalette, argbFromHex, hexFromArgb } from "@material/material-color-utilities";

export const DEFAULT_SEED = "#7C6BC4";
export const SEEDS = ["#E8825A", "#D4709B", "#A673C9", "#6C6BD0", "#4F9BC4", "#3FA39B", "#4FA47A", "#C99A2E"];

const GRAY = "#8E8E8E";
const GRAY_BELOW = 14;
const cache = new Map();

const PAPER = "#F7F6F2";
const LINE = "#C9C7C0";
const INK = "#111111";
const WHITE = "#FFFFFF";

// Everything is printed on the same paper in black. Each poster adds one ink, taken from its seed
// colour and used only for its picture, its ticket and small marks. The tone is fixed, so black text
// is readable on any colour a user picks. `a` and `b` are the steps the drawings are made of.
export function theme(seed)
{
	const key = /^#[0-9a-f]{6}$/i.test(seed) ? seed : DEFAULT_SEED;
	if (!cache.has(key))
	{
		const { hue, chroma } = Hct.fromInt(argbFromHex(key));
		const ink = TonalPalette.fromHueAndChroma(hue, chroma < 8 ? chroma : Math.min(52, Math.max(44, chroma)));
		const tone = (value) => hexFromArgb(ink.tone(value));

		cache.set(key,
		{
			"--bg": PAPER,
			"--ink": INK,
			"--line": LINE,
			"--soft-ink": "#565654",
			"--accent": INK,
			"--on-accent": WHITE,
			"--tonal": "#ECEAE4",
			"--surface": WHITE,
			"--surface-high": PAPER,
			"--card": tone(80),
			"--n99": WHITE,
			"--a15": INK, "--a30": INK, "--a40": INK,
			"--a50": tone(56), "--a60": tone(63), "--a65": tone(69), "--a70": tone(69),
			"--a80": tone(80), "--a85": tone(85), "--a90": tone(88), "--a95": tone(93),
			"--b30": INK, "--b50": tone(56), "--b65": tone(69), "--b70": tone(63),
			"--b80": WHITE, "--b85": tone(80), "--b90": tone(93), "--b95": WHITE,
		});
	}
	return cache.get(key);
}

// The login page: off-white paper and one soft Material You accent, made from the seed.
export function materialTheme(seed = DEFAULT_SEED)
{
	const scheme = new SchemeTonalSpot(Hct.fromInt(argbFromHex(seed)), false, 0);
	return {
		"--paper": PAPER,
		"--line": LINE,
		"--ink": INK,
		"--accent": hexFromArgb(scheme.primaryFixed),
		"--error-container": hexFromArgb(scheme.errorContainer),
		"--on-error-container": hexFromArgb(scheme.onErrorContainer),
	};
}

// The most characteristic colours of a picture, best first.
export async function colorsFromPhoto(blob)
{
	const bitmap = await createImageBitmap(blob, { resizeWidth: 96, resizeHeight: 96 });
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 96;
	const context = canvas.getContext("2d", { willReadFrequently: true });
	context.drawImage(bitmap, 0, 0);
	bitmap.close();
	const { data } = context.getImageData(0, 0, 96, 96);
	const pixels = [];
	let color = 0;
	for (let i = 0; i < data.length; i += 4)
	{
		if (data[i + 3] < 255) continue;
		color += Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]);
		pixels.push(((255 << 24) | (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]) >>> 0);
	}
	if (pixels.length === 0) return [];
	const found = Score.score(QuantizerCelebi.quantize(pixels, 128), { desired: 4, filter: true }).map(hexFromArgb);
	// Black-and-white pictures get a neutral theme, not the faint tint the scoring digs up.
	return color / pixels.length < GRAY_BELOW ? [GRAY, ...found] : found;
}
