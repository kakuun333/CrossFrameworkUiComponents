# Godot Engine example (GDExtension C++)

**English** · [繁體中文](README.zh-TW.md)

This directory describes the planned example. It currently contains documentation only. The Godot project, native library and build script are still pending.

Read the [shared Godot guide](../../../../skills/cross-framework-ui-components/references/frameworks/godot/godot.md) and the [GDExtension C++ guide](../../../../skills/cross-framework-ui-components/references/frameworks/godot/gdextension-cpp.md). Look up each component in the [registry](../../../../skills/cross-framework-ui-components/assets/components/registry.yaml) and implement it as a C++ control that Godot scenes can instantiate.

## Planned layout

```text
examples/godot/gdextension/cpp/
├── README.md
├── README.zh-TW.md
├── build.py
├── CMakeLists.txt
├── dependencies/
│   └── godot-cpp/
├── src/
│   └── RegisterTypes.cpp
├── project/
│   ├── project.godot
│   ├── components.gdextension
│   └── ui/
│       └── main.tscn
└── tests/
```

## Build and verification plan

Use Godot 4, a compatible `godot-cpp` revision, CMake and a C++ compiler for the target platform. The standalone `build.py` will manage dependencies and builds. Keep intermediate files and outputs under `build/examples/godot/gdextension/cpp/` at the repository root.

1. Compile the native library for the target platform, architecture and build configuration.
2. Copy `project/` into the output directory. Place the library and runtime dependencies at the `res://` paths in `components.gdextension`. Resolve those paths relative to the directory containing the copied `project.godot`.
3. Check loading in both Debug and Release. Verify that a scene can instantiate the registered controls, read and write properties and receive signals.
4. Verify independent change requests with two `Switch` instances. Remove and reattach the controls, then check for duplicate signals and stale node references.
