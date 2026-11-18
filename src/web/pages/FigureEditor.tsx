import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { cardId } from "../../core/card.js";
import type { DeckContext } from "../../core/drawing.js";
import type { FigureConfig, FigureKey, Point } from "../../core/figures.js";
import { imageResolutions, MIN_DPI } from "../../core/quality.js";
import { DropZone, ImageChoices, ImportButton, Notice, PageTitle, Slider } from "../components.js";
import { faceDeps } from "../hooks.js";
import { cardById, cardLabel, FIGURE_CARDS } from "../labels.js";
import { cutFace, DrawingImage } from "../render.js";
import { update, type Project } from "../store.js";

type End = "from" | "to";

function setFigure(key: FigureKey, change: (figure: FigureConfig) => FigureConfig) {
	update((project) => {
		const next = change(project.figures[key] ?? {});
		const figures = { ...project.figures, [key]: next };
		return { file: project.file, figures };
	});
}

const round = (point: Point): Point => [Math.round(point[0]), Math.round(point[1])];

// The source image with the band: the grey part is dropped and replaced by the
// light half turned around the middle of the band
function BandEditor({
	url,
	size,
	figure,
	placing,
	bandWidth,
	frame,
	onBand,
	onPlaced,
}: {
	url: string;
	size: { width: number; height: number };
	figure: FigureConfig;
	placing: End | undefined;
	bandWidth: number;
	frame: { width: number; height: number };
	onBand: (band: { from: Point; to: Point }) => void;
	onPlaced: (next: End | undefined) => void;
}) {
	const svg = useRef<SVGSVGElement>(null);
	const [dragging, setDragging] = useState<End>();
	// The band being placed or moved, saved when the pointer is released
	const [draft, setDraft] = useState(figure.band);
	useEffect(() => setDraft(figure.band), [figure.band]);
	const toImage = (event: PointerEvent): Point => {
		const element = svg.current;
		if (!element) return [0, 0];
		const point = element.createSVGPoint();
		point.x = event.clientX;
		point.y = event.clientY;
		const p = point.matrixTransform(element.getScreenCTM()?.inverse());
		return [Math.max(0, Math.min(size.width, p.x)), Math.max(0, Math.min(size.height, p.y))];
	};
	const band = draft;

	const onPointerDown = (event: PointerEvent) => {
		const end = (event.target as Element).closest?.("[data-end]")?.getAttribute("data-end") as End | null;
		if (end && !placing) {
			setDragging(end);
			svg.current?.setPointerCapture(event.pointerId);
			return;
		}
		if (!placing) return;
		const p = round(toImage(event));
		if (placing === "from") {
			setDraft({ from: p, to: p });
			onPlaced("to");
		} else if (band) {
			if (p[0] !== band.from[0] || p[1] !== band.from[1]) onBand({ from: band.from, to: p });
			onPlaced(undefined);
		}
	};
	const onPointerMove = (event: PointerEvent) => {
		if (placing === "to" && band) setDraft({ from: band.from, to: round(toImage(event)) });
		else if (dragging && band) setDraft({ ...band, [dragging]: round(toImage(event)) });
	};
	const onPointerUp = () => {
		if (dragging && draft) onBand(draft);
		setDragging(undefined);
	};

	let overlay = null;
	if (band) {
		const [x1, y1] = band.from;
		const [x2, y2] = band.to;
		const length = Math.hypot(x2 - x1, y2 - y1);
		const unit = Math.max(size.width, size.height) / 100;
		const mid = [(x1 + x2) / 2, (y1 + y2) / 2];
		let shade = null;
		if (length > 1) {
			const d = [(x2 - x1) / length, (y2 - y1) / length];
			let n = [-d[1], d[0]];
			// keep the side of the top-center of the image (where the head is)
			if ((size.width / 2 - mid[0]) * n[0] + (0 - mid[1]) * n[1] < 0) n = [-n[0], -n[1]];
			const far = 4 * (size.width + size.height);
			const a = [mid[0] - d[0] * far, mid[1] - d[1] * far];
			const b = [mid[0] + d[0] * far, mid[1] + d[1] * far];
			const points = [a, b, [b[0] - n[0] * far, b[1] - n[1] * far], [a[0] - n[0] * far, a[1] - n[1] * far]];
			const fit = Math.min(frame.width / size.width, frame.height / size.height) * (figure.scale ?? 1);
			shade = (
				<>
					<polygon points={points.map((p) => p.join(",")).join(" ")} fill="rgba(30,25,20,.55)" />
					<line
						x1={a[0]}
						y1={a[1]}
						x2={b[0]}
						y2={b[1]}
						stroke="#fff"
						stroke-width={unit * 0.25}
						stroke-dasharray={`${unit} ${unit}`}
					/>
					<line x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(255,190,40,.5)" stroke-width={bandWidth / fit} />
				</>
			);
		}
		overlay = (
			<g>
				{shade}
				<path
					d={`M${mid[0] - unit} ${mid[1]}h${2 * unit}M${mid[0]} ${mid[1] - unit}v${2 * unit}`}
					stroke="#fff"
					stroke-width={unit * 0.35}
				/>
				{(["from", "to"] as const).map((end) => (
					<circle
						key={end}
						data-end={end}
						class="handle"
						cx={band[end][0]}
						cy={band[end][1]}
						r={unit * 1.6}
						fill="#1f6feb"
						stroke="#fff"
						stroke-width={unit * 0.4}
					>
						<title>Faire glisser pour déplacer ce bout de la bande</title>
					</circle>
				))}
			</g>
		);
	}

	return (
		<svg
			ref={svg}
			class={`source-svg ${placing ? "placing" : ""}`}
			viewBox={`0 0 ${size.width} ${size.height}`}
			onPointerDown={onPointerDown}
			onPointerMove={onPointerMove}
			onPointerUp={onPointerUp}
			role="img"
			aria-label="Image source de la figure"
		>
			<image href={url} width={size.width} height={size.height} />
			{overlay}
		</svg>
	);
}

