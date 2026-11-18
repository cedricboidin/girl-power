// Card format of meinspiel.de, 59×91 mm (meinspiel.de/gestaltungsleitfaden-spielkarten-format-59x91-mm):
// 3 mm of bleed on each side (65×97 mm), corners cut with a 5 mm radius,
// text 4 mm away from the edge, a cut that may be off by up to 1.5 mm.
// Used by the print export (print.ts) and by the preview, which shows the cards
// as they are once cut.
import sharp from "sharp";
import { CARD_SIZE, type PrintLayout } from "./cardGenerator.js";

export const TRIM_MM = { width: 59, height: 91 };
export const BLEED_MM = 3;
const CORNER_RADIUS_MM = 5;

// The card takes the whole width of the cut card. The cut card being a bit taller
// than ours (91/59 against 2430/1670), the card background fills the extra height.
const cardPixelsPerMm = CARD_SIZE.width / TRIM_MM.width;
const bleed = Math.round(BLEED_MM * cardPixelsPerMm);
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
// rounded corners (transparent) and a light line along the cut, for the preview
export async function toCutCard(card: Buffer): Promise<Buffer> {
	const { width, height } = CUT_SIZE;
	const radius = CORNER_RADIUS_MM * cardPixelsPerMm;
	const line = 4;
	const shape = (attributes: string, inset = 0) =>
		`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
			<rect x="${inset}" y="${inset}" width="${width - 2 * inset}" height="${height - 2 * inset}" rx="${radius - inset}" ${attributes}/>
		</svg>`;
	return sharp(card)
		.extract({ left: bleed, top: bleed, width, height })
		.ensureAlpha()
		.composite([
			{ input: Buffer.from(shape(`fill="#fff"`)), blend: "dest-in" },
			{
				input: Buffer.from(
					shape(`fill="none" stroke="#000" stroke-opacity=".18" stroke-width="${line}"`, line / 2),
				),
			},
		])
		.png()
		.toBuffer();
}
