# Example Project (Slint C++)

**English** · [繁體中文](README.zh-TW.md)

This Slint and C++23 example implements the same settings panel as the [React example](../../react/README.md) using the [standard component library](../../../skills/cross-framework-ui-components/assets/components/registry.yaml). A Card contains an Image beside the title and two columns labeled Enabled and Disabled. Each column shows Filled and Outlined TextFields, three Checkbox states, Switch controls in both positions, RadioButtons for the audio mode, three Slider variants and a Save Changes button.

The theme picker at the top right follows the system by default. Choose Light or Dark to override it. Switching themes preserves form data and leaves the theme out of saved settings. The global `Theme` in [theme.slint](ui/theme.slint) reads `Palette.color-scheme`. After editing the shared themes, run `python scripts/generate_theme_colors.py` from the repository root to regenerate both examples' palettes.

Only Email is checked initially, so All shows a dash. Click All or focus it and press Space to select both channels. Repeat to clear them. All tracks individual changes to Email and SMS. The Disabled column keeps its initial state.

## Build and run

The CMake project is `CrossFrameworkUiComponentsExampleSlint`. Install CMake 3.21+, a C++23 compiler, Rust 1.96+ and Cargo. Windows x64 builds use MSVC and the Windows SDK. The first build fetches Corrosion and the Cargo dependencies.

You also need Python 3.10+ and Git. The script initializes the Slint submodule if missing. For a standalone download, it fetches the pinned revision into `dependencies/slint`. Pass `--force-install` to resync dependencies. Run these commands from the repository root.

```shell
python examples/slint/cpp/build.py run
python examples/slint/cpp/build.py build --config release
python examples/slint/cpp/build.py build-and-test --config debug --non-interactive
```

Omit the action to open the menu or use `--help` to list options. Use `--verbose` to print commands. With `--non-interactive`, specify an action because the script closes standard input. The `clean` action clears `build/examples/slint/cpp/` and `rebuild` cleans before building. For a standalone download, run `python build.py` in the example directory. Output goes to `../build/examples/slint/cpp/`.

The script prefers Ninja Multi-Config. Select another generator with `--generator "Visual Studio 18 2026"` or point to a local Corrosion checkout with `--corrosion .cache/slint-corrosion-0.6.1`. Configurations include `debug` (default), `release`, `rel-with-deb-info` and `min-size-rel`. The following paths assume Windows x64 and Ninja Multi-Config.

| Purpose | Path from the repository root |
| --- | --- |
| CMake working directory | `build/examples/slint/cpp/cmake/windows/x64/ninja-multi-config/` |
| Intermediate Cargo files on Windows | `build/examples/slint/cpp/cargo/` |
| Debug executables and DLLs | `build/examples/slint/cpp/windows/x64/debug/` |

The UI entry point is [app-window.slint](ui/app-window.slint). Save Changes prints `profile_name`, `email`, `sms`, `mono`, `volume`, `balance`, `range_start`, `range_end` and four switch values to the console through `src/main.cpp`. Restarting restores the defaults. The build references standard icons under `skills/cross-framework-ui-components/assets/icons/`. Preserve their relative paths.

## ScrollView 和 Scrollbar

從 Demos → Scroll views 測試垂直播放清單和水平分類。拖曳滑塊會即時移動內容，點軌道可翻頁。使用 [ScrollView](ui/scroll-view.slint) 時，指定視窗大小，並依子元件的自然尺寸設定 `content-width`、`content-height`。可選擇 `scrollbar-placement: reserved` 預留空間。[Scrollbar](ui/scrollbar.slint) 可獨立接收 `position` 和 `viewport-fraction`，透過 `position-changed` 提出捲動請求。

Slint 的 Flickable 使用平台邊界行為，沒有套用 Web 的 `overscroll` 選項。無障礙介面使用可調整的 slider 角色。

## SplitButton

Place SplitButton at the window level and supply `window-width` and `window-height` so the menu can open above or below the button. The main button emits `activated` and menu items emit `item-activated(id)`. Empty `items` disable only the arrow. Choose XS through XL with `size` and select `filled`, `tonal`, `elevated` or `outlined` with `color-option`.

