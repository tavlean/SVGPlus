import { describe, it, expect } from 'vitest';
import { printPath } from './path-printer.js';
import { parsePath } from './path-parser.js';
import type { PathCommand } from './types.js';

describe('printPath', () => {
	it('returns empty string for empty commands array', () => {
		expect(printPath([])).toBe('');
	});

	it('serializes a single M command', () => {
		const commands: PathCommand[] = [{ command: 'M', params: [10, 20] }];
		expect(printPath(commands)).toBe('M 10 20');
	});

	it('serializes M + L + Z', () => {
		const commands: PathCommand[] = [
			{ command: 'M', params: [10, 20] },
			{ command: 'L', params: [30, 40] },
			{ command: 'Z', params: [] }
		];
		expect(printPath(commands)).toBe('M 10 20 L 30 40 Z');
	});

	it('serializes Z with no params', () => {
		const commands: PathCommand[] = [
			{ command: 'M', params: [0, 0] },
			{ command: 'Z', params: [] }
		];
		expect(printPath(commands)).toBe('M 0 0 Z');
	});

	it('serializes lowercase z with no params', () => {
		const commands: PathCommand[] = [
			{ command: 'M', params: [0, 0] },
			{ command: 'z', params: [] }
		];
		expect(printPath(commands)).toBe('M 0 0 z');
	});

	it('serializes H and V commands', () => {
		const commands: PathCommand[] = [
			{ command: 'M', params: [0, 0] },
			{ command: 'H', params: [50] },
			{ command: 'V', params: [30] }
		];
		expect(printPath(commands)).toBe('M 0 0 H 50 V 30');
	});

	it('serializes C (cubic bezier) command', () => {
		const commands: PathCommand[] = [
			{ command: 'M', params: [0, 0] },
			{ command: 'C', params: [1, 2, 3, 4, 5, 6] }
		];
		expect(printPath(commands)).toBe('M 0 0 C 1 2 3 4 5 6');
	});

	it('serializes A (arc) command', () => {
		const commands: PathCommand[] = [
			{ command: 'M', params: [0, 0] },
			{ command: 'A', params: [25, 26, -30, 0, 1, 50, 100] }
		];
		expect(printPath(commands)).toBe('M 0 0 A 25 26 -30 0 1 50 100');
	});

	it('formats decimal numbers cleanly (no trailing zeros)', () => {
		const commands: PathCommand[] = [{ command: 'M', params: [1.5, 2.75] }];
		const result = printPath(commands);
		expect(result).toBe('M 1.5 2.75');
		expect(result).not.toContain('1.50');
	});

	it('formats negative numbers correctly', () => {
		const commands: PathCommand[] = [{ command: 'M', params: [-10, -20.5] }];
		expect(printPath(commands)).toBe('M -10 -20.5');
	});

	it('serializes all lowercase commands', () => {
		const commands: PathCommand[] = [
			{ command: 'm', params: [0, 0] },
			{ command: 'l', params: [10, 0] },
			{ command: 'h', params: [5] },
			{ command: 'v', params: [5] },
			{ command: 'z', params: [] }
		];
		expect(printPath(commands)).toBe('m 0 0 l 10 0 h 5 v 5 z');
	});

	it('serializes a complex path with multiple command types', () => {
		const commands: PathCommand[] = [
			{ command: 'M', params: [100, 200] },
			{ command: 'C', params: [100, 100, 250, 100, 250, 200] },
			{ command: 'S', params: [400, 300, 400, 200] },
			{ command: 'Z', params: [] }
		];
		expect(printPath(commands)).toBe('M 100 200 C 100 100 250 100 250 200 S 400 300 400 200 Z');
	});
});

/**
 * Round-trip property tests
 * **Validates: Requirements 6.4, 6.5**
 *
 * Property 1: Round-trip consistency — for any valid PathCommand[],
 * parsePath(printPath(commands)) produces an equivalent command array.
 */
