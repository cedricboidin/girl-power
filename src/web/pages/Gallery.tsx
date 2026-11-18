import { useState } from "preact/hooks";
import { cardId, Cards, type CardDefinition } from "../../core/card.js";
import type { DeckContext } from "../../core/drawing.js";
import type { Suit } from "../../core/suit.js";
import { Lightbox, PageTitle } from "../components.js";
import { backDeps, faceDeps } from "../hooks.js";
import { cardLabel, SUIT_TITLES } from "../labels.js";
import { cutBack, cutFace, DrawingImage } from "../render.js";
import type { Project } from "../store.js";

type Shown = { kind: "card"; card: CardDefinition } | { kind: "back" };

const SUITS: Suit[] = ["Heart", "Diamond", "Club", "Spade"];

export function Gallery({ context }: { project: Project; context: DeckContext }) {
	const [shown, setShown] = useState<Shown>();
	const tile = (card: CardDefinition) => {
		const editable = card.rank.isFigure || card.rank.isJoker;
		return (
			<div class="tile" key={cardId(card)}>
				<button
					type="button"
					class="tile-button"
					onClick={() => setShown({ kind: "card", card })}
					aria-label={`Agrandir : ${cardLabel(card)}`}
				>
					<DrawingImage class="card-img" draw={() => cutFace(context, card)} deps={faceDeps(context, card)} alt={cardLabel(card)} />
				</button>
				<span class="tile-label">
					{editable ? <a href={`#/figures/${cardId(card)}`}>{cardLabel(card)}</a> : cardLabel(card)}
				</span>
			</div>
		);
	};

	return (
		<>
			<PageTitle title="Le jeu">
				<span class="lead" style="margin:0">
					54 cartes telles qu'elles seront une fois découpées (59 × 91 mm).
				</span>
			</PageTitle>
			<ol class="intro">
				<li>
					<a href="#/style">Choisissez un style</a> et les couleurs des enseignes.
				</li>
				<li>
					Mettez vos images sur les <a href="#/figures">figures</a>, le <a href="#/verso">verso</a> et la{" "}
					<a href="#/boite">boîte</a>.
				</li>
				<li>
					<a href="#/imprimer">Téléchargez les fichiers</a> et commandez votre jeu chez meinspiel.de.
				</li>
			</ol>
			{SUITS.map((suit) => (
				<section class="suit-section" key={suit}>
					<h2>{SUIT_TITLES[suit]}</h2>
					<div class="card-grid">
						{Cards.filter((card) => card.suit.name === suit && !card.rank.isJoker).map(tile)}
					</div>
				</section>
			))}
			<section class="suit-section">
				<h2>Jokers et verso</h2>
				<div class="card-grid">
					{Cards.filter((card) => card.rank.isJoker).map(tile)}
					<div class="tile">
						<button
							type="button"
							class="tile-button"
							onClick={() => setShown({ kind: "back" })}
							aria-label="Agrandir : verso"
						>
							<DrawingImage class="card-img" draw={() => cutBack(context)} deps={backDeps(context)} alt="Verso" />
						</button>
						<span class="tile-label">
							<a href="#/verso">Verso</a>
						</span>
					</div>
				</div>
			</section>

			{shown?.kind === "card" && (
				<Lightbox
					label={cardLabel(shown.card)}
					draw={() => cutFace(context, shown.card)}
					deps={[context, shown.card]}
					onClose={() => setShown(undefined)}
				>
					{(shown.card.rank.isFigure || shown.card.rank.isJoker) && (
						<a class="button primary" href={`#/figures/${cardId(shown.card)}`}>
							Modifier la figure
						</a>
					)}
				</Lightbox>
			)}
			{shown?.kind === "back" && (
				<Lightbox label="Verso" draw={() => cutBack(context)} deps={[context]} onClose={() => setShown(undefined)}>
					<a class="button primary" href="#/verso">
						Modifier le verso
					</a>
				</Lightbox>
			)}
		</>
	);
}
