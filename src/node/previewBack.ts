// Back editor page of the preview server (see preview.ts)
import { CUT_SIZE } from "../core/meinspiel.js";
import type { Deck } from "./deck.js";

export type BackEditorPageData = {
	deck: Deck;
	images: string[];
};

// JSON that can be inlined in a <script> tag
const inline = (value: unknown) =>
	JSON.stringify(value).replace(/</g, "\\u003c");

export function backEditorPage(data: BackEditorPageData) {
	const base = `/${data.deck.name}/`;

	return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dos des cartes</title>
<style>
	:root { --bg: #ece9e3; --fg: #1d1b18; --muted: #6f6a62; --panel: #f7f5f1; --line: #d8d3ca; --accent: #1f6feb; --red: #c8130a; }
	* { box-sizing: border-box; }
	body { margin: 0; font-family: -apple-system, system-ui, sans-serif; background: var(--bg); color: var(--fg); font-size: 14px; }
	header { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px;
		padding: 10px 24px; background: color-mix(in srgb, var(--bg) 90%, transparent); backdrop-filter: blur(8px); border-bottom: 1px solid var(--line); }
	header a { color: var(--fg); text-decoration: none; }
	header h1 { font-size: 17px; margin: 0; }
	header .spacer { flex: 1; }
	#status { color: var(--muted); font-size: 13px; }
	#status.dirty { color: #b26a00; }
	#status.error { color: var(--red); }
	button, select { font: inherit; }
	button { border: 1px solid var(--line); background: #fff; border-radius: 8px; padding: 6px 12px; cursor: pointer; }
	button:hover { border-color: #bdb6aa; }
	button.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
	button.primary:disabled { opacity: .45; cursor: default; }
	select { border: 1px solid var(--line); background: #fff; border-radius: 8px; padding: 6px 8px; max-width: 100%; }
	main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 20px; padding: 16px 24px 32px; }
	@media (max-width: 900px) { main { grid-template-columns: 1fr; padding-inline: 16px; } header { padding-inline: 16px; } }
	.panel { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
	.panel h2 { font-size: 14px; margin: 0; }
	.panel.drop { outline: 2px dashed transparent; outline-offset: -6px; transition: outline-color .15s, background .15s; }
	.panel.dragover { outline-color: var(--accent); background: #e8f0fe; }
	.help { color: var(--muted); font-size: 13px; margin: 0; line-height: 1.45; }
	.controls { display: grid; grid-template-columns: auto minmax(0, 1fr) 64px; gap: 10px; align-items: center; }
	.controls label { color: var(--muted); }
	.controls .wide { grid-column: 2 / 4; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
	.controls input[type=range] { width: 100%; }
	.controls input[type=color] { width: 56px; height: 32px; padding: 0 2px; border: 1px solid var(--line); border-radius: 6px; background: #fff; }
	.controls output { font-variant-numeric: tabular-nums; text-align: right; }
	.pattern-only.hidden, .image-only.hidden { display: none; }
	.stage { display: flex; justify-content: center; }
	#result { display: block; height: min(78vh, 980px); width: auto; max-width: 100%; aspect-ratio: ${CUT_SIZE.width} / ${CUT_SIZE.height}; transition: opacity .15s; }
	#result.loading { opacity: .55; }
</style>
</head>
<body>
<header>
	<a href="${base}">← ${data.deck.title}</a>
	<h1>Dos des cartes</h1>
	<span class="spacer"></span>
	<span id="status">enregistré</span>
	<button id="reset">Annuler les changements</button>
	<button id="save" class="primary" disabled>Enregistrer</button>
</header>
<main>
	<section class="panel drop" id="drop">
		<h2>Réglages</h2>
		<div class="controls">
			<label for="image">Image</label>
			<div class="wide">
				<select id="image" aria-label="Image">
					<option value="">— motif —</option>
					${data.images.map((image) => `<option value="${image}">${image}</option>`).join("")}
				</select>
				<button id="upload">Importer une image…</button>
				<input id="file" type="file" accept="image/png,image/jpeg,image/webp" hidden>
			</div>
			<label for="scale">Zoom</label>
			<input id="scale" type="range" min="0.5" max="3" step="0.01">
			<output id="scaleValue"></output>
			<label class="image-only" for="offsetX">Décalage X</label>
			<input class="image-only" id="offsetX" type="range" min="-800" max="800" step="1">
			<output class="image-only" id="offsetXValue"></output>
			<label class="image-only" for="offsetY">Décalage Y</label>
			<input class="image-only" id="offsetY" type="range" min="-1200" max="1200" step="1">
			<output class="image-only" id="offsetYValue"></output>
			<label for="color">Couleur</label>
			<div class="wide"><input id="color" type="color"></div>
			<label class="pattern-only" for="patternColor">Motif</label>
			<div class="wide pattern-only"><input id="patternColor" type="color"></div>
			<label class="pattern-only" for="margin">Marge</label>
			<input class="pattern-only" id="margin" type="range" min="0" max="200" step="1">
			<output class="pattern-only" id="marginValue"></output>
		</div>
		<p class="help">Sans image, le dos est un motif simple dans les deux couleurs choisies.
			Avec une image (importée, ou glissée sur ce panneau), elle remplit toute la carte, sans marge ni liseré,
			recadrée si ses proportions diffèrent ; le zoom et le décalage choisissent la partie visible
			(en dessous de 1, la couleur apparaît autour). Sans image, le zoom agrandit l'ornement central. La marge du motif prend la couleur de fond des cartes.
			Préférez un dos symétrique : il ne doit pas permettre de savoir dans quel sens la carte est tenue.</p>
	</section>
	<section class="panel">
		<h2>Résultat</h2>
		<div class="stage"><img id="result" alt="Dos"></div>
	</section>
</main>
<script>
const BASE = ${inline(base)};
const SAVED = ${inline(data.deck.config.back)};

let settings = structuredClone(SAVED);
const $ = (id) => document.getElementById(id);
const status = $("status");

function cleaned(s) {
	const out = { color: s.color, patternColor: s.patternColor, margin: Math.round(s.margin) };
	if (s.image) out.image = s.image;
	if (s.scale !== 1) out.scale = s.scale;
	if (s.image && (s.offset[0] || s.offset[1])) out.offset = s.offset.map(Math.round);
	return out;
}
const isDirty = () => JSON.stringify(cleaned(settings)) !== JSON.stringify(cleaned(SAVED));

function setStatus(text, kind = "") { status.textContent = text; status.className = kind; }
function changed() {
	const dirty = isDirty();
	$("save").disabled = !dirty;
	setStatus(dirty ? "modifications non enregistrées" : "enregistré", dirty ? "dirty" : "");
	scheduleRender();
}

let renderTimer = 0;
let renderToken = 0;
function scheduleRender() {
	clearTimeout(renderTimer);
	renderTimer = setTimeout(render, 200);
}
function render() {
	const token = ++renderToken;
	const img = $("result");
	img.classList.add("loading");
	const next = new Image();
	next.onload = next.onerror = () => {
		if (token !== renderToken) return;
		img.src = next.src;
		img.classList.remove("loading");
	};
	next.src = BASE + "render/back.png?s=" + encodeURIComponent(JSON.stringify({ image: "", scale: 1, offset: [0, 0], ...cleaned(settings) }));
}

function syncControls() {
	$("image").value = settings.image ?? "";
	$("color").value = settings.color;
	$("patternColor").value = settings.patternColor;
	$("margin").value = settings.margin;
	$("marginValue").textContent = Math.round(settings.margin);
	$("scale").value = settings.scale;
	$("scaleValue").textContent = Number(settings.scale).toFixed(2);
	$("offsetX").value = $("offsetXValue").textContent = settings.offset[0];
	$("offsetY").value = $("offsetYValue").textContent = settings.offset[1];
	document.querySelectorAll(".pattern-only").forEach((el) => el.classList.toggle("hidden", !!settings.image));
	document.querySelectorAll(".image-only").forEach((el) => el.classList.toggle("hidden", !settings.image));
}
$("image").addEventListener("change", (e) => { settings.image = e.target.value; syncControls(); changed(); });
for (const key of ["color", "patternColor"]) {
	$(key).addEventListener("input", (e) => { settings[key] = e.target.value; changed(); });
}
$("margin").addEventListener("input", (e) => { settings.margin = Number(e.target.value); syncControls(); changed(); });
$("scale").addEventListener("input", (e) => { settings.scale = Number(e.target.value); syncControls(); changed(); });
for (const [axis, i] of [["offsetX", 0], ["offsetY", 1]]) {
	$(axis).addEventListener("input", (e) => {
		settings.offset = [...settings.offset];
		settings.offset[i] = Number(e.target.value);
		syncControls(); changed();
	});
}

// ---- Image upload (button or drag and drop) ----
async function upload(file) {
	if (!file) return;
	if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
		setStatus("format accepté : PNG, JPEG ou WebP", "error");
		return;
	}
	setStatus("envoi de " + file.name + "…");
	try {
		const response = await fetch(BASE + "api/images?name=" + encodeURIComponent(file.name), {
			method: "POST",
			headers: { "content-type": file.type },
			body: file,
		});
		if (!response.ok) throw new Error(await response.text());
		const { image } = await response.json();
		const select = $("image");
		if (![...select.options].some((o) => o.value === image)) {
			const next = [...select.options].find((o) => o.value && o.value.localeCompare(image) > 0);
			select.add(new Option(image, image), next ?? null);
		}
		settings.image = image;
		settings.scale = 1;
		settings.offset = [0, 0];
		syncControls();
		changed();
	} catch (error) {
		setStatus("erreur : " + error.message, "error");
	}
}
$("upload").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", (e) => { upload(e.target.files[0]); e.target.value = ""; });
const drop = $("drop");
drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("dragover"); });
drop.addEventListener("dragleave", () => drop.classList.remove("dragover"));
drop.addEventListener("drop", (e) => {
	e.preventDefault();
	drop.classList.remove("dragover");
	upload(e.dataTransfer.files[0]);
});

$("reset").addEventListener("click", () => { settings = structuredClone(SAVED); syncControls(); changed(); });
$("save").addEventListener("click", async () => {
	setStatus("enregistrement…");
	try {
		const response = await fetch(BASE + "api/back", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(cleaned(settings)),
		});
		if (!response.ok) throw new Error(await response.text());
		Object.assign(SAVED, { image: "", scale: 1, offset: [0, 0] }, structuredClone(cleaned(settings)));
		changed();
	} catch (error) {
		setStatus("erreur : " + error.message, "error");
	}
});
window.addEventListener("beforeunload", (e) => { if (isDirty()) e.preventDefault(); });

syncControls();
render();
</script>
</body>
</html>`;
}
