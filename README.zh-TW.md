# CrossFrameworkUiComponents

[English](README.md) · **繁體中文**

使用跨框架的 YAML 規格，產生外觀和行為一致的原生 UI 元件。

## 標準資源庫

- [元件庫](skills/cross-framework-ui-components/assets/components/)定義各框架範例共用的 API、外觀與行為。請從[登錄檔](skills/cross-framework-ui-components/assets/components/registry.yaml)查詢公開名稱，並在 `kind: component` 節點中使用。
- [圖示庫](skills/cross-framework-ui-components/assets/icons/)提供共用 SVG。使用 `kind: icon` 並指定路徑，例如 `asset: "@/icons/home.svg"`。可在[圖示圖庫](docs/content/zh-TW/assets/icons.md)查看各圖示路徑。

## 使用技能

可直接使用[技能目錄](skills/cross-framework-ui-components/)，或將整個目錄複製到工具的技能目錄中。[SKILL.md](skills/cross-framework-ui-components/SKILL.md) 說明工作流程。請一併保留資源、參考文件與 Python 工具。使用 Python 3.10 以上版本，在 `SKILL.md` 所在的目錄執行下列指令。

```shell
python -m pip install -r scripts/requirements.txt
python scripts/validate_spec.py assets/component.template.yaml
python scripts/validate_library.py
```

## 使用專案資源庫

將[範例專案](skills/cross-framework-ui-components/assets/examples/project-library/)內的 `cfuc-ui-project.yaml` 與 `ui/` 複製到新專案根目錄。設定檔可指定元件、樣式、圖示與主題目錄。元件同名時優先使用專案版本。`@/` 指向技能的標準資源，`@project/` 指向專案資源。詳見[專案資源庫指南](skills/cross-framework-ui-components/references/project-library.md)。

在技能目錄執行下列指令，將範例路徑換成你的專案路徑。索引只列出專案元件。預覽器和單一規格驗證器會從元件所在目錄往上尋找最近的 `cfuc-ui-project.yaml`。

```shell
python scripts/generate_registry.py --project assets/examples/project-library
python scripts/validate_library.py --project assets/examples/project-library
python scripts/preview.py assets/examples/project-library/ui/screens/settings/component.yaml
```

## 即時預覽

在儲存庫根目錄，使用同一個 Python 環境執行下列兩個指令。每個環境只需安裝一次相依套件。修改元件、子元件或共用樣式並儲存後，瀏覽器會自動重新整理。按 Ctrl+C 停止預覽。

```shell
python -m pip install -r skills/cross-framework-ui-components/scripts/requirements.txt
python skills/cross-framework-ui-components/scripts/preview.py skills/cross-framework-ui-components/assets/examples/notification-settings/component.yaml
```