## ButtonGroup

The Profile gallery uses a standard [ButtonGroup](ui/button-group.slint). Pressing a button increases its width by 15%, borrowing space from its neighbors. Set `selection-mode: none;` to handle actions through `item-activated`. This connected group implements a segmented selector with the default Left, Center and Right items.

```slint
import { ButtonGroup } from "button-group.slint";
export component AlignmentPicker inherits Rectangle {
    in-out property <[string]> alignment: ["left"];
    ButtonGroup {
        variant: connected;
        size: s;
        selected-ids: root.alignment;
        selection-required: true;
        selected-ids-changed(ids) => { root.alignment = ids; }
    }
}
```

Available sizes are `xs`, `s`, `m`, `l` and `xl`. Supply an initial selection when required. Use `selection-mode: multiple;` for multiple selections. [ButtonGroupModels.h](src/ButtonGroupModels.h) provides array operations. Export `ButtonGroupModels` from the window entry point, include the helper after the generated window header and call `bind_button_group_models(ui->global<ButtonGroupModels>());` before showing the window, as in [main.cpp](src/main.cpp). The callback returns the proposed ID list. The selection stays unchanged until the caller updates it.

## DatePicker

Open **Demos → Date pickers** to try [DatePicker](ui/date-picker.slint). The three stacked fields below Sheets share a date. Docked commits immediately. Modal opens a calendar and Modal input opens a text field. Both dialogs support switching modes. OK applies the draft and Cancel or Escape discards it. Use `YYYY-MM-DD` from 1900 through 2100.

An outline marks today and a filled circle marks the selection. Select the month heading to change years. Arrow keys move by day or week. Page Up and Page Down move by month.

```slint
import { DatePicker } from "ui/date-picker.slint";
export { DateCalendar, CivilDate } from "ui/date-picker.slint";

export component Schedule inherits Window {
    width: 420px;
    height: 600px;
    in-out property <string> date;
    DatePicker {
        width: 240px;
        window-width: root.width;
        window-height: root.height;
        variant: modal-input;
        selected-date: root.date;
        selected-date-changed(value) => { root.date = value; }
    }
}
```

Place the picker in an unclipped window layer. Include [DatePickerCalendar.h](src/DatePickerCalendar.h) after the generated window header. Call `date_picker::bind(ui->global<DateCalendar>());` before showing the window.

## ProgressIndicator

Open **Demos → Progress indicators**. The example starts at 65% with **Wavy track** on. The line for downloading covers and the ring for syncing settings animate each time you open the demo. Both stay still when the system requests reduced motion.

Drag the slider to simulate measured progress. The waves gradually flatten at or below 10% and at or above 95%. Toggle **Indeterminate** for an unknown total or **Wavy track** to turn waves on or off.

[ProgressIndicator](ui/progress-indicator.slint) accepts `progress` from 0 to 1. With `indeterminate` enabled it omits the percentage. The `wavy` option affects only the active stroke. Use the same shape and wave settings wherever a task appears.

```slint
import { ProgressIndicator } from "ui/progress-indicator.slint";
export { ProgressGeometry, ProgressPaths } from "ui/progress-indicator.slint";

export component DownloadProgress inherits ProgressIndicator {
    variant: linear;
    accessible-name: "Downloading covers";
    progress: 0.65;
    wavy: true;
}
```

Include [ProgressGeometry.h](src/ProgressGeometry.h) after the generated Slint header. Call `ui->global<ProgressGeometry>().on_draw(progress_geometry::draw);` after creating the window and before showing it, as in [main.cpp](src/main.cpp). Slint handles timing. C++ computes both paths from the progress and phase. Run `build-and-test` to check geometry, animation and reduced motion.

## Snackbar

Save Changes and Copy link show a [Snackbar](ui/snackbar.slint) at the bottom of the window. After four seconds it emits `dismissed`. The caller clears the message and closes the bar. Call `restart()` to reset the timer when repeating a message. Set `duration-ms: 0;` to keep the message visible with a close icon. Supply `action-label` for a text button that emits only `action-activated`.

