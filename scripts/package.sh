#!/bin/sh
# 크롬 웹 스토어 업로드용 zip을 dist/에 만든다.
set -e
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./manifest.json').version")
OUT="dist/naver-review-sorter-$VERSION.zip"
mkdir -p dist
rm -f "$OUT"
zip -q -X "$OUT" manifest.json src/core.js src/content.js src/content.css \
  icons/icon16.png icons/icon32.png icons/icon48.png icons/icon128.png \
  popup/popup.html popup/popup.css
echo "$OUT"
unzip -l "$OUT"
