import sharp from "sharp";
import { loadDeck } from "../src/node/deck.js";
import { deckContext } from "../src/node/render.js";

export const girlPower = () => deckContext(loadDeck("girlpower"));

// Mean difference between two images per channel (0-255), after resizing `b` to `a`
export async function meanDifference(a: Buffer, b: Buffer): Promise<number> {
	const A = await sharp(a).flatten({ background: "#fff" }).raw().toBuffer({ resolveWithObject: true });
	const B = await sharp(b)
		.flatten({ background: "#fff" })
		.resize(A.info.width, A.info.height, { fit: "fill" })
		.raw()
		.toBuffer();
	let sum = 0;
	for (let i = 0; i < A.data.length; i++) sum += Math.abs(A.data[i] - B[i]);
	return sum / A.data.length;
}
