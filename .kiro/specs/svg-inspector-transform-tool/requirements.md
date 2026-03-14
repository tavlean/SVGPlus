# Requirements Document

## Introduction

SVG Inspector & Transform Tool ("SVGPlus") is a SvelteKit SPA that lets users load SVG files, visually inspect shape geometry with coordinate annotations, edit SVG attributes interactively, and apply affine transforms with the ability to bake transformed coordinates directly into the SVG markup. The app uses a split-pane layout with a live code editor on one side and an annotated SVG canvas on the other, styled with a Linear-quality dark UI.

## Glossary

- **App**: The SVGPlus SvelteKit single-page application
- **Canvas**: The main SVG rendering area where the loaded SVG is displayed with annotation overlays
- **Code_Editor**: The textarea-based panel showing raw SVG source code
- **Properties_Panel**: The side panel displaying editable SVG attributes for a selected shape
- **Annotation_Overlay**: Small coordinate labels rendered on top of SVG shapes showing vertex positions, dimensions, and control points
- **SVG_Parser**: The module that uses DOMParser to parse SVG markup into a structured data model
- **Path_Parser**: The module that parses SVG path `d` attribute strings into a sequence of typed command objects
- **Path_Printer**: The module that serializes parsed path command objects back into a valid SVG path `d` attribute string
- **Transform_Engine**: The module that applies 2D affine matrix transformations (rotate, scale, translate) to point coordinates
- **Shape**: Any SVG element that can be selected and inspected — includes `path`, `rect`, `circle`, `ellipse`, `line`, `polygon`, `polyline`
- **Bake_Transform**: The operation of computing final transformed coordinates from a shape's transform attribute and writing them directly into the shape's geometry attributes, removing the transform attribute

## Requirements

### Requirement 1: SVG Input via Drag-and-Drop

**User Story:** As a user, I want to drag and drop an SVG file onto the canvas area, so that I can quickly load an SVG for inspection.

#### Acceptance Criteria

1. WHEN a user drags a file over the Canvas, THE App SHALL display a visual drop-zone indicator.
2. WHEN a user drops a valid `.svg` file onto the Canvas, THE SVG_Parser SHALL parse the file contents and THE Canvas SHALL render the parsed SVG.
3. IF a user drops a non-SVG file onto the Canvas, THEN THE App SHALL display an error message indicating only SVG files are accepted.
4. IF the dropped SVG file contains malformed markup, THEN THE SVG_Parser SHALL display a parse error message and retain the previously loaded SVG.

### Requirement 2: SVG Input via Code Paste

**User Story:** As a user, I want to paste SVG code into the code editor, so that I can load SVG content from any source.

#### Acceptance Criteria

1. WHEN a user types or pastes valid SVG markup into the Code_Editor, THE SVG_Parser SHALL parse the markup and THE Canvas SHALL render the result.
2. THE Code_Editor SHALL display the full SVG source code of the currently loaded SVG.
3. WHEN the user edits the SVG source in the Code_Editor, THE Canvas SHALL update to reflect the changes within the same animation frame cycle.
4. IF the user enters invalid SVG markup in the Code_Editor, THEN THE App SHALL display a parse error indicator without crashing or clearing the Canvas.

### Requirement 3: Visual Coordinate Annotations

**User Story:** As a user, I want to see coordinate labels overlaid on every vertex and control point of SVG shapes, so that I can understand the exact geometry of the SVG.

#### Acceptance Criteria

1. WHEN an SVG is loaded, THE Annotation_Overlay SHALL display coordinate labels at each vertex of `polygon` and `polyline` elements showing the x,y values.
2. WHEN an SVG is loaded, THE Annotation_Overlay SHALL display coordinate labels at each endpoint and control point of `path` segments.
3. WHEN an SVG is loaded, THE Annotation_Overlay SHALL display `cx`, `cy`, and `r` labels for `circle` elements, and `cx`, `cy`, `rx`, `ry` labels for `ellipse` elements.
4. WHEN an SVG is loaded, THE Annotation_Overlay SHALL display `x`, `y`, `width`, `height` labels and corner coordinate labels for `rect` elements.
5. WHEN an SVG is loaded, THE Annotation_Overlay SHALL display `x1`, `y1`, `x2`, `y2` coordinate labels for `line` elements.
6. THE App SHALL provide a toggle control that shows or hides all Annotation_Overlay labels.
7. THE Annotation_Overlay labels SHALL use a font size of 11px and remain legible against both light and dark SVG content by using a contrasting background.

### Requirement 4: Shape Selection and Properties Panel

**User Story:** As a user, I want to click on any shape to select it and view its attributes in a side panel, so that I can inspect and edit shape properties.

#### Acceptance Criteria

