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

const FIGURE_KEYS = new Set<string>([
	...["Jack", "Queen", "King"].flatMap((rank) =>
		["Heart", "Diamond", "Club", "Spade"].map((suit) => `${rank}_of_${suit}`),
	),
	"Joker_of_Heart",
	"Joker_of_Club",
]);

export const isFigureKey = (key: string): key is FigureKey => FIGURE_KEYS.has(key);

const isPoint = (value: unknown): value is Point =>
	Array.isArray(value) &&
	value.length === 2 &&
	value.every((n) => typeof n === "number" && Number.isFinite(n));

// A figures.json file checked: unknown figures and invalid values are dropped and
// reported (in French, for the interface)
export function validateFigures(input: unknown): { figures: Figures; problems: string[] } {
	const problems: string[] = [];
	const figures: Figures = {};
	if (typeof input !== "object" || input === null || Array.isArray(input)) {
		return { figures, problems: ["Le fichier des figures n'est pas un objet JSON."] };
	}
	for (const [key, value] of Object.entries(input)) {
		if (!isFigureKey(key)) {
			problems.push(`« ${key} » n'est pas une figure.`);
			continue;
		}
		if (typeof value !== "object" || value === null) {
			problems.push(`Les réglages de « ${key} » ne sont pas valables.`);
			continue;
		}
		const raw = value as Record<string, unknown>;
		const figure: FigureConfig = {};
		if (typeof raw.name === "string") figure.name = raw.name;
		if (typeof raw.image === "string") figure.image = raw.image;
		const band = raw.band as { from?: unknown; to?: unknown } | undefined;
		if (band && isPoint(band.from) && isPoint(band.to)) {
			figure.band = { from: band.from, to: band.to };
		}
		if (typeof raw.scale === "number" && raw.scale > 0) figure.scale = raw.scale;
		if (isPoint(raw.offset)) figure.offset = raw.offset;
		for (const field of Object.keys(raw)) {
			if (!(field in figure)) problems.push(`« ${key}.${field} » a été ignoré.`);
		}
		figures[key] = figure;
	}
	return { figures, problems };
}
