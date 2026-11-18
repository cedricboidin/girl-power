import sharp from "sharp";
import { assert } from "ts-essentials";
import type { DeckSettings } from "./config.js";
import type { FigureConfig } from "./figures.js";

type Vector = { x: number; y: number };

const add = (a: Vector, b: Vector, factor = 1): Vector => ({
	x: a.x + b.x * factor,
	y: a.y + b.y * factor,
});
const dot = (a: Vector, b: Vector) => a.x * b.x + a.y * b.y;
const points = (vectors: Vector[]) =>
	vectors.map((v) => `${v.x.toFixed(2)},${v.y.toFixed(2)}`).join(" ");

// Returns an SVG drawing the figure on the card (card coordinates).
// Without band the image is drawn as is, centered on the card.
// With a band, the half containing the head (the half on the top-center side of the band)
// is drawn, then again rotated by 180° around the band middle, and the band is drawn
// over the seam. The band middle lands at the center of the card.
export async function figureSvg(
	figure: Buffer,
	settings: FigureConfig,
	card: { width: number; height: number },
	config: DeckSettings,
): Promise<string> {
	const { width, height } = await sharp(figure).metadata();
	assert(width && height, "Figure must have valid dimensions");
	const png = await sharp(figure).png().toBuffer();
	const href = `data:image/png;base64,${png.toString("base64")}`;
	const image = `<image width="${width}" height="${height}" xlink:href="${href}"/>`;

	const { frame } = config.border;
	const scale =
		Math.min(
			(frame.right - frame.left) / width,
			(frame.bottom - frame.top) / height,
		) * (settings.scale ?? 1);
	const [offsetX, offsetY] = settings.offset ?? [0, 0];
	const target = { x: card.width / 2 + offsetX, y: card.height / 2 + offsetY };

	if (!settings.band) {
		return svg(
			card,
			`<g transform="${placement(target, scale, { x: width / 2, y: height / 2 })}">${image}</g>`,
		);
	}

	const from = { x: settings.band.from[0], y: settings.band.from[1] };
	const to = { x: settings.band.to[0], y: settings.band.to[1] };
	const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
	const length = Math.hypot(to.x - from.x, to.y - from.y);
	assert(length > 0, "The two ends of the band must be different");
	const direction = { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
	let normal = { x: -direction.y, y: direction.x };
	const head = { x: width / 2, y: 0 };
	if (dot(add(head, middle, -1), normal) < 0) {
		normal = { x: -normal.x, y: -normal.y };
	}

	// Half-plane on the head side, overlapping the band line by a few pixels
	// so that no gap shows between the two halves
	const far = 4 * (width + height);
	const start = add(add(middle, direction, -far), normal, -2);
	const end = add(add(middle, direction, far), normal, -2);
	const half = [start, end, add(end, normal, far), add(start, normal, far)];

	const content = `
		<defs><clipPath id="head-side"><polygon points="${points(half)}"/></clipPath></defs>
		<g clip-path="url(#head-side)">${image}</g>
		<g transform="rotate(180 ${middle.x} ${middle.y})"><g clip-path="url(#head-side)">${image}</g></g>`;

	const angle = (Math.atan2(direction.y, direction.x) * 180) / Math.PI;
	return svg(
		card,
		`<g transform="${placement(target, scale, middle)}">${content}</g>
		<g transform="translate(${target.x} ${target.y}) rotate(${angle})">${band(length * scale, config.band)}</g>`,
	);
}

// Transform drawing the `anchor` point of the image at `target`, scaled by `scale`
function placement(target: Vector, scale: number, anchor: Vector) {
	return `translate(${target.x} ${target.y}) scale(${scale}) translate(${-anchor.x} ${-anchor.y})`;
}

// Horizontal band of the given length, centered on the origin
function band(length: number, style: DeckSettings["band"]) {
	const count = Math.max(1, Math.floor(length / style.beadSpacing));
	const first = -((count - 1) * style.beadSpacing) / 2;
	const beads = Array.from({ length: count }, (_, i) => {
		const x = first + i * style.beadSpacing;
		const hole =
			style.beadHoleRadius > 0
				? `<circle cx="${x}" cy="0" r="${style.beadHoleRadius}" fill="${style.color}"/>`
				: "";
		return `<circle cx="${x}" cy="0" r="${style.beadRadius}" fill="${style.beadColor}"/>${hole}`;
	}).join("");
	return `<rect x="${-length / 2}" y="${-style.width / 2}" width="${length}" height="${style.width}" fill="${style.color}"/>${beads}`;
}

function svg(card: { width: number; height: number }, content: string) {
	return `<svg width="${card.width}" height="${card.height}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${content}</svg>`;
}
