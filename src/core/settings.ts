// Settings of a deck as stored in deck.json: only the values that differ from the
// defaults (config.ts), with the same structure, plus an optional title.
import { DeckConfig, type DeckSettings } from "./config.js";

export type DeepPartial<T> = T extends readonly unknown[]
	? T
	: T extends object
		? { [K in keyof T]?: DeepPartial<T[K]> }
		: T;

export type DeckFile = DeepPartial<DeckSettings> & { title?: string };

// Objects are merged key by key, any other value (including arrays) replaces the default
export function merge<T>(defaults: T, overrides: DeepPartial<T> | undefined): T {
	if (overrides === undefined) return defaults;
	if (typeof defaults !== "object" || defaults === null || Array.isArray(defaults)) {
		return overrides as T;
	}
	const base = defaults as Record<string, unknown>;
	const result: Record<string, unknown> = { ...base };
	for (const [key, value] of Object.entries(overrides as object)) {
		result[key] = merge(base[key], value as DeepPartial<unknown>);
	}
	return result as T;
}

export function resolveSettings(file: DeckFile): DeckSettings {
	const { title: _, ...overrides } = file;
	return merge<DeckSettings>(DeckConfig, overrides as DeepPartial<DeckSettings>);
}

// Names of the images a deck uses (figures, back, box)
export function usedImages(
	settings: DeckSettings,
	figures: Record<string, { image?: string } | undefined>,
): string[] {
	const names = new Set<string>();
	for (const figure of Object.values(figures)) {
		if (figure?.image) names.add(figure.image);
	}
	if (settings.back.image) names.add(settings.back.image);
	if (settings.box.image) names.add(settings.box.image);
	return [...names];
}
