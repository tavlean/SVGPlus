import { describe, it, expect } from 'vitest';
import { bakeTransform, parseTransformString } from './bake-transform.js';
import { applyToPoint } from './transform-engine.js';
import type { SvgShape } from './types.js';

// Helper: approximate equality
function close(a: number, b: number, eps = 1e-4): boolean {
	return Math.abs(a - b) < eps;
}

// Helper: build a minimal SvgShape
function makeShape(overrides: Partial<SvgShape> & Pick<SvgShape, 'type' | 'geometry'>): SvgShape {
	return {
		id: 'test-id',
		element: overrides.type,
		attributes: {},
		transform: null,
		...overrides
	};
}

// --- parseTransformString ---

describe('parseTransformString', () => {
	it('returns identity for empty string', () => {
		const m = parseTransformString('');
		expect(m).toEqual([1, 0, 0, 1, 0, 0]);
	});

	it('parses translate(tx, ty)', () => {
		const m = parseTransformString('translate(10, 20)');
		const [x, y] = applyToPoint(m, [0, 0]);
		expect(x).toBeCloseTo(10);
		expect(y).toBeCloseTo(20);
	});

	it('parses translate(tx) with ty defaulting to 0', () => {
		const m = parseTransformString('translate(5)');
		const [x, y] = applyToPoint(m, [0, 0]);
		expect(x).toBeCloseTo(5);
		expect(y).toBeCloseTo(0);
	});

	it('parses scale(s) as uniform scale', () => {
		const m = parseTransformString('scale(2)');
		const [x, y] = applyToPoint(m, [3, 4]);
		expect(x).toBeCloseTo(6);
		expect(y).toBeCloseTo(8);
	});

	it('parses scale(sx, sy)', () => {
		const m = parseTransformString('scale(2, 3)');
		const [x, y] = applyToPoint(m, [1, 1]);
		expect(x).toBeCloseTo(2);
		expect(y).toBeCloseTo(3);
	});

	it('parses rotate(angle)', () => {
		const m = parseTransformString('rotate(90)');
		const [x, y] = applyToPoint(m, [1, 0]);
		expect(x).toBeCloseTo(0);
		expect(y).toBeCloseTo(1);
	});

	it('parses rotate(angle, cx, cy)', () => {
		// rotate 90 degrees around (10, 10)
		const m = parseTransformString('rotate(90, 10, 10)');
		// (10, 0) rotated 90° around (10,10): translate to origin -> (0,-10), rotate -> (10,0), translate back -> (20,10)
		const [x, y] = applyToPoint(m, [10, 0]);
		expect(x).toBeCloseTo(20);
		expect(y).toBeCloseTo(10);
	});

	it('parses matrix(a,b,c,d,e,f)', () => {
		const m = parseTransformString('matrix(1,0,0,1,5,10)');
		const [x, y] = applyToPoint(m, [0, 0]);
		expect(x).toBeCloseTo(5);
		expect(y).toBeCloseTo(10);
	});

	it('parses chained transforms: translate then rotate', () => {
		const m = parseTransformString('translate(10, 0) rotate(90)');
		// rotate(90) applied first: (1,0) -> (0,1), then translate(10,0): (10,1)
		const [x, y] = applyToPoint(m, [1, 0]);
		expect(x).toBeCloseTo(10);
		expect(y).toBeCloseTo(1);
	});
});

// --- bakeTransform ---

