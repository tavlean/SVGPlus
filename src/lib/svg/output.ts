import { buildEdges, formatMeasure, parseNumber, parsePointsAttribute } from './geometry';
import type { SessionWarning } from './types';

type OutputWindow = Window & typeof globalThis;

export interface TransformDraftLike {
	mode: 'idle' | 'translate' | 'rotate' | 'scale';
	translateX: number;
	translateY: number;
	rotate: number;
	scaleX: number;
	scaleY: number;
}

export interface MaterializedOutput {
	previewMarkup: string;
	outputMarkup: string;
	canPromote: boolean;
	warnings: SessionWarning[];
}

function isIdentityDraft(draft: TransformDraftLike) {
	return (
		draft.translateX === 0 &&
		draft.translateY === 0 &&
		draft.rotate === 0 &&
		draft.scaleX === 1 &&
		draft.scaleY === 1
	);
}

function cloneSvgRoot(markup: string, domWindow: OutputWindow) {
	const parser = new domWindow.DOMParser();
	const parsed = parser.parseFromString(markup.trim(), 'image/svg+xml');
	const parseError = parsed.querySelector('parsererror');

	if (parseError || parsed.documentElement.localName !== 'svg') {
		return null;
	}

	return parsed.documentElement as unknown as SVGSVGElement;
}

function serializeSvgRoot(svgRoot: SVGSVGElement, domWindow: OutputWindow) {
	return new domWindow.XMLSerializer().serializeToString(svgRoot);
}

function stripCodexAttributes(svgRoot: SVGSVGElement) {
	for (const element of svgRoot.querySelectorAll('[data-svgplus-node-id]')) {
		element.removeAttribute('data-svgplus-node-id');
		element.removeAttribute('data-svgplus-selected');
	}
}

function hasExistingTransform(element: Element) {
	return element.hasAttribute('transform');
}

function toRadians(degrees: number) {
	return (degrees * Math.PI) / 180;
}

function transformPoint(
	point: { x: number; y: number },
	center: { x: number; y: number },
	draft: TransformDraftLike
) {
	const scaledX = center.x + (point.x - center.x) * draft.scaleX;
	const scaledY = center.y + (point.y - center.y) * draft.scaleY;
	const radians = toRadians(draft.rotate);
	const offsetX = scaledX - center.x;
	const offsetY = scaledY - center.y;
	const rotatedX = center.x + offsetX * Math.cos(radians) - offsetY * Math.sin(radians);
	const rotatedY = center.y + offsetX * Math.sin(radians) + offsetY * Math.cos(radians);

	return {
		x: rotatedX + draft.translateX,
		y: rotatedY + draft.translateY
	};
}

function formatPoints(points: Array<{ x: number; y: number }>) {
	return points.map((point) => `${formatMeasure(point.x)},${formatMeasure(point.y)}`).join(' ');
}

function setRectGeometry(element: Element, points: Array<{ x: number; y: number }>) {
	const xs = points.map((point) => point.x);
	const ys = points.map((point) => point.y);
	const minX = Math.min(...xs);
	const minY = Math.min(...ys);
	const maxX = Math.max(...xs);
	const maxY = Math.max(...ys);
	element.setAttribute('x', formatMeasure(minX));
	element.setAttribute('y', formatMeasure(minY));
	element.setAttribute('width', formatMeasure(maxX - minX));
	element.setAttribute('height', formatMeasure(maxY - minY));
}

function replaceWithPolygon(element: Element, points: Array<{ x: number; y: number }>) {
	const polygon = element.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'polygon');
	for (const attribute of [...element.attributes]) {
		if (
			attribute.name === 'x' ||
			attribute.name === 'y' ||
			attribute.name === 'width' ||
			attribute.name === 'height'
		) {
			continue;
		}

		polygon.setAttribute(attribute.name, attribute.value);
	}
	polygon.setAttribute('points', formatPoints(points));
	element.replaceWith(polygon);
}

