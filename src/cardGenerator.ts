import sharp from "sharp";
import type { CardDefinition } from "./card.js";
import { assert } from "ts-essentials";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { DeckSettings } from "./config.js";
import type { Deck } from "./deck.js";
import type { FigureConfig, FigureKey } from "./figures.js";
import { figureSvg } from "./figure.js";
import {
	fitTextPath,
	loadFont,
	stackedTextPath,
	verticalTextPath,
	type Box,
} from "./glyph.js";
import type { Rank } from "./rank.js";
import type { Suit } from "./suit.js";
import { PipLayouts } from "./pips.js";

const BACKGROUND_WIDTH = 1670;
const BACKGROUND_HEIGHT = 2430;

// Boxes the ink of each element must fit in (top-left corner),
// measured on the original French cards.
const RANK_BOX: Box = { left: 112, top: 80, width: 96, height: 182 };
const SMALL_SUIT_BOX: Box = { left: 113, top: 292, width: 96, height: 100 };
const LARGE_SUIT_BOX: Box = { left: 224, top: 100, width: 315, height: 420 };
// Wider box for two-character ranks ("10"), same center as RANK_BOX
const WIDE_RANK_BOX: Box = { left: 85, top: 80, width: 150, height: 182 };
// Symbol in the middle of a joker without image
// Space between the corner suit symbol and a name written below it
const NAME_GAP = 40;
// Distance between the name of a joker and its top-right corner column
const JOKER_NAME_GAP = 60;
const JOKER_SYMBOL_BOX: Box = { left: 435, top: 815, width: 800, height: 800 };

