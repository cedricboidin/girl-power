// Local preview of the decks: `npm run preview`, then open http://localhost:4321
// Each deck (folder of decks/) has its page on /<deck>/, its figures and jokers
// can be adjusted on /<deck>/edit/<figure>, and its back on /<deck>/back.
// The server restarts when the code, the config or the assets change; pages
// reload themselves, also when a deck folder changes.
import {
	createServer,
	type IncomingMessage,
	type ServerResponse,
} from "node:http";
import { randomUUID } from "node:crypto";
import { existsSync, watch } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { basename, extname, relative, resolve, sep } from "node:path";
import sharp from "sharp";
import { Cards, type CardDefinition } from "../core/card.js";
import type { BackSettings } from "../core/cards.js";
import { cutDrawing, CUT_SIZE, PRINT_LAYOUT } from "../core/meinspiel.js";
import { backDrawing, faceDrawing } from "../core/cards.js";
import { deckContext, renderPng } from "./render.js";
import {
	DECKS_DIR,
	listDecks,
	loadDeck,
	saveBack,
	saveFigure,
	type Deck,
} from "./deck.js";
import type { FigureConfig, FigureKey } from "../core/figures.js";
import type { Rank } from "../core/rank.js";
import type { Suit } from "../core/suit.js";
import { backEditorPage } from "./previewBack.js";
import { editorPage } from "./previewEditor.js";

const PORT = Number(process.env.PORT ?? 4321);
const THUMBNAIL_WIDTH = 420;
const RESULT_WIDTH = 900;
const BOOT_ID = randomUUID();
const MAX_UPLOAD_SIZE = 40 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = {
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".webp": "image/webp",
};

const cards = Cards;
const cardId = (card: CardDefinition) =>
	`${card.rank.name}_of_${card.suit.name}`;
const cardsById = new Map(cards.map((card) => [cardId(card), card]));
// Cards with an image set in the figure editor
const isEditable = (card: CardDefinition | undefined) =>
	!!card && (card.rank.isFigure || card.rank.isJoker);
// Pseudo card id of the back
const BACK_ID = "back";

// Bumped when a deck folder changes, so that browsers fetch the new images
const deckVersions = new Map<string, number>();
const imageVersion = (deck: string) =>
	`${BOOT_ID}-${deckVersions.get(deck) ?? 0}`;

// Pages listening for changes (Server-Sent Events)
const listeners = new Set<ServerResponse>();

// Generated cards, by "<deck>/<card>" and "<deck>/<card>:thumb"
const cache = new Map<string, Promise<Buffer>>();

// A card as it is once cut, drawn with the deck settings or with `settings`
// (figure or back settings not saved yet, from the editors)
async function cutCard(deck: Deck, id: string, settings?: FigureConfig | Partial<BackSettings>): Promise<Buffer> {
	const definition = cardsById.get(id);
	const image = (settings as { image?: string } | undefined)?.image;
	const context = await deckContext(deck, image ? [image] : []);
	let drawing;
	if (id === BACK_ID) {
		drawing = backDrawing(context, { layout: PRINT_LAYOUT, back: settings as Partial<BackSettings> });
	} else if (definition) {
		drawing = faceDrawing(context, definition, { layout: PRINT_LAYOUT, figure: settings as FigureConfig });
	} else {
		throw new Error(`Unknown card ${id}`);
	}
	return renderPng(cutDrawing(drawing, { id: "cut" }));
}

function getCard(deckName: string, id: string): Promise<Buffer> {
	const key = `${deckName}/${id}`;
	let card = cache.get(key);
	if (!card) {
		card = cutCard(loadDeck(deckName), id);
		cache.set(key, card);
	}
	return card;
}

function getThumbnail(deckName: string, id: string): Promise<Buffer> {
	const key = `${deckName}/${id}:thumb`;
	let thumbnail = cache.get(key);
	if (!thumbnail) {
		thumbnail = getCard(deckName, id).then((card) =>
			sharp(card).resize({ width: THUMBNAIL_WIDTH }).png().toBuffer(),
		);
		cache.set(key, thumbnail);
	}
	return thumbnail;
}

function deckChanged(deckName: string) {
	deckVersions.set(deckName, (deckVersions.get(deckName) ?? 0) + 1);
	for (const key of [...cache.keys()]) {
		if (key.startsWith(`${deckName}/`)) cache.delete(key);
	}
	for (const listener of listeners) {
		listener.write(`event: deck\ndata: ${deckName}\n\n`);
	}
}

