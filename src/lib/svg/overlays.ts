import {
	buildEdges,
	formatMeasure,
	midpoint,
	parseNumber,
	parsePointsAttribute,
	type SvgPoint
} from './geometry';

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgElement<K extends keyof SVGElementTagNameMap>(
	document: Document,
	name: K
): SVGElementTagNameMap[K] {
	return document.createElementNS(SVG_NS, name);
}

function setAttributes(element: Element, attributes: Record<string, string>) {
	for (const [name, value] of Object.entries(attributes)) {
		element.setAttribute(name, value);
	}
}

function transformPoint(
	svg: SVGSVGElement,
	element: SVGGraphicsElement,
	point: SvgPoint
): SvgPoint {
	const window = svg.ownerDocument.defaultView;
	const ctm = element.getCTM();

	if (!window || !ctm) {
		return point;
	}

	const transformed = new window.DOMPoint(point.x, point.y).matrixTransform(ctm);
	return { x: transformed.x, y: transformed.y };
}

function appendLine(
	group: SVGGElement,
	start: SvgPoint,
	end: SvgPoint,
	kind: 'edge' | 'radius' | 'bbox'
) {
	const line = createSvgElement(group.ownerDocument, 'line');
	line.classList.add('svgplus-overlay-line');
	setAttributes(line, {
		x1: String(start.x),
		y1: String(start.y),
		x2: String(end.x),
		y2: String(end.y),
		'data-overlay-kind': kind
	});

	if (kind === 'bbox') {
		line.classList.add('svgplus-overlay-bbox');
	}

	group.append(line);
}

function appendText(
	group: SVGGElement,
	point: SvgPoint,
	text: string,
	kind: 'point-label' | 'edge-label' | 'dimension-label' | 'bbox-label'
) {
	const label = createSvgElement(group.ownerDocument, 'text');
	label.classList.add('svgplus-overlay-text');
	label.textContent = text;
	setAttributes(label, {
		x: String(point.x),
		y: String(point.y),
		'data-overlay-kind': kind
	});
	group.append(label);
}

function appendPoint(group: SVGGElement, point: SvgPoint, label: string) {
	const marker = createSvgElement(group.ownerDocument, 'circle');
	marker.classList.add('svgplus-overlay-point');
	setAttributes(marker, {
		cx: String(point.x),
		cy: String(point.y),
		r: '4',
		'data-overlay-kind': 'point'
	});
	group.append(marker);

	appendText(group, { x: point.x + 8, y: point.y - 8 }, label, 'point-label');
}

function appendBbox(group: SVGGElement, points: SvgPoint[]) {
	for (const edge of buildEdges(points, true)) {
		appendLine(group, edge.start, edge.end, 'bbox');
	}

	const [topLeft] = points;
	appendText(group, { x: topLeft.x + 8, y: topLeft.y - 10 }, 'bbox', 'bbox-label');
}

function buildRectOverlay(group: SVGGElement, svg: SVGSVGElement, element: SVGGraphicsElement) {
	const x = parseNumber(element.getAttribute('x'));
	const y = parseNumber(element.getAttribute('y'));
	const width = parseNumber(element.getAttribute('width'));
	const height = parseNumber(element.getAttribute('height'));
	const points = [
		{ x, y },
		{ x: x + width, y },
		{ x: x + width, y: y + height },
		{ x, y: y + height }
	].map((point) => transformPoint(svg, element, point));
	const edges = buildEdges(points, true);

	for (const edge of edges) {
		appendLine(group, edge.start, edge.end, 'edge');
	}

	points.forEach((point, index) => appendPoint(group, point, `c${index + 1}`));
	appendText(
		group,
		midpoint(points[0], points[1]),
		`w ${formatMeasure(edges[0].length)}`,
		'dimension-label'
	);
	appendText(
		group,
		midpoint(points[1], points[2]),
		`h ${formatMeasure(edges[1].length)}`,
		'dimension-label'
	);
}

function buildPolygonOverlay(
	group: SVGGElement,
	svg: SVGSVGElement,
	element: SVGGraphicsElement,
	closed: boolean
) {
	const worldPoints = parsePointsAttribute(element.getAttribute('points') ?? '').map((point) =>
		transformPoint(svg, element, point)
	);

	worldPoints.forEach((point, index) => appendPoint(group, point, `p${index}`));

	for (const edge of buildEdges(worldPoints, closed)) {
		appendLine(group, edge.start, edge.end, 'edge');
		appendText(group, midpoint(edge.start, edge.end), formatMeasure(edge.length), 'edge-label');
	}
}

