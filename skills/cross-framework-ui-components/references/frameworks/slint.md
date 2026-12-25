# Slint adapter

Use this guide for native Slint implementation, comparison and diagnosis. Follow the destination's Slint release, language edition, public APIs, component names and build workflow. Check the actual compiler and renderer before relying on behavior from another release.

## Trace the native component

1. Locate the resolved CFUC contract and the actual caller. Search imports, aliases and re-exports, then follow the exported component, slots and callback handlers. For a structural question, show two trees when useful. An `inherits` edge is a base type. An instance, conditional, repeater or `@children` insertion is composition. A helper that merely routes input does not imply a separate YAML control.
2. Identify what owns the difference. Keep common behavior in the reusable control, host-specific styling in a theme or wrapper, and one-off layout in the calling instance. If the change is to the portable contract, resolve the affected variants and dependencies before touching native code. Preserve existing consumers when replacing a wrapper with a standard component.
3. Compare resolved tokens with native theme roles, defaults, wrapper overrides, instance bindings and active states. A YAML change needs a corresponding native mapping when the application has no generator. For a requested color, check the surface together with text, icons, outline, focus and disabled states. Preserve other roles and verify the rendered surface, including alpha over its actual backdrop.

## Map ownership and events

| Contract | Slint mapping | Failure to test |
| --- | --- | --- |
| Consumer-owned value | `in property` and a typed request callback. Use `in-out` or `<=>` only when the interface actually permits two-way editing. | The consumer rejects a change, or fills in a value from code. The UI follows the owner without another request. |
| State or derived value | Private property for a transient cursor, hover or draft. Keep derived values bound to their source. | Assignment breaks a binding, a canceled draft leaks into saved data, or an old selection survives filtering. |
| Child event or action | Handle the callback on that specific instance and forward the declared payload once. Preserve stable keys separately from visible indexes and translated labels. | Two rows share a label, rows move, a parent and child both receive the same click, or programmatic selection submits. |
| Slot or repeated content | Place `@children` at the intended layout and clipping boundary. Use typed models for repeated rows. | A wrapper changes preferred size, masks an overlay or forwards an event from the wrong child. |

Use the host's activation helper when available. Route click, touch, Space, Enter and accessible activation to one semantic action. Give nested controls independent targets. Avoid duplicate tab stops and decorative accessible controls. Disable input, keyboard activation and focus when a control becomes unavailable, including during exit. Cancel a held press on cancellation or lost focus.

## Layout and scrolling

- Work in logical pixels. Trace the available rectangle from the window through padding, layouts, stretch and clipping to the final child. Check empty, short, overflowing and translated content. Let a scrolling region take remaining space while its short content starts at the leading edge. Avoid sizing content from a viewport that itself depends on the content.
- Distinguish a wrapper's public size and offset properties from native `Flickable` or `ScrollView` APIs. Use the full model extent for scrolling. For negative content offsets, convert to positive distances at the `scroll-to` boundary. Clamp after resize, filtering and model shrink. Reveal a keyboard selection only when it leaves the viewport. A virtual row may have no focusable instance yet.
- For expensive grids, measure first. Reuse a bounded set of visible cells plus a buffer when needed. Change a cell's data binding when its logical index changes, not on every pixel of motion. Check the last partial row, reverse scrolling, column count changes, jumps and late image results.
- For reorderable lists, distinguish activation from dragging. Convert pointer, viewport and item positions into one coordinate space before hit testing. Keep a placeholder and non-interactive preview separate from committed order. Where edge scrolling is specified, recompute the target as the view moves under a stationary pointer. Stop on release, cancel or bounds. Verify keyboard reorder and one final request with the correct identity.

## Focus, search and overlays

- A window-sized background `FocusScope` can handle empty-space clicks. Check the edition's `focus-on-click` default and keep the background out of Tab navigation. A consuming `TouchArea` may bypass that scope. Reuse the host's outside-press notification on such targets without consuming the destination's first click. Avoid a transparent interceptor over the whole window.
- Treat the editor, clear control, suggestions and their scrollbar as one focus region where required. Test drag selection, clearing, suggestion scrolling, keyboard navigation and an outside button. Respect IME preedit, avoid submitting while composing, and keep highlight, query edits and acceptance distinct.
- Mount a full-window modal outside clipped or transformed page content. Size its card from the available bounds and let oversized content scroll. Check title bar, navigation and bottom corners for scrim coverage. Block input behind a modal, return focus to its opener, and close only the topmost active layer on Escape. Keep nonmodal feedback from taking focus.
- Anchor a popup to its trigger in the overlay's coordinate space. Recalculate on resize, scroll and navigation changes. Check clipping, stacking, edge placement and hit areas during transforms.

## Motion and images

- Map each animated property, timing, direction, easing and pivot. Keep final layout stable for presentation-only scale effects. Animate a container's `transform-scale` around its `transform-origin` and check the rendered result and hit regions on the chosen backend. Repeated text reflow, SVG rasterization and shadow resizing can dominate a frame.
- Separate logical state from retained presentation. Keep outgoing content mounted through exit while disabling interaction immediately. Avoid `if open` destroying a surface before its exit can play. For a notification that must exit before replacement, keep the painted message separate from the pending request, commit the new content at the hidden endpoint, then restart its timer. Handle repeated identical requests explicitly. A single event-loop pass can merge close and reopen changes. Verify the new text, not just restored opacity.
- Test intermediate frames, rapid reversal, a frame longer than the entire exit, and reduced motion. Honor the host's replacement or queue policy. Invalidate stale completions on close, page or account change. Skip motion without losing callbacks or timeout semantics. Stop custom timers and `animation-tick()`-driven work when inactive.
- For rounded feedback, put `clip: true` and an explicit radius binding on the same inner Rectangle. Match the visible radius throughout the ripple. Leave outer shadows outside the clip. Inspect corners in motion.
- Check intrinsic image bounds, aspect ratio, fit and clipping independently. Keep captions and badges from displacing the base image or intercepting input. Verify missing assets and late results on reused cells. For custom paths set a stable viewbox when auto-fitting would change the path's coordinate system.

### Component-specific mappings

- **LoadingIndicator** — Create the animated Path only while active. Animate 28 steps over 18200 ms so the seven shapes and quarter turns wrap together. Animate a second linear clock for the 4666 ms rotation. Rotate path coordinates before painting for software rendering. Bind the pure path callback on each window that uses this component. Both clocks end on their starting frame so reduced motion produces a static shape.
- **FabMenu** — Animate the visible count with a critically damped spring. Round it before comparing the item index from the bottom. Bind each pill's width and opacity to separate springs, keeping the content anchored to the trailing edge. Clip using the pill radius and disable activation immediately on collapse.

## Native verification

Run the applicable cases in [validation](../validation.md) using the destination build and real Slint rendering. Pair an isolated control test with a host-level case when behavior depends on event forwarding, clipping, theme overrides or lifetime. Record the viewport, renderer, observed event counts, state and relevant geometry or color. Distinguish schema checks, native execution and platform accessibility coverage. Report unsupported contract features and untested variants.
