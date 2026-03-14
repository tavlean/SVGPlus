import type { PathCommand, PathParseResult } from './types.js';

// Number of parameters expected per command
const PARAM_COUNTS: Record<string, number> = {
	M: 2,
	m: 2,
	L: 2,
	l: 2,
	H: 1,
	h: 1,
	V: 1,
	v: 1,
	C: 6,
	c: 6,
	S: 4,
	s: 4,
	Q: 4,
	q: 4,
	T: 2,
	t: 2,
	A: 7,
	a: 7,
	Z: 0,
	z: 0
};

// After M/m, repeated params become L/l
const IMPLICIT_REPEAT: Record<string, string> = {
	M: 'L',
	m: 'l'
};

/**
 * Tokenize a path `d` string into an array of tokens.
 * Each token is either a command letter or a numeric string (including sign).
 * Returns tokens with their positions in the original string.
 */
function tokenize(d: string): Array<{ value: string; pos: number }> {
	const tokens: Array<{ value: string; pos: number }> = [];
	let i = 0;

	while (i < d.length) {
		const ch = d[i];

		// Skip whitespace and commas
		if (/[\s,]/.test(ch)) {
			i++;
			continue;
		}

		// Command letter
		if (/[MmLlHhVvCcSsQqTtAaZz]/.test(ch)) {
			tokens.push({ value: ch, pos: i });
			i++;
			continue;
		}

		// Number: optional sign, digits, optional decimal, optional exponent
		if (/[0-9.+-]/.test(ch)) {
			const start = i;
			let num = '';

			// Leading sign
			if (ch === '-' || ch === '+') {
				num += ch;
				i++;
			}

			// Integer part
			while (i < d.length && /[0-9]/.test(d[i])) {
				num += d[i++];
			}

			// Decimal part
			if (i < d.length && d[i] === '.') {
				num += d[i++];
				while (i < d.length && /[0-9]/.test(d[i])) {
					num += d[i++];
				}
			}

			// Exponent part
			if (i < d.length && /[eE]/.test(d[i])) {
				num += d[i++];
				if (i < d.length && /[+-]/.test(d[i])) {
					num += d[i++];
				}
				while (i < d.length && /[0-9]/.test(d[i])) {
					num += d[i++];
				}
			}

			if (num === '' || num === '-' || num === '+') {
				return [{ value: `\x00INVALID:${ch}`, pos: start }];
			}

			tokens.push({ value: num, pos: start });
			continue;
		}

		// Unknown character
		return [{ value: `\x00INVALID:${ch}`, pos: i }];
	}

	return tokens;
}

export function parsePath(d: string): PathParseResult {
	if (typeof d !== 'string') {
		return { ok: false, error: 'Path d attribute must be a string', position: 0 };
	}

	const trimmed = d.trim();
	if (trimmed === '') {
		return { ok: true, commands: [] };
	}

	const tokens = tokenize(trimmed);

	// Check for invalid tokens
	for (const tok of tokens) {
		if (tok.value.startsWith('\x00INVALID:')) {
			const ch = tok.value.slice('\x00INVALID:'.length);
			return {
				ok: false,
				error: `Unexpected character '${ch}' at position ${tok.pos}`,
				position: tok.pos
			};
		}
	}

	const commands: PathCommand[] = [];
	let i = 0;

	// First token must be a command letter (M or m to start is conventional but we accept any)
	if (tokens.length > 0 && !/[MmLlHhVvCcSsQqTtAaZz]/.test(tokens[0].value)) {
		return {
			ok: false,
			error: `Expected a command letter at position ${tokens[0].pos}, got '${tokens[0].value}'`,
			position: tokens[0].pos
		};
	}

	while (i < tokens.length) {
		const tok = tokens[i];

		// Must be a command letter
		if (!/[MmLlHhVvCcSsQqTtAaZz]/.test(tok.value)) {
			return {
				ok: false,
				error: `Expected a command letter at position ${tok.pos}, got '${tok.value}'`,
				position: tok.pos
			};
		}

		const cmd = tok.value;
		const paramCount = PARAM_COUNTS[cmd];
		i++;

		if (paramCount === 0) {
			// Z/z — no params
			commands.push({ command: cmd, params: [] });
			continue;
		}

		// Collect first set of params
		const firstParams = collectParams(tokens, i, paramCount);
		if (firstParams === null) {
			const pos = i < tokens.length ? tokens[i].pos : (tokens[i - 1]?.pos ?? 0);
			return {
				ok: false,
				error: `Command '${cmd}' at position ${tok.pos} requires ${paramCount} parameter(s), but not enough numeric values follow`,
				position: pos
			};
		}

		// Validate params are actual numbers
		const parsedFirst = parseNumbers(firstParams);
		if (parsedFirst === null) {
			const pos = i < tokens.length ? tokens[i].pos : tok.pos;
			return {
				ok: false,
				error: `Invalid numeric parameter for command '${cmd}' near position ${pos}`,
				position: pos
			};
		}

		commands.push({ command: cmd, params: parsedFirst });
		i += paramCount;

		// Handle implicit repetition: if more numeric tokens follow, repeat the command
		// (M/m repeats as L/l)
		const repeatCmd = IMPLICIT_REPEAT[cmd] ?? cmd;

		while (i < tokens.length && !/[MmLlHhVvCcSsQqTtAaZz]/.test(tokens[i].value)) {
			const repeatParams = collectParams(tokens, i, paramCount);
			if (repeatParams === null) {
				const pos = tokens[i].pos;
				return {
					ok: false,
					error: `Unexpected token '${tokens[i].value}' at position ${pos} while reading parameters for implicit '${repeatCmd}'`,
					position: pos
				};
			}

			const parsedRepeat = parseNumbers(repeatParams);
			if (parsedRepeat === null) {
				const pos = tokens[i].pos;
				return {
					ok: false,
					error: `Invalid numeric parameter for implicit command '${repeatCmd}' near position ${pos}`,
					position: pos
				};
			}

			commands.push({ command: repeatCmd, params: parsedRepeat });
			i += paramCount;
		}
	}

	return { ok: true, commands };
}

/** Collect `count` tokens starting at index `start`, returning null if not enough numeric tokens. */
function collectParams(
	tokens: Array<{ value: string; pos: number }>,
	start: number,
	count: number
): Array<{ value: string; pos: number }> | null {
	if (start + count > tokens.length) return null;

	const slice = tokens.slice(start, start + count);
	// All must be numeric (not command letters)
	for (const t of slice) {
		if (/[MmLlHhVvCcSsQqTtAaZz]/.test(t.value)) return null;
	}
	return slice;
}

/** Parse an array of token objects into numbers, returning null if any is NaN. */
function parseNumbers(tokens: Array<{ value: string; pos: number }>): number[] | null {
	const result: number[] = [];
	for (const t of tokens) {
		const n = Number(t.value);
		if (isNaN(n)) return null;
		result.push(n);
	}
	return result;
}
