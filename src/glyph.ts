import opentype from "opentype.js";
import { Asset } from "./asset.js";

export type Box = { left: number; top: number; width: number; height: number };

const fonts = new Map<string, opentype.Font>();

export function loadFont(assetName: string): opentype.Font {
	let font = fonts.get(assetName);
	if (!font) {
		font = opentype.loadSync(Asset.getAssetPath(assetName));
		fonts.set(assetName, font);
	}
	return font;
}

function checkGlyphs(font: opentype.Font, text: string) {
	for (const char of text) {
		if (font.charToGlyphIndex(char) === 0) {
			throw new Error(
				`Font "${font.names.fullName?.en}" has no glyph for "${char}"`,
			);
		}
	}
}

// Returns an SVG <path> drawing `text` scaled so that its ink fits `box`,
// centered horizontally and vertically.
// With `minCondense` < 1, text too wide for the box is squeezed horizontally
// (down to that ratio) rather than shrunk, so it keeps the box height.
export function fitTextPath(
	font: opentype.Font,
	text: string,
	box: Box,
	color: string,
	{ minCondense = 1, rotate180 = false } = {},
): string {
	checkGlyphs(font, text);
	const path = font.getPath(text, 0, 0, 1000);
	const ink = path.getBoundingBox();
	const inkWidth = ink.x2 - ink.x1;
	const inkHeight = ink.y2 - ink.y1;

	let scaleY = box.height / inkHeight;
	let scaleX = Math.min(scaleY, box.width / inkWidth);
	if (scaleX < scaleY * minCondense) {
		scaleY = scaleX / minCondense;
	}
	scaleX = Math.min(scaleX, scaleY);

	const left = box.left + (box.width - inkWidth * scaleX) / 2;
	const top = box.top + (box.height - inkHeight * scaleY) / 2;
	const rotation = rotate180
		? `rotate(180 ${box.left + box.width / 2} ${box.top + box.height / 2}) `
		: "";
	return `<path d="${path.toPathData(2)}" fill="${color}" transform="${rotation}translate(${left.toFixed(2)} ${top.toFixed(2)}) scale(${scaleX.toFixed(5)} ${scaleY.toFixed(5)}) translate(${-ink.x1} ${-ink.y1})"/>`;
}

// Returns an SVG <g> drawing `text` vertically (reading bottom to top),
// with the end of the text at `top` and the column centered on `centerX`.
export function verticalTextPath(
	font: opentype.Font,
	text: string,
	fontSize: number,
	centerX: number,
	top: number,
	{ color, opacity = 1 }: { color: string; opacity?: number },
): string {
	checkGlyphs(font, text);
	const capHeight =
		((font.tables.os2?.sCapHeight as number | undefined) ??
			font.ascender * 0.7) *
		(fontSize / font.unitsPerEm);
	const width = font.getAdvanceWidth(text, fontSize);
	// Drawn horizontally ending at the origin, then rotated so the glyph tops face left
	const path = font.getPath(text, -width, 0, fontSize);
	return `<g transform="translate(${centerX + capHeight / 2}, ${top}) rotate(-90)"><path d="${path.toPathData(2)}" fill="${color}" fill-opacity="${opacity}"/></g>`;
}

// Returns an SVG <g> drawing the letters of `text` upright, one under the other,
// each centered on `centerX`, the top of the first capital at `top`.
export function stackedTextPath(
	font: opentype.Font,
	text: string,
	fontSize: number,
	lineHeight: number,
	centerX: number,
	top: number,
	color: string,
): string {
	checkGlyphs(font, text);
	const capHeight =
		((font.tables.os2?.sCapHeight as number | undefined) ??
			font.ascender * 0.7) *
		(fontSize / font.unitsPerEm);
	const letters = [...text].map((letter, i) => {
		const width = font.getAdvanceWidth(letter, fontSize);
		const path = font.getPath(
			letter,
			centerX - width / 2,
			top + capHeight + i * lineHeight,
			fontSize,
		);
		return `<path d="${path.toPathData(2)}" fill="${color}"/>`;
	});
	return `<g>${letters.join("")}</g>`;
}
