// Box of the pattern of an image drawn on a plain background (the color of its
// corners), in pixels of the image, or undefined when nothing stands out
import type { Box } from "../core/glyph.js";

// Large enough to measure margins to a tenth of a millimetre
const SAMPLE = 2400;

export async function patternBounds(blob: Blob): Promise<Box | undefined> {
	const bitmap = await createImageBitmap(blob);
	const ratio = Math.min(1, SAMPLE / Math.max(bitmap.width, bitmap.height));
	const width = Math.max(1, Math.round(bitmap.width * ratio));
	const height = Math.max(1, Math.round(bitmap.height * ratio));
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d", { willReadFrequently: true });
	if (!context) return undefined;
	context.drawImage(bitmap, 0, 0, width, height);
	const original = { width: bitmap.width, height: bitmap.height };
	bitmap.close();
	const { data } = context.getImageData(0, 0, width, height);
	const at = (x: number, y: number) => data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4);
	const corners = [at(1, 1), at(width - 2, 1), at(1, height - 2), at(width - 2, height - 2)];
	const background = [0, 1, 2].map((channel) => {
		const values = corners.map((corner) => corner[channel]).sort((a, b) => a - b);
		return (values[1] + values[2]) / 2;
	});
	let left = width;
	let right = -1;
	let top = height;
	let bottom = -1;
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const pixel = at(x, y);
			const transparent = pixel[3] < 32;
			const distance =
				Math.abs(pixel[0] - background[0]) + Math.abs(pixel[1] - background[1]) + Math.abs(pixel[2] - background[2]);
			if (!transparent && distance > 60) {
				if (x < left) left = x;
				if (x > right) right = x;
				if (y < top) top = y;
				if (y > bottom) bottom = y;
			}
		}
	}
	if (right < 0) return undefined;
	const scale = original.width / width;
	return {
		left: Math.round(left * scale),
		top: Math.round(top * scale),
		width: Math.round((right - left + 1) * scale),
		height: Math.round((bottom - top + 1) * scale),
	};
}
