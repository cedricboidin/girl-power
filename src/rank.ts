export class RankDefinition {
	constructor(
		public readonly name: string,
		public readonly isFigure = false,
		public readonly isJoker = false,
	) {}
}

export const Ranks = {
	Ace: new RankDefinition("Ace"),
	King: new RankDefinition("King", true),
	Queen: new RankDefinition("Queen", true),
	Jack: new RankDefinition("Jack", true),
	Ten: new RankDefinition("Ten"),
	Nine: new RankDefinition("Nine"),
	Eight: new RankDefinition("Eight"),
	Seven: new RankDefinition("Seven"),
	Six: new RankDefinition("Six"),
	Five: new RankDefinition("Five"),
	Four: new RankDefinition("Four"),
	Three: new RankDefinition("Three"),
	Two: new RankDefinition("Two"),
	Joker: new RankDefinition("Joker", false, true),
};

export type Rank = keyof typeof Ranks;
