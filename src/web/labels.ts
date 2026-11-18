import { cardId, Cards, type CardDefinition } from "../core/card.js";
import type { Rank } from "../core/rank.js";
import type { Suit } from "../core/suit.js";

export const SUIT_TITLES: Record<Suit, string> = {
	Heart: "Cœurs",
	Diamond: "Carreaux",
	Club: "Trèfles",
	Spade: "Piques",
};

const SUIT_NAMES: Record<Suit, string> = {
	Heart: "cœur",
	Diamond: "carreau",
	Club: "trèfle",
	Spade: "pique",
};

const RANK_NAMES: Record<Rank, string> = {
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

export function cardLabel(card: CardDefinition): string {
	if (card.rank.isJoker) return card.suit.color === "red" ? "Joker rouge" : "Joker noir";
	return `${RANK_NAMES[card.rank.name as Rank]} de ${SUIT_NAMES[card.suit.name as Suit]}`;
}

export const cardById = (id: string) => Cards.find((card) => cardId(card) === id);

// Figures and jokers, in the order of the deck
export const FIGURE_CARDS = Cards.filter((card) => card.rank.isFigure || card.rank.isJoker);

export function labelOfUse(use: string): string {
	if (use === "back") return "Verso";
	if (use === "box") return "Boîte";
	const card = cardById(use);
	return card ? cardLabel(card) : use;
}
