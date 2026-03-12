export type WarningLevel = 'info' | 'warning' | 'error';

export interface SessionWarning {
	code: string;
	level: WarningLevel;
	message: string;
}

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

export const session = $state({
	rawSource: '',
	sanitizedSource: '',
	workingDocument: null as WorkingDocumentSummary | null,
	generatedOutput: '',
	selection: null as SelectionSummary | null,
	transformDraft: {
		mode: 'idle',
		translateX: 0,
		translateY: 0,
		rotate: 0,
		scaleX: 1,
		scaleY: 1
	} as TransformDraft,
	warnings: [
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
	] as SessionWarning[]
});

export function resetSessionShell() {
	session.rawSource = '';
	session.sanitizedSource = '';
	session.workingDocument = null;
	session.generatedOutput = '';
	session.selection = null;
	session.transformDraft.mode = 'idle';
	session.transformDraft.translateX = 0;
	session.transformDraft.translateY = 0;
	session.transformDraft.rotate = 0;
	session.transformDraft.scaleX = 1;
	session.transformDraft.scaleY = 1;
	session.warnings = [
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
