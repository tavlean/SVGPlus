<script lang="ts">
	import { browser } from '$app/environment';
	import { onMount } from 'svelte';
	import {
		compareNodeMetrics,
		summarizeBakeReadiness,
		summarizeTransformStack
	} from '$lib/svg/compare';
	import { cleanupSvgMarkup } from '$lib/svg/cleanup';
	import { translateSelectedNodeMarkup } from '$lib/svg/edit';
	import {
		createPersistedSessionSnapshot,
		parsePersistedSession,
		SVGPLUS_SESSION_STORAGE_KEY
	} from '$lib/session/persistence';
	import {
		appendWarning,
		applyImportedSvg,
		applyWorkingDocument,
		replaceTransformDraft,
		resetSessionShell,
		resetTransformDraft,
		setCleanupMode,
		setCleanupReport,
		selectWorkingNode,
		setGeneratedOutput,
		setOutputWarnings,
		setTransformMode,
		updateTransformDraft,
		session
	} from '$lib/session/debugger-session.svelte';
	import { saveSvgFile } from '$lib/svg/files';
	import { inspectSelectedNodeFromMarkup, inspectSvgDocument } from '$lib/svg/inspect';
	import { materializeOutput } from '$lib/svg/output';
	import { svgPreviewAttachment } from '$lib/svg/preview';
	import { sanitizeSvgSource } from '$lib/svg/sanitize';
	import type { ImportMethod } from '$lib/svg/types';

	type PaneMetric = {
		label: string;
		value: string;
	};

	const milestoneHighlights = [
		'Local session restore keeps source, working model, selection, and cleanup mode in sync.',
		'Source and Output can now be saved directly with File System Access when the browser allows it.',
		'The final review guide maps every branch and worktree so each phase can be reopened quickly.'
	];

	const upcomingSlices = [
		'The planned roadmap is complete in this branch; later expansion can layer desktop packaging on top.'
	];

	const previewNotes = [
		'The preview remains the canonical working surface while the restored session state rehydrates around it.',
		'Output still stays separately promotable even when the session is resumed from local storage.',
		'Path nodes remain inspect-only, and unsupported bake cases continue to warn instead of guessing.'
	];

	let isDropActive = $state(false);
	let nudgeStep = $state(4);
	let persistenceReady = $state(false);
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
	let transformedSelection = $derived.by(() => {
		if (!browser || !session.selection?.id || !previewMarkup) {
			return null;
		}

		return inspectSelectedNodeFromMarkup(previewMarkup, session.selection.id, window);
	});
	let metricComparisons = $derived(
		session.selection && transformedSelection
			? compareNodeMetrics(session.selection.metrics, transformedSelection.metrics)
			: []
	);
	let transformStack = $derived(summarizeTransformStack(session.transformDraft));
	let cleanupActive = $derived(session.cleanupMode === 'normalize');
	let bakeReadiness = $derived(
		summarizeBakeReadiness({
			transformDirty,
			selectedLabel: session.selection?.label ?? null,
			warnings: materialized.warnings
		})
	);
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
			onSelect: (nodeId) => handleSelection(nodeId),
			onTranslateSelection: (deltaX, deltaY) => handlePreviewTranslate(deltaX, deltaY)
		})
	);

	onMount(() => {
		const snapshot = parsePersistedSession(
			window.localStorage.getItem(SVGPLUS_SESSION_STORAGE_KEY)
		);

		if (!snapshot) {
			persistenceReady = true;
			return;
		}

		const sanitized = sanitizeSvgSource(snapshot.rawSource, window);
		applyImportedSvg({
			method: snapshot.lastImportMethod,
			fileName: snapshot.importedFileName,
			...sanitized
		});

		const restoredDocument =
			inspectSvgDocument(snapshot.workingMarkup, window) ??
			inspectSvgDocument(sanitized.sanitizedSource, window);
		applyWorkingDocument(restoredDocument);
		setCleanupMode(snapshot.cleanupMode);
		replaceTransformDraft(snapshot.transformDraft);

		if (snapshot.selectedId) {
			selectWorkingNode(snapshot.selectedId);
		}

		syncMaterializedState();
		persistenceReady = true;
	});

	$effect(() => {
		if (!browser || !persistenceReady) {
			return;
		}

		const snapshot = createPersistedSessionSnapshot({
			rawSource: session.rawSource,
			workingDocument: session.workingDocument,
			importedFileName: session.importedFileName,
			lastImportMethod: session.lastImportMethod,
			selection: session.selection,
			transformDraft: session.transformDraft,
			cleanupMode: session.cleanupMode
		});

		if (!snapshot) {
			window.localStorage.removeItem(SVGPLUS_SESSION_STORAGE_KEY);
			return;
		}

		window.localStorage.setItem(SVGPLUS_SESSION_STORAGE_KEY, JSON.stringify(snapshot));
	});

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

	function handleSelectNodeButton(nodeId: string) {
		handleSelection(nodeId);
	}

	function handlePreviewTranslate(deltaX: number, deltaY: number) {
		if (!browser || !session.selection?.id || !session.workingDocument) {
			return;
		}

		const selectedId = session.selection.id;
		const nextMarkup = translateSelectedNodeMarkup({
			annotatedSource: session.workingDocument.annotatedSvgSource,
			selectedId,
			deltaX,
			deltaY,
			domWindow: window
		});

		if (!nextMarkup) {
			return;
		}

		const nextDocument = inspectSvgDocument(nextMarkup, window);
		if (!nextDocument) {
			return;
		}

		applyWorkingDocument(nextDocument);
		selectWorkingNode(selectedId);
		syncMaterializedState();
	}

	function handleNudgeSelection(deltaX: number, deltaY: number) {
		handlePreviewTranslate(deltaX, deltaY);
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
			setCleanupReport([]);
			setOutputWarnings([]);
			return;
		}

		const next = materializeOutput({
			annotatedSource: session.workingDocument.annotatedSvgSource,
			selectedId: session.selection?.id ?? null,
			draft: session.transformDraft,
			domWindow: window
		});
		if (session.cleanupMode === 'normalize') {
			const cleaned = cleanupSvgMarkup(next.outputMarkup, window);
			setGeneratedOutput(cleaned.markup);
			setCleanupReport(cleaned.steps);
		} else {
			setGeneratedOutput(next.outputMarkup);
			setCleanupReport([]);
		}
		setOutputWarnings(next.warnings);
	}

	function handleToggleCleanupMode() {
		setCleanupMode(session.cleanupMode === 'normalize' ? 'off' : 'normalize');
		syncMaterializedState();
	}

	function buildSuggestedName(kind: 'source' | 'output') {
		const base =
			session.importedFileName?.replace(/\.svg$/i, '') ||
			(session.selection?.label ?? 'svgplus-session')
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, '-')
				.replace(/^-+|-+$/g, '') ||
			'svgplus-session';

		return `${base}-${kind}.svg`;
	}

	function isEditableTarget(target: EventTarget | null) {
		return (
			target instanceof HTMLInputElement ||
			target instanceof HTMLTextAreaElement ||
			target instanceof HTMLButtonElement ||
			(target instanceof HTMLElement && target.isContentEditable)
		);
	}

	function stepSelection(direction: 1 | -1) {
		const nodes = session.workingDocument?.nodes ?? [];
		if (nodes.length === 0) {
			return;
		}

		const currentIndex = session.selection
			? nodes.findIndex((node) => node.id === session.selection?.id)
			: -1;
		const nextIndex =
			currentIndex === -1
				? direction === 1
					? 0
					: nodes.length - 1
				: (currentIndex + direction + nodes.length) % nodes.length;

		handleSelection(nodes[nextIndex].id);
	}

	function handleDocumentKeydown(event: KeyboardEvent) {
		if (isEditableTarget(event.target)) {
			return;
		}

		if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
			event.preventDefault();
			stepSelection(1);
			return;
		}

		if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
			event.preventDefault();
			stepSelection(-1);
			return;
		}

		if (event.key === 'Escape') {
			event.preventDefault();
			handleSelection(null);
			return;
		}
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

	async function handleSaveOutput() {
		if (!browser || !session.generatedOutput) {
			return;
		}

		try {
			await saveSvgFile({
				contents: session.generatedOutput,
				suggestedName: buildSuggestedName('output'),
				domWindow: window
			});
		} catch {
			noteActionFailure(
				'SAVE_OUTPUT_FAILED',
				'Output save failed because the browser blocked file access or the save dialog was cancelled.'
			);
		}
	}

	async function handleSaveSource() {
		if (!browser || !session.rawSource) {
			return;
		}

		try {
			await saveSvgFile({
				contents: session.rawSource,
				suggestedName: buildSuggestedName('source'),
				domWindow: window
			});
		} catch {
			noteActionFailure(
				'SAVE_SOURCE_FAILED',
				'Source save failed because the browser blocked file access or the save dialog was cancelled.'
			);
		}
	}

	function handleClearSavedSession() {
		if (!browser) {
			return;
		}

		window.localStorage.removeItem(SVGPLUS_SESSION_STORAGE_KEY);
		resetSessionShell();
		syncMaterializedState();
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

<svelte:document onpaste={handleDocumentPaste} onkeydown={handleDocumentKeydown} />

<div class="workspace">
	<header class="app-header">
		<div>
			<p class="eyebrow">Phase 5 / Complete</p>
			<h1>SVGPlus session persistence</h1>
			<p class="lede">
				Phase five closes the roadmap with local session restore, direct source and output export,
				and a review guide that keeps every checkpoint easy to reopen.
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

			<section class="info-card stack-gap" aria-labelledby="persistence-title">
				<div class="card-header">
					<h3 id="persistence-title">Session persistence</h3>
					<span class="subtle-chip">{persistenceReady ? 'Ready' : 'Restoring'}</span>
				</div>
				<p>
					The current source, working markup, selection, cleanup mode, and transform draft are
					restored from this browser automatically.
				</p>
				<div class="button-row compact-actions">
					<button type="button" disabled={!session.rawSource} onclick={handleSaveSource}>
						Save source
					</button>
					<button
						type="button"
						disabled={!session.rawSource && !session.workingDocument}
						onclick={handleClearSavedSession}
					>
						Clear saved session
					</button>
				</div>
			</section>

			<section class="info-card stack-gap" aria-labelledby="checkpoint-guide-title">
				<h3 id="checkpoint-guide-title">Checkpoint guide</h3>
				<p>
					Review branches and worktrees are listed in
					<code>reference/checkpoints-by-codex.md</code> so each milestone snapshot can be opened locally
					without guesswork.
				</p>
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

					{#if transformedSelection}
						<div
							class="inspector-block"
							role="region"
							aria-labelledby="coordinate-comparison-title"
						>
							<h4 id="coordinate-comparison-title">Coordinate comparison</h4>
							<div class="comparison-grid">
								<div>
									<h5>Authored</h5>
									<ul class="compact-list">
										{#each session.selection.metrics as metric (metric.label)}
											<li>{metric.label}: {metric.value}</li>
										{/each}
									</ul>
								</div>
								<div>
									<h5>Current preview</h5>
									<ul class="compact-list">
										{#each transformedSelection.metrics as metric (metric.label)}
											<li>{metric.label}: {metric.value}</li>
										{/each}
									</ul>
								</div>
								<div>
									<h5>Delta</h5>
									<ul class="compact-list">
										{#each metricComparisons as metric (metric.label)}
											<li>
												{metric.label}:
												{#if metric.delta !== null}
													{metric.delta}
												{:else if metric.changed}
													changed
												{:else}
													unchanged
												{/if}
											</li>
										{/each}
									</ul>
								</div>
							</div>
						</div>
					{/if}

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

				<div class="inspector-block">
					<h4>Nodes</h4>
					<div class="node-list" role="list" aria-label="Inspectable nodes">
						{#if session.workingDocument?.nodes.length}
							{#each session.workingDocument.nodes as node (node.id)}
								<button
									type="button"
									class:node-active={session.selection?.id === node.id}
									class="node-chip"
									aria-pressed={session.selection?.id === node.id}
									onclick={() => handleSelectNodeButton(node.id)}
								>
									<span>{node.label}</span>
									<strong>{node.kind}</strong>
								</button>
							{/each}
						{:else}
							<p class="inspector-note">Import SVG to populate the supported-node list.</p>
						{/if}
					</div>
				</div>
			</section>

			<section class="info-card stack-gap" aria-labelledby="transform-title">
				<div class="card-header">
					<h3 id="transform-title">Transform draft</h3>
					<span class="subtle-chip">{bakeReadiness.label}</span>
				</div>
				<p class="inspector-note">
					Adjust the selected shape in SVG space. The preview updates immediately, while Output
					remains a separate baked result until promotion.
				</p>
				<div class="readiness-panel" data-state={bakeReadiness.status}>
					<strong>{bakeReadiness.label}</strong>
					<p>{bakeReadiness.detail}</p>
				</div>
				<div class="inspector-block stack-panel">
					<h4>Transform stack</h4>
					<ul class="stack-list">
						{#each transformStack as operation (operation.label)}
							<li>
								<div>
									<strong>{operation.label}</strong>
									<span>{operation.value}</span>
								</div>
								<p>{operation.detail}</p>
							</li>
						{/each}
					</ul>
				</div>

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

			<section class="info-card stack-gap" aria-labelledby="edit-title">
				<div class="card-header">
					<h3 id="edit-title">Edit controls</h3>
					<span class="subtle-chip"
						>{session.selection?.kind === 'path' ? 'Inspect only' : 'Working model'}</span
					>
				</div>
				<p class="inspector-note">
					Use nudges to reposition the selected simple shape in SVG space without mutating the
					imported Source text.
				</p>
				<label class="field">
					<span>Nudge step</span>
					<input type="number" min="1" step="1" bind:value={nudgeStep} />
				</label>
				<div class="button-row compact-actions">
					<button
						type="button"
						disabled={!session.selection || session.selection.kind === 'path'}
						onclick={() => handleNudgeSelection(0, -nudgeStep)}
					>
						Nudge up
					</button>
					<button
						type="button"
						disabled={!session.selection || session.selection.kind === 'path'}
						onclick={() => handleNudgeSelection(-nudgeStep, 0)}
					>
						Nudge left
					</button>
					<button
						type="button"
						disabled={!session.selection || session.selection.kind === 'path'}
						onclick={() => handleNudgeSelection(nudgeStep, 0)}
					>
						Nudge right
					</button>
					<button
						type="button"
						disabled={!session.selection || session.selection.kind === 'path'}
						onclick={() => handleNudgeSelection(0, nudgeStep)}
					>
						Nudge down
					</button>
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

			<section class="info-card stack-gap" aria-labelledby="cleanup-title">
				<div class="card-header">
					<h3 id="cleanup-title">Cleanup pass</h3>
					<span class="subtle-chip">{cleanupActive ? 'Normalization on' : 'Normalization off'}</span
					>
				</div>
				<p class="inspector-note">
					When enabled, Output is regenerated through deterministic cleanup before you copy or
					promote it.
				</p>
				<div class="button-row compact-actions">
					<button type="button" onclick={handleToggleCleanupMode}>
						{cleanupActive ? 'Disable cleanup pass' : 'Enable cleanup pass'}
					</button>
				</div>
				{#if session.cleanupReport.length > 0}
					<ul class="compact-list">
						{#each session.cleanupReport as step (step)}
							<li>{step}</li>
						{/each}
					</ul>
				{:else}
					<p class="inspector-note">
						Cleanup report will appear once normalization changes Output.
					</p>
				{/if}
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
				<button type="button" disabled={!session.generatedOutput} onclick={handleSaveOutput}>
					Save output
				</button>
				<button type="button" disabled={!session.generatedOutput} onclick={handleCopyOutput}>
					Copy output
				</button>
			</div>
		</section>
	</main>
</div>
