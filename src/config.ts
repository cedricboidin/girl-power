import type { Rank } from "./rank.js";
import type { Suit, SuitColor } from "./suit.js";

// Default look of a deck. Each deck (decks/<name>/deck.json) only overrides
// the values it changes, with the same structure.
// Font paths are relative to the assets folder (any TTF/OTF file works).
export const DeckConfig = {
	fonts: {
		// Font used for the rank letters/digits in the corners (R, D, V, A, 2…10)
		rank: "fonts/Charter Regular.ttf",
		// Font used for the suit symbols; it must contain ♥ ♦ ♣ ♠ (and the joker symbol)
		suit: "fonts/DejaVuSans.ttf",
		// Font used for the vertical name written on figures
		name: "fonts/Charter Regular.ttf",
	},

	// Color of ranks and suit symbols
	colors: {
		red: "#e61408",
		black: "#000000",
	} satisfies Record<SuitColor, string>,
	// Color of a single suit, replacing the color above for it, to tell suits of the
	// same color apart, e.g. { "Diamond": "#ec5a12" }
	suitColors: {} as Partial<Record<Suit, string>>,

	// The figure name is written in the color of the black suits, drawn over the
	// corner symbols. On red cards it is a bit transparent to let them show through;
	// on black cards it is the same shade, but opaque (blended over the background
	// beforehand), so that it stays readable over the symbols of its own color.
	nameOpacity: 0.75,
	// Where the name starts: "over" the corner rank and symbol (as on the original
	// cards), or "below" them, where it does not cross anything
	namePosition: "below" as "over" | "below",

	nameFontSize: 100,

	// Jokers: word written letter by letter in the top-left and bottom-right corners
	// (in the rank font), and symbol drawn in the middle when the joker has no image
	joker: {
		label: "JOKER",
		fontSize: 120,
		lineHeight: 106,
		symbol: "★",
	},

	// Back of the cards. With an image (path in the images folder of the deck),
	// the image covers the whole card, without margin nor outline; otherwise a simple pattern
	// is drawn with the two colors. Keep it symmetric so the back gives nothing away.
	back: {
		image: "" as string,
		color: "#1d3a6e",
		patternColor: "#ffffff",
		// Plain border around the pattern, in the card color, in pixels
		margin: 60,
		// Zoom of the image (1 = covers the card) or of the pattern ornament
		scale: 1,
		// Shift of the image, in card pixels
		offset: [0, 0] as [x: number, y: number],
	},

	// Printed box (lid only), see box.ts. Its background is the back of the cards.
	box: {
		// Ready-made image of the whole lid (in the images folder of the deck, laid out
		// like the template, 175×207 mm), used as is instead of the generated design
		image: "",
		// Cards fanned out on the lid, from left to right ("King_of_Heart"…);
		// empty: a jack, a queen and a king having an image
		cards: [] as string[],
		// Title written on the box; empty: the title of the deck
		title: "",
		// Color of the title, on the lid and its four sides
		textColor: "#ffffff",
		// Title also written on the four sides
		sideTitles: true,
	},

	// Color of the card itself
	background: "#ffffff",

	// Card outline (all cards) and frame around the figure (figures only), in pixels.
	// Defaults come from the original French cards.
	border: {
		color: "#000000",
		outlineWidth: 5,
		cornerRadius: 69,
		frameWidth: 15,
		frame: { left: 73, top: 31, right: 1595, bottom: 2391 },
	},

	// Band drawn across figures to hide the seam between the two halves (card pixels).
	// Defaults measured on the original French cards.
	band: {
		width: 66,
		color: "#000000",
		beadColor: "#ffffff",
		beadRadius: 20,
		// Black dot in the middle of each bead, 0 for plain beads
		beadHoleRadius: 6,
		beadSpacing: 59,
	},

	// Pips of numbered cards: box each symbol must fit in, as fractions of the card size
	pips: {
		width: 0.17,
		height: 0.13,
		aceWidth: 0.3,
		aceHeight: 0.24,
	},

	// How much the corner rank may be squeezed horizontally to fit (e.g. "10"),
	// 1 = never squeezed (shrunk instead)
	rankMinCondense: 0.6,

	rankLabels: {
		Ace: "A",
		Two: "2",
		Three: "3",
		Four: "4",
		Five: "5",
		Six: "6",
		Seven: "7",
		Eight: "8",
		Nine: "9",
		Ten: "10",
		Jack: "V",
		Queen: "D",
		King: "R",
		Joker: "J",
	} satisfies Record<Rank, string>,

	suitGlyphs: {
		Heart: "♥",
		Diamond: "♦",
		Club: "♣",
		Spade: "♠",
	} satisfies Record<Suit, string>,
};

export type DeckSettings = typeof DeckConfig;
