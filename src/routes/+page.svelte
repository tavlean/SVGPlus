<script lang="ts">
	import { appendWarning, applyImportedSvg, session } from '$lib/session/debugger-session.svelte';
	import { sanitizeSvgSource } from '$lib/svg/sanitize';
	import type { ImportMethod } from '$lib/svg/types';

	type PaneMetric = {
		label: string;
		value: string;
	};

	const milestoneHighlights = [
		'Paste, drop, and file input now feed the same sanitization pipeline.',
		'Preview renders sanitized SVG markup instead of the raw source.',
		'Warnings explain when risky content was removed or import failed.'
	];

	const upcomingSlices = [
		'Preview parsing and inspector selection loop',
		'Geometry overlays, transform controls, and canonical output'
	];

	const previewNotes = [
		'Preview always renders the sanitized SVG, never the raw imported text.',
		'World-space overlays for simple shapes arrive in milestone 4.',
		'Path nodes stay inspect-only throughout phase one.'
	];

	let isDropActive = $state(false);
	let warningCount = $derived(session.warnings.length);
	let sourceLength = $derived(session.rawSource.length);
	let outputLength = $derived(session.generatedOutput.length);
	let previewReady = $derived(session.sanitizedSource.length > 0);
	let previewImageSource = $derived(
		previewReady
			? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(session.sanitizedSource)}`
			: ''
	);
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
		{ label: 'Preview', value: previewReady ? 'Ready' : 'Empty' }
	] satisfies PaneMetric[]);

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
			<p class="eyebrow">Phase 1 / Milestone 2</p>
			<h1>SVGPlus import and sanitization</h1>
			<p class="lede">
				Untrusted SVG now flows through paste, drop, and file import into a DOMPurify-backed safe
				preview while preserving the original source text unchanged.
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
				<span>Safety</span>
				<strong>DOMPurify</strong>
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
						file. Every path runs through the same sanitization pipeline.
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
					Source remains as imported text. Preview always uses the sanitized version shown in the
					center pane.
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
				<span class="pane-badge">Sanitized render target</span>
			</div>

			<div class="preview-surface">
				<div class="preview-grid">
					{#if previewReady}
						<div class="preview-art">
							<img class="preview-image" src={previewImageSource} alt="Sanitized SVG preview" />
						</div>
					{:else}
						<div class="preview-empty">
							<p class="preview-label">Awaiting SVG input</p>
							<h3>Sanitized preview will mount here</h3>
							<p>
								The central canvas only renders SVG after sanitization succeeds. Invalid imports
								leave source intact but keep the preview disabled.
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
						No node selected yet. The preview-to-inspector loop arrives in milestone 3.
					{/if}
				</p>
				<dl class="detail-grid">
					<div>
						<dt>Working document</dt>
						<dd>{session.workingDocument ? 'Parsed' : 'Idle'}</dd>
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
