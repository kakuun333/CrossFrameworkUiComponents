# Verification and Acceptance

## 1. Validate the specification

Install the dependencies from `scripts/requirements.txt` in an appropriate Python environment, then run this command from the skill directory:

```shell
python scripts/validate_spec.py assets/component.template.yaml
python scripts/validate_spec.py path/to/component.yaml
```

For components with stylesheets, validate the default theme and run `--theme path/to/theme.yaml --resolve` for every additional theme you intend to ship. Check the resulting values, state combinations and reduced-motion settings on each target.

With [cfuc-ui-project.yaml](project-library.md), `validate_spec.py` checks reachable child contracts across both libraries, including event and property bindings. Use `python scripts/validate_library.py --project path/to/project` to check every project contract and index freshness. Without a project, single-file validation checks the parent event and payload keys. Run `python scripts/validate_library.py --root path/to/components` on a library containing both contracts to check the child event, field types and required values.

For changes to the bundled library, follow [Component library](component-library.md) and run `python scripts/validate_library.py` to check all contracts, nested dependencies and index freshness.

The validator checks YAML loading, JSON Schema Draft 2020-12, and selected cross-reference invariants including node IDs, fields, slots, local references, event emissions and acceptance targets. It is not a renderer, full expression type checker, layout solver or test executor. Do not interpret a successful specification validation as proof that a native implementation is correct.

### Live preview

Run one command at a time from the skill directory. Stop the server with Ctrl+C.

```shell
python scripts/preview.py assets/examples/notification-settings/component.yaml
python scripts/preview.py assets/styles/example/component.yaml --theme assets/styles/themes/dark.yaml
python scripts/preview.py assets/components/inputs/checkbox/component.yaml
python scripts/preview.py assets/components/inputs/radio-button/component.yaml
python scripts/preview.py assets/components/actions/button-group/component.yaml
python scripts/preview.py assets/components/layout/bottom-sheet/component.yaml
python scripts/preview.py assets/components/layout/lists/component.yaml
python scripts/preview.py assets/components/inputs/slider/component.yaml
python scripts/preview.py assets/components/inputs/switch/component.yaml --no-open --port 8000
python scripts/preview.py assets/components/inputs/text-field/component.yaml
python scripts/preview.py assets/components/communication/badge/component.yaml
python scripts/preview.py assets/components/communication/snackbar/component.yaml
python scripts/preview.py assets/components/navigation/navigation-rail/component.yaml
```

The local browser preview watches the configuration, root YAML, registries, referenced components, stylesheets, token files, icons and themes. Generate each `registry.yaml` with `scripts/generate_registry.py`. The preview checks its `schema_version` before loading entries. It searches the configured project registry first, then the standard library. Without a project, it searches the standard registry first, then the closest ancestor registry. An explicit `--library path/to/components` takes priority in either mode. Use `@/icons/` for shared icons and `@project/icons/` for project icons.

Select System, Light or Dark below the canvas. System tracks the browser's color preference. The picker updates nested components importing the standard stylesheet. Use `--theme` for an initial palette, including a custom file with overrides for known tokens. Check a selected control before and after switching, then check the label cutout on a prefilled outlined TextField.

Change public values in Properties. Reset restores defaults. Save a dependency to refresh. Edited values persist while their declarations keep the same type and default. Events lists the emitting instance and any forwarded payload. As a sample consumer, the preview accepts root `<property>_changed` events with a single matching field type. Other events only appear in the log.

For Checkbox, enable `indeterminate` to show the dash. Activate the checkbox with Space or a click. The preview accepts `checked: true` and clears `indeterminate`. Enable `disabled` to check that further activations emit no events.

Open Search with more than five suggestions and test both VerticalMenu and ExposedDropdownMenu with long lists. Drag the trackless thumb to the end. The popup stays open, the editor or menu row keeps focus and no command fires. Use the arrow keys to reveal the first row. Filter until the rows fit and check that the thumb disappears.

Preview Search in both variants. Focus the editor, type `OL` and choose Volume with Down and Enter. Expect a single `submitted` event. Clear the text, check wrapping and scrolling with Up, then dismiss with Escape. Check the empty message, pointer selection and optional trailing action. Confirm that composing text does not submit and that navigation preserves edits in the examples.

Enable `show_scrim` and check that the backdrop dims the host and dismisses on click. Close and reopen before the fade completes. Verify that rows cannot activate while closing, that filtering does not restart the slide, and that reduced motion removes the entry delay and ripples.

Check FabMenu with two and six actions and all three color sets. Press the FAB and confirm the nearest pill opens first. Check 56 px rows, a 4 px gap between actions and an 8 px gap above the round close button. Reverse the animation, press Escape, then select one action. Confirm one collapse request and one matching action ID. Repeat with reduced motion.

