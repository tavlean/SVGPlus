import type { SvgDocument, SvgShape, TransformParams, AnnotationPoint } from './types.js';
import { parseSvg } from './svg-parser.js';
import { bakeTransform } from './bake-transform.js';
import { computeShapeAnnotations } from './annotation-utils.js';

// Core state
let svgSource = $state.raw<string>('');
let svgDocument = $state.raw<SvgDocument | null>(null);
let parseError = $state.raw<string | null>(null);
let selectedShapeId = $state.raw<string | null>(null);
let showAnnotations = $state.raw<boolean>(true);
let transformParams = $state.raw<TransformParams>({
	rotate: 0,
	scaleX: 1,
	scaleY: 1,
	translateX: 0,
	translateY: 0
});

// Derived
const selectedShape = $derived(svgDocument?.shapes.find((s) => s.id === selectedShapeId) ?? null);
// Compute annotations for all shapes when annotations are visible
const annotationPoints = $derived<AnnotationPoint[]>(
	showAnnotations && svgDocument
		? svgDocument.shapes.flatMap((shape) => computeShapeAnnotations(shape))
		: []
);

// --- Getters ---

export function getSvgSource(): string {
	return svgSource;
}

export function getSvgDocument(): SvgDocument | null {
	return svgDocument;
}

export function getParseError(): string | null {
	return parseError;
}

export function getSelectedShapeId(): string | null {
	return selectedShapeId;
}

export function getShowAnnotations(): boolean {
	return showAnnotations;
}

export function getTransformParams(): TransformParams {
	return transformParams;
}

export function getSelectedShape(): SvgShape | null {
	return selectedShape;
}

export function getAnnotationPoints(): AnnotationPoint[] {
	return annotationPoints;
}

// --- Mutators ---

export function setSvgSource(source: string): void {
	svgSource = source;
	const result = parseSvg(source);
	if (result.ok) {
		svgDocument = result.document;
		parseError = null;
	} else {
		svgDocument = null;
		parseError = result.error;
	}
}

export function setSelectedShape(id: string | null): void {
	selectedShapeId = id;
}

export function updateAttribute(shapeId: string, attrName: string, value: string): void {
	if (!svgDocument) return;

	// Update the attribute in the document model
	const shapes = svgDocument.shapes.map((shape) => {
		if (shape.id !== shapeId) return shape;
		return {
			...shape,
			attributes: { ...shape.attributes, [attrName]: value },
			// Keep transform in sync if the attribute being updated is 'transform'
			transform: attrName === 'transform' ? value : shape.transform
		};
	});

	// Re-serialize the SVG using DOMParser + XMLSerializer to update rawMarkup
	const parser = new DOMParser();
	const doc = parser.parseFromString(svgDocument.rawMarkup, 'image/svg+xml');

	// Find the shape element by matching its attributes to identify it
	// We use the shape's current attributes to locate the element in the DOM
	const shape = svgDocument.shapes.find((s) => s.id === shapeId);
	if (!shape) return;

	// Find the element in the parsed DOM by matching element type and key attributes
	const candidates = Array.from(doc.querySelectorAll(shape.element));
	const el = findMatchingElement(candidates, shape.attributes);

	if (el) {
		el.setAttribute(attrName, value);
		const serializer = new XMLSerializer();
		const newMarkup = serializer.serializeToString(doc);

		// Re-parse to get a fresh document with updated state
		const result = parseSvg(newMarkup);
		if (result.ok) {
			// Preserve shape IDs by mapping them back
			const updatedShapes = result.document.shapes.map((newShape, i) => ({
				...newShape,
				id: shapes[i]?.id ?? newShape.id
			}));
			svgDocument = { ...result.document, shapes: updatedShapes };
			svgSource = newMarkup;
			parseError = null;
		}
	} else {
		// Fallback: just update the in-memory model without re-serializing
		svgDocument = { ...svgDocument, shapes };
	}
}

export function applyTransform(shapeId: string, params: TransformParams): void {
	if (!svgDocument) return;

	const parts: string[] = [];
	if (params.rotate !== 0) parts.push(`rotate(${params.rotate})`);
	if (params.scaleX !== 1 || params.scaleY !== 1)
		parts.push(`scale(${params.scaleX},${params.scaleY})`);
	if (params.translateX !== 0 || params.translateY !== 0)
		parts.push(`translate(${params.translateX},${params.translateY})`);

	const transformStr = parts.join(' ');
	transformParams = params;
	updateAttribute(shapeId, 'transform', transformStr);
}

export function bakeSelectedTransform(): void {
	if (!svgDocument || !selectedShapeId) return;

	const shape = svgDocument.shapes.find((s) => s.id === selectedShapeId);
	if (!shape || !shape.transform) return;

	const baked = bakeTransform(shape);

	// Replace the shape in the document
	const shapes = svgDocument.shapes.map((s) => (s.id === selectedShapeId ? baked : s));

	// Re-serialize using DOMParser + XMLSerializer
	const parser = new DOMParser();
	const doc = parser.parseFromString(svgDocument.rawMarkup, 'image/svg+xml');

	const candidates = Array.from(doc.querySelectorAll(shape.element));
	const el = findMatchingElement(candidates, shape.attributes);

	if (el) {
		// Apply all baked attributes
		for (const [attr, val] of Object.entries(baked.attributes)) {
			el.setAttribute(attr, val);
		}
		// Remove transform attribute
		el.removeAttribute('transform');

		const serializer = new XMLSerializer();
		const newMarkup = serializer.serializeToString(doc);

		const result = parseSvg(newMarkup);
		if (result.ok) {
			const updatedShapes = result.document.shapes.map((newShape, i) => ({
				...newShape,
				id: shapes[i]?.id ?? newShape.id
			}));
			svgDocument = { ...result.document, shapes: updatedShapes };
			svgSource = newMarkup;
			parseError = null;
		}
	} else {
		// Fallback: update in-memory model
		svgDocument = { ...svgDocument, shapes };
	}

	// Reset transform params
	transformParams = { rotate: 0, scaleX: 1, scaleY: 1, translateX: 0, translateY: 0 };
}

export function toggleAnnotations(): void {
	showAnnotations = !showAnnotations;
}

// --- Helpers ---

/**
 * Find the DOM element that best matches the given shape attributes.
 * Uses a scoring approach: the element with the most matching attributes wins.
 */
function findMatchingElement(
	candidates: Element[],
	attributes: Record<string, string>
): Element | null {
	if (candidates.length === 0) return null;
	if (candidates.length === 1) return candidates[0];

	let best: Element | null = null;
	let bestScore = -1;

	for (const el of candidates) {
		let score = 0;
		for (const [name, value] of Object.entries(attributes)) {
			if (el.getAttribute(name) === value) score++;
		}
		if (score > bestScore) {
			bestScore = score;
			best = el;
		}
	}

	return best;
}
