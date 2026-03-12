import { JSDOM } from 'jsdom';
import { expect, test } from 'vitest';

import { cleanupSvgMarkup } from './cleanup';

const domWindow = new JSDOM('').window as unknown as Window & typeof globalThis;

test('cleanupSvgMarkup removes empty groups and normalizes numeric precision', () => {
	const result = cleanupSvgMarkup(
		'<svg viewBox="0 0 100.000 50.500"><g></g><polygon fill="red" stroke-width="2.5000" points="0,0   10,0 10,10"/></svg>',
		domWindow
	);

	expect(result.markup).not.toContain('<g');
	expect(result.markup).toContain('viewBox="0 0 100 50.5"');
	expect(result.markup).toContain('points="0,0 10,0 10,10"');
	expect(result.markup).toContain('stroke-width="2.5"');
	expect(result.steps).toEqual([
		'Removed 1 empty group wrapper.',
		'Rounded numeric attributes to deterministic display precision.',
		'Normalized geometric data for points and path commands.',
		'Sorted attributes into a stable serialization order.'
	]);
});

test('cleanupSvgMarkup keeps malformed path data intact when path normalization fails', () => {
	const result = cleanupSvgMarkup(
		'<svg viewBox="0 0 10 10"><path stroke="black" d="M0 0 L?" /></svg>',
		domWindow
	);

	expect(result.markup).toContain('d="M0 0 L?"');
	expect(result.steps).not.toContain('Normalized geometric data for points and path commands.');
});
