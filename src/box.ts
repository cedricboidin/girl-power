// Lid of the printed box of meinspiel.de ("Spielkarten-Box 1", 124×94×20 mm), from
// its datasheet (meinspiel.de/app/uploads/2023/01/datenblatt-box1.pdf): a single
// 175×207 mm image, the lid top in its middle and the four sides around it, folded
// down. The bottom part of the box stays white. Coordinates are in millimetres.
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";
import { Cards, type CardDefinition } from "./card.js";
import { CardGenerator } from "./cardGenerator.js";
import type { Deck } from "./deck.js";
import type { FigureKey } from "./figures.js";
import { fitTextPath, loadFont, type Box } from "./glyph.js";

export const BOX_MM = { width: 175, height: 207 };
// Top of the lid, between its fold lines
const LID: Box = { left: 40.5, top: 41.5, width: 94, height: 124 };
// The sides: text goes in a 13 mm strip, 7.2 mm away from the fold line
const SIDE_GAP = 7.2;
const SIDE_STRIP = 13;
// Die line (approximate, only drawn on the guides): 12.3 mm from the left and right
// edges, 13.3 mm from the top and bottom ones, the corners cut out
const DIE = { left: 12.3, top: 13.3 };
// Card size, for the fan on the lid
const CARD_MM = { width: 59, height: 91 };

// Text strips of the four sides
const top: Box = {
	left: LID.left,
	top: LID.top - SIDE_GAP - SIDE_STRIP,
	width: LID.width,
	height: SIDE_STRIP,
};
const bottom: Box = { ...top, top: LID.top + LID.height + SIDE_GAP };
const left: Box = {
	left: LID.left - SIDE_GAP - SIDE_STRIP,
	top: LID.top,
	width: SIDE_STRIP,
	height: LID.height,
};
const right: Box = { ...left, left: LID.left + LID.width + SIDE_GAP };

const shadow = `<filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.2"/></filter>`;

const cardId = (card: CardDefinition) =>
	`${card.rank.name}_of_${card.suit.name}`;

// The cards set in the deck, or a jack, a queen and a king having an image
function fanCards(deck: Deck): CardDefinition[] {
	const ids = deck.config.box.cards.length
		? deck.config.box.cards
		: ["Jack", "Queen", "King"].flatMap((rank) => {
				const card = Cards.find(
					(card) =>
						card.rank.name === rank &&
						deck.figures[cardId(card) as FigureKey]?.image,
				);
				return card ? [cardId(card)] : [];
			});
	return ids.map((id) => {
		const card = Cards.find((card) => cardId(card) === id);
		if (!card) throw new Error(`Unknown card "${id}" in box.cards`);
		return card;
	});
}

const dataUri = (png: Buffer) =>
	`data:image/png;base64,${png.toString("base64")}`;

// Title fitted in a horizontal box, then turned by `angle` around the middle of
// `area`, so that it reads upright when that side is folded down
function sideTitle(title: string, area: Box, angle: number, color: string) {
	const vertical = angle % 180 !== 0;
	const length = vertical ? area.height : area.width;
	const height = (vertical ? area.width : area.height) * 0.6;
	const font = loadFont("fonts/Charter Regular.ttf");
	const text = fitTextPath(
		font,
		title,
		{ left: -length * 0.4, top: -height / 2, width: length * 0.8, height },
		color,
	);
	const cx = area.left + area.width / 2;
	const cy = area.top + area.height / 2;
	return `<g transform="translate(${cx} ${cy}) rotate(${angle})">${text}</g>`;
}

