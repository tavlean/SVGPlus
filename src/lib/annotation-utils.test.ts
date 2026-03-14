import { describe, it, expect } from 'vitest';
import { computeShapeAnnotations } from './annotation-utils.js';
import type { SvgShape } from './types.js';

function makeShape(geometry: SvgShape['geometry']): SvgShape {
	return {
		id: 'test',
		type: geometry.type as SvgShape['type'],
		element: geometry.type,
		attributes: {},
		transform: null,
		geometry
	};
}

describe('computeShapeAnnotations', () => {
	describe('rect', () => {
		it('produces 4 corner vertices and 2 dimension labels', () => {
			const shape = makeShape({ type: 'rect', x: 10, y: 20, width: 100, height: 50 });
			const pts = computeShapeAnnotations(shape);
			expect(pts).toHaveLength(6);

			const vertices = pts.filter((p) => p.type === 'vertex');
			const dims = pts.filter((p) => p.type === 'dimension');
			expect(vertices).toHaveLength(4);
			expect(dims).toHaveLength(2);
		});

		it('corner vertices have correct coordinates', () => {
			const shape = makeShape({ type: 'rect', x: 10, y: 20, width: 100, height: 50 });
			const pts = computeShapeAnnotations(shape);
			const vertices = pts.filter((p) => p.type === 'vertex');

			expect(vertices).toContainEqual({ x: 10, y: 20, label: '(10, 20)', type: 'vertex' });
			expect(vertices).toContainEqual({ x: 110, y: 20, label: '(110, 20)', type: 'vertex' });
			expect(vertices).toContainEqual({ x: 110, y: 70, label: '(110, 70)', type: 'vertex' });
			expect(vertices).toContainEqual({ x: 10, y: 70, label: '(10, 70)', type: 'vertex' });
		});

		it('dimension labels show w= and h=', () => {
			const shape = makeShape({ type: 'rect', x: 0, y: 0, width: 80, height: 40 });
			const pts = computeShapeAnnotations(shape);
			const dims = pts.filter((p) => p.type === 'dimension');

			expect(dims.some((d) => d.label === 'w=80')).toBe(true);
			expect(dims.some((d) => d.label === 'h=40')).toBe(true);
		});

		it('w label is at center-top, h label is at center-right', () => {
			const shape = makeShape({ type: 'rect', x: 0, y: 0, width: 100, height: 60 });
			const pts = computeShapeAnnotations(shape);
			const wLabel = pts.find((p) => p.label === 'w=100');
			const hLabel = pts.find((p) => p.label === 'h=60');

			expect(wLabel).toMatchObject({ x: 50, y: 0 });
			expect(hLabel).toMatchObject({ x: 100, y: 30 });
		});

		it('formats numbers to at most 2 decimal places', () => {
			const shape = makeShape({ type: 'rect', x: 1.333, y: 2.666, width: 10, height: 10 });
			const pts = computeShapeAnnotations(shape);
			const tl = pts.find((p) => p.type === 'vertex' && p.x === 1.33);
			expect(tl).toBeDefined();
			expect(tl?.label).toBe('(1.33, 2.67)');
		});
	});

	describe('circle', () => {
		it('produces center and radius dimension', () => {
			const shape = makeShape({ type: 'circle', cx: 50, cy: 60, r: 30 });
			const pts = computeShapeAnnotations(shape);
			expect(pts).toHaveLength(2);
			expect(pts[0]).toEqual({ x: 50, y: 60, label: 'cx=50, cy=60', type: 'center' });
			expect(pts[1]).toEqual({ x: 80, y: 60, label: 'r=30', type: 'dimension' });
		});
	});

	describe('ellipse', () => {
		it('produces center, rx, and ry labels', () => {
			const shape = makeShape({ type: 'ellipse', cx: 100, cy: 80, rx: 40, ry: 20 });
			const pts = computeShapeAnnotations(shape);
			expect(pts).toHaveLength(3);
			expect(pts[0]).toEqual({ x: 100, y: 80, label: 'cx=100, cy=80', type: 'center' });
			expect(pts[1]).toEqual({ x: 140, y: 80, label: 'rx=40', type: 'dimension' });
			expect(pts[2]).toEqual({ x: 100, y: 100, label: 'ry=20', type: 'dimension' });
		});
	});

	describe('line', () => {
		it('produces start and end vertex labels', () => {
			const shape = makeShape({ type: 'line', x1: 10, y1: 20, x2: 90, y2: 80 });
			const pts = computeShapeAnnotations(shape);
			expect(pts).toHaveLength(2);
			expect(pts[0]).toEqual({ x: 10, y: 20, label: '(10, 20)', type: 'vertex' });
			expect(pts[1]).toEqual({ x: 90, y: 80, label: '(90, 80)', type: 'vertex' });
		});
	});

	describe('polygon', () => {
		it('produces a vertex for each point', () => {
			const shape = makeShape({
				type: 'polygon',
				points: [
					[0, 0],
					[100, 0],
					[50, 80]
				]
			});
			const pts = computeShapeAnnotations(shape);
			expect(pts).toHaveLength(3);
			expect(pts[0]).toEqual({ x: 0, y: 0, label: '(0, 0)', type: 'vertex' });
			expect(pts[1]).toEqual({ x: 100, y: 0, label: '(100, 0)', type: 'vertex' });
			expect(pts[2]).toEqual({ x: 50, y: 80, label: '(50, 80)', type: 'vertex' });
		});
	});

	describe('polyline', () => {
		it('produces a vertex for each point', () => {
			const shape = makeShape({
				type: 'polyline',
				points: [
					[5, 10],
					[15, 20]
				]
			});
			const pts = computeShapeAnnotations(shape);
			expect(pts).toHaveLength(2);
			expect(pts[0]).toEqual({ x: 5, y: 10, label: '(5, 10)', type: 'vertex' });
			expect(pts[1]).toEqual({ x: 15, y: 20, label: '(15, 20)', type: 'vertex' });
		});
	});

	describe('path', () => {
		it('M command produces a vertex', () => {
			const shape = makeShape({
				type: 'path',
				commands: [{ command: 'M', params: [10, 20] }]
			});
			const pts = computeShapeAnnotations(shape);
			expect(pts).toEqual([{ x: 10, y: 20, label: '(10, 20)', type: 'vertex' }]);
		});

		it('L command produces a vertex', () => {
			const shape = makeShape({
				type: 'path',
				commands: [{ command: 'L', params: [30, 40] }]
			});
			const pts = computeShapeAnnotations(shape);
			expect(pts).toEqual([{ x: 30, y: 40, label: '(30, 40)', type: 'vertex' }]);
		});

		it('H command preserves current Y from previous command', () => {
			const shape = makeShape({
				type: 'path',
				commands: [
					{ command: 'M', params: [10, 200] },
					{ command: 'H', params: [50] }
				]
			});
			const pts = computeShapeAnnotations(shape);
			expect(pts[1]).toEqual({ x: 50, y: 200, label: '(50, 200)', type: 'vertex' });
		});

		it('V command preserves current X from previous command', () => {
			const shape = makeShape({
				type: 'path',
				commands: [
					{ command: 'M', params: [100, 10] },
					{ command: 'V', params: [70] }
				]
			});
			const pts = computeShapeAnnotations(shape);
			expect(pts[1]).toEqual({ x: 100, y: 70, label: '(100, 70)', type: 'vertex' });
		});

		it('C command produces 2 control points and 1 vertex', () => {
			const shape = makeShape({
				type: 'path',
				commands: [{ command: 'C', params: [10, 20, 30, 40, 50, 60] }]
			});
			const pts = computeShapeAnnotations(shape);
			expect(pts).toHaveLength(3);
			expect(pts[0]).toEqual({ x: 10, y: 20, label: '(10, 20)', type: 'control' });
			expect(pts[1]).toEqual({ x: 30, y: 40, label: '(30, 40)', type: 'control' });
			expect(pts[2]).toEqual({ x: 50, y: 60, label: '(50, 60)', type: 'vertex' });
		});

		it('S command produces 1 control point and 1 vertex', () => {
			const shape = makeShape({
				type: 'path',
				commands: [{ command: 'S', params: [10, 20, 30, 40] }]
			});
			const pts = computeShapeAnnotations(shape);
			expect(pts).toHaveLength(2);
			expect(pts[0]).toEqual({ x: 10, y: 20, label: '(10, 20)', type: 'control' });
			expect(pts[1]).toEqual({ x: 30, y: 40, label: '(30, 40)', type: 'vertex' });
		});

		it('Q command produces 1 control point and 1 vertex', () => {
			const shape = makeShape({
				type: 'path',
				commands: [{ command: 'Q', params: [10, 20, 30, 40] }]
			});
			const pts = computeShapeAnnotations(shape);
			expect(pts).toHaveLength(2);
			expect(pts[0]).toEqual({ x: 10, y: 20, label: '(10, 20)', type: 'control' });
			expect(pts[1]).toEqual({ x: 30, y: 40, label: '(30, 40)', type: 'vertex' });
		});

		it('T command produces a vertex', () => {
			const shape = makeShape({
				type: 'path',
				commands: [{ command: 'T', params: [60, 70] }]
			});
			const pts = computeShapeAnnotations(shape);
			expect(pts).toEqual([{ x: 60, y: 70, label: '(60, 70)', type: 'vertex' }]);
		});

		it('A command produces endpoint vertex at params[5], params[6]', () => {
			const shape = makeShape({
				type: 'path',
				commands: [{ command: 'A', params: [25, 25, 0, 0, 1, 80, 90] }]
			});
			const pts = computeShapeAnnotations(shape);
			expect(pts).toEqual([{ x: 80, y: 90, label: '(80, 90)', type: 'vertex' }]);
		});

		it('Z command produces no points', () => {
			const shape = makeShape({
				type: 'path',
				commands: [{ command: 'Z', params: [] }]
			});
			const pts = computeShapeAnnotations(shape);
			expect(pts).toHaveLength(0);
		});

		it('lowercase (relative) commands offset from current position', () => {
			const shape = makeShape({
				type: 'path',
				commands: [
					{ command: 'M', params: [100, 200] },
					{ command: 'l', params: [5, 10] }
				]
			});
			const pts = computeShapeAnnotations(shape);
			expect(pts[1]).toEqual({ x: 105, y: 210, label: '(105, 210)', type: 'vertex' });
		});

		it('mixed commands produce correct annotation sequence', () => {
			const shape = makeShape({
				type: 'path',
				commands: [
					{ command: 'M', params: [0, 0] },
					{ command: 'C', params: [10, 5, 20, 5, 30, 0] },
					{ command: 'Z', params: [] }
				]
			});
			const pts = computeShapeAnnotations(shape);
			expect(pts).toHaveLength(4);
			expect(pts[0]).toMatchObject({ type: 'vertex', x: 0, y: 0 });
			expect(pts[1]).toMatchObject({ type: 'control', x: 10, y: 5 });
			expect(pts[2]).toMatchObject({ type: 'control', x: 20, y: 5 });
			expect(pts[3]).toMatchObject({ type: 'vertex', x: 30, y: 0 });
		});
	});
});
