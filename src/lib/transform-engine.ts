import type { Matrix2D } from './types.js';

export function identity(): Matrix2D {
	return [1, 0, 0, 1, 0, 0];
}

export function translate(tx: number, ty: number): Matrix2D {
	return [1, 0, 0, 1, tx, ty];
}

export function scale(sx: number, sy: number): Matrix2D {
	return [sx, 0, 0, sy, 0, 0];
}

export function rotate(degrees: number): Matrix2D {
	const rad = (degrees * Math.PI) / 180;
	const cos = Math.cos(rad);
	const sin = Math.sin(rad);
	return [cos, sin, -sin, cos, 0, 0];
}

// Standard 3x3 homogeneous matrix multiplication: result = a * b
// | a0 a2 a4 |   | b0 b2 b4 |
// | a1 a3 a5 | * | b1 b3 b5 |
// |  0  0  1 |   |  0  0  1 |
export function multiply(a: Matrix2D, b: Matrix2D): Matrix2D {
	const [a0, a1, a2, a3, a4, a5] = a;
	const [b0, b1, b2, b3, b4, b5] = b;
	return [
		a0 * b0 + a2 * b1,
		a1 * b0 + a3 * b1,
		a0 * b2 + a2 * b3,
		a1 * b2 + a3 * b3,
		a0 * b4 + a2 * b5 + a4,
		a1 * b4 + a3 * b5 + a5
	];
}

export function compose(transforms: Matrix2D[]): Matrix2D {
	if (transforms.length === 0) return identity();
	return transforms.reduce((acc, m) => multiply(acc, m));
}

export function applyToPoint(m: Matrix2D, point: [number, number]): [number, number] {
	const [a, b, c, d, e, f] = m;
	const [x, y] = point;
	return [a * x + c * y + e, b * x + d * y + f];
}
