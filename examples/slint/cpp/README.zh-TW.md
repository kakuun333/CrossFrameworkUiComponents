# Example Project（Slint C++）

[English](README.md) · **繁體中文**

此範例以 Slint 和 C++23 實作與 [React 範例](../../react/README.zh-TW.md) 相同的設定面板，使用[標準元件庫](../../../skills/cross-framework-ui-components/assets/components/registry.yaml)的元件。Card 內包含標題旁的 Image，以及並排展示的 Enabled 和 Disabled 兩欄。每欄都包含 Filled 和 Outlined 兩種 TextField、三種勾選狀態的 Checkbox、開啟和關閉的 Switch、聲道模式 RadioButton、三種 Slider，以及 Save Changes 按鈕。

右上角的 System 會跟隨系統配色，也可以手動選擇 Light 或 Dark。切換時會保留表單資料，主題選擇不會寫入設定。[theme.slint](ui/theme.slint) 的全域 `Theme` 透過 Slint 的 `Palette.color-scheme` 讀取系統偏好。修改共用主題後，在主專案根目錄執行 `python scripts/generate_theme_colors.py` 重新產生兩個範例的配色檔。

預設只勾選 Email，因此 All 顯示橫線。點選 All 或聚焦後按空白鍵即可全選，再操作一次可取消全選。單獨切換 Email 或 SMS 時，All 會同步更新。Disabled 欄保留初始狀態。

## 建置與執行

CMake 專案名稱為 `CrossFrameworkUiComponentsExampleSlint`。請準備 CMake 3.21 以上、支援 C++23 的編譯器、Rust 1.96 以上和 Cargo。Windows x64 建置使用 MSVC 與 Windows SDK。首次建置需要取得 Corrosion 和 Cargo 相依套件。

另需 Python 3.10 以上及 Git。缺少 Slint 時，腳本會初始化子模組。單獨下載範例時，腳本會在 `dependencies/slint` 取得指定版本。`--force-install` 可重新同步相依套件。在主專案根目錄執行下列指令。

```shell
python examples/slint/cpp/build.py run
python examples/slint/cpp/build.py build --config release
python examples/slint/cpp/build.py build-and-test --config debug --non-interactive
```

省略動作可開啟選單，或使用 `--help` 查看選項。`--verbose` 會列出指令，`--non-interactive` 要求指定動作並關閉標準輸入。`clean` 會清除主專案的 `build/examples/slint/cpp/`，`rebuild` 會先清除再建置。單獨下載範例時，在範例目錄執行 `python build.py`，輸出位置為 `../build/examples/slint/cpp/`。

腳本優先選用 Ninja Multi-Config。可用 `--generator "Visual Studio 18 2026"` 指定產生器，或以 `--corrosion .cache/slint-corrosion-0.6.1` 指向本機 Corrosion 原始碼。預設組態為 `debug`，另支援 `release`、`rel-with-deb-info`、`min-size-rel`。以下路徑以 Windows x64 和 Ninja Multi-Config 為例。

| 用途 | 主專案相對路徑 |
| --- | --- |
| CMake 工作目錄 | `build/examples/slint/cpp/cmake/windows/x64/ninja-multi-config/` |
| Windows Cargo 中間檔 | `build/examples/slint/cpp/cargo/` |
| Debug 執行檔和 DLL | `build/examples/slint/cpp/windows/x64/debug/` |

介面入口為 [app-window.slint](ui/app-window.slint)。按下 Save Changes 後，`src/main.cpp` 會將 `profile_name`、`email`、`sms`、`mono`、`volume`、`balance`、`range_start`、`range_end` 和四個開關值輸出至主控台，重新啟動後恢復預設值。建置時會引用主專案 `skills/cross-framework-ui-components/assets/icons/` 下的標準圖示，請保留這些檔案的相對路徑。

## SplitButton

