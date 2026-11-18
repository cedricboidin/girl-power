import { useRef, useState } from "preact/hooks";
import type { DeckContext } from "../../core/drawing.js";
import { resolveSettings, usedImages } from "../../core/settings.js";
import { THEMES } from "../../core/theme.js";
import { Notice, PageTitle } from "../components.js";
import { download, exportDeck, importDeck } from "../deckZip.js";
import {
	DEFAULT_TITLE,
	fetchDefaultDeck,
	getProject,
	removeUnusedImages,
	replaceProject,
	update,
	type Project,
} from "../store.js";

type Message = { kind: "" | "error" | "ok"; text: string; details?: string[] };

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;

// A button asking for a second click before doing something that cannot be undone
function ConfirmButton({ label, confirm, onConfirm }: { label: string; confirm: string; onConfirm: () => void }) {
	const [asking, setAsking] = useState(false);
	return asking ? (
		<span class="buttons">
			<button type="button" class="button primary" onClick={() => {
				setAsking(false);
				onConfirm();
			}}>
				{confirm}
			</button>
			<button type="button" class="button" onClick={() => setAsking(false)}>
				Annuler
			</button>
		</span>
	) : (
		<button type="button" class="button" onClick={() => setAsking(true)}>
			{label}
		</button>
	);
}

async function saveToRepository(project: Project): Promise<string[]> {
	const existing: string[] = await (await fetch("/__deck/images")).json();
	const images: Record<string, string> = {};
	for (const name of usedImages(resolveSettings(project.file), project.figures)) {
		if (existing.includes(name)) continue;
		const bytes = new Uint8Array(await project.images[name].arrayBuffer());
		let binary = "";
		for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
		images[name] = btoa(binary);
	}
	const response = await fetch("/__deck/save", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ file: project.file, figures: project.figures, images }),
	});
	if (!response.ok) throw new Error(await response.text());
	return (await response.json()).written;
}

