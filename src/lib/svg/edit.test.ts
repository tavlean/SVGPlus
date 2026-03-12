import { JSDOM } from 'jsdom';
import { expect, test } from 'vitest';

import { translateSelectedNodeMarkup } from './edit';

const domWindow = new JSDOM('').window as unknown as Window & typeof globalThis;

test('translateSelectedNodeMarkup moves rect coordinates in svg space', () => {
	const markup = translateSelectedNodeMarkup({
		annotatedSource:
			'<svg viewBox="0 0 120 80"><rect x="10" y="12" width="20" height="10" data-svgplus-node-id="rect-1" /></svg>',
		selectedId: 'rect-1',
		deltaX: 8,
		deltaY: -4,
		domWindow
	});

	expect(markup).toContain('x="18"');
	expect(markup).toContain('y="8"');
});

test('translateSelectedNodeMarkup moves polygon points in svg space', () => {
	const markup = translateSelectedNodeMarkup({
		annotatedSource:
			'<svg viewBox="0 0 120 80"><polygon points="0,0 10,0 10,10" data-svgplus-node-id="polygon-1" /></svg>',
		selectedId: 'polygon-1',
		deltaX: 5,
		deltaY: 3,
		domWindow
	});

	expect(markup).toContain('points="5,3 15,3 15,13"');
});

test('translateSelectedNodeMarkup returns null for unsupported path editing', () => {
	const markup = translateSelectedNodeMarkup({
		annotatedSource:
			'<svg viewBox="0 0 120 80"><path d="M0 0 L10 10 Z" data-svgplus-node-id="path-1" /></svg>',
		selectedId: 'path-1',
		deltaX: 5,
		deltaY: 3,
		domWindow
	});

	expect(markup).toBeNull();
});