function transformRect(element: Element, draft: TransformDraftLike) {
	const x = parseNumber(element.getAttribute('x'));
	const y = parseNumber(element.getAttribute('y'));
	const width = parseNumber(element.getAttribute('width'));
	const height = parseNumber(element.getAttribute('height'));
	const center = { x: x + width / 2, y: y + height / 2 };
	const corners = [
		{ x, y },
		{ x: x + width, y },
		{ x: x + width, y: y + height },
		{ x, y: y + height }
	].map((point) => transformPoint(point, center, draft));

	if (draft.rotate === 0) {
		setRectGeometry(element, corners);
		return null;
	}

	replaceWithPolygon(element, corners);
	return null;
}

function transformLine(element: Element, draft: TransformDraftLike) {
	const x1 = parseNumber(element.getAttribute('x1'));
	const y1 = parseNumber(element.getAttribute('y1'));
	const x2 = parseNumber(element.getAttribute('x2'));
	const y2 = parseNumber(element.getAttribute('y2'));
	const center = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
	const start = transformPoint({ x: x1, y: y1 }, center, draft);
	const end = transformPoint({ x: x2, y: y2 }, center, draft);

	element.setAttribute('x1', formatMeasure(start.x));
	element.setAttribute('y1', formatMeasure(start.y));
	element.setAttribute('x2', formatMeasure(end.x));
	element.setAttribute('y2', formatMeasure(end.y));
	return null;
}

function transformPointsElement(element: Element, draft: TransformDraftLike, closed: boolean) {
	const points = parsePointsAttribute(element.getAttribute('points') ?? '');
	if (points.length === 0) {
		return null;
	}

	const xs = points.map((point) => point.x);
	const ys = points.map((point) => point.y);
	const center = {
		x: (Math.min(...xs) + Math.max(...xs)) / 2,
		y: (Math.min(...ys) + Math.max(...ys)) / 2
	};
	const transformed = points.map((point) => transformPoint(point, center, draft));
	element.setAttribute('points', formatPoints(transformed));

	const edges = buildEdges(transformed, closed);
	return edges.length > 0 ? null : null;
}

function transformCircle(element: Element, draft: TransformDraftLike) {
	const cx = parseNumber(element.getAttribute('cx'));
	const cy = parseNumber(element.getAttribute('cy'));
	const radius = parseNumber(element.getAttribute('r'));
	const translatedCenter = {
		x: cx + draft.translateX,
		y: cy + draft.translateY
	};

	if (draft.rotate !== 0 && draft.scaleX !== draft.scaleY) {
		return {
			code: 'OUTPUT_UNSUPPORTED_CIRCLE_ROTATION',
			level: 'warning' as const,
			message: 'Non-uniform circle scaling cannot be baked together with rotation in phase one.'
		};
	}

	if (draft.scaleX === draft.scaleY) {
		element.setAttribute('cx', formatMeasure(translatedCenter.x));
		element.setAttribute('cy', formatMeasure(translatedCenter.y));
		element.setAttribute('r', formatMeasure(radius * Math.abs(draft.scaleX)));
		return null;
	}

	if (draft.rotate !== 0) {
		return {
			code: 'OUTPUT_UNSUPPORTED_CIRCLE_ROTATION',
			level: 'warning' as const,
			message: 'Rotated circle-to-ellipse baking is disabled in phase one.'
		};
	}

	const ellipse = element.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
	for (const attribute of [...element.attributes]) {
		if (attribute.name === 'r') {
			continue;
		}

		ellipse.setAttribute(attribute.name, attribute.value);
	}

	ellipse.setAttribute('cx', formatMeasure(translatedCenter.x));
	ellipse.setAttribute('cy', formatMeasure(translatedCenter.y));
	ellipse.setAttribute('rx', formatMeasure(radius * Math.abs(draft.scaleX)));
	ellipse.setAttribute('ry', formatMeasure(radius * Math.abs(draft.scaleY)));
	element.replaceWith(ellipse);
	return null;
}

