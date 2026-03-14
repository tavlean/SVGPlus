# Implementation Plan: SVG Inspector & Transform Tool

## Overview

Build the SVGPlus SPA incrementally: start with project config and core data types, then implement parsing/transform logic with tests, then build the UI components wired to reactive state, and finish with integration and polish.

## Tasks

- [x] 1. Project configuration and core types
  - [x] 1.1 Switch to adapter-static with SPA fallback
    - Install `@sveltejs/adapter-static` and update `svelte.config.js` to use it with `fallback: 'index.html'`
    - Add `export const prerender = true` and `export const ssr = false` to `src/routes/+layout.ts`
    - _Requirements: 9.1, 9.2, 9.3_
  - [x] 1.2 Create core TypeScript type definitions
    - Create `src/lib/types.ts` with all interfaces: `SvgDocument`, `SvgShape`, `ShapeGeometry`, `PathCommand`, `TransformParams`, `AnnotationPoint`, `SvgParseResult`, `PathParseResult`, `Matrix2D`, `ShapeType`
    - _Requirements: 6.2, 7.2_

- [x] 2. Path parser, path printer, and transform engine
  - [x] 2.1 Implement the SVG path `d` attribute parser
    - Create `src/lib/path-parser.ts` with `parsePath(d: string): PathParseResult`
    - Handle all commands: M/m, L/l, H/h, V/v, C/c, S/s, Q/q, T/t, A/a, Z/z
    - Return descriptive errors with position info on malformed input
    - _Requirements: 6.1, 6.2, 6.3_
  - [x] 2.2 Write property test: path parse-print round-trip
    - **Property 1: Round-trip consistency** — for any valid `PathCommand[]`, `parsePath(printPath(commands))` produces an equivalent command array
    - **Validates: Requirement 6.5**
  - [x] 2.3 Implement the path printer
    - Create `src/lib/path-printer.ts` with `printPath(commands: PathCommand[]): string`
    - Serialize command arrays back to valid `d` attribute strings
    - _Requirements: 6.4, 6.5_
  - [x] 2.4 Write unit tests for path parser edge cases
    - Test malformed input returns errors with position
    - Test all command types parse correctly
    - _Requirements: 6.1, 6.2, 6.3_
  - [x] 2.5 Implement the transform engine
    - Create `src/lib/transform-engine.ts` with `identity`, `translate`, `scale`, `rotate`, `multiply`, `compose`, `applyToPoint`
    - All pure functions operating on `Matrix2D` tuples
    - _Requirements: 7.2, 7.4_
  - [x] 2.6 Write property tests for transform engine
    - **Property 2: Identity is neutral** — `applyToPoint(identity(), p)` equals `p` for all points
    - **Property 3: Compose consistency** — `applyToPoint(compose([A, B]), p)` equals `applyToPoint(A, applyToPoint(B, p))`
    - **Validates: Requirements 7.2, 7.4**

- [x] 3. SVG parser and bake-transform
  - [x] 3.1 Implement the SVG parser
    - Create `src/lib/svg-parser.ts` with `parseSvg(markup: string): SvgParseResult`
    - Use `DOMParser` to parse markup, walk DOM tree to extract shapes (`path`, `rect`, `circle`, `ellipse`, `line`, `polygon`, `polyline`)
    - Delegate path `d` parsing to `path-parser.ts`, generate unique IDs for each shape
    - _Requirements: 1.2, 2.1, 6.1_
  - [x] 3.2 Implement bake-transform
    - Create `src/lib/bake-transform.ts` with `bakeTransform(shape: SvgShape): SvgShape`
    - Apply transform matrix to all geometry points for all 7 shape types, return new shape without `transform` attribute
    - _Requirements: 8.1, 8.2, 8.5_
  - [x] 3.3 Implement annotation utilities
    - Create `src/lib/annotation-utils.ts` with `computeShapeAnnotations(shape: SvgShape): AnnotationPoint[]`
    - Extract annotatable points (vertices, control points, centers, dimensions) for all shape types
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_
  - [x] 3.4 Write unit tests for SVG parser and bake-transform
    - Test parsing of each shape type produces correct geometry
    - Test bake-transform removes transform attribute and updates coordinates
    - _Requirements: 1.2, 8.1, 8.2, 8.5_

