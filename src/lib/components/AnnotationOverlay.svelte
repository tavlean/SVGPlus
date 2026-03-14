<script lang="ts">
	import { getAnnotationPoints, getShowAnnotations, getSvgDocument } from '$lib/svgState.svelte.js';
	import type { AnnotationPoint } from '$lib/types.js';

	const SVG_NS = 'http://www.w3.org/2000/svg';

	// Padding around text inside the background rect
	const PAD_X = 3;
	const PAD_Y = 2;
	const FONT_SIZE = 11;
	const CHAR_WIDTH = 6.2;

	interface Props {
		containerEl: HTMLDivElement | null;
	}

	let { containerEl }: Props = $props();

	function textWidth(label: string): number {
		return label.length * CHAR_WIDTH;
	}

	function colorForType(type: AnnotationPoint['type']): string {
		switch (type) {
			case 'vertex':
				return '#f0f0f0';
			case 'control':
				return '#7eb8f7';
			case 'center':
				return '#4ade80';
			case 'dimension':
				return '#a0a0b0';
		}
	}

	function createAnnotationGroup(point: AnnotationPoint): SVGGElement {
		const g = document.createElementNS(SVG_NS, 'g');
		g.setAttribute('class', 'kiro-annotation');
		g.setAttribute('transform', `translate(${point.x}, ${point.y})`);

		const w = textWidth(point.label);
		const bw = w + PAD_X * 2;
		const bh = FONT_SIZE + PAD_Y * 2;

		const rect = document.createElementNS(SVG_NS, 'rect');
		rect.setAttribute('x', '2');
		rect.setAttribute('y', String(-(bh - PAD_Y)));
		rect.setAttribute('width', String(bw));
		rect.setAttribute('height', String(bh));
		rect.setAttribute('rx', '2');
		rect.setAttribute('ry', '2');
		rect.setAttribute(
			'fill',
			point.type === 'dimension' ? 'rgba(10,10,15,0.75)' : 'rgba(10,10,15,0.82)'
		);
		if (point.type === 'dimension') {
			rect.setAttribute('stroke', 'rgba(160,160,176,0.25)');
			rect.setAttribute('stroke-width', '0.5');
		}

		const text = document.createElementNS(SVG_NS, 'text');
		text.setAttribute('x', String(2 + PAD_X));
		text.setAttribute('y', String(-PAD_Y + 1));
		text.setAttribute('font-size', String(FONT_SIZE));
		text.setAttribute('font-family', "ui-monospace, 'Cascadia Code', 'Source Code Pro', monospace");
		text.setAttribute('fill', colorForType(point.type));
		text.setAttribute('dominant-baseline', 'auto');
		text.textContent = point.label;

		g.appendChild(rect);
		g.appendChild(text);
		return g;
	}

	/**
	 * Inject annotation elements directly into the rendered SVG element
	 * so they share the exact same coordinate system and scaling.
	 */
	$effect(() => {
		const show = getShowAnnotations();
		const points = getAnnotationPoints();
		// Subscribe to svgDocument so this re-runs when the SVG re-renders
		getSvgDocument();

		if (!containerEl) return;

		// Find the actual rendered <svg> element
		const svgEl = containerEl.querySelector('.svg-render svg');

		// Clean up any previous annotations
		const prev = containerEl.querySelectorAll('.kiro-annotation');
		prev.forEach((el) => el.remove());

		if (!svgEl || !show || points.length === 0) return;

		// Ensure annotations outside the viewBox are visible
		svgEl.setAttribute('overflow', 'visible');

		// Create a group to hold all annotations, with pointer-events disabled
		const annotationGroup = document.createElementNS(SVG_NS, 'g');
		annotationGroup.setAttribute('class', 'kiro-annotation');
		annotationGroup.style.pointerEvents = 'none';

		for (const point of points) {
			annotationGroup.appendChild(createAnnotationGroup(point));
		}

		svgEl.appendChild(annotationGroup);
	});
</script>
