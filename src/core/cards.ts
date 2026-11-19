// Faces and back of the cards, as SVG drawings (see drawing.ts)
import type { CardDefinition } from "./card.js";
import { cardId } from "./card.js";
import type { DeckSettings } from "./config.js";
import {
	getImage,
	safeId,
	type DeckContext,
	type Drawing,
} from "./drawing.js";
import { figureContent } from "./figure.js";
import type { FigureConfig, FigureKey } from "./figures.js";
import {
	fitTextPath,
	stackedTextPath,
	verticalTextPath,
	type Box,
} from "./glyph.js";
import { PipLayouts } from "./pips.js";
import type { Rank } from "./rank.js";
import type { Suit } from "./suit.js";

const BACKGROUND_WIDTH = 1670;
const BACKGROUND_HEIGHT = 2430;
export const CARD_SIZE = { width: BACKGROUND_WIDTH, height: BACKGROUND_HEIGHT };

// Boxes the ink of each element must fit in (top-left corner),
// measured on the original French cards.
const RANK_BOX: Box = { left: 112, top: 80, width: 96, height: 182 };
const SMALL_SUIT_BOX: Box = { left: 113, top: 292, width: 96, height: 100 };
const LARGE_SUIT_BOX: Box = { left: 224, top: 100, width: 315, height: 420 };
// Wider box for two-character ranks ("10"), same center as RANK_BOX
const WIDE_RANK_BOX: Box = { left: 85, top: 80, width: 150, height: 182 };
// Space between the corner suit symbol and a name written below it
const NAME_GAP = 40;
// Distance between the name of a joker and its top-right corner column
const JOKER_NAME_GAP = 60;
// Symbol in the middle of a joker without image
const JOKER_SYMBOL_BOX: Box = { left: 435, top: 815, width: 800, height: 800 };

// Card drawn for a printer, in card pixels: no outline nor rounded corners (the
// printer rounds them when cutting), and a larger canvas, the card in its middle
// and the extra space filled with the card background. The printer cuts `bleed`
// off each side; what remains may be taller or wider than the card (CARD_SIZE).
export type PrintLayout = { width: number; height: number; bleed: number };

export type BackSettings = DeckSettings["back"];

