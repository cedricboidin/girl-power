// Description of the style settings of a deck (labels in French, for the
// interface), the starting themes, and the validation of a deck.json file.
// A setting added to config.ts and described here shows in the style page.
import { Cards, cardId } from "./card.js";
import { DeckConfig } from "./config.js";
import { Ranks, type Rank } from "./rank.js";
import type { DeckFile } from "./settings.js";
import { Suits, type Suit } from "./suit.js";

export type FieldType = "color" | "number" | "text" | "choice" | "boolean";

export type Field = {
	// Path of the setting in deck.json, e.g. "border.color"
	path: string;
	label: string;
	group: string;
	type: FieldType;
	min?: number;
	max?: number;
	step?: number;
	options?: { value: string; label: string }[];
	help?: string;
	// Setting shown (and used) while this one is not set, e.g. the red of the
	// red suits for the diamonds
	fallback?: string;
};

export const GROUPS = [
	{ id: "colors", label: "Couleurs" },
	{ id: "names", label: "Coins et prénoms" },
	{ id: "figures", label: "Cadre et bandeau des figures" },
	{ id: "pips", label: "Symboles des cartes numérotées" },
	{ id: "jokers", label: "Jokers" },
	{ id: "labels", label: "Lettres des valeurs" },
	{ id: "back", label: "Verso" },
	{ id: "box", label: "Boîte" },
] as const;

const RANK_LABELS: Record<Rank, string> = {
	Ace: "As",
	Two: "Deux",
	Three: "Trois",
	Four: "Quatre",
	Five: "Cinq",
	Six: "Six",
	Seven: "Sept",
	Eight: "Huit",
	Nine: "Neuf",
	Ten: "Dix",
	Jack: "Valet",
	Queen: "Dame",
	King: "Roi",
	Joker: "Joker",
};

export const FIELDS: Field[] = [
	{ path: "background", label: "Fond des cartes", group: "colors", type: "color" },
	{ path: "colors.red", label: "Cœurs", group: "colors", type: "color" },
	{
		path: "suitColors.Diamond",
		label: "Carreaux",
		group: "colors",
		type: "color",
		fallback: "colors.red",
	},
	{
		path: "colors.black",
		label: "Piques et prénoms",
		group: "colors",
		type: "color",
	},
	{
		path: "suitColors.Club",
		label: "Trèfles",
		group: "colors",
		type: "color",
		fallback: "colors.black",
	},
	{ path: "border.color", label: "Liseré et cadre", group: "colors", type: "color" },
	{ path: "band.color", label: "Bandeau des figures", group: "colors", type: "color" },
	{ path: "band.beadColor", label: "Perles du bandeau", group: "colors", type: "color" },

	{
		path: "namePosition",
		label: "Place du prénom",
		group: "names",
		type: "choice",
		options: [
			{ value: "below", label: "Sous le symbole du coin" },
			{ value: "over", label: "Par-dessus le coin (cartes d'origine)" },
		],
	},
	{ path: "nameFontSize", label: "Taille du prénom", group: "names", type: "number", min: 50, max: 160, step: 1 },
	{
		path: "nameOpacity",
		label: "Intensité du prénom",
		group: "names",
		type: "number",
		min: 0.2,
		max: 1,
		step: 0.05,
		help: "1 : de la couleur des piques ; moins : plus clair.",
	},
	{
		path: "rankMinCondense",
		label: "Resserrement du « 10 »",
		group: "names",
		type: "number",
		min: 0.3,
		max: 1,
		step: 0.05,
		help: "Jusqu'où les valeurs à deux caractères peuvent être resserrées plutôt que réduites.",
	},

	{ path: "border.outlineWidth", label: "Épaisseur du liseré (aperçu)", group: "figures", type: "number", min: 0, max: 20, step: 1 },
	{ path: "border.frameWidth", label: "Épaisseur du cadre", group: "figures", type: "number", min: 0, max: 40, step: 1 },
	{ path: "band.width", label: "Largeur du bandeau", group: "figures", type: "number", min: 20, max: 140, step: 1 },
	{ path: "band.beadRadius", label: "Taille des perles", group: "figures", type: "number", min: 0, max: 40, step: 1 },
	{ path: "band.beadHoleRadius", label: "Trou des perles", group: "figures", type: "number", min: 0, max: 20, step: 1 },
	{ path: "band.beadSpacing", label: "Écart des perles", group: "figures", type: "number", min: 30, max: 140, step: 1 },

	{ path: "pips.width", label: "Largeur des symboles", group: "pips", type: "number", min: 0.08, max: 0.25, step: 0.005 },
	{ path: "pips.height", label: "Hauteur des symboles", group: "pips", type: "number", min: 0.06, max: 0.2, step: 0.005 },
	{ path: "pips.aceWidth", label: "Largeur du symbole de l'as", group: "pips", type: "number", min: 0.1, max: 0.6, step: 0.01 },
	{ path: "pips.aceHeight", label: "Hauteur du symbole de l'as", group: "pips", type: "number", min: 0.1, max: 0.5, step: 0.01 },

	{ path: "joker.label", label: "Mot des coins", group: "jokers", type: "text" },
	{
		path: "joker.symbol",
		label: "Symbole sans image",
		group: "jokers",
		type: "text",
		help: "Un caractère de la police des symboles, par exemple ★ ✦ ♛ ☺.",
	},
	{ path: "joker.fontSize", label: "Taille des lettres", group: "jokers", type: "number", min: 60, max: 200, step: 1 },
	{ path: "joker.lineHeight", label: "Interligne", group: "jokers", type: "number", min: 60, max: 200, step: 1 },

	...(Object.keys(Ranks) as Rank[])
		.filter((rank) => rank !== "Joker")
		.map(
			(rank): Field => ({
				path: `rankLabels.${rank}`,
				label: RANK_LABELS[rank],
				group: "labels",
				type: "text",
			}),
		),

	{ path: "back.color", label: "Couleur du verso", group: "back", type: "color" },
	{ path: "back.patternColor", label: "Couleur du motif", group: "back", type: "color" },
	{
		path: "back.margin",
		label: "Marge du motif",
		group: "back",
		type: "number",
		min: 0,
		max: 200,
		step: 1,
		help: "Bord de la couleur du fond autour du verso, sans image.",
	},

	{
		path: "box.title",
		label: "Titre de la boîte",
		group: "box",
		type: "text",
		help: "Vide : le nom du jeu.",
	},
	{ path: "box.textColor", label: "Couleur du titre", group: "box", type: "color" },
	{ path: "box.sideTitles", label: "Titre aussi sur les côtés", group: "box", type: "boolean" },
];

