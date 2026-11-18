import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fitPattern, patternMargins } from "../src/core/backFit.js";

// The back of Girl Power: a red pattern of 710×1191 px in an image of 1024×1536
const image = { width: 1024, height: 1536 };
const pattern = { left: 157, top: 149, width: 710, height: 1191 };

describe("back pattern placement", () => {
	it("leaves the margin on the limiting sides, centered", () => {
		const placement = fitPattern(image, pattern, 3);
		const margins = patternMargins(image, pattern, placement);
		assert.ok(Math.abs(margins.top - 3) < 0.05, `top ${margins.top}`);
		assert.ok(Math.abs(margins.bottom - 3) < 0.05, `bottom ${margins.bottom}`);
		assert.ok(Math.abs(margins.left - margins.right) < 0.05);
		assert.ok(margins.left > 3);
	});
	it("finds the settings chosen by hand for the deck", () => {
		const { scale, offset } = fitPattern(image, pattern, 3);
		assert.ok(Math.abs(scale - 1.124) < 0.003, `scale ${scale}`);
		assert.ok(Math.abs(offset[1] - 47) <= 2, `offset ${offset}`);
	});
});