// Color seen when `color` is drawn with `opacity` over `background` (#rrggbb)
export function blend(color: string, background: string, opacity: number): string {
	const channels = (hex: string) =>
		[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
	const back = channels(background);
	return `#${channels(color)
		.map((value, i) =>
			Math.round(value * opacity + back[i] * (1 - opacity))
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")}`;
}

function mirrorHorizontally(box: Box): Box {
	return { ...box, left: BACKGROUND_WIDTH - box.left - box.width };
}

// Color of the rank and symbols of a card (see suitColors)
export function suitColor(settings: DeckSettings, card: CardDefinition): string {
	return settings.suitColors[card.suit.name as Suit] ?? settings.colors[card.suit.color];
}

// Name color and opacity, depending on the suit color (see nameOpacity)
function nameStyle(settings: DeckSettings, card: CardDefinition) {
	const { colors, nameOpacity, background } = settings;
	if (card.suit.color === "red") {
		return { color: colors.black, opacity: nameOpacity };
	}
	return { color: blend(colors.black, background, nameOpacity), opacity: 1 };
}

export const figureKey = (card: CardDefinition) => cardId(card) as FigureKey;

export type FaceOptions = {
	// Drawn for the printer (see PrintLayout)
	layout?: PrintLayout;
	// Figure settings to use instead of those of the deck (editor preview)
	figure?: FigureConfig;
	// Prefix of the ids of the drawing; the card id by default
	id?: string;
};

// Face of any card: the card background (with its outline unless printed), the
// figure clipped to the frame or the pips, the frame of figures, then the corners
export function faceDrawing(
	context: DeckContext,
	card: CardDefinition,
	{ layout, figure, id = safeId(cardId(card)) }: FaceOptions = {},
): Drawing {
	const { settings } = context;
	const { border } = settings;
	const { frame } = border;
	const half = border.outlineWidth / 2;
	const frameRect = `x="${frame.left}" y="${frame.top}" width="${frame.right - frame.left}" height="${frame.bottom - frame.top}"`;

	const elements: string[] = [
		layout
			? `<rect width="${BACKGROUND_WIDTH}" height="${BACKGROUND_HEIGHT}" fill="${settings.background}"/>`
			: `<rect x="${half}" y="${half}" width="${BACKGROUND_WIDTH - border.outlineWidth}" height="${BACKGROUND_HEIGHT - border.outlineWidth}"
				rx="${border.cornerRadius}" fill="${settings.background}" stroke="${border.color}" stroke-width="${border.outlineWidth}"/>`,
	];

	let corners: string;
	if (!card.rank.isFigure && !card.rank.isJoker) {
		elements.push(pips(context, card));
		corners = cornerElements(context, card);
	} else {
		const figureConfig = figure ?? context.figures[figureKey(card)];
		corners = card.rank.isJoker
			? jokerCornerElements(context, card, figureConfig?.name)
			: cornerElements(context, card, figureConfig?.name);
		if (figureConfig?.image) {
			const image = getImage(context, figureConfig.image);
			elements.push(
				`<defs><clipPath id="${id}-frame"><rect ${frameRect}/></clipPath></defs>`,
				`<g clip-path="url(#${id}-frame)">${figureContent(image, figureConfig, CARD_SIZE, settings, id)}</g>`,
			);
		} else if (card.rank.isJoker) {
			elements.push(jokerSymbol(context, card));
		}
		elements.push(
			`<rect ${frameRect} fill="none" stroke="${border.color}" stroke-width="${border.frameWidth}" stroke-linejoin="round"/>`,
		);
	}
	// The bottom corners are the top ones turned around the center of the card
	elements.push(
		corners,
		`<g transform="rotate(180 ${BACKGROUND_WIDTH / 2} ${BACKGROUND_HEIGHT / 2})">${corners}</g>`,
	);

	const content = elements.join("");
	if (!layout) {
		return { ...CARD_SIZE, content };
	}
	const left = Math.floor((layout.width - BACKGROUND_WIDTH) / 2);
	const top = Math.floor((layout.height - BACKGROUND_HEIGHT) / 2);
	return {
		width: layout.width,
		height: layout.height,
		content: `<rect width="${layout.width}" height="${layout.height}" fill="${settings.background}"/>
			<g transform="translate(${left} ${top})">${content}</g>`,
	};
}

// Top-left and top-right corners: rank and suit symbol, the large symbol of
// figures, and the name of the figure
function cornerElements(
	{ settings, fonts }: DeckContext,
	card: CardDefinition,
	name?: string,
): string {
	const color = suitColor(settings, card);
	const rankLabel = settings.rankLabels[card.rank.name as Rank];
	const suitGlyph = settings.suitGlyphs[card.suit.name as Suit];
	const rankBox = [...rankLabel].length > 1 ? WIDE_RANK_BOX : RANK_BOX;
	const rankOptions = { minCondense: settings.rankMinCondense };

	const elements = [
		fitTextPath(fonts.rank, rankLabel, rankBox, color, rankOptions),
		fitTextPath(fonts.suit, suitGlyph, SMALL_SUIT_BOX, color),
		fitTextPath(fonts.rank, rankLabel, mirrorHorizontally(rankBox), color, rankOptions),
		fitTextPath(fonts.suit, suitGlyph, mirrorHorizontally(SMALL_SUIT_BOX), color),
	];
	if (card.rank.isFigure) {
		elements.push(fitTextPath(fonts.suit, suitGlyph, LARGE_SUIT_BOX, color));
	}
	if (name) {
		const box = mirrorHorizontally(RANK_BOX);
		// Drawn last so it stays readable over the rank and the suit symbol
		const top =
			settings.namePosition === "below"
				? SMALL_SUIT_BOX.top + SMALL_SUIT_BOX.height + NAME_GAP
				: RANK_BOX.top - 10;
		elements.push(
			verticalTextPath(
				fonts.name,
				name,
				settings.nameFontSize,
				box.left + box.width / 2,
				top,
				nameStyle(settings, card),
			),
		);
	}
	return elements.join("");
}

// Top corners of a joker (its word, letter by letter) and its name, in a column
// next to the top-right corner. Turned around, the word shows in the 4 corners.
function jokerCornerElements(
	{ settings, fonts }: DeckContext,
	card: CardDefinition,
	name?: string,
): string {
	const { joker } = settings;
	const color = suitColor(settings, card);
	const elements = [RANK_BOX, mirrorHorizontally(RANK_BOX)].map((box) =>
		stackedTextPath(
			fonts.rank,
			joker.label,
			joker.fontSize,
			joker.lineHeight,
			box.left + box.width / 2,
			box.top,
			color,
		),
	);
	if (name) {
		const box = mirrorHorizontally(RANK_BOX);
		elements.push(
			verticalTextPath(
				fonts.name,
				name,
				settings.nameFontSize,
				box.left - JOKER_NAME_GAP,
				RANK_BOX.top - 10,
				nameStyle(settings, card),
			),
		);
	}
	return elements.join("");
}

// Symbol in the middle of a joker without image
function jokerSymbol({ settings, fonts }: DeckContext, card: CardDefinition): string {
	return fitTextPath(
		fonts.suit,
		settings.joker.symbol,
		JOKER_SYMBOL_BOX,
		suitColor(settings, card),
	);
}

// Suit symbols in the middle of a numbered card
function pips({ settings, fonts }: DeckContext, card: CardDefinition): string {
	const layout = PipLayouts[card.rank.name as Rank];
	if (!layout) throw new Error(`No pip layout for ${card.rank.name}`);
	const color = suitColor(settings, card);
	const suitGlyph = settings.suitGlyphs[card.suit.name as Suit];
	const isAce = layout.length === 1;
	const { pips } = settings;
	const width = BACKGROUND_WIDTH * (isAce ? pips.aceWidth : pips.width);
	const height = BACKGROUND_HEIGHT * (isAce ? pips.aceHeight : pips.height);
	return layout
		.map(({ x, y }) =>
			fitTextPath(
				fonts.suit,
				suitGlyph,
				{
					left: x * BACKGROUND_WIDTH - width / 2,
					top: y * BACKGROUND_HEIGHT - height / 2,
					width,
					height,
				},
				color,
				{ rotate180: y > 0.5 },
			),
		)
		.join("");
}

export type BackOptions = {
	layout?: PrintLayout;
	// Back settings to use instead of those of the deck (editor preview)
	back?: Partial<BackSettings>;
	id?: string;
};

// Back of the cards: an image covering the whole card (and the bleed), zoomed and
// shifted, or a plain color with a fine frame and nested diamonds, identical when
// the card is turned around
export function backDrawing(
	context: DeckContext,
	{ layout, back: overrides, id = "back" }: BackOptions = {},
): Drawing {
	const { settings } = context;
	const back = { ...settings.back, ...overrides };
	const { border } = settings;
	const half = border.outlineWidth / 2;
	// Unlike faces, the back is laid out on the whole print canvas, so that
	// its margin is the same on all sides of the cut card
	const { width, height, bleed } = layout ?? { ...CARD_SIZE, bleed: 0 };
	const margin = back.image ? 0 : bleed + Math.max(0, back.margin);
	const inner = {
		left: margin,
		top: margin,
		width: width - 2 * margin,
		height: height - 2 * margin,
		radius: Math.max(0, border.cornerRadius - margin + bleed),
	};
	const innerRect = `x="${inner.left}" y="${inner.top}" width="${inner.width}" height="${inner.height}" rx="${inner.radius}"`;

	const elements = [
		`<rect width="${width}" height="${height}" rx="${layout ? 0 : border.cornerRadius}" fill="${settings.background}"/>`,
	];
	if (back.image) {
		// Covers the card at zoom 1, centered, then zoomed and shifted; its transparent
		// parts show the card background, like the figures
		const image = getImage(context, back.image);
		const scale =
			Math.max(inner.width / image.width, inner.height / image.height) * back.scale;
		const [offsetX, offsetY] = back.offset;
		const x = width / 2 + offsetX - (image.width * scale) / 2;
		const y = height / 2 + offsetY - (image.height * scale) / 2;
		elements.push(
			`<defs><clipPath id="${id}-inner"><rect ${innerRect}/></clipPath></defs>
			<g clip-path="url(#${id}-inner)">
				<image x="${x}" y="${y}" width="${image.width * scale}" height="${image.height * scale}" preserveAspectRatio="none"
					xlink:href="${image.href}"/>
			</g>`,
		);
	} else {
		const inset = 36;
		const cx = width / 2;
		const cy = height / 2;
		const diamond = (halfWidth: number, halfHeight: number) =>
			`M${cx} ${cy - halfHeight} L${cx + halfWidth} ${cy} L${cx} ${cy + halfHeight} L${cx - halfWidth} ${cy} Z`;
		const line = `fill="none" stroke="${back.patternColor}" stroke-linejoin="round"`;
		const dot = (x: number, y: number, r: number) =>
			`<circle cx="${x}" cy="${y}" r="${r}" fill="${back.patternColor}"/>`;
		elements.push(
			`<rect ${innerRect} fill="${back.color}"/>
			<rect x="${inner.left + inset}" y="${inner.top + inset}" width="${inner.width - 2 * inset}" height="${inner.height - 2 * inset}"
				rx="${Math.max(0, inner.radius - inset)}" ${line} stroke-width="5" stroke-opacity=".7"/>
			<g transform="translate(${cx} ${cy}) scale(${back.scale}) translate(${-cx} ${-cy})">
				<path d="${diamond(330, 480)}" ${line} stroke-width="5" stroke-opacity=".7"/>
				<path d="${diamond(270, 393)}" ${line} stroke-width="2.5" stroke-opacity=".45"/>
				<path d="${diamond(70, 102)}" fill="${back.patternColor}" fill-opacity=".85"/>
				${dot(cx, cy - 545, 14)}${dot(cx, cy + 545, 14)}${dot(cx - 380, cy, 14)}${dot(cx + 380, cy, 14)}
			</g>`,
		);
		if (!layout) {
			elements.push(
				`<rect x="${half}" y="${half}" width="${width - border.outlineWidth}" height="${height - border.outlineWidth}"
					rx="${border.cornerRadius}" fill="none" stroke="${border.color}" stroke-width="${border.outlineWidth}"/>`,
			);
		}
	}
	return { width, height, content: elements.join("") };
}
