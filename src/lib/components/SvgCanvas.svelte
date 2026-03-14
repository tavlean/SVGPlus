<script lang="ts">
	import { getSvgDocument, getSelectedShapeId, setSelectedShape } from '$lib/svgState.svelte.js';
	import DropZone from './DropZone.svelte';
	import AnnotationOverlay from './AnnotationOverlay.svelte';

	const SHAPE_TAGS = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polygon', 'polyline']);

	const MIN_ZOOM = 0.25;
	const MAX_ZOOM = 32;
	const ZOOM_STEP = 1.15;

	let containerEl = $state<HTMLDivElement | null>(null);
	let zoom = $state(1);

	function zoomIn() {
		zoom = Math.min(MAX_ZOOM, zoom * ZOOM_STEP);
	}
	function zoomOut() {
		zoom = Math.max(MIN_ZOOM, zoom / ZOOM_STEP);
	}
	function zoomReset() {
		zoom = 1;
	}

	function handleWheel(e: WheelEvent) {
		// Cmd (Mac) or Ctrl (Win/Linux) + scroll to zoom
		if (e.metaKey || e.ctrlKey) {
			e.preventDefault();
			if (e.deltaY < 0) {
				zoom = Math.min(MAX_ZOOM, zoom * ZOOM_STEP);
			} else {
				zoom = Math.max(MIN_ZOOM, zoom / ZOOM_STEP);
			}
		}
	}

	function zoomPercent(): string {
		return `${Math.round(zoom * 100)}%`;
	}

	/**
	 * Walk up the DOM from the clicked element to find the nearest shape element.
	 */
	function findShapeElement(target: EventTarget | null): Element | null {
		let el = target as Element | null;
		while (el && el !== containerEl) {
			if (SHAPE_TAGS.has(el.tagName.toLowerCase())) return el;
			el = el.parentElement;
		}
		return null;
	}

	/**
	 * Match a DOM element to a shape in the document by comparing element type
	 * and attributes using a best-score approach.
	 */
	function matchShapeId(el: Element): string | null {
		const doc = getSvgDocument();
		if (!doc) return null;

		const tag = el.tagName.toLowerCase();
		const candidates = doc.shapes.filter((s) => s.element === tag);
		if (candidates.length === 0) return null;
		if (candidates.length === 1) return candidates[0].id;

		let bestId: string | null = null;
		let bestScore = -1;

		for (const shape of candidates) {
			let score = 0;
			for (const [name, value] of Object.entries(shape.attributes)) {
				if (el.getAttribute(name) === value) score++;
			}
			if (score > bestScore) {
				bestScore = score;
				bestId = shape.id;
			}
		}

		return bestId;
	}

	function handleClick(e: MouseEvent) {
		const shapeEl = findShapeElement(e.target);
		if (shapeEl) {
			const id = matchShapeId(shapeEl);
			setSelectedShape(id);
		} else {
			setSelectedShape(null);
		}
	}

	/**
	 * Apply selection highlight to the selected shape element in the rendered SVG.
	 */
	$effect(() => {
		const selectedId = getSelectedShapeId();
		const doc = getSvgDocument();
		if (!containerEl) return;

		const prev = containerEl.querySelectorAll('[data-selected]');
		prev.forEach((el) => {
			el.removeAttribute('data-selected');
			(el as SVGElement).style.filter = '';
			(el as SVGElement).style.outline = '';
		});

		if (!selectedId || !doc) return;

		const shape = doc.shapes.find((s) => s.id === selectedId);
		if (!shape) return;

		const candidates = Array.from(containerEl.querySelectorAll(shape.element));
		let bestEl: Element | null = null;
		let bestScore = -1;

		for (const el of candidates) {
			let score = 0;
			for (const [name, value] of Object.entries(shape.attributes)) {
				if (el.getAttribute(name) === value) score++;
			}
			if (score > bestScore) {
				bestScore = score;
				bestEl = el;
			}
		}

		if (bestEl) {
			bestEl.setAttribute('data-selected', 'true');
			(bestEl as SVGElement).style.filter =
				'drop-shadow(0 0 6px #6366f1) drop-shadow(0 0 3px #6366f1) drop-shadow(0 0 1px #a5b4fc)';
		}
	});
</script>

<div class="svg-canvas" bind:this={containerEl} onwheel={handleWheel}>
	{#if getSvgDocument()}
		{@const doc = getSvgDocument()}
		<div
			class="svg-render"
			role="presentation"
			onclick={handleClick}
			style="transform: scale({zoom}); transform-origin: center center;"
		>
			<!-- eslint-disable-next-line svelte/no-at-html-tags -->
			{@html doc?.rawMarkup ?? ''}
		</div>
	{:else}
		<div class="empty-state">
			<p class="empty-hint">Drag & drop an SVG file or paste code in the editor</p>
		</div>
	{/if}

	<AnnotationOverlay {containerEl} />

	<DropZone />

	{#if getSvgDocument()}
		<div class="zoom-toolbar">
			<button class="zoom-btn" onclick={zoomOut} title="Zoom out" aria-label="Zoom out">−</button>
			<button class="zoom-label" onclick={zoomReset} title="Reset zoom" aria-label="Reset zoom">
				{zoomPercent()}
			</button>
			<button class="zoom-btn" onclick={zoomIn} title="Zoom in" aria-label="Zoom in">+</button>
		</div>
	{/if}
</div>

<style>
	.svg-canvas {
		position: relative;
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: auto;
	}

	.svg-render {
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: default;
		transition: transform 0.1s ease-out;
	}

	.svg-render :global(svg) {
		max-width: 100%;
		max-height: 100%;
	}

	.svg-render :global([data-selected]) {
		cursor: pointer;
	}

	.svg-render :global(path),
	.svg-render :global(rect),
	.svg-render :global(circle),
	.svg-render :global(ellipse),
	.svg-render :global(line),
	.svg-render :global(polygon),
	.svg-render :global(polyline) {
		cursor: pointer;
		transition: filter 0.15s ease;
	}

	.empty-state {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
		color: var(--color-text-muted);
		text-align: center;
		padding: 40px;
	}

	.empty-hint {
		font-size: 13px;
		max-width: 260px;
		line-height: 1.6;
	}

	/* Zoom toolbar */
	.zoom-toolbar {
		position: absolute;
		bottom: 12px;
		right: 12px;
		display: flex;
		align-items: center;
		gap: 0;
		background: var(--color-panel);
		border: 1px solid var(--color-border);
		border-radius: 6px;
		overflow: hidden;
		z-index: 10;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
	}

	.zoom-btn,
	.zoom-label {
		border: none;
		background: transparent;
		color: var(--color-text-muted);
		font-family: var(--font-stack);
		font-size: 12px;
		padding: 5px 10px;
		cursor: pointer;
		transition:
			color var(--transition),
			background var(--transition);
	}

	.zoom-btn:hover,
	.zoom-label:hover {
		color: var(--color-text);
		background: color-mix(in srgb, var(--color-accent) 12%, transparent);
	}

	.zoom-btn:focus-visible,
	.zoom-label:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: -2px;
	}

	.zoom-label {
		min-width: 48px;
		text-align: center;
		font-variant-numeric: tabular-nums;
		border-left: 1px solid var(--color-border);
		border-right: 1px solid var(--color-border);
	}
</style>
