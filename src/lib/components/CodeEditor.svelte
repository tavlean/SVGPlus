<script lang="ts">
	import { getSvgSource, setSvgSource, getParseError } from '$lib/svgState.svelte.js';

	function handleInput(e: Event) {
		const target = e.currentTarget as HTMLTextAreaElement;
		setSvgSource(target.value);
	}
</script>

<div class="code-editor">
	<div class="editor-header">
		<span class="editor-label">SVG Source</span>
		{#if getParseError()}
			<span class="error-badge" title={getParseError() ?? ''}>Parse Error</span>
		{/if}
	</div>
	<textarea
		class="editor-textarea"
		class:has-error={getParseError() !== null}
		value={getSvgSource()}
		oninput={handleInput}
		spellcheck={false}
		autocomplete="off"
		autocapitalize="off"
		aria-label="SVG source code"
	></textarea>
	{#if getParseError()}
		<div class="error-message" role="alert">{getParseError()}</div>
	{/if}
</div>

<style>
	.code-editor {
		display: flex;
		flex-direction: column;
		height: 100%;
		overflow: hidden;
	}

	.editor-header {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px 12px;
		border-bottom: 1px solid var(--color-border);
		flex-shrink: 0;
	}

	.editor-label {
		font-size: 11px;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--color-text-muted);
	}

	.error-badge {
		margin-left: auto;
		padding: 2px 7px;
		font-size: 11px;
		font-weight: 500;
		color: #f87171;
		background: color-mix(in srgb, #f87171 12%, transparent);
		border: 1px solid color-mix(in srgb, #f87171 30%, transparent);
		border-radius: 4px;
	}

	.editor-textarea {
		flex: 1;
		width: 100%;
		padding: 12px;
		background: var(--color-bg);
		color: var(--color-text);
		font-family: 'SF Mono', 'Fira Code', 'Cascadia Code', Consolas, 'Courier New', monospace;
		font-size: 12px;
		line-height: 1.6;
		border: none;
		border-bottom: 2px solid transparent;
		resize: none;
		outline: none;
		tab-size: 2;
		transition: border-color var(--transition);
	}

	.editor-textarea:focus {
		border-bottom-color: var(--color-accent);
	}

	.editor-textarea.has-error {
		border-bottom-color: #f87171;
	}

	.error-message {
		padding: 8px 12px;
		font-size: 11px;
		color: #f87171;
		background: color-mix(in srgb, #f87171 8%, transparent);
		border-top: 1px solid color-mix(in srgb, #f87171 20%, transparent);
		flex-shrink: 0;
		white-space: pre-wrap;
		word-break: break-word;
		max-height: 80px;
		overflow-y: auto;
	}
</style>
