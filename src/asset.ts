import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// biome-ignore lint/complexity/noStaticOnlyClass: <explanation>
export class Asset {
	static getAssetPath(assetName: string): string {
		return `${__dirname}/../assets/${assetName}`;
	}
}