Keep one Snackbar mounted and toggle `open`. The message uses its final width while the bar scales from the center and fades. Slint 1.20's software renderer only fades, keeping line breaks and button positions fixed. Buttons disable as exit begins. The latest message replaces the previous one after both springs settle. Reopening the same message during exit reverses the animation. Reduced motion skips transitions, state animations and press ripples.

## FabMenu

The [FabMenu](ui/fab-menu.slint) at the bottom right of Audio shows two to six related actions. Place it in a window overlay and bind `expanded`, `expanded-changed` and `item-activated`. Choose a regular, medium or large FAB with `size`. Set `color-option` to `primary`, `secondary` or `tertiary`. The expanded button measures 56 px. Slint springs animate the number of visible items, item width and opacity while preserving text and icon sizes.

## Divider

[Divider](ui/divider.slint) marks group boundaries when spacing alone is unclear. Open **⋮** to see the horizontal line above Reset settings. The standard side sheet uses a vertical line along its edge. Use `Divider { inset-start: 16px; inset-end: 16px; }` for symmetric insets. Set `rtl: true` to mirror horizontal insets. Use `orientation: vertical` inside a container with a defined height. The decorative line follows the host's motion.

## Lists

Open **Demos → Scroll views** and toggle **Segmented lists**. Select a track or press its info button to see details independently. [Lists](ui/lists.slint) preserves the order of the `[ListEntry]` model. Each entry has a unique string `id` and a `headline`. Pair `action-icon` with an accessible `action-label`. Handle `item-activated` to update `selected-id` and `action-activated` for the trailing button. A vertical ScrollView can use the list's preferred height as its content height.

The playlist enables `reorderable` (off by default). Drag the two-line handle or focus it and press Up or Down. Escape cancels the drag. Customize the accessible name with `handle-label`. Disabled rows cannot start a move.

Bind the list width to the ScrollView's `viewport-width` so a reserved scrollbar leaves room for the full handle and all four rounded corners. The row lifts on press and settles into place on release.

For pointer reordering, export `ListModels`, `ListEntry` and `ListDestination` from the window, include [ListModels.h](src/ListModels.h) after the generated header and call `bind_list_models(ui->global<ListModels>())` before showing it. The list emits `item-reordered(id, from, to)` once per move. Both indices are zero-based and `to` is the final position. The owner can accept with `root.tracks = ListModels.moved(root.tracks, from, to);` or leave the model unchanged. Keep selection and details keyed by ID.

Bind the surrounding ScrollView's `drag-scrolling` and `drag-pointer-y` to the list's `dragging` and `drag-pointer-y` as in [ScrollDemo](ui/app-window.slint). A held pointer outside the top or bottom edge scrolls continuously at 10 px/s per pixel beyond the edge, capped at 960 px/s. Moving inside, releasing or cancelling stops scrolling immediately. The proposed index follows the actual offset.

## GridView

Open **Demos → Cover grid** for a 10,000-entry multiple-selection example. [GridView](ui/grid-view.slint) accepts an `items` model with string IDs and labels, or a lazy `item-count` with `item-id` and `item-label` callbacks. Set `columns` to 0 for adaptive columns or a positive count for fixed columns. Configure `min-item-width`, `item-height`, `column-gap` and `row-gap` in logical pixels.

Set `custom-content` and repeat over `visible-count`. Use `first-index + slot` with `cell-x`, `cell-y`, `cell-width` and `cell-height` as in [CoverGrid](ui/app-window.slint). Clip custom content to the cell. Apply `selected-ids-changed` to `selected-ids`. Multiple selection reuses the [ButtonGroup model callbacks](src/ButtonGroupModels.h) registered in main.cpp.

## LoadingIndicator

[LoadingIndicator](ui/loading-indicator.slint) shows indeterminate progress when `active` is true. Describe the operation with `accessible-name`. The `default` variant has a transparent background. Use `contained` for a circular background over images. For a task that will later show a percentage, use `ProgressIndicator` from the start.

