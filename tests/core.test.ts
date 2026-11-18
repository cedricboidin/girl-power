import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Cards, cardId } from "../src/core/card.js";
import { backDrawing, blend, faceDrawing } from "../src/core/cards.js";
import { DeckConfig } from "../src/core/config.js";
import { toSvg } from "../src/core/drawing.js";
import { CUT_SIZE, PRINT_LAYOUT, PRINT_SIZE, cutDrawing } from "../src/core/meinspiel.js";
import { printFiles } from "../src/core/printFiles.js";
import { merge, resolveSettings, usedImages } from "../src/core/settings.js";
import { girlPower } from "./helpers.js";

describe("cards", () => {
	it("has 52 cards and 2 jokers, all different", () => {
		assert.equal(Cards.length, 54);
		assert.equal(new Set(Cards.map(cardId)).size, 54);
		assert.equal(Cards.filter((card) => card.rank.isJoker).length, 2);
	});
});

describe("settings", () => {
	it("merges objects key by key and replaces other values", () => {
		const merged = merge({ a: { b: 1, c: 2 }, d: [1, 2] }, { a: { b: 3 }, d: [4] });
		assert.deepEqual(merged, { a: { b: 3, c: 2 }, d: [4] });
	});
	it("keeps the defaults for what a deck does not set", () => {
		const settings = resolveSettings({ title: "Test", background: "#000000" });
		assert.equal(settings.background, "#000000");
		assert.equal(settings.colors.red, DeckConfig.colors.red);
		assert.equal("title" in settings, false);
	});
	it("lists the images a deck uses", () => {
		const settings = resolveSettings({ back: { image: "back.png" } });
		assert.deepEqual(usedImages(settings, { King_of_Heart: { image: "king.png" } }).sort(), [
			"back.png",
			"king.png",
		]);
	});
	it("blends a color over a background", () => {
		assert.equal(blend("#000000", "#ffffff", 0.75), "#404040");
	});
});

describe("meinspiel format", () => {
	it("prints 65×97 mm at 600 dpi", () => {
		assert.deepEqual(PRINT_SIZE, { width: 1535, height: 2291 });
	});
	it("has the proportions of the printed file and of the cut card", () => {
		assert.ok(Math.abs(PRINT_LAYOUT.width / PRINT_LAYOUT.height - 65 / 97) < 0.001);
		assert.ok(Math.abs(CUT_SIZE.width / CUT_SIZE.height - 59 / 91) < 0.001);
	});
});

describe("drawings", async () => {
	const context = await girlPower();
	it("draws every face and the back as SVG", () => {
		for (const card of Cards) {
			const face = faceDrawing(context, card, { layout: PRINT_LAYOUT });
			assert.equal(face.width, PRINT_LAYOUT.width);
			assert.match(toSvg(face), /^<svg [^>]*>.*<\/svg>$/s);
		}
		assert.equal(backDrawing(context).width, 1670);
	});
	it("prefixes the ids of each drawing", () => {
		const queen = Cards.find((card) => cardId(card) === "Queen_of_Heart");
		assert.ok(queen);
		const content = faceDrawing(context, queen, { id: "abc" }).content;
		const ids = [...content.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
		assert.ok(ids.length > 0);
		assert.ok(ids.every((id) => id.startsWith("abc-")));
	});
	it("shows the cut card at the size of the cut", () => {
		const cut = cutDrawing(backDrawing(context, { layout: PRINT_LAYOUT }), { id: "x" });
		assert.deepEqual({ width: cut.width, height: cut.height }, CUT_SIZE);
	});
	it("lists the files to upload", () => {
		const files = printFiles(context);
		assert.equal(files.length, 54 + 3);
		assert.equal(files[0].name, "01_Ace_of_Heart.png");
		assert.equal(files[53].name, "54_Joker_of_Club.png");
		assert.deepEqual(
			files.slice(54).map((file) => file.name),
			["back.png", "box.jpg", "box_guides.png"],
		);
		const box = files.find((file) => file.name === "box.jpg");
		assert.deepEqual([box?.width, box?.height], [4134, 4890]);
	});
});
