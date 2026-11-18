import { useMemo, useState } from "preact/hooks";
import { Cards, cardId } from "../../core/card.js";
import { DeckConfig } from "../../core/config.js";
import type { DeckContext } from "../../core/drawing.js";
import type { FigureKey } from "../../core/figures.js";
import { resolveSettings, type DeckFile } from "../../core/settings.js";
import {
	FIELDS,
	GROUPS,
	THEMES,
	applyTheme,
	fieldValue,
	getAt,
	setAt,
	type Field,
	type Theme,
} from "../../core/theme.js";
import { Notice, PageTitle } from "../components.js";
import { backDeps, faceDeps } from "../hooks.js";
import { cardById, cardLabel } from "../labels.js";
import { cutBack, cutFace, DrawingImage } from "../render.js";
import { update, type Project } from "../store.js";

const setFile = (change: (file: DeckFile) => DeckFile) =>
	update((project) => ({ file: change(project.file), figures: project.figures }));

function swatches(theme: Theme) {
	const settings = resolveSettings(theme.file);
	return [
		settings.background,
		settings.colors.red,
		settings.suitColors.Diamond ?? settings.colors.red,
		settings.colors.black,
		settings.suitColors.Club ?? settings.colors.black,
		settings.back.color,
	];
}

function FieldInput({ field, file }: { field: Field; file: DeckFile }) {
	const id = `field-${field.path.replace(/\./g, "-")}`;
	const value = fieldValue(file, field);
	const set = (next: unknown) => setFile((current) => setAt(current, field.path, next));
	const help = field.help && <p class="help">{field.help}</p>;

	switch (field.type) {
		case "color": {
			const followsFallback = field.fallback && getAt(file, field.path) === undefined;
			return (
				<div class="field color-field">
					<label for={id}>{field.label}</label>
					<input
						id={id}
						type="color"
						value={String(value)}
						onInput={(event) => set((event.target as HTMLInputElement).value)}
					/>
					{field.fallback && !followsFallback && (
						<button type="button" class="button small reset" onClick={() => set(undefined)}>
							Même couleur que {FIELDS.find((other) => other.path === field.fallback)?.label.toLowerCase()}
						</button>
					)}
					{help}
				</div>
			);
		}
		case "number": {
			const number = Number(value);
			const decimals = String(field.step ?? 1).split(".")[1]?.length ?? 0;
			return (
				<div class="field slider">
					<label for={id}>{field.label}</label>
					<input
						id={id}
						type="range"
						min={field.min}
						max={field.max}
						step={field.step}
						value={number}
						onInput={(event) => set(Number((event.target as HTMLInputElement).value))}
					/>
					<output for={id}>{number.toFixed(decimals)}</output>
					{help}
				</div>
			);
		}
		case "text":
			return (
				<div class="field text-field">
					<label for={id}>{field.label}</label>
					<input
						id={id}
						type="text"
						value={field.path === "box.title" ? String(getAt(file, field.path) ?? "") : String(value)}
						placeholder={String(getAt(DeckConfig, field.path) ?? "")}
						onInput={(event) => {
							const text = (event.target as HTMLInputElement).value;
							set(text === "" ? undefined : text);
						}}
					/>
					{help}
				</div>
			);
		case "choice":
			return (
				<div class="field text-field">
					<label for={id}>{field.label}</label>
					<select id={id} value={String(value)} onChange={(event) => set((event.target as HTMLSelectElement).value)}>
						{field.options?.map((option) => (
							<option key={option.value} value={option.value}>
								{option.label}
							</option>
						))}
					</select>
					{help}
				</div>
			);
		case "boolean":
			return (
				<div class="field">
					<label for={id}>{field.label}</label>
					<input
						id={id}
						type="checkbox"
						checked={Boolean(value)}
						onChange={(event) => set((event.target as HTMLInputElement).checked)}
					/>
					{help}
				</div>
			);
	}
}

// Cards showing most settings at once
function sampleCards(context: DeckContext) {
	const figure =
		Cards.find((card) => card.rank.isFigure && card.suit.color === "red" && context.figures[cardId(card) as FigureKey]?.image) ??
		cardById("Queen_of_Heart");
	return [
		cardById("Ace_of_Heart"),
		cardById("Ten_of_Club"),
		figure,
		cardById("Seven_of_Diamond"),
		cardById("Joker_of_Club"),
	].filter((card) => card !== undefined);
}

export function StylePage({ project, context }: { project: Project; context: DeckContext }) {
	const [before, setBefore] = useState<{ file: DeckFile; theme: string }>();
	const cards = useMemo(() => sampleCards(context), [context]);

	const choose = (theme: Theme) => {
		setBefore({ file: project.file, theme: theme.label });
		setFile((file) => applyTheme(file, theme));
	};

	return (
		<>
			<PageTitle title="Style" />
			<p class="lead">
				Les couleurs et les détails de toutes les cartes. Partez d'un thème, puis ajustez : l'aperçu se met à jour
				aussitôt.
			</p>
			<div class="workspace">
				<div>
					<section class="panel" style="margin-bottom:16px">
						<h2>Thèmes de départ</h2>
						<div class="themes">
							{THEMES.map((theme) => (
								<button type="button" class="theme" key={theme.id} onClick={() => choose(theme)}>
									<strong>{theme.label}</strong>
									<span class="swatches" aria-hidden="true">
										{swatches(theme).map((color, i) => (
											<span class="swatch" key={i} style={{ background: color }} />
										))}
									</span>
									<span>{theme.description}</span>
								</button>
							))}
						</div>
						{before && (
							<Notice kind="ok">
								Thème « {before.theme} » appliqué. Les images et leurs réglages n'ont pas changé.{" "}
								<button
									type="button"
									class="button small"
									onClick={() => {
										setFile(() => before.file);
										setBefore(undefined);
									}}
								>
									Revenir au style d'avant
								</button>
							</Notice>
						)}
					</section>
					<section class="panel">
						{GROUPS.map((group) => (
							<fieldset class="field-group" key={group.id}>
								<legend>{group.label}</legend>
								<div class="fields">
									{FIELDS.filter((field) => field.group === group.id).map((field) => (
										<FieldInput key={field.path} field={field} file={project.file} />
									))}
								</div>
							</fieldset>
						))}
					</section>
				</div>
				<aside class="panel sticky" aria-label="Aperçu">
					<h2>Aperçu</h2>
					<div class="preview-cards">
						{cards.map((card) => (
							<DrawingImage
								key={cardId(card)}
								class="card-img"
								draw={() => cutFace(context, card)}
								deps={faceDeps(context, card)}
								alt={cardLabel(card)}
							/>
						))}
						<DrawingImage class="card-img" draw={() => cutBack(context)} deps={backDeps(context)} alt="Verso" />
					</div>
				</aside>
			</div>
		</>
	);
}
