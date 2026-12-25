# React Web Adapter

Read this guide for React rendered to the web. For React Native or another renderer, establish a separate adapter. Inspect the project's React version, TypeScript/JavaScript conventions, styling system, assets and build/test setup.

- Implement a reusable React component; map public inputs to props, payload events to callback props, and named slots to the project's established composition pattern. Do not mutate controlled props.
- Map layout to CSS equivalents while preserving the portable box model. Use explicit logical CSS-pixel values, appropriate flex/grid/absolute positioning, and border-box sizing. Prevent unwanted user-agent control styles from changing specified appearance.
- Render appropriate semantic HTML or ARIA roles and expose checked/disabled/focus semantics. Prefer native activation behavior when compatible; do not double-fire callbacks through redundant key and click handlers.
- Bind variants to resolved props/state and use the existing styling strategy. Resolve tokens to precise CSS values, use supplied fonts and assets, and preserve clipping/radii/paint overrides.
- Map transitions to supported CSS/React animation mechanisms, honor reduced-motion preference when required, and keep logical updates immediate.
- Run the project's build, unit/interaction tests and actual browser visual checks. Verify keyboard activation, event counts, focus, responsive behavior and rendering at the specified viewport.

This baseline guide assumes a React web renderer; it does not prescribe a third-party component or styling library.
