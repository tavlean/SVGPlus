import type { TransformDraft } from './debugger-session.svelte';
import type { ImportMethod } from '$lib/svg/types';

export const SVGPLUS_SESSION_STORAGE_KEY = 'svgplus:session:v1';

export interface PersistedDebuggerSession {
	rawSource: string;
	workingMarkup: string;
	importedFileName: string | null;
	lastImportMethod: ImportMethod;
	selectedId: string | null;
	transformDraft: TransformDraft;
	cleanupMode: 'off' | 'normalize';
}

type SessionSnapshotSource = {
	rawSource: string;
	workingDocument: { annotatedSvgSource: string } | null;
	importedFileName: string | null;
	lastImportMethod: ImportMethod;
	selection: { id: string } | null;
	transformDraft: TransformDraft;
	cleanupMode: 'off' | 'normalize';
};

export function createPersistedSessionSnapshot(
	session: SessionSnapshotSource
): PersistedDebuggerSession | null {
	if (!session.rawSource && !session.workingDocument?.annotatedSvgSource) {
		return null;
	}

	return {
		rawSource: session.rawSource,
		workingMarkup: session.workingDocument?.annotatedSvgSource ?? '',
		importedFileName: session.importedFileName,
		lastImportMethod: session.lastImportMethod,
		selectedId: session.selection?.id ?? null,
		transformDraft: {
			...session.transformDraft
		},
		cleanupMode: session.cleanupMode
	};
}

export function parsePersistedSession(raw: string | null): PersistedDebuggerSession | null {
	if (!raw) {
		return null;
	}

	try {
		const parsed = JSON.parse(raw) as PersistedDebuggerSession;

		if (typeof parsed.rawSource !== 'string' || typeof parsed.workingMarkup !== 'string') {
			return null;
		}

		return parsed;
	} catch {
		return null;
	}
}
