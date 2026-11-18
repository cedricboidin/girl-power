// Figure editor page of the preview server (see preview.ts)
import { CUT_SIZE } from "../core/meinspiel.js";
import type { Deck } from "./deck.js";
import type { FigureConfig } from "../core/figures.js";

export type EditorPageData = {
	deck: Deck;
	id: string;
	label: string;
	settings: FigureConfig;
	// Jokers are usually drawn whole, without band
	isJoker: boolean;
	images: string[];
	figures: { id: string; label: string }[];
};

// JSON that can be inlined in a <script> tag
const inline = (value: unknown) =>
	JSON.stringify(value).replace(/</g, "\\u003c");

export function editorPage(data: EditorPageData) {
	const { frame } = data.deck.config.border;
	const base = `/${data.deck.name}/`;
	const constants = {
		frameWidth: frame.right - frame.left,
		frameHeight: frame.bottom - frame.top,
		bandWidth: data.deck.config.band.width,
		isJoker: data.isJoker,
	};

	return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Réglage ${data.label}</title>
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
	button, select, input[type=text] { font: inherit; }
	button { border: 1px solid var(--line); background: #fff; border-radius: 8px; padding: 6px 12px; cursor: pointer; }
	button:hover { border-color: #bdb6aa; }
	button.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
	button.primary:disabled { opacity: .45; cursor: default; }
	button.active { background: #fff4d6; border-color: #e0b44a; }
	select, input[type=text] { border: 1px solid var(--line); background: #fff; border-radius: 8px; padding: 6px 8px; }
	main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 20px; padding: 16px 24px 32px; }
	@media (max-width: 900px) { main { grid-template-columns: 1fr; padding-inline: 16px; } header { padding-inline: 16px; } }
	.panel { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
	.panel h2 { font-size: 14px; margin: 0; }
	.toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
	.help { color: var(--muted); font-size: 13px; margin: 0; line-height: 1.45; }
	.stage { display: flex; justify-content: center; }
	#stage { border-radius: 8px; outline: 2px dashed transparent; outline-offset: 4px; transition: outline-color .15s, background .15s; }
	#stage.dragover { outline-color: var(--accent); background: #e8f0fe; }
	#source { display: block; max-width: 100%; height: min(72vh, 900px); width: auto; background:
		repeating-conic-gradient(#e4e0d8 0 25%, #f3f1ec 0 50%) 0 0 / 20px 20px; border-radius: 6px; touch-action: none; user-select: none; }
	#source.placing { cursor: crosshair; }
	.handle { cursor: grab; }
	.handle:active { cursor: grabbing; }
	#result { display: block; height: min(72vh, 900px); width: auto; max-width: 100%; aspect-ratio: ${CUT_SIZE.width} / ${CUT_SIZE.height}; transition: opacity .15s; }
	#result.loading { opacity: .55; }
	.controls { display: grid; grid-template-columns: auto minmax(0, 1fr) 64px; gap: 8px 10px; align-items: center; }
	.controls label { color: var(--muted); }
	.controls input[type=range] { width: 100%; }
	.controls output { font-variant-numeric: tabular-nums; text-align: right; }
	.controls .wide { grid-column: 2 / 4; }
	.empty { padding: 40px; text-align: center; color: var(--muted); }
</style>
</head>
<body>
<header>
	<a href="${base}">← ${data.deck.title}</a>
	<h1>Réglage ${data.isJoker ? "du joker" : "de la figure"}</h1>
	<select id="figure" aria-label="Figure">
		${data.figures.map((f) => `<option value="${f.id}"${f.id === data.id ? " selected" : ""}>${f.label}</option>`).join("")}
	</select>
	<span class="spacer"></span>
	<span id="status">enregistré</span>
	<button id="reset">Annuler les changements</button>
	<button id="save" class="primary" disabled>Enregistrer</button>
</header>
<main>
	<section class="panel">
		<h2>Image source</h2>
		<div class="toolbar">
			<select id="image" aria-label="Image">
				<option value="">— aucune image —</option>
				${data.images.map((image) => `<option value="${image}">${image}</option>`).join("")}
			</select>
			<button id="upload">Importer une image…</button>
			<input id="file" type="file" accept="image/png,image/jpeg,image/webp" hidden>
			<button id="place">Placer la bande</button>
			<button id="noband">Sans bande</button>
		</div>
		<p class="help">Importez une image ou glissez-la sur la zone ci-dessous ; elle est ajoutée au dossier images/ du jeu.
			${data.isJoker ? "Sans bande, l'image entière est dessinée dans le cadre. Pour une image tête-bêche, cliquez" : "Cliquez ensuite"} <b>Placer la bande</b> puis les deux bouts de la bande, ou faites glisser les poignées.
			La partie grisée est jetée et remplacée par la moitié claire tournée de 180° autour du point central.</p>
		<div class="stage" id="stage"></div>
	</section>
	<section class="panel">
		<h2>Résultat</h2>
		<div class="controls">
			<label for="name">Nom</label>
			<input id="name" type="text" class="wide" autocomplete="off">
			<label for="scale">Zoom</label>
			<input id="scale" type="range" min="0.5" max="2" step="0.01">
			<output id="scaleValue"></output>
			<label for="offsetX">Décalage X</label>
			<input id="offsetX" type="range" min="-400" max="400" step="1">
			<output id="offsetXValue"></output>
			<label for="offsetY">Décalage Y</label>
			<input id="offsetY" type="range" min="-400" max="400" step="1">
			<output id="offsetYValue"></output>
		</div>
		<div class="stage"><img id="result" alt="Carte"></div>
	</section>
</main>
<script>
const ID = ${inline(data.id)};
const BASE = ${inline(base)};
const SAVED = ${inline(data.settings)};
const C = ${inline(constants)};
const NS = "http://www.w3.org/2000/svg";

let settings = structuredClone(SAVED);
let size = null; // natural size of the source image
let placing = null; // "from" | "to" | null
let dragging = null;

const $ = (id) => document.getElementById(id);
const status = $("status");

function cleaned(s) {
	const out = {};
	if (s.name) out.name = s.name;
	if (s.image) out.image = s.image;
	if (s.band) out.band = { from: s.band.from.map(Math.round), to: s.band.to.map(Math.round) };
	if (s.scale && s.scale !== 1) out.scale = s.scale;
	if (s.offset && (s.offset[0] || s.offset[1])) out.offset = s.offset.map(Math.round);
	return out;
}
const isDirty = () => JSON.stringify(cleaned(settings)) !== JSON.stringify(cleaned(SAVED));

function setStatus(text, kind = "") { status.textContent = text; status.className = kind; }
function changed() {
	const dirty = isDirty();
	$("save").disabled = !dirty;
	setStatus(dirty ? "modifications non enregistrées" : "enregistré", dirty ? "dirty" : "");
	drawOverlay();
	scheduleRender();
}

// ---- Result preview ----
let renderTimer = 0;
let renderToken = 0;
function scheduleRender() {
	clearTimeout(renderTimer);
	renderTimer = setTimeout(render, 250);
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
	next.src = BASE + "render/" + ID + ".png?s=" + encodeURIComponent(JSON.stringify(cleaned(settings)));
}

// ---- Controls ----
function syncControls() {
	$("name").value = settings.name ?? "";
	$("image").value = settings.image ?? "";
	$("scale").value = settings.scale ?? 1;
	$("offsetX").value = settings.offset?.[0] ?? 0;
	$("offsetY").value = settings.offset?.[1] ?? 0;
	$("scaleValue").textContent = Number(settings.scale ?? 1).toFixed(2);
	$("offsetXValue").textContent = settings.offset?.[0] ?? 0;
	$("offsetYValue").textContent = settings.offset?.[1] ?? 0;
	$("noband").disabled = !settings.band;
}
$("name").addEventListener("input", (e) => { settings.name = e.target.value; changed(); });
$("scale").addEventListener("input", (e) => { settings.scale = Number(e.target.value); syncControls(); changed(); });
for (const [axis, i] of [["offsetX", 0], ["offsetY", 1]]) {
	$(axis).addEventListener("input", (e) => {
		settings.offset = settings.offset ? [...settings.offset] : [0, 0];
		settings.offset[i] = Number(e.target.value);
		syncControls(); changed();
	});
}
$("image").addEventListener("change", (e) => { settings.image = e.target.value || undefined; loadSource(); changed(); });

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
			const option = new Option(image, image);
			const next = [...select.options].find((o) => o.value && o.value.localeCompare(image) > 0);
			select.add(option, next ?? null);
		}
		// A new image needs its own band: start placing it (figures only)
		settings.image = image;
		settings.band = undefined;
		placing = C.isJoker ? null : "from";
		syncControls();
		loadSource();
		changed();
	} catch (error) {
		setStatus("erreur : " + error.message, "error");
	}
}
$("upload").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", (e) => { upload(e.target.files[0]); e.target.value = ""; });
const stage = $("stage");
stage.addEventListener("dragover", (e) => { e.preventDefault(); stage.classList.add("dragover"); });
stage.addEventListener("dragleave", () => stage.classList.remove("dragover"));
stage.addEventListener("drop", (e) => {
	e.preventDefault();
	stage.classList.remove("dragover");
	upload(e.dataTransfer.files[0]);
});
$("noband").addEventListener("click", () => { settings.band = undefined; placing = null; syncControls(); updatePlaceButton(); changed(); });
$("place").addEventListener("click", () => { placing = placing ? null : "from"; updatePlaceButton(); });
function updatePlaceButton() {
	$("place").classList.toggle("active", !!placing);
	$("place").textContent = placing === "from" ? "Cliquez le 1er bout…" : placing === "to" ? "Cliquez le 2e bout…" : "Placer la bande";
	$("source")?.classList.toggle("placing", !!placing);
}
$("reset").addEventListener("click", () => { settings = structuredClone(SAVED); syncControls(); loadSource(); changed(); });
$("figure").addEventListener("change", (e) => { location.href = BASE + "edit/" + e.target.value; });
$("save").addEventListener("click", async () => {
	setStatus("enregistrement…");
	try {
		const response = await fetch(BASE + "api/figures/" + ID, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(cleaned(settings)),
		});
		if (!response.ok) throw new Error(await response.text());
		Object.keys(SAVED).forEach((k) => delete SAVED[k]);
		Object.assign(SAVED, structuredClone(cleaned(settings)));
		changed();
	} catch (error) {
		setStatus("erreur : " + error.message, "error");
	}
});
window.addEventListener("beforeunload", (e) => { if (isDirty()) e.preventDefault(); });

// ---- Source image and band overlay ----
function loadSource() {
	const stage = $("stage");
	size = null;
	if (!settings.image) { stage.innerHTML = '<p class="empty">Importez une image ou glissez-la ici.</p>'; return; }
	const probe = new Image();
	probe.onload = () => {
		size = { w: probe.naturalWidth, h: probe.naturalHeight };
		stage.innerHTML = "";
		const svg = document.createElementNS(NS, "svg");
		svg.id = "source";
		svg.setAttribute("viewBox", "0 0 " + size.w + " " + size.h);
		svg.innerHTML = '<image href="' + probe.src + '" width="' + size.w + '" height="' + size.h + '"/><g id="overlay"></g>';
		svg.addEventListener("pointerdown", onPointerDown);
		svg.addEventListener("pointermove", onPointerMove);
		svg.addEventListener("pointerup", () => { dragging = null; });
		stage.appendChild(svg);
		updatePlaceButton();
		drawOverlay();
	};
	probe.onerror = () => { stage.innerHTML = '<p class="empty">Image introuvable : ' + settings.image + '</p>'; };
	probe.src = BASE + "image/" + settings.image.split("/").map(encodeURIComponent).join("/");
}

function toImage(event) {
	const svg = $("source");
	const point = svg.createSVGPoint();
	point.x = event.clientX; point.y = event.clientY;
	const p = point.matrixTransform(svg.getScreenCTM().inverse());
	return [Math.max(0, Math.min(size.w, p.x)), Math.max(0, Math.min(size.h, p.y))];
}

function onPointerDown(event) {
	if (!size) return;
	const handle = event.target.closest?.(".handle");
	if (handle && !placing) {
		dragging = handle.dataset.end;
		$("source").setPointerCapture(event.pointerId);
		return;
	}
	if (!placing) return;
	const p = toImage(event);
	if (placing === "from") {
		settings.band = { from: p, to: p };
		placing = "to";
	} else {
		settings.band = { ...settings.band, to: p };
		placing = null;
	}
	updatePlaceButton(); syncControls();
	if (!placing) changed(); else drawOverlay();
}

function onPointerMove(event) {
	if (!size) return;
	if (placing === "to" && settings.band) {
		settings.band = { ...settings.band, to: toImage(event) };
		drawOverlay();
	} else if (dragging && settings.band) {
		settings.band = { ...settings.band, [dragging]: toImage(event) };
		drawOverlay();
		changed();
	}
}

function el(name, attributes) {
	const node = document.createElementNS(NS, name);
	for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v);
	return node;
}

function drawOverlay() {
	const overlay = $("overlay");
	if (!overlay || !size) return;
	overlay.innerHTML = "";
	const band = settings.band;
	if (!band) return;
	const [x1, y1] = band.from, [x2, y2] = band.to;
	const length = Math.hypot(x2 - x1, y2 - y1);
	const unit = Math.max(size.w, size.h) / 100;
	const mid = [(x1 + x2) / 2, (y1 + y2) / 2];

	if (length > 1) {
		const d = [(x2 - x1) / length, (y2 - y1) / length];
		let n = [-d[1], d[0]];
		// keep the side of the top-center of the image (where the head is)
		if ((size.w / 2 - mid[0]) * n[0] + (0 - mid[1]) * n[1] < 0) n = [-n[0], -n[1]];
		const far = 4 * (size.w + size.h);
		const a = [mid[0] - d[0] * far, mid[1] - d[1] * far];
		const b = [mid[0] + d[0] * far, mid[1] + d[1] * far];
		const pts = [a, b, [b[0] - n[0] * far, b[1] - n[1] * far], [a[0] - n[0] * far, a[1] - n[1] * far]];
		overlay.append(el("polygon", { points: pts.map((p) => p.join(",")).join(" "), fill: "rgba(30,25,20,.55)" }));
		overlay.append(el("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: "#fff", "stroke-width": unit * 0.25, "stroke-dasharray": unit + " " + unit }));

		// band as it will be drawn
		const fit = Math.min(C.frameWidth / size.w, C.frameHeight / size.h) * (settings.scale ?? 1);
		overlay.append(el("line", { x1, y1, x2, y2, stroke: "rgba(255,190,40,.5)", "stroke-width": C.bandWidth / fit }));
	}
	overlay.append(el("path", { d: "M" + (mid[0] - unit) + " " + mid[1] + "h" + 2 * unit + "M" + mid[0] + " " + (mid[1] - unit) + "v" + 2 * unit, stroke: "#fff", "stroke-width": unit * 0.35 }));
	for (const end of ["from", "to"]) {
		const [x, y] = band[end];
		const handle = el("circle", { cx: x, cy: y, r: unit * 1.6, fill: "#1f6feb", stroke: "#fff", "stroke-width": unit * 0.4, class: "handle" });
		handle.dataset.end = end;
		overlay.append(handle);
	}
}

syncControls();
loadSource();
render();
</script>
</body>
</html>`;
}
