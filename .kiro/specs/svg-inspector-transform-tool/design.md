# Design Document: SVG Inspector & Transform Tool

## Overview

SVGPlus is a single-page SvelteKit application that provides a visual SVG inspection and transformation workflow. Users load SVGs via drag-and-drop or code paste, see annotated coordinate overlays on all shape geometry, select shapes to edit attributes, apply affine transforms (rotate/scale/translate), and bake those transforms into clean coordinate data.

The app uses a horizontal split-pane layout: a code editor on the left and an annotated SVG canvas on the right, with a slide-in properties panel. All state flows through Svelte 5 runes — `$state.raw` for the parsed SVG model, `$derived` for computed values, and `$effect` only for DOM sync. No external SVG parsing libraries are used.

### Key Design Decisions

1. **DOMParser for SVG parsing**: Use the browser's native `DOMParser` to parse SVG markup into a DOM tree, then walk it to build our typed data model. This avoids external dependencies and handles the full SVG spec.
2. **Custom path `d` parser**: A hand-written tokenizer/parser for SVG path commands. This gives us full control over error reporting and typed command objects.
3. **Immutable state replacement**: The parsed SVG data structure is replaced wholesale via `$state.raw` on each edit — never mutated in place. This makes reactivity predictable and diffing straightforward.
4. **Affine math as pure functions**: Transform operations are stateless functions operating on `[number, number]` points and `Matrix2D` (3x3 homogeneous) values. No classes, no mutation.
5. **Annotation overlays as SVG elements**: Coordinate labels are rendered as additional SVG `<text>` and `<rect>` elements in an overlay `<g>` layer on top of the user's SVG, keeping them in the same coordinate space.

## Architecture

```mermaid
graph TD
    subgraph UI Layer
        A[+page.svelte - App Shell]
        B[CodeEditor.svelte]
        C[SvgCanvas.svelte]
        D[PropertiesPanel.svelte]
        E[TransformControls.svelte]
        F[AnnotationOverlay.svelte]
        G[DropZone.svelte]
    end

    subgraph State Layer
        H[svgState.svelte.ts - Central Reactive State]
    end

    subgraph Logic Layer
        I[svg-parser.ts]
        J[path-parser.ts]
        K[path-printer.ts]
        L[transform-engine.ts]
        M[bake-transform.ts]
        N[annotation-utils.ts]
    end

    A --> B
    A --> C
    A --> D
    A --> E
    C --> F
    C --> G

    B <-->|svgSource| H
    C -->|selectedShapeId| H
    D <-->|attribute edits| H
    E -->|transform params| H

    H --> I
    I --> J
    I --> K
    H --> L
    H --> M
    F --> N
```

### Data Flow

1. **Input**: SVG markup enters via drag-and-drop (DropZone) or code paste (CodeEditor) → stored as `svgSource` string in state.
2. **Parse**: `svgSource` is parsed by `svg-parser.ts` (which delegates path `d` attributes to `path-parser.ts`) → produces `SvgDocument` model stored as `$state.raw`.
3. **Render**: `SvgCanvas` renders the SVG by injecting the parsed source into the DOM. `AnnotationOverlay` reads the `SvgDocument` model and renders coordinate labels.
4. **Select**: Clicking a shape sets `selectedShapeId` in state. `PropertiesPanel` derives the selected shape's attributes from the model.
5. **Edit**: Attribute changes in `PropertiesPanel` or source changes in `CodeEditor` produce a new `SvgDocument` (re-parse) → state replacement → canvas re-render.
6. **Transform**: `TransformControls` emits transform parameters. `transform-engine.ts` computes the matrix → applied as a `transform` attribute on the shape → annotations show transformed coordinates.
7. **Bake**: `bake-transform.ts` reads the shape's transform matrix, applies it to all geometry points, writes new coordinates, removes the `transform` attribute → new `SvgDocument` → full sync.

## Components and Interfaces

### UI Components

#### `+page.svelte` (App Shell)

The root layout component. Manages the horizontal split-pane between CodeEditor and SvgCanvas. Mounts PropertiesPanel and TransformControls as overlay/slide-in panels.

#### `CodeEditor.svelte`

A `<textarea>` bound to the SVG source string. On input, triggers re-parse. Displays parse error indicators inline.

- Props: none (reads/writes shared state)
- Emits: source changes via state module

#### `SvgCanvas.svelte`

Renders the loaded SVG using `{@html}` into a container `<div>`, with an overlay SVG layer for annotations. Handles click-to-select on shapes.

- Contains: `AnnotationOverlay.svelte`, `DropZone.svelte`
- Uses `$effect` to sync parsed SVG into the DOM

#### `AnnotationOverlay.svelte`

Renders coordinate labels as SVG `<text>` elements with background `<rect>` elements for legibility. Uses `{#snippet}` for reusable label templates (point labels, dimension labels).

- Reads: `SvgDocument` model, annotation visibility toggle, selected shape
- Snippets: `pointLabel(x, y, label)`, `dimensionLabel(x, y, w, h)`

#### `PropertiesPanel.svelte`

Slide-in panel from the right. Displays editable attribute fields for the selected shape. Each field is a labeled input bound to the attribute value.

- Reads: selected shape from state
- Writes: attribute changes back to state

#### `TransformControls.svelte`

UI controls for rotation (degrees), scale (x, y), and translate (x, y). Includes an "Apply" button and a "Bake Transform" button.

- Writes: transform parameters to state
- Triggers: bake operation

#### `DropZone.svelte`

Handles drag-and-drop file input. Shows a visual overlay when a file is dragged over the canvas. Validates file type and reads file contents.

