import { Hct, QuantizerCelebi, SchemeTonalSpot, Score, TonalPalette, argbFromHex, hexFromArgb } from "@material/material-color-utilities";

export const DEFAULT_SEED = "#7C6BC4";
export const SEEDS = ["#E8825A", "#D4709B", "#A673C9", "#6C6BD0", "#4F9BC4", "#3FA39B", "#4FA47A", "#C99A2E"];

const GRAY = "#8E8E8E";
const GRAY_BELOW = 14;
const cache = new Map();

const PAPER = "#F2F2F0";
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
		const ink = TonalPalette.fromHueAndChroma(hue, chroma < 8 ? chroma : Math.max(64, chroma));
		const tone = (value) => hexFromArgb(ink.tone(value));

		cache.set(key,
		{
			"--bg": PAPER,
			"--ink": INK,
			"--soft-ink": "#565654",
			"--accent": INK,
			"--on-accent": WHITE,
			"--tonal": "#DDDDDA",
			"--surface": WHITE,
			"--surface-high": PAPER,
			"--card": tone(72),
			"--n99": WHITE,
			"--a15": INK, "--a30": INK, "--a40": INK,
			"--a50": tone(46), "--a60": tone(54), "--a65": tone(60), "--a70": tone(60),
			"--a80": tone(72), "--a85": tone(79), "--a90": tone(82), "--a95": tone(88),
			"--b30": INK, "--b50": tone(46), "--b65": tone(60), "--b70": tone(54),
			"--b80": WHITE, "--b85": tone(72), "--b90": tone(88), "--b95": WHITE,
		});
	}
	return cache.get(key);
}

// The Material You roles the login page uses, all made from one colour.
export function materialTheme(seed = DEFAULT_SEED)
{
	const scheme = new SchemeTonalSpot(Hct.fromInt(argbFromHex(seed)), false, 0);
	return {
		"--primary": hexFromArgb(scheme.primary),
		"--on-primary": hexFromArgb(scheme.onPrimary),
		"--primary-fixed-dim": hexFromArgb(scheme.primaryFixedDim),
		"--on-primary-fixed": hexFromArgb(scheme.onPrimaryFixed),
		"--on-primary-fixed-variant": hexFromArgb(scheme.onPrimaryFixedVariant),
		"--surface": hexFromArgb(scheme.surface),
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
