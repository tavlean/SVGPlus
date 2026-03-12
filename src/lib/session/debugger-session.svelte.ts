import type {
	ImportMethod,
	InspectableNode,
	SessionWarning,
	WorkingDocument
} from '$lib/svg/types';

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

function refreshWarnings() {
	session.warnings = [
		...createShellWarnings(),
		...session.importWarnings,
		...session.outputWarnings,
		...session.transientWarnings
	];
}

export const session = $state({
	rawSource: '',
	sanitizedSource: '',
	workingDocument: null as WorkingDocument | null,
	generatedOutput: '',
	cleanupMode: 'off' as 'off' | 'normalize',
	cleanupReport: [] as string[],
	selection: null as InspectableNode | null,
	lastImportMethod: 'idle' as ImportMethod,
	importedFileName: null as string | null,
	importWarnings: [] as SessionWarning[],
	outputWarnings: [] as SessionWarning[],
	transientWarnings: [] as SessionWarning[],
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
	session.cleanupMode = 'off';
	session.cleanupReport = [];
	session.selection = null;
	session.lastImportMethod = 'idle';
	session.importedFileName = null;
	session.importWarnings = [];
	session.outputWarnings = [];
	session.transientWarnings = [];
	session.transformDraft.mode = 'idle';
	session.transformDraft.translateX = 0;
	session.transformDraft.translateY = 0;
	session.transformDraft.rotate = 0;
	session.transformDraft.scaleX = 1;
	session.transformDraft.scaleY = 1;
	refreshWarnings();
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
	session.workingDocument = null;
	session.generatedOutput = '';
	session.cleanupReport = [];
	session.selection = null;
	session.importWarnings = payload.warnings;
	session.outputWarnings = [];
	session.transientWarnings = [];
	refreshWarnings();
}

export function appendWarning(entry: SessionWarning) {
	session.transientWarnings = [...session.transientWarnings, entry];
	refreshWarnings();
}

export function applyWorkingDocument(document: WorkingDocument | null) {
	session.workingDocument = document;
	session.selection = null;
}

export function setGeneratedOutput(output: string) {
	session.generatedOutput = output;
}

export function setCleanupMode(mode: 'off' | 'normalize') {
	session.cleanupMode = mode;
}

export function setCleanupReport(entries: string[]) {
	session.cleanupReport = entries;
}

export function replaceTransformDraft(draft: TransformDraft) {
	session.transformDraft.mode = draft.mode;
	session.transformDraft.translateX = draft.translateX;
	session.transformDraft.translateY = draft.translateY;
	session.transformDraft.rotate = draft.rotate;
	session.transformDraft.scaleX = draft.scaleX;
	session.transformDraft.scaleY = draft.scaleY;
}

export function setOutputWarnings(entries: SessionWarning[]) {
	session.outputWarnings = entries;
	refreshWarnings();
}

export function setTransformMode(mode: TransformDraft['mode']) {
	session.transformDraft.mode = mode;
}

export function updateTransformDraft(
	key: Exclude<keyof TransformDraft, 'mode'>,
	value: number,
	mode?: TransformDraft['mode']
) {
	session.transformDraft[key] = value;
	if (mode) {
		session.transformDraft.mode = mode;
	}
}

export function resetTransformDraft() {
	session.transformDraft.mode = 'idle';
	session.transformDraft.translateX = 0;
	session.transformDraft.translateY = 0;
	session.transformDraft.rotate = 0;
	session.transformDraft.scaleX = 1;
	session.transformDraft.scaleY = 1;
}

export function selectWorkingNode(nodeId: string | null) {
	if (!nodeId || !session.workingDocument) {
		session.selection = null;
		return;
	}

	const selectedNode = session.workingDocument.nodes.find((node) => node.id === nodeId);
	session.selection = selectedNode ?? null;
}
