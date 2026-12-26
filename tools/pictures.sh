#!/bin/sh
# Draws the share picture and the icons again: assets/share.png, the icons and favicon.ico. On a Mac with Google Chrome.
set -eu
cd "$(dirname "$0")/.."
chrome="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
tmp=$(mktemp -d)
PORT=4193 node tools/serve.mjs >/dev/null &
server=$!
trap 'kill $server; rm -rf "$tmp"' EXIT
sleep 1

shot() { # address, width, height, file
  "$chrome" --headless --user-data-dir="$tmp/chrome" --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=4000 \
    --window-size="$2,$3" --screenshot="$4" "$1" >/dev/null 2>&1
}
shot http://127.0.0.1:4193/tools/share.html 1200 630 "$PWD/assets/share.png"

# The icon without the empty rim it has in the Dock, and without round corners for phones, which cut their own.
sed 's/viewBox="0 0 1024 1024"/viewBox="100 100 824 824" width="512" height="512"/' assets/icon.svg > "$tmp/round.svg"
sed 's/viewBox="0 0 1024 1024"/viewBox="100 100 824 824" width="512" height="512"/; s/ rx="186"//' assets/icon.svg > "$tmp/square.svg"
for kind in round square; do
  printf '<!doctype html><style>body{margin:0}svg{display:block}</style>' > "$tmp/$kind.html"
  cat "$tmp/$kind.svg" >> "$tmp/$kind.html"
  "$chrome" --headless --user-data-dir="$tmp/chrome" --hide-scrollbars --force-device-scale-factor=1 \
    --default-background-color=00000000 --window-size=512,512 --screenshot="$tmp/$kind.png" "file://$tmp/$kind.html" >/dev/null 2>&1
done
sips -z 180 180 "$tmp/square.png" --out assets/apple-touch-icon.png >/dev/null
sips -z 192 192 "$tmp/round.png" --out assets/icon-192.png >/dev/null
cp "$tmp/round.png" assets/icon-512.png
cp "$tmp/square.png" assets/icon-maskable-512.png
sips -z 32 32 "$tmp/round.png" --out "$tmp/32.png" >/dev/null
sips -z 16 16 "$tmp/round.png" --out "$tmp/16.png" >/dev/null
node -e '
  const fs = require("fs"), files = process.argv.slice(1).map((f) => fs.readFileSync(f)), sizes = [16, 32]
  const head = Buffer.alloc(6 + 16 * files.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(files.length, 4)
  let at = head.length
  files.forEach((f, i) => { const o = 6 + 16 * i; head[o] = sizes[i]; head[o + 1] = sizes[i]; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(f.length, o + 8); head.writeUInt32LE(at, o + 12); at += f.length })
  fs.writeFileSync("favicon.ico", Buffer.concat([head, ...files]))' "$tmp/16.png" "$tmp/32.png"
