import type { ImportMethod, SessionWarning } from '$lib/svg/types';

export interface WorkingDocumentSummary {
	nodeCount: number;
	shapeCount: number;
	supportedShapeCount: number;
}

export interface SelectionSummary {
	id: string;
	kind: string;
	label: string;
}

export interface TransformDraft {
	mode: 'idle' | 'translate' | 'rotate' | 'scale';
	translateX: number;
	translateY: number;
	rotate: number;
	scaleX: number;
	scaleY: number;
}

function createShellWarnings(): SessionWarning[] {
	return [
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
	];
}

export const session = $state({
	rawSource: '',
	sanitizedSource: '',
	workingDocument: null as WorkingDocumentSummary | null,
	generatedOutput: '',
	selection: null as SelectionSummary | null,
	lastImportMethod: 'idle' as ImportMethod,
	importedFileName: null as string | null,
	transformDraft: {
		mode: 'idle',
		translateX: 0,
		translateY: 0,
		rotate: 0,
		scaleX: 1,
		scaleY: 1
	} as TransformDraft,
	warnings: createShellWarnings()
});

export function resetSessionShell() {
	session.rawSource = '';
	session.sanitizedSource = '';
	session.workingDocument = null;
	session.generatedOutput = '';
	session.selection = null;
	session.lastImportMethod = 'idle';
	session.importedFileName = null;
	session.transformDraft.mode = 'idle';
	session.transformDraft.translateX = 0;
	session.transformDraft.translateY = 0;
	session.transformDraft.rotate = 0;
	session.transformDraft.scaleX = 1;
	session.transformDraft.scaleY = 1;
	session.warnings = createShellWarnings();
}

export function applyImportedSvg(payload: {
	method: ImportMethod;
	fileName?: string | null;
	rawSource: string;
	sanitizedSource: string;
	warnings: SessionWarning[];
}) {
	session.rawSource = payload.rawSource;
	session.sanitizedSource = payload.sanitizedSource;
	session.lastImportMethod = payload.method;
	session.importedFileName = payload.fileName ?? null;
	session.warnings = [...createShellWarnings(), ...payload.warnings];
}

export function appendWarning(entry: SessionWarning) {
	session.warnings = [...session.warnings, entry];
}
