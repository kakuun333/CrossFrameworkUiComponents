# ReactRoblox Adapter

Read this guide only when the target is ReactRoblox. Inspect the project's React/ReactRoblox package version, Luau conventions, UI hierarchy, and Roblox Studio test setup.

- Implement a reusable React function component using the project's established ReactRoblox package imports. Map inputs to typed props and emitted events to callbacks. Keep controlled props read-only; use private React state for transient values.
- Map portable primitives to suitable Roblox GUI instances, such as container or text/image GUI objects. Map layout to Roblox GUI layouts or explicit positions when necessary. Resolve sizes as logical offsets consistently; do not substitute scale-relative sizing for specified fixed sizes.
- Apply exact sRGB colors, opacity, border, radii, typography and clipping with the appropriate Roblox properties/instances. Account for differences such as multiple-corner radii, shadows, and image fitting rather than silently approximating them.
- Use existing children/slot composition conventions. Map semantic activation to a single compatible interactive GUI target; avoid duplicate callbacks from overlapping GUI input handlers.
- Implement supported transitions with the project's existing animation approach while preserving controlled state semantics. Report unavailable easing, reduced-motion or accessibility mappings.
- Validate within Roblox Studio or the project's established native testing workflow. A browser preview is not proof of ReactRoblox behavior.

This is a baseline adapter guide. It does not contain an actual Roblox renderer or claim that all desktop/web accessibility semantics are available on Roblox.