export function MyDeck({ project, context }: { project: Project; context: DeckContext }) {
	const [message, setMessage] = useState<Message>();
	const [newTheme, setNewTheme] = useState(THEMES[0].id);
	const input = useRef<HTMLInputElement>(null);
	const used = new Set(usedImages(context.settings, project.figures));
	const images = Object.entries(project.images);
	const unused = images.filter(([name]) => !used.has(name));
	const total = images.reduce((sum, [, blob]) => sum + blob.size, 0);

	const run = async (action: () => Promise<Message | undefined>) => {
		try {
			setMessage(await action());
		} catch (error) {
			setMessage({ kind: "error", text: error instanceof Error ? error.message : String(error) });
		}
	};

	return (
		<>
			<PageTitle title="Mon jeu" />
			<p class="lead">
				Votre jeu est enregistré dans ce navigateur. Exportez-le pour le garder ailleurs, le partager ou le continuer sur
				un autre ordinateur.
			</p>
			{message && (
				<Notice kind={message.kind}>
					{message.text}
					{message.details && message.details.length > 0 && (
						<ul>
							{message.details.map((detail) => (
								<li key={detail}>{detail}</li>
							))}
						</ul>
					)}
				</Notice>
			)}
			<div class="workspace even">
				<section class="panel">
					<h2>Nom du jeu</h2>
					<div class="field text-field" style="margin-bottom:20px">
						<label for="deck-title">Nom</label>
						<input
							id="deck-title"
							type="text"
							value={project.file.title ?? ""}
							placeholder={DEFAULT_TITLE}
							onInput={(event) => {
								const title = (event.target as HTMLInputElement).value;
								update((p) => ({ file: { ...p.file, title: title || undefined }, figures: p.figures }));
							}}
						/>
					</div>

					<h2>Sauvegarder et partager</h2>
					<div class="buttons" style="margin-bottom:20px">
						<button
							type="button"
							class="button primary"
							onClick={() =>
								run(async () => {
									download(await exportDeck(getProject()), `${context.title.replace(/[^\w-]+/g, "-") || "jeu"}.zip`);
									return { kind: "ok", text: "Jeu exporté : gardez ce fichier .zip pour le rouvrir plus tard." };
								})
							}
						>
							Exporter mon jeu (.zip)
						</button>
						<button type="button" class="button" onClick={() => input.current?.click()}>
							Ouvrir un jeu (.zip)…
						</button>
						<input
							ref={input}
							type="file"
							accept=".zip,application/zip"
							hidden
							onChange={(event) => {
								const target = event.target as HTMLInputElement;
								const file = target.files?.[0];
								target.value = "";
								if (!file) return;
								run(async () => {
									const { project: imported, problems } = await importDeck(file);
									await replaceProject(imported);
									return problems.length
										? { kind: "", text: "Jeu ouvert, avec des corrections :", details: problems }
										: { kind: "ok", text: `Jeu « ${imported.file.title || DEFAULT_TITLE} » ouvert.` };
								});
							}}
						/>
					</div>
					<p class="help" style="margin:-10px 0 20px">Ouvrir un jeu remplace celui-ci : exportez-le d'abord pour le garder.</p>

					<h2>Recommencer</h2>
					<div class="field text-field" style="margin-bottom:10px">
						<label for="new-theme">Nouveau jeu vierge, thème</label>
						<select id="new-theme" value={newTheme} onChange={(event) => setNewTheme((event.target as HTMLSelectElement).value)}>
							{THEMES.map((theme) => (
								<option key={theme.id} value={theme.id}>
									{theme.label}
								</option>
							))}
						</select>
					</div>
					<div class="buttons">
						<ConfirmButton
							label="Créer un jeu vierge"
							confirm="Remplacer ce jeu par un jeu vierge"
							onConfirm={() =>
								run(async () => {
									const theme = THEMES.find((t) => t.id === newTheme) ?? THEMES[0];
									await replaceProject({ file: { ...theme.file, title: "Mon jeu" }, figures: {}, images: {} });
									return { kind: "ok", text: "Nouveau jeu créé : ajoutez vos images depuis la page Figures." };
								})
							}
						/>
						<ConfirmButton
							label="Revenir au jeu Girl Power"
							confirm="Remplacer ce jeu par Girl Power"
							onConfirm={() =>
								run(async () => {
									await replaceProject(await fetchDefaultDeck());
									return { kind: "ok", text: "Le jeu Girl Power d'origine est de retour." };
								})
							}
						/>
					</div>
					{import.meta.env.DEV && (
						<>
							<h2 style="margin-top:20px">Dépôt (développement)</h2>
							<p class="help" style="margin:0 0 8px">
								Écrit ce jeu dans public/decks/girlpower/ : deck.json, figures.json et les nouvelles images.
							</p>
							<button
								type="button"
								class="button"
								onClick={() =>
									run(async () => {
										const written = await saveToRepository(getProject());
										return {
											kind: "ok",
											text: `Jeu enregistré dans le dépôt${written.length ? `, avec ${written.length} nouvelle(s) image(s)` : ""}.`,
										};
									})
								}
							>
								Enregistrer dans le dépôt
							</button>
						</>
					)}
				</section>
				<section class="panel">
					<h2>Images du jeu</h2>
					<p class="help" style="margin:0 0 10px">
						{images.length} image{images.length > 1 ? "s" : ""}, {megabytes(total)}.
					</p>
					<ul class="checklist" style="margin-bottom:14px">
						{images.map(([name, blob]) => (
							<li key={name}>
								<span class={used.has(name) ? "good" : "bad"}>{used.has(name) ? "✓" : "–"}</span>
								<span>
									{name} · {megabytes(blob.size)}
									{used.has(name) ? "" : " · inutilisée"}
								</span>
							</li>
						))}
					</ul>
					<button
						type="button"
						class="button"
						disabled={unused.length === 0}
						onClick={() =>
							run(async () => {
								const removed = await removeUnusedImages();
								return { kind: "ok", text: `${removed.length} image(s) supprimée(s).` };
							})
						}
					>
						Supprimer les images inutilisées
					</button>
				</section>
			</div>
		</>
	);
}