Preview IconButton with a short action label. Check the web hint on hover and keyboard focus. Click the edge of the 48 × 48 target with the smallest narrow icon. Verify one `activated` event. In toggle mode, check that only `selected_changed` fires. Accept the request to swap outline and filled icons, then disable the control and verify no further events.

Preview Tooltip with both title and action_label filled in. Plain must show only text. Switch to rich and check that Enter on the action emits one `action_activated` event. Toggle `open` to check the centered scale and fade, interrupt an exit, then repeat with reduced motion. Verify the action cannot receive focus or activate during exit. Clear each optional field independently. In the native examples, check hover, keyboard focus, long press and dismissal without reopening.

Preview VerticalMenu with both themes. Activate Save changes and check one `item_activated` with `item_id: save`. Reopen with the three-dot button. Arrow down to the disabled row and press Enter. No command or ripple should fire. Use End, Down and Up to verify wrapping. Escape should emit only `dismissed`. In each example check the trigger, focus return, outside dismissal and reset of edited settings.

Open VerticalMenu with a pointer and verify that the first row has no focus tint. Navigate by keyboard and check the 10% primary tint across the focused row, including unavailable actions. Escape returns the tint to the trigger. Check that no focus stroke appears and that group dividers remain visible.

Check a right-aligned 208px menu under a 40px trigger. Its pivot should be (188, 0), or (188, height) above the trigger. From rest, expect scale near 0.9 and opacity near 0.795 at 48ms on entry. At 136ms scale should exceed 1 while opacity stays bounded. Reverse during exit and ensure the old exit cannot remove the reopened menu. Verify state layers and clipped press waves, then repeat with reduced motion for immediate endpoints and no waves.

Preview Dialog in both themes. Open a basic dialog and verify that Escape, Cancel and a direct scrim click each emit one `dismissed`. Only the explicit action emits `confirmed`. Check Tab in both directions and focus return. In the full-screen editor dismiss a modified draft, reopen and verify the original values. Clear the name to disable Apply. Commit a valid draft and check that unrelated settings stay unchanged.

Preview Carousel with each layout. Compare equal widths with mixed aspect ratios, then center the second hero and check equal previews. Drag halfway through a multi-browse transition and verify that the mask and image move at different rates. Check vertical paging, first and last boundaries, optional captions, focus and reduced motion. Decline a request and verify that the original item stays selected.

Click and drag the carousel, then press an arrow key. The outer edge and gaps must stay free of strokes. Only the current image should receive the 10% keyboard focus tint. Verify that a pointer press or Tab away clears the tint and that Tab back restores it.

Preview Badge in both themes. Switch from small to large, then change the label from `8` to `1000`. Check the six-pixel dot, single digit and `999+` pill on Home, Profile and Audio in NavigationRail. Click a badge to activate its destination. Check the inline labels remain clear when expanded.

Preview NavigationRail and select Profile. Activating Profile again or pressing disabled More must not emit another event. Expand and collapse the menu with Space and verify that Profile stays selected. Check the current page, focus ring and icon contrast in both themes.

Activate RadioButton twice and check that only the first activation requests selection. Set Slider to `steps: 9` with the default bounds. Check dragging, arrow keys and Home/End. The preview should show numeric requests from 0 to 100 in increments of 10.

In `centered` mode, test values on both sides of the midpoint and at the midpoint itself. In `range` mode, Tab to each handle. Press End on the first handle and Home on the second. Both should stop at the other handle. Drag them apart and verify that each `range_changed` request includes both endpoints. Check all three variants with `disabled` enabled.

Preview an image with `python scripts/preview.py assets/components/media/image/component.yaml`. The default source `@/icons/no-image.svg` resolves from the skill's `assets/` directory. For local images, place PNG, JPEG, GIF, WebP, AVIF or SVG files inside the directory of the component supplying the path or a subdirectory. The server watches these files for edits. Absolute paths, parent traversal, remote URLs and host resource keys require native asset handling.

The canvas approximates layout and input in a browser. Named slots appear as placeholders. Check final typography, media, keyboard handling and accessibility in the native target.

Preview SplitButton at XS, S, M, L and XL. Expect heights of 32, 40, 56, 96 and 136 logical pixels and a constant 2px gap. Check each color and the disabled state. Click the leading action, then select a menu item. Each should emit its own event once. Try Up, Down, Escape, an outside tap and an empty list. Verify the arrow turns 180° and the trailing corners round on open. Check interrupted and reduced motion.

For `LoadingIndicator`, verify the 38 dp shape stays centered in a 48 dp box, with a circular backdrop only for `contained`. Compare frames within and across 650 ms intervals, then enable reduced motion and verify a stable contour. Confirm the accessible name describes the pending operation without a percentage. Exercise refresh by gesture and button. Completion, failure and cancellation must all remove the indicator.

