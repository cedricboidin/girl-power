// Rendering compared with reference images (tests/references): run with
// UPDATE_REFERENCES=1 to write them again after a deliberate change of the look.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { describe, it } from "node:test";
import sharp from "sharp";
import { Cards, cardId } from "../src/core/card.js";
import { backDrawing, faceDrawing } from "../src/core/cards.js";
import { PRINT_LAYOUT } from "../src/core/meinspiel.js";
import { boxDrawing } from "../src/core/box.js";
import type { Drawing } from "../src/core/drawing.js";
import { renderPng } from "../src/node/render.js";
import { girlPower, meanDifference } from "./helpers.js";

const WIDTH = 400;
const SAMPLES = ["Ace_of_Heart", "Ten_of_Club", "Queen_of_Heart", "Jack_of_Club", "Joker_of_Heart"];

describe("rendering", async () => {
	const context = await girlPower();
	const drawings: [string, Drawing][] = [
		...SAMPLES.map((id): [string, Drawing] => {
			const card = Cards.find((card) => cardId(card) === id);
			assert.ok(card);
			return [id, faceDrawing(context, card, { layout: PRINT_LAYOUT })];
		}),
		["back", backDrawing(context, { layout: PRINT_LAYOUT })],
		["box", boxDrawing(context)],
	];
	for (const [name, drawing] of drawings) {
		it(`draws ${name} as before`, async () => {
			const height = Math.round((WIDTH * drawing.height) / drawing.width);
			const png = await renderPng(drawing, { width: WIDTH, height });
			const path = new URL(`references/${name}.png`, import.meta.url);
			if (process.env.UPDATE_REFERENCES || !existsSync(path)) {
				await writeFile(path, await sharp(png).png({ compressionLevel: 9 }).toBuffer());
				return;
			}
			const difference = await meanDifference(await readFile(path), png);
			assert.ok(difference < 1.5, `${name} differs from its reference: ${difference.toFixed(2)}`);
		});
	}
});
