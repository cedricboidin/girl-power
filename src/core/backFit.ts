// Placement of a back image whose pattern does not fill it (a pattern on a plain
// background): zoom and shift so that the pattern is centered on the cut card,
// with a given margin around it. The margin is the same on the four sides only
// when the pattern has the proportions of the card; otherwise it is the given
// margin on two sides and more on the two others.
import type { Box } from "./glyph.js";
import { CARD_PIXELS_PER_MM, CUT_SIZE, PRINT_LAYOUT } from "./meinspiel.js";

export type Margins = { top: number; right: number; bottom: number; left: number };

// Zoom of the image when the back settings have scale 1 (it covers the card)
const coverScale = (image: { width: number; height: number }) =>
	Math.max(PRINT_LAYOUT.width / image.width, PRINT_LAYOUT.height / image.height);

export function fitPattern(
	image: { width: number; height: number },
	pattern: Box,
	marginMm: number,
): { scale: number; offset: [number, number] } {
	const margin = marginMm * CARD_PIXELS_PER_MM;
	const drawn = Math.min(
		(CUT_SIZE.width - 2 * margin) / pattern.width,
		(CUT_SIZE.height - 2 * margin) / pattern.height,
	);
	const centerX = pattern.left + pattern.width / 2 - image.width / 2;
	const centerY = pattern.top + pattern.height / 2 - image.height / 2;
	return {
		scale: Math.round((drawn / coverScale(image)) * 1000) / 1000,
		offset: [Math.round(-centerX * drawn), Math.round(-centerY * drawn)],
	};
}

// Space between the pattern and the edges of the cut card, in millimetres
export function patternMargins(
	image: { width: number; height: number },
	pattern: Box,
	{ scale, offset }: { scale: number; offset: [number, number] },
): Margins {
	const drawn = coverScale(image) * scale;
	const x = PRINT_LAYOUT.width / 2 + offset[0] - (image.width * drawn) / 2;
	const y = PRINT_LAYOUT.height / 2 + offset[1] - (image.height * drawn) / 2;
	const { bleed } = PRINT_LAYOUT;
	const left = x + pattern.left * drawn - bleed;
	const top = y + pattern.top * drawn - bleed;
	const right = CUT_SIZE.width - (left + pattern.width * drawn);
	const bottom = CUT_SIZE.height - (top + pattern.height * drawn);
	const mm = (px: number) => px / CARD_PIXELS_PER_MM;
	return { top: mm(top), right: mm(right), bottom: mm(bottom), left: mm(left) };
}
