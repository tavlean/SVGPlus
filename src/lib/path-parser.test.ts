import { describe, it, expect } from 'vitest';
import { parsePath } from './path-parser.js';

describe('parsePath', () => {
	it('returns empty commands for empty string', () => {
		const result = parsePath('');
		expect(result).toEqual({ ok: true, commands: [] });
	});

	it('returns empty commands for whitespace-only string', () => {
		const result = parsePath('   ');
		expect(result).toEqual({ ok: true, commands: [] });
	});

	// --- Basic commands ---

	it('parses absolute M command', () => {
		const result = parsePath('M 10 20');
		expect(result).toEqual({ ok: true, commands: [{ command: 'M', params: [10, 20] }] });
	});

	it('parses relative m command', () => {
		const result = parsePath('m 5 10');
		expect(result).toEqual({ ok: true, commands: [{ command: 'm', params: [5, 10] }] });
	});

	it('parses L command', () => {
		const result = parsePath('M 0 0 L 10 20');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [0, 0] },
				{ command: 'L', params: [10, 20] }
			]
		});
	});

	it('parses H command', () => {
		const result = parsePath('M 0 0 H 50');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [0, 0] },
				{ command: 'H', params: [50] }
			]
		});
	});

	it('parses V command', () => {
		const result = parsePath('M 0 0 V 30');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [0, 0] },
				{ command: 'V', params: [30] }
			]
		});
	});

	it('parses Z command', () => {
		const result = parsePath('M 0 0 L 10 10 Z');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [0, 0] },
				{ command: 'L', params: [10, 10] },
				{ command: 'Z', params: [] }
			]
		});
	});

	it('parses z (lowercase) command', () => {
		const result = parsePath('M 0 0 z');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [0, 0] },
				{ command: 'z', params: [] }
			]
		});
	});

	it('parses C (cubic bezier) command', () => {
		const result = parsePath('M 0 0 C 1 2 3 4 5 6');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [0, 0] },
				{ command: 'C', params: [1, 2, 3, 4, 5, 6] }
			]
		});
	});

	it('parses S (smooth cubic) command', () => {
		const result = parsePath('M 0 0 S 1 2 3 4');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [0, 0] },
				{ command: 'S', params: [1, 2, 3, 4] }
			]
		});
	});

	it('parses Q (quadratic bezier) command', () => {
		const result = parsePath('M 0 0 Q 1 2 3 4');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [0, 0] },
				{ command: 'Q', params: [1, 2, 3, 4] }
			]
		});
	});

	it('parses T (smooth quadratic) command', () => {
		const result = parsePath('M 0 0 T 5 10');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [0, 0] },
				{ command: 'T', params: [5, 10] }
			]
		});
	});

	it('parses A (arc) command', () => {
		const result = parsePath('M 0 0 A 25 26 -30 0 1 50 100');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [0, 0] },
				{ command: 'A', params: [25, 26, -30, 0, 1, 50, 100] }
			]
		});
	});

	// --- Implicit repetition ---

	it('handles implicit L after M (repeated M params become L)', () => {
		const result = parsePath('M 0 0 10 20 30 40');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [0, 0] },
				{ command: 'L', params: [10, 20] },
				{ command: 'L', params: [30, 40] }
			]
		});
	});

	it('handles implicit l after m (relative)', () => {
		const result = parsePath('m 0 0 10 20');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'm', params: [0, 0] },
				{ command: 'l', params: [10, 20] }
			]
		});
	});

	it('handles implicit repetition of L command', () => {
		const result = parsePath('M 0 0 L 10 20 30 40');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [0, 0] },
				{ command: 'L', params: [10, 20] },
				{ command: 'L', params: [30, 40] }
			]
		});
	});

	it('handles implicit repetition of C command', () => {
		const result = parsePath('M 0 0 C 1 2 3 4 5 6 7 8 9 10 11 12');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [0, 0] },
				{ command: 'C', params: [1, 2, 3, 4, 5, 6] },
				{ command: 'C', params: [7, 8, 9, 10, 11, 12] }
			]
		});
	});

	// --- Negative numbers and decimals ---

	it('parses negative coordinates', () => {
		const result = parsePath('M -10 -20');
		expect(result).toEqual({ ok: true, commands: [{ command: 'M', params: [-10, -20] }] });
	});

	it('parses decimal coordinates', () => {
		const result = parsePath('M 1.5 2.75');
		expect(result).toEqual({ ok: true, commands: [{ command: 'M', params: [1.5, 2.75] }] });
	});

	it('parses scientific notation', () => {
		const result = parsePath('M 1e2 2.5e-1');
		expect(result).toEqual({ ok: true, commands: [{ command: 'M', params: [100, 0.25] }] });
	});

	// --- Comma and whitespace separators ---

	it('handles comma-separated params', () => {
		const result = parsePath('M10,20 L30,40');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [10, 20] },
				{ command: 'L', params: [30, 40] }
			]
		});
	});

	it('handles mixed comma and space separators', () => {
		const result = parsePath('M 10, 20 L 30 ,40');
		expect(result).toEqual({
			ok: true,
			commands: [
				{ command: 'M', params: [10, 20] },
				{ command: 'L', params: [30, 40] }
			]
		});
	});

	// --- Error cases ---

	it('returns error for unexpected character', () => {
		const result = parsePath('M 10 20 X 5');
		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.error).toMatch(/unexpected character/i);
			expect(typeof result.position).toBe('number');
		}
	});

	it('returns error when command has too few params', () => {
		const result = parsePath('M 10');
		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.error).toContain('M');
			expect(typeof result.position).toBe('number');
		}
	});

	it('returns error when first token is not a command letter', () => {
		const result = parsePath('10 20');
		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(typeof result.position).toBe('number');
		}
	});

	it('returns error with position info for malformed input', () => {
		const result = parsePath('M 10 20 @ 5 5');
		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.position).toBeGreaterThanOrEqual(0);
		}
	});

	// --- Complex real-world path ---

	it('parses a complex real-world path', () => {
		const d = 'M 100 200 C 100 100 250 100 250 200 S 400 300 400 200 Z';
		const result = parsePath(d);
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.commands).toHaveLength(4);
			expect(result.commands[0]).toEqual({ command: 'M', params: [100, 200] });
			expect(result.commands[1]).toEqual({ command: 'C', params: [100, 100, 250, 100, 250, 200] });
			expect(result.commands[2]).toEqual({ command: 'S', params: [400, 300, 400, 200] });
			expect(result.commands[3]).toEqual({ command: 'Z', params: [] });
		}
	});

	it('parses all lowercase commands', () => {
		const d = 'm 0 0 l 10 0 h 5 v 5 c 1 2 3 4 5 6 s 1 2 3 4 q 1 2 3 4 t 5 6 a 10 10 0 0 1 20 0 z';
		const result = parsePath(d);
		expect(result.ok).toBe(true);
		if (result.ok) {
			const cmds = result.commands.map((c) => c.command);
			expect(cmds).toEqual(['m', 'l', 'h', 'v', 'c', 's', 'q', 't', 'a', 'z']);
		}
	});
});
