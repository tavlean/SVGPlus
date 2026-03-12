import { JSDOM } from 'jsdom';
import { expect, test } from 'vitest';

import { sanitizeSvgSource } from './sanitize';

const domWindow = new JSDOM('').window as unknown as Window & typeof globalThis;

test('sanitizeSvgSource strips active content while preserving valid SVG structure', () => {
	const raw = [
		'<svg viewBox="0 0 40 40" onload="alert(1)">',
		'<script>alert(1)</script>',
		'<foreignObject><div>unsafe</div></foreignObject>',
		'<rect width="10" height="10" fill="red" />',
		'</svg>'
	].join('');

	const result = sanitizeSvgSource(raw, domWindow);

	expect(result.sanitizedSource).toContain('<svg');
	expect(result.sanitizedSource).toContain('<rect');
	expect(result.sanitizedSource).not.toContain('<script');
	expect(result.sanitizedSource).not.toContain('foreignObject');
	expect(result.sanitizedSource).not.toContain('onload=');
	expect(result.warnings.map((entry) => entry.code)).toEqual(
		expect.arrayContaining(['SANITIZE_ACTIVE_CONTENT', 'SANITIZE_EVENT_HANDLERS'])
	);
});

test('sanitizeSvgSource rejects non-svg content', () => {
	const result = sanitizeSvgSource('<div>not svg</div>', domWindow);

	expect(result.sanitizedSource).toBe('');
	expect(result.warnings).toEqual([
		{
			code: 'IMPORT_INVALID_SVG',
			level: 'error',
			message: 'Imported content must be valid SVG markup with a single <svg> root element.'
		}
	]);
});
