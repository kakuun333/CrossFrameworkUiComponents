# Behavior and Interaction Contract

## Ownership

- **Controlled:** The consumer owns the public value. The component reads it and emits change requests without mutating it. Private transient state, such as focus, hover or pressed state, is permitted.
- **Uncontrolled:** Component-owned private state is the source of truth for its value. Public properties can configure its initial or other behavior as explicitly specified.
- **Stateless:** No persistent component-owned state; behavior may emit events based on inputs.
- **Hybrid:** Only use when the specification clearly documents which independent values are controlled and which are internal. Never allow two sources of truth for one value.

Initialize inputs and internal state, resolve visual conditions, and process declared interaction actions in order. External property updates trigger re-resolution even when interaction is disabled.

## Child event forwarding

For each [component event binding](specification.md#forwarding-child-events), connect the child's public callback or signal on the named instance. Emit the mapped parent event once when the child emits. Read the child payload at that moment. Keep subscriptions unique across renders and disconnect them when the instance is replaced or disposed. An unbound event stays local to the child.

For two controlled switches, activate each separately and verify that only its mapped event fires. Reject the request and check the original value persists. Accept the next request by updating the corresponding input and check that this update emits no extra event.

## Normalized triggers

`activate` represents one semantic user activation by click, tap, keyboard or accessible action. Map it once per activation. Do not separately emit one event for a mouse-up handler and another for a native click handler.

Other normalized triggers are pointer_enter, pointer_leave, pointer_down, pointer_up, focus_in, focus_out, key_down, key_up, value_changed, scroll and cancel. Keyboard triggers use the normalized key names from the schema. Include the event context only if the framework supplies a corresponding normalized field; never fabricate values.

Optional normalized event fields include `value` (input value), `key`, `x`, `y`, `delta_x` and `delta_y` (logical-pixel positions and deltas relative to the target). Event values are available during the handling of a trigger only. Do not reference them in persistent node layout or variant conditions.

## Actions

- `emit_event`: Emit the declared public event exactly once at the action position using the resolved typed payload. Include all required payload fields; do not invent undocumented fields.
- `set_state`: Assign the resolved value to a declared internal state field. Do not assign public properties or design tokens.

For each trigger, evaluate the matching interaction's guard before running its actions, then process actions in declaration order. Re-evaluate context after state assignment. Re-render from the resulting state and current public inputs. Events are notifications, not automatic property mutations.

An interaction on a disabled node is blocked for user activation, pointer-down/up, key-down/up, and value-changing input. Handle focus loss, pointer leave and cancel when necessary to clear transient state even if a node has become disabled. Keep this behavior consistent between mouse, touch, and keyboard.

## Accessibility

Expose the root accessibility contract as the root semantic element. Per-node accessibility applies to that node. Merge explicitly provided root-node semantics with the component-level contract, with the component-level contract taking precedence. Do not announce decorative child nodes as separate controls. Expose current state, enabled/disabled value and focus behavior where the platform supports them. If accessibility or input capabilities are unavailable, disclose the specific limitation.

Animations are presentation-only. They must not postpone the logical state update or event emission. Respect reduced-motion preferences when the target exposes them; otherwise report the limitation and preserve the requested default animation behavior.
