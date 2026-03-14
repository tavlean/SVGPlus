<script lang="ts">
	import CodeEditor from '$lib/components/CodeEditor.svelte';
	import SvgCanvas from '$lib/components/SvgCanvas.svelte';
	import PropertiesPanel from '$lib/components/PropertiesPanel.svelte';
	import TransformControls from '$lib/components/TransformControls.svelte';
	import { toggleAnnotations, getShowAnnotations, getSelectedShape } from '$lib/svgState.svelte.js';

	const hasSelection = $derived(getSelectedShape() !== null);
</script>

<div class="app">
	<header class="toolbar">
		<span class="app-title">SVGPlus</span>
		<button class="btn-toggle" onclick={toggleAnnotations}>
			{getShowAnnotations() ? 'Hide' : 'Show'} Annotations
		</button>
	</header>
	<main class="workspace">
		<aside class="editor-pane">
			<CodeEditor />
			<TransformControls />
		</aside>
		<section class="canvas-pane" class:has-panel={hasSelection}>
			<SvgCanvas />
			<PropertiesPanel />
		</section>
	</main>
</div>

<style>
	:global(*, *::before, *::after) {
		box-sizing: border-box;
		margin: 0;
		padding: 0;
	}

	:global(body) {
		background: var(--color-bg);
		color: var(--color-text);
		font-family: var(--font-stack);
		font-size: 13px;
		line-height: 1.5;
		height: 100vh;
		overflow: hidden;
	}

	:global(:root) {
		--color-bg: #0a0a0b;
		--color-panel: #1a1a1e;
		--color-border: #2a2a2e;
		--color-text: #e2e2e6;
		--color-text-muted: #888890;
		--color-accent: #6366f1;
		--color-accent-hover: #7c7ef5;
		--font-stack: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
		--transition: 150ms ease;
	}

	.app {
		display: flex;
		flex-direction: column;
		height: 100vh;
		background: var(--color-bg);
	}

	.toolbar {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 0 16px;
		height: 44px;
		background: var(--color-panel);
		border-bottom: 1px solid var(--color-border);
		flex-shrink: 0;
	}

	.app-title {
		font-size: 13px;
		font-weight: 600;
		color: var(--color-text);
		letter-spacing: 0.02em;
	}

	.btn-toggle {
		margin-left: auto;
		padding: 4px 12px;
		font-family: var(--font-stack);
		font-size: 12px;
		color: var(--color-text-muted);
		background: transparent;
		border: 1px solid var(--color-border);
		border-radius: 5px;
		cursor: pointer;
		transition:
			color var(--transition),
			border-color var(--transition),
			background var(--transition);
	}

	.btn-toggle:hover {
		color: var(--color-text);
		border-color: var(--color-accent);
		background: color-mix(in srgb, var(--color-accent) 10%, transparent);
	}

	.btn-toggle:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: 2px;
	}

	.workspace {
		display: flex;
		flex: 1;
		overflow: hidden;
	}

	.editor-pane {
		width: 380px;
		flex-shrink: 0;
		background: var(--color-panel);
		border-right: 1px solid var(--color-border);
		overflow: hidden;
		display: flex;
		flex-direction: column;
	}

	.canvas-pane {
		flex: 1;
		background: var(--color-bg);
		overflow: hidden;
		display: flex;
		flex-direction: column;
		position: relative;
		transition: padding-right var(--transition);
	}

	.canvas-pane.has-panel {
		padding-right: 280px;
	}
</style>
