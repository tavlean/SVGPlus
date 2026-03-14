<script lang="ts">
	import { fly } from 'svelte/transition';
	import { getSelectedShape, updateAttribute } from '$lib/svgState.svelte.js';

	// Derive the selected shape reactively
	const shape = $derived(getSelectedShape());
	const isOpen = $derived(shape !== null);

	// Attributes as an array of [name, value] pairs for iteration
	const attrs = $derived(shape ? Object.entries(shape.attributes) : []);

	function handleInput(attrName: string, event: Event) {
		if (!shape) return;
		const value = (event.target as HTMLInputElement).value;
		updateAttribute(shape.id, attrName, value);
	}
</script>

{#if isOpen && shape}
	<aside
		class="properties-panel"
		transition:fly={{ x: 320, duration: 200, opacity: 1 }}
		aria-label="Shape properties"
	>
		<div class="panel-header">
			<span class="shape-type">&lt;{shape.element}&gt;</span>
			<span class="attr-count">{attrs.length} attributes</span>
		</div>

		<div class="attr-list">
			{#each attrs as [name, value] (name)}
				<div class="attr-row">
					<label class="attr-label" for="attr-{name}">{name}</label>
					<input
						id="attr-{name}"
						class="attr-input"
						type="text"
						{value}
						oninput={(e) => handleInput(name, e)}
						spellcheck={false}
						autocomplete="off"
					/>
				</div>
			{/each}
		</div>
	</aside>
{/if}

<style>
	.properties-panel {
		position: absolute;
		top: 0;
		right: 0;
		bottom: 0;
		width: 280px;
		background: var(--color-panel);
		border-left: 1px solid var(--color-border);
		display: flex;
		flex-direction: column;
		overflow: hidden;
		z-index: 10;
	}

	.panel-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 10px 14px;
		border-bottom: 1px solid var(--color-border);
		flex-shrink: 0;
	}

	.shape-type {
		font-size: 12px;
		font-weight: 600;
		color: var(--color-accent);
		font-family: 'SF Mono', 'Fira Code', 'Cascadia Code', monospace;
		letter-spacing: 0.01em;
	}

	.attr-count {
		font-size: 11px;
		color: var(--color-text-muted);
	}

	.attr-list {
		flex: 1;
		overflow-y: auto;
		padding: 8px 0;
	}

	.attr-list::-webkit-scrollbar {
		width: 4px;
	}

	.attr-list::-webkit-scrollbar-track {
		background: transparent;
	}

	.attr-list::-webkit-scrollbar-thumb {
		background: var(--color-border);
		border-radius: 2px;
	}

	.attr-row {
		display: flex;
		flex-direction: column;
		gap: 3px;
		padding: 6px 14px;
	}

	.attr-row:hover {
		background: color-mix(in srgb, var(--color-accent) 5%, transparent);
	}

	.attr-label {
		font-size: 11px;
		color: var(--color-text-muted);
		font-family: 'SF Mono', 'Fira Code', 'Cascadia Code', monospace;
		letter-spacing: 0.02em;
		user-select: none;
	}

	.attr-input {
		width: 100%;
		padding: 4px 8px;
		font-family: 'SF Mono', 'Fira Code', 'Cascadia Code', monospace;
		font-size: 12px;
		color: var(--color-text);
		background: var(--color-bg);
		border: 1px solid var(--color-border);
		border-radius: 4px;
		outline: none;
		transition:
			border-color var(--transition),
			background var(--transition);
	}

	.attr-input:focus {
		border-color: var(--color-accent);
		background: color-mix(in srgb, var(--color-accent) 6%, var(--color-bg));
	}

	.attr-input:hover:not(:focus) {
		border-color: color-mix(in srgb, var(--color-accent) 50%, var(--color-border));
	}
</style>