On Profile, drag the cover gallery heading down at least 56 px and release, or select **Refresh covers**. The demo reloads local SVGs in batches and hides the indicator on completion or failure. To reuse the component, export `LoadingIndicatorMotion` and bind the [path function](src/LoadingIndicatorPath.h) with `ui->global<LoadingIndicatorMotion>().on_path(loading_indicator_path);` after creating the window. Slint animates the morph and rotation, including on the software renderer. Reduced motion keeps the shape still.

## FloatingActionButton

The pencil [FloatingActionButton](ui/floating-action-button.slint) at the bottom right of Home opens Edit profile. Place it outside the scrolling area, position it within the window's safe bounds using `x` and `y`, and shift it up when the Snackbar appears. Choose `fab`, `medium` or `large` with `variant` and handle `activated`. Toggle `shown` to animate scale and opacity. The software renderer resizes the surface and icon directly as the animation progresses.

## BottomSheet and SideSheet

Choose **Demos** in the navigation rail. The page shows a cover grid, dropdown menus, progress indicators and scroll views together. **Edit profile** opens the editor and **Sleep timer** goes to Audio. Select covers, then choose **Open sheet → View details** to review your selection. The two-column window resizes from 760 to 896 px wide. [SheetFrame](ui/sheet-frame.slint) selects a bottom sheet below 840 px and a [SideSheet](ui/side-sheet.slint) at wider sizes. Embed [BottomSheet](ui/bottom-sheet.slint) directly in compact or medium layouts. It sits at the bottom center, caps its width at 640 px and scrolls long content.

Standard mode keeps the main screen interactive. Click the handle or press Up or Down to change position. A collapsed standard sheet exposes 56 px. A tall modal sheet can stop halfway up the window. Focus mode enables the modal sheet and Show alongside restores standard mode. Dragging to the bottom, selecting Close, pressing Escape inside the sheet or clicking the modal scrim emits `dismissed`. Keep the component mounted, toggle `open` and return focus to the trigger.

```slint
import { BottomSheet } from "bottom-sheet.slint";
export component HelpWindow inherits Window {
    width: 360px;
    height: 640px;
    in-out property <bool> showing: true;
    BottomSheet {
        open: root.showing;
        variant: modal;
        title: "Sleep timer";
        dismissed => { root.showing = false; }
        Text { text: "Set minutes and seconds in Audio."; wrap: word-wrap; }
    }
}
```

## ExposedDropdownMenu

Open **Demos → Dropdown menus**. [ExposedDropdownMenu](ui/exposed-dropdown-menu.slint) combines TextField, an arrow and VerticalMenu. Size uses `read-only`. City uses `editable`. Type `yo` to find New York and Tokyo. Use Up and Down to navigate, Enter to select and Escape to discard the filter text.

Pass `items`, `selected-id`, `window-width` and `window-height` and accept the new ID in `selected-id-changed`. Choose a layer with room for the menu to expand without clipping. Follow [main.cpp](src/main.cpp) to bind the `matches` and `next-enabled` callbacks on `DropdownFilter` to the functions in [DropdownFilter.h](src/DropdownFilter.h).

## TimePicker

Open **Demos → Time pickers** below Scroll views. Use the inline wheels and **24-hour clock** switch, or choose **Open dial** for the clock. Use **Enter time** for numeric input. Tap an hour to advance to minutes, then drag for one-minute precision. Only OK commits the dialog draft. The disabled fields show the committed time.

## ScrollField

With `disabled: true;`, dragging, scrolling, tapping and typing leave the number unchanged and suppress `value-changed`. Disabling during interaction cancels the drag, animation and pending input and centers the committed value. Re-enabling starts with a fresh wheel offset.

The Audio sleep timer pairs two [ScrollField](ui/scroll-field.slint) controls. Minutes use medium and range from 0 to 999. Seconds use small and wrap independently from 00 to 59. For four digits set `size: large;` and `maximum: 9999;`. Drag, scroll or tap adjacent numbers to adjust. Tap the center or press Enter to type. Enter or focus loss commits a valid value. Escape cancels. Save Changes prints `timer_minutes` and `timer_seconds`.

## ExtendedFab