在視窗層放置 SplitButton 並傳入 `window-width`、`window-height`，讓選單依可用空間向上或向下展開。主按鈕觸發 `activated`，選單項目觸發 `item-activated(id)`。傳入空的 `items` 只會停用箭頭。用 `size` 切換 XS 到 XL，用 `color-option` 選擇 `filled`、`tonal`、`elevated` 或 `outlined`。

## ButtonGroup

Profile 圖庫的 [ButtonGroup](ui/button-group.slint) 使用標準外觀，按下時放大寬度 15%，由相鄰按鈕分攤。設定 `selection-mode: none;` 可透過 `item-activated` 執行動作。以下範例以連接型按鈕取代分段按鈕，使用預設的 Left、Center、Right 三項。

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

尺寸有 `xs`、`s`、`m`、`l`、`xl`。必選時由使用端提供初始選取。若要多選，設定 `selection-mode: multiple;`。Slint 的陣列操作由 [ButtonGroupModels.h](src/ButtonGroupModels.h) 提供。視窗入口需匯出 `ButtonGroupModels`，在產生的視窗標頭之後引入此檔，並在顯示前呼叫 `bind_button_group_models(ui->global<ButtonGroupModels>());`。本範例已在 [main.cpp](src/main.cpp) 綁定。回呼會傳回新的 ID 清單，保留原始選取直到使用端更新。

## DatePicker

在 **Demos → Date pickers** 開啟 [DatePicker](ui/date-picker.slint)。Sheets 下方的三個日期欄位由上往下排列，共用一個日期。Docked 選取後立即更新，Modal 先顯示日曆，Modal input 先顯示輸入框。兩種對話框都可切換模式，按 OK 才套用草稿，按 Cancel 或 Escape 可捨棄變更。日期採用 `YYYY-MM-DD`，年份範圍為 1900 至 2100。

外框代表今天，實心圓代表選取日期。點選月份標題可切換年份。方向鍵可逐日或逐週移動，Page Up 和 Page Down 可切換月份。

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

將元件放在不裁切內容的視窗圖層。在產生的視窗標頭之後引入 [DatePickerCalendar.h](src/DatePickerCalendar.h)。建立視窗後、顯示前呼叫 `date_picker::bind(ui->global<DateCalendar>());`。

## ProgressIndicator

開啟「Demos」頁面的「Progress indicators」。範例預設進度為 65%，「Wavy track」已開啟。每次進入時，下載封面的直線與同步設定的圓環都會自動播放波浪。若系統啟用「減少動態效果」，兩者會保持靜止。

拖曳滑桿模擬已知進度。進度低於或等於 10%、高於或等於 95% 時，波浪會逐漸變平。切換「Indeterminate」查看未知進度，使用「Wavy track」開關波浪。

[ProgressIndicator](ui/progress-indicator.slint) 的 `progress` 範圍為 0 到 1。`indeterminate` 開啟時不提供百分比。`wavy` 只改變進度線。每個工作在各處應沿用同一組形狀與波浪設定。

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

在 Slint 產生的標頭之後引入 [ProgressGeometry.h](src/ProgressGeometry.h)。建立視窗後、顯示前呼叫 `ui->global<ProgressGeometry>().on_draw(progress_geometry::draw);`，如 [main.cpp](src/main.cpp) 所示。Slint 處理時序，C++ 依目前進度與相位計算兩條路徑。以 `build-and-test` 驗證幾何、動畫及減少動態效果。

## Snackbar

按 Save Changes 或 Copy link 時，[Snackbar](ui/snackbar.slint) 在視窗底部顯示結果，四秒後送出 `dismissed`。使用端清除訊息並關閉提示。重複顯示相同訊息時呼叫 `restart()` 重新計時。設定 `duration-ms: 0;` 可改為常駐並顯示關閉圖示。設定 `action-label` 可加入一個文字按鈕，按下後只送出 `action-activated`。