// Deck folders are watched for changes (editor saves and manual edits)
const deckTimers = new Map<string, NodeJS.Timeout>();
if (existsSync(DECKS_DIR)) {
	watch(DECKS_DIR, { recursive: true }, (_event, file) => {
		const deckName = file?.split(sep)[0];
		if (!deckName) return;
		clearTimeout(deckTimers.get(deckName));
		deckTimers.set(
			deckName,
			setTimeout(() => deckChanged(deckName), 150),
		);
	});
}

async function listImages(dir: string, root = dir): Promise<string[]> {
	if (!existsSync(dir)) return [];
	const entries = await readdir(dir, { withFileTypes: true });
	const images: string[] = [];
	for (const entry of entries) {
		const path = resolve(dir, entry.name);
		if (entry.isDirectory()) {
			images.push(...(await listImages(path, root)));
		} else if (
			entry.isFile() &&
			IMAGE_TYPES[extname(entry.name).toLowerCase()]
		) {
			images.push(relative(root, path).split(sep).join("/"));
		}
	}
	return images.sort();
}

function readBody(req: IncomingMessage): Promise<string> {
	return new Promise((resolveBody, reject) => {
		let body = "";
		req.on("data", (chunk) => {
			body += chunk;
		});
		req.on("end", () => resolveBody(body));
		req.on("error", reject);
	});
}

function readBuffer(req: IncomingMessage, maxSize: number): Promise<Buffer> {
	return new Promise((resolveBody, reject) => {
		const chunks: Buffer[] = [];
		let size = 0;
		req.on("data", (chunk: Buffer) => {
			size += chunk.length;
			if (size > maxSize) {
				reject(new Error("Image trop lourde"));
				req.destroy();
				return;
			}
			chunks.push(chunk);
		});
		req.on("end", () => resolveBody(Buffer.concat(chunks)));
		req.on("error", reject);
	});
}

// Saves an uploaded image in the images folder of the deck, under a safe name
// that does not overwrite an existing file, and returns its path in that folder
async function saveImage(deck: Deck, fileName: string, data: Buffer) {
	const extension = extname(fileName).toLowerCase();
	if (!IMAGE_TYPES[extension]) {
		throw new Error("Format accepté : PNG, JPEG ou WebP");
	}
	// Check that it really is an image
	try {
		await sharp(data).metadata();
	} catch {
		throw new Error("Ce fichier n'est pas une image valide");
	}
	const stem =
		basename(fileName, extname(fileName))
			.normalize("NFD")
			.replace(/[\u0300-\u036f]/g, "")
			.replace(/[^\w-]+/g, "_")
			.replace(/^_+|_+$/g, "") || "image";
	await mkdir(deck.imagesDir, { recursive: true });
	let name = `${stem}${extension}`;
	for (let i = 2; existsSync(resolve(deck.imagesDir, name)); i++) {
		name = `${stem}-${i}${extension}`;
	}
	await writeFile(resolve(deck.imagesDir, name), data);
	return name;
}

