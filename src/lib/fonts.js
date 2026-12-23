const SANS = '"Inter Tight Variable", "Helvetica Neue", Helvetica, Arial, sans-serif';

// The height of a capital letter, in ems, for every font. Fonts draw letters at very different sizes
// for the same font size, so titles are matched on this instead.
const CAP_HEIGHT = 0.72;

// Fonts a poster title can use. Browsers only download the ones that are on screen. `lift` is how far
// to move the text down, in ems, so its capitals sit exactly in the middle of the line; it is
// 0.72 / cap * (cap - (ascent - descent)) / 2 from the font's own measurements.
export const FONTS = [
	{ id: "grotesk", label: "Clean", family: SANS, weight: 650, tracking: -0.03, lift: 0 },
	{ id: "condensed", label: "Tall", family: `"Anton", ${SANS}`, weight: 400, tracking: -0.01, lift: 0.005 },
	{ id: "wide", label: "Wide", family: `"Syne", ${SANS}`, weight: 800, tracking: -0.04, lift: -0.006 },
	{ id: "editorial", label: "Editorial", family: '"Instrument Serif", Georgia, serif', weight: 400, tracking: -0.03, lift: 0.02 },
	{ id: "classic", label: "Classic", family: '"DM Serif Display", Georgia, serif', weight: 400, tracking: -0.02, lift: -0.022 },
	{ id: "rounded", label: "Round", family: `"ClubHub Rounded", ${SANS}`, weight: 400, tracking: -0.02, lift: 0.019, settings: '"wdth" 104, "ROND" 100' },
	{ id: "brush", label: "Brush", family: '"Caveat Brush", cursive', weight: 400, tracking: -0.01, lift: 0 },
	{ id: "typewriter", label: "Typewriter", family: '"Space Mono", monospace', weight: 700, tracking: -0.07, lift: -0.03 },
	{ id: "pixel", label: "Pixel", family: '"Pixelify Sans", monospace', weight: 700, tracking: -0.02, lift: -0.001 },
];

export const DEFAULT_FONT = FONTS[0].id;

export const fontOf = (id) => FONTS.find((font) => font.id === id) ?? FONTS[0];

export function fontStyle(id)
{
	const { family, weight, tracking, settings } = fontOf(id);
	return { fontFamily: family, fontWeight: weight, letterSpacing: `${tracking}em`, fontVariationSettings: settings, fontSizeAdjust: `cap-height ${CAP_HEIGHT}` };
}