請保留同一個 Snackbar 並切換 `open`。元件以最終寬度排版訊息，整條提示列以中心為原點縮放並淡入淡出。Slint 1.20 的軟體渲染器只播放淡入淡出，文字換行與按鈕位置保持固定。退場時立即停用按鈕，兩段彈簧動畫結束後才切換為最新訊息。中途重新開啟同一則訊息會反轉動畫。減少動態效果會略過轉場、狀態過渡與按壓波紋。

## FabMenu

Audio 頁右下角的 [FabMenu](ui/fab-menu.slint) 顯示二至六個相關動作。將元件放在視窗的浮層，綁定 `expanded`、`expanded-changed` 與 `item-activated`。使用 `size` 選擇一般、中型或大型 FAB，`color-option` 可選 `primary`、`secondary`、`tertiary`。按鈕展開後固定為 56 px。Slint 以彈簧動畫控制可見數量、項目寬度與透明度，文字與圖示維持原尺寸。

## Lists

開啟 **Demos → Scroll views** 後切換「Segmented lists」。選取曲目或按右側資訊按鈕查看詳情，兩個動作互相獨立。[Lists](ui/lists.slint) 保留 `[ListEntry]` 模型的順序。每筆需有唯一字串 `id` 和 `headline`。使用 `action-icon` 時應提供無障礙名稱 `action-label`。由 `item-activated` 更新 `selected-id`，用 `action-activated` 處理尾端按鈕。可將清單的 `preferred-height` 綁定到垂直 ScrollView 的內容高度。

播放清單已開啟 `reorderable`（預設關閉）。可拖曳右側雙橫線把手，或聚焦把手後按上下方向鍵移動曲目。按 Escape 可取消拖曳。使用 `handle-label` 自訂無障礙名稱。停用的項目無法發起移動。

請將清單寬度綁定至 ScrollView 的 `viewport-width`，讓預留捲軸空間的清單也能完整顯示把手和四個圓角。按住把手時項目會浮起，放開後會回彈到定位。

使用拖曳排序時，請從視窗入口匯出 `ListModels`、`ListEntry` 及 `ListDestination`，在產生的視窗標頭之後引入 [ListModels.h](src/ListModels.h)，並在顯示前呼叫 `bind_list_models(ui->global<ListModels>())`。每次移動會觸發一次 `item-reordered(id, from, to)`，兩個索引都從 0 開始，`to` 代表最終位置。使用端可用 `root.tracks = ListModels.moved(root.tracks, from, to);` 套用排序，也可以保留原模型。選取和詳情都依固定 ID 對應。

參考 [ScrollDemo](ui/app-window.slint)，把外層 ScrollView 的 `drag-scrolling` 和 `drag-pointer-y` 分別綁定至清單的 `dragging` 和 `drag-pointer-y`。按住把手拖出上緣或下緣後，即使指標停住也會持續捲動。每超出 1 px，速度增加 10 px/s，上限為 960 px/s。移回範圍內、放開或取消會立即停止捲動，放置位置會依實際捲動量更新。

## GridView

開啟 **Demos → Cover grid** 可測試一萬筆資料的多選網格。[GridView](ui/grid-view.slint) 接受含字串 ID 與名稱的 `items` 模型，也可用 `item-count`、`item-id`、`item-label` 按需取得資料。`columns` 為 0 時自動排欄，正整數則固定欄數。以 `min-item-width`、`item-height`、`column-gap` 和 `row-gap` 設定尺寸與間距。

自訂內容時開啟 `custom-content`，依照 [CoverGrid](ui/app-window.slint) 的範例只重複 `visible-count` 次。將 `first-index + slot` 傳給 `cell-x`、`cell-y`，搭配 `cell-width`、`cell-height` 定位與裁切。收到 `selected-ids-changed` 時更新 `selected-ids`。多選沿用 main.cpp 註冊的 [ButtonGroup 模型回呼](src/ButtonGroupModels.h)。

