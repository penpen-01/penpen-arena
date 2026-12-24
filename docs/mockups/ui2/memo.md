# PENPEN スーパーUI マスター設計メモ＆プロンプト集

## 1. スーパーUIの設計思想・5つの鉄則

今回の全面刷新で確定したデザインルールと方針です。

* **ブランドカラー（紺×黄×白＋差し色）**
* **ベース（ディープネイビー）**：`#0F2147`（最暗・背景・縁取り）／`#142954`（パネル本体）／`#172F60`・`#1B366B`（非選択ボタン・カード）
* **主役アクセント（ペンペンイエロー）**：`#FFD426`（選択中タブ、メイン決定ボタン、L字コーナー装飾、ロゴ）
* **文字・ハイライト（クリーンホワイト）**：`#FFFFFF`（太めの丸ゴシック＋濃い紺の縁取り）
* **差し色**：シアン `#29D3FF`（補助タグ・発光リング・ロゴの帯）／レッド `#E63946`（攻撃・バトル開始・しゅっぱつ・ホームへ戻る等の重要アクション）


* **アートスタイル（実機トゥーン調で完全統一）**
* リアルな木目、写真風のおもちゃ、ハイパーリアルな3D質感は**一切禁止**。
* くっきりした黒線、フラットなアニメ塗り（セルシェーディング）、鮮やかなジオラマ色で統一する。


* **シェイプ言語（家庭用アクションゲーム感）**
* 少し斜めに傾いたカード・ボタン・タブでスピード感を演出。
* パネルの四隅に黄色いL字コーナーブラケット、背景にうっすらとした斜めジオメトリ帯と星・チューリップ紋様の透かしを入れる。


* **UI哲学「見た目で勝負」（文字は極限まで削る）**
* 「ジオラマ大冒険へ！」「武器・防具の試着とカスタム」といったAI的な説明サブコピーは全廃。
* 短い単語・一目で意味がわかるアイコン・大きなビジュアルだけで直感的に伝える。


* **3Dモデルのメリハリ運用（軽量化×インパクト）**
* タイトルやホームで常に3Dモデルを出し続ける構成を廃止し、スマホのWebGL負荷・発熱・初期ロードを軽減。
* タイトルは「描き下ろしキービジュアル1枚絵」、ホームは「2Dビジュアルカード全面構成」とし、3Dペンペンは「そうび」「リザルト」など主役になる画面で大きく見せる。





---

## 2. キャラクター＆ロゴ厳守ルール

### ペンペン（三面図厳守）

* 真っ白な卵型ボディ（首なし・黒いペンギン頭巾にしない）
* 長く尖った黄色いツノ眉2本
* 瞳孔のない丸く光る黄色の目（黒目を入れない）
* 黄色いくちばし、頬のピンク斜線（左頬はギザギザ寄り・右頬は斜線）
* クリーム色の楕円お腹＋黄色い3つ山のチューリップマーク（緑の茎は描かない）
* 黄色い水かき足、勝手な王冠・赤マント・ヘルメットは付けない



### 敵・ライバル・大ボス（キービジュアル・図鑑用）

* **おもちゃ箱キング（大ボス）**：車輪付き木製宝箱ボディにおもちゃ満載、王冠ペンギン、赤い100tピコハン＆王冠木盾


* **ライバル（覇王影翼セット）**：黒いペンギンボディ、ギザギザ黄色眉、頭上に浮遊するトゲ付き闇輪（ダークヘイロー）、漆黒の翼鎧マント、お腹に紫の三叉紋、魔剣アビスエッジ


* **ダンボール兵**：四角いガムテープ付きダンボールボディ、木の槍、バツ印テープの盾


* **けしごむ砲兵**：白い四角い消しゴムボディ、チューリップ柄の青い紙ケース、肩に緑の鉛筆キャノン


* **ゼンマイ歯車ペンギン**：銀色のリベット金属ボディ、胸に金の歯車、歯車アーム、背中に大きな金のゼンマイ鍵



### 公式ロゴ仕様

* メイン **`PENPEN`**：白×黄色のツートン、ぶ厚いディープネイビーの立体縁取り。わずかにアーチ状に弾み、左端の`P`と右端の`N`から鋭い黄色いツノが伸び、中央上に4芒星を配置。
* サブ **`DIORAMA BATTLE ARENA`**：下のカーブした紺リボンに黄文字、下端にシアン＆イエローのシャープなアクセントライン（日本語サブタイトルは削ってスッキリさせる）。



