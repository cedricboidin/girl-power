// A deck lives in its own folder: decks/<name>/
//   deck.json     look of the deck: only the values that differ from the defaults
//                 of config.ts (same structure), plus an optional "title"
//   figures.json  name, image and placement of each figure (see figures.ts)
//   images/       images of the figures, referenced from figures.json
// Files are read on every call so that changes are picked up without restarting.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DeckConfig, type DeckSettings } from "./config.js";
import type { FigureConfig, FigureKey, Figures } from "./figures.js";

export const DECKS_DIR = resolve(
	dirname(fileURLToPath(import.meta.url)),
	"../decks",
);

export type Deck = {
	name: string;
	title: string;
	dir: string;
	imagesDir: string;
	config: DeckSettings;
	figures: Figures;
};

type DeepPartial<T> = { [K in keyof T]?: DeepPartial<T[K]> };

// Objects are merged key by key, any other value (including arrays) replaces the default
function merge<T>(defaults: T, overrides: DeepPartial<T> | undefined): T {
	if (overrides === undefined) return defaults;
	if (
		typeof defaults !== "object" ||
		defaults === null ||
		Array.isArray(defaults)
	) {
		return overrides as T;
	}
	const base = defaults as Record<string, unknown>;
	const result: Record<string, unknown> = { ...base };
	for (const [key, value] of Object.entries(overrides)) {
		result[key] = merge(base[key], value as DeepPartial<unknown>);
	}
	return result as T;
}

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
	const { title, ...overrides } = readJson<
		DeepPartial<DeckSettings> & { title?: string }
	>(resolve(dir, "deck.json"), {});
	return {
		name,
		title: title ?? name,
		dir,
		imagesDir: resolve(dir, "images"),
		config: merge(DeckConfig, overrides),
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
