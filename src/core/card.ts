import { Ranks, type Rank, type RankDefinition } from "./rank.js";
import { Suits, type Suit, type SuitDefinition } from "./suit.js";

export class CardDefinition {
	constructor(
		public readonly rank: RankDefinition,
		public readonly suit: SuitDefinition,
	) {}

	static from(rank: Rank, suit: Suit): CardDefinition {
		return new CardDefinition(Ranks[rank], Suits[suit]);
	}
}

export const Cards = [
	CardDefinition.from("Ace", "Heart"),
	CardDefinition.from("Two", "Heart"),
	CardDefinition.from("Three", "Heart"),
	CardDefinition.from("Four", "Heart"),
	CardDefinition.from("Five", "Heart"),
	CardDefinition.from("Six", "Heart"),
	CardDefinition.from("Seven", "Heart"),
	CardDefinition.from("Eight", "Heart"),
	CardDefinition.from("Nine", "Heart"),
	CardDefinition.from("Ten", "Heart"),
	CardDefinition.from("Jack", "Heart"),
	CardDefinition.from("Queen", "Heart"),
	CardDefinition.from("King", "Heart"),

	CardDefinition.from("Ace", "Diamond"),
	CardDefinition.from("Two", "Diamond"),
	CardDefinition.from("Three", "Diamond"),
	CardDefinition.from("Four", "Diamond"),
	CardDefinition.from("Five", "Diamond"),
	CardDefinition.from("Six", "Diamond"),
	CardDefinition.from("Seven", "Diamond"),
	CardDefinition.from("Eight", "Diamond"),
	CardDefinition.from("Nine", "Diamond"),
	CardDefinition.from("Ten", "Diamond"),
	CardDefinition.from("Jack", "Diamond"),
	CardDefinition.from("Queen", "Diamond"),
	CardDefinition.from("King", "Diamond"),

	CardDefinition.from("Ace", "Club"),
	CardDefinition.from("Two", "Club"),
	CardDefinition.from("Three", "Club"),
	CardDefinition.from("Four", "Club"),
	CardDefinition.from("Five", "Club"),
	CardDefinition.from("Six", "Club"),
	CardDefinition.from("Seven", "Club"),
	CardDefinition.from("Eight", "Club"),
	CardDefinition.from("Nine", "Club"),
	CardDefinition.from("Ten", "Club"),
	CardDefinition.from("Jack", "Club"),
	CardDefinition.from("Queen", "Club"),
	CardDefinition.from("King", "Club"),

	CardDefinition.from("Ace", "Spade"),
	CardDefinition.from("Two", "Spade"),
	CardDefinition.from("Three", "Spade"),
	CardDefinition.from("Four", "Spade"),
	CardDefinition.from("Five", "Spade"),
	CardDefinition.from("Six", "Spade"),
	CardDefinition.from("Seven", "Spade"),
	CardDefinition.from("Eight", "Spade"),
	CardDefinition.from("Nine", "Spade"),
	CardDefinition.from("Ten", "Spade"),
	CardDefinition.from("Jack", "Spade"),
	CardDefinition.from("Queen", "Spade"),
	CardDefinition.from("King", "Spade"),

	CardDefinition.from("Joker", "Heart"),
	CardDefinition.from("Joker", "Club"),
];

// Identifier of a card, as used in file names and settings ("Queen_of_Heart")
export const cardId = (card: CardDefinition) =>
	`${card.rank.name}_of_${card.suit.name}`;
