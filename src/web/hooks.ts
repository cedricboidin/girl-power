import { useEffect, useState } from "preact/hooks";
import type { DeckContext, ImageAsset } from "../core/drawing.js";
import type { CardDefinition } from "../core/card.js";
import { figureKey } from "../core/cards.js";
import type { DeckSettings } from "../core/config.js";
import { resolveSettings, type DeckFile } from "../core/settings.js";
import { imageAsset, loadFonts, type ImageQuality } from "./assets.js";
import { DEFAULT_TITLE, getProject, getSaveState, subscribe, subscribeSaveState, type Project } from "./store.js";

export function useProject(): Project {
	const [project, setProject] = useState(getProject);
	useEffect(() => subscribe(setProject), []);
	return project;
}

export function useSaveState() {
	const [state, setState] = useState(getSaveState);
	useEffect(() => subscribeSaveState(setState), []);
	return state;
}

// Everything needed to draw the deck (fonts and images converted), or undefined
// while it is being prepared. The previous context stays until the new one is ready.
export function useDeckContext(project: Project | undefined): DeckContext | undefined {
	const [context, setContext] = useState<DeckContext>();
	useEffect(() => {
		if (!project) return;
		let cancelled = false;
		buildContext(project).then(
			(next) => !cancelled && setContext(next),
			(error) => console.error(error),
		);
		return () => {
			cancelled = true;
		};
	}, [project]);
	return context;
}

// The same settings object as long as deck.json does not change, so that the
// drawings depending only on the figures are not redrawn
const settingsCache = new WeakMap<DeckFile, DeckSettings>();
function settingsOf(file: DeckFile): DeckSettings {
	let settings = settingsCache.get(file);
	if (!settings) {
		settings = resolveSettings(file);
		settingsCache.set(file, settings);
	}
	return settings;
}

// Images on screen are reduced (see assets.ts); the print export uses the originals
export async function buildContext(project: Project, quality: ImageQuality = "preview"): Promise<DeckContext> {
	const settings = settingsOf(project.file);
	const entries = await Promise.all(
		Object.entries(project.images).map(async ([name, blob]) => [name, await imageAsset(blob, quality)] as const),
	);
	return {
		title: project.file.title || DEFAULT_TITLE,
		settings,
		figures: project.figures,
		fonts: await loadFonts(settings),
		images: new Map<string, ImageAsset>(entries),
	};
}

// Current route, from the hash of the address: "#/style" → ["style"]
export function useRoute(): string[] {
	const read = () => location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
	const [route, setRoute] = useState(read);
	useEffect(() => {
		const onChange = () => {
			setRoute(read());
			window.scrollTo(0, 0);
		};
		window.addEventListener("hashchange", onChange);
		return () => window.removeEventListener("hashchange", onChange);
	}, []);
	return route;
}

// What the drawing of a face depends on: it is redrawn only when one changes
export function faceDeps(context: DeckContext, card: CardDefinition): unknown[] {
	const figure = context.figures[figureKey(card)];
	return [context.settings, context.fonts, context.title, figure, figure?.image && context.images.get(figure.image)];
}

export function backDeps(context: DeckContext): unknown[] {
	const { image } = context.settings.back;
	return [context.settings, image && context.images.get(image)];
}
