// Print-ready files of a deck for meinspiel.de (see core/printFiles.ts):
// `npm run print -- <deck>` writes them in print/<deck>/
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { BOX_MM, boxGuides } from "../core/box.js";
import { toSvg } from "../core/drawing.js";
import { printFiles, type PrintFile } from "../core/printFiles.js";
import { listDecks, loadDeck } from "./deck.js";
import { deckContext } from "./render.js";

const PRINT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../print");

// Final file: drawn at its printing size, opaque, sRGB, with its resolution
export function renderPrintFile(file: PrintFile): Promise<Buffer> {
	const image = sharp(Buffer.from(toSvg(file.drawing(), file)), { limitInputPixels: false })
		.flatten({ background: file.background })
		.withIccProfile("srgb")
		.withMetadata({ density: file.dpi });
	return (
		file.format === "jpeg"
			? image.jpeg({ quality: 100, chromaSubsampling: "4:4:4" })
			: image.png()
	).toBuffer();
}

async function main() {
	const name = process.argv[2];
	if (!name) {
		console.error(`Usage: npm run print -- <deck> (${listDecks().join(", ")})`);
		process.exit(1);
	}
	const context = await deckContext(loadDeck(name));
	const dir = resolve(PRINT_DIR, name);
	await rm(dir, { recursive: true, force: true });
	await mkdir(dir, { recursive: true });
	const files = printFiles(context);
	for (const file of files) {
		await writeFile(resolve(dir, file.name), await renderPrintFile(file));
		console.log(file.name);
	}
	// The blank template of the box, to prepare an image of the lid elsewhere
	const template = boxGuides();
	await writeFile(resolve(dir, "box_template.svg"), toSvg(template, { width: `${BOX_MM.width}mm`, height: `${BOX_MM.height}mm` }));
	console.log(`${files.length} files in ${relative(process.cwd(), dir)}/`);
}

main();
