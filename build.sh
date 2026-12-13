#!/bin/sh
# src を結合して dist/note-reader.user.js を生成
cd "$(dirname "$0")"
mkdir -p dist
{ cat src/header.js; echo; cat src/extract.js; echo; cat src/reader.js; } > dist/note-reader.user.js
echo "built dist/note-reader.user.js"
