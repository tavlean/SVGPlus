import type { PathCommand } from './types.js';

/**
 * Format a number cleanly: remove unnecessary trailing zeros after the decimal point,
 * but preserve full precision (no rounding).
 */
function formatNumber(n: number): string {
	// Use toPrecision-style formatting via string conversion, then strip trailing zeros
	const s = n.toString();
	// Already clean from JS's default number-to-string (no trailing zeros)
	return s;
}

/**
 * Serialize a `PathCommand[]` back into a valid SVG `d` attribute string.
 * Round-trips with `parsePath`.
 */
export function printPath(commands: PathCommand[]): string {
	if (commands.length === 0) return '';

	return commands
		.map((cmd) => {
			if (cmd.params.length === 0) {
				// Z/z and any zero-param command
				return cmd.command;
			}
			return cmd.command + ' ' + cmd.params.map(formatNumber).join(' ');
		})
		.join(' ');
}
