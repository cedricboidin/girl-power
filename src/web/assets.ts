// Fonts and images in the browser, ready to be drawn (see core/drawing.ts)
import opentype from "opentype.js";
import { DeckConfig, type DeckSettings } from "../core/config.js";
import type { Fonts, ImageAsset } from "../core/drawing.js";
import { imageDimensions } from "../core/fileMetadata.js";

// URL of a file of public/ (fonts, default deck), wherever the site is served
export function publicUrl(path: string): string {
	const encoded = path.split("/").map(encodeURIComponent).join("/");
	return new URL(encoded, new URL(import.meta.env.BASE_URL, location.href)).href;
}

// Only the fonts shipped with the site can be used
const KNOWN_FONTS = new Set(Object.values(DeckConfig.fonts));

const fonts = new Map<string, Promise<opentype.Font>>();
function loadFont(path: string): Promise<opentype.Font> {
	const known = KNOWN_FONTS.has(path) ? path : DeckConfig.fonts.rank;
	let font = fonts.get(known);
	if (!font) {
		font = fetch(publicUrl(known))
			.then((response) => {
				if (!response.ok) throw new Error(`Police introuvable : ${known}`);
				return response.arrayBuffer();
			})
			.then((buffer) => opentype.parse(buffer));
		fonts.set(known, font);
	}
	return font;
}

export async function loadFonts(settings: DeckSettings): Promise<Fonts> {
	const [rank, suit, name] = await Promise.all([
		loadFont(settings.fonts.rank),
		loadFont(settings.fonts.suit),
		loadFont(settings.fonts.name),
	]);
	return { rank, suit, name };
}

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

function readAsDataUrl(blob: Blob): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as string);
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(blob);
	});
}

// The header of the file is enough; decoding the whole image is the last resort
async function imageSize(blob: Blob): Promise<{ width: number; height: number }> {
	const header = new Uint8Array(await blob.slice(0, 256 * 1024).arrayBuffer());
	const fromHeader = imageDimensions(header);
	if (fromHeader) return fromHeader;
	const bitmap = await createImageBitmap(blob);
	const size = { width: bitmap.width, height: bitmap.height };
	bitmap.close();
	return size;
}

// Largest side of the images used on screen: enough for a card shown big, and
// much faster to redraw while a setting moves than the full image
const PREVIEW_SIZE = 1000;

async function previewDataUrl(blob: Blob, size: { width: number; height: number }): Promise<string> {
	const ratio = PREVIEW_SIZE / Math.max(size.width, size.height);
	if (ratio >= 1) return readAsDataUrl(blob);
	const width = Math.round(size.width * ratio);
	const height = Math.round(size.height * ratio);
	const bitmap = await createImageBitmap(blob, { resizeWidth: width, resizeHeight: height, resizeQuality: "high" });
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
	bitmap.close();
	const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
	return png ? readAsDataUrl(png) : readAsDataUrl(blob);
}

export type ImageQuality = "preview" | "full";

// Each image is converted once, then shared by all the drawings. Its size stays
// the size of the original, so that positions in the image (the band of the
// figures) do not depend on the quality.
const assets = { preview: new WeakMap<Blob, Promise<ImageAsset>>(), full: new WeakMap<Blob, Promise<ImageAsset>>() };
export function imageAsset(blob: Blob, quality: ImageQuality = "preview"): Promise<ImageAsset> {
	let asset = assets[quality].get(blob);
	if (!asset) {
		asset = imageSize(blob).then(async (size) => ({
			href: quality === "full" ? await readAsDataUrl(blob) : await previewDataUrl(blob, size),
			...size,
		}));
		assets[quality].set(blob, asset);
	}
	return asset;
}
