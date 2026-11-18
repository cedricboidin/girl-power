// Lid of the printed box of meinspiel.de ("Spielkarten-Box 1", 124×94×20 mm), from
// its datasheet (meinspiel.de/app/uploads/2023/01/datenblatt-box1.pdf): a single
// 175×207 mm image, the lid top in its middle and the four sides around it, folded
// down. The bottom part of the box stays white. Coordinates are in millimetres.
import { Cards, cardId, type CardDefinition } from "./card.js";
import { faceDrawing, figureKey } from "./cards.js";
import {
	embed,
	getImage,
	type DeckContext,
	type Drawing,
} from "./drawing.js";
import { fitTextPath, type Box } from "./glyph.js";
import { CORNER_RADIUS_MM, PRINT_LAYOUT, TRIM_MM, cutDrawing } from "./meinspiel.js";

export const BOX_MM = { width: 175, height: 207 };
// Top of the lid, between its fold lines
export const LID: Box = { left: 40.5, top: 41.5, width: 94, height: 124 };
// The sides: text goes in a 13 mm strip, 7.2 mm away from the fold line
const SIDE_GAP = 7.2;
const SIDE_STRIP = 13;
// Die line (approximate, only drawn on the guides): 12.3 mm from the left and right
// edges, 13.3 mm from the top and bottom ones, the corners cut out
const DIE = { left: 12.3, top: 13.3 };

// Text strips of the four sides
export const SIDES = (() => {
	const top: Box = {
		left: LID.left,
		top: LID.top - SIDE_GAP - SIDE_STRIP,
		width: LID.width,
		height: SIDE_STRIP,
	};
	const left: Box = {
		left: LID.left - SIDE_GAP - SIDE_STRIP,
		top: LID.top,
		width: SIDE_STRIP,
		height: LID.height,
	};
	return {
		top,
		bottom: { ...top, top: LID.top + LID.height + SIDE_GAP },
		left,
		right: { ...left, left: LID.left + LID.width + SIDE_GAP },
	};
})();

// The cards set in the deck, or a jack, a queen and a king having an image
function fanCards({ settings, figures }: DeckContext): CardDefinition[] {
	const ids = settings.box.cards.length
		? settings.box.cards
		: ["Jack", "Queen", "King"].flatMap((rank) => {
				const card = Cards.find(
					(card) => card.rank.name === rank && figures[figureKey(card)]?.image,
				);
				return card ? [cardId(card)] : [];
			});
	return ids.map((id) => {
		const card = Cards.find((card) => cardId(card) === id);
		if (!card) throw new Error(`Unknown card "${id}" in box.cards`);
		return card;
	});
}

// Title fitted in a horizontal box, then turned by `angle` around the middle of
// `area`, so that it reads upright when that side is folded down
function sideTitle(context: DeckContext, title: string, area: Box, angle: number) {
	const vertical = angle % 180 !== 0;
	const length = vertical ? area.height : area.width;
	const height = (vertical ? area.width : area.height) * 0.6;
	const text = fitTextPath(
		context.fonts.name,
		title,
		{ left: -length * 0.4, top: -height / 2, width: length * 0.8, height },
		context.settings.box.textColor,
	);
	const cx = area.left + area.width / 2;
	const cy = area.top + area.height / 2;
	return `<g transform="translate(${cx} ${cy}) rotate(${angle})">${text}</g>`;
}

export const boxTitle = (context: DeckContext) =>
	context.settings.box.title || context.title;

