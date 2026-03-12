import { formatMeasure, parseNumber, parsePointsAttribute } from './geometry';

type EditWindow = Window & typeof globalThis;

export function translateSelectedNodeMarkup(params: {
	annotatedSource: string;
	selectedId: string;
	deltaX: number;
	deltaY: number;
	domWindow: EditWindow;
}) {
	const parser = new params.domWindow.DOMParser();
	const parsed = parser.parseFromString(params.annotatedSource.trim(), 'image/svg+xml');
	const parseError = parsed.querySelector('parsererror');

	if (parseError || parsed.documentElement.localName !== 'svg') {
		return null;
	}

	const selected = parsed.querySelector(`[data-svgplus-node-id="${params.selectedId}"]`);
	if (!(selected instanceof params.domWindow.Element)) {
		return null;
	}

	switch (selected.localName) {
		case 'rect':
			translateRect(selected, params.deltaX, params.deltaY);
			break;
		case 'line':
			translateLine(selected, params.deltaX, params.deltaY);
			break;
		case 'polygon':
		case 'polyline':
			translatePointsElement(selected, params.deltaX, params.deltaY);
			break;
		case 'circle':
		case 'ellipse':
			translateCenteredElement(selected, params.deltaX, params.deltaY);
			break;
		default:
			return null;
	}

	return new params.domWindow.XMLSerializer().serializeToString(parsed.documentElement);
}

function translateRect(element: Element, deltaX: number, deltaY: number) {
	element.setAttribute('x', formatMeasure(parseNumber(element.getAttribute('x')) + deltaX));
	element.setAttribute('y', formatMeasure(parseNumber(element.getAttribute('y')) + deltaY));
}

function translateLine(element: Element, deltaX: number, deltaY: number) {
	element.setAttribute('x1', formatMeasure(parseNumber(element.getAttribute('x1')) + deltaX));
	element.setAttribute('y1', formatMeasure(parseNumber(element.getAttribute('y1')) + deltaY));
	element.setAttribute('x2', formatMeasure(parseNumber(element.getAttribute('x2')) + deltaX));
	element.setAttribute('y2', formatMeasure(parseNumber(element.getAttribute('y2')) + deltaY));
}

function translatePointsElement(element: Element, deltaX: number, deltaY: number) {
	const nextPoints = parsePointsAttribute(element.getAttribute('points') ?? '')
		.map((point) => `${formatMeasure(point.x + deltaX)},${formatMeasure(point.y + deltaY)}`)
		.join(' ');

	element.setAttribute('points', nextPoints);
}

function translateCenteredElement(element: Element, deltaX: number, deltaY: number) {
	element.setAttribute('cx', formatMeasure(parseNumber(element.getAttribute('cx')) + deltaX));
	element.setAttribute('cy', formatMeasure(parseNumber(element.getAttribute('cy')) + deltaY));
}
