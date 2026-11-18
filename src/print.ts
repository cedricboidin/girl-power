// Print-ready files of a deck for meinspiel.de, format 59×91 mm, PNG upload:
// `npm run print -- <deck>` writes print/<deck>/01_Ace_of_Heart.png … 54_Joker_of_Club.png
// and back.png, the faces numbered in the order of the deck, then the lid of the box,
// box.jpg (see box.ts), and box_guides.png to check it (not to upload).
// meinspiel's requirements (meinspiel.de/gestaltungsleitfaden-spielkarten-format-59x91-mm):
// at least 300 dpi, 3 mm of bleed on each side (65×97 mm), sRGB, no transparency,
// no outline nor rounded corners (they are cut with a 5 mm radius), text 4 mm away
// from the edge. The cut may be off by up to 1.5 mm.
// Exported at 600 dpi, as recommended for small text and fine lines: cards are
// drawn at about 720 dpi, and the figure images have 500 to 600 dpi.
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { generateBox } from "./box.js";
import { Cards } from "./card.js";
import { CardGenerator } from "./cardGenerator.js";
import { listDecks, loadDeck } from "./deck.js";
import { BLEED_MM, PRINT_LAYOUT, TRIM_MM } from "./meinspiel.js";

const DPI = 600;

const PRINT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../print");

const mmToPixels = (mm: number) => Math.round((mm / 25.4) * DPI);
const output = {
	width: mmToPixels(TRIM_MM.width + 2 * BLEED_MM),
	height: mmToPixels(TRIM_MM.height + 2 * BLEED_MM),
};

// Final file: printing size, opaque, sRGB, 300 dpi
function toPrintFile(card: Buffer, background: string) {
	return sharp(card)
		.resize(output.width, output.height, { fit: "fill" })
		.flatten({ background })
		.withIccProfile("srgb")
		.withMetadata({ density: DPI })
		.png()
		.toBuffer();
}

async function main() {
	const name = process.argv[2];
	if (!name) {
		console.error(`Usage: npm run print -- <deck> (${listDecks().join(", ")})`);
		process.exit(1);
	}
	const deck = loadDeck(name);
	const generator = new CardGenerator(deck, PRINT_LAYOUT);
	const { background } = deck.config;
	const dir = resolve(PRINT_DIR, deck.name);
	await rm(dir, { recursive: true, force: true });
	await mkdir(dir, { recursive: true });

	const digits = String(Cards.length).length;
	for (const [index, card] of Cards.entries()) {
		const file = `${String(index + 1).padStart(digits, "0")}_${card.rank.name}_of_${card.suit.name}.png`;
		const image = await generator.generateCard(card);
		await writeFile(resolve(dir, file), await toPrintFile(image, background));
		console.log(file);
	}
	const back = await generator.generateBack();
	await writeFile(resolve(dir, "back.png"), await toPrintFile(back, background));
	console.log("back.png");
	const box = await generateBox(deck, DPI);
	await writeFile(resolve(dir, "box.jpg"), box.file);
	await writeFile(resolve(dir, "box_guides.png"), box.guides);
	console.log("box.jpg, box_guides.png");
	console.log(
		`${Cards.length} faces and the back (${output.width}×${output.height} px) in ${relative(process.cwd(), dir)}/`,
	);
}

main();