function escapeHtml(text: string) {
	return text.replace(
		/[<>&"]/g,
		(c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c] ?? c,
	);
}

function errorImage(message: string) {
	const lines = message.match(/.{1,38}(\s|$)/g) ?? [message];
	return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="611" viewBox="0 0 420 611">
<rect width="420" height="611" rx="24" fill="#fff1f0" stroke="#e61408" stroke-width="4"/>
<text x="24" y="60" font-family="sans-serif" font-size="22" font-weight="bold" fill="#e61408">Erreur</text>
${lines.map((line, i) => `<text x="24" y="${100 + i * 26}" font-family="monospace" font-size="17" fill="#5a0b06">${escapeHtml(line.trim())}</text>`).join("")}
</svg>`;
}

const SUIT_TITLES: Record<Suit, string> = {
	Heart: "Cœur",
	Diamond: "Carreau",
	Club: "Trèfle",
	Spade: "Pique",
};

function cardLabel(deck: Deck, card: CardDefinition) {
	if (card.rank.isJoker) {
		return `Joker ${card.suit.color === "red" ? "rouge" : "noir"}`;
	}
	const rank = deck.config.rankLabels[card.rank.name as Rank];
	const suit = deck.config.suitGlyphs[card.suit.name as Suit];
	return `${rank} ${suit}`;
}

function deckPage(deck: Deck) {
	const version = imageVersion(deck.name);
	const base = `/${deck.name}/`;
	const suits = Object.keys(SUIT_TITLES) as Suit[];
	const tile = (id: string, label: string, color: string, edit?: string) => `
				<div class="tile">
					<button class="card" data-id="${id}" title="${id}">
						<img src="${base}card/${id}.png?size=thumb&v=${version}" alt="${id}" loading="lazy">
					</button>
					<span class="label ${color}">${label}${edit ? ` · <a href="${edit}">régler</a>` : ""}</span>
				</div>`;
	const extras = `
			<section>
				<h2>Jokers et dos</h2>
				<div class="grid">${cards
					.filter((card) => card.rank.isJoker)
					.map((card) =>
						tile(
							cardId(card),
							cardLabel(deck, card),
							card.suit.color,
							`${base}edit/${cardId(card)}`,
						),
					)
					.join("")}${tile(BACK_ID, "Dos", "", `${base}back`)}</div>
			</section>`;
	const rows = suits
		.map((suit) => {
			const suitCards = cards.filter(
				(card) => card.suit.name === suit && !card.rank.isJoker,
			);
			const color = suitCards[0].suit.color;
			const tiles = suitCards
				.map(
					(card) => `
				<div class="tile">
					<button class="card" data-id="${cardId(card)}" title="${cardId(card)}">
						<img src="${base}card/${cardId(card)}.png?size=thumb&v=${version}" alt="${cardId(card)}" loading="lazy">
					</button>
					<span class="label ${color}">${cardLabel(deck, card)}${
						card.rank.isFigure
							? ` · <a href="${base}edit/${cardId(card)}">régler</a>`
							: ""
					}</span>
				</div>`,
				)
				.join("");
			return `
			<section>
				<h2 class="${color}">${deck.config.suitGlyphs[suit]} ${SUIT_TITLES[suit]}</h2>
				<div class="grid">${tiles}</div>
			</section>`;
		})
		.join("") + extras;

	const deckOptions = listDecks()
		.map((name) => {
			const title = name === deck.name ? deck.title : loadDeck(name).title;
			return `<option value="${name}"${name === deck.name ? " selected" : ""}>${escapeHtml(title)}</option>`;
		})
		.join("");

	return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(deck.title)}</title>
<style>
	:root { --bg: #ece9e3; --fg: #1d1b18; --muted: #6f6a62; --red: #c8130a; --line: #d8d3ca; }
	* { box-sizing: border-box; }
	body { margin: 0; font-family: -apple-system, system-ui, sans-serif; background: var(--bg); color: var(--fg); }
	header { position: sticky; top: 0; z-index: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px;
		padding: 12px 24px; background: color-mix(in srgb, var(--bg) 88%, transparent); backdrop-filter: blur(8px);
		border-bottom: 1px solid var(--line); }
	header h1 { font-size: 18px; margin: 0; }
	header select { font: inherit; font-size: 15px; font-weight: 600; border: 1px solid var(--line); background: #fff; border-radius: 8px; padding: 5px 8px; }
	header .count { font-size: 13px; color: var(--muted); }
	header .status { margin-left: auto; font-size: 13px; color: var(--muted); display: flex; align-items: center; gap: 6px; }
	header .dot { width: 8px; height: 8px; border-radius: 50%; background: #3a9a4a; }
	header .dot.off { background: #c8130a; }
	header label { font-size: 13px; color: var(--muted); display: flex; align-items: center; gap: 6px; }
	main { padding: 8px 24px 48px; }
	section h2 { font-size: 15px; font-weight: 600; margin: 24px 0 10px; }
	.red { color: var(--red); }
	.grid { display: grid; grid-template-columns: repeat(13, minmax(0, 1fr)); gap: var(--gap, 10px); }
	.tile { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; }
	.card { all: unset; cursor: zoom-in; display: block; width: 100%; }
	.card img { width: 100%; aspect-ratio: ${CUT_SIZE.width} / ${CUT_SIZE.height}; border-radius: 8.5%/5.5%;
		box-shadow: 0 1px 2px rgb(0 0 0 / .15), 0 4px 12px rgb(0 0 0 / .08); transition: transform .12s; }
	.card:hover img, .card:focus-visible img { transform: translateY(-3px); }
	.tile .label { font-size: 12px; color: var(--muted); white-space: nowrap; }
	.tile .label.red { color: var(--red); }
	.tile .label a { color: inherit; opacity: .8; }
	@media (max-width: 1100px) { .grid { grid-template-columns: repeat(7, minmax(0, 1fr)); } }
	@media (max-width: 600px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } main, header { padding-inline: 16px; } }
	dialog { border: 0; padding: 0; background: transparent; max-width: none; max-height: none; }
	dialog::backdrop { background: rgb(20 18 15 / .85); }
	dialog img { display: block; height: min(92vh, 1215px); width: auto; max-width: 94vw; object-fit: contain; border-radius: 4.1%/2.8%; }
	dialog p { color: #ddd; text-align: center; margin: 8px 0 0; font-size: 13px; }
</style>
</head>
<body>
<header>
	<h1>Jeu</h1>
	<select id="deck" aria-label="Jeu">${deckOptions}</select>
	<span class="count">${cards.length} cartes + dos</span>
	<label>Taille <input id="zoom" type="range" min="6" max="20" value="10"></label>
	<span class="status"><span class="dot" id="dot"></span><span id="status">à jour</span></span>
</header>
<main>${rows}</main>
<dialog id="viewer"><img id="full" alt=""><p>← → pour naviguer · Échap pour fermer</p></dialog>
<script>
	const DECK = ${JSON.stringify(deck.name)};
	document.getElementById("deck").addEventListener("change", (e) => { location.href = "/" + e.target.value + "/"; });

	const ids = [...document.querySelectorAll(".card")].map((el) => el.dataset.id);
	const viewer = document.getElementById("viewer");
	const full = document.getElementById("full");
	let current = -1;
	function show(index) {
		current = (index + ids.length) % ids.length;
		full.src = "${base}card/" + ids[current] + ".png?v=${version}";
		full.alt = ids[current];
		if (!viewer.open) viewer.showModal();
	}
	document.querySelectorAll(".card").forEach((el, i) => el.addEventListener("click", () => show(i)));
	viewer.addEventListener("click", () => viewer.close());
	document.addEventListener("keydown", (e) => {
		if (!viewer.open) return;
		if (e.key === "ArrowRight") show(current + 1);
		if (e.key === "ArrowLeft") show(current - 1);
	});

	// Thumbnail size, remembered between reloads
	const zoom = document.getElementById("zoom");
	function applyZoom() {
		const columns = 26 - Number(zoom.value);
		document.querySelectorAll(".grid").forEach((g) => {
			g.style.gridTemplateColumns = "repeat(" + columns + ", minmax(0, 1fr))";
		});
	}
	try { zoom.value = localStorage.getItem("zoom") ?? zoom.value; } catch {}
	if (zoom.value !== "10") applyZoom();
	zoom.addEventListener("input", () => {
		applyZoom();
		try { localStorage.setItem("zoom", zoom.value); } catch {}
	});

	// Live reload: the server sends its boot id (a new id means it restarted),
	// and the name of a deck whose folder changed
	const events = new EventSource("/events");
	events.onmessage = (e) => { if (e.data !== "${BOOT_ID}") location.reload(); };
	events.addEventListener("deck", (e) => { if (e.data === DECK) location.reload(); });
	events.onerror = () => {
		document.getElementById("dot").classList.add("off");
		document.getElementById("status").textContent = "régénération…";
	};
</script>
</body>
</html>`;
}

function sendError(res: ServerResponse, status: number, message: string) {
	res.writeHead(status, { "content-type": "text/plain; charset=utf-8" });
	res.end(message);
}

function sendErrorImage(res: ServerResponse, id: string, error: unknown) {
	console.error(`✖ ${id}:`, error);
	res.writeHead(200, {
		"content-type": "image/svg+xml",
		"cache-control": "no-store",
	});
	res.end(errorImage(error instanceof Error ? error.message : String(error)));
}

const server = createServer(async (req, res) => {
	const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);

	if (url.pathname === "/events") {
		res.writeHead(200, {
			"content-type": "text/event-stream",
			"cache-control": "no-cache",
			connection: "keep-alive",
		});
		res.write(`data: ${BOOT_ID}\n\n`);
		listeners.add(res);
		req.on("close", () => listeners.delete(res));
		return;
	}

	const decks = listDecks();
	if (url.pathname === "/") {
		if (!decks.length) return sendError(res, 404, "No deck in decks/");
		res.writeHead(302, { location: `/${decks[0]}/` });
		res.end();
		return;
	}

	// Every other route is /<deck>/…
	const [, deckName, ...rest] = url.pathname.split("/");
	if (!decks.includes(deckName)) return sendError(res, 404, "Unknown deck");
	const route = rest.join("/");
	const deck = loadDeck(deckName);

	if (route === "") {
		res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
		res.end(deckPage(deck));
		return;
	}

	const cardMatch = route.match(/^card\/(\w+)\.png$/);
	if (cardMatch) {
		const id = cardMatch[1];
		try {
			const image =
				url.searchParams.get("size") === "thumb"
					? await getThumbnail(deckName, id)
					: await getCard(deckName, id);
			res.writeHead(200, {
				"content-type": "image/png",
				"cache-control": "max-age=31536000, immutable",
			});
			res.end(image);
		} catch (error) {
			cache.delete(`${deckName}/${id}`);
			cache.delete(`${deckName}/${id}:thumb`);
			sendErrorImage(res, id, error);
		}
		return;
	}

	if (route === "back") {
		res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
		res.end(
			backEditorPage({
				deck,
				images: await listImages(deck.imagesDir),
			}),
		);
		return;
	}

	if (route === "api/back" && req.method === "POST") {
		try {
			saveBack(deck, JSON.parse(await readBody(req)) as Partial<BackSettings>);
			res.writeHead(200, { "content-type": "application/json" });
			res.end('{"ok":true}');
		} catch (error) {
			sendError(res, 400, error instanceof Error ? error.message : String(error));
		}
		return;
	}

	const editMatch = route.match(/^edit\/(\w+)$/);
	if (editMatch && isEditable(cardsById.get(editMatch[1]))) {
		const id = editMatch[1];
		const definition = cardsById.get(id) as CardDefinition;
		res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
		res.end(
			editorPage({
				deck,
				id,
				label: cardLabel(deck, definition),
				settings: deck.figures[id as FigureKey] ?? {},
				images: await listImages(deck.imagesDir),
				isJoker: definition.rank.isJoker,
				figures: cards
					.filter(isEditable)
					.map((card) => ({ id: cardId(card), label: cardLabel(deck, card) })),
			}),
		);
		return;
	}

	const saveMatch = route.match(/^api\/figures\/(\w+)$/);
	if (saveMatch && req.method === "POST") {
		const id = saveMatch[1];
		if (!isEditable(cardsById.get(id))) {
			return sendError(res, 404, "Unknown figure");
		}
		try {
			const settings = JSON.parse(await readBody(req)) as FigureConfig;
			saveFigure(deck, id as FigureKey, settings);
			res.writeHead(200, { "content-type": "application/json" });
			res.end('{"ok":true}');
		} catch (error) {
			sendError(res, 400, error instanceof Error ? error.message : String(error));
		}
		return;
	}

	// Image uploaded from the figure or back editor
	if (route === "api/images" && req.method === "POST") {
		try {
			const data = await readBuffer(req, MAX_UPLOAD_SIZE);
			const image = await saveImage(
				deck,
				url.searchParams.get("name") ?? "image.png",
				data,
			);
			res.writeHead(200, { "content-type": "application/json" });
			res.end(JSON.stringify({ image }));
		} catch (error) {
			sendError(res, 400, error instanceof Error ? error.message : String(error));
		}
		return;
	}

	// Images of the deck (figure editor)
	if (route.startsWith("image/")) {
		const path = resolve(
			deck.imagesDir,
			decodeURIComponent(route.slice("image/".length)),
		);
		const type = IMAGE_TYPES[extname(path).toLowerCase()];
		if (!path.startsWith(deck.imagesDir + sep) || !type) {
			return sendError(res, 404, "Not found");
		}
		try {
			const file = await readFile(path);
			res.writeHead(200, { "content-type": type });
			res.end(file);
		} catch {
			sendError(res, 404, "Not found");
		}
		return;
	}

	// Card drawn with figure settings that are not saved yet (figure editor)
	const renderMatch = route.match(/^render\/(\w+)\.png$/);
	if (renderMatch) {
		const id = renderMatch[1];
		try {
			const settings = JSON.parse(url.searchParams.get("s") ?? "{}");
			const image = await sharp(await cutCard(deck, id, settings))
				.resize({ width: RESULT_WIDTH })
				.png()
				.toBuffer();
			res.writeHead(200, {
				"content-type": "image/png",
				"cache-control": "no-store",
			});
			res.end(image);
		} catch (error) {
			sendErrorImage(res, id, error);
		}
		return;
	}

	sendError(res, 404, "Not found");
});

server.listen(PORT, () => {
	console.log(`Aperçu des jeux : http://localhost:${PORT}`);
});
