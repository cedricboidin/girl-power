// The files for meinspiel.de, drawn in the browser and gathered in a zip
import { Zip, ZipDeflate, ZipPassThrough, strToU8 } from "fflate";
import { boxGuides } from "../core/box.js";
import { toSvg, type DeckContext } from "../core/drawing.js";
import { jpegWithDpi, pngWithMetadata } from "../core/fileMetadata.js";
import { DPI } from "../core/meinspiel.js";
import { printFiles } from "../core/printFiles.js";
import { rasterize } from "./render.js";

export const ZIP_FOLDER = "impression-meinspiel";

// Safari on iPhone and iPad cannot draw more than about 16 million pixels in a
// canvas: the box (4134×4890 at 600 dpi) is drawn at 300 dpi there
export function isAppleMobile(): boolean {
	return (
		/iPad|iPhone|iPod/.test(navigator.userAgent) ||
		(navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
	);
}

export const README = `Fichiers pour meinspiel.de
==========================

Format des cartes : 59 × 91 mm (« Spielkarten 59x91 mm »), fichiers PNG de
65 × 97 mm avec 3 mm de fond perdu, 600 dpi, sRGB.

1. Faces : envoyez les fichiers 01 à 54 dans l'ordre (52 cartes et 2 jokers).
2. Dos : back.png, le même pour toutes les cartes.
3. Boîte (« Spielkarten-Box 1 ») : box.jpg, l'image entière du couvercle
   (175 × 207 mm). box_guides.png montre la découpe (rose), les plis
   (pointillés) et les zones de texte des côtés (bleu) : ne l'envoyez pas.
   box_template.svg est le gabarit vierge, pour préparer une image du couvercle
   dans un autre logiciel.

La découpe peut être décalée de 1,5 mm : gardez les textes et les éléments
importants à 4 mm au moins du bord de la carte.
`;

export type ExportProgress = { done: number; total: number; name: string };

export async function exportPrint(
	context: DeckContext,
	onProgress: (progress: ExportProgress) => void,
	signal?: AbortSignal,
): Promise<{ zip: Blob; boxDpi: number }> {
	const boxDpi = isAppleMobile() ? 300 : DPI;
	const files = printFiles(context, { boxDpi });
	const chunks: Uint8Array[] = [];
	const zip = new Zip((error, chunk) => {
		if (error) throw error;
		chunks.push(chunk);
	});
	const add = (name: string, bytes: Uint8Array, compress: boolean) => {
		const entry = compress
			? new ZipDeflate(`${ZIP_FOLDER}/${name}`, { level: 6 })
			: new ZipPassThrough(`${ZIP_FOLDER}/${name}`);
		zip.add(entry);
		entry.push(bytes, true);
	};

	for (const [index, file] of files.entries()) {
		if (signal?.aborted) throw new DOMException("Export annulé", "AbortError");
		onProgress({ done: index, total: files.length, name: file.name });
		const blob = await rasterize(file.drawing(), {
			width: file.width,
			height: file.height,
			background: file.background,
			type: file.format === "jpeg" ? "image/jpeg" : "image/png",
		});
		const bytes = new Uint8Array(await blob.arrayBuffer());
		add(
			file.name,
			file.format === "jpeg" ? jpegWithDpi(bytes, file.dpi) : pngWithMetadata(bytes, file.dpi),
			false,
		);
	}
	add("LISEZMOI.txt", strToU8(README), true);
	add("box_template.svg", strToU8(toSvg(boxGuides(), { width: "175mm", height: "207mm" })), true);
	zip.end();
	onProgress({ done: files.length, total: files.length, name: "" });
	return { zip: new Blob(chunks as BlobPart[], { type: "application/zip" }), boxDpi };
}
