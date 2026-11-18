// Drawings shown in the page (SVG images) and rendered to pixels (canvas)
import { useEffect, useMemo } from "preact/hooks";
import type { CardDefinition } from "../core/card.js";
import { backDrawing, faceDrawing, type BackSettings } from "../core/cards.js";
import { toSvg, type DeckContext, type Drawing } from "../core/drawing.js";
import type { FigureConfig } from "../core/figures.js";
import { PRINT_LAYOUT, cutDrawing } from "../core/meinspiel.js";

export function svgBlob(drawing: Drawing, size?: { width: number; height: number }): Blob {
	return new Blob([toSvg(drawing, size)], { type: "image/svg+xml" });
}

// A face as it is once cut
export function cutFace(context: DeckContext, card: CardDefinition, figure?: FigureConfig): Drawing {
	return cutDrawing(faceDrawing(context, card, { layout: PRINT_LAYOUT, figure }), { id: "cut" });
}

export function cutBack(context: DeckContext, back?: Partial<BackSettings>): Drawing {
	return cutDrawing(backDrawing(context, { layout: PRINT_LAYOUT, back }), { id: "cut" });
}

// A drawing shown as an image. `draw` may throw (e.g. a missing glyph): the error
// is shown instead.
export function DrawingImage({
	draw,
	alt,
	class: className,
	deps,
}: {
	draw: () => Drawing;
	alt: string;
	class?: string;
	deps: unknown[];
}) {
	const result = useMemo(() => {
		try {
			return { url: URL.createObjectURL(svgBlob(draw())) };
		} catch (error) {
			return { error: error instanceof Error ? error.message : String(error) };
		}
		// biome-ignore lint/correctness/useExhaustiveDependencies: the caller lists them
	}, deps);
	useEffect(() => () => result.url && URL.revokeObjectURL(result.url), [result]);
	if (result.error) {
		return <div class={`drawing-error ${className ?? ""}`}>Impossible de dessiner : {result.error}</div>;
	}
	return <img class={className} src={result.url} alt={alt} decoding="async" />;
}

function loadImage(url: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const image = new Image();
		image.onload = () => resolve(image);
		image.onerror = () => reject(new Error("Le navigateur n'a pas pu dessiner l'image"));
		image.src = url;
	});
}

// Pixels of a drawing at `width`×`height`, opaque, as PNG or JPEG
export async function rasterize(
	drawing: Drawing,
	{
		width,
		height,
		background,
		type = "image/png",
	}: { width: number; height: number; background: string; type?: "image/png" | "image/jpeg" },
): Promise<Blob> {
	const url = URL.createObjectURL(svgBlob(drawing, { width, height }));
	try {
		const image = await loadImage(url);
		await image.decode().catch(() => undefined);
		const canvas = document.createElement("canvas");
		canvas.width = width;
		canvas.height = height;
		const context = canvas.getContext("2d");
		if (!context) throw new Error("Le navigateur ne peut pas dessiner une image aussi grande");
		context.fillStyle = background;
		context.fillRect(0, 0, width, height);
		context.drawImage(image, 0, 0, width, height);
		const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 1));
		canvas.width = canvas.height = 0;
		if (!blob) throw new Error("Le navigateur ne peut pas enregistrer une image aussi grande");
		return blob;
	} finally {
		URL.revokeObjectURL(url);
	}
}
