# Slint Adapter

Read this guide only when the target is Slint. Inspect the existing `.slint` files, language/toolchain version, build configuration and native integration before choosing APIs.

- Generate a reusable exported Slint component where appropriate. Map portable inputs to appropriately exposed typed properties and public events to callbacks, following the host project's naming conventions.
- Preserve controlled ownership: activation invokes the change callback; the displayed value continues to read the caller-owned input. Use private properties for transient state.
- Map portable layout to Slint's available layout elements and explicit geometry. Use property bindings for size, position, tokens and visual variants. Preserve logical sizes and parent-relative anchors.
- Map visual primitive nodes to suitable Slint elements; use explicit colors and geometry rather than unspecified native styling. Use the supplied assets and verify the supported image-fitting behavior.
- Route pointer and keyboard activation through one logical action. Map focus/accessibility only to the relevant root interactive element and use the tools supported by the project's Slint version.
- For click-away dismissal, place a window-sized `FocusScope` behind the content with `focus-on-click` enabled and `focus-on-tab-navigation: false`. Bind each control's `TouchArea.enabled` to its enabled state so disabled controls let presses reach the background. Verify that clicking empty space releases the editor, dragging a selection keeps focus, and Tab skips the background.
- Implement presentation transitions using supported property animation mechanisms. Verify duration/easing mappings and reduced-motion capability.
- For scale transitions, keep layout at its final size and animate the container's `transform-scale` around the intended `transform-origin`. Resizing text, SVGs and blurred shadows on every frame can stall rendering. On Slint 1.20's software renderer, pair the transform with an opacity transition and verify that the unscaled hit areas match the visible controls.
- For rounded press feedback, put `clip: true` and an explicit `border-radius` binding on the same Rectangle inside the component. Bind it to the visible surface's animated radius. A radius supplied only by the caller can leave the generated clip square. Check the corners while the ripple grows and fades.
- Build and run with the project's established Slint integration. Confirm actual compile/runtime results and report unsupported contract features.

For LoadingIndicator, create the animated Path only while active. Animate 28 steps over 18200ms so the seven shapes and quarter turns wrap together. Animate a second linear clock for the 4666ms rotation. Rotate path coordinates before painting for software rendering. Bind the pure path callback on each window that uses this component. Both clocks end on their starting frame so reduced motion produces a static shape.

For FabMenu, animate the visible count with a critically damped spring. Round it before comparing the item index from the bottom. Bind each pill's width and opacity to separate springs, keeping the content anchored to the trailing edge. Clip using the pill radius and disable activation immediately on collapse.

This is a baseline adapter guide. It does not include precompiled native components or assert compatibility with every Slint version.
