import { Hct, QuantizerCelebi, SchemeTonalSpot, Score, TonalPalette, argbFromHex, hexFromArgb } from "@material/material-color-utilities";

// Black and white, until a poster or club brings a colour.
export const DEFAULT_SEED = "#000000";
export const SEEDS = [DEFAULT_SEED, "#E8825A", "#D4709B", "#A673C9", "#6C6BD0", "#4F9BC4", "#3FA39B", "#4FA47A", "#C99A2E"];

const GRAY = "#8E8E8E";
const GRAY_BELOW = 14;
const cache = new Map();

// What every seed without a colour of its own gets instead of Material's greys.
const BLACK_AND_WHITE = {
	"--bg": "#FFFFFF",
	"--surface": "#FFFFFF",
	"--surface-high": "#F2F2F2",
	"--ink": "#000000",
	"--soft-ink": "#525252",
	"--line": "#D4D4D4",
	"--outline": "#737373",
	"--accent": "#000000",
	"--on-accent": "#FFFFFF",
	"--card": "#E5E5E5",
	"--on-card": "#000000",
	"--tonal": "#E5E5E5",
	"--on-tonal": "#000000",
	"--tertiary": "#000000",
	"--on-tertiary": "#FFFFFF",
};

// Material You: a whole colour scheme made from one seed colour. The app takes its seed from the poster on
// top of the deck, and is black and white without one; posters, clubs and tickets bring their own. The tones are fixed by Material, so text is
// readable on any colour a user picks. `--art`, `--a…` and `--b…` are the steps the drawings are made of.
export function theme(seed)
{
	const key = /^#[0-9a-f]{6}$/i.test(seed) ? seed : DEFAULT_SEED;
	if (!cache.has(key))
	{
		const source = Hct.fromInt(argbFromHex(key));
		// Material would invent a colour for a grey seed.
		const gray = source.chroma < 8;
		const scheme = new SchemeTonalSpot(source, false, 0);
		const role = (name) => hexFromArgb(scheme[name]);
		const ink = TonalPalette.fromHueAndChroma(source.hue, gray ? 0 : Math.min(52, Math.max(44, source.chroma)));
		const tone = (value) => hexFromArgb(ink.tone(value));

		cache.set(key,
		{
			"--bg": role("surface"),
			"--surface": role("surfaceContainerLow"),
			"--surface-high": role("surfaceContainerHigh"),
			"--ink": role("onSurface"),
			"--soft-ink": role("onSurfaceVariant"),
			"--line": role("outlineVariant"),
			"--outline": role("outline"),
			"--accent": role("primary"),
			"--on-accent": role("onPrimary"),
			"--card": role("primaryContainer"),
			"--on-card": role("onPrimaryContainer"),
			"--tonal": role("secondaryContainer"),
			"--on-tonal": role("onSecondaryContainer"),
			"--tertiary": role("tertiaryContainer"),
			"--on-tertiary": role("onTertiaryContainer"),
			"--error": role("error"),
			"--on-error": role("onError"),
			"--error-container": role("errorContainer"),
			"--on-error-container": role("onErrorContainer"),
			"--art": tone(80),
			"--n99": tone(99),
			"--a30": tone(25), "--a40": tone(35),
			"--a50": tone(56), "--a60": tone(63), "--a65": tone(69), "--a70": tone(69),
			"--a80": tone(80), "--a85": tone(85), "--a90": tone(88), "--a95": tone(93),
			"--b50": tone(56), "--b65": tone(69), "--b70": tone(63),
			"--b80": tone(99), "--b85": tone(80), "--b90": tone(93), "--b95": tone(99),
			...(gray && BLACK_AND_WHITE),
		});
	}
	return cache.get(key);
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
