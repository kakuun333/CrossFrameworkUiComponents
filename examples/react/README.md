# Example Project (React)

**English** · [繁體中文](README.zh-TW.md)

[Open the live example](https://kakuun333.github.io/CrossFrameworkUiComponents/examples/react/) · [Documentation](https://kakuun333.github.io/CrossFrameworkUiComponents/)

On pushes to the default branch, [GitHub Actions](../../.github/workflows/docs.yml) builds the release version and publishes it alongside the Zensical documentation on GitHub Pages. Run `python scripts/build_docs.py preview` from the repository root to open the example from the local documentation home page.

This example implements the [standard component library](../../skills/cross-framework-ui-components/assets/components/registry.yaml) with React, TypeScript, Vite and CSS Modules. [SettingsPanel](src/SettingsPanel.tsx) places an Image settings icon and two columns labeled Enabled and Disabled inside a Card. Each column shows Filled and Outlined TextFields, three Checkbox states, Switch controls in both positions, RadioButtons for the audio mode, three Slider variants and a Save Changes button. The columns stack on narrow screens.

The theme picker at the top right follows the system by default. Choose Light or Dark to override it. Switching themes preserves form data and leaves the theme out of saved settings. [theme.css](src/theme.css) uses CSS variables and `color-scheme`. After editing the shared themes, run `python scripts/generate_theme_colors.py` from the repository root to regenerate both examples' palettes.

Only Email is checked initially, so All shows a dash. Click All or focus it and press Space to select both channels. Repeat to clear them. All tracks individual changes to Email and SMS. The Disabled column keeps its initial state.

![Light settings panel](../../tests/screenshots/react/default.png)

![Dark settings panel](../../tests/screenshots/react/dark.png)

## Run the example

Install Python 3.10+, Node.js (20.19 or later in the 20.x series, or 22.12+) and npm. Run these commands from the repository root.

```shell
python examples/react/build.py run
python examples/react/build.py build --config release
python examples/react/build.py test
python examples/react/build.py build-and-test --non-interactive
```

Omit the action to open the menu or use `--help` to list options. Use `--verbose` to print commands. With `--non-interactive`, specify an action because the script closes standard input. The `clean` action clears `build/examples/react/` and `rebuild` cleans before building. For a standalone download, run `python build.py` in the example directory. Output goes to `../build/examples/react/`.

The `build` action defaults to release. Use `--config debug` for source maps and unminified output. The `run` action starts the Vite development server by default. With `--config release` it builds first and then starts the preview. Tests compile a separate entry point.

The script checks the Node.js version, package.json and package-lock.json to decide whether to run `npm ci`. Pass `--force-install` to reinstall. Open the local URL printed by Vite and press Ctrl+C to stop. To run npm directly, change to `examples/react/` and run `npm ci` first.

- `npm run typecheck` runs strict TypeScript checks.
- `npm run build` checks types and then builds into `build/examples/react/dist/` at the repository root.
- `npm run verify -- --install-browser` installs Chromium Headless Shell if needed. Once installed, use `npm run verify`. Playwright loads the page and component fixtures compiled in memory by Vite without opening a local port. Production builds exclude the test entry point.

Run `python skills/cross-framework-ui-components/scripts/validate_library.py` from the repository root to validate shared contracts and the registry. Review the explicit browser assertions in `tests/verify.mjs` after changing a contract.

The defaults and disabled conditions live in `src/settings.ts`. Save Changes calls `onSave(values)` with `profileName`, `email`, `sms`, `mono`, `volume`, `balance`, `rangeStart`, `rangeEnd` and four switch values. The entry point in `src/main.tsx` logs these values to the browser console. Reloading restores defaults. Keep the relative paths to the standard build icons under `skills/cross-framework-ui-components/assets/icons/`.

## ButtonGroup

The Profile gallery uses a `standard` [ButtonGroup](src/components/ButtonGroup.tsx) with `selectionMode="none"` for the previous and next layouts. Pressing a button increases its width by 15%, borrowing space from its neighbors. Use `connected` for a segmented selector. The inner corners expand into a pill on selection.

```tsx
const [alignment, setAlignment] = useState<string[]>(['left'])
return <ButtonGroup variant="connected" size="s" selectionMode="single"
  selectedIds={alignment} selectionRequired
  onSelectedIdsChanged={({ selectedIds }) => setAlignment(selectedIds)} />
```

The default items are Left, Center and Right. Each custom entry in `items` needs a unique `id`, a `label` and optionally `disabled`. Sizes include `xs`, `s`, `m`, `l` and `xl`. Use `selectionMode="multiple"` for multiple selections. Supply a valid initial selection for required groups. The group prevents deselecting the last item. The caller receives the full list of IDs and decides whether to apply it.

## Recorded results

- TypeScript and the Vite production build passed. Chromium tests used a 320 × 180 component window to inspect DOM geometry, computed styles and callback logs.
- Full-page tests covered three theme modes, four text fields, six checkboxes, six switches, two radio groups, six sliders and two save buttons. Auto Save and Cloud Sync demonstrate disabled states and stay out of saved data. Developer Mode remains disabled. Tab order covers the actions menu, theme help, three theme options, two editable fields, three enabled checkboxes, three enabled switches, audio mode, volume, balance, both range thumbs and Save Changes.

### Card

The default `variant` is `elevated` with a subtle shadow. The `filled` variant changes the container tone and `outlined` adds a 1 px border. Set `backgroundColor` to change the fill while preserving shadows and borders.

The `children` prop supplies content. The outer group stays out of the Tab order. The inner layout stacks content vertically with start alignment. A browser-resolvable background image URL produces a centered cover crop over the fill. Rounded corners clip the children.

| Case | Result |
| --- | --- |
| content_spacing | Gap overridden to 8 px |
| default_surface | #F7F2FA, 12 px radius, 16 px padding, 12 px gap |
| custom_surface | #211F26, 0 px radius |

### Image

[Image](src/components/Image.tsx) defaults to a 400 × 300 `no-image.svg`. Tests cover alternative text, custom sources, rounded corners and four fitting modes. The settings icon in the header uses empty alternative text to avoid repeated announcements.

### TextField

[TextField](src/components/TextField.tsx) defaults to 280 px wide. The panel sets `--text-field-width` to fill each column. It uses Roboto with Inter as a fallback. Tests cover outlined and filled fields, focused labels, errors, read-only and disabled states and rejected edits. The full-page test enters Player 12 in Filled and then Player 123 in Outlined, checks all four fields and verifies saved values.

### ScrollView 和 Scrollbar

從 Demos → Scroll views 開啟播放清單與水平分類。拖曳滑塊、點擊軌道翻頁，或聚焦捲軸後用方向鍵、Page Up、Page Down、Home、End 操作。

[ScrollView](src/components/ScrollView.tsx) 支援 `vertical`、`horizontal`、`both`。指定容器高度，將子元件直接放入其中。傳入 `scrollbarPlacement="reserved"` 可預留空間。獨立使用 [Scrollbar](src/components/Scrollbar.tsx) 時，將 `controls` 指向被控制的元素 ID，並在 `onPositionChanged` 接受新的 `position`。

### SplitButton

Audio displays enabled and disabled [SplitButton](src/components/SplitButton.tsx) controls side by side. Save stores settings. The arrow menu also offers navigation to Home or Profile after saving. With the arrow focused, press Down or Up to open on the first or last item. Escape closes the menu and restores arrow focus. Empty `items` disable only the arrow.

Set `size` to `extra_small`, `small`, `medium`, `large` or `extra_large`. Set `color` to `filled`, `tonal`, `elevated` or `outlined`. Opening rotates the arrow 180° and fully rounds the trailing button. Reduced motion applies the state immediately.

### Search

[Search](src/components/Search.tsx) supports keyboard, mouse and touch. Home defaults to `app_bar` for global search. Type `ol`, select Volume with the arrow keys and press Enter to open Audio. The trailing icon switches between global search and the current page's `bar`. Clear restores suggestions. Escape closes the list and keeps the text.

Use `showScrim` to enable the optional 32% scrim. The list slides and fades on open and close. Continued typing updates only the results. Reduced motion skips transitions and ripples.

### DatePicker

Open **Demos** to try [DatePicker](src/components/DatePicker.tsx). All three fields share a date. Docked commits immediately. Modal opens a calendar and Modal input opens a text field. Both dialogs support switching modes. OK applies the draft and Cancel or Escape discards it. Use `YYYY-MM-DD` from 1900 through 2100.

An outline marks today and a filled circle marks the selection. Select the month heading to change years. Arrow keys move by day or week. Page Up and Page Down move by month.

```tsx
const [date, setDate] = useState('')
return <DatePicker variant="modal_input" label="Start date" selectedDate={date}
  onSelectedDateChanged={({ selectedDate }) => setDate(selectedDate)} />
```

Set `today` to override the local date for a deterministic test.

### ProgressIndicator

Open **Demos → Progress indicators**. Adjust progress with the slider, toggle **Indeterminate** for an unknown total and use **Wavy track** to toggle waves. Cover downloads use a line and settings sync uses a ring.

[ProgressIndicator](src/components/ProgressIndicator.tsx) shares SVG drawing code with the documentation preview. Pass `progress` as a fraction from 0 to 1. Keep the shape and wave configuration consistent for each task. Indeterminate progress omits `aria-valuenow`. Reduced motion uses a static frame.

```tsx
import { ProgressIndicator } from './components/ProgressIndicator'

<ProgressIndicator variant="linear" progress={0.65} wavy accessibleName="Downloading covers" />
<ProgressIndicator variant="circular" indeterminate accessibleName="Syncing settings" />
```

Run `build-and-test` to check both shapes, waves, progress updates and accessibility attributes and generate `progress-indicator.png` for comparison.

### Snackbar

Save Changes and Copy link show a [Snackbar](src/components/Snackbar.tsx) at the bottom for four seconds. A failed copy uses `durationMs={0}` to keep the message visible. Select Retry to try again or the close icon to dismiss. Control visibility with `open` and handle actions and dismissal through `onActionActivated` and `onDismissed`. The timer pauses while the action button has focus or the pointer hovers over an actionable message.

Keep one Snackbar mounted and toggle `open`. Buttons disable immediately on exit. The bar disappears after fading and shrinking. Reopening the same message reverses the animation. Only the latest replacement appears, with a fresh countdown starting on entry. Change `messageId` to restart the timer for repeated text. Reduced motion skips transitions, state animations and press ripples.

### Tooltip

[Tooltip](src/components/Tooltip.tsx) supports `plain` and `rich`. Hover over System, Light or Dark or focus one with Tab to see a Plain hint. The information button opens Rich help with a title, description and Got it button. Escape or an outside click dismisses it. `TooltipButton` places the tooltip in the browser's top layer above the button, falling back below when space is tight. A 500 ms touch hold leaves the theme unchanged.

Both tooltip variants scale from the center and fade. Entry takes 150 ms (80% → 100%) and exit takes 100 ms (100% → 80%). Interaction stops immediately on exit. The tooltip hides when the animation ends. Reversals continue from the current frame. Reduced motion switches instantly.

### ExtendedFab

On Profile, **Save changes** saves the current settings and moves above the Snackbar. The bottom-right action becomes **Edit profile** on Home and **Quick actions** on Audio. The Demos page has no floating action.

Use [ExtendedFab](src/components/ExtendedFab.tsx) when the primary action needs a label. Set `variant` to `small`, `medium` or `large`. The parent sets `expanded` based on scrolling direction or available space. The collapsed button keeps its icon and accessible name.

```tsx
import { ExtendedFab } from './components/ExtendedFab'

<ExtendedFab variant="medium" label="Save changes" expanded={showLabel} onActivated={save} />
```

Run `build-and-test` to check all three sizes, the width spring, label fades and reduced motion in the [test fixture](tests/fixture.tsx).

### FloatingActionButton

The pencil [FloatingActionButton](src/components/FloatingActionButton.tsx) at the bottom right of Home opens Edit profile. It stays fixed during scrolling and moves above the Snackbar. Place it outside the scrolling area. Choose `fab`, `medium` or `large` with `variant` and handle `onActivated`. Toggle `shown` to animate scale and opacity. Reduced motion applies changes immediately.

### FabMenu

Open [FabMenu](src/components/FabMenu.tsx) at the bottom right of Audio to open Demos, save changes or edit the profile. Control visibility with `expanded` and `onExpandedChanged` and handle actions through `onItemActivated({ itemId })`. Supply two to six items with `id`, `icon` and `label`. Arrow keys cycle through items. Escape closes the menu and returns focus to the FAB.

### Divider

[Divider](src/components/Divider.tsx) marks group boundaries when spacing alone is unclear. Open **⋮** to see a horizontal line above Reset settings. The standard side sheet uses a vertical line along its edge. Use `<Divider insetStart={16} insetEnd={16} />` to align the line with inset content. For `orientation="vertical"`, provide a container with a defined height. The decorative line follows the host's motion.

### Lists

Open **Demos → Scroll views**. The playlist starts in alphabetical order. Toggle **Segmented lists** to separate rows and round the outer ends. Choose a track to highlight it or use its info button to see details while keeping the selection.

Drag a track by its handle or focus the handle and press Up or Down. Escape cancels a drag. Set `reorderable` to show handles and use `handleLabel` to localize their names. The owner handles `onItemReordered({ itemId, fromIndex, toIndex })` by removing the track from a copy of `items`, inserting it at the final zero-based index and passing back the copy.

Inside a ScrollView, hold the pointer above or below the viewport to scroll continuously. Each pixel beyond the edge adds 10 px/s up to 960 px/s. Move back inside, release or cancel to stop. The target follows the actual scroll offset.

[Lists](src/components/Lists.tsx) accepts ordered records with unique string IDs and headlines. Optional fields are `leadingIcon`, `overline`, `supportingText`, `trailingText`, `actionIcon`, `actionLabel` and `disabled`. Update `selectedId` from `onItemActivated` and handle `onActionActivated` separately. Both callbacks receive `{ itemId }`.

### GridView

Open **Demos → Cover grid** to browse 10,000 entries using five sample covers. [GridView](src/components/GridView.tsx) accepts records with a unique string `id` and a `label`. Set `columns` to a fixed count or use 0 with `minItemWidth` for adaptive columns. Set `itemHeight`, `rowGap`, `columnGap` and a bounded viewport height through `style`. The default viewport is 320 px tall.

Use `renderItem(item, index, selected)` for custom noninteractive content. Bind `selectedIds` and accept `onSelectedIdsChanged({ selectedIds })` for `single` or `multiple` selection. The viewport retains one extra row on each side. Use arrows, Home, End, Page Up or Page Down to move and Space or Enter to select.

### LoadingIndicator

Use [LoadingIndicator](src/components/LoadingIndicator.tsx) for work of unknown duration. Bind `active` to loading state and describe the task with `accessibleName`. The `default` variant has a transparent background and `contained` adds a circular surface. If the task will later report a percentage, use `ProgressIndicator` from the start.

On Profile, drag the cover gallery heading down at least 56 px and release, or select **Refresh covers** to reload local SVGs. The contained indicator appears only during loading and decoding. Leaving the page cancels the request. The component and preview share the interpolation and rotation code for seven outlines. Reduced motion shows a static shape.

### IconButton

The Copy link [IconButton](src/components/IconButton.tsx) copies the Material 3 icon button page URL. The browser must allow clipboard writes. Hover or keyboard focus reveals the `label`. The bookmark uses `variant="toggle"`. The caller handles `onSelectedChanged` and updates `selected` to switch between `icon` and `selectedIcon`.

### VerticalMenu

Click ⋮ next to the title or press Up or Down on the trigger to open [VerticalMenu](src/components/VerticalMenu.tsx). Save changes calls the existing save handler. Save a copy demonstrates a disabled item that can receive focus but cannot run.

`VerticalMenuButton` handles positioning and visibility. Supply actions through `items` and handle `onItemActivated({ itemId })`. Arrow keys cycle through items, Home and End jump to the ends and Enter or Space activates. Escape closes the menu and restores trigger focus. Tab and outside clicks also dismiss it.

The menu scales around an origin determined by the trigger position. Opening and closing use a Fast Spatial spring for scale (80% to 100%) and Fast Effects for opacity. Closing disables interaction immediately and removes the overlay after the animation. Reopening cancels pending removal. The button and enabled items support hover transitions, press feedback and ripples. Reduced motion applies changes instantly.

Menu items and the ⋮ button have no focus outline. Keyboard focus uses a 10% primary overlay. Opening by mouse or touch preserves the first item's normal background.

### BottomSheet and SideSheet

Choose **Demos** in the navigation rail. The page shows a cover grid, dropdown menus, progress indicators and scroll views together. **Edit profile** opens the editor and **Sleep timer** goes to Audio. Select covers, then choose **Open sheet → View details** to review your selection. Compact and medium layouts below 840 px use [BottomSheet](src/components/BottomSheet.tsx). Wider layouts use [SideSheet](src/components/SideSheet.tsx). The bottom sheet sits at the bottom center with a maximum width of 640 px. Standard mode keeps the main screen interactive. Use Back to return to the selection count. Focus mode opens a modal sheet. Show alongside restores standard mode.

The bottom sheet opens to fit its content. Click the handle or press Up or Down to change position. A collapsed standard sheet exposes 56 px. Tall modal sheets can stop halfway up the window. Dragging to the bottom, selecting Close, pressing Escape inside the sheet or clicking the modal scrim requests dismissal. Keep the component mounted during exit.

```tsx
const [open, setOpen] = useState(false)
return <>
  <button onClick={() => setOpen(true)}>Show help</button>
  <BottomSheet open={open} variant="modal" title="Sleep timer" closeLabel="Close"
    handleLabel="Adjust sheet height" onDismissed={() => setOpen(false)}>
    <p>Set minutes and seconds in Audio.</p>
  </BottomSheet>
</>
```

### Carousel

On Profile, select Next layout to compare six [Carousel layouts](src/components/Carousel.tsx). Drag, scroll, click an item or use the arrow keys to navigate. Home and End jump to the ends. Full-screen mode fills the assigned area and uses Up and Down to turn pages.

Carousel focus has no outline. Keyboard navigation applies a 10% primary overlay to the current image. The white inner border in both uncontained layouts marks the current item independently of focus.

Each entry in `items` requires `source` and `altText` and may include `label`, `aspectRatio` or `video`. Videos use the image as a poster. Click the current item or press Enter to play or pause. Update `currentIndex` through `onCurrentIndexChanged` and set `alignment="center"` for centered items. The browser example and documentation preview share scroll and crop calculations.

### Dialog

[Dialog](src/components/Dialog.tsx) uses the browser's native `showModal()`. Select **⋮ → Reset settings** to open a `basic` dialog with Cancel focused. Only Reset restores the form defaults. The theme and current page stay unchanged. Click the scrim or press Escape to cancel.

Edit profile opens a `full_screen` dialog. Apply commits the name and notification channels and stays disabled for an empty name. Closing discards the draft. Control visibility with `open` and close after handling `onConfirmed` or `onDismissed`.

### Badge

[Badge](src/components/Badge.tsx) displays a dot on Home, `8` on Profile and `999+` on Audio. Add `badge: { variant: 'large', label: '8', description: '8 notifications' }` to a navigation item. Use `variant: 'small'` for a simple activity hint. Omit `badge` to hide it. The button exposes `description` to assistive technology.

### ExposedDropdownMenu

Open **Demos → Dropdown menus**. [ExposedDropdownMenu](src/components/ExposedDropdownMenu.tsx) combines a text field and a toggle arrow. Size uses the default `read_only` mode and City uses `editable`. Type `yo` to find New York and Tokyo. Use Up and Down to navigate, Enter to select and Escape to cancel. Filtering leaves the selected value unchanged.

Pass `items` and `selectedId` and accept the new ID in `onSelectedIdChanged={({ selectedId }) => setCity(selectedId)}`. Give each item a unique `id` and a visible `label`. Use `disabled` to disable individual items.

### TimePicker

Open Demos → Time pickers for inline wheels, the 24-hour switch and Open dial. Use Enter time for numeric input. Tap an hour to advance to minutes, then drag for one-minute precision. Only OK commits the dialog draft.

### ScrollField

In scrolling mode, dragging numbers or selecting all page text leaves the digits unselected. Click the center or press Enter to edit, select, copy or replace the number. Returning to scrolling mode clears text selection inside the field.

With `disabled={true}`, dragging, scrolling, tapping and typing leave the number unchanged and suppress `onValueChanged`. Disabling during interaction cancels the drag, animation and pending input and centers the committed value. The surrounding page remains scrollable.

Open Sleep timer on Audio. The minutes [ScrollField](src/components/ScrollField.tsx) uses medium and ranges from 0 to 999. Seconds use small and wrap independently from 00 to 59. For four digits set `size="large"` and `maximum={9999}`. Drag, scroll or click adjacent numbers to adjust. Click the center or press Enter to type. Enter or focus loss commits a valid value. Escape cancels. Save Changes prints `timerMinutes` and `timerSeconds`.

### NavigationRail

On selection, the old indicator shrinks, the new one expands and the page fades in. Press ripples stay inside the pill. Expansion and collapse use a spring curve sampled every 16 ms. Labels move halfway through. Reduced motion skips the animation.

[NavigationRail](src/components/NavigationRail.tsx) starts at 96 px wide. The menu button expands it to 220 px and moves labels beside the icons. Home shows the settings overview. Profile shows the name and notification channels, Audio shows the audio mode and sliders, and Demos groups the interactive component examples. More is disabled. The parent handles `onSelectedIdChanged` and `onExpandedChanged` separately. Changing pages preserves unsaved values. Below 740 px the rail becomes a horizontal row.

### RadioButton and Slider

[RadioButton](src/components/RadioButton.tsx) uses native radio inputs with a shared `name` per group. Pass the current choice through `selected` and handle requests with `onSelectedChanged`. Tab focuses the selected item. Arrow keys switch between Stereo and Mono.

[Slider](src/components/Slider.tsx) uses a native range input and reports values through `onValueChanged`. The default `steps={0}` allows continuous dragging. This example uses `steps={9}` for 10% increments from 0% to 100%. Home and End jump to the limits.

Volume uses the default `standard` variant. Balance uses `centered` and fills from 0, the midpoint between −50 and 50. Range uses `range` with `startValue` and `endValue` controlling two thumbs. The `onRangeChanged` callback reports both endpoints together. Tab moves between thumbs. Arrow keys can move a thumb up to the other thumb's position.

### Checkbox

[Checkbox](src/components/Checkbox.tsx) uses `aria-checked="mixed"` for partial selection. The `indeterminate` state takes precedence over `checked`. Tests cover the 48 × 48 px hit area, 18 × 18 px box, error styling, disabled state and a parent ignoring change requests.

The background and SVG path scale together from 60% to 100% over 350 ms on check and back to 60% over 150 ms on uncheck. Each fade takes 50 ms. The long stroke grows from the bend. Three vertices morph into a dash over 350 ms for partial selection. Tests inspect intermediate and final frames on Chromium's animation timeline and verify immediate changes when disabled or under reduced motion. Switch still uses `check.svg`.

### Switch

A native button exposes the switch role, aria-checked, accessibleName and disabled. The parent owns checked. Only a native click triggers onCheckedChanged. The focused track has a 0 px border and a 16 px radius. When checked, the 24 px white thumb contains a centered 16 px purple `check.svg`. The pressed thumb grows to 28 px.

| Case | Result |
| --- | --- |
| enable_switch, disable_switch | One request each for true and false respectively. Ignored requests leave the original false and true values intact. |
| disabled_activation | Zero requests |
| unchecked_default | 52 × 32 px, #E6E0E9, 2 px stroke, 16 px thumb at x = 8 px |
| checked_focused | #6750A4, thumb at x = 24 px, no focus outline |
| disabled_checked | Disabling a focused switch gives 0.5 opacity with the thumb at x = 24 px |

The track background and thumb translation both reported transitionend at 150 ms with ease-in-out and zero delay. The aria-checked value updates immediately. Both transitions take 0 ms under reduced motion.

### Button

A `variant="default"` button calls `onActivated()`. A `variant="toggle"` button exposes the supplied `selected` value through `aria-pressed` and calls only `onSelectedChanged({ selected })`. Both support `color` values `elevated`, `filled` (default), `tonal`, `outlined` and `text`.

```tsx
<Button variant="toggle" color="tonal" label="Pin" selected={pinned}
  onSelectedChanged={({ selected }) => setPinned(selected)} />
```

Buttons measure at least 88 px wide and 40 px high with 16 px horizontal padding. Single-line labels use Inter 14 px at weight 500 with 20 px line height and ellipsis overflow. The radius changes from 20 px at rest to 12 px when selected and 8 px while pressed.

| Case | Result |
| --- | --- |
| enabled_activation, disabled_activation | One activation when enabled and zero when disabled. Disabled text uses 38% opacity and the fill or outline uses 10%. |
| cancel_press | Dispatching pointercancel restores hover color. Releasing outside produces zero callbacks. |
| default_button | 40 px tall, #6750A4, Save label |
| pressed_focus | Press or keyboard focus adds a 10% overlay in the text color. |

Hover uses an 8% text-color overlay. State layer and corner transitions take 100 ms with ease-out and 0 ms under reduced motion.

## Screenshots and Slint comparison baseline

Capture in a fresh Chromium context at 896 × 912 CSS px, DPR 1, 100% zoom and normal motion. Wait for Inter to load and animations to finish. Each run writes PNGs to `build/examples/react/screenshots/` and preserves the [reference images](../../tests/screenshots/react/). Tests use explicit assertions. Pixel-by-pixel comparison remains manual.

| Filename | Action |
| --- | --- |
| default.png | Load System on a light OS theme with no focus |
| search-app-bar.png | Search globally for OL to list Volume |
| split-button.png | Open the save menu on Audio |
| split-button-sizes.png | Show XS to XL buttons in enabled and disabled states |
| search-bar.png | Search for a on Audio to show matches |
| vertical-menu.png | Open Project actions with Down and focus Save changes |
| tooltip-plain.png | Show the short hint above System |
| tooltip-rich.png | Show theme help and Got it below the information button |
| navigation-expanded.png | Expand the rail with Home selected |
| slider-dragging.png | Hold the Balance thumb in dark mode to show a negative value |
| dark.png | Load System on a dark OS theme with no focus |
| switch-checked.png | Click Notifications to turn it on and keep focus |
| switch-unchecked.png | Press Space to turn Notifications off and keep focus |
| button-hovered.png | Clear focus and move the pointer over the button |
| button-pressed.png | Hold the mouse button down and retain focus |
| button-focused.png | Move the pointer away and focus the button with Tab |
| buttons-and-cards.png, buttons-and-cards-dark.png | Compare three card variants and five button colors in normal, unselected and selected states in light and dark themes |

### Implementation choices and platform mappings

- Inter comes from `@fontsource-variable/inter@5.3.2`, Google Fonts v21, using the Latin normal variable font `files/inter-latin-wght-normal.woff2`. Its SHA-256 is `7607354f1c7c3affaa83d5efbc70b35528d5f4a9d2976f5537c21a5ffc9caa90`. Font synthesis and automatic optical sizing are off. Letter spacing is normal and English text runs left to right.
- The title line height is 30 px. Setting labels use on_surface (#1D1B20 in light mode, #E6E0E9 in dark mode), 16 px, weight 400 and 24 px line height. Developer Mode retains the same text color and weight. The entire disabled switch has 0.5 opacity. The 32 px switch sets the row height. Labels and controls sit at opposite ends with a minimum 12 px gap. Only the switch accepts input.
- At 896 × 912 the card measures 632 × 870 px with its top-left corner at (180, 21). Columns measure 280 px each with a 24 px gutter, 20 px between groups and 48 px slider rows.
- The example uses logical CSS pixels, border-box and sRGB. The easing names ease_in_out and ease_out map to ease-in-out and ease-out. Buttons and switches support keyboard focus without outlines. Switches reflect the Boolean checked state in aria-checked.

## Remaining verification

See the [Slint C++ example](../slint/cpp/README.md) for its test results. Both examples use Inter. Font versions and pixel-level rendering across frameworks still need comparison. Browser tests cover Chromium. Other browsers, physical touch devices, screen reader output, external Card images and long-label truncation remain untested.