## LoadingIndicator

[LoadingIndicator](ui/loading-indicator.slint) 在 `active` 為真時顯示不定進度，`accessible-name` 說明正在進行的工作。一般版 `default` 使用透明背景，圓底版 `contained` 適合覆蓋在圖片上。若工作稍後會顯示百分比，請從一開始就使用 `ProgressIndicator`。

在 Profile 將封面圖庫標題向下拖曳至少 56 px 再放開，或按「Refresh covers」。範例分批重新讀取本機 SVG，完成或失敗時關閉指示器。重用元件時請匯出 `LoadingIndicatorMotion`，並在建立視窗後用 `ui->global<LoadingIndicatorMotion>().on_path(loading_indicator_path);` 綁定 [向量路徑函式](src/LoadingIndicatorPath.h)。Slint 動畫控制變形和旋轉，軟體渲染器也能繪製。偏好減少動態效果時圖形保持靜止。

## FloatingActionButton

Home 頁右下角的 [FloatingActionButton](ui/floating-action-button.slint) 使用鉛筆圖示開啟 Edit profile。將按鈕放在捲動區外，透過 `x` 和 `y` 對齊視窗安全邊界，並在 Snackbar 出現時上移。以 `variant` 選擇 `fab`、`medium` 或 `large`，透過 `activated` 處理操作。切換 `shown` 播放縮放與淡入淡出動畫。使用軟體渲染時，表面與圖示直接依動畫進度調整尺寸。

## BottomSheet 與 SideSheet

從導覽列選「Demos」即可同時操作封面網格、下拉選單、進度指示器與捲動區。「Edit profile」開啟個人資料編輯器，「Sleep timer」前往 Audio。選取封面後按「Open sheet」再選「View details」，即可查看選取結果。範例的雙欄視窗可在 760–896px 之間調整寬度。小於 840px 時 [SheetFrame](ui/sheet-frame.slint) 使用底部面板，較寬時使用 [SideSheet](ui/side-sheet.slint)。在緊湊或中等寬度的介面可直接嵌入 [BottomSheet](ui/bottom-sheet.slint)。底部面板靠下置中，最大寬度為 640px，長內容可捲動。

標準模式可同時操作主畫面。點擊把手或按上下鍵可切換位置，標準模式收合時露出 56px，較高的模態面板可停在視窗一半。Focus mode 切換為模態面板，Show alongside 恢復標準模式。往下拖至底部、按關閉、在面板內按 Escape 或點擊模態遮罩會觸發 `dismissed`。使用端保留元件、切換 `open` 並將焦點送回開啟面板的按鈕。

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

開啟「Demos」頁面的「Dropdown menus」。[ExposedDropdownMenu](ui/exposed-dropdown-menu.slint) 組合 TextField、箭頭和 VerticalMenu。Size 使用 `read-only`，City 使用 `editable`，輸入 `yo` 可找到 New York 與 Tokyo。用 ↑、↓ 移動，按 Enter 選取，按 Esc 捨棄篩選文字。

將 `items`、`selected-id`、`window-width`、`window-height` 傳給元件，並在 `selected-id-changed` 接受新 ID。將元件放在有足夠展開空間的圖層，避免上層裁切。依 [main.cpp](src/main.cpp) 將 `DropdownFilter` 的 `matches` 與 `next-enabled` 回呼綁定到 [DropdownFilter.h](src/DropdownFilter.h) 的函式。

## TimePicker

在 **Demos → Time pickers** 操作內嵌滾輪，用 **24-hour clock** 切換時制。按 **Open dial** 開啟鐘面，或按 **Enter time** 切換數字輸入。點選小時後會自動進入分鐘，拖曳指針可調整到單一分鐘。對話框按 OK 才套用。下方的停用輸入欄位會同步顯示已套用的時間。

## ScrollField