describe('bakeTransform', () => {
	it('returns shape unchanged when no transform', () => {
		const shape = makeShape({
			type: 'rect',
			geometry: { type: 'rect', x: 10, y: 20, width: 100, height: 50 }
		});
		expect(bakeTransform(shape)).toBe(shape);
	});

	describe('rect', () => {
		it('bakes translate into rect x,y', () => {
			const shape = makeShape({
				type: 'rect',
				transform: 'translate(10, 20)',
				attributes: { x: '5', y: '5', width: '100', height: '50', transform: 'translate(10,20)' },
				geometry: { type: 'rect', x: 5, y: 5, width: 100, height: 50 }
			});
			const baked = bakeTransform(shape);
			expect(baked.transform).toBeNull();
			expect(baked.attributes['transform']).toBeUndefined();
			const g = baked.geometry as {
				type: 'rect';
				x: number;
				y: number;
				width: number;
				height: number;
			};
			expect(g.x).toBeCloseTo(15);
			expect(g.y).toBeCloseTo(25);
			expect(g.width).toBeCloseTo(100);
			expect(g.height).toBeCloseTo(50);
		});

		it('bakes scale into rect dimensions', () => {
			const shape = makeShape({
				type: 'rect',
				transform: 'scale(2, 3)',
				attributes: { transform: 'scale(2,3)' },
				geometry: { type: 'rect', x: 10, y: 10, width: 50, height: 20 }
			});
			const baked = bakeTransform(shape);
			const g = baked.geometry as {
				type: 'rect';
				x: number;
				y: number;
				width: number;
				height: number;
			};
			expect(g.x).toBeCloseTo(20);
			expect(g.y).toBeCloseTo(30);
			expect(g.width).toBeCloseTo(100);
			expect(g.height).toBeCloseTo(60);
		});

		it('bakes rotation into rect bounding box', () => {
			// A 10x10 rect at origin rotated 90° should still be a 10x10 rect at origin
			const shape = makeShape({
				type: 'rect',
				transform: 'rotate(90)',
				attributes: { transform: 'rotate(90)' },
				geometry: { type: 'rect', x: 0, y: 0, width: 10, height: 10 }
			});
			const baked = bakeTransform(shape);
			const g = baked.geometry as {
				type: 'rect';
				x: number;
				y: number;
				width: number;
				height: number;
			};
			// After 90° rotation: corners (0,0)->(0,0), (10,0)->(0,10), (0,10)->(-10,0), (10,10)->(-10,10)
			// bounding box: x=-10, y=0, w=10, h=10
			expect(g.width).toBeCloseTo(10, 3);
			expect(g.height).toBeCloseTo(10, 3);
		});

		it('updates attributes record for rect', () => {
			const shape = makeShape({
				type: 'rect',
				transform: 'translate(5, 5)',
				attributes: { x: '0', y: '0', width: '10', height: '10', transform: 'translate(5,5)' },
				geometry: { type: 'rect', x: 0, y: 0, width: 10, height: 10 }
			});
			const baked = bakeTransform(shape);
			expect(baked.attributes['x']).toBe('5');
			expect(baked.attributes['y']).toBe('5');
			expect(baked.attributes['transform']).toBeUndefined();
		});
	});

	describe('circle', () => {
		it('bakes translate into circle center', () => {
			const shape = makeShape({
				type: 'circle',
				transform: 'translate(10, 20)',
				attributes: { transform: 'translate(10,20)' },
				geometry: { type: 'circle', cx: 5, cy: 5, r: 10 }
			});
			const baked = bakeTransform(shape);
			const g = baked.geometry as { type: 'circle'; cx: number; cy: number; r: number };
			expect(g.cx).toBeCloseTo(15);
			expect(g.cy).toBeCloseTo(25);
			expect(g.r).toBeCloseTo(10);
		});

		it('bakes uniform scale into circle radius', () => {
			const shape = makeShape({
				type: 'circle',
				transform: 'scale(2)',
				attributes: { transform: 'scale(2)' },
				geometry: { type: 'circle', cx: 10, cy: 10, r: 5 }
			});
			const baked = bakeTransform(shape);
			const g = baked.geometry as { type: 'circle'; cx: number; cy: number; r: number };
			expect(g.cx).toBeCloseTo(20);
			expect(g.cy).toBeCloseTo(20);
			expect(g.r).toBeCloseTo(10);
		});
	});

	describe('ellipse', () => {
		it('bakes translate into ellipse center', () => {
			const shape = makeShape({
				type: 'ellipse',
				transform: 'translate(5, 10)',
				attributes: { transform: 'translate(5,10)' },
				geometry: { type: 'ellipse', cx: 0, cy: 0, rx: 20, ry: 10 }
			});
			const baked = bakeTransform(shape);
			const g = baked.geometry as {
				type: 'ellipse';
				cx: number;
				cy: number;
				rx: number;
				ry: number;
			};
			expect(g.cx).toBeCloseTo(5);
			expect(g.cy).toBeCloseTo(10);
			expect(g.rx).toBeCloseTo(20);
			expect(g.ry).toBeCloseTo(10);
		});

		it('bakes non-uniform scale into ellipse radii', () => {
			const shape = makeShape({
				type: 'ellipse',
				transform: 'scale(2, 3)',
				attributes: { transform: 'scale(2,3)' },
				geometry: { type: 'ellipse', cx: 10, cy: 10, rx: 5, ry: 4 }
			});
			const baked = bakeTransform(shape);
			const g = baked.geometry as {
				type: 'ellipse';
				cx: number;
				cy: number;
				rx: number;
				ry: number;
			};
			expect(g.cx).toBeCloseTo(20);
			expect(g.cy).toBeCloseTo(30);
			expect(g.rx).toBeCloseTo(10);
			expect(g.ry).toBeCloseTo(12);
		});
	});

	describe('line', () => {
		it('bakes translate into line endpoints', () => {
			const shape = makeShape({
				type: 'line',
				transform: 'translate(10, 5)',
				attributes: { transform: 'translate(10,5)' },
				geometry: { type: 'line', x1: 0, y1: 0, x2: 100, y2: 50 }
			});
			const baked = bakeTransform(shape);
			const g = baked.geometry as { type: 'line'; x1: number; y1: number; x2: number; y2: number };
			expect(g.x1).toBeCloseTo(10);
			expect(g.y1).toBeCloseTo(5);
			expect(g.x2).toBeCloseTo(110);
			expect(g.y2).toBeCloseTo(55);
		});
	});

	describe('polygon', () => {
		it('bakes translate into polygon points', () => {
			const shape = makeShape({
				type: 'polygon',
				transform: 'translate(10, 10)',
				attributes: { transform: 'translate(10,10)' },
				geometry: {
					type: 'polygon',
					points: [
						[0, 0],
						[10, 0],
						[5, 10]
					]
				}
			});
			const baked = bakeTransform(shape);
			const g = baked.geometry as { type: 'polygon'; points: [number, number][] };
			expect(g.points[0][0]).toBeCloseTo(10);
			expect(g.points[0][1]).toBeCloseTo(10);
			expect(g.points[1][0]).toBeCloseTo(20);
			expect(g.points[1][1]).toBeCloseTo(10);
			expect(g.points[2][0]).toBeCloseTo(15);
			expect(g.points[2][1]).toBeCloseTo(20);
		});
	});

	describe('polyline', () => {
		it('bakes scale into polyline points', () => {
			const shape = makeShape({
				type: 'polyline',
				transform: 'scale(2, 2)',
				attributes: { transform: 'scale(2,2)' },
				geometry: {
					type: 'polyline',
					points: [
						[1, 2],
						[3, 4]
					]
				}
			});
			const baked = bakeTransform(shape);
			const g = baked.geometry as { type: 'polyline'; points: [number, number][] };
			expect(g.points[0][0]).toBeCloseTo(2);
			expect(g.points[0][1]).toBeCloseTo(4);
			expect(g.points[1][0]).toBeCloseTo(6);
			expect(g.points[1][1]).toBeCloseTo(8);
		});
	});

	describe('path', () => {
		it('bakes translate into M and L commands', () => {
			const shape = makeShape({
				type: 'path',
				transform: 'translate(10, 20)',
				attributes: { d: 'M0 0 L100 50', transform: 'translate(10,20)' },
				geometry: {
					type: 'path',
					commands: [
						{ command: 'M', params: [0, 0] },
						{ command: 'L', params: [100, 50] }
					]
				}
			});
			const baked = bakeTransform(shape);
			const g = baked.geometry as {
				type: 'path';
				commands: { command: string; params: number[] }[];
			};
			expect(g.commands[0].params[0]).toBeCloseTo(10);
			expect(g.commands[0].params[1]).toBeCloseTo(20);
			expect(g.commands[1].params[0]).toBeCloseTo(110);
			expect(g.commands[1].params[1]).toBeCloseTo(70);
		});

		it('bakes translate into C (cubic bezier) command', () => {
			const shape = makeShape({
				type: 'path',
				transform: 'translate(5, 5)',
				attributes: { transform: 'translate(5,5)' },
				geometry: {
					type: 'path',
					commands: [{ command: 'C', params: [10, 20, 30, 40, 50, 60] }]
				}
			});
			const baked = bakeTransform(shape);
			const g = baked.geometry as {
				type: 'path';
				commands: { command: string; params: number[] }[];
			};
			const params = g.commands[0].params;
			expect(params[0]).toBeCloseTo(15);
			expect(params[1]).toBeCloseTo(25);
			expect(params[2]).toBeCloseTo(35);
			expect(params[3]).toBeCloseTo(45);
			expect(params[4]).toBeCloseTo(55);
			expect(params[5]).toBeCloseTo(65);
		});

		it('bakes Z command unchanged', () => {
			const shape = makeShape({
				type: 'path',
				transform: 'translate(1, 1)',
				attributes: { transform: 'translate(1,1)' },
				geometry: {
					type: 'path',
					commands: [
						{ command: 'M', params: [0, 0] },
						{ command: 'Z', params: [] }
					]
				}
			});
			const baked = bakeTransform(shape);
			const g = baked.geometry as {
				type: 'path';
				commands: { command: string; params: number[] }[];
			};
			expect(g.commands[1].command).toBe('Z');
			expect(g.commands[1].params).toEqual([]);
		});

		it('updates d attribute in attributes record', () => {
			const shape = makeShape({
				type: 'path',
				transform: 'translate(10, 0)',
				attributes: { d: 'M0 0', transform: 'translate(10,0)' },
				geometry: {
					type: 'path',
					commands: [{ command: 'M', params: [0, 0] }]
				}
			});
			const baked = bakeTransform(shape);
			expect(baked.attributes['d']).toContain('M');
			expect(baked.attributes['transform']).toBeUndefined();
		});
	});

	describe('general invariants', () => {
		it('always removes transform from result', () => {
			const shapes: SvgShape[] = [
				makeShape({
					type: 'circle',
					transform: 'translate(1,1)',
					attributes: { transform: 'translate(1,1)' },
					geometry: { type: 'circle', cx: 0, cy: 0, r: 5 }
				}),
				makeShape({
					type: 'line',
					transform: 'scale(2)',
					attributes: { transform: 'scale(2)' },
					geometry: { type: 'line', x1: 0, y1: 0, x2: 10, y2: 10 }
				})
			];
			for (const shape of shapes) {
				const baked = bakeTransform(shape);
				expect(baked.transform).toBeNull();
				expect(baked.attributes['transform']).toBeUndefined();
			}
		});

		it('does not mutate the original shape', () => {
			const shape = makeShape({
				type: 'circle',
				transform: 'translate(5, 5)',
				attributes: { transform: 'translate(5,5)' },
				geometry: { type: 'circle', cx: 0, cy: 0, r: 10 }
			});
			const originalTransform = shape.transform;
			bakeTransform(shape);
			expect(shape.transform).toBe(originalTransform);
		});
	});
});
