# Example Project（React）

[English](README.md) · **繁體中文**

[開啟線上範例](https://kakuun333.github.io/CrossFrameworkUiComponents/examples/react/) · [繁體中文文件](https://kakuun333.github.io/CrossFrameworkUiComponents/zh-TW/)

推送至預設分支後，[GitHub Actions](../../.github/workflows/docs.yml) 會建置正式版，隨 Zensical 文件一起發布到 GitHub Pages。從專案根目錄執行 `python scripts/build_docs.py preview`，可在本機從文件首頁進入範例。

以 React、TypeScript、Vite 和 CSS Modules 實作[標準元件庫](../../skills/cross-framework-ui-components/assets/components/registry.yaml)的元件。[SettingsPanel](src/SettingsPanel.tsx) 在 Card 內使用 Image 顯示設定圖示，並排展示 Enabled 和 Disabled 兩欄。每欄都包含 Filled 和 Outlined 兩種 TextField、三種勾選狀態的 Checkbox、開啟和關閉的 Switch、聲道模式 RadioButton、三種 Slider，以及 Save Changes 按鈕。空間不足時，兩欄改為上下排列。

右上角的 System 會跟隨系統配色，也可以手動選擇 Light 或 Dark。切換時會保留表單資料，主題選擇不會寫入設定。[theme.css](src/theme.css) 以 CSS 變數和 `color-scheme` 套用配色。修改共用主題後，在主專案根目錄執行 `python scripts/generate_theme_colors.py` 重新產生兩個範例的配色檔。

預設只勾選 Email，因此 All 顯示橫線。點選 All 或聚焦後按空白鍵即可全選，再操作一次可取消全選。單獨切換 Email 或 SMS 時，All 會同步更新。Disabled 欄保留初始狀態。

![淺色設定面板](../../tests/screenshots/react/default.png)

![深色設定面板](../../tests/screenshots/react/dark.png)

## 執行

請準備 Python 3.10 以上、Node.js（20.x 至少 20.19，或 22.12 以上）和 npm。在主專案根目錄執行下列指令。

```shell
python examples/react/build.py run
python examples/react/build.py build --config release
python examples/react/build.py test
python examples/react/build.py build-and-test --non-interactive
```

省略動作可開啟選單，或使用 `--help` 查看選項。`--verbose` 會列出指令，`--non-interactive` 要求指定動作並關閉標準輸入。`clean` 會清除主專案的 `build/examples/react/`，`rebuild` 會先清除再建置。單獨下載範例時，在範例目錄執行 `python build.py`，輸出位置為 `../build/examples/react/`。

`build` 預設為 release，指定 `--config debug` 可輸出原始碼對應檔並停用壓縮。`run` 預設啟動 Vite 開發伺服器，指定 `--config release` 會先建置再預覽。測試會獨立編譯測試入口。

腳本依據 Node.js 版本、package.json 和 package-lock.json 決定是否執行 `npm ci`。使用 `--force-install` 可以重新安裝。預覽時開啟 Vite 顯示的本機網址，按 Ctrl+C 停止。若要自行執行 npm，請進入 `examples/react/` 並先執行 `npm ci`。

- `npm run typecheck` 執行 TypeScript 嚴格型別檢查。
- `npm run build` 先檢查型別，再建置至主專案的 `build/examples/react/dist/`。
- `npm run verify -- --install-browser` 在缺少 Chromium Headless Shell 時安裝它。已安裝時可直接執行 `npm run verify`。測試透過 Playwright 載入 Vite 在記憶體中編譯的頁面及元件測試入口，無須開啟本機連接埠。正式建置不包含測試入口。

在主專案根目錄執行 `python skills/cross-framework-ui-components/scripts/validate_library.py` 可驗證共用規格及索引。瀏覽器測試使用 `tests/verify.mjs` 中明列的預期值，修改規格後須同步檢查這些斷言。

`src/settings.ts` 定義預設值與停用條件。按下 Save Changes 時，`onSave(values)` 會傳出 `profileName`、`email`、`sms`、`mono`、`volume`、`balance`、`rangeStart`、`rangeEnd` 和四個開關值。`src/main.tsx` 將這些值輸出至瀏覽器主控台，重整即回到預設值。建置時會引用主專案 `skills/cross-framework-ui-components/assets/icons/` 下的標準圖示，請保留這些檔案的相對路徑。

## ButtonGroup

Profile 圖庫用 [ButtonGroup](src/components/ButtonGroup.tsx) 的 `standard` 外觀與 `selectionMode="none"` 執行上一個和下一個版型。按下時按鈕加寬 15%，由相鄰按鈕分攤。用 `connected` 取代分段按鈕，選取時內側圓角會展開成膠囊形。

```tsx
const [alignment, setAlignment] = useState<string[]>(['left'])
return <ButtonGroup variant="connected" size="s" selectionMode="single"
  selectedIds={alignment} selectionRequired
  onSelectedIdsChanged={({ selectedIds }) => setAlignment(selectedIds)} />
```

預設項目為 Left、Center、Right。自訂 `items` 時每項提供唯一的 `id`、`label` 及選用的 `disabled`。尺寸可用 `xs`、`s`、`m`、`l`、`xl`。多選使用 `selectionMode="multiple"`。必選群組請先提供有效的初始選取，元件會阻止取消最後一項。使用端接收完整的 ID 清單，再決定是否套用。

## 實測結果

- TypeScript 與 Vite production build 通過。Chromium 使用 320 × 180 的獨立元件測試視窗，檢查 DOM 幾何、計算後樣式及回呼紀錄。
- 整頁測試涵蓋三種主題模式、四個文字欄位、六個核取方塊、六個開關、兩組單選按鈕、六個滑桿和兩個儲存按鈕。Auto Save 和 Cloud Sync 僅示範停用狀態，不會加進儲存資料。Developer Mode 維持停用。鍵盤可依序移至操作選單按鈕、主題說明、三個主題選項、兩個可編輯欄位、三個可用核取方塊、三個可用開關、聲道模式、音量、平衡、範圍兩端和儲存按鈕。

### Card

`variant` 預設為 `elevated`，帶低層陰影。`filled` 使用較深或較亮的容器底色，`outlined` 帶 1px 外框。可用 `backgroundColor` 更換底色，保留陰影與外框。

`children` 對應 content。外層為無鍵盤停駐點的 group，內層依序向下排列、靠起點對齊。背景圖片輸入採用可由瀏覽器解析的 URL，置中裁切並覆蓋底色。圓角裁切子內容。

| 案例 | 結果 |
| --- | --- |
| content_spacing | gap 覆寫為 8px |
| default_surface | #F7F2FA，圓角 12px，內距 16px，間距 12px |
| custom_surface | #211F26，圓角 0px |

### Image

[Image](src/components/Image.tsx) 預設顯示 400 × 300 的 `no-image.svg`。測試涵蓋替代文字、自訂來源、圓角與四種縮放方式。標題的設定圖示使用空白替代文字，避免重複朗讀。

### TextField

[TextField](src/components/TextField.tsx) 預設寬 280px，面板透過 `--text-field-width` 讓欄位填滿欄寬。使用 Roboto 或 Inter 備用字型。測試涵蓋 outlined 與 filled、聚焦標籤、錯誤訊息、唯讀、停用及拒絕編輯。整頁測試先在 Filled 輸入 Player 12，再從 Outlined 改成 Player 123，確認四個欄位同步更新並驗證儲存結果。

### SplitButton

Audio 頁面並列顯示一般與停用的 [SplitButton](src/components/SplitButton.tsx)。點 Save 只儲存設定，點右側箭頭可選擇儲存後前往 Home 或 Profile。聚焦箭頭後，按 ↓ 或 ↑ 可從第一項或最後一項開啟選單，按 Escape 可收合並將焦點移回箭頭。傳入空的 `items` 只會停用箭頭。

用 `size` 選擇 `extra_small`、`small`、`medium`、`large` 或 `extra_large`，用 `color` 選擇 `filled`、`tonal`、`elevated` 或 `outlined`。展開時箭頭旋轉 180°，右側按鈕變成全圓角。開啟減少動態效果後會直接切換狀態。

### Search

[Search](src/components/Search.tsx) 支援鍵盤、滑鼠和觸控。Home 預設使用 `app_bar`，可搜尋所有設定。輸入 `ol`，用方向鍵選取 Volume 並按 Enter，即可切換到 Audio。點擊尾端圖示可在全域搜尋和目前頁面的 `bar` 之間切換。清除按鈕會重新顯示建議，Escape 會收起清單並保留文字。

用 `showScrim` 開啟 32% 的背景遮罩，預設關閉。展開和收合時清單會滑動並淡入淡出。持續輸入只更新結果，啟用減少動態效果時會略過轉場及波紋。

### DatePicker

在 **Demos** 開啟 [DatePicker](src/components/DatePicker.tsx)。三個欄位共用一個日期。Docked 選取後立即更新，Modal 先顯示日曆，Modal input 先顯示輸入框。兩種對話框都可切換模式，按 OK 才套用草稿，按 Cancel 或 Escape 可捨棄變更。日期採用 `YYYY-MM-DD`，年份範圍為 1900 至 2100。

外框代表今天，實心圓代表選取日期。點選月份標題可切換年份。方向鍵可逐日或逐週移動，Page Up 和 Page Down 可切換月份。

```tsx
const [date, setDate] = useState('')
return <DatePicker variant="modal_input" label="Start date" selectedDate={date}
  onSelectedDateChanged={({ selectedDate }) => setDate(selectedDate)} />
```

`today` 可指定測試用的今天日期。省略時使用本機日期。

### ProgressIndicator

開啟「Demos」頁面的「Progress indicators」。用滑桿調整進度，切換「Indeterminate」模擬未知總量，透過「Wavy track」切換波浪。下載封面固定使用直線，同步設定固定使用圓環。

[ProgressIndicator](src/components/ProgressIndicator.tsx) 與文件預覽共用 SVG 繪製程式。`progress` 使用 0 到 1 的比例。同一工作應沿用相同的形狀與波浪設定。進度未知時省略 `aria-valuenow`，減少動態效果時顯示靜態畫面。

```tsx
import { ProgressIndicator } from './components/ProgressIndicator'

<ProgressIndicator variant="linear" progress={0.65} wavy accessibleName="Downloading covers" />
<ProgressIndicator variant="circular" indeterminate accessibleName="Syncing settings" />
```

執行 `build-and-test` 可驗證兩種形狀、波浪、進度更新與無障礙屬性，並產生 `progress-indicator.png` 對照圖。

### Snackbar

按 Save Changes 或 Copy link 時，[Snackbar](src/components/Snackbar.tsx) 會在底部顯示結果，四秒後自動關閉。複製失敗時以 `durationMs={0}` 保留訊息，按 Retry 重試或按關閉圖示略過。使用端以 `open` 控制顯示，分別用 `onActionActivated` 和 `onDismissed` 處理操作和關閉。操作按鈕有焦點或游標停在可操作的提示上時會暫停計時。

請保留同一個 Snackbar 並切換 `open`。退場時按鈕立即停用，淡出與縮小完成後才移除。中途重新開啟同一則訊息會反轉動畫。替換時只顯示最後一則新訊息，從進場開始倒數。重複顯示相同文字時可更新 `messageId` 重設計時。減少動態效果會略過轉場、狀態過渡與按壓波紋。

### Tooltip

[Tooltip](src/components/Tooltip.tsx) 提供 `plain` 和 `rich` 兩種樣式。將滑鼠停在 System、Light 或 Dark 上，或以 Tab 聚焦，即可看到 Plain。資訊按鈕顯示 Rich，含標題、說明和 Got it 按鈕。可用 Escape 或點擊外部關閉。`TooltipButton` 會將提示框放在瀏覽器頂層，優先顯示在按鈕上方，空間不足時改至下方。觸控長按 500ms 不會切換主題。

Plain 和 Rich 共用置中縮放與透明度動畫。進場為 150ms（80% → 100%），退場為 100ms（100% → 80%）。退場時立即停用操作，動畫結束後隱藏。快速反轉會接續當前進度，偏好減少動態效果時立即切換。

### ExtendedFab

Profile 頁將「Save changes」放在右下角。按下後會儲存目前設定，按鈕會移到 Snackbar 上方。切換至 Home 或 Audio，右下角會換成「Edit profile」或「Quick actions」。Demos 頁面沒有浮動按鈕。

當主要動作需要文字說明時，使用 [ExtendedFab](src/components/ExtendedFab.tsx)。`variant` 支援 `small`、`medium`、`large`。由外層依捲動方向或可用空間設定 `expanded`。收合後保留圖示與原本的無障礙名稱。

```tsx
import { ExtendedFab } from './components/ExtendedFab'

<ExtendedFab variant="medium" label="儲存變更" expanded={showLabel} onActivated={save} />
```

以 `build-and-test` 執行 [測試範例](tests/fixture.tsx)，檢查三種尺寸、寬度回彈、文字淡入淡出與減少動態效果。

### FloatingActionButton

Home 頁右下角的 [FloatingActionButton](src/components/FloatingActionButton.tsx) 使用鉛筆圖示開啟 Edit profile。捲動時位置固定，Snackbar 出現時按鈕上移。請將元件放在捲動區外，以 `variant` 選擇 `fab`、`medium` 或 `large`，透過 `onActivated` 處理操作。切換 `shown` 可播放縮放與淡入淡出動畫。啟用減少動態效果後會立即切換。

### FabMenu

在 Audio 頁面開啟右下角的 [FabMenu](src/components/FabMenu.tsx)，可前往 Demos、儲存變更或編輯個人資料。由外層以 `expanded` 和 `onExpandedChanged` 控制開關，並透過 `onItemActivated({ itemId })` 處理操作。傳入二至六個含 `id`、`icon`、`label` 的項目。方向鍵可循環移動，Escape 關閉並將焦點還給 FAB。

### Lists

開啟 **Demos → Scroll views**。播放清單初始按曲名字母順序排列，切換「Segmented lists」即可顯示分段樣式。選取曲目後，按其他列的資訊按鈕可查看詳情，並保留原選取。

拖曳把手或聚焦把手後按上下方向鍵即可移動曲目。按 Escape 取消拖曳。設定 `reorderable` 可顯示把手，使用 `handleLabel` 設定其無障礙名稱。使用端收到 `onItemReordered({ itemId, fromIndex, toIndex })` 時，在 `items` 副本中取出曲目，插入從 0 起算的最終位置，再傳回副本。

按住把手拖出 ScrollView 上緣或下緣後，即使指標停住也會持續捲動。每超出 1 px，速度增加 10 px/s，上限為 960 px/s。移回範圍內、放開或取消會立即停止捲動，放置位置會依實際捲動量更新。

[Lists](src/components/Lists.tsx) 依照傳入順序顯示資料。每筆需有唯一字串 `id` 和 `headline`，可選填 `leadingIcon`、`overline`、`supportingText`、`trailingText`、`actionIcon`、`actionLabel` 和 `disabled`。由 `onItemActivated` 更新 `selectedId`，用 `onActionActivated` 處理尾端操作。兩者都會收到 `{ itemId }`。

### GridView

開啟 **Demos → Cover grid**，可用五張範例封面瀏覽一萬筆資料。[GridView](src/components/GridView.tsx) 的每筆資料要有唯一字串 `id` 和名稱 `label`。以 `columns` 指定欄數，或設為 0 依 `minItemWidth` 自動排欄。可設定 `itemHeight`、`rowGap`、`columnGap`，並透過 `style` 限制可視區高度，預設為 320 px。

用 `renderItem(item, index, selected)` 自訂非互動內容。單選和多選由 `selectionMode` 控制，收到 `onSelectedIdsChanged({ selectedIds })` 時更新 `selectedIds`。可見範圍上下各預先建立一列。方向鍵、Home、End、Page Up、Page Down 可移動焦點，以空白鍵或 Enter 選取。

### LoadingIndicator

[LoadingIndicator](src/components/LoadingIndicator.tsx) 適用於無法預估進度的工作。將 `active` 綁定到載入狀態，透過 `accessibleName` 說明工作。一般版 `default` 背景透明，`contained` 使用圓底。若稍後會顯示百分比，請從一開始就使用 `ProgressIndicator`。

在 Profile 向下拖曳封面圖庫標題至少 56 px 再放開，或按「Refresh covers」重新讀取本機 SVG。圖庫只在等待讀取與解碼時顯示圓底版。離開頁面會取消請求。元件與預覽共用七種輪廓的插值與旋轉程式，偏好減少動態效果時顯示靜態圖形。

### IconButton

[IconButton](src/components/IconButton.tsx) 的「Copy link」將 Material 3 圖示按鈕頁面網址寫入剪貼簿。瀏覽器需允許剪貼簿寫入。滑鼠停留或鍵盤聚焦時會顯示 `label`。書籤使用 `variant="toggle"`，由外層接受 `onSelectedChanged` 的請求並更新 `selected`，在 `icon` 與 `selectedIcon` 間切換。

### VerticalMenu

點擊標題旁的「⋮」或按上下方向鍵，開啟 [VerticalMenu](src/components/VerticalMenu.tsx)。選擇 Save changes 會呼叫原有的儲存處理函式。Save a copy 示範停用項目，可聚焦但無法執行。

`VerticalMenuButton` 負責定位與開關。用 `items` 提供操作，透過 `onItemActivated({ itemId })` 接收結果。方向鍵可循環移動，Home 和 End 可跳到首尾，Enter 或空白鍵執行。按 Escape 關閉並回到按鈕，也可按 Tab 或點擊外部離開。

選單依按鈕位置決定縮放原點。開啟與關閉時使用 Fast Spatial 彈簧縮放（80% 至 100%），搭配 Fast Effects 淡入淡出。關閉時立即停用操作，動畫結束後才移除浮層。快速重開會取消先前的移除動作。按鈕及可用項目支援懸停、按壓漸變與波紋。系統偏好減少動態效果時會立即切換。

選單項目和「⋮」按鈕取得焦點時不繪製外框。鍵盤焦點以 10% 不透明度的主色底提示。用滑鼠或觸控開啟時，第一項維持原本底色。

### BottomSheet 與 SideSheet

從導覽列選「Demos」即可同時操作封面網格、下拉選單、進度指示器與捲動區。「Edit profile」開啟個人資料編輯器，「Sleep timer」前往 Audio。選取封面後按「Open sheet」再選「View details」，即可查看選取結果。緊湊及中等寬度（小於 840px）使用 [BottomSheet](src/components/BottomSheet.tsx)，較寬時改用 [SideSheet](src/components/SideSheet.tsx)。底部面板靠下置中，最大寬度為 640px。標準模式可同時操作主畫面。按返回箭頭可回到選取數量摘要。Focus mode 切換為模態面板，Show alongside 恢復標準模式。

底部面板開啟時展開至內容高度。點擊把手或按上下鍵可切換位置。標準模式收合時露出 56px，較高的模態面板可停在視窗一半。往下拖至底部、按關閉、在面板內按 Escape 或點擊模態遮罩會請求關閉。使用端保留元件以播放退場動畫。

```tsx
const [open, setOpen] = useState(false)
return <>
  <button onClick={() => setOpen(true)}>查看說明</button>
  <BottomSheet open={open} variant="modal" title="睡眠計時器" closeLabel="關閉"
    handleLabel="調整面板高度" onDismissed={() => setOpen(false)}>
    <p>在音訊設定中調整分鐘與秒數。</p>
  </BottomSheet>
</>
```

### Carousel

前往 Profile，按 Next layout 依序比較六種[輪播版型](src/components/Carousel.tsx)。拖曳、捲動、點擊項目或使用方向鍵切換，Home 和 End 可跳到首尾。全螢幕版會填滿指定區域，使用上下鍵翻頁。

輪播取得焦點時不繪製外框。鍵盤操作時目前圖片會疊上 10% 不透明度的主色。兩種 uncontained 版型中的白色內框標示目前項目，與焦點無關。

`items` 每筆需有 `source` 和 `altText`，另可提供 `label`、`aspectRatio` 或 `video`。影片以圖片作為封面，點選目前項目或按 Enter 播放或暫停。透過 `onCurrentIndexChanged` 更新 `currentIndex`，可用 `alignment="center"` 置中。瀏覽器與文件預覽共用捲動和裁切計算。

### Dialog

[Dialog](src/components/Dialog.tsx) 使用瀏覽器原生的 `showModal()`。從「⋮」選擇 Reset settings 會開啟 `basic` 對話框，預設聚焦 Cancel。按 Reset 才會還原表單預設值，主題和頁面保持不變。點擊遮罩或按 Escape 會取消操作。

選擇 Edit profile 會開啟 `full_screen` 對話框。只有按 Apply 才套用姓名與通知管道，姓名空白時停用 Apply。關閉時捨棄草稿。使用端以 `open` 控制顯示，在 `onConfirmed` 或 `onDismissed` 處理完畢後關閉。

### Badge

[Badge](src/components/Badge.tsx) 在 Home 顯示小圓點，Profile 顯示 `8`，Audio 顯示 `999+`。在導覽項目加上 `badge: { variant: 'large', label: '8', description: '8 notifications' }`。只提示新動態時用 `variant: 'small'`。省略 `badge` 即可隱藏，按鈕會將 `description` 提供給輔助技術。

### ExposedDropdownMenu

開啟「Demos」頁面的「Dropdown menus」。[ExposedDropdownMenu](src/components/ExposedDropdownMenu.tsx) 內建文字欄位和開關箭頭。Size 使用預設的 `read_only` 模式，City 使用 `editable`，輸入 `yo` 可找到 New York 與 Tokyo。按 ↑、↓ 移動，Enter 選取，Esc 取消。篩選文字不會成為選取值。

傳入 `items` 和 `selectedId`，在 `onSelectedIdChanged={({ selectedId }) => setCity(selectedId)}` 中接受新 ID。每個項目都要有唯一的 `id` 和顯示用的 `label`，可用 `disabled` 停用個別項目。

### TimePicker

在 Demos → Time pickers 操作內嵌滾輪，或按 Open dial 開啟鐘面。24-hour clock 可切換時制。按 Enter time 切換數字輸入。點選小時後會自動進入分鐘，拖曳指針可調整到單一分鐘。對話框只有按 OK 才套用。

### ScrollField

捲動模式下，拖曳數字或全選網頁文字都不會反白欄位中的數字。點選中央或按 Enter 進入輸入模式後，可選取、複製或取代數字。回到捲動模式時會清除欄位內的文字選取。

設定 `disabled={true}` 後，拖曳、滾輪、點按和鍵盤輸入都不會移動數字或觸發 `onValueChanged`。操作途中停用會立即取消拖曳、動畫與未提交的輸入，並將已確認的值置中。外層頁面仍可捲動。

開啟 Audio 頁的 Sleep timer。[ScrollField](src/components/ScrollField.tsx) 的分鐘欄使用 medium，範圍為 0–999。秒數欄使用 small，從 00 到 59 獨立循環。四位數可設定 `size="large"` 和 `maximum={9999}`。拖曳、滾動或點選上下數字即可調整，點選中央或按 Enter 可輸入。Enter 或移開焦點會提交有效值，Escape 取消。Save Changes 會輸出 `timerMinutes` 和 `timerSeconds`。

### NavigationRail

選取項目時，兩個指示器分別收縮和展開，頁面內容淡入。按壓波紋限制在膠囊內。展開與收合使用每 16ms 取樣的彈簧曲線，標籤在動畫進度一半時換位。開啟減少動態效果會略過動畫。

[NavigationRail](src/components/NavigationRail.tsx) 預設寬 96px。按選單展開至 220px，標籤會移到圖示旁。Home 顯示設定總覽，Profile 顯示名稱和通知管道，Audio 顯示聲道與滑桿，Demos 集中展示互動元件，More 停用。父層分別處理 `onSelectedIdChanged` 和 `onExpandedChanged`，切頁會保留尚未儲存的值。視窗寬度小於 740px 時改用橫列。

### RadioButton 和 Slider

[RadioButton](src/components/RadioButton.tsx) 使用原生單選按鈕，同組共用 `name`。用 `selected` 表示目前選項，透過 `onSelectedChanged` 接收選取請求。Tab 會移至群組內已選項，方向鍵可切換 Stereo 和 Mono。

[Slider](src/components/Slider.tsx) 以原生 range 接收操作，透過 `onValueChanged` 回傳數值。預設 `steps={0}` 可連續拖曳。範例設定 `steps={9}`，在 0% 到 100% 之間每次調整 10%。Home 和 End 可跳至兩端。

Volume 使用預設的 `standard`。Balance 使用 `centered`，以 −50 到 50 的中點 0 為填色起點。Range 使用 `range`，由 `startValue` 和 `endValue` 控制兩個滑把。`onRangeChanged` 一次回傳兩個端點。按 Tab 切換滑把，方向鍵可移動到另一個滑把的位置。

### Checkbox

[Checkbox](src/components/Checkbox.tsx) 以 `aria-checked="mixed"` 表示部分選取。`indeterminate` 優先於 `checked`。測試涵蓋 48 × 48px 點擊區、18 × 18px 方框、錯誤樣式、停用與父層忽略變更請求的情況。

背景和 SVG 路徑一起縮放，勾選時由 60% 放大到 100%（350ms），取消時縮回 60%（150ms），淡入與淡出各 50ms。勾號的長筆畫從轉折點伸出，切換部分選取時，三個頂點會在 350ms 內變形成橫線。測試透過 Chromium 的動畫時間軸檢查中途與結束畫面，並確認停用及減少動態效果時立即更新。`check.svg` 仍供 Switch 使用。

### Switch

原生 button 搭配 switch 角色、aria-checked、accessibleName 和 disabled。checked 由父層持有，只有原生 click 觸發 onCheckedChanged。聚焦時軌道邊框寬度為 0。軌道圓角 16px。開啟時白色滑塊直徑 24px，中央顯示 16px 的紫色 `check.svg`。按下時滑塊直徑為 28px。

| 案例 | 結果 |
| --- | --- |
| enable_switch、disable_switch | 各一次請求，checked 分別為 true、false。父層忽略時，原值維持 false、true |
| disabled_activation | 0 次請求 |
| unchecked_default | 52 × 32px，#E6E0E9，2px 描邊，16px 滑塊 x = 8px |
| checked_focused | #6750A4，滑塊 x = 24px，無焦點框 |
| disabled_checked | 從聚焦改為停用後，透明度 0.5，滑塊 x = 24px |

實測軌道背景與滑塊位移的 transitionend 均為 150ms，ease-in-out，延遲 0ms。切換後即時更新 aria-checked。減少動態效果模式下兩者均為 0ms。

### Button

`variant="default"` 觸發 `onActivated()`。`variant="toggle"` 以 `aria-pressed` 表示外層傳入的 `selected`，按下時只呼叫 `onSelectedChanged({ selected })`。兩者都能用 `color` 選擇 `elevated`、`filled`（預設）、`tonal`、`outlined`、`text`。

```tsx
<Button variant="toggle" color="tonal" label="Pin" selected={pinned}
  onSelectedChanged={({ selected }) => setPinned(selected)} />
```

最小寬 88px，高 40px，左右內距 16px。單行文字使用 Inter 14px / 500，行高 20px，超長時省略。圓角從預設 20px 變成選取時的 12px，按住時縮至 8px。

| 案例 | 結果 |
| --- | --- |
| enabled_activation、disabled_activation | 啟用時 1 次，停用時 0 次。停用文字不透明度為 38%，底色或外框為 10% |
| cancel_press | 派送 pointercancel 後恢復懸停色，移出再放開共 0 次回呼 |
| default_button | 高 40px，#6750A4，標籤 Save |
| pressed_focus | 按下或鍵盤聚焦時疊加 10% 文字色 |

懸停時疊加 8% 文字色。狀態層與圓角轉場使用 100ms ease-out，減少動態效果模式下為 0ms。

## 截圖與 Slint 比對基準

Chromium 全新瀏覽器環境，896 × 912 CSS px，DPR 1，縮放 100%，一般動態效果。確認 Inter 載入並等待所有動畫結束。每次測試會將 PNG 寫入主專案的 `build/examples/react/screenshots/`。原有的[比對基準圖](../../tests/screenshots/react/)會保留，測試只檢查程式中宣告的斷言，未自動進行逐像素比較。

| 檔名 | 操作 |
| --- | --- |
| default.png | System 搭配淺色系統，首次載入，無焦點 |
| search-app-bar.png | 全域搜尋 OL，列出 Volume |
| split-button.png | Audio 頁面的儲存選單 |
| split-button-sizes.png | XS 到 XL 的一般與停用狀態 |
| search-bar.png | 在 Audio 頁面搜尋 a，列出符合的項目 |
| vertical-menu.png | 用向下鍵開啟 Project actions，焦點在 Save changes |
| tooltip-plain.png | System 上方的簡短提示 |
| tooltip-rich.png | 資訊按鈕下方的主題說明和 Got it 按鈕 |
| navigation-expanded.png | 展開導覽列，Home 保持選取 |
| slider-dragging.png | 深色主題下按住 Balance 滑把，顯示負數提示 |
| dark.png | System 搭配深色系統，無焦點 |
| switch-checked.png | 點擊 Notifications 開啟，保留焦點 |
| switch-unchecked.png | 按空白鍵關閉 Notifications，保留焦點 |
| button-hovered.png | 清除焦點後移入按鈕 |
| button-pressed.png | 在按鈕上按住滑鼠，保留焦點 |
| button-focused.png | 移開滑鼠，再以鍵盤 Tab 聚焦按鈕 |
| buttons-and-cards.png、buttons-and-cards-dark.png | 淺色與深色主題下的三種卡片、五種按鈕配色，以及一般、未選、已選狀態 |

### 規格留白處的選值與平台對應

- Inter 採用 `@fontsource-variable/inter@5.3.2`，Google Fonts v21，Latin normal 可變字重檔 `files/inter-latin-wght-normal.woff2`。SHA-256 為 `7607354f1c7c3affaa83d5efbc70b35528d5f4a9d2976f5537c21a5ffc9caa90`。關閉字型合成與自動光學尺寸，字距為 normal，英文由左至右排列。
- 標題行高 30px。設定文字使用 on_surface（淺色 #1D1B20，深色 #E6E0E9）、16px、400、行高 24px。Developer Mode 文字維持相同顏色與字重，0.5 透明度套用於整個停用開關。列高由 32px 開關決定，左右兩端對齊，文字與控制項最小間隔 12px。僅開關本身接受操作。
- 在 896 × 912 視窗中，卡片為 632 × 870px，左上角位於 (180, 21)。兩欄各寬 280px，欄距為 24px，欄內各組間距為 20px，滑桿組的每列高 48px。
- 使用 CSS 邏輯像素、border-box 和 sRGB。ease_in_out 對應 ease-in-out，ease_out 對應 ease-out。按鈕與開關支援鍵盤聚焦，聚焦時無外框。開關以 aria-checked 同步表達布林值與勾選狀態。

## 尚未驗證

可參考 [Slint C++ 範例](../slint/cpp/README.zh-TW.md) 的測試結果。兩端皆使用 Inter，尚未核對字型版本或逐像素比較兩個框架的畫面。瀏覽器測試涵蓋 Chromium。其他瀏覽器、實體觸控裝置、螢幕閱讀器朗讀、Card 外部圖片載入與長標籤截斷均未實測。
