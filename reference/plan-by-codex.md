# SVGPlus plan by Codex

## Product vision

SVGPlus is a debugger-first SVG workspace for importing untrusted SVG, sanitizing it, inspecting geometry in world coordinates, applying controlled transforms, and generating canonical output without mutating the original source unless the user explicitly promotes it.

Phase one is intentionally narrow:

- web only
- debugger-first, not builder-first
- simple-shape overlays and inspection
- path inspection without direct editing
- no persistence, auth, sync, or project system

The end state for phase one is a compact internal-tool-quality product with a fast three-pane workflow:

- `Source` on the left
- live preview and overlays in the center
- inspector plus `Output` on the right

## Architecture principles

1. Treat imported SVG as untrusted input by default.
2. Keep parsing, geometry, transform baking, and serialization in pure TypeScript modules under `src/lib/svg`.
3. Keep UI session state in `.svelte.ts` modules using Svelte 5 runes.
4. Preserve the distinction between imported `Source` and generated `Output`.
5. Disable operations when fidelity is not reliable, and surface a warning instead of guessing.
6. Prefer deterministic transforms and serialization over clever but opaque mutations.

## Session model

The phase-one session model centers on:

- `rawSource`
- `sanitizedSource`
- `workingDocument`
- `generatedOutput`
- `selection`
- `transformDraft`
- `warnings`

Expected rune usage:

- `$state` for mutable session state
- `$derived` for computed metadata, geometry summaries, and selection summaries
- `$effect` only for editor synchronization, DOM observers, and similar true side effects

## Design direction

The interface should feel like a serious inspection tool:

- restrained light theme
- neutral surfaces with crisp dividers
- compact spacing and information density
- strong typography without marketing-page decoration
- subtle motion only for focus, orientation, or pane changes

Design anti-goals:

- no Tailwind dependency in phase one
- no flashy gradients or dashboard tropes
- no oversized cards or sparse marketing-style layouts
- no dark mode as the primary milestone-one concern

## Dependency choices

Phase one stack:

- SvelteKit
- Svelte 5
- TypeScript
- `@sveltejs/adapter-static`
- CodeMirror 6
- DOMPurify
- `svg-pathdata`
- Vitest
- Playwright

Styling:

- plain CSS with scoped component styles
- minimal shared theme layer in route/global CSS

## Phase roadmap

### Phase 1

Debugger MVP:

- import untrusted SVG
- sanitize before render
- inspect simple shapes and paths
- select nodes in preview
- show metadata and computed geometry
- apply rotate, translate, and scale
- generate output separately from source

### Phase 2

Richer transform and coordinate debugging:

- transform stack visibility
- authored versus computed coordinate comparisons
- deeper warnings around unsupported bake cases

### Phase 3

Simplification and cleanup workflows:

- canonicalization helpers
- cleanup passes
- safer transform baking and output normalization

### Phase 4

True builder/editor interactions:

- direct-manipulation editing
- deeper handle systems
- richer node editing beyond debugger mode

### Phase 5

Desktop packaging and persistence:

- Tauri packaging exploration
- local session persistence
- file-open/save workflow hardening

## Git and worktree delivery model

Delivery rules:

- primary work starts on a branch with the `code/` prefix
- each milestone becomes a working, reviewable, locally verified commit
- each phase ends with a final completion commit
- the next phase starts on a new `code/...` branch in a separate worktree

Suggested progression:

- `code/svgplus-phase1`
- `code/svgplus-phase2`
- `code/svgplus-phase3`
- `code/svgplus-phase4`
- `code/svgplus-phase5`

This keeps each finished phase stable for review, fixes, or release while later work continues independently.

## Required Svelte MCP workflow

Implementation rules:

- use `list-sections` before architecture-level Svelte work
- use `get-documentation` for the relevant Svelte 5 and SvelteKit sections before implementation choices are finalized
- use Svelte docs as the source of truth for runes, `.svelte.ts` modules, page options, testing, and accessibility
- run `svelte-autofixer` on every `.svelte` file and relevant `.svelte.ts` module before declaring the slice complete
- use web research only for non-Svelte dependencies or browser APIs that are not covered by Svelte docs

## Acceptance bar for phase one

Phase one is complete when the debugger loop is usable end to end:

- import works through paste, drop, and file input
- sanitization prevents active content from reaching preview
- preview selection updates the inspector
- supported simple shapes show accurate overlays
- transforms update generated output without mutating source
- explicit promotion from output to source works
- warnings clearly explain unsupported or unsafe cases