On Profile, **Save changes** saves the current settings and moves above the Snackbar. The bottom-right action becomes **Edit profile** on Home and **Quick actions** on Audio. The Demos page has no floating action.

Use [ExtendedFab](ui/extended-fab.slint) when the primary action needs a label. Set `variant` to `small`, `medium` or `large`. The parent controls `expanded`. The accessible name survives collapse. Each press emits `activated` once.

```slint
import { ExtendedFab } from "ui/extended-fab.slint";

export component SaveAction inherits ExtendedFab {
    variant: medium;
    label: "Save changes";
}
```

Run `build-and-test` to verify sizes, the collapsed hit area, keyboard interaction and reduced motion with [ExtendedFabFixture](tests/controls.slint). Width uses the Fast Spatial spring and label opacity uses Fast Effects.

## Verification

The script enables Slint testing, winit and the software renderer. Run the tests in a desktop session that can open windows. Both `test` and `build-and-test` build and run four CTest cases.

- `SlintExample.Startup` launches the application with `--smoke-test`, enters the event loop, calls Save Changes with the current settings and exits. This test uses the normal startup renderer.
- `SlintExample.Settings` runs `SlintExampleTests` with the software renderer to check component behavior and pixels.
- `SlintExample.ExtendedFab` checks button sizes, tab changes, saving on Profile and button placement above the Snackbar in a separate process.
- `SlintExample.SnackbarTimer` uses Slint's mock clock to check timing for persistent, replaced and dismissed messages.

```shell
python examples/slint/cpp/build.py test --non-interactive
```

With OpenGL available, use FemtoVG after building to check the VerticalMenu scale origin and spring motion, centered Snackbar scaling and button hit areas. Run this command from the repository root for a Windows x64 Debug build.

```powershell
cmd /c "set SLINT_BACKEND=winit-femtovg&& set SLINT_SCALE_FACTOR=1&& build\examples\slint\cpp\windows\x64\debug\SlintExampleTests.exe --overlay-motion"
```

To check the shared contracts and registry, install `skills/cross-framework-ui-components/scripts/requirements.txt` and run `python skills/cross-framework-ui-components/scripts/validate_library.py`. Review the expected values in `tests/settings.cpp` after editing YAML.

## Recorded results

The test environment used Slint 1.20.0, Windows x64, MSVC Debug and Inter.

Tests dispatched pointer and keyboard events through the Slint window and sampled software-rendered pixels at 1× scale. Component tests used a 320 × 180 window. Slint's test API advanced animations with a mock clock and toggled reduced motion.

