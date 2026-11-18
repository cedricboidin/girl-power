import { useEffect, useState } from "preact/hooks";
import { BOX_MM, boxDrawing, boxGuides, boxTitle } from "../../core/box.js";
import { Cards, cardId } from "../../core/card.js";
import type { DeckContext } from "../../core/drawing.js";
import { toSvg } from "../../core/drawing.js";
import { imageResolutions, MIN_DPI } from "../../core/quality.js";
import { setAt } from "../../core/theme.js";
import { DropZone, ImageChoices, ImportButton, Notice, PageTitle } from "../components.js";
import { download } from "../deckZip.js";
import { cardLabel } from "../labels.js";
import { DrawingImage } from "../render.js";
import { update, type Project } from "../store.js";

function setBox(key: string, value: unknown) {
	update((project) => ({ file: setAt(project.file, `box.${key}`, value), figures: project.figures }));
}

const downloadTemplate = () =>
	download(
		new Blob([toSvg(boxGuides(), { width: `${BOX_MM.width}mm`, height: `${BOX_MM.height}mm` })], {
			type: "image/svg+xml",
		}),
		"gabarit-boite-meinspiel.svg",
	);

export function BoxEditor({ project, context }: { project: Project; context: DeckContext }) {
	const box = context.settings.box;
	const [mode, setMode] = useState<"image" | "composed">(box.image ? "image" : "composed");
	const [guides, setGuides] = useState(true);
	const [error, setError] = useState<string>();
	useEffect(() => {
		if (box.image) setMode("image");
	}, [box.image]);
	const dpi = imageResolutions(context).find((resolution) => resolution.use === "box")?.dpi;
	const fanSlots = box.cards.length ? box.cards : ["", "", ""];

	return (
		<>
			<PageTitle title="Boîte" />
			<p class="lead">
				Le couvercle de la boîte meinspiel « Spielkarten-Box 1 » (124 × 94 × 20 mm) : le dessus et les quatre côtés,
				imprimés sur une seule image de 175 × 207 mm.
			</p>
			{error && <Notice kind="error">{error}</Notice>}
			<div class="workspace even">
				<section class="panel">
					<div class="segmented" role="group" aria-label="Type de couvercle">
						<button type="button" aria-pressed={mode === "composed"} onClick={() => {
							setMode("composed");
							setBox("image", undefined);
						}}>
							Composé automatiquement
						</button>
						<button type="button" aria-pressed={mode === "image"} onClick={() => setMode("image")}>
							Mon image toute prête
						</button>
					</div>

					{mode === "image" ? (
						<>
							<p class="help" style="margin:0 0 12px">
								Préparez l'image du couvercle entier avec le gabarit (175 × 207 mm, 300 dpi au moins, soit
								2067 × 2445 pixels) : le dessus entre les plis, les textes des côtés dans les bandes bleues, le côté
								arrière à l'envers et le côté droit tourné vers la droite, pour qu'ils se lisent une fois pliés.
							</p>
							<div class="toolbar">
								<button type="button" class="button" onClick={downloadTemplate}>
									Télécharger le gabarit (SVG)
								</button>
								<ImportButton
									onImages={(names) => {
										setError(undefined);
										if (names[0]) setBox("image", names[0]);
									}}
									onError={setError}
								/>
							</div>
							<ImageChoices
								context={context}
								images={project.images}
								selected={box.image || undefined}
								onSelect={(name) => setBox("image", name)}
							/>
						</>
					) : (
						<div class="fields" style="grid-template-columns:minmax(0,1fr)">
							<div class="field text-field">
								<label for="box-title">Titre</label>
								<input
									id="box-title"
									type="text"
									value={box.title}
									placeholder={boxTitle(context)}
									onInput={(event) => setBox("title", (event.target as HTMLInputElement).value || undefined)}
								/>
							</div>
							<div class="field">
								<label for="box-color">Couleur du titre</label>
								<input
									id="box-color"
									type="color"
									value={box.textColor}
									onInput={(event) => setBox("textColor", (event.target as HTMLInputElement).value)}
								/>
							</div>
							<div class="field">
								<label for="box-sides">Titre aussi sur les côtés</label>
								<input
									id="box-sides"
									type="checkbox"
									checked={box.sideTitles}
									onChange={(event) => setBox("sideTitles", (event.target as HTMLInputElement).checked)}
								/>
							</div>
							<p class="help" style="margin:0">
								Le fond est l'image ou la couleur du verso. Les cartes en éventail, de gauche à droite :
							</p>
							{fanSlots.map((slot, index) => (
								<div class="field text-field" key={index}>
									<label for={`box-card-${index}`}>Carte {index + 1}</label>
									<select
										id={`box-card-${index}`}
										value={slot}
										onChange={(event) => {
											const value = (event.target as HTMLSelectElement).value;
											const cards = [...fanSlots];
											cards[index] = value;
											const chosen = cards.filter(Boolean);
											setBox("cards", chosen.length ? chosen : undefined);
										}}
									>
										<option value="">{box.cards.length ? "— aucune —" : "automatique"}</option>
										{Cards.map((card) => (
											<option key={cardId(card)} value={cardId(card)}>
												{cardLabel(card)}
											</option>
										))}
									</select>
								</div>
							))}
						</div>
					)}
				</section>
				<section class="panel sticky">
					<h2>Résultat</h2>
					<DropZone
						class="editor-stage"
						onImages={(names) => {
							if (!names[0]) return;
							setMode("image");
							setBox("image", names[0]);
						}}
						onError={setError}
					>
						<DrawingImage
							class="box-preview"
							draw={() => (guides ? boxGuides(boxDrawing(context)) : boxDrawing(context))}
							deps={[context, guides]}
							alt="Couvercle de la boîte"
						/>
					</DropZone>
					<label style="display:flex;gap:8px;align-items:center;margin-top:10px">
						<input type="checkbox" checked={guides} onChange={() => setGuides(!guides)} />
						Afficher les repères : découpe (rose), plis (pointillés), zones de texte des côtés (bleu)
					</label>
					{dpi !== undefined && dpi < MIN_DPI && (
						<p class="help" style="color:var(--warn)">
							Image un peu petite pour l'impression : environ {Math.round(dpi)} dpi (il en faut {MIN_DPI}, soit 2067
							pixels de large). Elle sera agrandie et un peu floue.
						</p>
					)}
				</section>
			</div>
		</>
	);
}
