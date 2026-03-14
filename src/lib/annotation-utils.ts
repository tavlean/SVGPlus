import type { AnnotationPoint, SvgShape } from './types.js';

/** Round a number to at most 2 decimal places, stripping trailing zeros. */
function fmt(n: number): number {
	return parseFloat(n.toFixed(2));
}

/**
 * Compute annotation points for a given SVG shape.
 * Returns vertices, control points, centers, and dimension labels
 * depending on the shape type.
 */
export function computeShapeAnnotations(shape: SvgShape): AnnotationPoint[] {
	const geo = shape.geometry;
	const points: AnnotationPoint[] = [];

	switch (geo.type) {
		case 'rect': {
			const { x, y, width: w, height: h } = geo;
			const x2 = fmt(x + w);
			const y2 = fmt(y + h);
			const fx = fmt(x);
			const fy = fmt(y);
			const fw = fmt(w);
			const fh = fmt(h);

			// Corner vertices
			points.push({ x: fx, y: fy, label: `(${fx}, ${fy})`, type: 'vertex' });
			points.push({ x: x2, y: fy, label: `(${x2}, ${fy})`, type: 'vertex' });
			points.push({ x: x2, y: y2, label: `(${x2}, ${y2})`, type: 'vertex' });
			points.push({ x: fx, y: y2, label: `(${fx}, ${y2})`, type: 'vertex' });

			// Dimension labels
			const centerX = fmt(x + w / 2);
			const centerY = fmt(y + h / 2);
			points.push({ x: centerX, y: fy, label: `w=${fw}`, type: 'dimension' });
			points.push({ x: x2, y: centerY, label: `h=${fh}`, type: 'dimension' });
			break;
		}

		case 'circle': {
			const { cx, cy, r } = geo;
			const fcx = fmt(cx);
			const fcy = fmt(cy);
			const fr = fmt(r);

			points.push({ x: fcx, y: fcy, label: `cx=${fcx}, cy=${fcy}`, type: 'center' });
			points.push({ x: fmt(cx + r), y: fcy, label: `r=${fr}`, type: 'dimension' });
			break;
		}

		case 'ellipse': {
			const { cx, cy, rx, ry } = geo;
			const fcx = fmt(cx);
			const fcy = fmt(cy);
			const frx = fmt(rx);
			const fry = fmt(ry);

			points.push({ x: fcx, y: fcy, label: `cx=${fcx}, cy=${fcy}`, type: 'center' });
			points.push({ x: fmt(cx + rx), y: fcy, label: `rx=${frx}`, type: 'dimension' });
			points.push({ x: fcx, y: fmt(cy + ry), label: `ry=${fry}`, type: 'dimension' });
			break;
		}

		case 'line': {
			const { x1, y1, x2, y2 } = geo;
			const fx1 = fmt(x1);
			const fy1 = fmt(y1);
			const fx2 = fmt(x2);
			const fy2 = fmt(y2);

			points.push({ x: fx1, y: fy1, label: `(${fx1}, ${fy1})`, type: 'vertex' });
			points.push({ x: fx2, y: fy2, label: `(${fx2}, ${fy2})`, type: 'vertex' });
			break;
		}

		case 'polygon':
		case 'polyline': {
			for (const [px, py] of geo.points) {
				const fpx = fmt(px);
				const fpy = fmt(py);
				points.push({ x: fpx, y: fpy, label: `(${fpx}, ${fpy})`, type: 'vertex' });
			}
			break;
		}

		case 'path': {
			// Track current position so H/V and relative commands resolve correctly
			let curX = 0;
			let curY = 0;
			let startX = 0;
			let startY = 0;

			for (const { command, params } of geo.commands) {
				const isRel = command === command.toLowerCase();
				const cmd = command.toUpperCase();

				switch (cmd) {
					case 'M': {
						const px = isRel ? curX + params[0] : params[0];
						const py = isRel ? curY + params[1] : params[1];
						curX = px;
						curY = py;
						startX = px;
						startY = py;
						const fx = fmt(px);
						const fy = fmt(py);
						points.push({ x: fx, y: fy, label: `(${fx}, ${fy})`, type: 'vertex' });
						break;
					}
					case 'L':
					case 'T': {
						const px = isRel ? curX + params[0] : params[0];
						const py = isRel ? curY + params[1] : params[1];
						curX = px;
						curY = py;
						const fx = fmt(px);
						const fy = fmt(py);
						points.push({ x: fx, y: fy, label: `(${fx}, ${fy})`, type: 'vertex' });
						break;
					}
					case 'H': {
						const px = isRel ? curX + params[0] : params[0];
						curX = px;
						const fx = fmt(px);
						const fy = fmt(curY);
						points.push({ x: fx, y: fy, label: `(${fx}, ${fy})`, type: 'vertex' });
						break;
					}
					case 'V': {
						const py = isRel ? curY + params[0] : params[0];
						curY = py;
						const fx = fmt(curX);
						const fy = fmt(py);
						points.push({ x: fx, y: fy, label: `(${fx}, ${fy})`, type: 'vertex' });
						break;
					}
					case 'C': {
						const cp1x = isRel ? curX + params[0] : params[0];
						const cp1y = isRel ? curY + params[1] : params[1];
						const cp2x = isRel ? curX + params[2] : params[2];
						const cp2y = isRel ? curY + params[3] : params[3];
						const epx = isRel ? curX + params[4] : params[4];
						const epy = isRel ? curY + params[5] : params[5];
						points.push({
							x: fmt(cp1x),
							y: fmt(cp1y),
							label: `(${fmt(cp1x)}, ${fmt(cp1y)})`,
							type: 'control'
						});
						points.push({
							x: fmt(cp2x),
							y: fmt(cp2y),
							label: `(${fmt(cp2x)}, ${fmt(cp2y)})`,
							type: 'control'
						});
						points.push({
							x: fmt(epx),
							y: fmt(epy),
							label: `(${fmt(epx)}, ${fmt(epy)})`,
							type: 'vertex'
						});
						curX = epx;
						curY = epy;
						break;
					}
					case 'S':
					case 'Q': {
						const cpx = isRel ? curX + params[0] : params[0];
						const cpy = isRel ? curY + params[1] : params[1];
						const epx = isRel ? curX + params[2] : params[2];
						const epy = isRel ? curY + params[3] : params[3];
						points.push({
							x: fmt(cpx),
							y: fmt(cpy),
							label: `(${fmt(cpx)}, ${fmt(cpy)})`,
							type: 'control'
						});
						points.push({
							x: fmt(epx),
							y: fmt(epy),
							label: `(${fmt(epx)}, ${fmt(epy)})`,
							type: 'vertex'
						});
						curX = epx;
						curY = epy;
						break;
					}
					case 'A': {
						const epx = isRel ? curX + params[5] : params[5];
						const epy = isRel ? curY + params[6] : params[6];
						points.push({
							x: fmt(epx),
							y: fmt(epy),
							label: `(${fmt(epx)}, ${fmt(epy)})`,
							type: 'vertex'
						});
						curX = epx;
						curY = epy;
						break;
					}
					case 'Z':
						curX = startX;
						curY = startY;
						break;
				}
			}
			break;
		}
	}

	return points;
}
