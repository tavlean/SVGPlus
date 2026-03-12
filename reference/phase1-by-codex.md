# SVGPlus phase 1 by Codex

## Milestone sequence

### Milestone 1: scaffold and shell

Deliverables:

- static SvelteKit baseline using `adapter-static`
- root `prerender = true`
- plain CSS theme primitives
- dense three-pane shell
- initial session model in `.svelte.ts`
- planning docs in `reference/`

Acceptance criteria:

- app boots cleanly
- desktop layout shows source, preview, and inspector/output panes
- mobile layout stacks without breaking primary content
- no Tailwind runtime styling dependency remains in the app shell

Required checks before commit:

- `npm run check`
- `npm run lint`
- `npm run test:unit`
- `npm run test:e2e` if a smoke test exists and local browser availability allows it

### Milestone 2: import and sanitization pipeline

Deliverables:

- paste, drop, and file import
- safe sanitization for imported SVG
- warnings surfaced in UI
- sanitized preview render

Acceptance criteria:

- malicious content is stripped or blocked before preview
- warnings explain what was removed or unsupported
- source editor reflects imported text while preview uses sanitized content

Required checks before commit:

- milestone 1 checks
- sanitization unit tests
- malicious SVG end-to-end scenario

### Milestone 3: preview rendering and selection

Deliverables:

- parse sanitized SVG into a working model
- node selection from preview
- inspector metadata for selected node

Acceptance criteria:

- click-to-select works for supported shapes
- inspector updates with node metadata and computed geometry summaries
- unsupported nodes are still accounted for and warned on

Required checks before commit:

- milestone 2 checks
- parser classification tests
- selection smoke test

### Milestone 4: overlays and read-only path inspection

Deliverables:

- overlays for `rect`, `polygon`, `polyline`, `line`, `circle`, and `ellipse`
- inspector-only path metrics

Acceptance criteria:

- overlays are aligned to SVG world coordinates
- overlay labels remain legible and non-destructive to inspection
- path inspection exposes useful metrics without edit handles

Required checks before commit:

- milestone 3 checks
- geometry utility tests
- overlay end-to-end scenarios for polygon and rect

### Milestone 5: transform controls and output generation

Deliverables:

- translate, rotate, and scale controls
- canonical output generation
- explicit `Promote output to source`

Acceptance criteria:

- source remains unchanged during visual edits
- output updates from the working model
- promotion is explicit and reversible through normal source editing
- risky bake operations are blocked with warnings

Required checks before commit:

- milestone 4 checks
- transform and serialization unit tests
- end-to-end rotation and promote-output scenarios

### Milestone 6: stabilization

Deliverables:

- accessibility pass
- keyboard behavior tightening
- warning polish
- broader unit and Playwright coverage
- final phase-one completion commit

Acceptance criteria:

- the main debugger path is demoable without known breakage
- accessibility issues found by Svelte or Playwright checks are resolved
- warnings are explicit for unsupported nodes and risky operations
- documentation reflects the final phase-one scope

Required checks before commit:

- full unit suite
- full Playwright suite
- `npm run build`

## Phase-one non-goals

Do not scope-creep phase one into:

- persistence
- auth or cloud sync
- project/file management beyond direct import and output copy/promote
- full path editing
- arbitrary SVG builder features
- desktop packaging
- collaborative workflows

## Commit discipline

Each milestone commit must:

- ship a usable vertical slice
- avoid knowingly breaking the main path
- include only minimal required refactor
- describe the visible capability in the commit message

Recommended milestone commit subjects:

- `Build phase-one debugger shell`
- `Add safe SVG import pipeline`
- `Connect preview selection to inspector`
- `Add simple-shape overlay inspection`
- `Generate output from transform drafts`
- `Stabilize phase-one debugger MVP`
