import { buildSelectionOverlay } from './overlays';

type PreviewAttachmentParams = {
	markup: string;
	selectedId: string | null;
	onSelect: (id: string | null) => void;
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
		function handleClick(event: MouseEvent) {
			const target = event.target;
			if (!(target instanceof Element)) {
				return;
			}

			const selectedNode = target.closest('[data-svgplus-node-id]');
			params.onSelect(selectedNode?.getAttribute('data-svgplus-node-id') ?? null);
		}

		renderPreview(element, params);
		element.addEventListener('click', handleClick);

		return () => {
			element.removeEventListener('click', handleClick);
			element.replaceChildren();
		};
	};
}
