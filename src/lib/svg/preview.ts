import { buildSelectionOverlay } from './overlays';

type PreviewAttachmentParams = {
	markup: string;
	selectedId: string | null;
	onSelect: (id: string | null) => void;
	onTranslateSelection?: (deltaX: number, deltaY: number) => void;
};

function renderPreview(element: HTMLElement, params: PreviewAttachmentParams) {
	element.replaceChildren();

	if (!params.markup) {
		return;
	}

	const template = document.createElement('template');
	template.innerHTML = params.markup;
	const svg = template.content.firstElementChild;

	if (!(svg instanceof SVGSVGElement)) {
		return;
	}

	if (params.selectedId) {
		const selectedNode = svg.querySelector(`[data-svgplus-node-id="${params.selectedId}"]`);
		if (selectedNode instanceof SVGElement) {
			selectedNode.setAttribute('data-svgplus-selected', 'true');
		}

		if (selectedNode instanceof SVGGraphicsElement) {
			const overlay = buildSelectionOverlay(svg, selectedNode);
			if (overlay) {
				svg.append(overlay);
			}
		}
	}

	element.append(svg);
}

export function svgPreviewAttachment(params: PreviewAttachmentParams) {
	return (element: HTMLElement) => {
		let activeSvg: SVGSVGElement | null = null;
		let dragState: { lastPoint: DOMPoint } | null = null;

		function updateActiveSvg() {
			activeSvg = element.querySelector('svg');
		}

		function clientPointToSvg(event: MouseEvent) {
			if (!activeSvg) {
				return null;
			}

			const ctm = activeSvg.getScreenCTM();
			if (!ctm) {
				return null;
			}

			const inverse = ctm.inverse();
			return new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
		}

		function handleClick(event: MouseEvent) {
			const target = event.target;
			if (!(target instanceof Element)) {
				return;
			}

			const selectedNode = target.closest('[data-svgplus-node-id]');
			params.onSelect(selectedNode?.getAttribute('data-svgplus-node-id') ?? null);
		}

		function handleMouseDown(event: MouseEvent) {
			const target = event.target;
			if (!(target instanceof Element) || !params.selectedId || !params.onTranslateSelection) {
				return;
			}

			const selectedNode = target.closest('[data-svgplus-node-id]');
			if (selectedNode?.getAttribute('data-svgplus-node-id') !== params.selectedId) {
				return;
			}

			const point = clientPointToSvg(event);
			if (!point) {
				return;
			}

			dragState = { lastPoint: point };
			event.preventDefault();
		}

		function handleMouseMove(event: MouseEvent) {
			if (!dragState || !params.onTranslateSelection) {
				return;
			}

			const point = clientPointToSvg(event);
			if (!point) {
				return;
			}

			const deltaX = point.x - dragState.lastPoint.x;
			const deltaY = point.y - dragState.lastPoint.y;

			if (deltaX !== 0 || deltaY !== 0) {
				params.onTranslateSelection(deltaX, deltaY);
				dragState.lastPoint = point;
			}
		}

		function handleMouseUp() {
			dragState = null;
		}

		renderPreview(element, params);
		updateActiveSvg();
		element.addEventListener('click', handleClick);
		element.addEventListener('mousedown', handleMouseDown);
		window.addEventListener('mousemove', handleMouseMove);
		window.addEventListener('mouseup', handleMouseUp);

		return () => {
			element.removeEventListener('click', handleClick);
			element.removeEventListener('mousedown', handleMouseDown);
			window.removeEventListener('mousemove', handleMouseMove);
			window.removeEventListener('mouseup', handleMouseUp);
			element.replaceChildren();
		};
	};
}
