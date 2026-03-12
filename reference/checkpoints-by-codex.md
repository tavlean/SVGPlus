# SVGPlus Checkpoint Guide

This repo is being delivered as reviewable checkpoints rather than one long-moving branch. Each milestone lives in its own `code/...` branch and worktree so you can open, run, and compare them independently.

## Current phase-one checkpoints

| Milestone | Branch                   | Worktree                                      | Commit    |
| --------- | ------------------------ | --------------------------------------------- | --------- |
| 1         | `code/svgplus-phase1`    | `/Users/tav/.codex/worktrees/be67/SVGPlus`    | `3bd9e21` |
| 2         | `code/svgplus-phase1-m2` | `/Users/tav/.codex/worktrees/be67/SVGPlus-m2` | `2d9ca02` |
| 3         | `code/svgplus-phase1-m3` | `/Users/tav/.codex/worktrees/be67/SVGPlus-m3` | `993621d` |
| 4         | `code/svgplus-phase1-m4` | `/Users/tav/.codex/worktrees/be67/SVGPlus-m4` | `8497f68` |
| 5         | `code/svgplus-phase1-m5` | `/Users/tav/.codex/worktrees/be67/SVGPlus-m5` | `bcd5fe2` |
| 6         | `code/svgplus-phase1-m6` | `/Users/tav/.codex/worktrees/be67/SVGPlus-m6` | `7b0e17d` |

## Current phase-two checkpoints

| Slice    | Branch                | Worktree                                          | Commit    |
| -------- | --------------------- | ------------------------------------------------- | --------- |
| 1        | `code/svgplus-phase2` | `/Users/tav/.codex/worktrees/be67/SVGPlus-phase2` | `60906d6` |
| 2        | `code/svgplus-phase2` | `/Users/tav/.codex/worktrees/be67/SVGPlus-phase2` | `25fd7c9` |
| Complete | `code/svgplus-phase2` | `/Users/tav/.codex/worktrees/be67/SVGPlus-phase2` | `8e1fb77` |

## Current phase-three checkpoints

| Slice    | Branch                | Worktree                                          | Commit    |
| -------- | --------------------- | ------------------------------------------------- | --------- |
| 1        | `code/svgplus-phase3` | `/Users/tav/.codex/worktrees/be67/SVGPlus-phase3` | `38f31cd` |
| Complete | `code/svgplus-phase3` | `/Users/tav/.codex/worktrees/be67/SVGPlus-phase3` | `0b3758e` |

## Current phase-four checkpoints

| Slice    | Branch                | Worktree                                          | Commit    |
| -------- | --------------------- | ------------------------------------------------- | --------- |
| 1        | `code/svgplus-phase4` | `/Users/tav/.codex/worktrees/be67/SVGPlus-phase4` | `6c05dc6` |
| Complete | `code/svgplus-phase4` | `/Users/tav/.codex/worktrees/be67/SVGPlus-phase4` | in flight |

## Running a checkpoint

From the checkpoint worktree you want to inspect:

```bash
npm install
npm run dev -- --host 127.0.0.1 --port 4173
```

Then open [http://127.0.0.1:4173](http://127.0.0.1:4173).

If you want the verification pass instead of interactive review:

```bash
npm run check
npm run lint
npm run test:unit
npm run test:e2e
```

## What to review where

- `code/svgplus-phase1`: baseline shell and layout.
- `code/svgplus-phase1-m2`: import, sanitization, and safe preview.
- `code/svgplus-phase1-m3`: preview selection wired to the inspector.
- `code/svgplus-phase1-m4`: geometry overlays for simple shapes.
- `code/svgplus-phase1-m5`: transform baking loop, separate Output, and explicit promotion.
- `code/svgplus-phase1-m6`: accessibility and stabilization pass.
- `code/svgplus-phase2`: coordinate comparison, transform stack visibility, and bake-readiness debugging.
- `code/svgplus-phase3`: deterministic cleanup pass and output normalization report.
- `code/svgplus-phase4`: builder-style move controls for supported shapes.

## Next branch progression

The stabilized phase-one checkpoint is the handoff base for the next implementation branch, which should start on a separate worktree following the same pattern:

- final phase-one branch/worktree remains reviewable
- `code/svgplus-phase2` starts richer transform and coordinate debugging
- `code/svgplus-phase3` adds cleanup and canonicalization helpers
- `code/svgplus-phase4` adds editor-style working-model controls
- later phases continue the same milestone-branch pattern