設定 `disabled: true;` 後，拖曳、滾輪、點按和鍵盤輸入都不會移動數字或觸發 `value-changed`。操作途中停用會立即取消拖曳、動畫與未提交的輸入，並將已確認的值置中。重新啟用時不會沿用之前的滾輪位移。

Audio 頁的 Sleep timer 組合了兩個 [ScrollField](ui/scroll-field.slint)。分鐘欄為 medium，範圍為 0–999，秒數欄為 small，從 00 到 59 獨立循環。四位數可設定 `size: large;` 和 `maximum: 9999;`。拖曳、滾動或點選上下數字即可調整，點選中央或按 Enter 可輸入。Enter 或移開焦點會提交有效值，Escape 取消。Save Changes 會輸出 `timer_minutes` 和 `timer_seconds`。

## ExtendedFab

Profile 頁將「Save changes」放在右下角。按下後會儲存目前設定，按鈕會移到 Snackbar 上方。切換至 Home 或 Audio，右下角會換成「Edit profile」或「Quick actions」。Demos 頁面沒有浮動按鈕。

[ExtendedFab](ui/extended-fab.slint) 用於需要文字說明的主要動作。`variant` 可選 `small`、`medium` 或 `large`。外層控制 `expanded`，收合時仍保留無障礙名稱。按下按鈕只觸發一次 `activated`。

```slint
import { ExtendedFab } from "ui/extended-fab.slint";

export component SaveAction inherits ExtendedFab {
    variant: medium;
    label: "儲存變更";
}
```

執行 `build-and-test` 會透過 [ExtendedFabFixture](tests/controls.slint) 驗證尺寸、收合後的點擊範圍、鍵盤操作和減少動態效果。寬度使用 Fast Spatial 彈簧，標籤透明度使用 Fast Effects 彈簧。

## 驗證

腳本會啟用 Slint testing、winit 和 software renderer。請在可建立視窗的桌面工作階段執行測試。`test` 和 `build-and-test` 都會建置並執行四項 CTest 測試。

- `SlintExample.Startup` 以 `--smoke-test` 啟動正式執行檔，進入事件迴圈後以目前設定呼叫 Save Changes，再自動結束。這項測試使用一般啟動時的渲染後端。
- `SlintExample.Settings` 使用 `SlintExampleTests` 和軟體渲染器檢查元件行為及像素。
- `SlintExample.ExtendedFab` 以獨立行程驗證按鈕尺寸、分頁切換、Profile 儲存與 Snackbar 出現時的按鈕位置。
- `SlintExample.SnackbarTimer` 使用 Slint 模擬時鐘檢查常駐、替換與關閉訊息時的計時行為。

```shell
python examples/slint/cpp/build.py test --non-interactive
```

若可使用 OpenGL，建置後可另用 FemtoVG 驗證 VerticalMenu 的縮放原點與回彈、Snackbar 的置中縮放與按鈕命中範圍。以下命令適用於 Windows x64 Debug，在專案根目錄執行。

```powershell
cmd /c "set SLINT_BACKEND=winit-femtovg&& set SLINT_SCALE_FACTOR=1&& build\examples\slint\cpp\windows\x64\debug\SlintExampleTests.exe --overlay-motion"
```

在已安裝 `skills/cross-framework-ui-components/scripts/requirements.txt` 的 Python 環境執行 `python skills/cross-framework-ui-components/scripts/validate_library.py`，可另外驗證共用規格與索引。修改 YAML 後，請同步檢查 `tests/settings.cpp` 的預期值。

## 驗收紀錄

測試環境使用 Slint 1.20.0、Windows x64、MSVC Debug 與 Inter。

測試透過 Slint 視窗送入指標與鍵盤事件，在 1 倍縮放下使用軟體渲染器讀取像素。元件測試視窗為 320 × 180。測試使用模擬時鐘推進動畫，減少動態效果也透過 Slint 測試介面切換。

