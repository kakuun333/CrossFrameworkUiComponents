# 文件網站

[English](README.md) · **繁體中文**

請從儲存庫根目錄執行下列指令。建置腳本需要 Python 3.10 以上版本，會在需要時建立共用的 `.venv`，並安裝 `scripts/requirements-docs.txt` 中的依賴套件。建置和預覽網站時還需要 Node.js 22.12 以上版本與 npm，才能打包 React 範例。GitHub Actions 使用 Node.js 24。

```shell
python scripts/build_docs.py preview
python scripts/build_docs.py build
```

省略動作可開啟選單。預覽會監看結構描述、翻譯檔、元件、樣式、圖示、預覽介面和 Zensical 內容。按 Ctrl+C 停止伺服器。

## 來源與輸出

[從零開始撰寫元件](content/zh-TW/tutorial/first-component.md)的程式碼、互動預覽與 ZIP 下載檔共用同一份 [first-component 範例](../skills/cross-framework-ui-components/assets/examples/first-component/)。修改範例的 YAML 後，重新產生文件即可同步更新。

- [zensical.toml](zensical.toml) 定義導覽、語言選項與主題設定。
- 元件、樣式及圖示頁面來自[內建資源](../skills/cross-framework-ui-components/assets/)。建置與預覽會將[元件預覽工具](../skills/cross-framework-ui-components/scripts/preview/)及通過驗證的範例打包至 `content/gallery/`。修改來源資源後，執行 `python scripts/generate_docs.py` 重新產生 Markdown。
- [content/](content/) 收錄自動產生的英文和繁體中文參考頁面。若要調整頁面，請修改[結構描述](../skills/cross-framework-ui-components/assets/component.schema.json)、[翻譯檔](../scripts/docs.zh-TW.json)或[產生器](../scripts/generate_docs.py)。
- [overrides/](overrides/) 和 [language.js](content/javascripts/language.js) 讓讀者切換語言時能停留在原本的章節和標題。
- Zensical 先將網站寫入專案內的 `docs/site/`。靜態網站建置成功後會移至 `build/docs/`。GitHub Pages 只上傳後者。

## React 範例

英文和繁體中文的首頁與元件頁面都提供 [React 線上範例](https://kakuun333.github.io/CrossFrameworkUiComponents/examples/react/)連結。建置和預覽指令都會先以 release 模式執行 `examples/react/build.py`，將 `dist/` 的輸出複製至 `docs/content/examples/react/`，再啟動 Zensical。編輯 React 原始碼後請重新啟動預覽。需要即時更新時，請執行 `python examples/react/build.py run --non-interactive`。

[Pages 工作流程](../.github/workflows/docs.yml) 會測試拉取請求，並從預設分支將參考文件和範例一併發布。範例以相對網址載入資源，同一份建置結果可用於本機網站根目錄及 GitHub Pages 的儲存庫子路徑。

## 驗證

安裝文件所需的相依套件後，在儲存庫根目錄執行下列指令。

```shell
python scripts/generate_docs.py --check
python -m unittest discover -s tests -p test_generate_docs.py -v
python scripts/generate_docs.py --build
```

整合測試會分別以本機網址和 GitHub Pages 專案網址建置兩種語言的網站。最後一個指令使用與[部署工作流程](../.github/workflows/docs.yml)相同的嚴格建置設定。
