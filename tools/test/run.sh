#!/usr/bin/env bash
# テストをまとめて動かす。使い方:
#   bash tools/test/run.sh                 … いつもの一式（通信・戦闘・画面・回転・音・試合・結果・刃の向き。長いものから始める）
#   bash tools/test/run.sh combat.js cpu.js … 指定したものだけ
#   bash tools/test/run.sh -j 1 ...        … 同時に動かす数（ふだんはCPUの数、多くて4。1 なら1つずつ順番に）
# テストは同時にいくつか動かして、終わったら並べた順に結果を出す（1つずつだと長いので）
# 結果の画像は tools/test/out/ にできる（git には入らない）
set -u
N=$(nproc 2>/dev/null || echo 2); J=$(( N < 4 ? N : 4 ))
if [ "${1:-}" = "-j" ]; then J="$2"; shift 2; fi
T="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$T/../.." && pwd)"
mkdir -p "$T/out/pose" "$T/.cache"
# three.js r128 の写し（試合の画面と同じもの）。無ければ cdnjs から1回だけ取る
if [ ! -s "$T/.cache/three.min.js" ]; then
  curl -sfL -o "$T/.cache/three.min.js" https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js || { echo "three.js を取れませんでした"; exit 1; }
fi
# ゲームを http://localhost:8765 で配る（終わったら止める）
python3 -m http.server 8765 --directory "$ROOT" >/dev/null 2>&1 & SRV=$!
disown $SRV
LOG="$(mktemp -d)"
trap 'kill $SRV 2>/dev/null; rm -rf "$LOG"' EXIT
sleep 1
if [ $# -eq 0 ]; then set -- net2.js "combat.js cb" "screens.js v pc" "screens.js v ph" "screens.js v pt" "screens.js v se" "rot.js ph" net3.js snd-game.js "play.js q" result.js edge.js; fi
cd "$T"
T0=$(date +%s)
one() {
  local n=$1 t=$2 s; s=$(date +%s)
  # fonts.googleapis はつながらない環境があるので、そのメッセージは消す
  eval "timeout 900 node $t" 2>&1 | grep -v "agent-proxy\|fonts.googleapis\|If a host\|Use the Read\|^$" > "$LOG/$n.txt"
  echo $(( $(date +%s) - s )) > "$LOG/$n.sec"
  echo "  おわり：$t（$(cat "$LOG/$n.sec") 秒）"
}
i=0
for t in "$@"; do
  while [ "$(jobs -rp | wc -l)" -ge "$J" ]; do wait -n; done
  one $i "$t" & i=$((i + 1))
done
wait
i=0
for t in "$@"; do
  echo "=== $t（$(cat "$LOG/$i.sec") 秒）"
  cat "$LOG/$i.txt"; i=$((i + 1))
done
echo "--- ぜんぶで $(( $(date +%s) - T0 )) 秒（同時に $J つ）"
