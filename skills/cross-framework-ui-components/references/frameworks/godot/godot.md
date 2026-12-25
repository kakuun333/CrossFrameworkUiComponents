# Godot Engine adapter

Use this guide for Godot 4 UI. Pair it with [GDScript](gdscript.md) or [GDExtension C++](gdextension-cpp.md). Inspect `project.godot`, the engine version, existing scenes, theme and input conventions before selecting APIs. Check the documentation for the project's Godot version.

## Map the contract to the scene

Resolve the [component](../../component-library.md) and its [styles](../../stylesheets.md) before generating native code. Package resolved values and assets with the project. Keep YAML parsing out of the running scene.

| Contract | Godot implementation |
| --- | --- |
| Component | Use a reusable [Control](https://docs.godotengine.org/en/stable/classes/class_control.html) subclass or a scene rooted in a suitable control. Avoid collisions with built-in class names such as `Button`. |
| Properties and state | Expose typed inputs. Keep transient hover, press and animation state private to each instance. |
| Slots and nested components | Give each slot a named child host. Instantiate the mapped child for each occurrence and connect its own `component_events` bindings. |
| Row, column and overlay | Use `HBoxContainer`, `VBoxContainer` or a plain `Control` with anchored children. Let a parent container position its children. |
| Sizing | Map logical dimensions to minimum sizes, size flags, anchors and offsets. For computed sizes implement `_get_minimum_size()` and call `update_minimum_size()` when measurements change. |
| Styles and assets | Map tokens to `Theme` resources, per-control overrides and `StyleBox` resources. Import the specified SVG as a project resource and verify its rendered size, tint and aspect ratio. |

When styles vary by instance, duplicate any shared resource before editing it. Use [custom drawing](https://docs.godotengine.org/en/stable/classes/class_canvasitem.html) for geometry the standard controls cannot express. Draw in local coordinates in `_draw()` and call `queue_redraw()` when visual inputs change.

## Input, focus and accessibility

Follow the [behavior rules](../../behavior.md). Prefer a native activation signal when it covers the contract. Use `_gui_input()` for custom gestures. Handle each gesture once and let decorative children ignore pointer input. Clear transient presses on cancellation or disablement.

For a controlled [Switch](../../../assets/components/inputs/switch/component.yaml), emit `checked_changed` with the proposed `checked` value once. Continue displaying the caller's value until the caller updates it. When synchronizing a toggle-mode [BaseButton](https://docs.godotengine.org/en/stable/classes/class_basebutton.html), use `set_pressed_no_signal()` to avoid a second request.

Keep keyboard and controller navigation on the intended semantic controls. Inspect inherited focus styles for extra outlines and preserve the specified focus feedback. Expose the contract's role, label, state, value and actions through the available accessibility APIs. Report any gaps for the engine version and platform.

## Motion and verification

Apply initial inputs when the control is ready, including inputs set before scene entry. Start eligible motion immediately, stop it on exit and resume it on re-entry. Godot normally calls [`_ready()`](https://docs.godotengine.org/en/stable/classes/class_node.html#class-node-private-method-ready) only once per node. Account for both reusing a node and instantiating a fresh scene. Use elapsed time for continuous motion and cancel superseded tweens. Under reduced motion, show the specified stable frame.

Run the [validation checks](../../validation.md) in the target project. Verify resizing, theme changes, disabled input, keyboard focus and independent instances. For a wavy `ProgressIndicator` at 65%, compare frames 250 ms apart before any interaction and after reopening. Confirm that both the line and ring advance with motion enabled. Record the engine version, renderer, platform and any checks left unexecuted.
