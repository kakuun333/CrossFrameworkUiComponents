# Godot GDScript adapter

Read the [shared Godot guide](godot.md) first. Inspect existing `.gd` and `.tscn` files for scene composition, class names and resource paths. Follow the project's Godot 4 minor version and typed GDScript conventions.

## Public API

- Extend the appropriate control. Use `class_name` when the project needs a globally named type. Use a scene when the editor owns the child hierarchy.
- Declare typed properties and use [`@export`](https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/gdscript_exports.html) for inputs that need Inspector or scene serialization support. Preserve the YAML defaults when no scene override exists.
- Declare typed signals with the contract's payload fields in a consistent order. Connect each child instance separately. Keep connections unique when nodes re-enter the tree.

For a controlled `Switch`, a minimal fragment for the change request looks like this. Connect the existing activation path to `_request_toggle()` once.

```gdscript
signal checked_changed(checked: bool)

@export var checked: bool = false:
    set(value):
        checked = value
        queue_redraw()

@export var disabled: bool = false

func _request_toggle() -> void:
    if not disabled:
        checked_changed.emit(not checked)
```

The parent decides whether to assign the requested value. A property assignment refreshes the view without emitting a request. When extending a class that already exposes `disabled`, reuse the inherited property.

## Scene lifecycle

Setters can run before children are available. Store each input immediately. Guard child updates with `is_node_ready()` and apply all current values in `_ready()` after `@onready` references have resolved. Initialize the display even when every input retains its default.

For reusable scenes, restore ongoing work on subsequent tree entry once child references are valid. Stop processing and cancel active tweens in `_exit_tree()` as needed. Keep editor previews free of application side effects when using `@tool`.

## Verify in Godot

Load the scene in the target project and inspect parser and resource errors. Instantiate two copies, set different inputs before adding them to the tree and confirm the first frame matches each input. Exercise a declined change request, an accepted request and a programmatic update. Verify the signal count, payload and displayed state after each step. Repeat after removing and reattaching one instance.