---

## 3. 全11画面の確定仕様一覧

| # | 画面名 | 構成・要素・ポイント |
| --- | --- | --- |
| **1** | **タイトル画面** | 描き下ろしキービジュアル（トゥーン調の子供部屋でペンペンが躍動、背景におもちゃ箱キング・覇王影翼ライバル・ダンボール兵・けしごむ砲兵・ゼンマイ歯車ペンギン）。上部中央に公式ロゴ、下部中央に黄色い`タップしてスタート / TAP TO START`、右上に`?`と`歯車`、左下に`ベータ版 v1.2.0`

 |
| **2** | **ホーム画面** | 全面紺ベース＋斜めカード非対称レイアウト。左に主役2大カード`たいせん`（赤）・`ひとりで`（青）、右に3段`そうび`（黄）・`ずかん`（青）・`おしらせ`（濃紺）。上部にペンペン顔・名前・戦績・スター・コイン・`?`・`歯車`。下部に`現在のそうび`（頭・体・武器・サブの4枠をすべて一致表示）

 |
| **3** | **せってい画面** | 左に斜め4タブ（`おと`・`がめん`・`そうさ`・`データ`）、右上に`リセット`、右パネルに視覚スイッチを5行程度ですっきり配置。実装時は以下の全項目を4タブに収める：<br>

<br>・**おと**：BGM／効果音スライダー＋一括ミュート<br>

<br>・**がめん**：画質（低/中/高）・影ON/OFF・FPS（30/60）・画面ゆれON/OFF・ダメージ表示ON/OFF<br>

<br>・**そうさ**：カメラ感度・カメラ反転（左右/上下）・視点（ふつう/肩ごし）・オートロック・ボタン大きさ（小/中/大）<br>

<br>・**データ**：なまえ変更・セーブ書き出し/読み込み（localStorage消失対策）・初期化（2段階確認）・バージョン表記

 |
| **4** | **そうび画面** | 既存の「左4枠」を解体。左〜中央にペンペンを大きく配置し、体の周りに引き出し線付きコンパクトスロット（`頭`/`体`/`武器`/`サブ武器`）、足元に5アクション試着アイコン（`攻撃`/`スキル`/`ジャンプ`/`回避`/`表情`）、最下部にステータス（こうげき/ぼうぎょ/すばやさ）。右側に`そうびカタログ`（はみ出しゼロのカテゴリタブ＋カードグリッド＋下部1行詳細＆`装備中`ボタン）。※将来ライバル操作追加時は左上にキャラ切替アイコンを増設

 |
| **5** | **たいせん画面** | 相手選択を廃止しゲーム感に特化。上部に斜め3タブ（`CPUと対戦`/`ともだちと対戦`/`れんしゅう`）。中央にルール4大カード（`1対1`［2本先取］・`サバイバル`［1本勝負/復活なし］・`チーム戦`［2対2/復活あり］・`スコアバトル`［撃破数勝負/復活あり］）。下部にステージ選択・試合時間（`1:30`/`2:00`/`無制限`）・`バトル開始！`。※ともだちタブ時は「部屋を作る」「番号で入る」の2大カードへ切替

 |
| **6** | **ひとりで画面** | 3枚の縦長斜めステージカード：`子供部屋`（選択中・金枠・鍵`1/1`＆宝箱`3/5`バッジ）、`ためしの部屋`（`れんしゅう`タグ）、`？？？`（ロック・`未解放`）。左下に`そうび`への直通ボタン、右下に`しゅっぱつ！`

 |
| **7** | **ポーズ画面** | プレイ中の右上にあった`やめる`直置きを廃止し、一時停止オーバーレイ化。ステージ名＆鍵/宝箱進捗の下に、主役の黄色ボタン`つづける`＋2×2グリッド（`せってい`/`あそびかた`/`やりなおす`/`ホームへ`［赤］）

 |
| **8** | **プレイ中HUD** | 全画面と紺×黄で統一。左上にペンペン顔・HP・スキルゲージ、中央上に`かぎ 1/1`、右上に`視点：肩ごし`＆黄色い一時停止ボタン。左下に仮想スティック、中央下に武器切替＆回復薬・爆弾スロット、右下にアクションボタン群（`ロック`/`ステップ`/`回避`/`ジャンプ`/`必殺スキル`［黄］/`攻撃`［赤］）

 |