- Emits: SVG source string on successful drop
- Emits: error message on invalid file

### State Module

#### `svgState.svelte.ts`

Central reactive state using Svelte 5 runes:

```typescript
// Core state
let svgSource = $state.raw<string>('');
let svgDocument = $state.raw<SvgDocument | null>(null);
let parseError = $state.raw<string | null>(null);
let selectedShapeId = $state.raw<string | null>(null);
let showAnnotations = $state.raw<boolean>(true);
let transformParams = $state.raw<TransformParams>({ rotate: 0, scaleX: 1, scaleY: 1, translateX: 0, translateY: 0 });

// Derived
let selectedShape = $derived(svgDocument?.shapes.find(s => s.id === selectedShapeId) ?? null);
let annotationPoints = $derived(selectedShape ? computeAnnotations(svgDocument, showAnnotations) : []);
```

Exported as functions/getters for use across components.

### Logic Modules

#### `svg-parser.ts`

```typescript
export function parseSvg(markup: string): SvgParseResult;
```

Uses `DOMParser` to parse markup. Walks the resulting DOM tree, extracting supported shape elements (`path`, `rect`, `circle`, `ellipse`, `line`, `polygon`, `polyline`). For `path` elements, delegates `d` attribute parsing to `path-parser.ts`. Returns a `SvgDocument` or an error.

#### `path-parser.ts`

```typescript
export function parsePath(d: string): PathParseResult;
```

Hand-written tokenizer that handles all SVG path commands (M/m, L/l, H/h, V/v, C/c, S/s, Q/q, T/t, A/a, Z/z). Produces an array of `PathCommand` objects. Returns descriptive errors with position info on malformed input.

#### `path-printer.ts`

```typescript
export function printPath(commands: PathCommand[]): string;
```

Serializes a `PathCommand[]` back into a valid `d` attribute string. Must round-trip with `parsePath`.

#### `transform-engine.ts`

```typescript
export type Matrix2D = [number, number, number, number, number, number]; // [a, b, c, d, e, f]

export function identity(): Matrix2D;
export function translate(tx: number, ty: number): Matrix2D;
export function scale(sx: number, sy: number): Matrix2D;
export function rotate(degrees: number): Matrix2D;
export function multiply(a: Matrix2D, b: Matrix2D): Matrix2D;
export function compose(transforms: Matrix2D[]): Matrix2D;
export function applyToPoint(m: Matrix2D, point: [number, number]): [number, number];
```

Pure functions for 2D affine transform math. `Matrix2D` is a 6-element tuple representing the standard SVG matrix(a,b,c,d,e,f). `compose` multiplies a list of matrices left-to-right.

#### `bake-transform.ts`

```typescript
export function bakeTransform(shape: SvgShape): SvgShape;
```

Takes a shape with a `transform` attribute, computes the affine matrix, applies it to every coordinate point in the shape's geometry, returns a new shape with updated coordinates and no `transform` attribute. Supports all 7 shape types.

#### `annotation-utils.ts`

```typescript
export function computeShapeAnnotations(shape: SvgShape): AnnotationPoint[];
```

Extracts all annotatable points from a shape (vertices, control points, center points, dimension values) and returns them as positioned labels for the overlay to render.

## Data Models

### `SvgDocument`

```typescript
interface SvgDocument {
  viewBox: { x: number; y: number; width: number; height: number } | null;
  width: string | null;
  height: string | null;
  shapes: SvgShape[];
  rawMarkup: string;
}
```

### `SvgShape`

```typescript
interface SvgShape {
  id: string;           // generated unique id for selection tracking
  type: ShapeType;
  element: string;      // tag name
  attributes: Record<string, string>;
  transform: string | null;
  geometry: ShapeGeometry;
}

type ShapeType = 'path' | 'rect' | 'circle' | 'ellipse' | 'line' | 'polygon' | 'polyline';
```

### `ShapeGeometry` (discriminated union)

```typescript
type ShapeGeometry =
  | { type: 'path'; commands: PathCommand[] }
  | { type: 'rect'; x: number; y: number; width: number; height: number; rx?: number; ry?: number }
  | { type: 'circle'; cx: number; cy: number; r: number }
  | { type: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { type: 'line'; x1: number; y1: number; x2: number; y2: number }
  | { type: 'polygon'; points: [number, number][] }
  | { type: 'polyline'; points: [number, number][] };
```

### `PathCommand`

```typescript
interface PathCommand {
  command: string;       // single char: M, m, L, l, H, h, V, v, C, c, S, s, Q, q, T, t, A, a, Z, z
  params: number[];      // numeric parameters for the command
}
```

### `TransformParams`

```typescript
interface TransformParams {
  rotate: number;        // degrees
  scaleX: number;
  scaleY: number;
  translateX: number;
  translateY: number;
}
```

### `AnnotationPoint`

```typescript
interface AnnotationPoint {
  x: number;
  y: number;
  label: string;         // e.g. "(120, 45)" or "r=30"
  type: 'vertex' | 'control' | 'center' | 'dimension';
}
```

### `SvgParseResult` / `PathParseResult`

```typescript
type SvgParseResult =
  | { ok: true; document: SvgDocument }
  | { ok: false; error: string };

type PathParseResult =
  | { ok: true; commands: PathCommand[] }
  | { ok: false; error: string; position: number };
```

### `Matrix2D`

```typescript
// [a, b, c, d, e, f] representing the matrix:
// | a c e |
// | b d f |
// | 0 0 1 |
type Matrix2D = [number, number, number, number, number, number];
```
