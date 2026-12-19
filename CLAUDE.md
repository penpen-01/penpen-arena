# PENPEN: DIORAMA BATTLE ARENA（ペンペン：ジオラマバトルアリーナ）

ブラウザで遊ぶオリジナルの3D対戦ゲーム。白いペンギン（黄色のツノと目）がジオラマの舞台で戦う。
Three.js r128 だけ・ビルドなし。GitHub Pages（https://penpen-01.github.io/penpen-arena/）で公開。通信対戦は Firebase Realtime Database（匿名ログイン）。

**詳しいことは `docs/design.md`（企画書）にある。作業の前に関係する所を読む。** 武器ごとのしくみ・作り直しの経過・Claude が決めた数字は企画書（「5. 武器」の各節・「9. 状態の詳しい記録」）。テストの一覧は `tools/test/README.md`。

## 作者とのやりとり

- 返事は**日本語**で、ステップごとに分けて説明する。忖度しない（ダメなものはダメとはっきり言う）
- 日本語の文字を入れた画像は日本語フォント（IPAGothic：`/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf`）
- 作者からのおまかせ：「よくなる改善はどんどんしていいよ」。ただし大きな方針の変更は先に聞く
- 決まったこと・検討中のことは企画書に書く
- 他のゲームの名前・キャラ・見た目をそのまま使わない（仕組みの参考はよい）
- **新しい武器の種類は、モーションを作る前に攻撃の種類（連続攻撃の段・ため・ジャンプ・ダッシュ・スキル・必殺技・武器ボタン）を作者と決める**。Claude のおすすめで勝手に作らない。案を表にして見せ、決まってからモーションに入る
- **監修の画像は必ず `SendUserFile` で送る**（文章で「画像を見て」と書くだけにしない）：武器の形を作ったら、モーションの前に武器だけのシート（`wshot.js`：右の横・左の横・ななめ前・ななめうしろ）を送る。モーションを作ったらポーズのシート（うしろ＝試合のカメラ・前・横）も送る
- **ひとまとまり終わったら `PushNotification` で短く知らせる**（監修の画像を送ったとき・プッシュしたとき・作者の判断が要るとき。何が終わったか・何をしてほしいか）
- **モーションは「1つ作って見せてから広げる」**：まず構えと代表の技1つだけ作り、コマ送りのシートを送って OK をもらってから広げる。数字のテストが通っても「力が入って見えるか」は分からないので、送る前に自分でもシートを見る。作者の指示どうしがぶつかるとき（例「低く」と「腕を伸ばす」）は作る前にどちらを優先するか聞く
- **動画・見せる画像は短く早く**：頼まれた動きを試合の画面で1本だけ、Playwright の `recordVideo` でそのまま録って送る（1コマずつ撮る・字幕・別の向きの追加はしない。途中のコマを何度も見ない）。装備で見えにくいときは外して撮ったと一言そえる
- **考える強さ（effort）**：武器の形やモーションを作る前に「超高に変えてください」と伝え、終わったら「高に戻して大丈夫です」と伝える
- ひとまとまりをプッシュしたら、新しい会話で始めるよう伝える

## 作業の流れ

- `main` に直接コミットしてプッシュする。プッシュの前に、変えた所に関係するテストを通す
- **プッシュの前に必ず `git pull --rebase`**（作者が工房から `game-data.json` を `main` に直接公開する）
- **`game-data.json` は Claude が書きかえない**。数字はコードで変えるか、作者に工房で変えてもらう（`game-data.json` に同じ所の違いがあればそちらが勝つ）
- ヘルプ・README・企画書・この CLAUDE.md も変えた内容に合わせる。**おしらせ（`NEWS`）は更新しない**（空のまま。前のおしらせは `docs/changelog.md`）
- Firebase の web 用 apiKey はコードに入っていてよい（守りは `database.rules.json`）
- `kyokai`（作者の別のゲーム「境界の召喚士」）は読むだけ。プッシュしない
- **`solo` の枝**（GPT の作業場所）：GPT（Codex）は `solo` から始めて PR を `solo` へ出す。Claude が見てテスト（`terrain.js`・`foe.js`・`power.js` と GPT の `solo*.js`）→ `solo` に入れる → `main` に入れる。本体（`main`）を変えて GPT に見せたいときは `main` を `solo` に入れてプッシュする。`solo` で Claude が本体を直さない