// Color seen when `color` is drawn with `opacity` over `background` (#rrggbb)
function blend(color: string, background: string, opacity: number): string {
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

export type BackSettings = DeckSettings["back"];

export const CARD_SIZE = { width: BACKGROUND_WIDTH, height: BACKGROUND_HEIGHT };

// Card drawn for a printer, in card pixels: no outline nor rounded corners (the
// printer rounds them when cutting), and a larger canvas, the card in its middle
// and the extra space filled with the card background. The printer cuts `bleed`
// off each side; what remains may be taller or wider than the card (CARD_SIZE).
export type PrintLayout = { width: number; height: number; bleed: number };

function mirrorHorizontally(box: Box): Box {
	return { ...box, left: BACKGROUND_WIDTH - box.left - box.width };
}

export class CardGenerator {
	constructor(
		private readonly deck: Deck,
		private readonly print?: PrintLayout,
	) {}

	private get config() {
		return this.deck.config;
	}

	// Generates any card, using the figure settings of the deck
	// (or `figureSettings` when given, to preview settings before saving them)
	async generateCard(
		cardDefinition: CardDefinition,
		figureSettings?: FigureConfig,
	): Promise<Buffer> {
		if (!cardDefinition.rank.isFigure && !cardDefinition.rank.isJoker) {
			const corners = await this.createCorners(cardDefinition);
			return this.composeCard(corners, {
				pips: await this.createPips(cardDefinition),
			});
		}

		const key =
			`${cardDefinition.rank.name}_of_${cardDefinition.suit.name}` as FigureKey;
		const figureConfig = figureSettings ?? this.deck.figures[key];
		const corners = cardDefinition.rank.isJoker
			? await this.createJokerCorners(cardDefinition, figureConfig?.name)
			: await this.createCorners(cardDefinition, figureConfig?.name);
		if (!figureConfig?.image) {
			return this.composeCard(corners, {
				pips: cardDefinition.rank.isJoker
					? await this.createJokerSymbol(cardDefinition)
					: undefined,
				framed: true,
			});
		}
		const image = await readFile(resolve(this.deck.imagesDir, figureConfig.image));
		return this.composeCard(corners, {
			figure: { image, settings: figureConfig },
			framed: true,
		});
	}

	// Generates the back of the cards, using the back settings of the deck
	// (or `backSettings` when given, to preview settings before saving them)
	async generateBack(backSettings?: Partial<BackSettings>): Promise<Buffer> {
		const back = { ...this.config.back, ...backSettings };
		const { border } = this.config;
		const half = border.outlineWidth / 2;
		// Unlike faces, the back is laid out on the whole print canvas, so that
		// its margin is the same on all sides of the cut card
		const { width, height, bleed } = this.print ?? {
			...CARD_SIZE,
			bleed: 0,
		};
		// An image takes the whole card (and the bleed), without margin nor outline
		const margin = back.image ? 0 : bleed + Math.max(0, back.margin);
		const inner = {
			left: margin,
			top: margin,
			width: width - 2 * margin,
			height: height - 2 * margin,
			radius: Math.max(0, border.cornerRadius - margin + bleed),
		};
		const innerRect = `x="${inner.left}" y="${inner.top}" width="${inner.width}" height="${inner.height}" rx="${inner.radius}"`;
		const outline = `<rect x="${half}" y="${half}" width="${width - border.outlineWidth}" height="${height - border.outlineWidth}"
			rx="${border.cornerRadius}" fill="none" stroke="${border.color}" stroke-width="${border.outlineWidth}"/>`;
		const card = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
			<rect x="0" y="0" width="${width}" height="${height}" rx="${this.print ? 0 : border.cornerRadius}" fill="${this.config.background}"/>
		</svg>`;

		let content: Buffer;
		if (back.image) {
			// Covers the card at zoom 1, centered, then zoomed and shifted
			const file = await sharp(resolve(this.deck.imagesDir, back.image))
				.png()
				.toBuffer();
			const image = await sharp(file).metadata();
			assert(image.width && image.height, "Back image must have valid dimensions");
			const scale =
				Math.max(inner.width / image.width, inner.height / image.height) *
				back.scale;
			const [offsetX, offsetY] = back.offset;
			const x = width / 2 + offsetX - (image.width * scale) / 2;
			const y = height / 2 + offsetY - (image.height * scale) / 2;
			content = await this.renderLayer([
				`<defs><clipPath id="inner"><rect ${innerRect}/></clipPath></defs>
				<g clip-path="url(#inner)">
					<rect ${innerRect} fill="${back.color}"/>
					<image x="${x}" y="${y}" width="${image.width * scale}" height="${image.height * scale}" preserveAspectRatio="none"
						xlink:href="data:image/png;base64,${file.toString("base64")}"/>
				</g>`,
			], { width, height });
		} else {
			// Plain color, a fine frame and nested diamonds in the middle:
			// identical when the card is turned around
			const inset = 36;
			const cx = width / 2;
			const cy = height / 2;
			const diamond = (halfWidth: number, halfHeight: number) =>
				`M${cx} ${cy - halfHeight} L${cx + halfWidth} ${cy} L${cx} ${cy + halfHeight} L${cx - halfWidth} ${cy} Z`;
			const line = `fill="none" stroke="${back.patternColor}" stroke-linejoin="round"`;
			const dot = (x: number, y: number, r: number) =>
				`<circle cx="${x}" cy="${y}" r="${r}" fill="${back.patternColor}"/>`;
			content = await this.renderLayer([
				`<rect ${innerRect} fill="${back.color}"/>
				<rect x="${inner.left + inset}" y="${inner.top + inset}" width="${inner.width - 2 * inset}" height="${inner.height - 2 * inset}"
					rx="${Math.max(0, inner.radius - inset)}" ${line} stroke-width="5" stroke-opacity=".7"/>
				<g transform="translate(${cx} ${cy}) scale(${back.scale}) translate(${-cx} ${-cy})">
				<path d="${diamond(330, 480)}" ${line} stroke-width="5" stroke-opacity=".7"/>
				<path d="${diamond(270, 393)}" ${line} stroke-width="2.5" stroke-opacity=".45"/>
				<path d="${diamond(70, 102)}" fill="${back.patternColor}" fill-opacity=".85"/>
				${dot(cx, cy - 545, 14)}${dot(cx, cy + 545, 14)}${dot(cx - 380, cy, 14)}${dot(cx + 380, cy, 14)}
				</g>`,
			], { width, height });
		}

		return sharp(Buffer.from(card))
			.composite([
				{ input: content, top: 0, left: 0 },
				...(back.image || this.print
					? []
					: [{ input: await this.renderLayer([outline]), top: 0, left: 0 }]),
			])
			.png()
			.toBuffer();
	}

	async generateFigureCard(
		cardDefinition: CardDefinition,
		name: string,
		figure: Buffer,
	): Promise<Buffer> {
		const corners = await this.createCorners(cardDefinition, name);
		return this.composeCard(corners, {
			figure: { image: figure, settings: {} },
			framed: true,
		});
	}

	// Draws the white card with its outline, then the figure (clipped to the
	// frame) or the pips, then the frame of figures, then the 4 corners on top
	private async composeCard(
		corners: Buffer,
		{
			figure,
			pips,
			framed = false,
		}: {
			figure?: { image: Buffer; settings: FigureConfig };
			pips?: Buffer;
			framed?: boolean;
		} = {},
	): Promise<Buffer> {
		const { border } = this.config;
		const { frame } = border;
		const half = border.outlineWidth / 2;
		const card = this.print
			? `<svg width="${BACKGROUND_WIDTH}" height="${BACKGROUND_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
			<rect width="${BACKGROUND_WIDTH}" height="${BACKGROUND_HEIGHT}" fill="${this.config.background}"/>
		</svg>`
			: `<svg width="${BACKGROUND_WIDTH}" height="${BACKGROUND_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
			<rect x="${half}" y="${half}" width="${BACKGROUND_WIDTH - border.outlineWidth}" height="${BACKGROUND_HEIGHT - border.outlineWidth}"
				rx="${border.cornerRadius}" fill="${this.config.background}" stroke="${border.color}" stroke-width="${border.outlineWidth}"/>
		</svg>`;
		const frameRect = `x="${frame.left}" y="${frame.top}" width="${frame.right - frame.left}" height="${frame.bottom - frame.top}"`;

		const layers: sharp.OverlayOptions[] = [];
		if (figure) {
			const clip = `<svg width="${BACKGROUND_WIDTH}" height="${BACKGROUND_HEIGHT}" xmlns="http://www.w3.org/2000/svg"><rect ${frameRect} fill="#fff"/></svg>`;
			const clippedFigure = await sharp({
				create: {
					width: BACKGROUND_WIDTH,
					height: BACKGROUND_HEIGHT,
					channels: 4,
					background: { r: 0, g: 0, b: 0, alpha: 0 },
				},
			})
				.composite([
					{
						input: Buffer.from(
							await figureSvg(
								figure.image,
								figure.settings,
								{ width: BACKGROUND_WIDTH, height: BACKGROUND_HEIGHT },
								this.config,
							),
						),
						top: 0,
						left: 0,
					},
					{ input: Buffer.from(clip), blend: "dest-in" },
				])
				.png()
				.toBuffer();
			layers.push({ input: clippedFigure, top: 0, left: 0 });
		}
		if (pips) {
			layers.push({ input: pips, top: 0, left: 0 });
		}
		if (framed) {
			layers.push({
				input: await this.renderLayer([
					`<rect ${frameRect} fill="none" stroke="${border.color}" stroke-width="${border.frameWidth}" stroke-linejoin="round"/>`,
				]),
				top: 0,
				left: 0,
			});
		}
		layers.push(
			{ input: corners, top: 0, left: 0 },
			{ input: await sharp(corners).rotate(180).toBuffer(), top: 0, left: 0 },
		);

		const composed = await sharp(Buffer.from(card))
			.composite(layers)
			.png()
			.toBuffer();
		if (!this.print) {
			return composed;
		}
		const left = Math.floor((this.print.width - BACKGROUND_WIDTH) / 2);
		const top = Math.floor((this.print.height - BACKGROUND_HEIGHT) / 2);
		return sharp(composed)
			.extend({
				left,
				right: this.print.width - BACKGROUND_WIDTH - left,
				top,
				bottom: this.print.height - BACKGROUND_HEIGHT - top,
				background: this.config.background,
			})
			.png()
			.toBuffer();
	}

	// Draws the top-left and top-right corners on a transparent card-sized layer.
	// The bottom corners are obtained by rotating this layer by 180°.
	async createCorners(
		cardDefinition: CardDefinition,
		name?: string,
	): Promise<Buffer> {
		const rankFont = loadFont(this.config.fonts.rank);
		const suitFont = loadFont(this.config.fonts.suit);
		const nameFont = loadFont(this.config.fonts.name);

		const color = this.suitColor(cardDefinition);
		const rankLabel =
			this.config.rankLabels[cardDefinition.rank.name as Rank];
		const suitGlyph =
			this.config.suitGlyphs[cardDefinition.suit.name as Suit];

		const rankBox = rankLabel.length > 1 ? WIDE_RANK_BOX : RANK_BOX;
		const rankOptions = { minCondense: this.config.rankMinCondense };

		const elements = [
			// top left
			fitTextPath(rankFont, rankLabel, rankBox, color, rankOptions),
			fitTextPath(suitFont, suitGlyph, SMALL_SUIT_BOX, color),
			// top right
			fitTextPath(
				rankFont,
				rankLabel,
				mirrorHorizontally(rankBox),
				color,
				rankOptions,
			),
			fitTextPath(
				suitFont,
				suitGlyph,
				mirrorHorizontally(SMALL_SUIT_BOX),
				color,
			),
		];

		if (cardDefinition.rank.isFigure) {
			elements.push(fitTextPath(suitFont, suitGlyph, LARGE_SUIT_BOX, color));
		}

		if (name) {
			const rankBox = mirrorHorizontally(RANK_BOX);
			// Drawn last so it stays readable over the rank and the suit symbol
			const top =
				this.config.namePosition === "below"
					? SMALL_SUIT_BOX.top + SMALL_SUIT_BOX.height + NAME_GAP
					: RANK_BOX.top - 10;
			elements.push(
				verticalTextPath(
					nameFont,
					name,
					this.config.nameFontSize,
					rankBox.left + rankBox.width / 2,
					top,
					this.nameStyle(cardDefinition),
				),
			);
		}

		return this.renderLayer(elements);
	}

	// Draws the top corners of a joker (its word, letter by letter) and its name,
	// on a transparent card-sized layer. The bottom corners are obtained by rotating
	// this layer by 180°, so the word shows in the 4 corners (for left-handers too).
	// The name goes in a column next to the top-right corner.
	async createJokerCorners(
		cardDefinition: CardDefinition,
		name?: string,
	): Promise<Buffer> {
		const { joker } = this.config;
		const rankFont = loadFont(this.config.fonts.rank);
		const nameFont = loadFont(this.config.fonts.name);
		const color = this.suitColor(cardDefinition);
		const elements = [RANK_BOX, mirrorHorizontally(RANK_BOX)].map((box) =>
			stackedTextPath(
				rankFont,
				joker.label,
				joker.fontSize,
				joker.lineHeight,
				box.left + box.width / 2,
				box.top,
				color,
			),
		);
		if (name) {
			const rankBox = mirrorHorizontally(RANK_BOX);
			elements.push(
				verticalTextPath(
					nameFont,
					name,
					this.config.nameFontSize,
					rankBox.left - JOKER_NAME_GAP,
					RANK_BOX.top - 10,
					this.nameStyle(cardDefinition),
				),
			);
		}
		return this.renderLayer(elements);
	}

	// Color of the rank and symbols of a card (see suitColors)
	private suitColor(cardDefinition: CardDefinition) {
		const { colors, suitColors } = this.config;
		const suit = cardDefinition.suit.name as Suit;
		return suitColors[suit] ?? colors[cardDefinition.suit.color];
	}

	// Name color and opacity, depending on the suit color (see nameOpacity)
	private nameStyle(cardDefinition: CardDefinition) {
		const { colors, nameOpacity, background } = this.config;
		if (cardDefinition.suit.color === "red") {
			return { color: colors.black, opacity: nameOpacity };
		}
		return { color: blend(colors.black, background, nameOpacity), opacity: 1 };
	}

	// Draws the symbol in the middle of a joker without image
	createJokerSymbol(cardDefinition: CardDefinition): Promise<Buffer> {
		const suitFont = loadFont(this.config.fonts.suit);
		const color = this.suitColor(cardDefinition);
		return this.renderLayer([
			fitTextPath(suitFont, this.config.joker.symbol, JOKER_SYMBOL_BOX, color),
		]);
	}

	// Draws the suit symbols in the middle of a numbered card
	async createPips(cardDefinition: CardDefinition): Promise<Buffer> {
		const layout = PipLayouts[cardDefinition.rank.name as Rank];
		assert(layout, `No pip layout for ${cardDefinition.rank.name}`);

		const suitFont = loadFont(this.config.fonts.suit);
		const color = this.suitColor(cardDefinition);
		const suitGlyph =
			this.config.suitGlyphs[cardDefinition.suit.name as Suit];
		const isAce = layout.length === 1;
		const { pips } = this.config;
		const width = BACKGROUND_WIDTH * (isAce ? pips.aceWidth : pips.width);
		const height = BACKGROUND_HEIGHT * (isAce ? pips.aceHeight : pips.height);

		const elements = layout.map(({ x, y }) =>
			fitTextPath(
				suitFont,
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
		);
		return this.renderLayer(elements);
	}

	private renderLayer(
		elements: string[],
		{ width, height } = CARD_SIZE,
	): Promise<Buffer> {
		const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${elements.join("")}</svg>`;
		return sharp(Buffer.from(svg)).png().toBuffer();
	}
}
