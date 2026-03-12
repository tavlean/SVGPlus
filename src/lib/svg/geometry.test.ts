import { expect, test } from 'vitest';

import { buildEdges, distanceBetween, formatMeasure, parsePointsAttribute } from './geometry';

test('parsePointsAttribute keeps numeric coordinate pairs in order', () => {
	expect(parsePointsAttribute('0,0 10,0 10,8')).toEqual([
		{ x: 0, y: 0 },
		{ x: 10, y: 0 },
		{ x: 10, y: 8 }
	]);
});

test('buildEdges closes polygons but not polylines', () => {
	const points = [
		{ x: 0, y: 0 },
		{ x: 10, y: 0 },
		{ x: 10, y: 10 }
	];

	expect(buildEdges(points, false)).toHaveLength(2);
	expect(buildEdges(points, true)).toHaveLength(3);
});

test('distanceBetween and formatMeasure stay deterministic for overlay labels', () => {
	expect(distanceBetween({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
	expect(formatMeasure(12)).toBe('12');
	expect(formatMeasure(12.345)).toBe('12.35');
});
