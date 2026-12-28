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

// Width and height of a PNG, JPEG or WebP image read from its header, without
// decoding its pixels (a 25-megapixel image weighs about 100 MB decoded). The
// size is the one shown: a JPEG turned a quarter by its Exif orientation has its
// sides swapped, as browsers draw it. Undefined when the header is not found in
// the bytes given (then decode the image).
export function imageDimensions(bytes: Uint8Array): { width: number; height: number } | undefined {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
	const size = (width: number, height: number) => (width > 0 && height > 0 ? { width, height } : undefined);
	try {
		if (PNG_SIGNATURE.every((byte, i) => bytes[i] === byte)) {
			return ascii(12, 16) === "IHDR" ? size(view.getUint32(16), view.getUint32(20)) : undefined;
		}
		if (bytes[0] === 0xff && bytes[1] === 0xd8) return jpegDimensions(bytes, view, ascii);
		if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") {
			const kind = ascii(12, 16);
			// Extended WebP: its Exif orientation is not read
			if (kind === "VP8X" && !(bytes[20] & 0x08)) {
				const side = (at: number) => 1 + (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16));
				return size(side(24), side(27));
			}
			if (kind === "VP8L" && bytes[20] === 0x2f) {
				const bits = view.getUint32(21, true);
				return size((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
			}
			if (kind === "VP8 " && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
				return size(view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff);
			}
		}
	} catch {
		// Header cut short: read past the bytes given
	}
	return undefined;
}

function jpegDimensions(
	bytes: Uint8Array,
	view: DataView,
	ascii: (start: number, end: number) => string,
): { width: number; height: number } | undefined {
	let orientation = 1;
	let offset = 2;
	while (offset + 4 <= bytes.length) {
		if (bytes[offset] !== 0xff) return undefined;
		const marker = bytes[offset + 1];
		if (marker === 0xff) {
			offset++; // fill byte
			continue;
		}
		if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
			offset += 2; // markers without length
			continue;
		}
		if (marker === 0xd9 || marker === 0xda) return undefined; // end of image, start of scan
		const start = offset + 4;
		if (marker === 0xe1 && ascii(start, start + 6) === "Exif\0\0") {
			orientation = exifOrientation(bytes, view, ascii, start + 6) ?? orientation;
		}
		// Start of frame (C4, C8 and CC are other tables)
		if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
			const height = view.getUint16(start + 1);
			const width = view.getUint16(start + 3);
			if (width === 0 || height === 0) return undefined;
			return orientation >= 5 && orientation <= 8 ? { width: height, height: width } : { width, height };
		}
		offset += 2 + view.getUint16(offset + 2);
	}
	return undefined;
}

function exifOrientation(
	bytes: Uint8Array,
	view: DataView,
	ascii: (start: number, end: number) => string,
	tiff: number,
): number | undefined {
	const little = ascii(tiff, tiff + 2) === "II";
	const ifd = tiff + view.getUint32(tiff + 4, little);
	const count = view.getUint16(ifd, little);
	for (let i = 0; i < count; i++) {
		const entry = ifd + 2 + i * 12;
		if (entry + 12 > bytes.length) break;
		if (view.getUint16(entry, little) === 0x0112) return view.getUint16(entry + 8, little);
	}
	return undefined;
}