// Value at a dotted path of an object, undefined when missing
export function getAt(object: unknown, path: string): unknown {
	let value = object;
	for (const key of path.split(".")) {
		if (typeof value !== "object" || value === null) return undefined;
		value = (value as Record<string, unknown>)[key];
	}
	return value;
}

// Copy of `object` with the value at `path` replaced, or removed when undefined
// (empty objects left behind are removed too)
export function setAt<T extends object>(object: T, path: string, value: unknown): T {
	const [key, ...rest] = path.split(".");
	const copy: Record<string, unknown> = { ...(object as Record<string, unknown>) };
	if (rest.length === 0) {
		if (value === undefined) delete copy[key];
		else copy[key] = value;
	} else {
		const child = setAt((copy[key] as object | undefined) ?? {}, rest.join("."), value);
		if (Object.keys(child).length === 0) delete copy[key];
		else copy[key] = child;
	}
	return copy as T;
}

// The value a field shows: set in the deck, else its fallback, else the default
export function fieldValue(file: DeckFile, field: Field): unknown {
	return (
		getAt(file, field.path) ??
		(field.fallback ? (getAt(file, field.fallback) ?? getAt(DeckConfig, field.fallback)) : undefined) ??
		getAt(DeckConfig, field.path)
	);
}

export type Theme = { id: string; label: string; description: string; file: DeckFile };

export const THEMES: Theme[] = [
	{
		id: "girlpower",
		label: "Girl Power",
		description: "Fond blanc, carreaux orangés et trèfles verts pour reconnaître les enseignes.",
		file: { suitColors: { Diamond: "#e9370d", Club: "#0f3a20" } },
	},
	{
		id: "classique",
		label: "Classique",
		description: "Le jeu français traditionnel : rouge et noir sur fond blanc, verso bleu.",
		file: {},
	},
	{
		id: "nuit",
		label: "Nuit",
		description: "Fond noir, symboles gris clair et rouge vif, verso noir et rouge.",
		file: {
			background: "#000000",
			border: { color: "#d9d9d9" },
			colors: { red: "#e61408", black: "#e8e8e8" },
			back: { color: "#000000", patternColor: "#ab4f4f", margin: 3 },
			box: { sideTitles: false },
		},
	},
];