## ファイル

| ファイル | 中身 |
|---|---|
| `index.html` | 画面のHTMLとCSS。`game-data.json` を読んでから `js/game.js` を始める（`?draft` は工房の下書き。`?mock` は `?gd` がなければ読まない） |
| `admin.html` / `js/admin.js` | 工房（管理者ページ）。数字・技・色・CPUを変えて GitHub API で `game-data.json` に公開 |
| `game-data.json` | 工房から公開した数字（コードとの違いだけ）。Claude は書きかえない |
| `js/game.js` | ゲームの本体（データ・模型・戦闘・CPU・入力・画面・通信） |
| `js/weapons.js` | 武器の部品キット（ひな形）とレシピ。`WeaponKit(...)` |
| `js/sound.js` | 効果音とBGM（ブラウザで合成） |
| `js/net.js` | Firebase の接続。`?mock` で `tools/fake-firebase.js` |
| `js/solo.js` | 1人用（ダンジョン）。**GPT（Codex）のファイル**（いまは空のひな形）。本体とは `window.PenGame` だけでつながる |
| `database.rules.json` | Firebase のルール（作者が反映する） |
| `docs/design.md` | 企画書 |
| `AGENTS.md` | GPT（Codex）への決まり（さわってよいファイル・枝と PR・**見た目の決まり**・テスト）。Codex が最初に読む |
| `docs/solo.md`・`docs/solo-requests.md` | GPT への説明（窓口・地形の当たり・敵・強さの倍率。窓口を足したら書き足す。**「9. 今の仕事」に GPT の仕事を1つずつ書き足す**）と、GPT からの窓口のおねがい |
| `tools/test/` | テスト（一覧は `tools/test/README.md`） |

### game.js の大事なところ（`grep -n` で探す）

- 表：`WT`（武器の種類）・`ELEM`（属性）・`SKILLS`/`SPECIALS`・`WEAPONS`（1本ずつ）・`MOVES`（技の表）・`STA`（スタミナ）・`GAUGE`（技ゲージ。ストック 0〜3）
- `buildPenguin`：+z が前。右のヒレ＝-x（`p.arm`/`p.hand`）、左のヒレ＝+x（`p.lf`/`p.lhand`）。剣は右手、盾は左手
- `ANIMS` と `keyAt`：モーションのキー（null は技の始めの姿勢）。武器ごとの構えと腕の道具：`armPose`/`armMix`（片手）・`G2`/`twoHands`/`setTwo`（両手。**左のヒレの開きは `setTwo` より先に戻す**）・`DUAL`（双剣）・`GUN`・`SN`（スナイパー）・`RK`（ロケットランチャー）・`GLOVE`/`GP`/`PK`/`glWrist`（グローブ）
- `class Fighter`：`update`・`hurt`・`block`・`swing`・`anim`（姿勢を体に当てる）・`cerAnim`（勝利画面だけの動き。**試合の動きは `anim` に入れる**）
- `aiInput`（CPU）・`playerInput`（長押し `HOLD`）・`CPUS`
- **末尾に足すだけ（順番を変えない）**：`STATES`・`WLIST`・`MVLIST`・`CPUS`（古い端末と番号がずれる）。通信は `sendState`・`applyHit`・`onEvent`
- `SHARED`（使い回す形と材質。消さない）
- `GD`（工房の数字）：`GD.reg(名前, 表)` で登録（元は `GD.base`）。`GD.use(d)` で別の数字、`GD.use()` で戻す。**工房で変えてほしい新しい表は `GD.reg` と `js/admin.js` のタブに足す**。動きと合わせた数字（時刻・長さ）は工房に出さない（`SKIP`）。`window.PP` は工房が読む。`?prev=武器` は工房のプレビュー
- 試合のルール：`RULES`（`surv`・`score`・`duel`・`team`）・`RULE_N`・`rule`・勝利画面 `startCer`/`CER`/`stow`
- サブ武器 `doSwap`・宝箱の武器 `doRocket`・弾 `projs`/`updateProjs`
- ボタンは指が少し動いても押せるしくみ（`tapB`）がある。新しいボタンもそのまま対象
- `window.__dbg`：`?mock` のときだけ。テストから中を見る・`freeze`・ゲームの時計 `clock`
- 当たり（地形）：`colliders`（箱・坂）と `ladders`（はしご）。形は `makeCol`（回した四角の上に立つ形。上の面 `ta→tb`・下の面 `ba→bb`・しるし `ledge`/`bounce`/`slide`）。4m の区画 `colGrid`/`colNear`。`groundAt`・`ceilAt`・`pushOut`（押した壁 `pushC`）・`insideSolid`・`segHit`。地形の動き `TERR`・`terrStart`/`terrMove`（ほふく `crawl`・よじ登り `clb`・はしご `lad`・滑る `sld`）
- **敵の土台**（1人用）：`Foe`（円柱の当たり `r`・`h`）・一覧 `foes`・`updateFoes`・押し合い `foeSeparate`・札 `foeTags`・敵の攻撃 `foeStrike`/`foeArea`/`foeShot`（`applyHit` を通す）・数字 `FOE`。**ペンペンの攻撃が相手を探す所は `hitList()`（ペンペン＋敵）を見る**。大きい敵の分は `xr`・`dyOf`・`topOf`・`coreOf`・`midOf`（ペンペンは今までと同じ数字になる）。新しい技で相手を探すときも `hitList` とこれを使う
- **強さの倍率**（1人用の自分だけ。クーラーボックスの効果）：表 `POW`・`powSet`/`powApply`・Fighter の `pw`（`staMax`・速さ・技ゲージ・受けるダメージ・回復薬で読む）・威力とふっとばしは `applyHit`（`powMul`）。**弾・罠・爆弾を新しく作ったら、出す所で `pk: powTag(f)` を持たせ、当たる所で `applyHit` の9つ目に渡す**（技の種類で倍率が変わるため）
- **1人用の接続口 `window.PenGame`**（`SOLO`・`soloStart`/`soloEnd`/`soloTeardown`/`soloTick`）：名前を変えたり消したりしない（`solo.js` がこわれる）。足したら `v` を上げて `docs/solo.md` に書く。`solo.js` の関数は `soloCall` で呼ぶ

