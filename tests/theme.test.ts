import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { DeckConfig } from "../src/core/config.js";
import { resolveSettings } from "../src/core/settings.js";
import {
	FIELDS,
	GROUPS,
	THEMES,
	applyTheme,
	fieldValue,
	getAt,
	setAt,
	validateDeckFile,
} from "../src/core/theme.js";

describe("style fields", () => {
	it("describe existing settings, in known groups", () => {
		const groups = new Set<string>(GROUPS.map((group) => group.id));
		for (const field of FIELDS) {
			assert.ok(groups.has(field.group), field.path);
			const value = getAt(DeckConfig, field.path) ?? (field.fallback && getAt(DeckConfig, field.fallback));
			assert.notEqual(value, undefined, field.path);
		}
	});
	it("show the fallback of an unset color", () => {
		const diamonds = FIELDS.find((field) => field.path === "suitColors.Diamond");
		assert.ok(diamonds);
		assert.equal(fieldValue({}, diamonds), DeckConfig.colors.red);
		assert.equal(fieldValue({ colors: { red: "#ff0000" } }, diamonds), "#ff0000");
		assert.equal(fieldValue({ suitColors: { Diamond: "#00ff00" } }, diamonds), "#00ff00");
	});
	it("set and remove nested values", () => {
		const file = setAt({}, "border.color", "#123456");
		assert.deepEqual(file, { border: { color: "#123456" } });
		assert.deepEqual(setAt(file, "border.color", undefined), {});
	});
});

describe("themes", () => {
	it("are valid deck files", () => {
		for (const theme of THEMES) {
			assert.deepEqual(validateDeckFile(theme.file).problems, [], theme.id);
		}
	});
	it("replace the style and keep the images and the title", () => {
		const file = {
			title: "Mon jeu",
			background: "#000000",
			back: { image: "dos.png", scale: 1.2, color: "#111111" },
			box: { image: "boite.png", title: "Titre" },
		};
		const night = THEMES.find((theme) => theme.id === "nuit");
		const classic = THEMES.find((theme) => theme.id === "classique");
		assert.ok(night && classic);
		const result = applyTheme(file, classic);
		assert.deepEqual(result, {
			title: "Mon jeu",
			back: { image: "dos.png", scale: 1.2 },
			box: { image: "boite.png", title: "Titre" },
		});
		assert.equal(resolveSettings(applyTheme(file, night)).background, "#000000");
	});
});

describe("deck file validation", () => {
	it("accepts the Girl Power deck as it is", () => {
		const json = JSON.parse(readFileSync(new URL("../public/decks/girlpower/deck.json", import.meta.url), "utf8"));
		const { file, problems } = validateDeckFile(json);
		assert.deepEqual(problems, []);
		assert.deepEqual(file, json);
	});
	it("drops and reports what is not valid", () => {
		const { file, problems } = validateDeckFile({
			title: "T",
			background: "red",
			colors: { red: "#ff0000", pink: "#ff00ff" },
			suitColors: { Diamond: "#00ff00", Star: "#000000" },
			nameOpacity: "0.5",
			namePosition: "elsewhere",
			back: { offset: [1, "2"], scale: 1.1 },
			box: { cards: ["King_of_Heart", "Emperor_of_Heart"] },
			unknown: 1,
		});
		assert.deepEqual(file, {
			title: "T",
			colors: { red: "#ff0000" },
			suitColors: { Diamond: "#00ff00" },
			back: { scale: 1.1 },
			box: {},
		});
		assert.equal(problems.length, 8);
	});
	it("refuses what is not an object", () => {
		assert.equal(validateDeckFile([1, 2]).problems.length, 1);
	});
});
