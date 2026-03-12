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

function getMetricValue(element: Element, name: string, fallback = '0') {
	return element.getAttribute(name) ?? fallback;
}

function getNodeMetrics(kind: InspectableShapeKind, element: Element) {
	switch (kind) {
		case 'rect':
			return [
				{ label: 'x', value: getMetricValue(element, 'x') },
				{ label: 'y', value: getMetricValue(element, 'y') },
				{ label: 'width', value: getMetricValue(element, 'width') },
				{ label: 'height', value: getMetricValue(element, 'height') }
			];
		case 'circle':
			return [
				{ label: 'cx', value: getMetricValue(element, 'cx') },
				{ label: 'cy', value: getMetricValue(element, 'cy') },
				{ label: 'r', value: getMetricValue(element, 'r') }
			];
		case 'ellipse':
			return [
				{ label: 'cx', value: getMetricValue(element, 'cx') },
				{ label: 'cy', value: getMetricValue(element, 'cy') },
				{ label: 'rx', value: getMetricValue(element, 'rx') },
				{ label: 'ry', value: getMetricValue(element, 'ry') }
			];
		case 'line':
			return [
				{ label: 'x1', value: getMetricValue(element, 'x1') },
				{ label: 'y1', value: getMetricValue(element, 'y1') },
				{ label: 'x2', value: getMetricValue(element, 'x2') },
				{ label: 'y2', value: getMetricValue(element, 'y2') }
			];
		case 'polygon':
		case 'polyline': {
			const points = (element.getAttribute('points') ?? '').split(/[\s,]+/).filter(Boolean);
			return [
				{ label: 'points', value: String(points.length / 2) },
				{ label: 'tokens', value: String(points.length) }
			];
		}
		case 'path': {
			const d = element.getAttribute('d') ?? '';
			const commands = d.match(/[A-Za-z]/g) ?? [];
			return [
				{ label: 'commands', value: String(commands.length) },
				{ label: 'd length', value: String(d.length) }
			];
		}
	}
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
			nodes.push({
				id,
				kind,
				label: `${LABELS[kind]} ${index + 1}`,
				attributes: getElementAttributes(element),
				metrics: getNodeMetrics(kind, element)
			});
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
