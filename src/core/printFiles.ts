// The files to upload to meinspiel.de for a deck, the same under Node
// (`npm run print`) and in the browser: the 54 faces numbered in the order of the
// deck, the back, the lid of the box, and its guides to check it (not to upload).
// meinspiel's requirements (meinspiel.de/gestaltungsleitfaden-spielkarten-format-59x91-mm):
// at least 300 dpi, 3 mm of bleed on each side (65×97 mm), sRGB, no transparency,
// no outline nor rounded corners (they are cut with a 5 mm radius), text 4 mm away
// from the edge. The cut may be off by up to 1.5 mm.
import { BOX_MM, boxDrawing, boxGuides } from "./box.js";
import { Cards, cardId } from "./card.js";
import { backDrawing, faceDrawing } from "./cards.js";
import type { DeckContext, Drawing } from "./drawing.js";
import { DPI, PRINT_LAYOUT, PRINT_SIZE } from "./meinspiel.js";

export type PrintFile = {
	name: string;
	// Built when needed: a drawing holds its images
	drawing: () => Drawing;
	width: number;
	height: number;
	format: "png" | "jpeg";
	// Resolution written in the file, in dots per inch
	dpi: number;
	// Color behind transparent parts (files must be opaque)
	background: string;
};

export const mmToPixels = (mm: number, dpi: number) => Math.round((mm / 25.4) * dpi);

export function printFiles(context: DeckContext, { boxDpi = DPI } = {}): PrintFile[] {
	const { background } = context.settings;
	const digits = String(Cards.length).length;
	const card = { ...PRINT_SIZE, format: "png" as const, dpi: DPI, background };
	const box = {
		width: mmToPixels(BOX_MM.width, boxDpi),
		height: mmToPixels(BOX_MM.height, boxDpi),
		dpi: boxDpi,
		background: context.settings.back.color,
	};
	return [
		...Cards.map((definition, index) => ({
			...card,
			name: `${String(index + 1).padStart(digits, "0")}_${cardId(definition)}.png`,
			drawing: () => faceDrawing(context, definition, { layout: PRINT_LAYOUT }),
		})),
		{ ...card, name: "back.png", drawing: () => backDrawing(context, { layout: PRINT_LAYOUT }) },
		{ ...box, name: "box.jpg", format: "jpeg", drawing: () => boxDrawing(context) },
		{
			...box,
			name: "box_guides.png",
			format: "png",
			width: 1600,
			height: Math.round((1600 * BOX_MM.height) / BOX_MM.width),
			drawing: () => boxGuides(boxDrawing(context)),
		},
	];
}