試著修改 [NotificationSettings](skills/cross-framework-ui-components/assets/examples/notification-settings/component.yaml) 的開關屬性與按鈕標籤。樣式表、主題與事件綁定的用法請參閱[繁體中文範例](docs/content/zh-TW/index.md#preview-the-assets)或[英文範例](docs/content/index.md#preview-the-assets)。

## 轉送子元件事件

所有元件 YAML 檔案都使用 `schema_version: "1.3.0"`。請在每個 `kind: component` 實例上綁定 `component_events`。[雙開關範例](docs/content/zh-TW/index.md#forward-child-events)將兩個設定分別綁定至兩個 Switch 實例，再將各自的請求轉送至對應的父元件事件。詳見[對應規則](skills/cross-framework-ui-components/references/specification.md#forwarding-child-events)。

## 跨元件共用樣式

範例與預覽預設跟隨系統配色。可在主題選單中選擇 **Light** 或 **Dark**。請比較[淺色截圖](tests/screenshots/react/default.png)和[深色截圖](tests/screenshots/react/dark.png)。

標準元件使用[共用色彩角色](skills/cross-framework-ui-components/assets/styles/tokens.yaml)。編輯 [light.yaml](skills/cross-framework-ui-components/assets/styles/themes/light.yaml) 和 [dark.yaml](skills/cross-framework-ui-components/assets/styles/themes/dark.yaml) 後，請在儲存庫根目錄重新產生獨立範例的配色檔和文件。

```shell
python scripts/generate_theme_colors.py
python scripts/generate_theme_colors.py --check
python scripts/generate_docs.py
```

若要使用自訂色盤，請傳入 `--light path/to/light.yaml` 或 `--dark path/to/dark.yaml`。產生的檔案已納入版本控制，因此兩個範例都能獨立建置。使用預設參數再次執行產生器即可還原標準色盤。

DSL 1.3.0 支援選用的樣式類別、具型別的設計權杖與主題。在儲存庫根目錄執行以下指令，將[按鈕範例](skills/cross-framework-ui-components/assets/styles/example/component.yaml)展開為原生框架可用的 JSON 規格。

```shell
python skills/cross-framework-ui-components/scripts/validate_spec.py skills/cross-framework-ui-components/assets/styles/example/component.yaml --resolve
python skills/cross-framework-ui-components/scripts/validate_spec.py skills/cross-framework-ui-components/assets/styles/example/component.yaml --theme skills/cross-framework-ui-components/assets/styles/themes/dark.yaml --resolve
```

[樣式表指南](skills/cross-framework-ui-components/references/stylesheets.md)說明繼承、狀態優先順序、轉場與使用端覆寫。

## 執行測試

請使用 Python 3.10 以上版本的虛擬環境，在儲存庫根目錄執行下列指令。

```shell
python -m pip install -r skills/cross-framework-ui-components/scripts/requirements.txt -r scripts/requirements-docs.txt
python -m unittest discover -s tests -v
```

## 建置範例

**Example Project** 的 React 和 Slint C++ 版本都使用標準元件庫的全部元件。`Card` 包含標題旁的 `Image`，以及並排展示的啟用與停用欄位。每欄都包含兩種 `TextField`、一組 `Checkbox`、開啟和關閉的 `Switch`、選擇 Stereo 或 Mono 的 `RadioButton`、標準、置中和範圍三種 `Slider`，以及 Save Changes `Button`。編輯任一啟用的文字欄位，四個欄位都會同步更新個人檔案名稱。選取 **All** 可同時切換 Email 和 SMS。橫線表示只選取其中一項。儲存時會將名稱、兩個通知管道的選取狀態、聲道模式、音量、平衡、選取範圍與四個開關值輸出至主控台。

開啟 **Demos → Dropdown menus**，即可試用 [ExposedDropdownMenu](skills/cross-framework-ui-components/assets/components/inputs/exposed-dropdown-menu/component.yaml) 的兩種模式。從唯讀欄位選擇尺寸，或在可編輯的 City 欄位輸入 `yo`，將結果篩選為 New York 和 Tokyo。

兩個範例各自管理相依套件，輸出分別位於儲存庫根目錄下的 `build/examples/react/` 和 `build/examples/slint/cpp/`。環境需求請參閱 [React](examples/react/README.zh-TW.md) 和 [Slint C++](examples/slint/cpp/README.zh-TW.md)。省略動作可開啟選單，使用 `--help` 可查看選項。

```shell
python examples/react/build.py build-and-test --non-interactive
python examples/slint/cpp/build.py build-and-test --non-interactive
```

另行執行 `python skills/cross-framework-ui-components/scripts/validate_library.py` 驗證共用規格。

## Godot 實作指南

先閱讀 [Godot Engine 共用規範](skills/cross-framework-ui-components/references/frameworks/godot/godot.md)，再依專案選擇對應的語言指南。範例目錄目前僅提供實作規劃。

| 實作方式 | 指南 | 範例結構 |
| --- | --- | --- |
| GDScript | [GDScript 規範](skills/cross-framework-ui-components/references/frameworks/godot/gdscript.md) | [`examples/godot/gdscript/`](examples/godot/gdscript/README.zh-TW.md) |
| GDExtension C++ | [C++ 規範](skills/cross-framework-ui-components/references/frameworks/godot/gdextension-cpp.md) | [`examples/godot/gdextension/cpp/`](examples/godot/gdextension/cpp/README.zh-TW.md) |

## 建置文件

    python scripts/build_docs.py build

詳細步驟請參閱[文件網站指南](docs/README.zh-TW.md)。

各目錄以 `README.md` 為英文主版，繁體中文版為同目錄的 `README.zh-TW.md`。翻譯檔使用 `README.<BCP-47>.md` 命名，並在標題附近加入語言切換連結。指令或行為變更時請同步更新兩個版本。
