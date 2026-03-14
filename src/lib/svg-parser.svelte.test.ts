import { describe, it, expect } from 'vitest';
import { parseSvg } from './svg-parser.js';

const wrap = (inner: string, attrs = '') =>
	`<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${inner}</svg>`;

describe('parseSvg', () => {
	it('returns error for empty string', () => {
		const result = parseSvg('');
		expect(result.ok).toBe(false);
	});

	it('returns error for invalid XML', () => {
		const result = parseSvg('<svg><rect unclosed');
		expect(result.ok).toBe(false);
	});

	it('returns error when root is not svg', () => {
		const result = parseSvg('<div></div>');
		expect(result.ok).toBe(false);
	});

	it('parses an empty SVG', () => {
		const result = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.document.shapes).toHaveLength(0);
		}
	});

	it('extracts viewBox, width, height', () => {
		const result = parseSvg(
			'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 200" width="100" height="200"></svg>'
		);
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.document.viewBox).toEqual({ x: 0, y: 0, width: 100, height: 200 });
			expect(result.document.width).toBe('100');
			expect(result.document.height).toBe('200');
		}
	});

	it('parses a rect', () => {
		const result = parseSvg(wrap('<rect x="10" y="20" width="80" height="40"/>'));
		expect(result.ok).toBe(true);
		if (result.ok) {
			const shape = result.document.shapes[0];
			expect(shape.type).toBe('rect');
			expect(shape.geometry).toMatchObject({ type: 'rect', x: 10, y: 20, width: 80, height: 40 });
		}
	});

	it('parses a rect with rx/ry', () => {
		const result = parseSvg(wrap('<rect x="0" y="0" width="50" height="50" rx="5" ry="10"/>'));
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.document.shapes[0].geometry).toMatchObject({ rx: 5, ry: 10 });
		}
	});

	it('parses a circle', () => {
		const result = parseSvg(wrap('<circle cx="50" cy="60" r="30"/>'));
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.document.shapes[0].geometry).toEqual({ type: 'circle', cx: 50, cy: 60, r: 30 });
		}
	});

	it('parses an ellipse', () => {
		const result = parseSvg(wrap('<ellipse cx="100" cy="50" rx="80" ry="30"/>'));
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.document.shapes[0].geometry).toEqual({
				type: 'ellipse',
				cx: 100,
				cy: 50,
				rx: 80,
				ry: 30
			});
		}
	});

	it('parses a line', () => {
		const result = parseSvg(wrap('<line x1="0" y1="0" x2="100" y2="100"/>'));
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.document.shapes[0].geometry).toEqual({
				type: 'line',
				x1: 0,
				y1: 0,
				x2: 100,
				y2: 100
			});
		}
	});

	it('parses a polygon', () => {
		const result = parseSvg(wrap('<polygon points="0,0 100,0 50,100"/>'));
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.document.shapes[0].geometry).toEqual({
				type: 'polygon',
				points: [
					[0, 0],
					[100, 0],
					[50, 100]
				]
			});
		}
	});

	it('parses a polyline', () => {
		const result = parseSvg(wrap('<polyline points="10 20 30 40 50 60"/>'));
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.document.shapes[0].geometry).toEqual({
				type: 'polyline',
				points: [
					[10, 20],
					[30, 40],
					[50, 60]
				]
			});
		}
	});

	it('parses a path', () => {
		const result = parseSvg(wrap('<path d="M 10 20 L 30 40 Z"/>'));
		expect(result.ok).toBe(true);
		if (result.ok) {
			const geo = result.document.shapes[0].geometry;
			expect(geo.type).toBe('path');
			if (geo.type === 'path') {
				expect(geo.commands).toHaveLength(3);
				expect(geo.commands[0]).toEqual({ command: 'M', params: [10, 20] });
			}
		}
	});

	it('extracts all attributes on a shape', () => {
		const result = parseSvg(wrap('<rect x="5" y="5" width="10" height="10" fill="red"/>'));
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.document.shapes[0].attributes['fill']).toBe('red');
		}
	});

	it('extracts transform attribute', () => {
		const result = parseSvg(
			wrap('<rect x="0" y="0" width="10" height="10" transform="translate(5,5)"/>')
		);
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.document.shapes[0].transform).toBe('translate(5,5)');
		}
	});

	it('generates unique IDs for each shape', () => {
		const result = parseSvg(
			wrap('<rect x="0" y="0" width="10" height="10"/><circle cx="50" cy="50" r="10"/>')
		);
		expect(result.ok).toBe(true);
		if (result.ok) {
			const ids = result.document.shapes.map((s) => s.id);
			expect(new Set(ids).size).toBe(ids.length);
		}
	});

	it('walks nested groups to find shapes', () => {
		const result = parseSvg(wrap('<g><g><circle cx="10" cy="10" r="5"/></g></g>'));
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.document.shapes).toHaveLength(1);
			expect(result.document.shapes[0].type).toBe('circle');
		}
	});

	it('stores rawMarkup on the document', () => {
		const markup = wrap('<rect x="0" y="0" width="10" height="10"/>');
		const result = parseSvg(markup);
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.document.rawMarkup).toBe(markup);
		}
	});

	it('returns null viewBox when not present', () => {
		const result = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.document.viewBox).toBeNull();
		}
	});
});
