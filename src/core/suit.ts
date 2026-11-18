export type SuitColor = "red" | "black";

export class SuitDefinition {
	constructor(
		public readonly name: string,
		public readonly color: SuitColor,
	) {}
}
export const Suits = {
	Heart: new SuitDefinition("Heart", "red"),
	Diamond: new SuitDefinition("Diamond", "red"),
	Club: new SuitDefinition("Club", "black"),
	Spade: new SuitDefinition("Spade", "black"),
} as const;

export type Suit = keyof typeof Suits;
