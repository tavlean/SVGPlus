import { expect, test } from 'vitest';

import {
	createPersistedSessionSnapshot,
	parsePersistedSession,
	SVGPLUS_SESSION_STORAGE_KEY
} from './persistence';

test('createPersistedSessionSnapshot returns null for an empty session shell', () => {
	expect(
		createPersistedSessionSnapshot({
			rawSource: '',
			workingDocument: null,
			importedFileName: null,
			lastImportMethod: 'idle',
			selection: null,
			transformDraft: {
				mode: 'idle',
				translateX: 0,
				translateY: 0,
				rotate: 0,
				scaleX: 1,
				scaleY: 1
			},
			cleanupMode: 'off'
		})
	).toBeNull();
	expect(SVGPLUS_SESSION_STORAGE_KEY).toBe('svgplus:session:v1');
});

test('parsePersistedSession restores a saved working-session snapshot', () => {
	const snapshot = createPersistedSessionSnapshot({
		rawSource: '<svg />',
		workingDocument: { annotatedSvgSource: '<svg data-svgplus-node-id="rect-1" />' },
		importedFileName: 'demo.svg',
		lastImportMethod: 'file',
		selection: { id: 'rect-1' },
		transformDraft: {
			mode: 'translate',
			translateX: 12,
			translateY: -4,
			rotate: 0,
			scaleX: 1,
			scaleY: 1
		},
		cleanupMode: 'normalize'
	});

	expect(parsePersistedSession(JSON.stringify(snapshot))).toEqual(snapshot);
});