- [x] 4. Checkpoint - Core logic verification
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Reactive state and UI shell
  - [x] 5.1 Create the central reactive state module
    - Create `src/lib/svgState.svelte.ts` with `$state.raw` for `svgSource`, `svgDocument`, `parseError`, `selectedShapeId`, `showAnnotations`, `transformParams`
    - Add `$derived` for `selectedShape` and `annotationPoints`
    - Export functions for `setSvgSource`, `setSelectedShape`, `updateAttribute`, `applyTransform`, `bakeSelectedTransform`, `toggleAnnotations`
    - _Requirements: 2.1, 2.3, 4.1, 5.4_
  - [x] 5.2 Build the app shell and split-pane layout
    - Update `src/routes/+page.svelte` with horizontal split-pane layout (CodeEditor left, SvgCanvas right)
    - Apply dark theme: background `#0a0a0b`, panels `#1a1a1e`, borders `#2a2a2e`
    - Set up global CSS with system font stack, smooth transitions, muted accent color
    - _Requirements: 5.1, 10.1, 10.2, 10.3, 10.4, 10.5_
  - [x] 5.3 Build the CodeEditor component
    - Create `src/lib/components/CodeEditor.svelte` with a `<textarea>` bound to `svgSource`
    - On input, trigger re-parse via state module; show parse error indicator
    - _Requirements: 2.1, 2.2, 2.3, 2.4_
  - [x] 5.4 Build the SvgCanvas and DropZone components
    - Create `src/lib/components/SvgCanvas.svelte` — render SVG via `{@html}`, handle click-to-select shapes
    - Create `src/lib/components/DropZone.svelte` — drag-and-drop file handling with visual indicator, file type validation
    - Use `$effect` for DOM sync of SVG rendering and drag event listeners
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 4.1, 4.5_

- [x] 6. Annotation overlay, properties panel, and transform controls
  - [x] 6.1 Build the AnnotationOverlay component
    - Create `src/lib/components/AnnotationOverlay.svelte` — render coordinate labels as SVG `<text>` with background `<rect>`
    - Use `{#snippet}` for reusable `pointLabel` and `dimensionLabel` templates
    - 11px font size, contrasting background for legibility; toggle visibility via state
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_
  - [x] 6.2 Build the PropertiesPanel component
    - Create `src/lib/components/PropertiesPanel.svelte` — slide-in panel from right
    - Display editable attribute fields for selected shape; write changes back to state
    - _Requirements: 4.2, 4.3, 4.4, 4.5, 4.6_
  - [x] 6.3 Build the TransformControls component
    - Create `src/lib/components/TransformControls.svelte` — inputs for rotate, scaleX, scaleY, translateX, translateY
    - "Apply Transform" button and "Bake Transform" button
    - Wire to state module's `applyTransform` and `bakeSelectedTransform`
    - _Requirements: 7.1, 7.3, 8.1, 8.2, 8.3, 8.4_

- [x] 7. Integration and wiring
  - [x] 7.1 Wire all components together with bidirectional sync
    - Ensure CodeEditor ↔ Canvas ↔ PropertiesPanel all stay in sync via the state module
    - Attribute edits in PropertiesPanel update both Canvas and CodeEditor
    - Bake transform updates source, canvas, and annotations
    - _Requirements: 5.2, 5.3, 5.4, 8.3, 8.4_
  - [x] 7.2 Implement shape selection highlighting and deselection
    - Add selection indicator (outline/highlight) on selected shape in Canvas
    - Click empty area to deselect; clear PropertiesPanel on deselect
    - _Requirements: 4.1, 4.5_

- [x] 8. Final checkpoint - Full integration verification
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design
- The implementation uses TypeScript throughout with Svelte 5 runes (`$state.raw`, `$derived`, `$effect`)
- Consult Svelte MCP docs for runes/snippets/attachments API before implementing `.svelte` files
