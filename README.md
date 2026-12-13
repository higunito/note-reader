# note-reader

noteの記事ページを、文庫本のようにページをめくって読める「リーダー表示」にするユーザースクリプト。フォント・文字サイズ・行間・幅・テーマ・縦書きを変えられます。DB不要、設定はブラウザ内に保存されます。

## インストール
1. Tampermonkey / Violentmonkey を入れる（Chromeは拡張機能の詳細で「ユーザースクリプトを許可」をオン）
2. 下のリンクを開いて「インストール」を押す

   **[note-reader.user.js をインストール](https://raw.githubusercontent.com/higunito/note-reader/main/dist/note-reader.user.js)**

   （[ファイルを表示](dist/note-reader.user.js) / 以降の更新は自動で届きます）

## 使い方
`https://note.com/<user>/n/<id>` の右下の本のアイコンをクリック。ページ送りは画面の左右クリック・矢印キー・スワイプ。縦書きは右から左へ読み進めます。Escで閉じる。

## 構成
- `src/extract.js` 記事取得（非公式API `api/v3/notes/{id}`、失敗時はDOM）とサニタイズ
- `src/reader.js` リーダー表示・設定パネル
- `./build.sh` で `dist/note-reader.user.js` を生成

## 注意
非公式APIのため予告なく動かなくなることがあります。個人で読む用途にとどめてください。
