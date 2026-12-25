# Godot GDExtension C++ adapter

Read the [shared Godot guide](godot.md) first. Inspect the engine version, `godot-cpp` revision, target platform, architecture, precision and build configuration. Verify compatibility using the project's bindings and the [Godot C++ extension guide](https://docs.godotengine.org/en/stable/tutorials/scripting/cpp/gdextension_cpp_example.html).

## Bind the public API

- Derive the native class from the selected Godot control. Use `GDCLASS` with its actual base class and choose a registered name that avoids engine and project class collisions.
- In `_bind_methods()`, use `ClassDB::bind_method` for methods exposed to Godot. Bind property accessors before registering each `ADD_PROPERTY`. Match the contract's type, default and Inspector hints.
- Register each event with `ADD_SIGNAL` and typed `PropertyInfo` arguments. Preserve event names and payload fields across the native boundary. Use the binding version's virtual method signatures and mark C++ overrides with `override`.

For a controlled `Switch`, the binding inside `_bind_methods()` includes the following signal declaration.

```cpp
ADD_SIGNAL(godot::MethodInfo("checked_changed", godot::PropertyInfo(godot::Variant::BOOL, "checked")));
```

On an enabled activation, call `emit_signal("checked_changed", !checked)` once. The setter stores the caller's value and refreshes the view. Verify that assigning it from a scene or script emits no request.

## Optional contract generation

Use [native sync](../../native-sync.md) for reproducible API fragments. Inspect the actual base class for inherited properties and method or signal collisions before integrating. Delegate inherited properties to the base through the adapter API. Include each fragment once inside the matching class, call its binding function once and initialize children before refreshing. Keep conditional layout, lifetime, signal routing and accessibility in the native implementation. Read all animation entries by target and property, including delays, easing and reduced motion. Verify behavior with the running extension.

## Register and load the extension

1. Register control classes through the project's `godot-cpp` registration API at `MODULE_INITIALIZATION_LEVEL_SCENE`. Register base classes before derived classes.
2. Export the library initialization function and configure its initializer, terminator and minimum initialization level. Match its exported name to `entry_symbol` in the [`.gdextension` descriptor](https://docs.godotengine.org/en/stable/tutorials/scripting/cpp/gdextension_cpp_example.html).
3. Map each supported platform, architecture and debug or release configuration to its packaged library under `res://`. Include required runtime dependencies. Verify that the host project can load the resulting files.

## Lifetime and verification

Initialize C++ members with the contract defaults. Accept property assignments before `_ready()` and synchronize child nodes once available. Respect scene tree ownership of children. Use `godot::Ref<T>` for reference-counted resources and guard references to nodes that may be freed independently. Cancel pending work on tree exit and release extension-owned resources during teardown.

Build the requested configurations with the project's toolchain. Start Godot with the staged project, check extension loading and instantiate the registered class from a scene. Confirm properties and signals are accessible from Godot. Exercise two instances, scene re-entry and destruction, then check for duplicate callbacks, invalid references and leaked objects. Report build, loading and visual results separately.
