// The site in real browsers (Chrome, and Safari's WebKit when Playwright has it):
// run `npm run test:browser`, which builds the site first.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { unzipSync } from "fflate";
import { chromium, webkit, type Browser, type BrowserContext, type Page } from "playwright-core";
import sharp from "sharp";
import { preview, type PreviewServer } from "vite";
import { Cards, cardId } from "../../src/core/card.js";
import { faceDrawing } from "../../src/core/cards.js";
import { pngDpi } from "../../src/core/fileMetadata.js";
import { PRINT_LAYOUT, cutDrawing } from "../../src/core/meinspiel.js";
import { printFiles } from "../../src/core/printFiles.js";
import { renderPng, renderPrintFile } from "../../src/node/render.js";
import { girlPower, meanDifference } from "../helpers.js";

let server: PreviewServer;
let url: string;

before(async () => {
	server = await preview({ preview: { port: 0, open: false }, logLevel: "error" });
	url = server.resolvedUrls?.local[0] ?? "";
	assert.ok(url, "the site is served");
});
after(() => server?.close());

async function open(browser: Browser): Promise<{ context: BrowserContext; page: Page; errors: string[] }> {
	const context = await browser.newContext({ viewport: { width: 1400, height: 1000 }, acceptDownloads: true });
	const page = await context.newPage();
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
	await page.goto(url);
	await waitForCards(page);
	return { context, page, errors };
}

async function waitForCards(page: Page) {
	await page.waitForSelector("img.card-img", { timeout: 60_000 });
	await page.waitForFunction(
		() => [...document.querySelectorAll<HTMLImageElement>("img.card-img")].every((image) => image.complete && image.naturalWidth > 0),
		null,
		{ timeout: 60_000 },
	);
}

// Pixels of an <img> of the page, drawn at `width` in a canvas, as PNG
async function imagePng(page: Page, selector: string, width: number): Promise<Buffer> {
	const dataUrl = await page.locator(selector).first().evaluate(async (element, width) => {
		// A fresh copy: the displayed image may still be rasterized at its small size
		const image = new Image();
		image.src = (element as HTMLImageElement).src;
		await image.decode();
		const height = Math.round((width * image.naturalHeight) / image.naturalWidth);
		const canvas = document.createElement("canvas");
		canvas.width = width;
		canvas.height = height;
		const context = canvas.getContext("2d");
		if (!context) throw new Error("no canvas");
		context.drawImage(image, 0, 0, width, height);
		return canvas.toDataURL("image/png");
	}, width);
	return Buffer.from(dataUrl.split(",")[1], "base64");
}

const tinyPng = (color: string) =>
	sharp({ create: { width: 600, height: 900, channels: 3, background: color } }).png().toBuffer();