| 元件 | 實測結果 |
| --- | --- |
| Card | 通過預設填色、圓角外側、16px 內距、12px 間距與 64px 內容高度檢查。將間距改為 8px 後第二個子項移至 y=34。自訂深色及零圓角檢查通過。 |
| [Badge](ui/badge.slint) | Home 顯示小圓點，Profile 顯示 `8`，Audio 顯示 `999+`。在導覽項目設定 `badge: { variant: BadgeVariant.large, label: "8", description: "8 notifications" }`。省略 `badge` 或清空 `description` 即可隱藏。 |
| [Search](ui/search.slint) | 驗證全域與頁內搜尋、清除、方向鍵、Enter、Escape 與點選建議。 |
| [SplitButton](ui/split-button.slint) | 在 Audio 點 Save 儲存，或從箭頭選單選擇儲存後前往 Home 或 Profile。 |
| [Tooltip](ui/tooltip.slint) | 驗證 Plain 停留提示、Rich 說明、鍵盤操作、Escape 與外部點擊關閉。 |
| [IconButton](ui/icon-button.slint) | 「Copy link」複製 Material 3 圖示按鈕頁面網址。書籤以 `selected-changed` 請求切換線框與實心圖示。用 `color-option`、`size`、`width-option`、`shape` 調整外觀。[PressFeedback](ui/press-feedback.slint) 在按下與放開時依照按鈕當下的圓角裁切波紋，外層操作區仍至少為 48 × 48。 |
| [VerticalMenu](ui/vertical-menu.slint) | 選單項目和「⋮」按鈕取得焦點時不繪製外框。用滑鼠或觸控開啟時，第一項維持原本底色。鍵盤焦點以 10% 不透明度的主色底提示，停用項目也可聚焦。 |
| [SideSheet](ui/side-sheet.slint) | 測試主畫面互動、面板內導覽、返回、模態遮罩與關閉。 |
| [Carousel](ui/carousel.slint) | 在 Profile 按 Next layout 切換六種版型，檢查裁切、視差、拖曳、方向鍵及首尾邊界。全螢幕版垂直翻頁。 |
| [Dialog](ui/dialog.slint) | 確認重設前預設聚焦取消按鈕，測試遮罩、Escape、全螢幕編輯與草稿套用。 |
| [NavigationRail](ui/navigation-rail.slint) | 驗證選取指示器收放、按壓波紋、展開過程、鍵盤切頁、停用項目和減少動態效果。展開與收合使用原生彈簧動畫，標籤在淡出後換位。 |
| [RadioButton](ui/radio-button.slint) | 驗證互斥選取、標籤點擊、鍵盤方向鍵、停用狀態和父層不接受選取請求的情況。 |
| [Slider](ui/slider.slint) | 驗證三種樣式、連續值、離散刻度、拖曳時跟隨滑把的數值提示、方向鍵、Home、End、停用狀態和軌道像素。 |
| Checkbox | 驗證未勾選、勾選和部分選取的外觀、受控變更請求、錯誤色與停用阻擋。 |
| Switch | 受控模式下，兩個方向的請求各發出一次，消費端未套用時值維持原狀。滑鼠、空白鍵、停用阻擋、52 × 32 軌道、滑塊位置、勾選圖示及兩端顏色通過。聚焦時軌道邊緣維持原色。75ms 確認位置和色彩處於過渡中，150ms 到達終點，減少動態效果時立即切換。 |
| Button | 通過 40px 高度、預設色、懸停、按下、停用及移出後放開的取消測試。聚焦時背景色延伸至邊緣。50ms 檢查過渡色，100ms 核對目標色。按一下、空白鍵含重複按鍵、Enter 各觸發一次。 |
| Image | 檢查標題圖示和預設圖片的圓角與 cover 裁切。 |
| TextField | 檢查 outlined 聚焦描邊、filled 錯誤提示線、拒絕編輯、唯讀與停用。 |
| MainWindow | 分別從 Filled 和 Outlined 將名稱改為 Player 12、Player 123，檢查兩欄的狀態、全選與個別選取、三個可用開關和 Save Changes 回呼內容。 |

