// Name, image and placement of each figure (and joker) of a deck, stored in
// decks/<name>/figures.json (see deck.ts). The file is edited by the figure
// editor of the preview page (`npm run preview`), but can also be edited by hand.
import type { Suit } from "./suit.js";

export type FigureKey =
	| `${"Jack" | "Queen" | "King"}_of_${Suit}`
	// Red and black jokers
	| "Joker_of_Heart"
	| "Joker_of_Club";
export type Point = [x: number, y: number];

export type FigureConfig = {
	name?: string;
	// Image path, relative to the images folder of the deck.
	// A figure without image is drawn with its corners only.
	image?: string;
	// Ends of the band, in pixels of the source image.
	// With a band, only the half of the image containing the head is kept: it is
	// cut along the band and rotated by 180° around the band middle to draw the
	// other half, then a clean band is drawn over the seam.
	band?: { from: Point; to: Point };
	// Zoom applied on top of the automatic fit (1 = fit the frame)
	scale?: number;
	// Shift of the figure, in card pixels
	offset?: Point;
};

export type Figures = Partial<Record<FigureKey, FigureConfig>>;
