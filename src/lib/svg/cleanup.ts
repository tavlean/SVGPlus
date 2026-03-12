import { SVGPathData } from 'svg-pathdata';
import { formatMeasure, parsePointsAttribute } from './geometry';

type CleanupWindow = Window & typeof globalThis;

export interface CleanupResult {
	markup: string;
	steps: string[];
}

const ATTRIBUTE_PRIORITY = [
	'viewBox',
	'x',
	'y',
	'width',
	'height',
	'x1',
	'y1',
	'x2',
	'y2',
	'cx',
	'cy',
	'r',
	'rx',
	'ry',
	'points',
	'd',
	'transform',
	'fill',
	'stroke',
	'stroke-width',
	'opacity'
];

export function cleanupSvgMarkup(markup: string, domWindow: CleanupWindow): CleanupResult {
	const parser = new domWindow.DOMParser();
	const parsed = parser.parseFromString(markup.trim(), 'image/svg+xml');
	const parseError = parsed.querySelector('parsererror');

	if (parseError || parsed.documentElement.localName !== 'svg') {
		return {
			markup,
			steps: []
		};
	}

	const svgRoot = parsed.documentElement;
	const stats = {
		removedEmptyGroups: 0,
		normalizedNumbers: false,
		normalizedPoints: false,
		normalizedPaths: false,
		sortedAttributes: false
	};

	pruneEmptyGroups(svgRoot, stats);

	for (const element of [svgRoot, ...svgRoot.querySelectorAll('*')]) {
		normalizeAttributes(element, stats);
	}

	const steps: string[] = [];

	if (stats.removedEmptyGroups > 0) {
		steps.push(
			`Removed ${stats.removedEmptyGroups} empty group wrapper${stats.removedEmptyGroups === 1 ? '' : 's'}.`
		);
	}

	if (stats.normalizedNumbers) {
		steps.push('Rounded numeric attributes to deterministic display precision.');
	}

	if (stats.normalizedPoints || stats.normalizedPaths) {
		steps.push('Normalized geometric data for points and path commands.');
	}

	if (stats.sortedAttributes) {
		steps.push('Sorted attributes into a stable serialization order.');
	}

	return {
		markup: new domWindow.XMLSerializer().serializeToString(svgRoot),
		steps
	};
}

function pruneEmptyGroups(svgRoot: Element, stats: { removedEmptyGroups: number }) {
	const groups = [...svgRoot.querySelectorAll('g')].reverse();

	for (const group of groups) {
		if (group.attributes.length > 0) {
			continue;
		}

		if (group.children.length > 0) {
			continue;
		}

		if ((group.textContent ?? '').trim().length > 0) {
			continue;
		}

		group.remove();
		stats.removedEmptyGroups += 1;
	}
}

function normalizeAttributes(
	element: Element,
	stats: {
		normalizedNumbers: boolean;
		normalizedPoints: boolean;
		normalizedPaths: boolean;
		sortedAttributes: boolean;
	}
) {
	const currentAttributes = [...element.attributes].map((attribute) => ({
		name: attribute.name,
		value: normalizeAttributeValue(attribute.name, attribute.value, stats)
	}));
	const sortedAttributes = [...currentAttributes].sort(compareAttributes);

	if (
		currentAttributes.length !== sortedAttributes.length ||
		currentAttributes.some(
			(attribute, index) =>
				attribute.name !== sortedAttributes[index]?.name ||
				attribute.value !== sortedAttributes[index]?.value
		)
	) {
		stats.sortedAttributes = true;
	}

	for (const attribute of [...element.attributes]) {
		element.removeAttribute(attribute.name);
	}

	for (const attribute of sortedAttributes) {
		element.setAttribute(attribute.name, attribute.value);
	}
}

function normalizeAttributeValue(
	name: string,
	value: string,
	stats: {
		normalizedNumbers: boolean;
		normalizedPoints: boolean;
		normalizedPaths: boolean;
	}
) {
	if (name === 'points') {
		const normalized = parsePointsAttribute(value)
			.map((point) => `${formatMeasure(point.x)},${formatMeasure(point.y)}`)
			.join(' ');

		if (normalized && normalized !== value) {
			stats.normalizedPoints = true;
			return normalized;
		}

		return value;
	}

	if (name === 'd') {
		try {
			const normalized = SVGPathData.encode(SVGPathData.parse(value));
			if (normalized !== value) {
				stats.normalizedPaths = true;
				return normalized;
			}
		} catch {
			return value;
		}
	}

	if (name === 'viewBox') {
		const normalized = value
			.trim()
			.split(/[\s,]+/)
			.filter(Boolean)
			.map((entry) => {
				const parsed = Number(entry);
				return Number.isFinite(parsed) ? formatMeasure(parsed) : entry;
			})
			.join(' ');

		if (normalized !== value) {
			stats.normalizedNumbers = true;
			return normalized;
		}

		return value;
	}

	if (/^-?\d*\.?\d+(?:e[-+]?\d+)?$/i.test(value.trim())) {
		const normalized = formatMeasure(Number(value));
		if (normalized !== value) {
			stats.normalizedNumbers = true;
			return normalized;
		}
	}

	return value;
}

function compareAttributes(
	left: { name: string; value: string },
	right: { name: string; value: string }
) {
	const leftPriority = ATTRIBUTE_PRIORITY.indexOf(left.name);
	const rightPriority = ATTRIBUTE_PRIORITY.indexOf(right.name);

	if (leftPriority !== -1 || rightPriority !== -1) {
		return (
			(leftPriority === -1 ? ATTRIBUTE_PRIORITY.length : leftPriority) -
			(rightPriority === -1 ? ATTRIBUTE_PRIORITY.length : rightPriority)
		);
	}

	return left.name.localeCompare(right.name);
}
