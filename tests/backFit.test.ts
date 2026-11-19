import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fitPattern, patternMargins } from "../src/core/backFit.js";

// The back of Girl Power: a purple pattern of 713×1193 px in an image of 1024×1535
const image = { width: 1024, height: 1535 };
const pattern = { left: 156, top: 148, width: 713, height: 1193 };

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
		assert.ok(Math.abs(scale - 1.122) < 0.003, `scale ${scale}`);
		assert.ok(Math.abs(offset[1] - 46) <= 2, `offset ${offset}`);
	});
});
