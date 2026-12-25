# Godot Engine 範例（GDExtension C++）

[English](README.md) · **繁體中文**

此目錄記錄範例的實作規劃。目前僅提供文件，尚未包含可執行的 Godot 專案、原生程式庫或建置腳本。

先閱讀 [Godot 共用規範](../../../../skills/cross-framework-ui-components/references/frameworks/godot/godot.md) 和 [GDExtension C++ 實作規範](../../../../skills/cross-framework-ui-components/references/frameworks/godot/gdextension-cpp.md)。從[元件登錄檔](../../../../skills/cross-framework-ui-components/assets/components/registry.yaml)查找元件，以 C++ 實作可由 Godot 場景建立的控制項。

## 預定目錄

```text
examples/godot/gdextension/cpp/
├── README.md
├── README.zh-TW.md
├── build.py
├── CMakeLists.txt
├── dependencies/
│   └── godot-cpp/
├── src/
│   └── RegisterTypes.cpp
├── project/
│   ├── project.godot
│   ├── components.gdextension
│   └── ui/
│       └── main.tscn
└── tests/
```

## 建置與驗證規劃

準備 Godot 4、相容的 `godot-cpp`、CMake 和目標平台的 C++ 編譯器。由此範例的 `build.py` 獨立管理依賴和建置流程，將中間檔與輸出放在儲存庫根目錄下的 `build/examples/godot/gdextension/cpp/`。

1. 依目標平台、架構與建置組態編譯原生程式庫。
2. 將 `project/` 複製到輸出目錄，依 `components.gdextension` 的 `res://` 路徑放置程式庫和執行時依賴。以複製後的 `project.godot` 所在目錄為資源根目錄。
3. 分別驗證 Debug 與 Release 的載入結果。確認場景能建立已註冊的控制項，並讀寫屬性、接收訊號。
4. 以兩個 `Switch` 驗證變更請求互相獨立。移除並重新加入場景後，檢查訊號是否重複觸發，以及是否留下失效的節點參照。
