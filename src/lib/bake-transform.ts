import type { SvgShape, ShapeGeometry, PathCommand, Matrix2D } from './types.js';
import {
	identity,
	translate,
	scale,
	rotate,
	multiply,
	compose,
	applyToPoint
} from './transform-engine.js';

/**
 * Parse an SVG transform attribute string into a Matrix2D.
 * Supports: translate, scale, rotate, matrix, and chained transforms.
 */
export function parseTransformString(transformStr: string): Matrix2D {
	const matrices: Matrix2D[] = [];

	// Match each transform function: name(args)
	const re = /(\w+)\s*\(([^)]*)\)/g;
	let match: RegExpExecArray | null;

	while ((match = re.exec(transformStr)) !== null) {
		const name = match[1].toLowerCase();
		const args = match[2]
			.trim()
			.split(/[\s,]+/)
			.filter((s) => s.length > 0)
			.map(Number);

		switch (name) {
			case 'translate': {
				const tx = args[0] ?? 0;
				const ty = args[1] ?? 0;
				matrices.push(translate(tx, ty));
				break;
			}
			case 'scale': {
				const sx = args[0] ?? 1;
				const sy = args.length >= 2 ? args[1] : sx;
				matrices.push(scale(sx, sy));
				break;
			}
			case 'rotate': {
				const angle = args[0] ?? 0;
				if (args.length >= 3) {
					// rotate(angle, cx, cy) = translate(cx,cy) * rotate(angle) * translate(-cx,-cy)
					const cx = args[1];
					const cy = args[2];
					const m = compose([translate(cx, cy), rotate(angle), translate(-cx, -cy)]);
					matrices.push(m);
				} else {
					matrices.push(rotate(angle));
				}
				break;
			}
			case 'matrix': {
				if (args.length >= 6) {
					matrices.push([args[0], args[1], args[2], args[3], args[4], args[5]]);
				}
				break;
			}
			// skewX, skewY not supported — ignore
		}
	}

	if (matrices.length === 0) return identity();
	// SVG applies transforms left-to-right (first listed = outermost)
	return matrices.reduce((acc, m) => multiply(acc, m));
}

/**
 * Extract scale factors from a matrix for scaling radii/dimensions.
 * Returns [scaleX, scaleY] as the column vector magnitudes.
 */
function getScaleFactors(m: Matrix2D): [number, number] {
	const [a, b, c, d] = m;
	const sx = Math.sqrt(a * a + b * b);
	const sy = Math.sqrt(c * c + d * d);
	return [sx, sy];
}

/**
 * Apply the matrix to path commands, transforming all coordinate pairs.
 */
function bakePathCommands(commands: PathCommand[], m: Matrix2D): PathCommand[] {
	const [sx, sy] = getScaleFactors(m);
	const avgScale = (sx + sy) / 2;

	return commands.map((cmd) => {
		const p = cmd.params.slice();
		const c = cmd.command.toUpperCase();

		switch (c) {
			case 'M':
			case 'L':
			case 'T': {
				// (x, y)
				const [nx, ny] = applyToPoint(m, [p[0], p[1]]);
				return { command: cmd.command, params: [nx, ny] };
			}
			case 'H': {
				// horizontal line — transform (x, 0) and take x component
				const [nx] = applyToPoint(m, [p[0], 0]);
				return { command: cmd.command, params: [nx] };
			}
			case 'V': {
				// vertical line — transform (0, y) and take y component
				const [, ny] = applyToPoint(m, [0, p[0]]);
				return { command: cmd.command, params: [ny] };
			}
			case 'C': {
				// (x1,y1), (x2,y2), (x,y)
				const [nx1, ny1] = applyToPoint(m, [p[0], p[1]]);
				const [nx2, ny2] = applyToPoint(m, [p[2], p[3]]);
				const [nx, ny] = applyToPoint(m, [p[4], p[5]]);
				return { command: cmd.command, params: [nx1, ny1, nx2, ny2, nx, ny] };
			}
			case 'S':
			case 'Q': {
				// (x1,y1), (x,y)
				const [nx1, ny1] = applyToPoint(m, [p[0], p[1]]);
				const [nx, ny] = applyToPoint(m, [p[2], p[3]]);
				return { command: cmd.command, params: [nx1, ny1, nx, ny] };
			}
			case 'A': {
				// rx ry x-rotation large-arc-flag sweep-flag x y
				const rx = p[0] * avgScale;
				const ry = p[1] * avgScale;
				const xRot = p[2];
				const largeArc = p[3];
				const sweep = p[4];
				const [nx, ny] = applyToPoint(m, [p[5], p[6]]);
				return { command: cmd.command, params: [rx, ry, xRot, largeArc, sweep, nx, ny] };
			}
			case 'Z':
				return cmd;
			default:
				return cmd;
		}
	});
}

/**
 * Apply the matrix to a shape's geometry, returning new geometry with baked coordinates.
 */