Home 預設使用 `app_bar`，可搜尋所有設定。輸入 `ol`，用方向鍵選取 Volume 並按 Enter，即可切換到 Audio。點擊尾端圖示可在全域搜尋和目前頁面的 `bar` 之間切換。清除按鈕會重新顯示建議，Escape 會收起清單並保留文字。在 C++ 建立視窗後，透過 `ui->global<SearchFilter>().on_matches(filter_search)` 註冊 [SearchFilter.h](src/SearchFilter.h) 的比對函式。

可用 `show-scrim: true` 開啟背景遮罩，預設關閉。將 Search 放在視窗層並傳入 `window-width` 和 `window-height`，讓遮罩完整覆蓋背景。範例可呼叫 `ui->set_search_scrim(true)`。啟用減少動態效果後會略過清單滑動、淡入淡出及按壓波紋。

將游標停在 System、Light 或 Dark 上，或以 Tab 聚焦，可看到 Plain 提示。資訊按鈕顯示 Rich，含標題、說明和 Got it 按鈕。可按 Escape 或點擊外部關閉。`TooltipButton` 預設將提示放在按鈕下方，設 `show-above: true` 可改到上方。

Plain 和 Rich 共用置中縮放與透明度動畫。進場為 150ms（80% → 100%），退場為 100ms（100% → 80%）。退場時立即停用操作，動畫結束後隱藏。快速反轉會接續當前進度，偏好減少動態效果時立即切換。

導覽列預設寬 96px，按選單展開至 220px。用 Tab 移動焦點，再按空白鍵或 Enter 切頁。Home 顯示設定總覽，Profile 顯示名稱和通知管道，Audio 顯示聲道與滑桿，Demos 集中展示互動元件，More 停用。父層接受 `selected-id-changed` 和 `expanded-changed`，切換時保留設定。

在 896 × 912 視窗中，兩欄各寬 280px，欄距為 24px，欄內各組間距為 20px，滑桿組的每列高 48px。Auto Save 和 Cloud Sync 僅示範停用狀態，不會加進儲存資料。Developer Mode 維持停用。

## 平台對應與驗證範圍

- 標題旁的「⋮」透過 `VerticalMenuButton` 在視窗最上層開啟選單。用方向鍵、Home 或 End 移動，按 Enter 或空白鍵執行，按 Escape 或點擊外部關閉。`item-activated` 回傳操作 ID。Save changes 會儲存，Save a copy 停用。Slint 1.20 的無障礙角色以 `list` 和 `list-item` 對應選單及其項目。
- [CoverGallery](ui/cover-gallery.slint) 示範如何供應圖片、替代文字、短標籤及寬高比。以 `current-index-changed` 更新 `current-index`，並用 `alignment: center` 置中。Slint 的 `source` 接受圖片，影片由使用端解碼後更新影格。設定 `reduce-motion` 可停用視差和過渡動畫。
- 輪播取得焦點時不繪製外框。按 Tab 進入輪播或使用導覽鍵時，目前圖片會疊上 10% 不透明度的主色。按下滑鼠、觸控或移開焦點時，提示就會消失。兩種 uncontained 版型中，白色內框標示目前項目，與焦點無關。
- 「⋮」中的 Reset settings 會開啟 `ModalDialog` 的 `basic` 確認框。按 Reset 才還原表單預設值，Cancel、Escape 或點擊遮罩會取消。Edit profile 使用 `full-screen` 編輯姓名及通知管道，只有按 Apply 才套用草稿。使用端透過 `open` 控制顯示，收到 `confirmed` 或 `dismissed` 後關閉並還原焦點。Slint 以 `groupbox` 搭配標題及說明標示任務範圍。
- 將按鈕放在視窗層，傳入 `window-width` 和 `window-height`，讓選單依空間決定上下位置和縮放原點。關閉時立即停用輸入，等縮放與淡出完成後隱藏。以 `transform-scale` 縮放整個選單，列高固定為 48px，文字、圖示、陰影與捲動位置不隨動畫重新計算。軟體渲染器會略過縮放，淡入淡出期間仍使用完整尺寸的點擊範圍。縮放使用 `spring(0.4)`，透明度及狀態層使用 `spring(0)`。減少動態效果時立即切換並略過波紋。

