// Everything needed to draw the cards of a deck, and the SVG drawings themselves.
// Nothing here depends on Node or on the browser: fonts and images are loaded
// beforehand by the platform (src/node, src/web), and the drawings are rendered
// to pixels there too.
import type opentype from "opentype.js";
import type { DeckSettings } from "./config.js";
import type { Figures } from "./figures.js";

export type Fonts = Record<keyof DeckSettings["fonts"], opentype.Font>;

// An image as drawn in an SVG: a data URI (an SVG rendered as an image can only
// use embedded images) and its size in pixels
export type ImageAsset = { href: string; width: number; height: number };

export type DeckContext = {
	title: string;
	settings: DeckSettings;
	figures: Figures;
	fonts: Fonts;
	// Images of the deck, by name (as referenced from the settings and figures)
	images: ReadonlyMap<string, ImageAsset>;
};

export function getImage(context: DeckContext, name: string): ImageAsset {
	const image = context.images.get(name);
	if (!image) throw new Error(`Image not found: ${name}`);
	return image;
}

// SVG elements drawn in a `width`×`height` coordinate system. Their ids (clip
// paths…) are prefixed, so that several drawings can be put in the same SVG.
export type Drawing = { width: number; height: number; content: string };

const NAMESPACES = `xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"`;

// Complete SVG document of a drawing, rendered at `width`×`height` pixels
// (its own size by default)
export function toSvg(
	drawing: Drawing,
	{ width = drawing.width, height = drawing.height }: { width?: number | string; height?: number | string } = {},
): string {
	return `<svg width="${width}" height="${height}" viewBox="0 0 ${drawing.width} ${drawing.height}" preserveAspectRatio="none" ${NAMESPACES}>${drawing.content}</svg>`;
}

// A drawing placed in another one, stretched to the given box
export function embed(
	drawing: Drawing,
	{ x, y, width, height }: { x: number; y: number; width: number; height: number },
): string {
	return `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="0 0 ${drawing.width} ${drawing.height}" preserveAspectRatio="none" overflow="hidden">${drawing.content}</svg>`;
}

// Text that can go in an SVG attribute or text node
export function escapeXml(text: string): string {
	return text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

// Ids are used in url(#…) references: keep them to safe characters
export function safeId(text: string): string {
	return text.replace(/[^\w-]/g, "_");
}