Preview ScrollView with both axes. Drag outside the rail with the pointer captured, release and reverse with the wheel. Verify the thumb follows native scrolling. Check resizing, reserved gutters, hidden and passive rails, disabled input and reduced motion. In Scrollbar, set the visible fraction to 1 to check that a full thumb cannot move. Try Home, End, Page Up, Page Down and the arrows.

## 2. Validate generated code

Test DatePicker with `today: "2024-02-14"` and `selected_date: "2024-02-28"`. Verify the outlined current date, filled selection and February 29. Reject February 29 in 1900 and 2023, accept it in 2000. Check December to January, the first and last supported months, year selection and a shorter month. Docked selection emits once. Both modal modes stage edits, preserve a valid draft when switching and emit only on confirmation. Verify Escape, Cancel, outside dismissal, disabled input, keyboard focus and reduced motion.

Check ProgressIndicator in linear and circular forms with and without waves. Mount both with `wavy: true` at 65% progress. After entry transitions settle, compare frames 250ms apart without touching any controls. Both waves should move, including after closing and reopening the demo. With reduced motion the frames should match. Test zero, half, full and out-of-range progress. Inspect the separation between the active stroke and track, the linear stop dot and the clockwise arc. Switch to unknown progress and verify that the current accessible value disappears. Close the demo to stop its clocks.

For ExtendedFab, toggle `expanded` for each variant in both themes. Check that the icon centers in a square and the label fades without resizing. Verify the hit area changes with the width. Check one activation by pointer, Enter or Space, a stable accessible name, disabled suppression and immediate changes with reduced motion.

Use the target project's existing build system and compatible dependencies. Verify that the native component compiles and integrates without changing its public behavior. Confirm that public inputs, event payloads, ownership of controlled state, component structure, slots, and accessibility mapping match the canonical contract.

For `GridView`, try a 10,000-item model and a partial final row. Check mounted cell count, two independent gaps, fixed and adaptive widths, resize, empty data, hover and press layers, keyboard reveal, and selection after scrolling away and back. Confirm custom content keeps cell input and focus accessible.

For `TimePicker`, test 12 AM and PM, 00 and 13–23 on the inner ring, minute taps and one-minute drags across 59/00. Verify automatic advance after selecting an hour, keyboard entry, invalid drafts, Cancel, disabled state and reduced motion. Check the portrait fallback on a narrow screen.

For `Lists`, compare 56, 72 and 88 dp rows in both variants. Check single-item and outer corners, disabled rows, keyboard focus, pressed feedback and a mid-transition frame. Trigger a trailing action and verify exactly one event with no change to selection. A reduced-motion change should paint the final shape and color immediately.

In a bounded ScrollView hold the handle 10px below the viewport, then 40px below. Check continuous movement at 100 and 400px/s and a changing drop target. Move inside to stop, then above to reverse. Test the speed cap, both boundaries, disable, release and Escape. Only release at a changed index emits a move.

Enable `reorderable` and drag Daybreak below First light by its handle. Check the elevated row, placeholder and displaced neighbor. Expect only `item_reordered` with `item_id: daybreak`, `from_index: 1` and `to_index: 2`. The standalone preview accepts the request. Press Up on the focused handle to reverse it. Check Escape, lost capture, unchanged drops, disabled handles and arrow keys at the ends emit nothing.

## 3. Run behavioral acceptance

Use a fresh component instance for each scenario. Supply its `given` properties/state, deliver the normalized `when` steps, and assert every `expect` item:

- Event assertions count emissions and compare the specified payload fields.
- Value assertions examine resolved public or private state.
- Node assertions examine the resolved property path of an identified node.

Use native test tooling, runtime instrumentation or manual interaction as appropriate. For a controlled component, include an activation whose consumer intentionally does not update the public value. The displayed value must not change until the consumer supplies the new value.

## 4. Run visual acceptance

Render each scenario in the requested target framework. Use the declared logical viewport, matching scale, font, assets, input values, state and stable animation endpoint. Measure each `expect` path and compare it with the expected value. Use the configured `geometry_px` tolerance for geometry and `color_channel` tolerance for colors. Non-numeric semantic values must match exactly. Optional golden images support additional screenshot comparison; use the actual supplied or approved image rather than fabricating one.

Record rendering differences, capture conditions, missing measurements and unsupported features. Never claim an unexecuted screenshot comparison passed.

## 5. Report verification accurately

For each target, separately report:

- Specification validation: passed, failed or not run.
- Native build: passed, failed or not run.
- Behavioral tests: executed scenarios and results.
- Visual tests: actual measurements or screenshots and results.
- Accessibility checks: actual checks and limitations.
- Known deviations and remaining work.

Do not mark the entire component as verified when an essential acceptance check was not run.
