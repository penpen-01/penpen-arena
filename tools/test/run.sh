#!/usr/bin/env bash
# テストを動かす。使い方:
#   bash tools/test/run.sh motion          … 技・モーション（戦闘・刃の向き）
#   bash tools/test/run.sh ui              … 画面（端末4つ・回転）
#   bash tools/test/run.sh net             … 通信対戦
#   bash tools/test/run.sh all             … 全部（ふだんは使わない。変えた所が広いときだけ）
#   bash tools/test/run.sh combat.js cpu.js … 指定したものだけ。まとまりと混ぜてもよい（例：motion "play.js q"）
#   bash tools/test/run.sh -j 1 ...        … 同時に動かす数（ふだんはCPUの数、多くて4。1 なら1つずつ順番に）
# 変えた所に関係するまとまりだけ動かす（いらないテストで待たない）。引数なしは使い方を出すだけ
# テストは同時にいくつか動かして、終わったら並べた順に結果を出す
# 結果の画像は tools/test/out/ にできる（git には入らない）
set -u
N=$(nproc 2>/dev/null || echo 2); J=$(( N < 4 ? N : 4 ))
if [ "${1:-}" = "-j" ]; then J="$2"; shift 2; fi
if [ $# -eq 0 ]; then sed -n '2,8p' "$0" | sed 's/^# //'; exit 0; fi
# まとまりの名前を中身に広げる（長いものを先に並べる）
L=()
for a in "$@"; do
  case "$a" in
    motion) L+=(special.js "combat.js cb" snipe.js edge.js glove.js stop.js) ;;
    ui) L+=("screens.js v pc" "screens.js v ph" "screens.js v pt" "screens.js v se" "rot.js ph" tap.js joy.js run-btn.js kobo.js "phone.js 13" "phone.js pt") ;;
    net) L+=(netsp.js netyo.js net2.js net3.js net4.js) ;;
    all) L+=(net2.js stop.js rules.js rocket.js sub.js cer.js gear.js gimmick.js snipe.js glove.js terrain.js foe.js lock.js power.js boss.js bcam.js "lcam.js map" "lcam.js boss" beta.js drums.js solo-film.js solo-flick.js solo-desk.js solo-floor.js solo-maze.js solo-room.js solo-boss.js solo-map.js "solo-tower.js way" "solo-tower.js fall" "solo-tower.js cost" solo-doll.js solo-climb.js solo-calls.js solo-loot.js solo-slide.js solo-gimmick.js solo-train.js solo-keep.js solo-bed.js "solo-castle.js walk" "solo-castle.js fight" "solo-castle.js cam" solo-edge.js ghost.js trial.js tmover.js tmotion.js tclimb.js tladder.js tcrawl.js tbone.js "combat.js cb" "screens.js v pc" "screens.js v ph" "screens.js v pt" "screens.js v se" "rot.js ph" net3.js snd-game.js special.js "play.js q" result.js edge.js tap.js joy.js run-btn.js "pause.js ph" "pause.js se" "pause.js pc" "pause.js pt" "prac.js ph" set.js lay.js zukan.js title.js kobo.js "phone.js 13" "phone.js 15" "phone.js lt" "phone.js pt") ;;
    *) L+=("$a") ;;
  esac
done
set -- "${L[@]}"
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
