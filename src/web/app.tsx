import { useEffect, useState } from "preact/hooks";
import { useDeckContext, useProject, useRoute, useSaveState } from "./hooks.js";
import { BackEditor } from "./pages/BackEditor.js";
import { BoxEditor } from "./pages/BoxEditor.js";
import { FigureEditor } from "./pages/FigureEditor.js";
import { Gallery } from "./pages/Gallery.js";
import { MyDeck } from "./pages/MyDeck.js";
import { PrintPage } from "./pages/PrintPage.js";
import { StylePage } from "./pages/StylePage.js";
import { loadProject } from "./store.js";

const PAGES = [
	{ path: "", label: "Le jeu" },
	{ path: "style", label: "Style" },
	{ path: "figures", label: "Figures" },
	{ path: "verso", label: "Verso" },
	{ path: "boite", label: "Boîte" },
	{ path: "imprimer", label: "Imprimer" },
	{ path: "mon-jeu", label: "Mon jeu" },
];

function SaveState() {
	const state = useSaveState();
	const text =
		state === "saving"
			? "Enregistrement…"
			: state === "error"
				? "Non enregistré dans ce navigateur"
				: "Enregistré dans ce navigateur";
	return (
		<span class={`save-state ${state}`} role="status">
			{text}
		</span>
	);
}

export function App() {
	const [loaded, setLoaded] = useState(false);
	const [progress, setProgress] = useState<[number, number]>([0, 0]);
	const [error, setError] = useState<string>();
	const route = useRoute();
	const project = useProject();
	// Nothing is drawn before the deck is loaded (not the empty deck of the start)
	const context = useDeckContext(loaded ? project : undefined);

	useEffect(() => {
		loadProject((done, total) => setProgress([done, total])).then(
			() => setLoaded(true),
			(reason) => setError(reason instanceof Error ? reason.message : String(reason)),
		);
	}, []);

	const [page = "", ...rest] = route;
	let content;
	if (error) {
		content = (
			<div class="loading">
				<p>Le jeu n'a pas pu être chargé : {error}</p>
			</div>
		);
	} else if (!loaded || !context) {
		const [done, total] = progress;
		content = (
			<div class="loading">
				<p>
					Chargement du jeu…
					{total > 0 && ` ${done} / ${total} images`}
				</p>
			</div>
		);
	} else if (page === "style") {
		content = <StylePage project={project} context={context} />;
	} else if (page === "figures") {
		content = <FigureEditor project={project} context={context} id={rest[0]} />;
	} else if (page === "verso") {
		content = <BackEditor project={project} context={context} />;
	} else if (page === "boite") {
		content = <BoxEditor project={project} context={context} />;
	} else if (page === "imprimer") {
		content = <PrintPage project={project} context={context} />;
	} else if (page === "mon-jeu") {
		content = <MyDeck project={project} context={context} />;
	} else {
		content = <Gallery project={project} context={context} />;
	}

	return (
		<>
			<header class="header">
				<div class="header-inner">
					<a class="brand" href="#/">
						<span class="brand-name">
							<span class="brand-heart">♥</span> {context?.title ?? "Girl Power"}
						</span>
						<span class="brand-sub">atelier de cartes</span>
					</a>
					<nav class="nav" aria-label="Pages">
						{PAGES.map(({ path, label }) => (
							<a key={path} href={`#/${path}`} aria-current={page === path ? "page" : undefined}>
								{label}
							</a>
						))}
					</nav>
					{loaded && <SaveState />}
				</div>
			</header>
			<main>{content}</main>
			<footer class="footer">
				Vos images et vos réglages restent dans ce navigateur : rien n'est envoyé sur un serveur.
			</footer>
		</>
	);
}
