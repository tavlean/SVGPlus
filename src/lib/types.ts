export interface SvgDocument {
	viewBox: { x: number; y: number; width: number; height: number } | null;
	width: string | null;
	height: string | null;
	shapes: SvgShape[];
	rawMarkup: string;
}

export interface SvgShape {
	id: string;
	type: ShapeType;
	element: string;
	attributes: Record<string, string>;
	transform: string | null;
	geometry: ShapeGeometry;
}

export type ShapeType = 'path' | 'rect' | 'circle' | 'ellipse' | 'line' | 'polygon' | 'polyline';

export type ShapeGeometry =
	| { type: 'path'; commands: PathCommand[] }
	| { type: 'rect'; x: number; y: number; width: number; height: number; rx?: number; ry?: number }
	| { type: 'circle'; cx: number; cy: number; r: number }
	| { type: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
	| { type: 'line'; x1: number; y1: number; x2: number; y2: number }
	| { type: 'polygon'; points: [number, number][] }
	| { type: 'polyline'; points: [number, number][] };

export interface PathCommand {
	command: string;
	params: number[];
}

export interface TransformParams {
	rotate: number;
	scaleX: number;
	scaleY: number;
	translateX: number;
	translateY: number;
}

export interface AnnotationPoint {
	x: number;
	y: number;
	label: string;
	type: 'vertex' | 'control' | 'center' | 'dimension';
}

export type SvgParseResult = { ok: true; document: SvgDocument } | { ok: false; error: string };

export type PathParseResult =
	| { ok: true; commands: PathCommand[] }
	| { ok: false; error: string; position: number };

// [a, b, c, d, e, f] representing the matrix:
// | a c e |
// | b d f |
// | 0 0 1 |
export type Matrix2D = [number, number, number, number, number, number];