// The lid, in millimetres: the image of the deck when it has one, otherwise
// the back of the cards as background, the title, a fan of cards and the suits
export function boxDrawing(context: DeckContext): Drawing {
	const { settings } = context;
	const { back, box } = settings;
	const size = { width: BOX_MM.width, height: BOX_MM.height };
	const fill = `<rect width="${BOX_MM.width}" height="${BOX_MM.height}" fill="${box.image ? settings.background : back.color}"/>`;

	if (box.image) {
		const image = getImage(context, box.image);
		return {
			...size,
			content: `${fill}<image width="${BOX_MM.width}" height="${BOX_MM.height}" preserveAspectRatio="none" xlink:href="${image.href}"/>`,
		};
	}

	let background = fill;
	if (back.image) {
		const image = getImage(context, back.image);
		background += `<image width="${BOX_MM.width}" height="${BOX_MM.height}" preserveAspectRatio="xMidYMid slice" xlink:href="${image.href}"/>`;
	}

	// Title at the top of the lid, cards fanned out below it
	const title = boxTitle(context);
	const titleBox = { left: LID.left + 8, top: LID.top + 9, width: LID.width - 16, height: 14 };
	const titlePath = (color: string) => fitTextPath(context.fonts.name, title, titleBox, color);
	const shadow = `<filter id="box-shadow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.2"/></filter>`;
	const cards = fanCards(context);
	const cardScale = 0.74;
	const cardWidth = TRIM_MM.width * cardScale;
	const cardHeight = TRIM_MM.height * cardScale;
	const radius = CORNER_RADIUS_MM * cardScale;
	// The cards turn around a point below them, like in a hand
	const pivot = { x: LID.left + LID.width / 2, y: LID.top + LID.height + 14 };
	const fanTop = LID.top + 31;
	const step = cards.length > 1 ? 36 / (cards.length - 1) : 0;
	const fan = cards.map((card, i) => {
		const id = `box-card-${i}`;
		const face = cutDrawing(faceDrawing(context, card, { layout: PRINT_LAYOUT, id }), {
			id,
			outline: false,
		});
		const angle = -18 + i * step;
		const x = pivot.x - cardWidth / 2;
		return `<g transform="rotate(${angle} ${pivot.x} ${pivot.y})">
			<rect x="${x + 0.6}" y="${fanTop + 0.8}" width="${cardWidth}" height="${cardHeight}" rx="${radius}" fill="#000" fill-opacity=".45" filter="url(#box-shadow)"/>
			${embed(face, { x, y: fanTop, width: cardWidth, height: cardHeight })}
		</g>`;
	});

	// The four suits under the fan: the red ones in the color of their cards, the
	// black ones in the color of the title (black would not show on the back)
	const suits = (["Heart", "Spade", "Diamond", "Club"] as const).map((suit, i) => {
		const color =
			suit === "Heart" || suit === "Diamond"
				? (settings.suitColors[suit] ?? settings.colors.red)
				: box.textColor;
		return fitTextPath(
			context.fonts.suit,
			settings.suitGlyphs[suit],
			{ left: LID.left + 26 + i * 11, top: LID.top + LID.height - 15, width: 9, height: 7 },
			color,
		);
	});

	const sides = box.sideTitles
		? [
				sideTitle(context, title, SIDES.top, 180),
				sideTitle(context, title, SIDES.bottom, 0),
				sideTitle(context, title, SIDES.left, 90),
				sideTitle(context, title, SIDES.right, -90),
			]
		: [];

	return {
		...size,
		content: `<defs>${shadow}</defs>${background}
			<g filter="url(#box-shadow)" opacity=".6">${titlePath("#000")}</g>
			${titlePath(box.textColor)}${fan.join("")}${suits.join("")}${sides.join("")}`,
	};
}

// Template of the lid, alone or drawn over a design: die line (simplified, the real
// one has small glue flaps at the corners), fold lines of the lid, text strips
export function boxGuides(design?: Drawing): Drawing {
	const right = BOX_MM.width - DIE.left;
	const bottom = BOX_MM.height - DIE.top;
	const die = [
		[LID.left, DIE.top],
		[LID.left + LID.width, DIE.top],
		[LID.left + LID.width, LID.top],
		[right, LID.top],
		[right, LID.top + LID.height],
		[LID.left + LID.width, LID.top + LID.height],
		[LID.left + LID.width, bottom],
		[LID.left, bottom],
		[LID.left, LID.top + LID.height],
		[DIE.left, LID.top + LID.height],
		[DIE.left, LID.top],
		[LID.left, LID.top],
	];
	const rect = ({ left, top, width, height }: Box, style: string) =>
		`<rect x="${left}" y="${top}" width="${width}" height="${height}" ${style}/>`;
	const strips = Object.values(SIDES);
	const lines = `
		<path d="M${die.map(([x, y]) => `${x} ${y}`).join(" L")} Z" fill="none" stroke="#ff2d95" stroke-width=".5"/>
		${rect(LID, `fill="none" stroke="${design ? "#fff" : "#333"}" stroke-width=".3" stroke-dasharray="2 1.5"`)}
		${strips.map((strip) => rect(strip, `fill="none" stroke="#3cf" stroke-width=".3"`)).join("")}`;
	if (design) {
		return { ...design, content: design.content + lines };
	}
	// Blank template, with its legend
	const label = (x: number, y: number, size: number, text: string, extra = "") =>
		`<text x="${x}" y="${y}" font-size="${size}" font-family="Helvetica, Arial, sans-serif" fill="#555" text-anchor="middle" ${extra}>${text}</text>`;
	return {
		width: BOX_MM.width,
		height: BOX_MM.height,
		content: `<rect width="${BOX_MM.width}" height="${BOX_MM.height}" fill="#fff" stroke="#999" stroke-width=".3"/>
			<path d="M${die.map(([x, y]) => `${x} ${y}`).join(" L")} Z" fill="#fdf0f6"/>
			${rect(LID, `fill="#fff"`)}
			${strips.map((strip) => rect(strip, `fill="#e6f7ff"`)).join("")}
			${lines}
			${label(87.5, 98, 4, "DESSUS DU COUVERCLE")}
			${label(87.5, 104, 3, "94 × 124 mm")}
			${label(87.5, 181, 3, "côté avant · bande de texte 94 × 13 mm")}
			${label(87.5, 29, 3, "côté arrière", `transform="rotate(180 87.5 28)"`)}
			${label(0, 0, 3, "côté gauche", `transform="translate(27.8 103.5) rotate(90)"`)}
			${label(0, 0, 3, "côté droit", `transform="translate(149.2 103.5) rotate(-90)"`)}
			<g font-family="Helvetica, Arial, sans-serif" font-size="2.6">
				<text x="2" y="4" fill="#888">Fichier 175 × 207 mm, bord gris</text>
				<text x="2" y="7.5" fill="#ff2d95">rose : découpe (approximative)</text>
				<text x="2" y="11" fill="#333">pointillés : plis</text>
				<text x="2" y="203" fill="#3cf">bleu : zones de texte des côtés</text>
			</g>`,
	};
}
