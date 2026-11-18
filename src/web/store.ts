// The deck being edited: its settings (deck.json), its figures (figures.json) and
// its images, kept in the browser (IndexedDB) between visits. The default deck is
// Girl Power, read from public/decks/girlpower/.
import { createStore, del, get, keys, set } from "idb-keyval";
import type { Figures } from "../core/figures.js";
import { validateFigures } from "../core/figures.js";
import { resolveSettings, usedImages, type DeckFile } from "../core/settings.js";
import { validateDeckFile } from "../core/theme.js";
import { publicUrl } from "./assets.js";

export type Project = {
	file: DeckFile;
	figures: Figures;
	images: Record<string, Blob>;
};

export const DEFAULT_TITLE = "Girl Power";

const database = createStore("girl-power", "deck");
const PROJECT_KEY = "project";
const imageKey = (name: string) => `image:${name}`;

// Images are stored as bytes: Safari refuses Blobs in IndexedDB in private browsing
type StoredImage = { type: string; bytes: ArrayBuffer };
async function storeImage(name: string, blob: Blob) {
	await set(imageKey(name), { type: blob.type, bytes: await blob.arrayBuffer() } satisfies StoredImage, database);
}
async function readImage(name: string): Promise<Blob | undefined> {
	const stored = await get<StoredImage | Blob>(imageKey(name), database);
	if (!stored) return undefined;
	if (stored instanceof Blob) return stored;
	return new Blob([stored.bytes], { type: stored.type });
}

// Storage may be unavailable (private browsing, full disk): the deck then only
// lives in the page, and the header says it is not saved
async function persist(action: () => Promise<unknown>) {
	try {
		await action();
	} catch (error) {
		console.warn("Enregistrement impossible dans ce navigateur", error);
		setSaveState("error");
	}
}

type Listener = (project: Project) => void;
let current: Project = { file: {}, figures: {}, images: {} };
const listeners = new Set<Listener>();

export const getProject = () => current;

export function subscribe(listener: Listener): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

// Save state shown in the header
export type SaveState = "saved" | "saving" | "error";
let saveState: SaveState = "saved";
const saveListeners = new Set<(state: SaveState) => void>();
export const getSaveState = () => saveState;
export function subscribeSaveState(listener: (state: SaveState) => void): () => void {
	saveListeners.add(listener);
	return () => saveListeners.delete(listener);
}
function setSaveState(state: SaveState) {
	saveState = state;
	for (const listener of saveListeners) listener(state);
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;
function scheduleSave() {
	setSaveState("saving");
	clearTimeout(saveTimer);
	saveTimer = setTimeout(async () => {
		try {
			const { file, figures, images } = current;
			await set(PROJECT_KEY, { file, figures, imageNames: Object.keys(images) }, database);
			setSaveState("saved");
		} catch {
			setSaveState("error");
		}
	}, 400);
}

function replace(project: Project) {
	current = project;
	for (const listener of listeners) listener(current);
	scheduleSave();
}

// Changes the settings and figures (images are added with addImage)
export function update(change: (project: Project) => Pick<Project, "file" | "figures">) {
	replace({ ...current, ...change(current) });
}

const SAFE = /[^\w .()+-]/g;

// Adds an image under a free name close to `name`, and returns that name
export async function addImage(blob: Blob, name: string): Promise<string> {
	const dot = name.lastIndexOf(".");
	const extension = blob.type === "image/jpeg" ? "jpg" : blob.type.split("/")[1] || "png";
	const base = (dot > 0 ? name.slice(0, dot) : name).replace(SAFE, "_").replace(/^[^\w]+/, "") || "image";
	let unique = `${base}.${extension}`;
	for (let i = 2; current.images[unique] && current.images[unique] !== blob; i++) {
		unique = `${base}-${i}.${extension}`;
	}
	replace({ ...current, images: { ...current.images, [unique]: blob } });
	await persist(() => storeImage(unique, blob));
	return unique;
}

// Removes the images the deck does not use anymore
export async function removeUnusedImages(): Promise<string[]> {
	const used = new Set(usedImages(resolveSettings(current.file), current.figures));
	const unused = Object.keys(current.images).filter((name) => !used.has(name));
	await persist(() => Promise.all(unused.map((name) => del(imageKey(name), database))));
	const images = { ...current.images };
	for (const name of unused) delete images[name];
	replace({ ...current, images });
	return unused;
}

// Replaces the whole deck (import, reset), images included
export async function replaceProject(project: Project) {
	replace(project);
	await persist(async () => {
		const stored = (await keys(database)).filter((key) => String(key).startsWith("image:"));
		await Promise.all(stored.map((key) => del(key, database)));
		for (const [name, blob] of Object.entries(project.images)) await storeImage(name, blob);
	});
}

export type LoadProgress = (done: number, total: number) => void;

// The Girl Power deck of the site
export async function fetchDefaultDeck(progress?: LoadProgress): Promise<Project> {
	const read = async (path: string) => {
		const response = await fetch(publicUrl(`decks/girlpower/${path}`));
		if (!response.ok) throw new Error(`Fichier introuvable : ${path}`);
		return response;
	};
	const { file } = validateDeckFile(await (await read("deck.json")).json());
	const { figures } = validateFigures(await (await read("figures.json")).json());
	const names = usedImages(resolveSettings(file), figures);
	let done = 0;
	progress?.(done, names.length);
	const blobs = await Promise.all(
		names.map(async (name) => {
			const blob = await (await read(`images/${name}`)).blob();
			progress?.(++done, names.length);
			return [name, blob] as const;
		}),
	);
	return { file, figures, images: Object.fromEntries(blobs) };
}

// The deck saved in this browser, or the Girl Power deck on a first visit
export async function loadProject(progress?: LoadProgress): Promise<void> {
	const saved = await get<{ file: DeckFile; figures: Figures; imageNames: string[] }>(PROJECT_KEY, database).catch(
		() => undefined,
	);
	if (saved) {
		const images: Record<string, Blob> = {};
		for (const name of saved.imageNames) {
			const blob = await readImage(name).catch(() => undefined);
			if (blob) images[name] = blob;
		}
		current = { file: saved.file, figures: saved.figures, images };
		for (const listener of listeners) listener(current);
		return;
	}
	await replaceProject(await fetchDefaultDeck(progress));
}
