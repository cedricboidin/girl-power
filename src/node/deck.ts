// A deck lives in its own folder: public/decks/<name>/
//   deck.json     look of the deck: only the values that differ from the defaults
//                 of config.ts (same structure), plus an optional "title"
//   figures.json  name, image and placement of each figure (see figures.ts)
//   images/       images of the figures, referenced from figures.json
// Files are read on every call so that changes are picked up without restarting.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { DeckSettings } from "../core/config.js";
import type { FigureConfig, FigureKey, Figures } from "../core/figures.js";
import { resolveSettings, type DeckFile } from "../core/settings.js";
import { validateDeckFile } from "../core/theme.js";

export const DECKS_DIR = resolve(
	dirname(fileURLToPath(import.meta.url)),
	"../../public/decks",
);

export type Deck = {
	name: string;
	title: string;
	dir: string;
	imagesDir: string;
	config: DeckSettings;
	figures: Figures;
};

function readJson<T>(path: string, fallback: T): T {
	return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : fallback;
}

export function listDecks(): string[] {
	if (!existsSync(DECKS_DIR)) return [];
	return readdirSync(DECKS_DIR, { withFileTypes: true })
		.filter(
			(entry) =>
				entry.isDirectory() &&
				existsSync(resolve(DECKS_DIR, entry.name, "deck.json")),
		)
		.map((entry) => entry.name)
		.sort();
}

export function loadDeck(name: string): Deck {
	if (!/^[\w-]+$/.test(name) || !listDecks().includes(name)) {
		throw new Error(`Unknown deck "${name}"`);
	}
	const dir = resolve(DECKS_DIR, name);
	const { file, problems } = validateDeckFile(readJson<unknown>(resolve(dir, "deck.json"), {}));
	for (const problem of problems) console.warn(`${name}/deck.json : ${problem}`);
	return {
		name,
		title: file.title ?? name,
		dir,
		imagesDir: resolve(dir, "images"),
		config: resolveSettings(file),
		figures: readJson<Figures>(resolve(dir, "figures.json"), {}),
	};
}

// Saves the back settings in deck.json, keeping the rest of the file
export function saveBack(deck: Deck, back: Partial<DeckSettings["back"]>) {
	const path = resolve(deck.dir, "deck.json");
	const settings = readJson<Record<string, unknown>>(path, {});
	settings.back = back;
	writeFileSync(path, `${JSON.stringify(settings, null, "\t")}\n`);
}

export function saveFigure(deck: Deck, key: FigureKey, settings: FigureConfig) {
	const figures = readJson<Figures>(resolve(deck.dir, "figures.json"), {});
	figures[key] = settings;
	const json = JSON.stringify(figures, null, "\t")
		// keep points on one line: [745, 400]
		.replace(/\[\s*(-?[\d.]+),\s*(-?[\d.]+)\s*\]/g, "[$1, $2]");
	writeFileSync(resolve(deck.dir, "figures.json"), `${json}\n`);
}