| **9** | **リザルト画面** | 上部に`ステージクリア！`＋ステージ名＋3つ星。左の表彰台で万歳するペンペン、右パネルに`タイム`（`NEW!`）・`たからばこ`・`たおした数`＋`ゲット！`報酬タイル3枠。右下に`ホームへ`/`もういちど`/`つぎへ`（黄）

 |
| **10** | **あそびかた画面** | 上部3タブ（`アクション`/`スマホ・PC`/`ぞくせい`）。中央に3枚の図解カード（`ほふく前進`［せまいすきま］・`おなかすべり`［坂でスピードUP］・`よじのぼり`［フチにつかまる］）。下部に5操作アイコン凡例バー（`いどう`/`攻撃`/`ジャンプ`/`回避`/`スキル`）

 |
| **11** | **ずかん画面** | 上部4タブ（`武器`/`防具・アクセ`/`ステージ`/`てき・ボス`）＋右上`あつめた数`。左に選択アイテム＆ペンペン試着プレビュー＋ステータスバー、右に図鑑グリッド（未取得は鍵シルエット）、左下に`図鑑達成率`バー

 |

---

## 4. 共通マスタープロンプト（今後さらに画面を増やす用）

新しい画面（「おしらせ」「ともだちと対戦」「対戦リザルト」「ローディング」等）を作るときは、**以下の共通ブロックを先頭に入れ、必ず三面図と既存の確定UI画面をリファレンス添付**してください。

```text
flat front-facing full-bleed 2D video game UI screen design for a sleek Japanese 3D action game, filling the entire 16:9 frame edge-to-edge with NO device frame, NO phone bezel, NO desk, NO realistic wood textures, and NO realistic 3D photo toys.

ART DIRECTION & UI CONSISTENCY:
Bold, energetic modern Japanese console action game UI style with crisp dark vector-like outlines, subtle diagonal slanted geometry, clean flat cel-shaded anime art style, sharp Penpen Yellow (#FFD426) L-shaped corner brackets, and high visual contrast. Signature color palette strictly built on Deep Navy (#0F2147, #142954, #172F60), vibrant Penpen Yellow (#FFD426), Clean White (#FFFFFF), with restrained Cyan (#29D3FF) and Fiery Red (#E63946) accents. Background is a deep navy gradient with faint diagonal geometric stripes and subtle low-opacity navy silhouettes of stars and a 3-petal tulip crest. Minimalist text, visuals-over-text, ZERO long explanatory paragraphs, ZERO filler copy.

CHARACTER ACCURACY (whenever Penpen appears):
Strictly match the provided 3-view character sheet: pure white smooth egg-shaped body (no neck, NO black penguin hood/head), two long sharp pointed yellow horn-like eyebrows, round glowing solid yellow eyes with NO black pupils, small yellow beak, pink blush hatch lines on cheeks, soft cream oval belly with a solid yellow 3-pointed tulip mark (NO green stem), yellow webbed feet, NO crown on top of head, and NO cape.

The hex codes are color values only. Do not render them as text in the image. Render only the text listed above. Do not add any other words, names, dates, times, locations, contact details, or placeholder fields.

```

---

## 5. 全11画面 個別プロンプト集（完全保存版）

### ① タイトル画面（確定版・キービジュアル）

※参照画像：確定ロゴ画像＋ペンペン三面図＋おもちゃ箱キング＋覇王影翼ライバル＋ゼンマイ歯車ペンギン＋けしごむ砲兵＋ダンボール兵

