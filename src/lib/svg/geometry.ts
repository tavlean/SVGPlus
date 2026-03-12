export interface SvgPoint {
	x: number;
	y: number;
}

export interface SvgEdge {
	start: SvgPoint;
	end: SvgPoint;
	length: number;
}

export function parseNumber(value: string | null | undefined, fallback = 0): number {
	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : fallback;
}

export function parsePointsAttribute(value: string): SvgPoint[] {
	const tokens = value
		.trim()
		.split(/[\s,]+/)
		.filter(Boolean)
		.map((token) => Number(token));
	const points: SvgPoint[] = [];

	for (let index = 0; index < tokens.length - 1; index += 2) {
		const x = tokens[index];
		const y = tokens[index + 1];

		if (!Number.isFinite(x) || !Number.isFinite(y)) {
			continue;
		}

		points.push({ x, y });
	}

	return points;
}

export function distanceBetween(start: SvgPoint, end: SvgPoint): number {
	return Math.hypot(end.x - start.x, end.y - start.y);
}

export function midpoint(start: SvgPoint, end: SvgPoint): SvgPoint {
	return {
		x: (start.x + end.x) / 2,
		y: (start.y + end.y) / 2
	};
}

export function buildEdges(points: SvgPoint[], closed: boolean): SvgEdge[] {
	if (points.length < 2) {
		return [];
	}

	const edges: SvgEdge[] = [];

	for (let index = 0; index < points.length - 1; index += 1) {
		const start = points[index];
		const end = points[index + 1];
		edges.push({
			start,
			end,
			length: distanceBetween(start, end)
		});
	}

	if (closed && points.length > 2) {
		const start = points.at(-1) as SvgPoint;
		const end = points[0];
		edges.push({
			start,
			end,
			length: distanceBetween(start, end)
		});
	}

	return edges;
}

export function formatMeasure(value: number): string {
	const rounded = Math.round(value * 100) / 100;
	return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, '');
}
