// Card format of meinspiel.de, 59×91 mm (meinspiel.de/gestaltungsleitfaden-spielkarten-format-59x91-mm):
// 3 mm of bleed on each side (65×97 mm), corners cut with a 5 mm radius,
// text 4 mm away from the edge, a cut that may be off by up to 1.5 mm.
// Faces and back are drawn with PRINT_LAYOUT, then exported at DPI
// (or shown as they are once cut, see cutDrawing).
import { CARD_SIZE, type PrintLayout } from "./cards.js";
import type { Drawing } from "./drawing.js";

export const TRIM_MM = { width: 59, height: 91 };
export const BLEED_MM = 3;
export const CORNER_RADIUS_MM = 5;
// Exported at 600 dpi, as recommended for small text and fine lines: cards are
// drawn at about 720 dpi, and the figure images have 500 to 600 dpi.
export const DPI = 600;

const mmToPixels = (mm: number) => Math.round((mm / 25.4) * DPI);
// Size of the files to upload: the card and its bleed
export const PRINT_SIZE = {
	width: mmToPixels(TRIM_MM.width + 2 * BLEED_MM),
	height: mmToPixels(TRIM_MM.height + 2 * BLEED_MM),
};

// The card takes the whole width of the cut card. The cut card being a bit taller
// than ours (91/59 against 2430/1670), the card background fills the extra height.
export const CARD_PIXELS_PER_MM = CARD_SIZE.width / TRIM_MM.width;
const bleed = Math.round(BLEED_MM * CARD_PIXELS_PER_MM);
const width = CARD_SIZE.width + 2 * bleed;
export const PRINT_LAYOUT: PrintLayout = {
	width,
	height: Math.round(
		(width * (TRIM_MM.height + 2 * BLEED_MM)) / (TRIM_MM.width + 2 * BLEED_MM),
	),
	bleed,
};

// Size of the cut card, in card pixels
export const CUT_SIZE = {
	width: PRINT_LAYOUT.width - 2 * bleed,
	height: PRINT_LAYOUT.height - 2 * bleed,
};

// A card drawn with PRINT_LAYOUT as it is once cut: without the bleed, with
// rounded corners (transparent), and optionally a light line along the cut
export function cutDrawing(
	print: Drawing,
	{ id, outline = true }: { id: string; outline?: boolean },
): Drawing {
	const { width, height } = CUT_SIZE;
	const radius = CORNER_RADIUS_MM * CARD_PIXELS_PER_MM;
	const line = 4;
	return {
		width,
		height,
		content: `<defs><clipPath id="${id}-cut"><rect width="${width}" height="${height}" rx="${radius}"/></clipPath></defs>
			<g clip-path="url(#${id}-cut)"><g transform="translate(${-bleed} ${-bleed})">${print.content}</g></g>
			${
				outline
					? `<rect x="${line / 2}" y="${line / 2}" width="${width - line}" height="${height - line}" rx="${radius - line / 2}"
						fill="none" stroke="#000" stroke-opacity=".18" stroke-width="${line}"/>`
					: ""
			}`,
	};
}
