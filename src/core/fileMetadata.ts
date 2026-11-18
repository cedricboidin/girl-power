// Resolution and color space written in image files. Browsers write neither in
// the PNG and JPEG files of a canvas, and meinspiel expects sRGB and the
// resolution of the print.

const CRC_TABLE = (() => {
	const table = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		table[n] = c >>> 0;
	}
	return table;
})();

function crc32(bytes: Uint8Array): number {
	let crc = 0xffffffff;
	for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
	return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
	const bytes = new Uint8Array(12 + data.length);
	const view = new DataView(bytes.buffer);
	view.setUint32(0, data.length);
	for (let i = 0; i < 4; i++) bytes[4 + i] = type.charCodeAt(i);
	bytes.set(data, 8);
	view.setUint32(8 + data.length, crc32(bytes.subarray(4, 8 + data.length)));
	return bytes;
}

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
// Chunks describing the color space or the resolution, replaced by ours
const REPLACED = new Set(["sRGB", "iCCP", "gAMA", "cHRM", "pHYs"]);

// The PNG marked as sRGB, with its resolution in dots per inch
export function pngWithMetadata(png: Uint8Array, dpi: number): Uint8Array {
	if (!PNG_SIGNATURE.every((byte, i) => png[i] === byte)) throw new Error("Not a PNG file");
	const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
	const parts: Uint8Array[] = [png.subarray(0, 8)];
	let offset = 8;
	while (offset < png.length) {
		const length = view.getUint32(offset);
		const type = String.fromCharCode(...png.subarray(offset + 4, offset + 8));
		const end = offset + 12 + length;
		if (!REPLACED.has(type)) parts.push(png.subarray(offset, end));
		if (type === "IHDR") {
			const pixelsPerMetre = Math.round(dpi / 0.0254);
			const phys = new Uint8Array(9);
			const physView = new DataView(phys.buffer);
			physView.setUint32(0, pixelsPerMetre);
			physView.setUint32(4, pixelsPerMetre);
			phys[8] = 1; // metres
			// rendering intent 0 (perceptual)
			parts.push(chunk("sRGB", new Uint8Array([0])), chunk("pHYs", phys));
		}
		offset = end;
	}
	const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
	let position = 0;
	for (const part of parts) {
		result.set(part, position);
		position += part.length;
	}
	return result;
}

// The resolution of a PNG, in dots per inch (undefined when not written)
export function pngDpi(png: Uint8Array): number | undefined {
	const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
	let offset = 8;
	while (offset < png.length) {
		const length = view.getUint32(offset);
		const type = String.fromCharCode(...png.subarray(offset + 4, offset + 8));
		if (type === "pHYs" && png[offset + 16] === 1) {
			return Math.round(view.getUint32(offset + 8) * 0.0254);
		}
		offset += 12 + length;
	}
	return undefined;
}

// The JPEG with its resolution in dots per inch, in its JFIF header (added when
// missing). Without color profile, a JPEG is read as sRGB.
export function jpegWithDpi(jpeg: Uint8Array, dpi: number): Uint8Array {
	if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error("Not a JPEG file");
	const isJfif =
		jpeg[2] === 0xff &&
		jpeg[3] === 0xe0 &&
		String.fromCharCode(...jpeg.subarray(6, 11)) === "JFIF\0";
	if (isJfif) {
		const result = jpeg.slice();
		const view = new DataView(result.buffer);
		result[13] = 1; // dots per inch
		view.setUint16(14, dpi);
		view.setUint16(16, dpi);
		return result;
	}
	const app0 = new Uint8Array([
		0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01,
		dpi >> 8, dpi & 0xff, dpi >> 8, dpi & 0xff, 0x00, 0x00,
	]);
	const result = new Uint8Array(jpeg.length + app0.length);
	result.set(jpeg.subarray(0, 2));
	result.set(app0, 2);
	result.set(jpeg.subarray(2), 2 + app0.length);
	return result;
}
