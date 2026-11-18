import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { DeckContext } from "../core/drawing.js";
import { IMAGE_TYPES } from "./assets.js";
import { DrawingImage } from "./render.js";
import { addImage } from "./store.js";
import type { Drawing } from "../core/drawing.js";

export function PageTitle({ title, children }: { title: string; children?: ComponentChildren }) {
	useEffect(() => {
		document.title = `${title} · Girl Power`;
	}, [title]);
	return (
		<div class="page-title">
			<h1>{title}</h1>
			{children}
		</div>
	);
}

// A card shown big over the page
export function Lightbox({
	draw,
	deps,
	label,
	onClose,
	children,
}: {
	draw: () => Drawing;
	deps: unknown[];
	label: string;
	onClose: () => void;
	children?: ComponentChildren;
}) {
	const close = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		close.current?.focus();
		const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose]);
	return (
		<div class="lightbox" onClick={onClose} role="dialog" aria-modal="true" aria-label={label}>
			<div class="lightbox-inner" onClick={(event) => event.stopPropagation()}>
				<DrawingImage draw={draw} deps={deps} alt={label} />
				<div class="buttons">
					{children}
					<button type="button" class="button" ref={close} onClick={onClose}>
						Fermer
					</button>
				</div>
			</div>
		</div>
	);
}

export function Slider({
	id,
	label,
	value,
	min,
	max,
	step,
	format = (v) => String(v),
	onInput,
}: {
	id: string;
	label: string;
	value: number;
	min: number;
	max: number;
	step: number;
	format?: (value: number) => string;
	onInput: (value: number) => void;
}) {
	return (
		<>
			<label for={id}>{label}</label>
			<input
				id={id}
				type="range"
				min={min}
				max={max}
				step={step}
				value={value}
				onInput={(event) => onInput(Number((event.target as HTMLInputElement).value))}
			/>
			<output for={id}>{format(value)}</output>
		</>
	);
}

// Reads image files given by a file input or dropped, adds them to the deck and
// returns their names
export async function importImages(files: FileList | File[] | null | undefined): Promise<string[]> {
	const names: string[] = [];
	for (const file of Array.from(files ?? [])) {
		if (!IMAGE_TYPES.includes(file.type)) {
			throw new Error(`« ${file.name} » n'est pas une image PNG, JPEG ou WebP.`);
		}
		names.push(await addImage(file, file.name));
	}
	return names;
}

// Zone accepting dropped image files
export function DropZone({
	onImages,
	onError,
	children,
	class: className = "",
}: {
	onImages: (names: string[]) => void;
	onError: (message: string) => void;
	children: ComponentChildren;
	class?: string;
}) {
	const [over, setOver] = useState(false);
	return (
		<div
			class={`${className} ${over ? "dragover" : ""}`}
			onDragOver={(event) => {
				event.preventDefault();
				setOver(true);
			}}
			onDragLeave={() => setOver(false)}
			onDrop={(event) => {
				event.preventDefault();
				setOver(false);
				importImages(event.dataTransfer?.files).then(onImages, (error) => onError(error.message));
			}}
		>
			{children}
		</div>
	);
}

export function ImportButton({
	label = "Importer une image…",
	onImages,
	onError,
}: {
	label?: string;
	onImages: (names: string[]) => void;
	onError: (message: string) => void;
}) {
	const input = useRef<HTMLInputElement>(null);
	return (
		<>
			<button type="button" class="button" onClick={() => input.current?.click()}>
				{label}
			</button>
			<input
				ref={input}
				type="file"
				accept={IMAGE_TYPES.join(",")}
				hidden
				onChange={(event) => {
					const target = event.target as HTMLInputElement;
					importImages(target.files).then(onImages, (error) => onError(error.message));
					target.value = "";
				}}
			/>
		</>
	);
}

// The images of the deck, to pick one
export function ImageChoices({
	context,
	images,
	selected,
	onSelect,
}: {
	context: DeckContext;
	images: Record<string, Blob>;
	selected?: string;
	onSelect: (name: string | undefined) => void;
}) {
	const urls = useMemo(
		() => Object.entries(images).map(([name, blob]) => ({ name, url: URL.createObjectURL(blob) })),
		[images],
	);
	useEffect(() => () => urls.forEach(({ url }) => URL.revokeObjectURL(url)), [urls]);
	return (
		<div class="image-list" role="group" aria-label="Images du jeu">
			<button type="button" class="image-choice" aria-pressed={!selected} onClick={() => onSelect(undefined)}>
				<img alt="" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'/%3E" />
				<span>Aucune image</span>
			</button>
			{urls.map(({ name, url }) => {
				const asset = context.images.get(name);
				return (
					<button
						type="button"
						key={name}
						class="image-choice"
						aria-pressed={selected === name}
						onClick={() => onSelect(name)}
						title={asset ? `${name} (${asset.width} × ${asset.height})` : name}
					>
						<img alt="" src={url} loading="lazy" />
						<span>{name}</span>
					</button>
				);
			})}
		</div>
	);
}

export function Notice({ kind = "", children }: { kind?: "" | "error" | "ok"; children: ComponentChildren }) {
	return (
		<div class={`notice ${kind}`} role={kind === "error" ? "alert" : "status"}>
			{children}
		</div>
	);
}
