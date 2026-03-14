import { describe, it, expect } from 'vitest';
import {
	identity,
	translate,
	scale,
	rotate,
	multiply,
	compose,
	applyToPoint
} from './transform-engine.js';
import type { Matrix2D } from './types.js';

// Helper: approximate equality for [number, number] tuples
function pointsClose(a: [number, number], b: [number, number], eps = 1e-9): boolean {
	return Math.abs(a[0] - b[0]) < eps && Math.abs(a[1] - b[1]) < eps;
}

// --- Unit tests ---

describe('identity', () => {
	it('returns the identity matrix', () => {
		expect(identity()).toEqual([1, 0, 0, 1, 0, 0]);
	});
});

describe('translate', () => {
	it('returns a translation matrix', () => {
		expect(translate(3, 7)).toEqual([1, 0, 0, 1, 3, 7]);
	});

	it('translates a point correctly', () => {
		const m = translate(10, -5);
		const result = applyToPoint(m, [2, 3]);
		expect(result[0]).toBeCloseTo(12);
		expect(result[1]).toBeCloseTo(-2);
	});
});

describe('scale', () => {
	it('returns a scale matrix', () => {
		expect(scale(2, 3)).toEqual([2, 0, 0, 3, 0, 0]);
	});

	it('scales a point correctly', () => {
		const m = scale(2, 3);
		const result = applyToPoint(m, [4, 5]);
		expect(result[0]).toBeCloseTo(8);
		expect(result[1]).toBeCloseTo(15);
	});
});

describe('rotate', () => {
	it('returns identity-like matrix for 0 degrees', () => {
		const m = rotate(0);
		expect(m[0]).toBeCloseTo(1);
		expect(m[1]).toBeCloseTo(0);
		expect(m[2]).toBeCloseTo(0);
		expect(m[3]).toBeCloseTo(1);
		expect(m[4]).toBeCloseTo(0);
		expect(m[5]).toBeCloseTo(0);
	});

	it('rotates 90 degrees correctly', () => {
		const m = rotate(90);
		const result = applyToPoint(m, [1, 0]);
		expect(result[0]).toBeCloseTo(0);
		expect(result[1]).toBeCloseTo(1);
	});

	it('rotates 180 degrees correctly', () => {
		const m = rotate(180);
		const result = applyToPoint(m, [1, 0]);
		expect(result[0]).toBeCloseTo(-1);
		expect(result[1]).toBeCloseTo(0);
	});

	it('rotates -90 degrees correctly', () => {
		const m = rotate(-90);
		const result = applyToPoint(m, [1, 0]);
		expect(result[0]).toBeCloseTo(0);
		expect(result[1]).toBeCloseTo(-1);
	});
});

describe('multiply', () => {
	it('multiplying by identity returns the same matrix', () => {
		const m = translate(5, 10);
		const result = multiply(m, identity());
		expect(result[0]).toBeCloseTo(m[0]);
		expect(result[1]).toBeCloseTo(m[1]);
		expect(result[2]).toBeCloseTo(m[2]);
		expect(result[3]).toBeCloseTo(m[3]);
		expect(result[4]).toBeCloseTo(m[4]);
		expect(result[5]).toBeCloseTo(m[5]);
	});

	it('composes translate then scale correctly', () => {
		// translate(2,3) * scale(2,2): first scale then translate
		const m = multiply(translate(2, 3), scale(2, 2));
		const result = applyToPoint(m, [1, 1]);
		// scale(2,2) maps (1,1) -> (2,2), then translate(2,3) -> (4,5)
		expect(result[0]).toBeCloseTo(4);
		expect(result[1]).toBeCloseTo(5);
	});
});

describe('compose', () => {
	it('returns identity for empty array', () => {
		expect(compose([])).toEqual([1, 0, 0, 1, 0, 0]);
	});

	it('returns the single matrix for a one-element array', () => {
		const m = translate(3, 4);
		const result = compose([m]);
		expect(result).toEqual(m);
	});

	it('composes multiple transforms left-to-right', () => {
		const t = translate(10, 0);
		const s = scale(2, 2);
		// compose([t, s]) = t * s: apply s first, then t
		const composed = compose([t, s]);
		const result = applyToPoint(composed, [1, 1]);
		// s maps (1,1) -> (2,2), t maps (2,2) -> (12,2)
		expect(result[0]).toBeCloseTo(12);
		expect(result[1]).toBeCloseTo(2);
	});
});

