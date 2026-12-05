// Drawing of the cards under Node: fonts and images read from public/, SVG
// rendered with sharp
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import opentype from "opentype.js";
import sharp from "sharp";
import type { CardDefinition } from "../core/card.js";
import {
	backDrawing,
	faceDrawing,
	type BackSettings,
	type PrintLayout,
} from "../core/cards.js";
import type { DeckSettings } from "../core/config.js";
import { toSvg, type DeckContext, type Drawing, type Fonts, type ImageAsset } from "../core/drawing.js";
import type { FigureConfig } from "../core/figures.js";
import type { PrintFile } from "../core/printFiles.js";
import { usedImages } from "../core/settings.js";
import type { Deck } from "./deck.js";

export const PUBLIC_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../public");

const fontCache = new Map<string, opentype.Font>();
function loadFont(path: string): opentype.Font {
	let font = fontCache.get(path);
	if (!font) {
		font = opentype.loadSync(resolve(PUBLIC_DIR, path));
		fontCache.set(path, font);
	}
	return font;
}

export function loadFonts(settings: DeckSettings): Fonts {
	return {
		rank: loadFont(settings.fonts.rank),
		suit: loadFont(settings.fonts.suit),
		name: loadFont(settings.fonts.name),
	};
}

// Image file as embedded in an SVG: PNG and JPEG as they are, other formats as PNG
export async function imageAsset(file: Buffer): Promise<ImageAsset> {
	const { width, height, format } = await sharp(file).metadata();
	if (!width || !height) throw new Error("Image without dimensions");
	if (format === "png" || format === "jpeg") {
		return { href: `data:image/${format};base64,${file.toString("base64")}`, width, height };
	}
	const png = await sharp(file).png().toBuffer();
	return { href: `data:image/png;base64,${png.toString("base64")}`, width, height };
}

// Everything needed to draw the cards of a deck, with `extraImages` (names in the
// images folder) loaded too, for settings that are previewed before being saved
export async function deckContext(deck: Deck, extraImages: string[] = []): Promise<DeckContext> {
	const names = new Set([...usedImages(deck.config, deck.figures), ...extraImages]);
	const images = new Map<string, ImageAsset>();
	await Promise.all(
		[...names].map(async (name) => {
			images.set(name, await imageAsset(await readFile(resolve(deck.imagesDir, name))));
		}),
	);
	return {
		title: deck.title,
		settings: deck.config,
		figures: deck.figures,
		fonts: loadFonts(deck.config),
		images,
	};
}

// Our SVGs embed the images as data URIs: a large image (a box lid in high
// definition) exceeds the size librsvg accepts by default
const SVG_INPUT = { limitInputPixels: false, unlimited: true } as const;

// PNG of a drawing, at its own size or at `size`
export function renderPng(drawing: Drawing, size?: { width: number; height: number }): Promise<Buffer> {
	return sharp(Buffer.from(toSvg(drawing, size)), SVG_INPUT).png().toBuffer();
}

// Same API as before the drawings were SVG: PNG of a face or of the back
export class CardGenerator {
	constructor(
		private readonly deck: Deck,
		private readonly layout?: PrintLayout,
	) {}

	async generateCard(card: CardDefinition, figure?: FigureConfig): Promise<Buffer> {
		const context = await deckContext(this.deck, figure?.image ? [figure.image] : []);
		return renderPng(faceDrawing(context, card, { layout: this.layout, figure }));
	}

	async generateBack(back?: Partial<BackSettings>): Promise<Buffer> {
		const context = await deckContext(this.deck, back?.image ? [back.image] : []);
		return renderPng(backDrawing(context, { layout: this.layout, back }));
	}
}

// Final file: drawn at its printing size, opaque, sRGB, with its resolution
export function renderPrintFile(file: PrintFile): Promise<Buffer> {
	const image = sharp(Buffer.from(toSvg(file.drawing(), file)), SVG_INPUT)
		.flatten({ background: file.background })
		.withIccProfile("srgb")
		.withMetadata({ density: file.dpi });
	return (
		file.format === "jpeg"
			? image.jpeg({ quality: 100, chromaSubsampling: "4:4:4" })
			: image.png()
	).toBuffer();
}
