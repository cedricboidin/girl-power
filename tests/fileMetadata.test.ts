import assert from "node:assert/strict";
import { describe, it } from "node:test";
import sharp from "sharp";
import { jpegWithDpi, pngDpi, pngWithMetadata } from "../src/core/fileMetadata.js";

const image = () => sharp({ create: { width: 20, height: 10, channels: 3, background: "#c00" } });

describe("file metadata", () => {
	it("marks a PNG as sRGB at the given resolution, still readable", async () => {
		const png = new Uint8Array(await image().png().toBuffer());
		const marked = pngWithMetadata(png, 600);
		assert.equal(pngDpi(marked), 600);
		const text = Buffer.from(marked).toString("latin1");
		assert.equal(text.split("sRGB").length - 1, 1);
		const metadata = await sharp(Buffer.from(marked)).metadata();
		assert.deepEqual([metadata.width, metadata.height, metadata.density], [20, 10, 600]);
		const { data } = await sharp(Buffer.from(marked)).raw().toBuffer({ resolveWithObject: true });
		assert.deepEqual([...data.subarray(0, 3)], [204, 0, 0]);
	});
	it("replaces a resolution already written", async () => {
		const png = new Uint8Array(await image().withMetadata({ density: 72 }).png().toBuffer());
		assert.equal(pngDpi(pngWithMetadata(png, 300)), 300);
	});
	it("writes the resolution of a JPEG, with or without JFIF header", async () => {
		const jfif = new Uint8Array(await image().jpeg().toBuffer());
		assert.equal((await sharp(Buffer.from(jpegWithDpi(jfif, 600))).metadata()).density, 600);
		// Without APP0: the header is added
		const bare = new Uint8Array([...jfif.subarray(0, 2), ...jfif.subarray(2 + 2 + ((jfif[4] << 8) | jfif[5]))]);
		const fixed = jpegWithDpi(bare, 300);
		const metadata = await sharp(Buffer.from(fixed)).metadata();
		assert.deepEqual([metadata.width, metadata.density], [20, 300]);
	});
	it("refuses other files", () => {
		assert.throws(() => pngWithMetadata(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), 600));
		assert.throws(() => jpegWithDpi(new Uint8Array([1, 2]), 600));
	});
});
