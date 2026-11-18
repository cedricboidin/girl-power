import preact from "@preact/preset-vite";
import { defineConfig } from "vite";
import { saveDeckPlugin } from "./src/node/saveDeckPlugin.js";

// Static site (npm run build → dist/), served from any folder (GitHub Pages)
export default defineConfig({
	base: "./",
	plugins: [preact(), saveDeckPlugin()],
	build: { target: "es2022", chunkSizeWarningLimit: 1000 },
});