function transformEllipse(element: Element, draft: TransformDraftLike) {
	const cx = parseNumber(element.getAttribute('cx'));
	const cy = parseNumber(element.getAttribute('cy'));
	const rx = parseNumber(element.getAttribute('rx'));
	const ry = parseNumber(element.getAttribute('ry'));

	if (draft.rotate !== 0) {
		return {
			code: 'OUTPUT_UNSUPPORTED_ELLIPSE_ROTATION',
			level: 'warning' as const,
			message: 'Ellipse rotation baking is disabled in phase one to avoid silent geometry drift.'
		};
	}

	element.setAttribute('cx', formatMeasure(cx + draft.translateX));
	element.setAttribute('cy', formatMeasure(cy + draft.translateY));
	element.setAttribute('rx', formatMeasure(rx * Math.abs(draft.scaleX)));
	element.setAttribute('ry', formatMeasure(ry * Math.abs(draft.scaleY)));
	return null;
}

function applyDraftToElement(element: Element, draft: TransformDraftLike) {
	if (hasExistingTransform(element)) {
		return {
			code: 'OUTPUT_UNSUPPORTED_EXISTING_TRANSFORM',
			level: 'warning' as const,
			message:
				'Baking onto nodes that already carry a transform attribute is disabled in phase one.'
		};
	}

	switch (element.localName) {
		case 'rect':
			return transformRect(element, draft);
		case 'line':
			return transformLine(element, draft);
		case 'polygon':
			return transformPointsElement(element, draft, true);
		case 'polyline':
			return transformPointsElement(element, draft, false);
		case 'circle':
			return transformCircle(element, draft);
		case 'ellipse':
			return transformEllipse(element, draft);
		case 'path':
			return {
				code: 'OUTPUT_UNSUPPORTED_PATH',
				level: 'warning' as const,
				message: 'Path nodes remain inspect-only in phase one, so transform baking is disabled.'
			};
		default:
			return {
				code: 'OUTPUT_UNSUPPORTED_NODE',
				level: 'warning' as const,
				message: 'This node type cannot be baked safely in phase one.'
			};
	}
}

export function materializeOutput(params: {
	annotatedSource: string;
	selectedId: string | null;
	draft: TransformDraftLike;
	domWindow: OutputWindow;
}): MaterializedOutput {
	const previewRoot = cloneSvgRoot(params.annotatedSource, params.domWindow);
	const outputRoot = cloneSvgRoot(params.annotatedSource, params.domWindow);

	if (!previewRoot || !outputRoot) {
		return {
			previewMarkup: '',
			outputMarkup: '',
			canPromote: false,
			warnings: []
		};
	}

	const warnings: SessionWarning[] = [];
	const draftIsIdentity = isIdentityDraft(params.draft);

	if (params.selectedId && !draftIsIdentity) {
		const previewSelected = previewRoot.querySelector(
			`[data-svgplus-node-id="${params.selectedId}"]`
		);
		const outputSelected = outputRoot.querySelector(
			`[data-svgplus-node-id="${params.selectedId}"]`
		);

		if (!previewSelected || !outputSelected) {
			warnings.push({
				code: 'OUTPUT_SELECTION_MISSING',
				level: 'warning',
				message: 'The selected node could not be found in the working document.'
			});
		} else {
			const previewWarning = applyDraftToElement(previewSelected, params.draft);
			const outputWarning = applyDraftToElement(outputSelected, params.draft);
			if (previewWarning ?? outputWarning) {
				warnings.push((previewWarning ?? outputWarning) as SessionWarning);
			}
		}
	} else if (!params.selectedId && !draftIsIdentity) {
		warnings.push({
			code: 'OUTPUT_SELECTION_REQUIRED',
			level: 'warning',
			message: 'Select a supported shape before baking translate, rotate, or scale into Output.'
		});
	}

	stripCodexAttributes(outputRoot);

	return {
		previewMarkup: serializeSvgRoot(previewRoot, params.domWindow),
		outputMarkup: serializeSvgRoot(outputRoot, params.domWindow),
		canPromote: warnings.length === 0 || draftIsIdentity,
		warnings
	};
}