1. WHEN a user clicks on a Shape in the Canvas, THE App SHALL visually highlight the selected Shape with a selection indicator.
2. WHEN a Shape is selected, THE Properties_Panel SHALL display all SVG attributes of the selected Shape as editable fields.
3. WHEN the user modifies an attribute value in the Properties_Panel, THE Canvas SHALL update the rendered SVG to reflect the change immediately.
4. WHEN the user modifies an attribute value in the Properties_Panel, THE Code_Editor SHALL update the SVG source to reflect the change immediately.
5. WHEN the user clicks on an empty area of the Canvas, THE App SHALL deselect the currently selected Shape and THE Properties_Panel SHALL clear its contents.
6. THE Properties_Panel SHALL slide in from the right side of the viewport and not obscure the Canvas when open.

### Requirement 5: Split-Pane Layout with Live Sync

**User Story:** As a user, I want a split-pane layout with the code editor and annotated canvas side by side, so that I can see code and visual output simultaneously.

#### Acceptance Criteria

1. THE App SHALL display the Code_Editor and the Canvas in a horizontal split-pane layout.
2. WHEN the user edits SVG source in the Code_Editor, THE Canvas SHALL update the rendered SVG to match the new source.
3. WHEN the user modifies a Shape via the Properties_Panel, THE Code_Editor SHALL update the SVG source to match the modified Shape.
4. THE App SHALL maintain bidirectional sync between the Code_Editor content and the Canvas rendering at all times.

### Requirement 6: SVG Path `d` Attribute Parsing and Printing

**User Story:** As a developer, I want a parser that handles all standard SVG path commands, so that I can extract and manipulate path geometry.

#### Acceptance Criteria

1. THE Path_Parser SHALL parse `d` attribute strings containing M, L, H, V, C, S, Q, T, A, and Z commands in both absolute (uppercase) and relative (lowercase) forms.
2. THE Path_Parser SHALL produce an array of typed command objects, each containing the command letter and its associated numeric parameters.
3. IF the Path_Parser encounters an invalid or malformed `d` attribute string, THEN THE Path_Parser SHALL return a descriptive error indicating the position and nature of the problem.
4. THE Path_Printer SHALL serialize an array of typed path command objects back into a valid SVG path `d` attribute string.
5. FOR ALL valid path command arrays, parsing the printed output of those commands SHALL produce an equivalent command array (round-trip property).

### Requirement 7: Affine Transform Application

**User Story:** As a user, I want to apply rotation, scale, and translate transforms to shapes via UI controls, so that I can manipulate SVG geometry visually.

#### Acceptance Criteria

1. THE App SHALL provide UI controls for specifying rotation (in degrees), scale (x and y factors), and translate (x and y offsets) values.
2. WHEN the user specifies transform values and applies them to a selected Shape, THE Transform_Engine SHALL compute a 2D affine transformation matrix from the specified values.
3. WHEN a transform is applied, THE Canvas SHALL render the Shape with the transform applied and THE Annotation_Overlay SHALL display the transformed coordinate values.
4. THE Transform_Engine SHALL implement 2D matrix multiplication supporting the composition of rotate, scale, and translate operations.

### Requirement 8: Bake Transform

**User Story:** As a user, I want to bake transforms into the actual coordinate data of shapes, so that I get clean SVG output without transform attributes.

#### Acceptance Criteria

1. WHEN the user activates Bake_Transform on a selected Shape, THE Transform_Engine SHALL compute the final transformed coordinates by applying the shape's transform matrix to every coordinate point of the Shape.
2. WHEN Bake_Transform completes, THE App SHALL replace the Shape's geometry attributes with the computed transformed coordinates and remove the `transform` attribute from the Shape.
3. WHEN Bake_Transform completes, THE Code_Editor SHALL display the updated SVG source with baked coordinates and no `transform` attribute on the affected Shape.
4. WHEN Bake_Transform completes, THE Annotation_Overlay SHALL display the new baked coordinate values on the Shape.
5. THE Transform_Engine SHALL support Bake_Transform for `path`, `rect`, `circle`, `ellipse`, `line`, `polygon`, and `polyline` elements.

### Requirement 9: SPA Configuration

**User Story:** As a developer, I want the app configured as a static SPA with adapter-static, so that it can be deployed to any static hosting.

#### Acceptance Criteria

1. THE App SHALL use `@sveltejs/adapter-static` with SPA fallback enabled.
2. THE App SHALL prerender only the root route and use client-side routing for all navigation.
3. THE App SHALL use TypeScript for all source files.

### Requirement 10: Linear-Quality Dark UI Theme

**User Story:** As a user, I want a clean, minimal dark-themed interface, so that the SVG canvas is the visual focus and the tool feels professional.

#### Acceptance Criteria

1. THE App SHALL use a dark color scheme with background color `#0a0a0b`, panel color `#1a1a1e`, and border color `#2a2a2e`.
2. THE App SHALL use a system font stack with label font sizes of 12-13px and annotation font sizes of 11px.
3. THE App SHALL apply smooth CSS transitions on hover and focus states for all interactive elements.
4. THE App SHALL use a muted blue or violet accent color for selection indicators and interactive element highlights.
5. THE Canvas area SHALL occupy the majority of the viewport, with panels receding visually to keep the SVG content as the primary focus.
