#!/usr/bin/env bash
# テストをまとめて動かす。使い方:
#   bash tools/test/run.sh                 … いつもの一式（画面・通信・結果・回転・試合・音・戦闘）
#   bash tools/test/run.sh combat.js cpu.js … 指定したものだけ
# 結果の画像は tools/test/out/ にできる（git には入らない）
set -u
T="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$T/../.." && pwd)"
mkdir -p "$T/out/pose" "$T/.cache"
# three.js r128 の写し（試合の画面と同じもの）。無ければ cdnjs から1回だけ取る
if [ ! -s "$T/.cache/three.min.js" ]; then
  curl -sfL -o "$T/.cache/three.min.js" https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js || { echo "three.js を取れませんでした"; exit 1; }
fi
# ゲームを http://localhost:8765 で配る（終わったら止める）
python3 -m http.server 8765 --directory "$ROOT" >/dev/null 2>&1 & SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1
if [ $# -eq 0 ]; then set -- "screens.js v" net2.js net3.js result.js "rot.js ph" "rot.js pcp" "play.js q" snd-game.js "combat.js cb"; fi
cd "$T"
for t in "$@"; do
  echo "=== $t"
  # fonts.googleapis はつながらない環境があるので、そのメッセージは消す
  eval "timeout 900 node $t" 2>&1 | grep -v "agent-proxy\|fonts.googleapis\|If a host\|Use the Read\|^$"
done