export function FigureEditor({ project, context, id }: { project: Project; context: DeckContext; id?: string }) {
	const card = (id && cardById(id)) || FIGURE_CARDS.find((card) => card.rank.isFigure) || FIGURE_CARDS[0];
	const key = cardId(card) as FigureKey;
	const figure = project.figures[key] ?? {};
	const [snapshot, setSnapshot] = useState<FigureConfig>(figure);
	const [placing, setPlacing] = useState<End>();
	const [error, setError] = useState<string>();
	// A new card: forget the state of the previous one
	useEffect(() => {
		setSnapshot(project.figures[key] ?? {});
		setPlacing(undefined);
		setError(undefined);
	}, [key]);

	useEffect(() => {
		document.querySelector('.figure-picker [aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
	}, [key]);

	const blob = figure.image ? project.images[figure.image] : undefined;
	const url = useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);
	useEffect(() => () => url && URL.revokeObjectURL(url), [url]);
	const asset = figure.image ? context.images.get(figure.image) : undefined;

	const { frame } = context.settings.border;
	const set = (change: (figure: FigureConfig) => FigureConfig) => setFigure(key, change);
	const chooseImage = (image: string | undefined) => {
		set((current) => {
			const { band: _, ...rest } = current;
			return { ...rest, image };
		});
		// A new image needs its own band (figures only, jokers are usually whole)
		setPlacing(image && card.rank.isFigure ? "from" : undefined);
	};
	const dpi = imageResolutions(context).find((resolution) => resolution.use === key)?.dpi;
	const changed = JSON.stringify(figure) !== JSON.stringify(snapshot);

	return (
		<>
			<PageTitle title={`Figures : ${cardLabel(card)}`} />
			<nav class="figure-picker" aria-label="Choisir une figure">
				{FIGURE_CARDS.map((other) => (
					<a key={cardId(other)} href={`#/figures/${cardId(other)}`} aria-current={other === card ? "page" : undefined}>
						<DrawingImage class="card-img" draw={() => cutFace(context, other)} deps={faceDeps(context, other)} alt="" />
						{cardLabel(other)}
					</a>
				))}
			</nav>
			{error && <Notice kind="error">{error}</Notice>}
			<div class="workspace even">
				<section class="panel">
					<h2>Image</h2>
					<div class="toolbar">
						<ImportButton
							onImages={(names) => {
								setError(undefined);
								if (names[0]) chooseImage(names[0]);
							}}
							onError={setError}
						/>
						<button
							type="button"
							class={`button ${placing ? "active" : ""}`}
							disabled={!figure.image}
							onClick={() => setPlacing(placing ? undefined : "from")}
						>
							{placing === "from"
								? "Cliquez le 1er bout…"
								: placing === "to"
									? "Cliquez le 2e bout…"
									: "Placer la bande"}
						</button>
						<button
							type="button"
							class="button"
							disabled={!figure.band}
							onClick={() => {
								set(({ band: _, ...rest }) => rest);
								setPlacing(undefined);
							}}
						>
							Sans bande
						</button>
					</div>
					<p class="help" style="margin-bottom:12px">
						{card.rank.isJoker
							? "Sans bande, l'image entière est dessinée dans le cadre. Pour une image tête-bêche, placez la bande."
							: "Placez la bande en cliquant ses deux bouts sur l'image (ou faites glisser les poignées) : la moitié avec la tête est gardée, puis retournée pour dessiner l'autre moitié."}
					</p>
					<DropZone
						class="editor-stage"
						onImages={(names) => names[0] && chooseImage(names[0])}
						onError={setError}
					>
						{url && asset ? (
							<BandEditor
								url={url}
								size={asset}
								figure={figure}
								placing={placing}
								bandWidth={context.settings.band.width}
								frame={{ width: frame.right - frame.left, height: frame.bottom - frame.top }}
								onBand={(band) => set((current) => ({ ...current, band }))}
								onPlaced={setPlacing}
							/>
						) : (
							<p class="empty">Importez une image ou glissez-la ici (PNG, JPEG ou WebP).</p>
						)}
					</DropZone>
					<h2 style="margin:16px 0 8px;font-size:15px">Images du jeu</h2>
					<ImageChoices context={context} images={project.images} selected={figure.image} onSelect={chooseImage} />
				</section>
				<section class="panel sticky">
					<h2>Résultat</h2>
					<div class="controls">
						<label for="figure-name">Prénom</label>
						<input
							id="figure-name"
							class="wide"
							type="text"
							value={figure.name ?? ""}
							autocomplete="off"
							onInput={(event) => {
								const name = (event.target as HTMLInputElement).value;
								set((current) => ({ ...current, name: name || undefined }));
							}}
						/>
						<Slider
							id="figure-scale"
							label="Zoom"
							value={figure.scale ?? 1}
							min={0.5}
							max={2.5}
							step={0.01}
							format={(v) => v.toFixed(2)}
							onInput={(scale) => set((current) => ({ ...current, scale: scale === 1 ? undefined : scale }))}
						/>
						{([0, 1] as const).map((axis) => (
							<Slider
								key={axis}
								id={`figure-offset-${axis}`}
								label={axis === 0 ? "Décalage horizontal" : "Décalage vertical"}
								value={figure.offset?.[axis] ?? 0}
								min={-500}
								max={500}
								step={1}
								onInput={(value) =>
									set((current) => {
										const offset: Point = [...(current.offset ?? [0, 0])];
										offset[axis] = value;
										return { ...current, offset: offset[0] || offset[1] ? offset : undefined };
									})
								}
							/>
						))}
					</div>
					<DrawingImage
						class="card-img result-card"
						draw={() => cutFace(context, card)}
						deps={faceDeps(context, card)}
						alt={`${cardLabel(card)}, résultat`}
					/>
					{dpi !== undefined && dpi < MIN_DPI && (
						<p class="help" style="color:var(--warn)">
							Image un peu petite pour l'impression : environ {Math.round(dpi)} dpi (il en faut {MIN_DPI}). Elle sera un
							peu floue.
						</p>
					)}
					<div class="buttons" style="margin-top:12px">
						<button
							type="button"
							class="button"
							disabled={!changed}
							onClick={() => {
								set(() => snapshot);
								setPlacing(undefined);
							}}
						>
							Annuler les changements
						</button>
						<a class="button" href="#/">
							Voir tout le jeu
						</a>
					</div>
				</section>
			</div>
		</>
	);
}
