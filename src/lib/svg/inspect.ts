import { SVGPathData } from 'svg-pathdata';
import { buildEdges, formatMeasure, parseNumber, parsePointsAttribute } from './geometry';
import type { InspectableNode, InspectableShapeKind, WorkingDocument } from './types';

type InspectWindow = Window & typeof globalThis;

const SUPPORTED_SHAPES = [
	'rect',
	'circle',
	'ellipse',
	'line',
	'polygon',
	'polyline',
	'path'
] satisfies InspectableShapeKind[];

const LABELS: Record<InspectableShapeKind, string> = {
	rect: 'Rect',
	circle: 'Circle',
	ellipse: 'Ellipse',
	line: 'Line',
	polygon: 'Polygon',
	polyline: 'Polyline',
	path: 'Path'
};

function getElementAttributes(element: Element) {
	return [...element.attributes]
		.filter((attribute) => attribute.name !== 'data-svgplus-node-id')
		.map((attribute) => ({
			name: attribute.name,
			value: attribute.value
		}));
}

function getNodeMetrics(kind: InspectableShapeKind, element: Element) {
	switch (kind) {
		case 'rect': {
			const x = parseNumber(element.getAttribute('x'));
			const y = parseNumber(element.getAttribute('y'));
			const width = parseNumber(element.getAttribute('width'));
			const height = parseNumber(element.getAttribute('height'));
			return [
				{ label: 'x', value: formatMeasure(x) },
				{ label: 'y', value: formatMeasure(y) },
				{ label: 'width', value: formatMeasure(width) },
				{ label: 'height', value: formatMeasure(height) },
				{
					label: 'bbox',
					value: `${formatMeasure(x)},${formatMeasure(y)} ${formatMeasure(width)}x${formatMeasure(height)}`
				}
			];
		}
		case 'circle': {
			const cx = parseNumber(element.getAttribute('cx'));
			const cy = parseNumber(element.getAttribute('cy'));
			const radius = parseNumber(element.getAttribute('r'));
			return [
				{ label: 'cx', value: formatMeasure(cx) },
				{ label: 'cy', value: formatMeasure(cy) },
				{ label: 'r', value: formatMeasure(radius) },
				{
					label: 'bbox',
					value: `${formatMeasure(cx - radius)},${formatMeasure(cy - radius)} ${formatMeasure(radius * 2)}x${formatMeasure(radius * 2)}`
				}
			];
		}
		case 'ellipse': {
			const cx = parseNumber(element.getAttribute('cx'));
			const cy = parseNumber(element.getAttribute('cy'));
			const rx = parseNumber(element.getAttribute('rx'));
			const ry = parseNumber(element.getAttribute('ry'));
			return [
				{ label: 'cx', value: formatMeasure(cx) },
				{ label: 'cy', value: formatMeasure(cy) },
				{ label: 'rx', value: formatMeasure(rx) },
				{ label: 'ry', value: formatMeasure(ry) },
				{
					label: 'bbox',
					value: `${formatMeasure(cx - rx)},${formatMeasure(cy - ry)} ${formatMeasure(rx * 2)}x${formatMeasure(ry * 2)}`
				}
			];
		}
		case 'line': {
			const x1 = parseNumber(element.getAttribute('x1'));
			const y1 = parseNumber(element.getAttribute('y1'));
			const x2 = parseNumber(element.getAttribute('x2'));
			const y2 = parseNumber(element.getAttribute('y2'));
			const [edge] = buildEdges(
				[
					{ x: x1, y: y1 },
					{ x: x2, y: y2 }
				],
				false
			);
			return [
				{ label: 'x1', value: formatMeasure(x1) },
				{ label: 'y1', value: formatMeasure(y1) },
				{ label: 'x2', value: formatMeasure(x2) },
				{ label: 'y2', value: formatMeasure(y2) },
				{ label: 'length', value: formatMeasure(edge.length) }
			];
		}
		case 'polygon':
		case 'polyline': {
			const points = parsePointsAttribute(element.getAttribute('points') ?? '');
			const edges = buildEdges(points, kind === 'polygon');
			const totalLength = edges.reduce((sum, edge) => sum + edge.length, 0);
			return [
				{ label: 'points', value: String(points.length) },
				{ label: 'segments', value: String(edges.length) },
				{ label: 'total length', value: formatMeasure(totalLength) }
			];
		}
		case 'path': {
			const d = element.getAttribute('d') ?? '';
			try {
				const commands = SVGPathData.parse(d);
				const encoded = SVGPathData.encode(commands);
				return [
					{ label: 'commands', value: String(commands.length) },
					{ label: 'd length', value: String(encoded.length) },
					{ label: 'overlay', value: 'inspect-only' }
				];
			} catch {
				const commands = d.match(/[A-Za-z]/g) ?? [];
				return [
					{ label: 'commands', value: String(commands.length) },
					{ label: 'd length', value: String(d.length) },
					{ label: 'overlay', value: 'inspect-only' }
				];
			}
		}
	}
}

function createInspectableNode(
	element: Element,
	id: string,
	kind: InspectableShapeKind,
	index: number
): InspectableNode {
	return {
		id,
		kind,
		label: `${LABELS[kind]} ${index + 1}`,
		attributes: getElementAttributes(element),
		metrics: getNodeMetrics(kind, element)
	};
}

export function inspectSvgDocument(
	sanitizedSource: string,
	domWindow: InspectWindow
): WorkingDocument | null {
	const source = sanitizedSource.trim();
	if (!source) {
		return null;
	}

	const parser = new domWindow.DOMParser();
	const parsed = parser.parseFromString(source, 'image/svg+xml');
	const parseError = parsed.querySelector('parsererror');

	if (parseError || parsed.documentElement.localName !== 'svg') {
		return null;
	}

	const serializer = new domWindow.XMLSerializer();
	const svgRoot = parsed.documentElement;
	const nodes: InspectableNode[] = [];

	SUPPORTED_SHAPES.forEach((kind) => {
		const elements = [...svgRoot.querySelectorAll(kind)];

		elements.forEach((element, index) => {
			const id = `${kind}-${nodes.length + 1}`;
			element.setAttribute('data-svgplus-node-id', id);
			nodes.push(createInspectableNode(element, id, kind, index));
		});
	});

	return {
		nodeCount: svgRoot.querySelectorAll('*').length,
		shapeCount: nodes.length,
		supportedShapeCount: nodes.length,
		annotatedSvgSource: serializer.serializeToString(svgRoot),
		nodes
	};
}

export function inspectSelectedNodeFromMarkup(
	markup: string,
	selectedId: string,
	domWindow: InspectWindow
): InspectableNode | null {
	const svgRoot = cloneSvgRoot(markup, domWindow);
	if (!svgRoot) {
		return null;
	}

	const selectedElement = svgRoot.querySelector(`[data-svgplus-node-id="${selectedId}"]`);
	if (!(selectedElement instanceof domWindow.Element)) {
		return null;
	}

	const kind = selectedElement.localName as InspectableShapeKind;
	if (!SUPPORTED_SHAPES.includes(kind)) {
		return null;
	}

	return createInspectableNode(selectedElement, selectedId, kind, 0);
}

function cloneSvgRoot(markup: string, domWindow: InspectWindow) {
	const parser = new domWindow.DOMParser();
	const parsed = parser.parseFromString(markup.trim(), 'image/svg+xml');
	const parseError = parsed.querySelector('parsererror');

	if (parseError || parsed.documentElement.localName !== 'svg') {
		return null;
	}

	return parsed.documentElement;
}
