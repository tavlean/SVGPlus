<script lang="ts">
	import {
		appendWarning,
		applyImportedSvg,
		applyWorkingDocument,
		selectWorkingNode,
		session
	} from '$lib/session/debugger-session.svelte';
	import { inspectSvgDocument } from '$lib/svg/inspect';
	import { svgPreviewAttachment } from '$lib/svg/preview';
	import { sanitizeSvgSource } from '$lib/svg/sanitize';
	import type { ImportMethod } from '$lib/svg/types';

	type PaneMetric = {
		label: string;
		value: string;
	};

	const milestoneHighlights = [
		'Selected simple shapes now render world-space overlays directly in the preview.',
		'Polygon and polyline points are indexed and edge lengths are labeled in place.',
		'Path nodes remain inspect-only, with metrics in the inspector and no edit handles.'
	];

	const upcomingSlices = ['Geometry overlays, transform controls, and canonical output'];

	const previewNotes = [
		'Overlays are drawn in SVG space after the sanitized document is mounted.',
		'Simple shapes show geometry hints without mutating the imported source.',
		'Path nodes stay inspect-only throughout phase one.'
	];

	let isDropActive = $state(false);
	let warningCount = $derived(session.warnings.length);
	let sourceLength = $derived(session.rawSource.length);
	let outputLength = $derived(session.generatedOutput.length);
	let previewReady = $derived(session.workingDocument !== null);
	let previewMarkup = $derived(session.workingDocument?.annotatedSvgSource ?? '');
	let importLabel = $derived(
		session.lastImportMethod === 'idle'
			? 'Waiting'
			: session.lastImportMethod[0].toUpperCase() + session.lastImportMethod.slice(1)
	);
	let sourceMetrics = $derived([
		{ label: 'Source chars', value: sourceLength.toLocaleString() },
		{ label: 'Import', value: importLabel }
	] satisfies PaneMetric[]);
	let outputMetrics = $derived([
		{ label: 'Output chars', value: outputLength.toLocaleString() },
		{ label: 'Preview', value: previewReady ? 'Interactive' : 'Empty' }
	] satisfies PaneMetric[]);
	let previewAttachment = $derived(
		svgPreviewAttachment({
			markup: previewMarkup,
			selectedId: session.selection?.id ?? null,
			onSelect: (nodeId) => selectWorkingNode(nodeId)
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
			<p class="eyebrow">Phase 1 / Milestone 4</p>
			<h1>SVGPlus geometry overlays</h1>
			<p class="lede">
				Selected shapes now project lightweight debug overlays into the preview so points, segments,
				radii, and bounding boxes can be inspected in the same SVG space as the artwork.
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
								Preview overlays are shown in SVG space for the active shape and update on
								reselection.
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
				<button type="button" disabled>Promote output to source</button>
				<button type="button" disabled>Copy output</button>
			</div>
		</section>
	</main>
</div>
