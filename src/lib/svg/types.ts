export type WarningLevel = 'info' | 'warning' | 'error';

export type ImportMethod = 'idle' | 'paste' | 'drop' | 'file' | 'promote';

export interface SessionWarning {
	code: string;
	level: WarningLevel;
	message: string;
}

export type InspectableShapeKind =
	| 'rect'
	| 'circle'
	| 'ellipse'
	| 'line'
	| 'polygon'
	| 'polyline'
	| 'path';

export interface NodeAttribute {
	name: string;
	value: string;
}

export interface NodeMetric {
	label: string;
	value: string;
}

export interface InspectableNode {
	id: string;
	kind: InspectableShapeKind;
	label: string;
	attributes: NodeAttribute[];
	metrics: NodeMetric[];
}

export interface WorkingDocument {
	nodeCount: number;
	shapeCount: number;
	supportedShapeCount: number;
	annotatedSvgSource: string;
	nodes: InspectableNode[];
}