function buildLineOverlay(group: SVGGElement, svg: SVGSVGElement, element: SVGGraphicsElement) {
	const start = transformPoint(svg, element, {
		x: parseNumber(element.getAttribute('x1')),
		y: parseNumber(element.getAttribute('y1'))
	});
	const end = transformPoint(svg, element, {
		x: parseNumber(element.getAttribute('x2')),
		y: parseNumber(element.getAttribute('y2'))
	});
	const [edge] = buildEdges([start, end], false);

	appendLine(group, start, end, 'edge');
	appendPoint(group, start, 'start');
	appendPoint(group, end, 'end');
	appendText(group, midpoint(start, end), `len ${formatMeasure(edge.length)}`, 'dimension-label');
}

function buildCircleOverlay(group: SVGGElement, svg: SVGSVGElement, element: SVGGraphicsElement) {
	const cx = parseNumber(element.getAttribute('cx'));
	const cy = parseNumber(element.getAttribute('cy'));
	const radius = parseNumber(element.getAttribute('r'));
	const center = transformPoint(svg, element, { x: cx, y: cy });
	const east = transformPoint(svg, element, { x: cx + radius, y: cy });
	const [edge] = buildEdges([center, east], false);
	const bbox = [
		{ x: cx - radius, y: cy - radius },
		{ x: cx + radius, y: cy - radius },
		{ x: cx + radius, y: cy + radius },
		{ x: cx - radius, y: cy + radius }
	].map((point) => transformPoint(svg, element, point));

	appendPoint(group, center, 'center');
	appendLine(group, center, east, 'radius');
	appendText(group, midpoint(center, east), `r ${formatMeasure(edge.length)}`, 'dimension-label');
	appendBbox(group, bbox);
}

function buildEllipseOverlay(group: SVGGElement, svg: SVGSVGElement, element: SVGGraphicsElement) {
	const cx = parseNumber(element.getAttribute('cx'));
	const cy = parseNumber(element.getAttribute('cy'));
	const rx = parseNumber(element.getAttribute('rx'));
	const ry = parseNumber(element.getAttribute('ry'));
	const center = transformPoint(svg, element, { x: cx, y: cy });
	const east = transformPoint(svg, element, { x: cx + rx, y: cy });
	const south = transformPoint(svg, element, { x: cx, y: cy + ry });
	const [xEdge] = buildEdges([center, east], false);
	const [yEdge] = buildEdges([center, south], false);
	const bbox = [
		{ x: cx - rx, y: cy - ry },
		{ x: cx + rx, y: cy - ry },
		{ x: cx + rx, y: cy + ry },
		{ x: cx - rx, y: cy + ry }
	].map((point) => transformPoint(svg, element, point));

	appendPoint(group, center, 'center');
	appendLine(group, center, east, 'radius');
	appendLine(group, center, south, 'radius');
	appendText(group, midpoint(center, east), `rx ${formatMeasure(xEdge.length)}`, 'dimension-label');
	appendText(
		group,
		midpoint(center, south),
		`ry ${formatMeasure(yEdge.length)}`,
		'dimension-label'
	);
	appendBbox(group, bbox);
}

export function buildSelectionOverlay(
	svg: SVGSVGElement,
	selectedElement: SVGGraphicsElement
): SVGGElement | null {
	const group = createSvgElement(svg.ownerDocument, 'g');
	group.classList.add('svgplus-overlay');
	group.setAttribute('aria-hidden', 'true');

	switch (selectedElement.localName) {
		case 'rect':
			buildRectOverlay(group, svg, selectedElement);
			break;
		case 'polygon':
			buildPolygonOverlay(group, svg, selectedElement, true);
			break;
		case 'polyline':
			buildPolygonOverlay(group, svg, selectedElement, false);
			break;
		case 'line':
			buildLineOverlay(group, svg, selectedElement);
			break;
		case 'circle':
			buildCircleOverlay(group, svg, selectedElement);
			break;
		case 'ellipse':
			buildEllipseOverlay(group, svg, selectedElement);
			break;
		case 'path':
			return null;
		default:
			return null;
	}

	return group.childElementCount > 0 ? group : null;
}
