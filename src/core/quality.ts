// Printed resolution of the images of a deck: meinspiel asks for 300 dpi at least
import { BOX_MM } from "./box.js";
import { Cards } from "./card.js";
import { figureKey } from "./cards.js";
import type { DeckContext } from "./drawing.js";
import { CARD_PIXELS_PER_MM, PRINT_LAYOUT } from "./meinspiel.js";

export const MIN_DPI = 300;

export type ImageResolution = {
	// Where the image is used: a card id, "back" or "box"
	use: string;
	image: string;
	dpi: number;
};

// Resolution of an image drawn with `scale` card pixels per image pixel
const cardDpi = (scale: number) => (25.4 * CARD_PIXELS_PER_MM) / scale;

export function imageResolutions(context: DeckContext): ImageResolution[] {
	const { settings, figures, images } = context;
	const result: ImageResolution[] = [];
	const { frame } = settings.border;
	for (const card of Cards) {
		const figure = figures[figureKey(card)];
		const image = figure?.image ? images.get(figure.image) : undefined;
		if (!figure?.image || !image) continue;
		const scale =
			Math.min(
				(frame.right - frame.left) / image.width,
				(frame.bottom - frame.top) / image.height,
			) * (figure.scale ?? 1);
		result.push({ use: figureKey(card), image: figure.image, dpi: cardDpi(scale) });
	}
	const back = settings.back.image ? images.get(settings.back.image) : undefined;
	if (settings.back.image && back) {
		const scale =
			Math.max(PRINT_LAYOUT.width / back.width, PRINT_LAYOUT.height / back.height) *
			settings.back.scale;
		result.push({ use: "back", image: settings.back.image, dpi: cardDpi(scale) });
	}
	const box = settings.box.image ? images.get(settings.box.image) : undefined;
	if (settings.box.image && box) {
		result.push({ use: "box", image: settings.box.image, dpi: box.width / (BOX_MM.width / 25.4) });
	}
	return result;
}

