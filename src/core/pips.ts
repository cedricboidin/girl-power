import type { Rank } from "./rank.js";

// Position of each pip on numbered cards, as fractions of the card size,
// following the classic French layout (Wikimedia cards by David Bellot).
// Pips below the middle of the card are drawn upside down.

const LEFT = 0.285;
const CENTER = 0.5;
const RIGHT = 0.715;

// 4 evenly spaced rows (9 and 10) and 3 rows (6, 7, 8)
const TOP = 0.123;
const BOTTOM = 0.877;
const MIDDLE = 0.5;
const ROW_2_OF_4 = TOP + (BOTTOM - TOP) / 3;
const ROW_3_OF_4 = TOP + ((BOTTOM - TOP) * 2) / 3;

type Pip = { x: number; y: number };

const pair = (y: number): Pip[] => [
	{ x: LEFT, y },
	{ x: RIGHT, y },
];
const center = (y: number): Pip => ({ x: CENTER, y });

export const PipLayouts: Partial<Record<Rank, Pip[]>> = {
	Ace: [center(MIDDLE)],
	Two: [center(TOP), center(BOTTOM)],
	Three: [center(TOP), center(MIDDLE), center(BOTTOM)],
	Four: [...pair(TOP), ...pair(BOTTOM)],
	Five: [...pair(TOP), center(MIDDLE), ...pair(BOTTOM)],
	Six: [...pair(TOP), ...pair(MIDDLE), ...pair(BOTTOM)],
	Seven: [
		...pair(TOP),
		center((TOP + MIDDLE) / 2),
		...pair(MIDDLE),
		...pair(BOTTOM),
	],
	Eight: [
		...pair(TOP),
		center((TOP + MIDDLE) / 2),
		...pair(MIDDLE),
		center((MIDDLE + BOTTOM) / 2),
		...pair(BOTTOM),
	],
	Nine: [
		...pair(TOP),
		...pair(ROW_2_OF_4),
		center(MIDDLE),
		...pair(ROW_3_OF_4),
		...pair(BOTTOM),
	],
	Ten: [
		...pair(TOP),
		center((TOP + ROW_2_OF_4) / 2),
		...pair(ROW_2_OF_4),
		...pair(ROW_3_OF_4),
		center((ROW_3_OF_4 + BOTTOM) / 2),
		...pair(BOTTOM),
	],
};
