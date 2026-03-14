<script lang="ts">
	import {
		getSelectedShape,
		getSelectedShapeId,
		applyTransform,
		bakeSelectedTransform
	} from '$lib/svgState.svelte.js';
	import type { TransformParams } from '$lib/types.js';

	const shape = $derived(getSelectedShape());
	const disabled = $derived(shape === null);

	// Local copy of transform params for the inputs
	let rotate = $state(0);
	let scaleX = $state(1);
	let scaleY = $state(1);
	let translateX = $state(0);
	let translateY = $state(0);

	function handleApply() {
		const shapeId = getSelectedShapeId();
		if (!shapeId) return;
		const params: TransformParams = { rotate, scaleX, scaleY, translateX, translateY };
		applyTransform(shapeId, params);
	}

	function handleBake() {
		bakeSelectedTransform();
		// Reset local inputs after bake
		rotate = 0;
		scaleX = 1;
		scaleY = 1;
		translateX = 0;
		translateY = 0;
	}
</script>

<div class="transform-controls" aria-label="Transform controls">
	<div class="section-header">Transform</div>

	<div class="fields">
		<div class="field-row">
			<label class="field-label" for="tc-rotate">Rotate (°)</label>
			<input
				id="tc-rotate"
				class="field-input"
				type="number"
				bind:value={rotate}
				step="1"
				{disabled}
			/>
		</div>

		<div class="field-row two-col">
			<div class="field-group">
				<label class="field-label" for="tc-scaleX">Scale X</label>
				<input
					id="tc-scaleX"
					class="field-input"
					type="number"
					bind:value={scaleX}
					step="0.1"
					{disabled}
				/>
			</div>
			<div class="field-group">
				<label class="field-label" for="tc-scaleY">Scale Y</label>
				<input
					id="tc-scaleY"
					class="field-input"
					type="number"
					bind:value={scaleY}
					step="0.1"
					{disabled}
				/>
			</div>
		</div>

		<div class="field-row two-col">
			<div class="field-group">
				<label class="field-label" for="tc-translateX">Translate X</label>
				<input
					id="tc-translateX"
					class="field-input"
					type="number"
					bind:value={translateX}
					step="1"
					{disabled}
				/>
			</div>
			<div class="field-group">
				<label class="field-label" for="tc-translateY">Translate Y</label>
				<input
					id="tc-translateY"
					class="field-input"
					type="number"
					bind:value={translateY}
					step="1"
					{disabled}
				/>
			</div>
		</div>
	</div>

	<div class="actions">
		<button class="btn btn-apply" onclick={handleApply} {disabled}> Apply Transform </button>
		<button class="btn btn-bake" onclick={handleBake} {disabled}> Bake Transform </button>
	</div>
</div>

<style>
	.transform-controls {
		padding: 10px 14px 14px;
		border-top: 1px solid var(--color-border);
		background: var(--color-panel);
		flex-shrink: 0;
	}

	.section-header {
		font-size: 11px;
		font-weight: 600;
		color: var(--color-text-muted);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		margin-bottom: 10px;
	}

	.fields {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-bottom: 12px;
	}

	.field-row {
		display: flex;
		flex-direction: column;
		gap: 3px;
	}

	.field-row.two-col {
		flex-direction: row;
		gap: 8px;
	}

	.field-group {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 3px;
	}

	.field-label {
		font-size: 11px;
		color: var(--color-text-muted);
		letter-spacing: 0.02em;
		user-select: none;
	}

	.field-input {
		width: 100%;
		padding: 4px 8px;
		font-family: var(--font-stack);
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

	.field-input:focus {
		border-color: var(--color-accent);
		background: color-mix(in srgb, var(--color-accent) 6%, var(--color-bg));
	}

	.field-input:hover:not(:focus):not(:disabled) {
		border-color: color-mix(in srgb, var(--color-accent) 50%, var(--color-border));
	}

	.field-input:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}

	.actions {
		display: flex;
		gap: 8px;
	}

	.btn {
		flex: 1;
		padding: 6px 10px;
		font-family: var(--font-stack);
		font-size: 12px;
		font-weight: 500;
		border-radius: 5px;
		cursor: pointer;
		transition:
			color var(--transition),
			background var(--transition),
			border-color var(--transition),
			opacity var(--transition);
	}

	.btn:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}

	.btn:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: 2px;
	}

	.btn-apply {
		color: var(--color-text);
		background: transparent;
		border: 1px solid var(--color-border);
	}

	.btn-apply:hover:not(:disabled) {
		border-color: var(--color-accent);
		background: color-mix(in srgb, var(--color-accent) 10%, transparent);
		color: var(--color-text);
	}

	.btn-bake {
		color: #fff;
		background: var(--color-accent);
		border: 1px solid var(--color-accent);
	}

	.btn-bake:hover:not(:disabled) {
		background: var(--color-accent-hover);
		border-color: var(--color-accent-hover);
	}
</style>