function bakeGeometry(geometry: ShapeGeometry, m: Matrix2D): ShapeGeometry {
	const [sx, sy] = getScaleFactors(m);
	const avgScale = (sx + sy) / 2;

	switch (geometry.type) {
		case 'path': {
			return {
				type: 'path',
				commands: bakePathCommands(geometry.commands, m)
			};
		}
		case 'rect': {
			// Transform all 4 corners, compute new bounding box
			const corners: [number, number][] = [
				[geometry.x, geometry.y],
				[geometry.x + geometry.width, geometry.y],
				[geometry.x, geometry.y + geometry.height],
				[geometry.x + geometry.width, geometry.y + geometry.height]
			];
			const transformed = corners.map((pt) => applyToPoint(m, pt));
			const xs = transformed.map((pt) => pt[0]);
			const ys = transformed.map((pt) => pt[1]);
			const minX = Math.min(...xs);
			const minY = Math.min(...ys);
			const maxX = Math.max(...xs);
			const maxY = Math.max(...ys);
			const result: ShapeGeometry = {
				type: 'rect',
				x: minX,
				y: minY,
				width: maxX - minX,
				height: maxY - minY
			};
			if (geometry.rx !== undefined) result.rx = geometry.rx * sx;
			if (geometry.ry !== undefined) result.ry = geometry.ry * sy;
			return result;
		}
		case 'circle': {
			const [cx, cy] = applyToPoint(m, [geometry.cx, geometry.cy]);
			return { type: 'circle', cx, cy, r: geometry.r * avgScale };
		}
		case 'ellipse': {
			const [cx, cy] = applyToPoint(m, [geometry.cx, geometry.cy]);
			return { type: 'ellipse', cx, cy, rx: geometry.rx * sx, ry: geometry.ry * sy };
		}
		case 'line': {
			const [x1, y1] = applyToPoint(m, [geometry.x1, geometry.y1]);
			const [x2, y2] = applyToPoint(m, [geometry.x2, geometry.y2]);
			return { type: 'line', x1, y1, x2, y2 };
		}
		case 'polygon': {
			return {
				type: 'polygon',
				points: geometry.points.map((pt) => applyToPoint(m, pt))
			};
		}
		case 'polyline': {
			return {
				type: 'polyline',
				points: geometry.points.map((pt) => applyToPoint(m, pt))
			};
		}
	}
}

/**
 * Serialize baked geometry back into attribute key-value pairs.
 */
function geometryToAttributes(geometry: ShapeGeometry): Record<string, string> {
	const fmt = (n: number) => String(parseFloat(n.toFixed(6)));

	switch (geometry.type) {
		case 'path': {
			// Path commands are serialized by path-printer; here we just return a placeholder
			// The caller is responsible for using path-printer if needed.
			// We store the commands on the geometry; attribute update is handled separately.
			return {};
		}
		case 'rect': {
			const attrs: Record<string, string> = {
				x: fmt(geometry.x),
				y: fmt(geometry.y),
				width: fmt(geometry.width),
				height: fmt(geometry.height)
			};
			if (geometry.rx !== undefined) attrs.rx = fmt(geometry.rx);
			if (geometry.ry !== undefined) attrs.ry = fmt(geometry.ry);
			return attrs;
		}
		case 'circle':
			return {
				cx: fmt(geometry.cx),
				cy: fmt(geometry.cy),
				r: fmt(geometry.r)
			};
		case 'ellipse':
			return {
				cx: fmt(geometry.cx),
				cy: fmt(geometry.cy),
				rx: fmt(geometry.rx),
				ry: fmt(geometry.ry)
			};
		case 'line':
			return {
				x1: fmt(geometry.x1),
				y1: fmt(geometry.y1),
				x2: fmt(geometry.x2),
				y2: fmt(geometry.y2)
			};
		case 'polygon':
		case 'polyline':
			return {
				points: geometry.points.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ')
			};
	}
}

/**
 * Bake the shape's transform attribute into its geometry coordinates.
 * Returns a new SvgShape with updated geometry and no transform attribute.
 * If the shape has no transform, returns the shape unchanged.
 */
export function bakeTransform(shape: SvgShape): SvgShape {
	if (!shape.transform) return shape;

	const m = parseTransformString(shape.transform);
	const newGeometry = bakeGeometry(shape.geometry, m);

	// Build updated attributes: remove transform, update geometry attrs
	const newAttributes = { ...shape.attributes };
	delete newAttributes['transform'];

	// For path, we need to serialize commands back to a d string
	if (newGeometry.type === 'path') {
		// Import printPath lazily to avoid circular deps — inline the serialization
		const d = newGeometry.commands
			.map((cmd) => {
				if (cmd.command.toUpperCase() === 'Z') return cmd.command;
				return `${cmd.command}${cmd.params.map((n) => parseFloat(n.toFixed(6))).join(' ')}`;
			})
			.join(' ');
		newAttributes['d'] = d;
	} else {
		const geoAttrs = geometryToAttributes(newGeometry);
		Object.assign(newAttributes, geoAttrs);
	}

	return {
		...shape,
		transform: null,
		geometry: newGeometry,
		attributes: newAttributes
	};
}