describe('printPath round-trip property', () => {
	function roundTrip(commands: PathCommand[]): PathCommand[] | null {
		const printed = printPath(commands);
		const result = parsePath(printed);
		if (!result.ok) return null;
		return result.commands;
	}

	it('round-trips a single M command', () => {
		const commands: PathCommand[] = [{ command: 'M', params: [10, 20] }];
		expect(roundTrip(commands)).toEqual(commands);
	});

	it('round-trips M + L + Z', () => {
		const commands: PathCommand[] = [
			{ command: 'M', params: [10, 20] },
			{ command: 'L', params: [30, 40] },
			{ command: 'Z', params: [] }
		];
		expect(roundTrip(commands)).toEqual(commands);
	});

	it('round-trips all absolute command types', () => {
		const commands: PathCommand[] = [
			{ command: 'M', params: [0, 0] },
			{ command: 'L', params: [10, 0] },
			{ command: 'H', params: [20] },
			{ command: 'V', params: [10] },
			{ command: 'C', params: [1, 2, 3, 4, 5, 6] },
			{ command: 'S', params: [1, 2, 3, 4] },
			{ command: 'Q', params: [1, 2, 3, 4] },
			{ command: 'T', params: [5, 10] },
			{ command: 'A', params: [10, 10, 0, 0, 1, 20, 0] },
			{ command: 'Z', params: [] }
		];
		expect(roundTrip(commands)).toEqual(commands);
	});

	it('round-trips all relative command types', () => {
		const commands: PathCommand[] = [
			{ command: 'm', params: [0, 0] },
			{ command: 'l', params: [10, 0] },
			{ command: 'h', params: [5] },
			{ command: 'v', params: [5] },
			{ command: 'c', params: [1, 2, 3, 4, 5, 6] },
			{ command: 's', params: [1, 2, 3, 4] },
			{ command: 'q', params: [1, 2, 3, 4] },
			{ command: 't', params: [5, 10] },
			{ command: 'a', params: [10, 10, 0, 0, 1, 20, 0] },
			{ command: 'z', params: [] }
		];
		expect(roundTrip(commands)).toEqual(commands);
	});

	it('round-trips decimal coordinates', () => {
		const commands: PathCommand[] = [
			{ command: 'M', params: [1.5, 2.75] },
			{ command: 'L', params: [3.14159, 2.71828] }
		];
		expect(roundTrip(commands)).toEqual(commands);
	});

	it('round-trips negative coordinates', () => {
		const commands: PathCommand[] = [
			{ command: 'M', params: [-10, -20] },
			{ command: 'L', params: [-5.5, -0.25] }
		];
		expect(roundTrip(commands)).toEqual(commands);
	});

	it('round-trips zero values', () => {
		const commands: PathCommand[] = [
			{ command: 'M', params: [0, 0] },
			{ command: 'L', params: [0, 100] },
			{ command: 'Z', params: [] }
		];
		expect(roundTrip(commands)).toEqual(commands);
	});

	it('round-trips large coordinate values', () => {
		const commands: PathCommand[] = [
			{ command: 'M', params: [1000, 2000] },
			{ command: 'L', params: [9999.99, 8888.88] }
		];
		expect(roundTrip(commands)).toEqual(commands);
	});

	// Exhaustive property check over a range of numeric inputs
	it('round-trips for a wide range of coordinate values', () => {
		const values = [-1000, -100, -10, -1, -0.5, -0.1, 0, 0.1, 0.5, 1, 10, 100, 1000];
		for (const x of values) {
			for (const y of values) {
				const commands: PathCommand[] = [
					{ command: 'M', params: [x, y] },
					{ command: 'L', params: [y, x] }
				];
				const result = roundTrip(commands);
				expect(result).toEqual(commands);
			}
		}
	});

	it('round-trips a real-world complex path', () => {
		const d = 'M 100 200 C 100 100 250 100 250 200 S 400 300 400 200 Z';
		const parsed = parsePath(d);
		expect(parsed.ok).toBe(true);
		if (parsed.ok) {
			expect(roundTrip(parsed.commands)).toEqual(parsed.commands);
		}
	});
});