| Component | Result |
| --- | --- |
| Card | Verified the default fill, corners, 16 px padding, 12 px gap and 64 px content height. An 8 px gap moved the second child to y = 34. Custom dark fill and square corners passed. |
| [Badge](ui/badge.slint) | Home displays a dot, Profile shows `8` and Audio shows `999+`. Set `badge: { variant: BadgeVariant.large, label: "8", description: "8 notifications" }` on a navigation item. Omit `badge` or clear `description` to hide it. |
| [Search](ui/search.slint) | Checked global and page search, clearing, arrow keys, Enter, Escape and clicking suggestions. |
| [SplitButton](ui/split-button.slint) | On Audio, Save stores settings. The arrow menu can also navigate to Home or Profile after saving. |
| [Tooltip](ui/tooltip.slint) | Checked Plain hover hints, Rich help, keyboard input and dismissal with Escape or an outside click. |
| [IconButton](ui/icon-button.slint) | Copy link copies the Material 3 icon button page URL. The bookmark requests an outline or filled icon through `selected-changed`. Customize `color-option`, `size`, `width-option` and `shape`. [PressFeedback](ui/press-feedback.slint) clips ripples to the current corners on press and release while keeping a hit area of at least 48 × 48 px. |
| [VerticalMenu](ui/vertical-menu.slint) | Menu items and the ⋮ trigger have no focus outline. Opening by mouse or touch keeps the first item's background unchanged. Keyboard focus uses a 10% primary overlay. Disabled items remain focusable. |
| [SideSheet](ui/side-sheet.slint) | Checked main screen interaction, navigation within the sheet, Back, the modal scrim and dismissal. |
| [Carousel](ui/carousel.slint) | Next layout on Profile cycles through six layouts. Tests cover clipping, parallax, dragging, arrow keys and end boundaries. Full-screen pages advance vertically. |
| [Dialog](ui/dialog.slint) | Checked initial Cancel focus, separate Cancel and Reset targets with an 8px gap, wrapping for long labels on narrow dialogs, scrim dismissal, Escape and the full-screen Apply action. |
| [NavigationRail](ui/navigation-rail.slint) | Checked the selection indicator, ripples, expansion, keyboard navigation, disabled items and reduced motion. Native springs drive expansion and collapse. Labels move after fading out. |
| [RadioButton](ui/radio-button.slint) | Checked mutual exclusion, label clicks, arrow keys, disabled state and a parent declining a selection request. |
| [Slider](ui/slider.slint) | Checked three variants, continuous values, discrete steps, value labels following the dragged thumb, arrow keys, Home, End, disabled state and track pixels. |
| Checkbox | Verified unchecked, checked and mixed visuals, controlled change requests, error colors and blocked input while disabled. |
| Switch | Each direction emitted one request. Ignoring a request preserved the original value. Mouse, Space, disabled input, the 52 × 32 track, thumb position, check icon and endpoint colors passed. Focus preserved the track edge color. Position and color were in transition at 75 ms and settled at 150 ms. Reduced motion applied changes immediately. |
| Button | Verified 40 px height, default color, hover, press, disabled state and cancellation on release outside. Focus filled the background to the edge. Colors were checked at 50 ms and 100 ms. Click, Space with key repeat and Enter each activated once. |
| Image | Checked rounded corners and cover cropping on the header icon and default image. |
| TextField | Checked the outlined focus stroke, filled error line, rejected edits, read-only and disabled states. |
| MainWindow | Changed the name to Player 12 in Filled and Player 123 in Outlined. Checked both columns, select-all and individual choices, three enabled switches and the Save Changes payload. |

Home uses `app_bar` to search all settings. Type `ol`, use the arrow keys to select Volume and press Enter to open Audio. The trailing icon switches between global search and the current page's `bar`. Clear restores suggestions. Escape hides the list and keeps the text. After creating the C++ window, register the matcher from [SearchFilter.h](src/SearchFilter.h) with `ui->global<SearchFilter>().on_matches(filter_search)`.

Enable the optional scrim with `show-scrim: true`. Place Search at window level and supply `window-width` and `window-height` to cover the entire background. The example supports `ui->set_search_scrim(true)`. Reduced motion skips sliding, fading and press ripples.

Hover over System, Light or Dark or focus one with Tab to see a Plain tooltip. The information button shows a Rich tooltip with a title, description and Got it button. Escape or an outside click dismisses it. `TooltipButton` places the tooltip below the button by default. Use `show-above: true` to place it above.

Both tooltip variants scale from the center and fade. Entry takes 150 ms (80% → 100%) and exit takes 100 ms (100% → 80%). Interaction stops immediately on exit. The tooltip hides when the animation ends. Reversals continue from the current frame. Reduced motion switches instantly.

The navigation rail starts at 96 px and expands to 220 px with the menu button. Use Tab to move focus and Space or Enter to change pages. Home shows the settings overview. Profile shows the name and notification channels, Audio shows the audio mode and sliders, and Demos groups the interactive component examples. More is disabled. The parent handles `selected-id-changed` and `expanded-changed` and preserves settings between pages.

In an 896 × 912 window, each column is 280 px wide with a 24 px gutter, 20 px between groups and 48 px slider rows. Auto Save and Cloud Sync demonstrate disabled states and stay out of the saved data. Developer Mode remains disabled.

## Platform mappings and verification limits

