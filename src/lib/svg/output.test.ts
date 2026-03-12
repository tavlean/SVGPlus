import { JSDOM } from 'jsdom';
import { expect, test } from 'vitest';

import { materializeOutput } from './output';

const domWindow = new JSDOM('').window as unknown as Window & typeof globalThis;

test('materializeOutput bakes translate into output while preserving preview ids', () => {
	const result = materializeOutput({
		annotatedSource:
			'<svg viewBox="0 0 120 80"><rect x="10" y="12" width="20" height="10" data-svgplus-node-id="rect-1" /></svg>',
		selectedId: 'rect-1',
		draft: {
			mode: 'translate',
			translateX: 5,
			translateY: -2,
			rotate: 0,
			scaleX: 1,
			scaleY: 1
		},
		domWindow
	});

	expect(result.warnings).toEqual([]);
	expect(result.previewMarkup).toContain('data-svgplus-node-id="rect-1"');
	expect(result.outputMarkup).toContain('x="15"');
	expect(result.outputMarkup).toContain('y="10"');
	expect(result.outputMarkup).not.toContain('data-svgplus-node-id');
});

test('materializeOutput turns rotated rect output into polygon geometry', () => {
	const result = materializeOutput({
		annotatedSource:
			'<svg viewBox="0 0 120 80"><rect x="10" y="10" width="20" height="10" data-svgplus-node-id="rect-1" fill="none" /></svg>',
		selectedId: 'rect-1',
		draft: {
			mode: 'rotate',
			translateX: 0,
			translateY: 0,
			rotate: 90,
			scaleX: 1,
			scaleY: 1
		},
		domWindow
	});

	expect(result.outputMarkup).toContain('<polygon');
	expect(result.outputMarkup).toContain('points="25,5 25,25 15,25 15,5"');
});

test('materializeOutput blocks path baking with an explicit warning', () => {
	const result = materializeOutput({
		annotatedSource:
			'<svg viewBox="0 0 120 80"><path d="M0 0 L10 10 Z" data-svgplus-node-id="path-1" /></svg>',
		selectedId: 'path-1',
		draft: {
			mode: 'rotate',
			translateX: 0,
			translateY: 0,
			rotate: 15,
			scaleX: 1,
			scaleY: 1
		},
		domWindow
	});

	expect(result.canPromote).toBe(false);
	expect(result.warnings).toEqual([
		{
			code: 'OUTPUT_UNSUPPORTED_PATH',
			level: 'warning',
			message: 'Path nodes remain inspect-only in phase one, so transform baking is disabled.'
		}
	]);
});

test('materializeOutput blocks baking when a selected node already has transforms', () => {
	const result = materializeOutput({
		annotatedSource:
			'<svg viewBox="0 0 120 80"><rect x="10" y="12" width="20" height="10" transform="rotate(20)" data-svgplus-node-id="rect-1" /></svg>',
		selectedId: 'rect-1',
		draft: {
			mode: 'translate',
			translateX: 5,
			translateY: 0,
			rotate: 0,
			scaleX: 1,
			scaleY: 1
		},
		domWindow
	});

	expect(result.canPromote).toBe(false);
	expect(result.warnings).toEqual([
		{
			code: 'OUTPUT_UNSUPPORTED_EXISTING_TRANSFORM',
			level: 'warning',
			message:
				'Baking onto nodes that already carry a transform attribute is disabled in phase one.'
		}
	]);
});
