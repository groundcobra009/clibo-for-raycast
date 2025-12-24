# Clibo for Raycast

連続コピー＆順番ペースト機能を提供するRaycast Extension。

複数のテキストを連続でコピーして、後から順番にペーストできます。

## 機能

| コマンド | 説明 |
|---------|------|
| **Start Recording** | クリップボード監視を開始。コピーした内容を自動で記録 |
| **Stop Recording** | 監視を停止し、記録した内容を保存 |
| **Paste Next** | 記録した内容を古い順から順番にペースト |
| **Clear History** | 履歴を削除 |
| **Clipboard History** | 履歴一覧を表示 |

## 使い方

1. `Start Recording` を実行（ホットキー推奨）
2. 複数のテキストを連続でコピー
3. `Stop Recording` を実行
4. ペースト先で `Paste Next` を繰り返し実行

## ホットキー設定（推奨）

Raycast設定 → Extensions → Clibo for Raycast で各コマンドにホットキーを割り当て：

| コマンド | 推奨ホットキー |
|---------|---------------|
| Start Recording | `⌥⌘R` |
| Stop Recording | `⌥⌘S` |
| Paste Next | `⌥⌘V` |

## インストール

```bash
git clone https://github.com/groundcobra009/clibo-for-raycast.git
cd clibo-for-raycast
npm install
npm run dev
```

## 技術スタック

- TypeScript + React
- @raycast/api

## ライセンス

MIT