- The ⋮ trigger by the title uses `VerticalMenuButton` to open the menu in the top window layer. Navigate with the arrow keys, Home or End. Press Enter or Space to activate, Escape or click outside to dismiss. The `item-activated` callback returns the action ID. Save changes saves the form. Save a copy is disabled. Slint 1.20 uses `list` and `list-item` as the accessible menu and item roles.
- [CoverGallery](ui/cover-gallery.slint) supplies images, alternative text, short labels and aspect ratios. Update `current-index` through `current-index-changed` and set `alignment: center` to center items. Slint's `source` accepts images. For video the caller decodes and supplies frames. Set `reduce-motion` to disable parallax and transitions.
- Carousel focus has no outline. Tabbing into the carousel or using navigation keys adds a 10% primary overlay to the current image. Mouse press, touch or focus loss removes it. The white inner border in both uncontained layouts marks the current item independently of focus.
- **⋮ → Reset settings** opens a `basic` confirmation in `ModalDialog`. Only Reset restores defaults. Cancel, Escape or a scrim click cancels. Edit profile uses `full-screen` for the name and notification channels. Only Apply commits the draft. The caller controls `open`, closes on `confirmed` or `dismissed` and restores focus. Slint marks the task with a `groupbox`, title and description.
- Place the menu trigger at window level and pass `window-width` and `window-height` so available space determines placement and scale origin. Exit disables input immediately and hides the menu after scaling and fading. The entire menu uses `transform-scale` with fixed 48 px rows, keeping text, icons, shadows and scroll position stable. The software renderer skips scaling and retains full hit areas during fades. Scale uses `spring(0.4)`. Opacity and state layers use `spring(0)`. Reduced motion changes state immediately and skips ripples.

- [image.slint](ui/image.slint) names the component `StandardImage` and uses Slint's built-in `Image` to draw it. The `stretch` and `center` options map to `fill` and `preserve`. Empty alternative text marks a decorative image.
- Stereo and Mono share `mono`. Only the selected item is a Tab stop. Use `selected-changed` to request changes. Volume sets `steps: 9` for nine interior stops and 10% increments through `value-changed`. Set steps to zero for continuous dragging.
- Volume uses `standard`. Balance uses `centered` to show displacement from the midpoint. Range uses `range` with `start-value` and `end-value`. The `range-changed` callback reports both values together. Tab moves between thumbs. Arrow keys, Home and End respect the other thumb's position.
- In [checkbox.slint](ui/checkbox.slint), `accessible-checked` accepts only a Boolean. A partially selected checkbox supplies `mixed` through `accessible-value` and describes the state with `accessible-description`.
- Checkbox draws the check and dash with three `Path` vertices. Checking scales up over 350 ms, unchecking scales down over 150 ms and fades take 50 ms each. The check morphs into a dash over 350 ms. Tests cover intermediate pixels, quick reversals and reduced motion. Switch still uses `check.svg`.
- [text-field.slint](ui/text-field.slint) uses native TextInput and the panel's Inter font. All four fields share one name. The caller receives `value-changed` requests and updates `value`, including the displayed value of disabled fields.
- A background `FocusScope` receives clicks and stays out of the Tab order. Clicking empty space, a heading, an icon or a disabled control blurs the field. Dragging from inside a field and releasing outside preserves focus. Disabled `TouchArea` elements pass events through and inherit the background cursor.
- Card maps padding to `inset` because Slint reserves padding. The caller resolves the background to a Slint image. An empty image uses a solid fill. Cover and rounded clipping settings were inspected in code. Image mode still needs a rendering test.
- Card supports `elevated` (default), `filled` and `outlined` through `variant`. Custom `background-color` preserves the shadow or outline.
- Button centers one line of Inter 500 in a 20 px text area. Slint Rectangle already exposes `color`, so `color-option` selects `elevated`, `filled` (default), `tonal`, `outlined` or `text`. A `variant: default` button emits `activated`. A `variant: toggle` button emits only `selected-changed(bool)` and the parent updates `selected`. The winit 0.31 build reported AccessKit disabled. Screen reader output remains unverified.
- The software renderer applies 0.5 opacity separately to the track and thumb. Tests measured track translucency, thumb position and edge colors. Overlapping pixels may vary by renderer.
- Tests cover dragging out of a button and releasing. System touch cancellation, physical touch, propagation of system reduced-motion preferences and high DPI scaling remain untested.