// The deck with the style of `theme`: every style setting is replaced, the
// title, the images and their placement are kept
export function applyTheme(file: DeckFile, theme: Theme): DeckFile {
	let result = file;
	for (const field of FIELDS) {
		if (field.path === "box.title") continue;
		result = setAt(result, field.path, getAt(theme.file, field.path));
	}
	return result;
}

const COLOR = /^#[0-9a-f]{6}$/i;

// A deck.json file checked against the settings: what is not a known setting of
// the right type is dropped and reported (in French, for the interface)
export function validateDeckFile(input: unknown): { file: DeckFile; problems: string[] } {
	const problems: string[] = [];
	if (typeof input !== "object" || input === null || Array.isArray(input)) {
		return { file: {}, problems: ["Le fichier de réglages n'est pas un objet JSON."] };
	}
	const settings = check(input as Record<string, unknown>, DeckConfig as unknown as Record<string, unknown>, "", problems);
	const { title } = input as { title?: unknown };
	const file = typeof title === "string" ? { title, ...settings } : settings;
	return { file: file as DeckFile, problems };
}

// Keys whose objects have free keys (the suits, the ranks)
const KEYED: Record<string, readonly string[]> = {
	suitColors: Object.keys(Suits) as Suit[],
	rankLabels: Object.keys(Ranks),
	suitGlyphs: Object.keys(Suits),
};
const CARD_IDS = new Set(Cards.map(cardId));

function check(
	input: Record<string, unknown>,
	defaults: Record<string, unknown>,
	prefix: string,
	problems: string[],
): Record<string, unknown> {
	const output: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(input)) {
		const path = prefix + key;
		if (path === "title") continue;
		const keys = KEYED[path];
		const expected = keys ? undefined : defaults[key];
		if (keys) {
			if (typeof value !== "object" || value === null || Array.isArray(value)) {
				problems.push(`« ${path} » doit être un objet.`);
				continue;
			}
			const entries: Record<string, unknown> = {};
			for (const [subKey, subValue] of Object.entries(value)) {
				if (!keys.includes(subKey)) {
					problems.push(`« ${path}.${subKey} » n'est pas un réglage connu.`);
				} else if (typeof subValue !== "string" || (path === "suitColors" && !COLOR.test(subValue))) {
					problems.push(`« ${path}.${subKey} » n'a pas une valeur valable.`);
				} else {
					entries[subKey] = subValue;
				}
			}
			output[key] = entries;
		} else if (expected === undefined) {
			problems.push(`« ${path} » n'est pas un réglage connu.`);
		} else if (typeof expected === "object" && expected !== null && !Array.isArray(expected)) {
			if (typeof value !== "object" || value === null || Array.isArray(value)) {
				problems.push(`« ${path} » doit être un objet.`);
			} else {
				output[key] = check(value as Record<string, unknown>, expected as Record<string, unknown>, `${path}.`, problems);
			}
		} else if (!validValue(path, value, expected)) {
			problems.push(`« ${path} » n'a pas une valeur valable.`);
		} else {
			output[key] = value;
		}
	}
	return output;
}

function validValue(path: string, value: unknown, expected: unknown): boolean {
	if (Array.isArray(expected)) {
		if (!Array.isArray(value)) return false;
		if (path === "box.cards") return value.every((id) => typeof id === "string" && CARD_IDS.has(id));
		return value.length === expected.length && value.every((item) => typeof item === "number" && Number.isFinite(item));
	}
	if (typeof expected === "number") return typeof value === "number" && Number.isFinite(value);
	if (typeof expected === "boolean") return typeof value === "boolean";
	if (typeof expected === "string") {
		if (typeof value !== "string") return false;
		const field = FIELDS.find((field) => field.path === path);
		if (field?.type === "color" || (!field && COLOR.test(expected))) return COLOR.test(value);
		if (field?.type === "choice") return field.options?.some((option) => option.value === value) ?? false;
		return true;
	}
	return false;
}
