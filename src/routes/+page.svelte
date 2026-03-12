<script lang="ts">
	import { session } from '$lib/session/debugger-session.svelte';

	type PaneMetric = {
		label: string;
		value: string;
	};

	const shellMilestones = [
		'Static SvelteKit baseline with root prerendering',
		'Three-pane debugger shell with dense product UI',
		'Session model skeleton for source, output, selection, and warnings'
	];

	const upcomingSlices = [
		'Import pipeline: paste, drop, file picker, and sanitization',
		'Preview parsing and inspector selection loop',
		'Geometry overlays, transform controls, and canonical output'
	];

	const previewNotes = [
		'Sanitized markup will render here once milestone 2 lands.',
		'World-space overlays for simple shapes arrive in milestone 4.',
		'Path nodes stay inspect-only throughout phase one.'
	];

	let warningCount = $derived(session.warnings.length);
	let sourceLength = $derived(session.rawSource.length);
	let outputLength = $derived(session.generatedOutput.length);
	let sourceMetrics = $derived([
		{ label: 'Source chars', value: sourceLength.toLocaleString() },
		{ label: 'Warnings', value: warningCount.toString() }
	] satisfies PaneMetric[]);
	let outputMetrics = $derived([
		{ label: 'Output chars', value: outputLength.toLocaleString() },
		{ label: 'Transforms', value: session.transformDraft.mode === 'idle' ? 'Idle' : 'Drafting' }
	] satisfies PaneMetric[]);
</script>

<svelte:head>
	<title>SVGPlus</title>
	<meta
		name="description"
		content="SVGPlus is a dense SVG debugger for inspecting source, preview geometry, and generated output."
	/>
</svelte:head>

<div class="workspace">
	<header class="app-header">
		<div>
			<p class="eyebrow">Phase 1 / Milestone 1</p>
			<h1>SVGPlus debugger shell</h1>
			<p class="lede">
				A dense SVG debugging workspace with separate source and output lanes, a preview canvas, and
				a session model ready for the import pipeline.
			</p>
		</div>

		<div class="header-status" aria-label="Application status">
			<div>
				<span>Status</span>
				<strong>Shell ready</strong>
			</div>
			<div>
				<span>Adapter</span>
				<strong>Static prerender</strong>
			</div>
			<div>
				<span>State model</span>
				<strong>Runes / .svelte.ts</strong>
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
						Paste, drop, and file-pick actions land in milestone 2. The shell already reserves their
						space.
					</p>
				</div>
				<div class="button-row">
					<button type="button">Paste SVG</button>
					<button type="button">Choose file</button>
				</div>
				<div class="dropzone" role="img" aria-label="SVG drop target placeholder">
					Drop zone reserved for untrusted SVG input
				</div>
			</div>

			<label class="editor-block">
				<span>Imported source</span>
				<textarea
					bind:value={session.rawSource}
					rows="18"
					placeholder="<svg viewBox='0 0 160 120'>..."
					spellcheck="false"
					aria-label="SVG source"
				></textarea>
			</label>

			<section class="info-card" aria-labelledby="current-slice-title">
				<h3 id="current-slice-title">Current milestone slice</h3>
				<ul class="compact-list">
					{#each shellMilestones as item (item)}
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
					<div class="preview-empty">
						<p class="preview-label">Awaiting SVG input</p>
						<h3>Sanitized preview will mount here</h3>
						<p>
							The central canvas is already sized for desktop inspection and collapses cleanly on
							mobile. Overlay layers will attach here in later milestones.
						</p>
					</div>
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
						<dt>Transform mode</dt>
						<dd>{session.transformDraft.mode}</dd>
					</div>
					<div>
						<dt>Selection id</dt>
						<dd>{session.selection?.id ?? 'Pending'}</dd>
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
