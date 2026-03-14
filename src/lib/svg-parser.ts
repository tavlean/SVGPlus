import { parsePath } from './path-parser.js';
import type { SvgDocument, SvgShape, ShapeGeometry, ShapeType, SvgParseResult } from './types.js';

const SHAPE_TYPES: ShapeType[] = [
	'path',
	'rect',
	'circle',
	'ellipse',
	'line',
	'polygon',
	'polyline'
];

let idCounter = 0;

function generateId(): string {
	return `shape-${++idCounter}-${Math.floor(Math.random() * 0xffff).toString(16)}`;
}

function getAttr(el: Element, name: string, defaultVal = '0'): number {
	const val = el.getAttribute(name);
	if (val === null || val === '') return parseFloat(defaultVal);
	return parseFloat(val) || 0;
}

function parsePoints(pointsStr: string): [number, number][] {
	const nums = pointsStr
		.trim()
		.split(/[\s,]+/)
		.map(Number)
		.filter((n) => !isNaN(n));
	const pairs: [number, number][] = [];
	for (let i = 0; i + 1 < nums.length; i += 2) {
		pairs.push([nums[i], nums[i + 1]]);
	}
	return pairs;
}

function extractGeometry(el: Element, type: ShapeType): ShapeGeometry | null {
	switch (type) {
		case 'rect':
			return {
				type: 'rect',
				x: getAttr(el, 'x'),
				y: getAttr(el, 'y'),
				width: getAttr(el, 'width'),
				height: getAttr(el, 'height'),
				...(el.hasAttribute('rx') ? { rx: getAttr(el, 'rx') } : {}),
				...(el.hasAttribute('ry') ? { ry: getAttr(el, 'ry') } : {})
			};
		case 'circle':
			return {
				type: 'circle',
				cx: getAttr(el, 'cx'),
				cy: getAttr(el, 'cy'),
				r: getAttr(el, 'r')
			};
		case 'ellipse':
			return {
				type: 'ellipse',
				cx: getAttr(el, 'cx'),
				cy: getAttr(el, 'cy'),
				rx: getAttr(el, 'rx'),
				ry: getAttr(el, 'ry')
			};
		case 'line':
			return {
				type: 'line',
				x1: getAttr(el, 'x1'),
				y1: getAttr(el, 'y1'),
				x2: getAttr(el, 'x2'),
				y2: getAttr(el, 'y2')
			};
		case 'polygon':
		case 'polyline': {
			const pts = el.getAttribute('points') ?? '';
			return { type, points: parsePoints(pts) };
		}
		case 'path': {
			const d = el.getAttribute('d') ?? '';
			const result = parsePath(d);
			if (!result.ok) return null;
			return { type: 'path', commands: result.commands };
		}
	}
}

function extractAttributes(el: Element): Record<string, string> {
	const attrs: Record<string, string> = {};
	for (const attr of Array.from(el.attributes)) {
		attrs[attr.name] = attr.value;
	}
	return attrs;
}

function walkShapes(root: Element): SvgShape[] {
	const shapes: SvgShape[] = [];

	function walk(el: Element) {
		const tag = el.tagName.toLowerCase() as ShapeType;
		if (SHAPE_TYPES.includes(tag)) {
			const geometry = extractGeometry(el, tag);
			if (geometry !== null) {
				shapes.push({
					id: generateId(),
					type: tag,
					element: tag,
					attributes: extractAttributes(el),
					transform: el.getAttribute('transform'),
					geometry
				});
			}
		}
		for (const child of Array.from(el.children)) {
			walk(child);
		}
	}

	walk(root);
	return shapes;
}

function parseViewBox(vb: string | null): SvgDocument['viewBox'] {
	if (!vb) return null;
	const parts = vb
		.trim()
		.split(/[\s,]+/)
		.map(Number);
	if (parts.length < 4 || parts.some(isNaN)) return null;
	return { x: parts[0], y: parts[1], width: parts[2], height: parts[3] };
}

export function parseSvg(markup: string): SvgParseResult {
	if (typeof markup !== 'string' || markup.trim() === '') {
		return { ok: false, error: 'Empty or invalid SVG markup' };
	}

	const parser = new DOMParser();
	const doc = parser.parseFromString(markup, 'image/svg+xml');

	// Check for parse errors
	const parseError = doc.querySelector('parsererror');
	if (parseError) {
		const msg = parseError.textContent ?? 'Unknown parse error';
		return { ok: false, error: msg.trim() };
	}

	const svgEl = doc.documentElement;
	if (svgEl.tagName.toLowerCase() !== 'svg') {
		return { ok: false, error: 'Root element is not an <svg>' };
	}

	const shapes = walkShapes(svgEl);

	const document: SvgDocument = {
		viewBox: parseViewBox(svgEl.getAttribute('viewBox')),
		width: svgEl.getAttribute('width'),
		height: svgEl.getAttribute('height'),
		shapes,
		rawMarkup: markup
	};

	return { ok: true, document };
}