describe('applyToPoint', () => {
	it('applies identity to a point unchanged', () => {
		const result = applyToPoint(identity(), [42, -7]);
		expect(result[0]).toBeCloseTo(42);
		expect(result[1]).toBeCloseTo(-7);
	});

	it('applies translation to origin', () => {
		const result = applyToPoint(translate(5, 3), [0, 0]);
		expect(result[0]).toBeCloseTo(5);
		expect(result[1]).toBeCloseTo(3);
	});
});

// --- Property-based tests ---

/**
 * Property 2: Identity is neutral
 * applyToPoint(identity(), p) === p for all points
 * Validates: Requirements 7.2
 */
describe('Property 2: Identity is neutral', () => {
	// Test over a grid of x,y values from -1000 to 1000
	const coords = [-1000, -500, -100, -10, -1, -0.5, 0, 0.5, 1, 10, 100, 500, 1000];

	it('identity leaves every point unchanged across a wide grid', () => {
		const id = identity();
		for (const x of coords) {
			for (const y of coords) {
				const p: [number, number] = [x, y];
				const result = applyToPoint(id, p);
				expect(result[0]).toBeCloseTo(x, 9);
				expect(result[1]).toBeCloseTo(y, 9);
			}
		}
	});

	it('identity is neutral for fractional and negative values', () => {
		const id = identity();
		const points: [number, number][] = [
			[0.1, 0.2],
			[-999.9, 999.9],
			[1e-6, -1e-6],
			[1000, -1000]
		];
		for (const p of points) {
			const result = applyToPoint(id, p);
			expect(result[0]).toBeCloseTo(p[0], 9);
			expect(result[1]).toBeCloseTo(p[1], 9);
		}
	});
});

/**
 * Property 3: Compose consistency
 * applyToPoint(compose([A, B]), p) === applyToPoint(A, applyToPoint(B, p))
 * Validates: Requirements 7.4
 */
describe('Property 3: Compose consistency', () => {
	// Representative set of transforms to combine
	const transforms: Matrix2D[] = [
		translate(10, 20),
		translate(-5, 0),
		scale(2, 3),
		scale(0.5, 0.5),
		rotate(45),
		rotate(90),
		rotate(-30),
		identity()
	];

	const testPoints: [number, number][] = [
		[0, 0],
		[1, 0],
		[0, 1],
		[100, 200],
		[-50, 75],
		[1000, -1000],
		[0.5, -0.5]
	];

	it('compose([A, B]) equals applying B then A for all transform pairs and points', () => {
		for (const A of transforms) {
			for (const B of transforms) {
				const composed = compose([A, B]);
				for (const p of testPoints) {
					const viaCompose = applyToPoint(composed, p);
					const viaSequential = applyToPoint(A, applyToPoint(B, p));
					expect(viaCompose[0]).toBeCloseTo(viaSequential[0], 9);
					expect(viaCompose[1]).toBeCloseTo(viaSequential[1], 9);
				}
			}
		}
	});

	it('compose([A, B, C]) equals applying C then B then A', () => {
		const triples: [Matrix2D, Matrix2D, Matrix2D][] = [
			[translate(5, 0), scale(2, 2), rotate(45)],
			[rotate(90), translate(-10, 20), scale(3, 1)],
			[scale(0.5, 2), rotate(-45), translate(100, -50)]
		];

		for (const [A, B, C] of triples) {
			const composed = compose([A, B, C]);
			for (const p of testPoints) {
				const viaCompose = applyToPoint(composed, p);
				const viaSequential = applyToPoint(A, applyToPoint(B, applyToPoint(C, p)));
				expect(viaCompose[0]).toBeCloseTo(viaSequential[0], 9);
				expect(viaCompose[1]).toBeCloseTo(viaSequential[1], 9);
			}
		}
	});
});