```text
flat front-facing full-bleed 2D video game title screen design with a dynamic, dramatic hand-drawn 2D anime cel-shaded key visual illustration for a Japanese 3D action game, filling the entire 16:9 frame edge-to-edge with NO device frame, NO phone bezel, NO realistic 3D renders, NO photorealistic wood textures, and NO realistic photo toys. ART STYLE: Vibrant Japanese console action game key visual art with crisp dark ink outlines, clean flat cel-shading, dynamic dramatic camera perspective, speed lines, and warm heroic lighting matching the exact 2D toon illustration style of the character sheets. EXACT TITLE LOGO (UPPER CENTER): Reproduce the exact logo prominently in the upper-center space — bold slightly arched white-and-yellow 'PENPEN' lettering with thick deep-navy outline, sharp pointed yellow horn crests rising from the top-left of 'P' and top-right of 'N', a bright yellow 4-point star emblem at the top center, and the curved deep-navy ribbon directly underneath reading 'DIORAMA BATTLE ARENA' in crisp yellow with bright cyan and yellow bottom edge accents. DYNAMIC KEY VISUAL COMPOSITION (HEROIC ACTION SCENE IN A GIANT CHILD'S ROOM DIORAMA): 1. MAIN HERO (FOREGROUND CENTER-LEFT, largest focal point): Exact white egg-shaped penguin from the 3-view sheet (pure white smooth egg-shaped body, pointed yellow thorn-eyebrows, solid yellow eyes with NO black pupils, yellow beak, pink cheek stripes, cream belly with solid yellow 3-pointed tulip mark, yellow feet, NO crown, NO cape) leaping dynamically forward into the foreground, slashing with a bright fiery sword in its right flipper and raising a golden-rimmed buckler shield in its left flipper. 2. RIVAL (MIDGROUND UPPER-RIGHT): Dark rival penguin (black body, spiky yellow eyebrows, floating dark spiked halo ring, dark armored cape with black feathered wings, purple trident belly mark, purple Abyss Edge sword) swooping fiercely from the right with purple anime wind slashes. 3. GIANT BOSS (BACKGROUND LEFT): Giant Toybox King boss (wheeled wooden treasure-chest body packed with toys, crowned penguin peeking out, swinging giant red-and-gold 100t hammer and wooden crown shield). 4. TOY ENEMIES (LOWER CORNERS): Lower-left Cardboard Soldier (boxy taped cardboard penguin with spear and shield) and Eraser Artillery (white eraser penguin in blue tulip sleeve with green pencil cannon); lower-right Wind-up Gear Penguin (silver riveted metal penguin with golden chest gear, gear arms, and back wind-up key) charging along curving blue toy train tracks. BACKGROUND: Low-angle 2D cel-shaded anime child's room in warm golden afternoon sunlight with towering wooden bookshelf, desk, yellow ruler ramp, flat-shaded blocks, and blue train tracks. MINIMAL UI OVERLAY: Bottom center glowing Penpen Yellow (#FFD426) pill button with thick deep-navy outline reading 'タップしてスタート' with 'TAP TO START' underneath; top-right two circular Deep Navy (#0F2147) icon buttons with yellow borders ('?' and gear); bottom-left clean white text 'ベータ版 v1.2.0'. Render only the text listed above.

```

### ② ホーム画面

※参照画像：ペンペン三面図＋せってい画面（UIトーン統一用）

```text
flat front-facing full-bleed 2D video game home menu UI screen for a Japanese 3D action game, filling the entire 16:9 frame edge-to-edge with NO 3D background scene, NO device frame, NO wood textures, and NO explanatory sub-sentences. Deep Navy (#0F2147) geometric backdrop with subtle diagonal stripes. TOP HEADER BAR connected by a crisp horizontal yellow accent line: Top-left circular yellow-bordered avatar icon of the exact white egg-shaped penguin from the 3-view sheet next to a slanted dark-navy banner reading 'ペンペン' and small white text 'CPU戦 60勝・対人戦 3勝'; top-right slanted dark-navy badges '1,250' (yellow star icon) and '3,400' (gold coin icon), plus two circular yellow-bordered icon buttons ('?' and gear). MAIN ASYMMETRIC CARD MENU (slanted bright action-game cards with bold yellow borders, crisp cel-shaded 2D artwork, and ONLY single-word titles — ZERO subtitles): LEFT COLUMN (2 large dominant stacked cards): Top fiery red-and-orange card reading 'たいせん' paired with bold cel-shaded crossed swords bursting out of a toy battle arena ring; bottom vibrant cyan-blue card reading 'ひとりで' paired with a cel-shaded block castle, treasure chest, and the exact white egg-shaped penguin from the 3-view sheet holding a sword. RIGHT COLUMN (3 medium stacked cards): Top Penpen Yellow card reading 'そうび' with sword, shield, and helmet icons; middle royal-blue card reading 'ずかん' with an open illustrated book icon; bottom dark-navy card reading 'おしらせ' with a megaphone and envelope icon. BOTTOM FOOTER BAR (dark navy with crisp yellow top line): Displays '現在のそうび:' followed by 4 clean icon slots: '[頭] なし', '[体] なし', '[武器] バーニングソード', '[サブ] アイアンナックル'. Render only the text listed above.

```

### ③ せってい画面（確定版）

