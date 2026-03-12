import { beforeEach, expect, test } from 'vitest';

import { resetSessionShell, session } from './debugger-session.svelte';

beforeEach(() => {
	resetSessionShell();
});

test('resetSessionShell restores the milestone-one session baseline', () => {
	session.rawSource = '<svg><rect width="10" height="10" /></svg>';
	session.sanitizedSource = '<svg><rect width="10" height="10"></rect></svg>';
	session.generatedOutput = '<svg></svg>';
	session.lastImportMethod = 'file';
	session.importedFileName = 'shape.svg';
	session.workingDocument = {
		nodeCount: 1,
		shapeCount: 1,
		supportedShapeCount: 1,
		annotatedSvgSource: '<svg><rect data-svgplus-node-id="rect-1"></rect></svg>',
		nodes: [
			{
				id: 'rect-1',
				kind: 'rect',
				label: 'Rect 1',
				attributes: [{ name: 'width', value: '10' }],
				metrics: [{ label: 'width', value: '10' }]
			}
		]
	};
	session.selection = {
		id: 'shape-1',
		kind: 'rect',
		label: 'Rect 1',
		attributes: [{ name: 'width', value: '10' }],
		metrics: [{ label: 'width', value: '10' }]
	};
	session.transformDraft.mode = 'rotate';
	session.transformDraft.translateX = 12;
	session.transformDraft.translateY = -4;
	session.transformDraft.rotate = 22;
	session.transformDraft.scaleX = 2;
	session.transformDraft.scaleY = 3;
	session.warnings = [
		{
			code: 'CUSTOM_WARNING',
			level: 'warning',
			message: 'Custom warning'
		}
	];

	resetSessionShell();

	expect(session.rawSource).toBe('');
	expect(session.sanitizedSource).toBe('');
	expect(session.generatedOutput).toBe('');
	expect(session.workingDocument).toBeNull();
	expect(session.selection).toBeNull();
	expect(session.lastImportMethod).toBe('idle');
	expect(session.importedFileName).toBeNull();
	expect(session.transformDraft).toEqual({
		mode: 'idle',
		translateX: 0,
		translateY: 0,
		rotate: 0,
		scaleX: 1,
		scaleY: 1
	});
	expect(session.warnings).toEqual([
		{
			code: 'SANITIZE_ON_IMPORT',
			level: 'info',
			message: 'Imported SVG will be sanitized before preview, parsing, or transform work.'
		},
		{
			code: 'SOURCE_OUTPUT_SPLIT',
			level: 'info',
			message:
				'Source stays as imported text. Output is generated separately and only promoted explicitly.'
		}
	]);
});