## テスト

Playwright と Chromium は入っている（`playwright install` はしない）。一覧と `pose.js` などの使い方は `tools/test/README.md`。

```bash
bash tools/test/run.sh motion        # 技・モーション（combat・snipe・edge・glove）約2分
bash tools/test/run.sh ui            # 画面（端末4つ・回転）約2分
bash tools/test/run.sh net           # 通信対戦 約2分
bash tools/test/run.sh motion "play.js q"   # まとまりと1つずつを混ぜてもよい
```

- **いらないテストは動かさない**。変えた所に関係するものだけ：
  - 技・モーション・武器の形 → `motion`（形を変えたら `"play.js q"` で重さも）。`MVLIST` に足したら `net` も
  - サブ武器 → `sub.js`。ロケラン・宝箱・4つ目のマス → `rocket.js`。グローブ → `glove.js`
  - 当たり・地形の動き・`PenGame` → `terrain.js`（当たりは全部の動きに効くので、変えたら `motion` も）。敵（`Foe`・`hitList`・敵の攻撃）→ `foe.js`（相手を探す所を変えたら `motion` も）。強さの倍率（`POW`・`applyHit`・弾）→ `power.js`。地形の動きのモーション（`SLD`・`slideAnim`）→ `tmotion.js`。GPT の PR は `terrain.js`・`foe.js`・`power.js` と GPT の `solo*.js` を回す
  - **勝利画面・`cerAnim`・Fighter の共通の動きを変えたら `cer.js`**（モーションのテストだけでは勝利画面のこわれは見つからない。2026-12-18 生き残りの勝利画面が固まった）
  - ルール・HUD・結果 → `rules.js`。画面・ボタン・文字 → `ui`。工房 → `kobo.js`。通信 → `net`。音 → `snd-game.js`。CPU → `cpu.js`
  - `all`（約3分）は変えた所が広いとき（保存・HUD・`index.html`・`STATES` など）だけ。`all`・`cpu.js` はプッシュの前に1回だけ
  - 形やモーションを直している間は `edge.js` と `pose.js` だけで回す
  - **片刃の武器のモーションは `EDGE=1 ... pose.js` で刃を赤くして、うしろ・前・横から必ず見る**（`edge.js` だけでは峰が相手に向く形を見のがす）