```text
flat front-facing full-bleed 2D video game UI screen design for a sleek Japanese 3D action game settings menu, filling the entire 16:9 frame edge-to-edge with NO device frame, NO phone bezel, NO desk, NO wooden textures, and NO realistic objects. Signature color palette strictly built on Deep Navy (#0F2147, #172F60), vibrant Penpen Yellow (#FFD426), Clean White (#FFFFFF), and subtle Cyan highlights (#29D3FF). Deep navy gradient backdrop patterned with faint diagonal geometric stripes and low-opacity navy silhouettes of stars and a 3-petal tulip crest. TOP HEADER BAR: Top-left bold yellow slanted back button with navy '<' chevron next to a white gear icon and bold white Japanese title 'せってい' with yellow underline; top-right compact navy pill button with refresh arrow icon and text 'リセット'. LEFT SIDEBAR (4 large stacked slanted category tabs): 1. Inactive dark-navy tab with speaker icon and 'おと'. 2. Inactive dark-navy tab with monitor icon and 'がめん'. 3. ACTIVE SELECTED tab glowing in vibrant Penpen Yellow (#FFD426) with bold deep-navy gamepad icon and 'そうさ', slightly jutting right with white highlight edge. 4. Inactive dark-navy tab with floppy-disk icon and 'データ'. RIGHT MAIN PANEL (spacious deep-navy card #142954 with steel-blue border and sharp yellow L-shaped corner brackets, 5 cleanly aligned visual control rows, ZERO explanatory text): Row 1: 'カメラ感度' + yellow slider at 70% + white knob + yellow '70'. Row 2: 'カメラ反転' + '左右' [OFF toggle] + '上下' [OFF toggle]. Row 3: '視点' + 2-option switch ['ふつう' / active yellow '肩ごし']. Row 4: 'オートロック' + active yellow 'ON' pill toggle. Row 5: 'ボタン大きさ' + 3-option switch ['小' / active yellow '中' / '大']. Render only the text listed above.

```

### ④ そうび画面

※参照画像：ペンペン三面図＋せってい画面（UIトーン統一用）

```text
flat front-facing full-bleed 2D video game equipment & customization UI screen for a Japanese 3D action game, breaking away from basic boxed layouts, filling the entire 16:9 frame edge-to-edge in Deep Navy (#0F2147, #172F60), Penpen Yellow (#FFD426), and Clean White (#FFFFFF). TOP HEADER: Top-left slanted yellow '<' back button + bold white 'そうび'; top-right star '1,250' and coin '3,400' counters. LEFT-CENTER SHOWROOM (50% width): The exact white egg-shaped penguin from the 3-view sheet standing large on a sleek glowing yellow-and-cyan circular pedestal, wielding a fiery Burning Sword and holding a shield. Floating cleanly around the character with crisp white pointer callout lines are 4 compact slanted equipment slot badges: top '頭 / なし', lower-left '体 / なし', upper-right active yellow '武器 / バーニングソード' with fire badge, lower-right white 'サブ武器 / アイアンナックル'. Directly beneath the pedestal are 5 compact dark-navy motion-preview icon buttons in one neat row ('攻撃', 'スキル', 'ジャンプ', '回避', '表情'), and below them a single sleek slanted stat pill ('こうげき 145 | ぼうぎょ 82 | すばやさ 110'). RIGHT SIDE CATALOG PANEL (50% width): Slanted yellow header tag 'そうびカタログ', followed by clean non-overlapping pill filter tabs ('すべて' active yellow, '片手剣', '双剣', 'グローブ', 'スナイパー', 'サブ武器'), then a neat 4×2 grid of slanted cel-shaded weapon cards with element badges and zero text clipping ('バーニングソード' selected with yellow glow & '装備中 EQUIPPED' corner ribbon, 'アイアンソード', 'フロストソード', 'ヘビーブレード', 'ボルケーノブレード', 'ブリザードブレード', 'ツインファング', 'ボルトファング'). Bottom compact white/yellow strip shows 'バーニングソード [炎]' / '攻撃力 +45' and a yellow '装備中' button. Render only the text listed above.

```

### ⑤ たいせん画面（ペンペン修正・確定版）

※参照画像：ペンペン三面図＋せってい画面

