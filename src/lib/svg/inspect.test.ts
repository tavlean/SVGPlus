import { JSDOM } from 'jsdom';
import { expect, test } from 'vitest';

import { inspectSvgDocument } from './inspect';

const domWindow = new JSDOM('').window as unknown as Window & typeof globalThis;

test('inspectSvgDocument annotates supported shapes and returns metadata', () => {
	const document = inspectSvgDocument(
		'<svg viewBox="0 0 120 80"><rect x="4" y="8" width="20" height="10" /><path d="M0 0 L10 10 Z" /></svg>',
		domWindow
	);

	expect(document).not.toBeNull();
	expect(document?.shapeCount).toBe(2);
	expect(document?.supportedShapeCount).toBe(2);
	expect(document?.annotatedSvgSource).toContain('data-svgplus-node-id="rect-1"');
	expect(document?.annotatedSvgSource).toContain('data-svgplus-node-id="path-2"');
	expect(document?.nodes[0]).toMatchObject({
		id: 'rect-1',
		kind: 'rect',
		label: 'Rect 1'
	});
	expect(document?.nodes[1].metrics).toEqual([
		{ label: 'commands', value: '3' },
		{ label: 'd length', value: '13' },
		{ label: 'overlay', value: 'inspect-only' }
	]);
});

test('inspectSvgDocument computes polygon segment summaries', () => {
	const document = inspectSvgDocument(
		'<svg viewBox="0 0 120 80"><polygon points="0,0 10,0 10,10" /></svg>',
		domWindow
	);

	expect(document?.nodes[0].metrics).toEqual([
		{ label: 'points', value: '3' },
		{ label: 'segments', value: '3' },
		{ label: 'total length', value: '34.14' }
	]);
});
