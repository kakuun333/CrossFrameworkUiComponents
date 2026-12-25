# Godot Engine 範例（GDScript）

[English](README.md) · **繁體中文**

此目錄記錄範例的實作規劃。目前僅提供文件，尚未包含可執行的 Godot 專案或建置腳本。

先閱讀 [Godot 共用規範](../../../skills/cross-framework-ui-components/references/frameworks/godot/godot.md) 和 [GDScript 實作規範](../../../skills/cross-framework-ui-components/references/frameworks/godot/gdscript.md)。從[元件登錄檔](../../../skills/cross-framework-ui-components/assets/components/registry.yaml)查找元件，沿用相同的屬性、事件、樣式與驗收條件。

## 預定目錄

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

## 建置與驗證規劃

使用支援目標 GDScript 語法的 Godot 4。由此範例的 `build.py` 獨立處理引擎版本檢查、專案複製、資源匯入和執行。將暫存專案、匯入快取與輸出放在儲存庫根目錄下的 `build/examples/godot/gdscript/`。

可先用兩個 `Switch` 驗證受控狀態。父節點接受第一個開關的變更請求，拒絕第二個。確認只有第一個開關改變，且每次操作只送出一次訊號。再重新載入場景，確認初始值與訊號連線正確。