```text
flat front-facing full-bleed 2D video game battle mode selection UI screen for a Japanese 3D action game, filling the entire 16:9 frame edge-to-edge in Deep Navy (#0F2147, #172F60), Penpen Yellow (#FFD426), Clean White (#FFFFFF), and Fiery Red (#E63946). NO opponent-selection panel, ZERO explanatory paragraphs. TOP HEADER: Top-left slanted yellow '<' back button + bold white 'たいせん'; top-right star '1,250' and coin '3,400' badges. TOP SLANTED MODE TABS directly above a crisp horizontal yellow accent line: Active vibrant yellow 'CPUと対戦', inactive dark-navy 'ともだちと対戦', inactive dark-navy 'れんしゅう'. CENTER 4 LARGE SLANTED VISUAL RULE CARDS side-by-side (every penguin strictly matches the 3-view sheet — pure white smooth egg-shaped body, pointed yellow thorn-eyebrows, solid yellow eyes with no pupils, yellow beak, pink cheek blush, yellow tulip belly mark): 1. SELECTED LEFT CARD (glowing yellow double border & corner brackets): Cel-shaded illustration of the exact white penguin holding sword & shield in a toy boxing ring with crossed swords; footer '1対1' + yellow tags '2本先取' and '時間 1:30'. 2. SECOND CARD: Fiery golden 'KO' trophy artwork; footer 'サバイバル' + tags '1本勝負' and '復活なし'. 3. THIRD CARD: Dynamic red-vs-blue split background with two exact white penguins facing off with swords & shields; footer 'チーム戦' + tags '2対2' and '復活あり'. 4. FOURTH CARD: Golden star medal with crossed red & blue flags; footer 'スコアバトル' + tags '撃破数勝負' and '復活あり'. BOTTOM BAR: Left stage selector 'ステージ' -> '子供部屋アリーナ' with mini thumbnail; center time selector '試合時間' -> active yellow '1:30' / '2:00' / '無制限'; bottom-right large energetic fiery-red slanted button with crossed swords icon reading 'バトル開始！' and small yellow tag '1対1 / 2本先取'. Render only the text listed above.

```

### ⑥ ひとりで画面（確定版）

※参照画像：たいせん画面（確定版）＋ペンペン三面図＋子供部屋実機スクショ

```text
flat front-facing full-bleed 2D video game UI screen design for a sleek Japanese 3D action game solo stage-select screen, filling the entire 16:9 frame edge-to-edge in Deep Navy (#0F2147, #172F60), vibrant Penpen Yellow (#FFD426), and Clean White (#FFFFFF). TOP HEADER BAR: Top-left slanted yellow '<' back button next to bold white 'ひとりで'; top-right '1,250' (star) and '3,400' (coin). MAIN STAGE SELECT AREA (3 large slanted vertical stage cards side-by-side, visuals-over-text, ZERO explanatory paragraphs): 1. LEFT CARD (SELECTED, glowing Penpen Yellow double border & sharp corner brackets): Flat cel-shaded toon illustration of the giant child's room dungeon (bookshelf, study desk, blue toy train tracks, flat-shaded blocks, and the exact white egg-shaped penguin from the 3-view sheet); footer '子供部屋' + key icon '1/1' + chest icon '3/5'. 2. CENTER CARD (steel-blue border): Flat cel-shaded toon illustration of an indoor practice course (yellow ruler slide, colorful blocks, seesaw, target); footer 'ためしの部屋' + cyan pill 'れんしゅう'. 3. RIGHT CARD (LOCKED, dimmed navy silhouette behind a golden padlock icon): Footer '？？？' + dark pill '未解放'. BOTTOM BAR: Bottom-left slanted dark-navy button with yellow border, sword icon, and 'そうび'; bottom-right large slanted fiery-red action button with yellow border, sparkles, forward arrow icon, and 'しゅっぱつ！'. Render only the text listed above.

```

### ⑦ ポーズ画面（確定版）

※参照画像：せってい画面＋ひとりで画面＋子供部屋実機スクショ＋ペンペン三面図

