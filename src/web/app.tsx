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

const REPOSITORY = "https://github.com/cedricboidin/girl-power";

// Link to the source code, with the GitHub mark (octicon mark-github, MIT)
function GitHubLink() {
	return (
		<a class="github-link" href={REPOSITORY} target="_blank" rel="noopener noreferrer" title="Le code du site sur GitHub" aria-label="Le code du site sur GitHub">
			<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
				<path
					fill="currentColor"
					d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
				/>
			</svg>
			<span>GitHub</span>
		</a>
	);
}

function SaveState() {
	const state = useSaveState();
	const text =
		state === "saving"
			? "Enregistrement…"
			: state === "error"
				? "Non enregistré dans ce navigateur"
				: "Enregistré dans ce navigateur";
	return (
		<span class={`save-state ${state}`} role="status" title={text}>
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
					<GitHubLink />
				</div>
			</header>
			<main>{content}</main>
			<footer class="footer">
				Vos images et vos réglages restent dans ce navigateur : rien n'est envoyé sur un serveur.
				<br />
				Le site est libre : son code est{" "}
				<a href={REPOSITORY} target="_blank" rel="noopener noreferrer">
					sur GitHub
				</a>
				.
			</footer>
		</>
	);
}
