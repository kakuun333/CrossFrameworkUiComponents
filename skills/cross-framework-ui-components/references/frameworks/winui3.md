# WinUI 3 Adapter

Read this guide only for WinUI 3. Inspect the existing C#/C++/WinRT project, Windows App SDK version, XAML conventions, build configuration and control architecture.

- Select a reusable control pattern compatible with the host project. Map public inputs to appropriate bindable properties, public notifications to events, and content insertion points to the established content/template mechanisms.
- Treat controlled values as caller-owned. Emit the requested value without writing the caller-owned property or changing visual state prematurely. Keep transient state internal.
- Map layout to suitable XAML panels and explicit placement. Respect logical/device-independent dimensions and the specified box model rather than default control padding or theme decoration.
- Generate reusable visual tree/style/template definitions using explicit paint, typography, geometry, asset and state values. Validate corner, clipping, border, shadow and image-fit semantics.
- Map accessibility role, name, checked state, focus and activation using the project's available WinUI automation and input mechanisms. Use one logical activation path per gesture.
- Map supported animations and easing to the project's native animation approach. Respect reduced-motion capability where available; report limitations.
- Build and run the WinUI 3 project and verify actual native interaction and rendering results. Do not treat a XAML-like web mockup as a tested WinUI component.

This is a baseline adapter guide and intentionally leaves version-specific API selection to the existing project and verified documentation.