```text
flat front-facing full-bleed 2D video game UI screen design for an in-game pause menu overlay in a Japanese 3D action game, filling the entire 16:9 frame edge-to-edge. BACKGROUND: Slightly darkened flat cel-shaded toon child's room gameplay scene featuring the exact white egg-shaped penguin from the 3-view sheet on flat-shaded toy blocks behind a sleek semi-transparent deep-navy overlay. CENTERED PAUSE MENU PANEL: Bold Deep Navy (#12254E) modal panel with crisp steel-blue border and sharp Penpen Yellow (#FFD426) L-shaped corner brackets. PANEL HEADER: Yellow pause icon ('||') + bold white 'ポーズ'; top-right slanted yellow '×' close button; crisp yellow divider line below. COMPACT STAGE STATUS STRIP: '子供部屋' on left, gold key icon '1/1' and treasure chest icon '3/5' on right. MENU BUTTONS (ZERO subtitles): 1. Full-width glowing vibrant Penpen Yellow (#FFD426) primary slanted button with white highlight edge, deep-navy play triangle icon, and bold navy text 'つづける'. 2. Middle 2×2 grid of slanted buttons: 'せってい' (gear icon, navy), 'あそびかた' ('?' icon, navy), 'やりなおす' (retry arrow, navy), and 'ホームへ' (home icon, crimson-red #E63946 border and tinted red-navy fill). Render only the text listed above.

```

### ⑧ プレイ中HUD

※参照画像：子供部屋実機スクショ＋ペンペン三面図＋せってい画面・ポーズ画面

```text
flat front-facing full-bleed 2D cel-shaded Japanese 3D action game gameplay screenshot showcasing a sleek unified Deep Navy (#0F2147), Penpen Yellow (#FFD426), and Clean White (#FFFFFF) mobile HUD overlay on top of the flat-shaded toon child's room scene (exact white egg-shaped penguin from the 3-view sheet holding twin lightning daggers on a blue toy block in front of the desk and bookshelf). TOP-LEFT STATUS HUD: Circular yellow-bordered portrait of the exact white penguin attached to a slanted dark-navy gauge frame showing 'ペンペン 85 / 100', bright green HP bar, thin yellow stamina bar, and 3 glowing golden 3-pointed tulip skill pips. TOP-CENTER OBJECTIVE PILL: Slanted dark-navy badge with yellow border, gold key icon, and 'かぎ 1 / 1'. TOP-RIGHT CONTROLS: Dark-navy pill '視点：肩ごし' with camera icon next to a circular vibrant yellow pause button ('||'). BOTTOM-LEFT: Sleek semi-transparent dark-navy virtual joystick ring with glowing white thumbstick. BOTTOM-CENTER QUICK SLOTS (3 slanted dark-navy squares): Active glowing yellow-bordered 'ボルトファング' sword slot, '回復薬 x2' potion slot, and '爆弾 x1' bomb slot. BOTTOM-RIGHT ACTION CLUSTER (ergonomically arranged circular icon buttons): Dark-navy buttons with crisp white icons for 'ロック', 'ステップ', '回避', 'ジャンプ'; glowing vibrant yellow 'スキル' button with small top tag '必殺'; large fiery-red primary '攻撃' button with crossed swords icon and yellow border. Render only the text listed above.

```

### ⑨ リザルト画面（確定版）

※参照画像：たいせん画面（確定版）＋そうび画面＋ペンペン三面図

```text
flat front-facing full-bleed 2D video game UI screen design for a sleek Japanese 3D action game stage-clear result screen, filling the entire 16:9 frame edge-to-edge in Deep Navy (#0F2147, #172F60), Penpen Yellow (#FFD426), Clean White (#FFFFFF), and Cyan (#29D3FF). Dynamic deep-navy gradient backdrop with diagonal light speed-stripes and festive yellow/cyan confetti sparkles. TOP BANNER: Bold energetic white-and-yellow slanted title 'ステージクリア！' with thick deep-navy outline, compact navy pill '子供部屋', and three glowing golden stars. LEFT SIDE SHOWCASE: Exact white egg-shaped penguin from the 3-view sheet in a joyful victory pose with both flippers raised on a sleek glowing yellow-and-cyan circular podium. RIGHT SIDE RESULT CARD: Deep Navy (#142954) slanted panel with steel-blue border and sharp yellow L-shaped corner brackets: Row 1 stopwatch icon 'タイム' / '04:32' + yellow slanted 'NEW!' tag; Row 2 chest icon 'たからばこ' / yellow '5 / 5'; Row 3 crossed-sword icon 'たおした数' / '24'. Below yellow divider: Yellow tag 'ゲット！' + 3 square cel-shaded reward tiles ('1,000' gold coin, '300' gold star, glowing sword icon with 'NEW' corner ribbon). BOTTOM-RIGHT ACTION BUTTONS: Dark-navy 'ホームへ' (home icon), dark-navy 'もういちど' (retry icon), and primary glowing Penpen Yellow 'つぎへ' (forward arrow icon). Render only the text listed above.

```

