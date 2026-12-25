# Godot Engine example (GDScript)

**English** · [繁體中文](README.zh-TW.md)

This directory describes the planned example. It currently contains documentation only. The Godot project and build script are still pending.

Read the [shared Godot guide](../../../skills/cross-framework-ui-components/references/frameworks/godot/godot.md) and the [GDScript guide](../../../skills/cross-framework-ui-components/references/frameworks/godot/gdscript.md). Look up each component in the [registry](../../../skills/cross-framework-ui-components/assets/components/registry.yaml) and preserve its properties, events, styles and acceptance criteria.

## Planned layout

```text
examples/godot/gdscript/
├── README.md
├── README.zh-TW.md
├── build.py
├── project.godot
├── ui/
│   ├── main.tscn
│   └── main.gd
└── tests/
```

## Build and verification plan

Use a Godot 4 version that supports the required GDScript syntax. The standalone `build.py` will check the engine version, copy the project, import resources and launch the example. Keep the working copy, import cache and outputs under `build/examples/godot/gdscript/` at the repository root.

Start with two controlled `Switch` instances. Have the parent accept the first switch's change request and decline the second. Verify that only the first switch changes and that each activation emits one signal. Reload the scene and check the initial values and signal connections.
