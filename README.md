# note-reader

noteの記事ページに、フォント・文字サイズ・行間・幅・テーマ・縦書きを変えられる「リーダー表示」を重ねるユーザースクリプト。DB不要、設定はブラウザ内に保存されます。

## インストール
1. Tampermonkey / Violentmonkey を入れる（Chromeは拡張機能の詳細で「ユーザースクリプトを許可」をオン）
2. `dist/note-reader.user.js` を開いてインストール

## 使い方
`https://note.com/<user>/n/<id>` の右下「📖 リーダー」をクリック。Escで閉じる。

## 構成
- `src/extract.js` 記事取得（非公式API `api/v3/notes/{id}`、失敗時はDOM）とサニタイズ
- `src/reader.js` リーダー表示・設定パネル
- `./build.sh` で `dist/note-reader.user.js` を生成

## 注意
非公式APIのため予告なく動かなくなることがあります。個人で読む用途にとどめてください。
