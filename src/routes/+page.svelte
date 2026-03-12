<script lang="ts">
	import { browser } from '$app/environment';
	import {
		appendWarning,
		applyImportedSvg,
		applyWorkingDocument,
		resetTransformDraft,
		selectWorkingNode,
		setGeneratedOutput,
		setRuntimeWarnings,
		setTransformMode,
		updateTransformDraft,
		session
	} from '$lib/session/debugger-session.svelte';
	import { inspectSvgDocument } from '$lib/svg/inspect';
	import { materializeOutput } from '$lib/svg/output';
	import { svgPreviewAttachment } from '$lib/svg/preview';
	import { sanitizeSvgSource } from '$lib/svg/sanitize';
	import type { ImportMethod } from '$lib/svg/types';

	type PaneMetric = {
		label: string;
		value: string;
	};

	const milestoneHighlights = [
		'Translate, rotate, and scale now drive a baked preview/output loop for simple shapes.',
		'Output is generated from the working model while Source remains unchanged until promotion.',
		'Unsupported bake cases stay disabled with explicit warnings instead of silent transform drift.'
	];

	const upcomingSlices = [
		'Accessibility, keyboard polish, warning cleanup, and phase-one stabilization'
	];

	const previewNotes = [
		'The preview now reflects the current transform draft before Source is promoted.',
		'Output is serialized from the same working model used by the preview surface.',
		'Path nodes stay inspect-only throughout phase one.'
	];

	let isDropActive = $state(false);
	let warningCount = $derived(session.warnings.length);
	let sourceLength = $derived(session.rawSource.length);
	let outputLength = $derived(session.generatedOutput.length);
	let previewReady = $derived(session.workingDocument !== null);
	let importLabel = $derived(
		session.lastImportMethod === 'idle'
			? 'Waiting'
			: session.lastImportMethod === 'promote'
				? 'Promoted'
				: session.lastImportMethod[0].toUpperCase() + session.lastImportMethod.slice(1)
	);
	let transformDirty = $derived(
		session.transformDraft.translateX !== 0 ||
			session.transformDraft.translateY !== 0 ||
			session.transformDraft.rotate !== 0 ||
			session.transformDraft.scaleX !== 1 ||
			session.transformDraft.scaleY !== 1
	);
	let materialized = $derived.by(() => {
		if (!browser || !session.workingDocument) {
			return {
				previewMarkup: session.workingDocument?.annotatedSvgSource ?? '',
				outputMarkup: session.generatedOutput,
				canPromote: false,
				warnings: []
			};
		}

		return materializeOutput({
			annotatedSource: session.workingDocument.annotatedSvgSource,
			selectedId: session.selection?.id ?? null,
			draft: session.transformDraft,
			domWindow: window
		});
	});
	let previewMarkup = $derived(materialized.previewMarkup);
	let canPromoteOutput = $derived(
		session.generatedOutput.length > 0 && (!transformDirty || materialized.canPromote)
	);
	let sourceMetrics = $derived([
		{ label: 'Source chars', value: sourceLength.toLocaleString() },
		{ label: 'Import', value: importLabel }
	] satisfies PaneMetric[]);
	let outputMetrics = $derived([
		{ label: 'Output chars', value: outputLength.toLocaleString() },
		{
			label: 'Bake',
			value: !previewReady ? 'Idle' : canPromoteOutput ? 'Ready' : 'Hold'
		}
	] satisfies PaneMetric[]);
	let previewAttachment = $derived(
		svgPreviewAttachment({
			markup: previewMarkup,
			selectedId: session.selection?.id ?? null,
			onSelect: (nodeId) => handleSelection(nodeId)
		})
	);

	function looksLikeSvg(input: string): boolean {
		return /<svg[\s>]/i.test(input);
	}

	function importSvg(rawSource: string, method: ImportMethod, fileName?: string | null) {
		const result = sanitizeSvgSource(rawSource, window);
		applyImportedSvg({
			method,
			fileName: fileName ?? null,
			...result
		});
		applyWorkingDocument(inspectSvgDocument(result.sanitizedSource, window));
		resetTransformDraft();
		syncMaterializedState();
	}

	function handleSelection(nodeId: string | null) {
		selectWorkingNode(nodeId);
		syncMaterializedState();
	}

	function handleTransformNumberInput(
		key: 'translateX' | 'translateY' | 'rotate' | 'scaleX' | 'scaleY',
		mode: 'translate' | 'rotate' | 'scale',
		event: Event
	) {
		const input = event.currentTarget as HTMLInputElement;
		const fallback = key === 'scaleX' || key === 'scaleY' ? 1 : 0;
		const nextValue = input.value === '' ? fallback : Number(input.value);
		updateTransformDraft(key, Number.isFinite(nextValue) ? nextValue : fallback, mode);
		syncMaterializedState();
	}

	function handleResetDraft() {
		resetTransformDraft();
		syncMaterializedState();
	}

	function syncMaterializedState() {
		if (!browser || !session.workingDocument) {
			setGeneratedOutput('');
			setRuntimeWarnings([]);
			return;
		}

		const next = materializeOutput({
			annotatedSource: session.workingDocument.annotatedSvgSource,
			selectedId: session.selection?.id ?? null,
			draft: session.transformDraft,
			domWindow: window
		});
		setGeneratedOutput(next.outputMarkup);
		setRuntimeWarnings(next.warnings);
	}

	async function handleCopyOutput() {
		if (!session.generatedOutput) {
			return;
		}

		if (!navigator.clipboard?.writeText) {
			appendWarning({
				code: 'COPY_UNAVAILABLE',
				level: 'warning',
				message: 'Clipboard write access is unavailable, so Output could not be copied.'
			});
			return;
		}

		try {
			await navigator.clipboard.writeText(session.generatedOutput);
		} catch {
			appendWarning({
				code: 'COPY_FAILED',
				level: 'warning',
				message: 'Output copy failed because clipboard access was blocked.'
			});
		}
	}

	function handlePromoteOutput() {
		if (!browser || !canPromoteOutput || !session.generatedOutput) {
			return;
		}

		const result = sanitizeSvgSource(session.generatedOutput, window);
		applyImportedSvg({
			method: 'promote',
			fileName: null,
			...result
		});
		applyWorkingDocument(inspectSvgDocument(result.sanitizedSource, window));
		resetTransformDraft();
		syncMaterializedState();
	}

	function noteActionFailure(code: string, message: string) {
		appendWarning({
			code,
			level: 'warning',
			message
		});
	}

	async function importFile(file: File) {
		const rawSource = await file.text();
		importSvg(rawSource, 'file', file.name);
	}

	async function handlePasteClick() {
		if (!navigator.clipboard?.readText) {
			noteActionFailure(
				'CLIPBOARD_UNAVAILABLE',
				'Clipboard read access is unavailable. Paste directly into the app window instead.'
			);
			return;
		}

		try {
			const clipboardText = await navigator.clipboard.readText();

			if (!looksLikeSvg(clipboardText)) {
				noteActionFailure(
					'PASTE_NOT_SVG',
					'Clipboard content did not look like SVG markup, so the current preview was left unchanged.'
				);
				return;
			}

			importSvg(clipboardText, 'paste');
		} catch {
			noteActionFailure(
				'PASTE_FAILED',
				'Clipboard access was blocked or failed. Paste directly into the app window instead.'
			);
		}
	}

	function handleDocumentPaste(event: ClipboardEvent) {
		const clipboardText = event.clipboardData?.getData('text/plain') ?? '';

		if (!looksLikeSvg(clipboardText)) {
			return;
		}

		event.preventDefault();
		importSvg(clipboardText, 'paste');
	}

	async function handleFileChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];

		if (!file) {
			return;
		}

		await importFile(file);
		input.value = '';
	}

	function handleDragEnter(event: DragEvent) {
		event.preventDefault();
		isDropActive = true;
	}

	function handleDragOver(event: DragEvent) {
		event.preventDefault();
		isDropActive = true;

		if (event.dataTransfer) {
			event.dataTransfer.dropEffect = 'copy';
		}
	}

	function handleDragLeave(event: DragEvent) {
		event.preventDefault();

		const nextTarget = event.relatedTarget as Node | null;
		const currentTarget = event.currentTarget;

		if (nextTarget && currentTarget instanceof Element && currentTarget.contains(nextTarget)) {
			return;
		}

		isDropActive = false;
	}

	async function handleDrop(event: DragEvent) {
		event.preventDefault();
		isDropActive = false;

		const file = event.dataTransfer?.files?.[0];
		if (file) {
			await importFile(file);
			return;
		}

		const droppedText = event.dataTransfer?.getData('text/plain') ?? '';
		if (looksLikeSvg(droppedText)) {
			importSvg(droppedText, 'drop');
			return;
		}

		noteActionFailure(
			'DROP_NOT_SVG',
			'Dropped content did not include an SVG file or SVG markup, so nothing was imported.'
		);
	}
