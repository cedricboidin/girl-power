// A whole deck in a zip file, to keep it, share it or open it on another computer:
// deck.json, figures.json and images/
import { strToU8, strFromU8, unzipSync, zipSync, type Zippable } from "fflate";
import { validateFigures } from "../core/figures.js";
import { resolveSettings, usedImages } from "../core/settings.js";
import { validateDeckFile } from "../core/theme.js";
import type { Project } from "./store.js";

const json = (value: unknown) => strToU8(`${JSON.stringify(value, null, "\t")}\n`);

export async function exportDeck(project: Project): Promise<Blob> {
	const files: Zippable = {
		"deck.json": json(project.file),
		"figures.json": json(project.figures),
	};
	for (const [name, blob] of Object.entries(project.images)) {
		files[`images/${name}`] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
	}
	return new Blob([zipSync(files)], { type: "application/zip" });
}

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
export const MAX_DECK_SIZE = 500 * 1024 * 1024;

export async function importDeck(zipFile: Blob): Promise<{ project: Project; problems: string[] }> {
	if (zipFile.size > MAX_DECK_SIZE) throw new Error("Le fichier est trop gros (500 Mo au plus).");
	let entries: Record<string, Uint8Array>;
	try {
		entries = unzipSync(new Uint8Array(await zipFile.arrayBuffer()));
	} catch {
		throw new Error("Ce fichier n'est pas un zip lisible.");
	}
	// The files may be in a folder of the zip
	const deckPath = Object.keys(entries).find((path) => /(^|\/)deck\.json$/.test(path) && !path.startsWith("__MACOSX"));
	if (!deckPath) throw new Error("Le zip ne contient pas de deck.json : ce n'est pas un jeu exporté depuis ce site.");
	const root = deckPath.slice(0, -"deck.json".length);
	const readJson = (path: string) => {
		const bytes = entries[root + path];
		if (!bytes) return {};
		try {
			return JSON.parse(strFromU8(bytes));
		} catch {
			throw new Error(`${path} n'est pas un fichier JSON valable.`);
		}
	};
	const deck = validateDeckFile(readJson("deck.json"));
	const figures = validateFigures(readJson("figures.json"));
	const problems = [...deck.problems, ...figures.problems];

	const images: Record<string, Blob> = {};
	for (const [path, bytes] of Object.entries(entries)) {
		if (!path.startsWith(`${root}images/`)) continue;
		const name = path.slice(`${root}images/`.length);
		const type = TYPES[name.split(".").pop()?.toLowerCase() ?? ""];
		if (!name || name.includes("/") || !type) continue;
		images[name] = new Blob([bytes as BlobPart], { type });
	}
	// References to missing images are dropped
	const project: Project = { file: deck.file, figures: figures.figures, images };
	for (const name of usedImages(resolveSettings(project.file), project.figures)) {
		if (images[name]) continue;
		problems.push(`Image manquante : ${name}`);
		for (const figure of Object.values(project.figures)) {
			if (figure?.image === name) delete figure.image;
		}
		if (project.file.back?.image === name) project.file.back = { ...project.file.back, image: "" };
		if (project.file.box?.image === name) project.file.box = { ...project.file.box, image: "" };
	}
	return { project, problems };
}

export function download(blob: Blob, name: string) {
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = name;
	document.body.append(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