- [image.slint](ui/image.slint) 使用 `StandardImage` 作為標準元件名稱，保留 Slint 內建的 `Image` 來繪製圖片。縮放選項 `stretch` 和 `center` 分別對應 Slint 的 `fill` 和 `preserve`。空白替代文字表示裝飾圖片。
- Stereo 和 Mono 共用 `mono`，只有選中項可用 Tab 移入。透過 `selected-changed` 變更選項。音量的 `steps: 9` 代表在兩端之間設九個刻度，透過 `value-changed` 每次調整 10%。設為 0 可連續拖曳。
- Volume 使用 `standard`。Balance 使用 `centered`，顯示相對於中點的偏移。Range 使用 `range`，分別以 `start-value` 和 `end-value` 指定兩端，透過 `range-changed` 一次回傳兩端的值。Tab 可切換滑把，方向鍵、Home 和 End 都會受到另一端的限制。
- [checkbox.slint](ui/checkbox.slint) 的 `accessible-checked` 只接受布林值。部分選取時另以 `accessible-value` 提供 `mixed`，並透過 `accessible-description` 說明狀態。
- Checkbox 使用 `Path` 的三個頂點繪製勾號與橫線。勾選時放大 350ms，取消時縮小 150ms，淡入與淡出各 50ms，勾號與橫線之間的變形為 350ms。測試檢查過渡中的像素、快速反向切換及減少動態效果。Switch 仍使用 `check.svg`。
- [text-field.slint](ui/text-field.slint) 使用原生 TextInput 和面板的 Inter 字型。四個欄位共用同一個名稱。呼叫端透過 `value-changed` 接收編輯請求並更新 `value`，停用欄位也會同步顯示新值。
- 視窗底層的 `FocusScope` 接收背景點擊，並從 Tab 導覽中排除。點擊空白處、標題、圖示或停用元件時，文字欄位會失焦。從欄位內拖曳到外部放開時仍保留焦點。停用元件的 `TouchArea` 不攔截事件，滑鼠游標沿用背景設定。
- Card 使用 `inset` 對應 padding，Slint 已保留 padding 屬性。背景圖片由呼叫端解析為 Slint 的 image，空圖採純色。已檢查程式中的 cover 和圓角裁切設定，圖片模式尚未以圖片實測。
- Card 的 `variant` 可設為 `elevated`（預設）、`filled`、`outlined`。自訂 `background-color` 會保留陰影或外框。
- Button 使用 20px 高的文字區置中單行 Inter 500。Slint 的 Rectangle 已有 `color`，因此用 `color-option` 選擇 `elevated`、`filled`（預設）、`tonal`、`outlined` 或 `text`。`variant: default` 觸發 `activated`，`variant: toggle` 只觸發 `selected-changed(bool)`，由外層更新 `selected`。建置時 winit 0.31 回報停用 AccessKit，未以螢幕閱讀器核對。
- 軟體渲染器將 0.5 透明度分別套用到軌道與滑塊。已測量軌道半透明、滑塊位置與軌道邊緣顏色。不同渲染器的重疊區像素可能有差異。
- 已測試拖出按鈕後放開。系統直接送出的觸控取消事件、實體觸控、系統減少動態效果偏好傳遞和高 DPI 縮放尚未實測。