for (const [name, type] of [
	["Chrome", chromium],
	["WebKit", webkit],
] as const) {
	describe(`site in ${name}`, async () => {
		let browser: Browser | undefined;
		try {
			browser = await type.launch(name === "Chrome" ? { channel: "chrome", headless: true } : { headless: true });
		} catch (error) {
			it(`runs in ${name}`, { skip: `${name} is not available: ${String(error).split("\n")[0]}` }, () => {});
			return;
		}
		after(() => browser?.close());

		it("shows the 54 cards and the back, without errors", async () => {
			assert.ok(browser);
			const { context, page, errors } = await open(browser);
			assert.equal(await page.locator(".card-grid img.card-img").count(), 55);
			assert.deepEqual(errors, []);
			await context.close();
		});

		it("draws the cards like the print export", async () => {
			assert.ok(browser);
			const { context, page } = await open(browser);
			const deck = await girlPower();
			for (const id of ["Ten_of_Club", "Queen_of_Heart"]) {
				const card = Cards.find((card) => cardId(card) === id);
				assert.ok(card);
				const index = Cards.filter((card) => !card.rank.isJoker).indexOf(card);
				const inBrowser = await imagePng(page, `.card-grid img.card-img >> nth=${index}`, 400);
				const drawing = cutDrawing(faceDrawing(deck, card, { layout: PRINT_LAYOUT }), { id: "cut" });
				const inNode = await renderPng(drawing, { width: 400, height: Math.round((400 * drawing.height) / drawing.width) });
				const difference = await meanDifference(inNode, inBrowser);
				assert.ok(difference < 4, `${id}: ${difference.toFixed(2)}`);
			}
			await context.close();
		});

		it("applies a theme and undoes it", async () => {
			assert.ok(browser);
			const { context, page } = await open(browser);
			await page.goto(`${url}#/style`);
			await waitForCards(page);
			await page.getByRole("button", { name: /^Nuit/ }).click();
			await page.getByText("Thème « Nuit » appliqué").waitFor();
			await page.waitForTimeout(500);
			const night = await sharp(await imagePng(page, ".preview-cards img", 100)).stats();
			assert.ok(night.channels[1].mean < 80, "dark cards");
			await page.getByRole("button", { name: "Revenir au style d'avant" }).click();
			await page.waitForTimeout(500);
			const back = await sharp(await imagePng(page, ".preview-cards img", 100)).stats();
			assert.ok(back.channels[1].mean > 180, "light cards again");
			await context.close();
		});

		it("imports an image for a joker and keeps it after a reload", async () => {
			assert.ok(browser);
			const { context, page } = await open(browser);
			await page.goto(`${url}#/figures/Joker_of_Club`);
			await waitForCards(page);
			const chooser = page.waitForEvent("filechooser");
			await page.getByRole("button", { name: "Importer une image…" }).click();
			await (await chooser).setFiles({ name: "vert.png", mimeType: "image/png", buffer: await tinyPng("#00a000") });
			await page.getByRole("button", { name: /^vert\.png/ }).waitFor();
			await page.getByLabel("Prénom").fill("ESSAI");
			await page.waitForTimeout(1000);
			const green = await sharp(await imagePng(page, "img.result-card", 200)).stats();
			assert.ok(green.channels[1].mean > green.channels[0].mean + 40, "the joker is green");
			await page.reload();
			await waitForCards(page);
			assert.equal(await page.getByLabel("Prénom").inputValue(), "ESSAI");
			await context.close();
		});

		it("opens an editor directly on a first visit, with the loaded deck", async () => {
			assert.ok(browser);
			const context = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
			const page = await context.newPage();
			await page.goto(`${url}#/verso`);
			await page.getByRole("button", { name: "Une image", exact: true }).waitFor({ timeout: 60_000 });
			assert.equal(await page.getByRole("button", { name: "Une image", exact: true }).getAttribute("aria-pressed"), "true");
			await page.getByRole("button", { name: "Placer le motif avec cette marge" }).waitFor({ timeout: 30_000 });
			await context.close();
		});

		it("places the back pattern with a margin", async () => {
			assert.ok(browser);
			const { context, page } = await open(browser);
			await page.goto(`${url}#/verso`);
			await page.getByRole("button", { name: "Placer le motif avec cette marge" }).waitFor({ timeout: 30_000 });
			await page.getByLabel("Marge").first().fill("3");
			await page.getByRole("button", { name: "Placer le motif avec cette marge" }).click();
			const text = await page.getByText(/Marges actuelles/).textContent();
			const [top, bottom, left, right] = [...(text ?? "").matchAll(/(\d+,\d) mm/g)].map((m) => Number(m[1].replace(",", ".")));
			assert.ok(Math.abs(top - 3) <= 0.15 && Math.abs(bottom - 3) <= 0.15, text ?? "");
			assert.ok(Math.abs(left - right) <= 0.15 && left > 3.5, text ?? "");
			await context.close();
		});

		it("exports and opens a deck, after starting a blank one", async () => {
			assert.ok(browser);
			const { context, page } = await open(browser);
			await page.goto(`${url}#/mon-jeu`);
			const downloaded = page.waitForEvent("download");
			await page.getByRole("button", { name: "Exporter mon jeu (.zip)" }).click();
			const zipPath = await (await downloaded).path();
			const entries = unzipSync(new Uint8Array(await (await import("node:fs/promises")).readFile(zipPath)));
			assert.ok(entries["deck.json"] && entries["figures.json"]);
			assert.equal(Object.keys(entries).filter((path) => path.startsWith("images/")).length, 15);

			await page.getByRole("button", { name: "Créer un jeu vierge" }).click();
			await page.getByRole("button", { name: "Remplacer ce jeu par un jeu vierge" }).click();
			await page.getByText("Nouveau jeu créé").waitFor();
			assert.match(await page.getByText(/^\d+ images?,/).textContent() ?? "", /^0 image/);

			const chooser = page.waitForEvent("filechooser");
			await page.getByRole("button", { name: "Ouvrir un jeu (.zip)…" }).click();
			await (await chooser).setFiles(zipPath);
			await page.getByText("Jeu « Girl Power » ouvert.").waitFor();
			assert.match(await page.getByText(/^\d+ images?,/).textContent() ?? "", /^15 images/);
			await context.close();
		});

		it("prepares the print files", { timeout: 300_000 }, async () => {
			assert.ok(browser);
			const { context, page } = await open(browser);
			await page.goto(`${url}#/imprimer`);
			const downloaded = page.waitForEvent("download", { timeout: 280_000 });
			await page.getByRole("button", { name: "Préparer les fichiers d'impression" }).click();
			const download = await downloaded;
			const entries = unzipSync(new Uint8Array(await (await import("node:fs/promises")).readFile(await download.path())));
			const names = Object.keys(entries).map((path) => path.split("/").pop());
			assert.equal(names.filter((name) => /^\d\d_.*\.png$/.test(name ?? "")).length, 54);
			for (const name of ["back.png", "box.jpg", "box_guides.png", "LISEZMOI.txt", "box_template.svg"]) {
				assert.ok(names.includes(name), name);
			}
			const file = (name: string) => {
				const path = Object.keys(entries).find((path) => path.endsWith(`/${name}`));
				assert.ok(path, name);
				return Buffer.from(entries[path]);
			};
			const face = file("12_Queen_of_Heart.png");
			const meta = await sharp(face).metadata();
			assert.deepEqual([meta.width, meta.height, meta.hasAlpha === false || meta.channels === 4], [1535, 2291, true]);
			assert.equal(pngDpi(face), 600);
			const box = await sharp(file("box.jpg")).metadata();
			assert.deepEqual([box.width, box.height, box.density], [4134, 4890, 600]);

			// Same pixels as the print export of Node
			const deck = await girlPower();
			const reference = printFiles(deck).find((file) => file.name === "12_Queen_of_Heart.png");
			assert.ok(reference);
			const difference = await meanDifference(await renderPrintFile(reference), face);
			assert.ok(difference < 3, `difference ${difference.toFixed(2)}`);
			await context.close();
		});
	});
}