export async function generateBox(
	deck: Deck,
	dpi: number,
): Promise<{ file: Buffer; guides: Buffer }> {
	const { config } = deck;
	const { back, box } = config;
	const title = box.title || deck.title;
	const generator = new CardGenerator(deck);
	const width = Math.round((BOX_MM.width / 25.4) * dpi);
	const height = Math.round((BOX_MM.height / 25.4) * dpi);

	const svg = (content: string) =>
		Buffer.from(`<svg width="${width}" height="${height}" viewBox="0 0 ${BOX_MM.width} ${BOX_MM.height}"
			xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
			<defs>${shadow}</defs>${content}</svg>`);
	const design = box.image
		? `<image width="${BOX_MM.width}" height="${BOX_MM.height}" preserveAspectRatio="none"
			xlink:href="${dataUri(await sharp(await readFile(resolve(deck.imagesDir, box.image))).png().toBuffer())}"/>`
		: await generatedDesign();

	async function generatedDesign() {
		// Background: the image of the back covering everything, or its color
		let background = `<rect width="${BOX_MM.width}" height="${BOX_MM.height}" fill="${back.color}"/>`;
		if (back.image) {
			const image = await sharp(
				await readFile(resolve(deck.imagesDir, back.image)),
			)
				.png()
				.toBuffer();
			background += `<image width="${BOX_MM.width}" height="${BOX_MM.height}" preserveAspectRatio="xMidYMid slice" xlink:href="${dataUri(image)}"/>`;
		}

		// Title at the top of the lid, cards fanned out below it
		const font = loadFont(config.fonts.name);
		const titleBox = {
			left: LID.left + 8,
			top: LID.top + 9,
			width: LID.width - 16,
			height: 14,
		};
		const titlePath = (color: string) =>
			fitTextPath(font, title, titleBox, color);
		const cards = fanCards(deck);
		const cardScale = 0.74;
		const cardWidth = CARD_MM.width * cardScale;
		const cardHeight = CARD_MM.height * cardScale;
		// The cards turn around a point below them, like in a hand
		const pivot = { x: LID.left + LID.width / 2, y: LID.top + LID.height + 14 };
		const fanTop = LID.top + 31;
		const step = cards.length > 1 ? 36 / (cards.length - 1) : 0;
		const fan = await Promise.all(
			cards.map(async (card, i) => {
				const png = await generator.generateCard(card);
				const angle = -18 + i * step;
				const x = pivot.x - cardWidth / 2;
				return `<g transform="rotate(${angle} ${pivot.x} ${pivot.y})">
					<rect x="${x + 0.6}" y="${fanTop + 0.8}" width="${cardWidth}" height="${cardHeight}" rx="2" fill="#000" fill-opacity=".45" filter="url(#shadow)"/>
					<image x="${x}" y="${fanTop}" width="${cardWidth}" height="${cardHeight}" xlink:href="${dataUri(png)}"/>
				</g>`;
			}),
		);

		// The four suits under the fan, the black ones in the color of the title
		const suitFont = loadFont(config.fonts.suit);
		const suits = (["Heart", "Spade", "Diamond", "Club"] as const).map((suit, i) =>
			fitTextPath(
				suitFont,
				config.suitGlyphs[suit],
				{ left: LID.left + 26 + i * 11, top: LID.top + LID.height - 15, width: 9, height: 7 },
				i % 2 ? box.textColor : config.colors.red,
			),
		);

		const sides = box.sideTitles
			? [
			sideTitle(title, top, 180, box.textColor),
			sideTitle(title, bottom, 0, box.textColor),
			sideTitle(title, left, 90, box.textColor),
			sideTitle(title, right, -90, box.textColor),
		]
			: [];
		return `${background}
			<g filter="url(#shadow)" opacity=".6">${titlePath("#000")}</g>
			${titlePath(box.textColor)}${fan.join("")}${suits.join("")}${sides.join("")}`;
	}

	const file = await sharp(svg(design))
		.flatten({ background: back.color })
		.withIccProfile("srgb")
		.withMetadata({ density: dpi })
		.jpeg({ quality: 100, chromaSubsampling: "4:4:4" })
		.toBuffer();

	// To check the design only: fold lines of the lid, text strips of the sides,
	// and the die line, simplified (the real one has small glue flaps at the corners)
	const right_ = BOX_MM.width - DIE.left;
	const bottom_ = BOX_MM.height - DIE.top;
	const die = [
		[LID.left, DIE.top],
		[LID.left + LID.width, DIE.top],
		[LID.left + LID.width, LID.top],
		[right_, LID.top],
		[right_, LID.top + LID.height],
		[LID.left + LID.width, LID.top + LID.height],
		[LID.left + LID.width, bottom_],
		[LID.left, bottom_],
		[LID.left, LID.top + LID.height],
		[DIE.left, LID.top + LID.height],
		[DIE.left, LID.top],
		[LID.left, LID.top],
	];
	const rect = ({ left, top, width, height }: Box, style: string) =>
		`<rect x="${left}" y="${top}" width="${width}" height="${height}" fill="none" ${style}/>`;
	const guides = await sharp(
		svg(`${design}
			<path d="M${die.map(([x, y]) => `${x} ${y}`).join(" L")} Z" fill="none" stroke="#ff2d95" stroke-width=".5"/>
			${rect(LID, `stroke="#fff" stroke-width=".3" stroke-dasharray="2 1.5"`)}
			${[top, bottom, left, right].map((strip) => rect(strip, `stroke="#3cf" stroke-width=".3"`)).join("")}`),
	)
		.resize({ width: 1600 })
		.png()
		.toBuffer();

	return { file, guides };
}