- **トークンと時間を減らす**：画像は見た目の判断に要るときだけ見る。細かい数字は `edge.js` などで先に詰め、見た目はまとめた1枚（シート）で確かめる。**形・モーションの最後の確認（うしろ・前・横）は省かない**。テストの出力は `grep` で NG・エラー・要る数字だけ見る
- テストは同時に4つまで（`-j 1` で1つずつ）。足すテストはほかと同時に動いてもこわれないように（ポート 8765 を共有・画像の名前を重ねない）。同時に動かすと時間切れになることがある → 1つで動かしなおして確かめる
- three.js は1回目だけ cdnjs から `tools/test/.cache/` に取る。画像は `tools/test/out/`（git に入らない）
- ソフトウェア描画で遅いので、待つときは**ゲームの時計**（`__dbg.clock`）で待つ
- テストの文字は `tools/test/font.js`（本物と同じ幅の IPA ゴシック）
- `fonts.googleapis.com` の 403 は無視してよい

## 今の状態（2026-12-19。詳しくは企画書「9. 状態の詳しい記録」と武器ごとの節）

- できている：画面一式・装備・音・通信対戦・スタミナ・技ゲージ・ダッシュ・ロック・サブ武器・試合のルール（CPU戦）・勝利画面の演出・工房
- 武器：片手剣＋盾 3本（監修OK）・大剣 3本（作者OK）・双剣 3本（作者「いい感じ」）・銃 3本・スナイパー 1本（ためし）・ロケットランチャー（宝箱）・グローブ 1本（アイアンナックル。構えとストレートは作者OK、作り直し3回目）
- 武器の種類の方針：片手剣（盾なし）は保留、パチンコを追加予定（ずかんに準備中）、ブラスターは銃の種類のひとつ
- CPU：9羽（`CPUS`。名前と見た目は仮）
- 1人用：**接続口（`window.PenGame`）と地形の当たり（坂・くぐれる床・跳ね台・よじ登れる縁・はしご・滑る坂・区画分け）・敵の土台（`PenGame.enemy`）・強さの倍率（`PenGame.power`。v3）を作った**（2026-12-18）。地形の動きは動く。モーションは**お腹で滑る**だけできた（2026-12-19。作者「一旦OK」。`SLD`・`slideAnim`）、ほかはまだ。`js/solo.js` は GPT が作る（仕事1が入った）。GPT の準備（`AGENTS.md`・`solo` の枝・Codex の環境）ができ、**GPT の仕事1（勉強机の上とダンボール兵。PR #1）を入れた**（2026-12-19）。作者の感想「いい感じ」→ **仕事2（定規の坂・床の入口・ゼンマイ歯車ペンギン）を `docs/solo.md` の「9. 今の仕事」に書いた**（2026-12-19）→ **仕事2（PR #2）を入れた**（2026-12-19。テスト `solo-floor.js`）→ 作者に遊んでもらい、感想を聞いてから仕事3を書く

## 次にやること（順番は企画書の「8. 作る順番」と「次に変えること」）

0. 作者に試してもらう：ロケットランチャー（強さ・宝箱 15%・CPUの使い方）、スナイパー（置き場所・CPUに持たせるか）、グローブ（ほかの技・のけぞり・つかみ投げなど）、銃（直した版）、サブ武器、撃破数の点、勝利画面の演出、大剣のため・ガード
0.5 頭と体の装備（見た目）を作っていく（どれから・何個かを先に決める）。1人用モード（ダンジョン）は GPT（Codex）に任せると決めた（企画書「6. モード」の「1人用モードとGPTの分担」）。接続口と地形の当たり・敵の土台・強さの倍率はできた。`AGENTS.md`・`solo` の枝もでき、仕事1が入った。仕事2も入った → 作者に遊んでもらう。お腹で滑るモーションはできた（一旦OK）。次の地形の動きのモーション（ほふく・よじ登り・はしご・はねる）も1つずつ作って見せる。GPT の PR は Claude が見てテストして `solo` → `main` に入れ、通ったら次の仕事を「9. 今の仕事」に書き足す
1. 視点（「ふつう」と「肩ごし」）を作者にくらべてもらう。双剣の乱れ牙の動きすぎ・風のX字斬りの強さは相談。銃の種類ごとにため攻撃を変えるしくみは次の銃のとき
2. 2対2の直し方は保留（作者「パッとしない」）
3. 工房を使いやすくするのは後回し（始める前に、どこが使いにくいかを作者に聞く）
