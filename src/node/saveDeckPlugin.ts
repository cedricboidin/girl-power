// In development only (npm run dev): lets the site save the deck being edited
// into public/decks/girlpower/, to update the deck of the repository. The
// published site has no server: there, decks stay in the browser.
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { validateFigures } from "../core/figures.js";
import { validateDeckFile } from "../core/theme.js";

// Vite runs from the root of the repository
const DECK_DIR = resolve(process.cwd(), "public/decks/girlpower");
const MAX_BODY = 300 * 1024 * 1024;
const SAFE_NAME = /^[\w][\w .()+-]*\.(png|jpe?g|webp)$/i;

export type SaveRequest = {
	file: unknown;
	figures: unknown;
	// New images, base64, by name
	images: Record<string, string>;
};

const json = (value: unknown) =>
	`${JSON.stringify(value, null, "\t").replace(/\[\s*(-?[\d.]+),\s*(-?[\d.]+)\s*\]/g, "[$1, $2]")}\n`;

export function saveDeckPlugin(): Plugin {
	return {
		name: "girl-power-save-deck",
		apply: "serve",
		configureServer(server) {
			server.middlewares.use("/__deck/save", (req, res) => {
				if (req.method !== "POST") {
					res.statusCode = 405;
					res.end();
					return;
				}
				const chunks: Buffer[] = [];
				let size = 0;
				req.on("data", (chunk: Buffer) => {
					size += chunk.length;
					if (size > MAX_BODY) req.destroy();
					else chunks.push(chunk);
				});
				req.on("end", async () => {
					try {
						const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as SaveRequest;
						const { file, problems } = validateDeckFile(body.file);
						const figures = validateFigures(body.figures);
						if (problems.length || figures.problems.length) {
							throw new Error([...problems, ...figures.problems].join("\n"));
						}
						await mkdir(resolve(DECK_DIR, "images"), { recursive: true });
						const written: string[] = [];
						for (const [name, base64] of Object.entries(body.images ?? {})) {
							if (!SAFE_NAME.test(name)) throw new Error(`Nom d'image refusé : ${name}`);
							const path = resolve(DECK_DIR, "images", name);
							if (!existsSync(path)) {
								await writeFile(path, Buffer.from(base64, "base64"));
								written.push(name);
							}
						}
						await writeFile(resolve(DECK_DIR, "deck.json"), json(file));
						await writeFile(resolve(DECK_DIR, "figures.json"), json(figures.figures));
						res.setHeader("content-type", "application/json");
						res.end(JSON.stringify({ written }));
					} catch (error) {
						res.statusCode = 400;
						res.end(error instanceof Error ? error.message : String(error));
					}
				});
			});
			// Images already in the repository, so that only new ones are sent
			server.middlewares.use("/__deck/images", async (_req, res) => {
				const { readdir } = await import("node:fs/promises");
				const names = existsSync(resolve(DECK_DIR, "images"))
					? await readdir(resolve(DECK_DIR, "images"))
					: [];
				res.setHeader("content-type", "application/json");
				res.end(JSON.stringify(names));
			});
		},
	};
}
