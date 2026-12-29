import { useEffect, useRef, useState } from "preact/hooks";
import type { DeckContext } from "../../core/drawing.js";
import type { FigureKey } from "../../core/figures.js";
import { imageResolutions, MIN_DPI } from "../../core/quality.js";
import { Notice, PageTitle } from "../components.js";
import { download } from "../deckZip.js";
import { exportPrint, isAppleMobile, type ExportProgress } from "../exportPrint.js";
import { FIGURE_CARDS, labelOfUse } from "../labels.js";
import { cardId } from "../../core/card.js";
import { buildContext } from "../hooks.js";
import type { Project } from "../store.js";

type State =
	| { step: "idle" }
	| { step: "working"; progress: ExportProgress }
	| { step: "done"; zip: Blob; boxDpi: number; seconds: number }
	| { step: "error"; message: string };

const fileName = (title: string) =>
	`${title.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "jeu"}-impression.zip`;

export function PrintPage({ project, context }: { project: Project; context: DeckContext }) {
	const [state, setState] = useState<State>({ step: "idle" });
	const abort = useRef<AbortController>();
	useEffect(() => () => abort.current?.abort(), []);

	const lowResolution = imageResolutions(context).filter((resolution) => resolution.dpi < MIN_DPI);
	const withoutImage = FIGURE_CARDS.filter((card) => !context.figures[cardId(card) as FigureKey]?.image);

	const start = async () => {
		abort.current = new AbortController();
		const began = performance.now();
		setState({ step: "working", progress: { done: 0, total: 1, name: "" } });
		try {
			const { zip, boxDpi } = await exportPrint(
				await buildContext(project, "full"),
				(progress) => setState({ step: "working", progress }),
				abort.current.signal,
			);
			setState({ step: "done", zip, boxDpi, seconds: Math.round((performance.now() - began) / 1000) });
			download(zip, fileName(context.title));
		} catch (error) {
			if (error instanceof DOMException && error.name === "AbortError") setState({ step: "idle" });
			else setState({ step: "error", message: error instanceof Error ? error.message : String(error) });
		}
	};

	return (
		<>
			<PageTitle title="Imprimer" />
			<p class="lead">
				Les fichiers à envoyer à meinspiel.de, dans un zip : les 54 faces, le verso et la boîte, au format « Spielkarten
				59 × 91 mm », 600 dpi, avec le fond perdu.
			</p>
			<div class="workspace even">
				<section class="panel">
					<h2>Avant d'imprimer</h2>
					<ul class="checklist">
						<li>
							{withoutImage.length ? <span class="bad">!</span> : <span class="good">✓</span>}
							<span>
								{withoutImage.length
									? `${withoutImage.length} figure${withoutImage.length > 1 ? "s" : ""} sans image : elle${withoutImage.length > 1 ? "s" : ""} n'aur${withoutImage.length > 1 ? "ont" : "a"} que ${withoutImage.length > 1 ? "leurs" : "son"} cadre et ${withoutImage.length > 1 ? "leurs" : "ses"} coins.`
									: "Toutes les figures et les jokers ont une image."}
							</span>
						</li>
						<li>
							{lowResolution.length ? <span class="bad">!</span> : <span class="good">✓</span>}
							<span>
								{lowResolution.length ? (
									<>
										Images un peu petites (moins de {MIN_DPI} dpi), qui seront floues :
										<ul>
											{lowResolution.map((resolution) => (
												<li key={resolution.use}>
													{labelOfUse(resolution.use)} : {Math.round(resolution.dpi)} dpi
												</li>
											))}
										</ul>
									</>
								) : (
									"Toutes les images ont une résolution suffisante."
								)}
							</span>
						</li>
						<li>
							<span class="good">✓</span>
							<span>
								Boîte : {context.settings.box.image ? "votre image du couvercle." : "couvercle composé automatiquement."}{" "}
								<a href="#/boite">Vérifier</a>
							</span>
						</li>
					</ul>
					{isAppleMobile() && (
						<Notice>
							Sur iPhone et iPad, la boîte est préparée à 300 dpi (Safari ne peut pas dessiner d'image plus grande). Pour
							600 dpi, utilisez un ordinateur.
						</Notice>
					)}
					<div style="margin-top:18px">
						{state.step === "working" ? (
							<>
								<div class="progress" role="progressbar" aria-valuemin={0} aria-valuemax={state.progress.total} aria-valuenow={state.progress.done}>
									<div style={{ width: `${(100 * state.progress.done) / state.progress.total}%` }} />
								</div>
								<p class="help">
									Fichier {Math.min(state.progress.done + 1, state.progress.total)} sur {state.progress.total}
									{state.progress.name && ` : ${state.progress.name}`}
								</p>
								<button type="button" class="button" onClick={() => abort.current?.abort()}>
									Annuler
								</button>
							</>
						) : (
							<button type="button" class="button primary big" onClick={start}>
								Préparer les fichiers d'impression
							</button>
						)}
					</div>
					{state.step === "done" && (
						<Notice kind="ok">
							Fichiers prêts en {state.seconds} s ({(state.zip.size / 1024 / 1024).toFixed(0)} Mo
							{state.boxDpi < 600 && ", boîte à 300 dpi"}).{" "}
							<button type="button" class="button small" onClick={() => download(state.zip, fileName(context.title))}>
								Télécharger à nouveau
							</button>
						</Notice>
					)}
					{state.step === "error" && <Notice kind="error">La préparation a échoué : {state.message}</Notice>}
				</section>
				<section class="panel">
					<h2>Commander chez meinspiel.de</h2>
					<ol class="steps">
						<li>
							Choisissez les cartes à jouer au format <b>59 × 91 mm</b> (54 cartes).
						</li>
						<li>Envoyez les faces dans l'ordre, fichiers 01 à 54.</li>
						<li>Envoyez <b>back.png</b> comme dos, le même pour toutes les cartes.</li>
						<li>
							Pour la boîte, choisissez la boîte <b>« Spielkarten-Box 1 »</b>. Puis envoyez <b>box.jpg</b>. (box_guides.png sert seulement à vérifier la découpe et les
							plis : ne l'envoyez pas).
						</li>
						<li>
							Vérifiez l'aperçu de meinspiel : la découpe peut être décalée de 1,5 mm, les coins sont arrondis à 5 mm.
						</li>
					</ol>
					<p class="help" style="margin-top:12px">
						La préparation se fait dans votre navigateur et prend environ une minute. Le zip pèse une centaine de mégaoctets.
					</p>
				</section>
			</div>
		</>
	);
}