</script>

<svelte:head>
	<title>SVGPlus</title>
	<meta
		name="description"
		content="SVGPlus is a dense SVG debugger for inspecting source, preview geometry, and generated output."
	/>
</svelte:head>

<svelte:document onpaste={handleDocumentPaste} />

<div class="workspace">
	<header class="app-header">
		<div>
			<p class="eyebrow">Phase 1 / Milestone 5</p>
			<h1>SVGPlus transform baking loop</h1>
			<p class="lede">
				Translate, rotate, and scale now update the preview and generate a separate baked Output,
				while Source stays frozen until you explicitly promote the result.
			</p>
		</div>

		<div class="header-status" aria-label="Application status">
			<div>
				<span>Status</span>
				<strong>{previewReady ? 'Preview ready' : 'Awaiting import'}</strong>
			</div>
			<div>
				<span>Input</span>
				<strong>{importLabel}</strong>
			</div>
			<div>
				<span>Selection</span>
				<strong>{session.selection?.label ?? 'None'}</strong>
			</div>
		</div>
	</header>

	<main class="pane-grid">
		<section class="pane" aria-labelledby="source-pane-title">
			<div class="pane-heading">
				<div>
					<p class="pane-kicker">Input</p>
					<h2 id="source-pane-title">Source</h2>
				</div>

				<div class="metric-row">
					{#each sourceMetrics as metric (metric.label)}
						<div class="metric">
							<span>{metric.label}</span>
							<strong>{metric.value}</strong>
						</div>
					{/each}
				</div>
			</div>

			<div class="import-card">
				<div>
					<h3>Import entry points</h3>
					<p>
						Paste anywhere in the app, drop an SVG file or markup into the target, or pick a local
						file. Every path runs through the same sanitization and parse pipeline.
					</p>
				</div>
				<div class="button-row">
					<button type="button" onclick={handlePasteClick}>Paste SVG</button>
					<label class="button-link" for="svg-upload">Choose file</label>
				</div>
				<input
					id="svg-upload"
					class="sr-only"
					type="file"
					accept=".svg,image/svg+xml"
					onchange={handleFileChange}
				/>
				<div
					class:is-active={isDropActive}
					class="dropzone"
					role="img"
					aria-label="SVG drop target"
					ondragenter={handleDragEnter}
					ondragover={handleDragOver}
					ondragleave={handleDragLeave}
					ondrop={handleDrop}
				>
					<strong>Drop untrusted SVG here</strong>
					<span>Files and raw markup are both accepted.</span>
				</div>
			</div>

			<label class="editor-block">
				<span>Imported source</span>
				<p class="editor-note">
					Source remains as imported text. Preview uses the sanitized and annotated working model.
				</p>
				<textarea rows="18" spellcheck="false" aria-label="SVG source" readonly
					>{session.rawSource}</textarea
				>
			</label>

			<section class="info-card" aria-labelledby="current-slice-title">
				<h3 id="current-slice-title">Current milestone slice</h3>
				<ul class="compact-list">
					{#each milestoneHighlights as item (item)}
						<li>{item}</li>
					{/each}
				</ul>
			</section>
		</section>

		<section class="pane preview-pane" aria-labelledby="preview-pane-title">
			<div class="pane-heading">
				<div>
					<p class="pane-kicker">Canvas</p>
					<h2 id="preview-pane-title">Preview</h2>
				</div>
				<span class="pane-badge">Selectable SVG surface</span>
			</div>

			<div class="preview-surface">
				<div class="preview-grid">
					{#if previewReady}
						<div
							class="preview-art"
							aria-label="Interactive SVG preview"
							{@attach previewAttachment}
						></div>
					{:else}
						<div class="preview-empty">
							<p class="preview-label">Awaiting SVG input</p>
							<h3>Sanitized preview will mount here</h3>
							<p>
								The central canvas only renders SVG after sanitization and parsing succeed. Invalid
								imports leave source intact but keep the preview disabled.
							</p>
						</div>
					{/if}
				</div>
			</div>

			<section class="info-card" aria-labelledby="preview-notes-title">
				<h3 id="preview-notes-title">Preview notes</h3>
				<ul class="compact-list">
					{#each previewNotes as note (note)}
						<li>{note}</li>
					{/each}
				</ul>
			</section>

			<section class="info-card" aria-labelledby="next-slices-title">
				<h3 id="next-slices-title">Upcoming slices</h3>
				<ul class="compact-list">
					{#each upcomingSlices as item (item)}
						<li>{item}</li>
					{/each}
				</ul>
			</section>
		</section>

		<section class="pane" aria-labelledby="inspector-pane-title">
			<div class="pane-heading">
				<div>
					<p class="pane-kicker">Inspector</p>
					<h2 id="inspector-pane-title">Selection and output</h2>
				</div>

				<div class="metric-row">
					{#each outputMetrics as metric (metric.label)}
						<div class="metric">
							<span>{metric.label}</span>
							<strong>{metric.value}</strong>
						</div>
					{/each}
				</div>
			</div>

			<section class="info-card stack-gap" aria-labelledby="selection-title">
				<div class="card-header">
					<h3 id="selection-title">Selection</h3>
					<span class="subtle-chip">{session.selection ? session.selection.kind : 'None'}</span>
				</div>
				<p>
					{#if session.selection}
						{session.selection.label}
					{:else}
						Click a supported shape in the preview to inspect its authored attributes and quick
						metrics.
					{/if}
				</p>
				<dl class="detail-grid">
					<div>
						<dt>Working document</dt>
						<dd>
							{session.workingDocument ? `${session.workingDocument.shapeCount} shapes` : 'Idle'}
						</dd>
					</div>
					<div>
						<dt>Last import</dt>
						<dd>{importLabel}</dd>
					</div>
					<div>
						<dt>Imported file</dt>
						<dd>{session.importedFileName ?? 'Clipboard / drop text'}</dd>
					</div>
					<div>
						<dt>Warnings</dt>
						<dd>{warningCount}</dd>
					</div>
				</dl>
				{#if session.selection}
					<div class="inspector-block">
						<h4>Metrics</h4>
						<ul class="compact-list">
							{#each session.selection.metrics as metric (metric.label)}
								<li>{metric.label}: {metric.value}</li>
							{/each}
						</ul>
					</div>

					<div class="inspector-block">
						<h4>Overlay mode</h4>
						<p class="inspector-note">
							{#if session.selection.kind === 'path'}
								Path inspection is read-only in phase one. Metrics stay available, but no preview
								handles are rendered.
							{:else}
								Preview overlays stay active while the transform draft is baked into the separate
								Output pane.
							{/if}
						</p>
					</div>

					<div class="inspector-block">
						<h4>Attributes</h4>
						<ul class="compact-list">
							{#each session.selection.attributes as attribute (attribute.name)}
								<li>{attribute.name}="{attribute.value}"</li>
							{/each}
						</ul>
					</div>
				{/if}
			</section>

			<section class="info-card stack-gap" aria-labelledby="transform-title">
				<div class="card-header">
					<h3 id="transform-title">Transform draft</h3>
					<span class="subtle-chip">{canPromoteOutput ? 'Bake ready' : 'Review warnings'}</span>
				</div>
				<p class="inspector-note">
					Adjust the selected shape in SVG space. The preview updates immediately, while Output
					remains a separate baked result until promotion.
				</p>

				<div class="mode-row" role="tablist" aria-label="Transform mode">
					<button
						type="button"
						class:mode-active={session.transformDraft.mode === 'translate'}
						onclick={() => setTransformMode('translate')}>Translate</button
					>
					<button
						type="button"
						class:mode-active={session.transformDraft.mode === 'rotate'}
						onclick={() => setTransformMode('rotate')}>Rotate</button
					>
					<button
						type="button"
						class:mode-active={session.transformDraft.mode === 'scale'}
						onclick={() => setTransformMode('scale')}>Scale</button
					>
				</div>

				<div class="transform-grid">
					<label class="field">
						<span>Translate X</span>
						<input
							type="number"
							step="1"
							value={session.transformDraft.translateX}
							oninput={(event) => handleTransformNumberInput('translateX', 'translate', event)}
						/>
					</label>
					<label class="field">
						<span>Translate Y</span>
						<input
							type="number"
							step="1"
							value={session.transformDraft.translateY}
							oninput={(event) => handleTransformNumberInput('translateY', 'translate', event)}
						/>
					</label>
					<label class="field">
						<span>Rotate</span>
						<input
							type="number"
							step="1"
							value={session.transformDraft.rotate}
							oninput={(event) => handleTransformNumberInput('rotate', 'rotate', event)}
						/>
					</label>
					<label class="field">
						<span>Scale X</span>
						<input
							type="number"
							step="0.1"
							value={session.transformDraft.scaleX}
							oninput={(event) => handleTransformNumberInput('scaleX', 'scale', event)}
						/>
					</label>
					<label class="field">
						<span>Scale Y</span>
						<input
							type="number"
							step="0.1"
							value={session.transformDraft.scaleY}
							oninput={(event) => handleTransformNumberInput('scaleY', 'scale', event)}
						/>
					</label>
				</div>

				<div class="button-row compact-actions">
					<button type="button" onclick={handleResetDraft}>Reset draft</button>
				</div>
			</section>

			<section class="info-card stack-gap" aria-labelledby="warning-title">
				<div class="card-header">
					<h3 id="warning-title">Warnings</h3>
					<span class="subtle-chip">Untrusted by default</span>
				</div>
				<ul class="warning-list">
					{#each session.warnings as warning (warning.code)}
						<li class:warning-item={warning.level !== 'info'}>
							<strong>{warning.code}</strong>
							<span>{warning.message}</span>
						</li>
					{/each}
				</ul>
			</section>

			<label class="editor-block">
				<span>Generated output</span>
				<textarea rows="18" readonly aria-label="Generated SVG output"
					>{session.generatedOutput}</textarea
				>
			</label>

			<div class="button-row">
				<button type="button" disabled={!canPromoteOutput} onclick={handlePromoteOutput}>
					Promote output to source
				</button>
				<button type="button" disabled={!session.generatedOutput} onclick={handleCopyOutput}>
					Copy output
				</button>
			</div>
		</section>
	</main>
</div>
