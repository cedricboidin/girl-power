import { useEffect, useState } from "preact/hooks";
import { fitPattern, patternMargins } from "../../core/backFit.js";
import type { BackSettings } from "../../core/cards.js";
import type { DeckContext } from "../../core/drawing.js";
import type { Box } from "../../core/glyph.js";
import { imageResolutions, MIN_DPI } from "../../core/quality.js";
import { setAt } from "../../core/theme.js";
import { DropZone, ImageChoices, ImportButton, Notice, PageTitle, Slider } from "../components.js";
import { backDeps } from "../hooks.js";
import { patternBounds } from "../patternBounds.js";
import { cutBack, DrawingImage } from "../render.js";
import { update, type Project } from "../store.js";

type BackKey = keyof BackSettings;

function setBack(key: BackKey, value: unknown) {
	update((project) => ({ file: setAt(project.file, `back.${key}`, value), figures: project.figures }));
}

function setBackValues(values: Partial<BackSettings>) {
	update((project) => {
		let file = project.file;
		for (const [key, value] of Object.entries(values)) file = setAt(file, `back.${key}`, value);
		return { file, figures: project.figures };
	});
}

const mm = (value: number) => `${value.toFixed(1).replace(".", ",")} mm`;

export function BackEditor({ project, context }: { project: Project; context: DeckContext }) {
	const back = context.settings.back;
	const [mode, setMode] = useState<"image" | "pattern">(back.image ? "image" : "pattern");
	const [snapshot] = useState(project.file.back);
	const [error, setError] = useState<string>();
	const [margin, setMargin] = useState(4);
	const [bounds, setBounds] = useState<Box>();
	const blob = back.image ? project.images[back.image] : undefined;
	const image = back.image ? context.images.get(back.image) : undefined;

	// The deck may change elsewhere (opened deck, other tab)
	useEffect(() => {
		if (back.image) setMode("image");
	}, [back.image]);

	useEffect(() => {
		setBounds(undefined);
		if (blob) patternBounds(blob).then(setBounds, () => setBounds(undefined));
	}, [blob]);

	const chooseImage = (name: string | undefined) => {
		setError(undefined);
		setBackValues({ image: name, scale: undefined, offset: undefined } as Partial<BackSettings>);
		if (name) setMode("image");
	};
	const margins = image && bounds ? patternMargins(image, bounds, back) : undefined;
	// A pattern is worth placing when the image has a plain border around it
	const hasBorder =
		image && bounds && (bounds.width < image.width * 0.97 || bounds.height < image.height * 0.97);
	const dpi = imageResolutions(context).find((resolution) => resolution.use === "back")?.dpi;
	const changed = JSON.stringify(project.file.back) !== JSON.stringify(snapshot);

	return (
		<>
			<PageTitle title="Verso" />
			<p class="lead">
				Le dos de toutes les cartes : une image, ou un motif simple aux couleurs de votre choix. Gardez-le symétrique
				pour qu'il ne trahisse pas le sens des cartes.
			</p>
			{error && <Notice kind="error">{error}</Notice>}
			<div class="workspace">
				<section class="panel">
					<div class="segmented" role="group" aria-label="Type de verso">
						<button
							type="button"
							aria-pressed={mode === "image"}
							onClick={() => setMode("image")}
						>
							Une image
						</button>
						<button
							type="button"
							aria-pressed={mode === "pattern"}
							onClick={() => {
								setMode("pattern");
								setBack("image", undefined);
							}}
						>
							Un motif simple
						</button>
					</div>

					{mode === "image" ? (
						<>
							<div class="toolbar">
								<ImportButton onImages={(names) => names[0] && chooseImage(names[0])} onError={setError} />
								<span class="help">ou glissez une image sur la carte</span>
							</div>
							{back.image && (
								<div class="controls">
									<Slider
										id="back-scale"
										label="Zoom"
										value={back.scale}
										min={0.5}
										max={2.5}
										step={0.001}
										format={(v) => v.toFixed(3)}
										onInput={(value) => setBack("scale", value === 1 ? undefined : value)}
									/>
									{([0, 1] as const).map((axis) => (
										<Slider
											key={axis}
											id={`back-offset-${axis}`}
											label={axis === 0 ? "Décalage horizontal" : "Décalage vertical"}
											value={back.offset[axis]}
											min={-600}
											max={600}
											step={1}
											onInput={(value) => {
												const offset: [number, number] = [...back.offset];
												offset[axis] = value;
												setBack("offset", offset[0] || offset[1] ? offset : undefined);
											}}
										/>
									))}
								</div>
							)}
							{hasBorder && image && bounds && (
								<div class="panel" style="background:var(--surface-2);margin-bottom:16px">
									<h2 style="font-size:15px;margin-bottom:6px">Placer le motif</h2>
									<p class="help" style="margin:0 0 10px">
										L'image a un fond uni autour de son motif : placez le motif au centre de la carte, avec une marge
										autour. La découpe peut être décalée de 1,5 mm, gardez au moins 3 mm.
									</p>
									<div class="controls" style="margin-bottom:10px">
										<Slider
											id="back-margin"
											label="Marge"
											value={margin}
											min={0}
											max={10}
											step={0.5}
											format={mm}
											onInput={setMargin}
										/>
									</div>
									<button
										type="button"
										class="button"
										onClick={() => {
											const placement = fitPattern(image, bounds, margin);
											setBackValues({ scale: placement.scale, offset: placement.offset });
										}}
									>
										Placer le motif avec cette marge
									</button>
									{margins && (
										<p class="help">
											Marges actuelles : {mm(margins.top)} en haut, {mm(margins.bottom)} en bas, {mm(margins.left)} à
											gauche, {mm(margins.right)} à droite.
										</p>
									)}
								</div>
							)}
							<ImageChoices context={context} images={project.images} selected={back.image || undefined} onSelect={chooseImage} />
						</>
					) : (
						<div class="fields">
							{(
								[
									["color", "Couleur du verso"],
									["patternColor", "Couleur du motif"],
								] as const
							).map(([key, label]) => (
								<div class="field" key={key}>
									<label for={`back-${key}`}>{label}</label>
									<input
										id={`back-${key}`}
										type="color"
										value={back[key]}
										onInput={(event) => setBack(key, (event.target as HTMLInputElement).value)}
									/>
								</div>
							))}
							<div class="controls" style="grid-column:1/-1">
								<Slider
									id="back-pattern-margin"
									label="Marge"
									value={back.margin}
									min={0}
									max={200}
									step={1}
									onInput={(value) => setBack("margin", value)}
								/>
								<Slider
									id="back-pattern-scale"
									label="Taille du motif"
									value={back.scale}
									min={0.5}
									max={1.5}
									step={0.01}
									format={(v) => v.toFixed(2)}
									onInput={(value) => setBack("scale", value === 1 ? undefined : value)}
								/>
							</div>
						</div>
					)}
				</section>
				<section class="panel sticky">
					<h2>Résultat</h2>
					<DropZone class="editor-stage" onImages={(names) => names[0] && chooseImage(names[0])} onError={setError}>
						<DrawingImage class="card-img result-card" draw={() => cutBack(context)} deps={backDeps(context)} alt="Verso" />
					</DropZone>
					{dpi !== undefined && dpi < MIN_DPI && (
						<p class="help" style="color:var(--warn)">
							Image un peu petite pour l'impression : environ {Math.round(dpi)} dpi (il en faut {MIN_DPI}).
						</p>
					)}
					<div class="buttons" style="margin-top:12px">
						<button
							type="button"
							class="button"
							disabled={!changed}
							onClick={() => update((p) => ({ file: setAt(p.file, "back", snapshot), figures: p.figures }))}
						>
							Annuler les changements
						</button>
					</div>
				</section>
			</div>
		</>
	);
}
