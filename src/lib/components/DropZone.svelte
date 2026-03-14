<script lang="ts">
	import { setSvgSource } from '$lib/svgState.svelte.js';

	let isDragging = $state(false);
	let errorMessage = $state<string | null>(null);

	async function processFile(file: File) {
		errorMessage = null;

		const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
		if (!isSvg) {
			errorMessage = 'Only SVG files are accepted.';
			return;
		}

		const text = await file.text();
		setSvgSource(text);
	}

	function handleOverlayDragOver(e: DragEvent) {
		e.preventDefault();
		if (e.dataTransfer) {
			e.dataTransfer.dropEffect = 'copy';
		}
	}

	function handleOverlayDragLeave(e: DragEvent) {
		// Only hide if leaving the overlay (not entering a child)
		if (e.target === e.currentTarget) {
			isDragging = false;
		}
	}

	async function handleOverlayDrop(e: DragEvent) {
		e.preventDefault();
		e.stopPropagation();
		isDragging = false;

		const file = e.dataTransfer?.files?.[0];
		if (!file) return;
		await processFile(file);
	}

	$effect(() => {
		const onDragEnter = (e: DragEvent) => {
			e.preventDefault();
			// Only show overlay if files are being dragged
			if (e.dataTransfer?.types?.includes('Files')) {
				isDragging = true;
			}
		};

		const onDragOver = (e: DragEvent) => {
			e.preventDefault();
		};

		const onDrop = (e: DragEvent) => {
			// Prevent browser from navigating to the file if drop lands outside overlay
			e.preventDefault();
			isDragging = false;
		};

		window.addEventListener('dragenter', onDragEnter);
		window.addEventListener('dragover', onDragOver);
		window.addEventListener('drop', onDrop);

		return () => {
			window.removeEventListener('dragenter', onDragEnter);
			window.removeEventListener('dragover', onDragOver);
			window.removeEventListener('drop', onDrop);
		};
	});
</script>

{#if isDragging}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="drop-overlay"
		aria-live="polite"
		ondragover={handleOverlayDragOver}
		ondragleave={handleOverlayDragLeave}
		ondrop={handleOverlayDrop}
	>
		<div class="drop-indicator">
			<svg
				class="drop-icon"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.5"
			>
				<path
					stroke-linecap="round"
					stroke-linejoin="round"
					d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
				/>
			</svg>
			<span class="drop-text">Drop SVG here</span>
		</div>
	</div>
{/if}

{#if errorMessage}
	<div class="drop-error" role="alert">
		{errorMessage}
		<button class="dismiss" onclick={() => (errorMessage = null)} aria-label="Dismiss error"
			>✕</button
		>
	</div>
{/if}

<style>
	.drop-overlay {
		position: fixed;
		inset: 0;
		z-index: 100;
		background: color-mix(in srgb, var(--color-bg) 80%, transparent);
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.drop-indicator {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
		padding: 40px 60px;
		border: 2px dashed var(--color-accent);
		border-radius: 12px;
		background: color-mix(in srgb, var(--color-accent) 8%, transparent);
		color: var(--color-accent);
		pointer-events: none;
	}

	.drop-icon {
		width: 40px;
		height: 40px;
	}

	.drop-text {
		font-size: 16px;
		font-weight: 500;
		letter-spacing: 0.02em;
	}

	.drop-error {
		position: fixed;
		bottom: 20px;
		left: 50%;
		transform: translateX(-50%);
		z-index: 101;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 16px;
		font-size: 13px;
		color: #f87171;
		background: color-mix(in srgb, #f87171 10%, var(--color-panel));
		border: 1px solid color-mix(in srgb, #f87171 30%, transparent);
		border-radius: 8px;
		box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
	}

	.dismiss {
		background: none;
		border: none;
		color: inherit;
		cursor: pointer;
		font-size: 12px;
		padding: 0 2px;
		opacity: 0.7;
		transition: opacity var(--transition);
	}

	.dismiss:hover {
		opacity: 1;
	}
</style>