### ⑩ あそびかた画面（確定版）

※参照画像：せってい画面＋たいせん画面（確定版）＋ペンペン三面図＋おなかすべり参考＋ほふく前進参考

```text
flat front-facing full-bleed 2D video game UI screen design for a sleek Japanese 3D action game how-to-play visual guide screen, filling the entire 16:9 frame edge-to-edge in Deep Navy (#0F2147, #172F60), Penpen Yellow (#FFD426), Clean White (#FFFFFF), Cyan (#29D3FF), and Red (#E63946). Every penguin strictly matches the 3-view sheet (pure white egg-shaped body, pointed yellow thorn-eyebrows, solid yellow eyes with no pupils, yellow beak, pink cheek blush, yellow tulip belly mark, NO helmet, NO crown). TOP HEADER: Top-left slanted yellow '<' back button + white '?' circle icon + bold white 'あそびかた'. TOP SLANTED TABS above a horizontal yellow line: Active vibrant yellow 'アクション', inactive dark-navy 'スマホ・PC', inactive dark-navy 'ぞくせい'. CENTER 3 LARGE SLANTED VISUAL CARDS (ZERO long sentences): 1. Left card: Flat cel-shaded illustration of the exact white penguin crawling on its belly under a low cardboard-and-block gap with yellow arrow; footer 'ほふく前進' + cyan tag 'せまいすきま'. 2. Center card: Flat cel-shaded illustration of the exact white penguin belly-sliding fast down a yellow ruler ramp with speed lines; footer 'おなかすべり' + yellow tag '坂でスピードUP'. 3. Right card: Flat cel-shaded illustration of the exact white penguin grabbing the top edge of a blue block ledge and hoisting up with yellow up-arrow; footer 'よじのぼり' + cyan tag 'フチにつかまる'. BOTTOM COMPACT CONTROLS LEGEND BAR: Wide dark-navy container with yellow corner accents showing 5 circular icons in one neat row: joystick 'いどう', red swords '攻撃', navy up-arrow 'ジャンプ', navy dash '回避', yellow star 'スキル'. Render only the text listed above.

```

### ⑪ ずかん画面

※参照画像：ペンペン三面図＋そうび画面＋あそびかた画面

```text
flat front-facing full-bleed 2D video game encyclopedia/collection UI screen for a Japanese 3D action game, filling the entire 16:9 frame edge-to-edge in Deep Navy (#0F2147, #172F60), Penpen Yellow (#FFD426), Clean White (#FFFFFF), and Cyan (#29D3FF). TOP HEADER: Top-left slanted yellow '<' back button + open book icon + bold white 'ずかん'; top-right compact dark-navy badge reading 'あつめた数 18 / 25'. TOP SLANTED 4 TABS directly above a horizontal yellow line: Active vibrant yellow '武器' (sword icon), inactive dark-navy '防具・アクセ' (helmet icon), 'ステージ' (flag icon), 'てき・ボス' (boss icon). LEFT DETAIL SHOWCASE PANEL (deep navy with yellow L-shaped corner brackets and slanted yellow top-right ribbon '解放済み'): Features a large cel-shaded Burning Sword with fire element badge beside the exact white egg-shaped penguin from the 3-view sheet holding the sword on a golden pedestal; below is bold white 'バーニングソード' + red '炎' badge, yellow bar 'こうげき +45', cyan bar 'すばやさ +12', and 'スキル 火炎斬り'. RIGHT COLLECTION GRID (4×3 slanted cel-shaded cards): Selected glowing yellow 'バーニングソード' ('装備中 EQUIPPED'), 'アイアンソード', 'フロストソード', 'ヘビーブレード', 'ボルケーノブレード', 'ブリザードブレード', 'ツインファング', 'ボルトファング', 'ゲイルファング', 'ブルーブラスター', 'アイアンナックル', and one locked dark silhouette card with golden padlock reading '???'. BOTTOM BAR: Bottom-left progress bar '図鑑達成率 72%'; bottom-right compact yellow button '× 説明をとじる'. Render only the text listed above.

```

---

このまま丸ごとメモ帳やNotion、あるいは実装担当（Claude / Codex）の設計ドキュメントとして保存して使えます。ほかに追記しておきたい項目や、CSS／React実装用のトークン表なども必要であればいつでも言ってください！