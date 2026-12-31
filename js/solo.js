// 1人用（ダンジョン）。本体とのやりとりは window.PenGame だけ（docs/solo.md）。
(function () {
  'use strict';
  // 調整用。位置は中心 (x, z)、大きさは幅 w・奥行き d、単位 m。敵の数は [最小, 最大]。
  const MAP = {
    room: { x: 22, z: 43, w: 136, d: 114, sky: 0xe6cfa9, mini: 24 },
    desk: { x: 0, z: 0, scale: 1, top: 12, fog: [62, 142], soldiersPerGroup: [2, 3] }, // 46×26 を等倍で伸縮、兵は2組
    spawn: { x: -15, z: 1, yaw: 1.64 }, // 天板の図面上
    ramp: { x: -16.5, w: 3.2, length: 22, thick: .32 }, // 机の前端から。length は水平距離
    floor: { x: 22, z: 43, w: 136, d: 114, fog: [56, 136] },
    // 床の図面。広場の中心と、[種類, 中心x, 中心z, 幅, 奥行き, 高さ, 回転(度)]。
    // 高さ 2.4〜3.2 の物にはよじ登れる縁を付ける。山だけ末尾に表紙の色。
    districts: {
      town: { name: 'ミニカーの街', plaza: [48, 9.5], mat: [41, 6, 34, 38], items: [
        // いすの横の商店街と、バスの止まる交差点
        ['ビル',49.5,1,5,6,7],
        ['家',39,-9,6,5,4.8,5], ['車',44,-9,2.8,5,1.6,-4],
        ['家',53,-10,7,4,4.2,180], ['バス',53.6,-4,3,7.8,3],
        ['家',55,6,4,6,4.7,90], ['信号',51.6,6.3,.7,.7,3.8,90],
        ['車',35,8,2.4,4.6,1.5,82], ['信号',38,7.3,.7,.7,3.6],
        ['家',26,7,4,4,4.5,-90], ['車',26,11.7,2.5,5,1.7],
        ['バス',34,15,3.2,7,2.9,90], ['家',36,19,4,4.8,4.4,180],
        ['家',48,17,6,5,4.3,180], ['車',52.7,17,2.8,5,1.8,180],
        ['車',45.9,23.5,2.7,5.6,1.9], ['バス',26.4,21,3.2,7.6,2.7,88],
        // 机と線路の間は車庫の列。西は森につながる。
        ['家',20,18,5,4,3.1], ['家',15,18,4.8,4,4.8], ['車',11,18,2.6,5,1.4],
        ['信号',19,24.5,.7,.7,3.2], ['バス',1.6,21,3,6.6,2.8], ['車',-1,14.5,2.3,4.5,1.7],
      ] },
      grove: { name: '積み木の森', plaza: [-11, 50],
        tree: { trunkRatio: .34, minTrunk: .6, maxTrunk: 1.2, clearance: 2.05, tallClearance: 2.4, topRatio: .36 }, items: [
        // 定規の両側。倒木と木の列で道を曲げる。
        ['木',-11,18,3.5,3,2.9], ['木',-4.5,18,3.5,3,2.7], ['柱',-2,18,1.4,1.5,4.6],
        ['倒木',-11,22,1.6,5,1.5], ['木',-10,26,3,2.9,4.5,7],
        ['柱',-4,26,1.4,2,3.8], ['木',-1.6,27,3.3,3,4.9], ['切株',-2,29.5,2,2,1.6],
        ['木',-35.8,20.5,3,3.4,4.1,6], ['倒木',-27.2,15.5,2.5,1.5,1.4],   // ドールハウスの入口（x -34〜-28・z 9）の前は あけておく
        
        ['柱',-23,16,1.3,1.6,4.9], ['木',-23,19,3.2,4.3,2.8], ['切株',-25.7,20,2,2,1.9],
        ['倒木',-32,24.6,6,1.7,1.6,-12], ['木',-29,28,3.4,3.4,4.8], ['柱',-29,30.4,1,1.3,3],
        ['木',-22,27,3.5,3.5,2.6], ['柱',-22,24.5,1.3,1.4,3.9],
        // 着地の円を空ける。西へ抜ける小道と東の踏切。
        ['木',-8,36,3,4,4.2], ['切株',-8,39.2,2.4,2.4,1.6], ['倒木',-4,37,4.8,1.6,1.5,3],
        ['木',-24,41,3.5,4,4.5], ['倒木',-27.5,42,3.5,1.8,1.7],
        ['木',-12,43,3.5,3.4,2.8], ['柱',-9.5,43,1.5,1.5,4.1],
        ['木',-3,46,3,5,8], ['柱',-5,45,1,1,3.1], ['切株',-3,42.3,2.2,2.2,1.7],
        ['木',-26,49,4.2,3.4,3], ['柱',-28.8,49,1.2,1.5,4.7], ['倒木',-25,52,1.7,2.5,1.6],
        ['木',-18.5,51,3.4,5,4.9], ['切株',-18.5,47,2.8,2.8,1.9],
        ['木',-5,54,3,4,2.6,7], ['倒木',-3.8,57.1,5,1.7,1.4,-3],
        ['柱',-10,57,1.6,1.6,4.6], ['木',-10,60,3.6,4.3,3], ['切株',-7,61,2.4,2.4,1.8],
        ['木',-20,60,4.5,3.8,2.5], ['倒木',-18,56.9,5.8,1.9,1.8,4],
        ['木',-27.5,60,3.8,4.5,4.3,-8], ['柱',-27.5,56.8,1.7,1.5,2.7],
      ] },
      books: { name: '本の山', plaza: [-6, 81], items: [
        // 北のふちは西の山と、広場へせり出す本の二組。間を本棚からの道にする。
        ['本',-17.7,70.5,5,4,2.8,8], ['本',-9,70,5,4,2.6,-9], ['本',-4.55,73.5,4.8,4,1.5,-12],
        ['山',-24.5,73,5.8,5.1,5,-22,0x1760cc], ['本',-24.5,78,5,2.8,1.8],
        ['山',-1,63,5.4,4.6,4.75,8,0xec4721], ['本',-.9,67.25,3.5,3,2.5],
        ['山',6,72,5.8,5.4,5,36,0xffbd16], ['本',9.3,76.2,4.8,2.5,1.4],
        ['本',-15,81,6,5,7,-6], ['山',-16,86,5.6,3.65,4.9,0,0xe32d39],
        // 出口の半径6mに角が出ないよう、中心を動かさず横幅を詰めた。
        ['本',-16,89.8,3.9,3.5,2.7],
        ['本',2,81,4.5,6,3.2], ['見開き',7.5,82,6,4,1.3],
        ['山',-4,90,5.4,5.2,5,90,0x205ed6], ['本',-5,95,5.5,4,2.4],
        ['本',7.5,92,5,6,4.7,7], ['見開き',5,97.5,8,4,1.4],
        // らせんの柱と、滑り出した先の床は空ける。
        ['山',-42,85,6,5.8,5,90,0xffa514], ['本',-42,90.5,5.5,4,2.5],
        ['見開き',-40,97,7.8,4,1.7],
      ] },
      studio: { name: 'お絵かき工場', plaza: [31, 85], items: [
        ['色鉛筆',19,76,5,1.6,2.9], ['色鉛筆',27,76,5,1.6,2.7], ['箱',32,75,5,6,4.8],
        ['画用紙',17,72.6,1.6,5,1.6], ['箱',44,71,7.5,4,4.3,6], ['画用紙',43,74.2,1.8,6,1.8,93],
        ['色鉛筆',47,80.7,6,1.5,3,90], ['箱',42.5,80,7,4,4.7,180],
        ['箱',17,84,4.5,7,4.5,3], ['クレヨン',20.8,82,2.4,2.4,6], ['画用紙',20.6,86,1.8,4.8,1.8],
        ['色鉛筆',25.4,86,6,1.5,2.5,90], ['画用紙',26.5,89.8,1.4,4.5,1.4,90],
        ['画用紙',40,89,1.7,6,1.7,86], ['色鉛筆',44,92,5,1.6,2.8,90],
        // 南のふちは三組。画用紙の東と、真ん中の箱の東に道を残す。
        ['箱',47.45,93.5,4.3,6.8,4.8,186], ['箱',36.8,96.5,7,5,4.2,-10], ['色鉛筆',32.3,96.6,6,1.5,3.1,79],
        ['画用紙',25.2,93.1,2,8.9,2,108], ['箱',17.45,96.6,7,5,4.6,189], ['色鉛筆',13.15,93.5,5,1.3,2.6,75],
      ] },
      site: { name: 'ブロックの工事現場', plaza: [55, 43], items: [
        ['ブロック',49,29,4,4,2.8], ['ブロック',55,29,4,4,4.8], ['ブロック',59,29,4,4,2.6],
        // ベッドの下の入口（x 62〜72・z 20）の前は あけておく（部屋のまん中から見えるように）
        ['ダンプ',49.5,24.5,3,4.8,1.9], ['ブロック',55.5,24.6,6,3,1.6,6],
        ['ブロック',48,36.5,3,4,4.5], ['ブロック',51,36.5,3,4,1.4], ['ブロック',48,40,3,3,2.5],
        ['クレーン',61.5,37,3,3,9,-90], ['ブロック',61.5,40,3,3,3], ['ブロック',61.5,43,3,3,1.6],
        ['ダンプ',62,49,3.6,7,3.1,85], ['ブロック',63,54,5,5,4.2],
        ['ブロック',52,51,4,4,4.5], ['ブロック',48,51,4,4,2.9], ['ブロック',48,55,4,4,1.4],
        ['ダンプ',54.7,57.5,3,5,2,90], ['ブロック',49.5,62.5,3,6,4.1], ['ブロック',46.9,62.5,2.2,2.2,1.7],   // 大ボスの壁にくっつける（すき間を作らない）
      ] },
    },
    maze: { active: 10, range: 45 },
    // ビー玉の塔（2026-12-28。本棚をやめて入れかえた。docs/next.md の D）。下から、区間1 ビー玉の坂（床〜10.2m）→ はしご → 区間2 クレーンゲーム（13.6〜22m）→
    // 区間3 はぐるま（塔の東の外がわ。22〜30m）→ 屋上（30m）の番人 けしごむ砲兵長 → かぎ。hole は区間2の床の穴 [u0,u1,v0,v1]（はしごの口）。
    // terrace・deck：屋上から東へ張り出す床（w は幅、z は始めと終わり）。wake より近いと玉が転がりはじめ、reach より遠いと止まる
    tower: { x:-39, z:56, w:14, d:44, h:30, fog:[68,150], entry:[-34.1,31], crane:13.6, hole:[6,8,20,22], cogs:{ x:-26, y:22, z:46 },
      terrace:{ w:8, z:[58,68] }, deck:{ w:4, z:[68,78] }, thick:.65, wake:30, reach:34, north:[.4,3.6],
      // 番人：戦う所 [x0,x1,z0,z1]・立つ所・東の口（z）・かぎへの北の口（x）・柵の高さ・はなれて始めにもどる秒
      keeper:{ area:[-46,-28,60,78], at:[-38,73], door:[60.6,67.4], gate:[-41,-37], rail:1.15, reset:20 },
      // 砲兵長が玉を落とすパイプ（屋上 → 区間1の玉の家）。time は落ちる秒
      pipe:{ x:-42.45, z:80.05, r:1.42, top:31, low:11.65, time:1.2 } },
    // たむろ（2026-12-31 作者「敵の数や床の道中の敵の配置強さ」）：床の敵は ばらばらに1体ずつではなく、組でいる。list は [種類, 右, 奥]（d ダンボール兵・D 大きいダンボール兵・z ゼンマイ・k けしごむ砲兵）。
    // at は立つ所の候補（回ごとに1つ）。全員たおすと、prize なら宝箱が落ちてくる（buildChest の中身）、なければコイン。floor は床に下りたとき・maze は部屋のまん中へ進んだときに出る
    camps: { pay: 25, fall: .55,
      floor: [
        { name:'grove', at:[[-11,49.6],[-11.4,50.4]], list:[['d',-1.2,0],['d',1.2,0],['z',0,2.4]] },   // 広場
        { name:'tower', at:[[-27,35],[-27,32.4]], list:[['z',0,0],['d',1.8,.8]] },                      // 塔への道
        { name:'pines', at:[[-14.6,60],[-1.4,51.4]], list:[['d',0,0],['z',-1.4,1]] },                    // 南の木立
        { name:'gate', at:[[0,31.4],[-5,32]], list:[['z',0,0]] },                                        // 線路のそば
        { name:'desk', at:[[-15.4,1.4]], list:[['D',0,0],['k',-2.6,-3.4],['k',2.6,-3.4]], prize:{ p:1, min:1, yaw:-Math.PI/2 } },   // 机の下のおく
      ],
      maze: [
        { name:'town', at:[[47.6,9.6]], list:[['D',0,0],['d',-1.9,1.4],['d',1.9,1.4]], prize:{ p:.8, yaw:-Math.PI/2 } },
        { name:'site', at:[[55,43],[55.6,42]], list:[['z',-1.4,0],['z',1.4,0],['k',0,2.8]] },
        { name:'studio', at:[[31,84.6],[30.4,85.4]], list:[['z',-1.2,0],['d',1.2,0],['k',3.6,5]] },
        { name:'books', at:[[-6,80.4]], list:[['D',0,0],['k',-2,2.8],['k',2.4,2.6]], prize:{ p:.8, yaw:-Math.PI/2 } },
        { name:'front', at:[[42.4,86],[40,84.6]], list:[['d',0,-1.2],['d',0,1.2]] },
        { name:'station', at:[[9,87],[4,77]], list:[['k',0,0],['d',-1.6,-1]] },
        { name:'tent', at:[[-24,84],[-23,83]], list:[['z',0,0],['d',-1.6,.8]] },
      ],
      big: { name:'おおきい ダンボール兵', scale:1.5, r:.8, h:2.2, hp:90, weight:2.4, speed:2.5, tell:.75, hit:{ r:2.8, arc:55, dmg:14, kb:6.5 }, drop:{ peso:40, food:'heal' } } },
    // ムービー（2026-12-31 作者「ドールハウスに入った時のようなムービーが各所に欲しい」）。カット = [秒, カメラの始め, 終わり, 見る点の始め, 終わり, 名前, 上の小さい文字]。
    // tour：はじめて入ったとき（この端末で1回だけ。2回目からは again）。places：はじめて来たとき1回だけ [x0,x1,z0,z1,y0,y1]。番人・かぎ・道が開いた所は毎回。どれもスキップできる
    // 2026-12-31 作者「ムービーが思ったより多いかも」→ 操作を止めるムービーは、はじめての時だけ（毎回は、鍵が3本そろった時と大ボスだけ）。
    // 名所は、止めないで名前だけを出す（names：[x0,x1,z0,z1,y0,y1], 名前, ひとこと。1回の冒険で1回ずつ）
    films: {
      tour: [
        [2.4,[46,40,97],[32,34,93],[10,4,30],[8,4,26],'こどもべや','おもちゃたちの せかいへ ようこそ'],
        [1.9,[-6,8,44],[-11,25,50],[-38,7,57],[-38,24,59],'ビー玉の とう','ひとつめの かぎ'],
        [1.8,[3,5,70],[6,15,63],[25,9,46],[27,15,44],'つみきの おしろ','ふたつめの かぎ'],
        [1.8,[54,12,31],[55,21,38],[80,10,37],[80,23,40],'ゆれる タンス','みっつめの かぎ'],
        [1.9,[33,5,88],[42,5,86],[52,5,86],[60,7,83],'ひかる もん','3つの かぎで ひらく'],
        [1.1,[-3,20,13],[-19.6,16.2,.7],[-12,12,1],[-14.2,12.7,1.1]],
      ],
      names: [
        [[-34.2,-28,28,39,0,3],'ビー玉の とう','のぼりきると かぎの ばんにん'],
        [[-46,-32,34,78,13.4,17],'クレーンゲーム','まるい かげに のると つかまれる'],
        [[-34,-18,32,60,21.8,26],'はぐるまの はし','まわる ほうへ のっていこう'],
        [[11,40,29,52,0,3],'つみきの おしろ','なかに ひみつの へやが あるらしい'],
        [[60,71,18,30,0,3],'ゆれる タンス','ひきだしの うごきを よく みよう'],
        [[41.5,60,8,24,0,3],'おもちゃの まち','ふみきりが なったら まとう'],
        [[-31,-22,8,24,0,3],'おにんぎょうの いえ','みつかったら どうなる…？'],
        [[-14.5,-7,47,54,0,3],'つみきの もり',''],
        [[38,52,80,92,0,3],'ひかる もん','3つの かぎで ひらく'],
      ],
      ramp: [[2.4,[-22,16,5],[-21,15,8],[-16.5,13,12.5],[-16.5,7,22],'みちが ひらいた！','じょうぎの さかを すべりおりよう']],   // 机の兵隊をぜんぶ たおしたとき
      star: 6.85,   // 門の上の星の高さ
      gate: [2.6,[37,4,89],[42,5,87],[51,5.5,86],[51,6.5,86]],
    },
    // 拾う物の置き場所（2026-12-31）。food は [種類, x, y, z]（heal 緑のハートグミ 20・big 大きいハートグミ 50・sta ラムネ・atk とうがらしグミ。y は床をさがし始める高さ）。
    // コインは「行ってほしい所へ導く」パンくず。看板のかわり。やりすぎない：道は1本につき 4〜9枚、つづきは自分で見つけてもらう。銀貨は、少しこわい所・登った先
    loot: {
      food: [['big',-25.3,30,66.7],['big',69,13,30.4],['big',49.8,0,89.1],['big',49.8,0,81.5],
        ['heal',-18.5,2.2,47],['heal',-25.7,2.2,20],['heal',52.7,2.2,17],['heal',20.6,2.2,86],['heal',4,1.8,97.5],['heal',61.5,2,43],['heal',-40,17.5,14],['heal',14.4,6.5,48],
        ['sta',-21,0,40],['sta',68.6,9.2,25],['atk',58.6,0,12.4],['atk',-31.6,0,83]],
      coins: [
        L => L.row([[26.1,0,52.6],[26.1,0,45.9]],1.12,0),                                    // 中庭 → ひみつの部屋の のれんの下
        L => L.row([[-16.5,13,16],[-16.5,13,32]],2),                                          // じょうぎの坂
        L => L.row([[-20.4,0,36.6],[-27,0,37.6],[-32.6,0,33.4]],2.3),                         // → ビー玉の塔の入口
        L => L.row([[-7.4,0,49.6],[-1.4,0,49.4],[1,0,46],[5.6,0,46]],2.1),                    // 広場 → お城の西の門
        L => L.row([[-24,0,14],[-23.6,0,8],[-19.4,0,4.6]],2.4),                               // → 机の下のおく
        L => L.row([[10.6,0,1.2],[5.4,0,2]],1.7),                                             // → 机の下の ひみつ基地
        L => L.arc([45.9,0,20],[45.9,0,27.4],2.6,5),                                        // 車を跳びこえる
        L => L.row([[61,0,23],[66.4,0,22],[66.4,0,16.5]],2.1),                                // → ベッドの下
        L => L.row([[59.4,0,46],[65.6,0,45.6]],1.6),                                          // → タンスの ひきだし
        L => L.row([[23,0,69.8],[23,0,79],[29,0,81.6]],2.4),                                  // 街 → 工場
        L => L.row([[-20,0,94],[-24.8,0,92.4]],1.7),                                          // → テント
        L => L.row([[-31.4,0,13.6],[-29.6,0,10.6]],1.6),                                      // → ドールハウスのドア
        // 登った先：本の階段（2.7 → 4.9 → 7m）・積み木の階段（1.4 → 2.5 → 4.5m）
        L => { L.coin(0,-16,3.2,89.8); L.coin(1,-16,5.4,86); L.coin(2,-15,7.5,81); L.coin(0,51,2,36.5); L.coin(0,48,3,40); for (const v of [-1,0,1]) L.coin(1,48,5,36.5+v); L.coin(1,2,3.6,82.4); },
        // 塔：坂の くぼみ（かくれる所）に銀貨・はしごの下
        L => { for (const [k,q,v] of [[0,1,0],[0,1,7.6],[1,-1,7.6],[2,1,0],[2,1,7.6]]) { const u = MARBLE.x[k]+q*(MARBLE.road/2+MARBLE.niche.d*.5), h = MARBLE.rise*(k+((k===1 ? -v : v)+MARBLE.half)/(2*MARBLE.half)); L.coin(1,MAP.tower.x-MARBLE.w/2+u,h+.5,MAP.tower.z+v); } },
        // タンス：北の乗り場・かざり棚の上・ベッドのトランポリン・お城の城壁
        L => L.row([[69.4,9.2,24.6],[69.4,9.2,31]],1.6), L => L.row([[-42,17.4,13],[-42,17.4,15.6]],1.3), L => L.row([[-42,22.4,24],[-42,22.4,31]],1.7),
        L => { for (const y of [12.2,13.6,15]) L.coin(1,80,y,3.5,{ ground:false }); }, L => L.row([[86.4,14.4,1.5],[86.4,14.4,6]],1.5), L => L.row([[16,6.4,42.4],[16,6.4,51.6]],2.3),
      ],
    },
    keys: [
      { name: 'tower', say: 'とう', x: -39, z: 47, h: 30, radius: 1.5, entry: { x: -34.1, z: 31 } },
      { name: 'dresser', say: 'タンス', x: 81, z: 51.6, h: 26, radius: 1.5, entry: { x: 68.4, z: 41 } },
      { name: 'castle', say: 'おしろ', x: 34.5, z: 35.5, h: 19, radius: 1.5, entry: { x: 7.5, z: 46 } },
    ],
    // 鍵を1本取るたびに、床へ来る敵の組（2026-12-31）。まだ取っていない鍵の入口（name ごと）へ first、2本目のあとは second、3本そろったら門の前（gate）へ last。
    // 組は [種類, 右, 奥]（種類：d ダンボール兵・z ゼンマイ・k けしごむ砲兵。奥＝入口に近い方）。far：自分がこれより近い間は出さない（目の前にわかない）
    calls: { far: 24, wait: 2.2, at: { tower: [-31.1,40,0], castle: [-6,51.5,1.57], dresser: [55,43,1.57], gate: [42,85,1.57] },
      first: [['d',0,0],['k',.8,3]], second: [['D',0,0],['d',0,2.6],['z',0,-2.4]], last: [['D',-2,0],['D',2,0],['k',-3,3.4],['k',3,3.4]] },
    cage: { size: 2.6, lift: .8 },   // かぎの鳥かご：大きさと、上がる秒
    // ドールハウス（2026-12-28。前は ただのピンクの箱「カラーボックス」。中の遊びは DOLLS と buildDollhouse）。屋上 12m へは、下のドアから入ってクリアしたときだけ着く（2026-12-30 作者。机からの橋と、始めからあるはしごはなくした）。
    // gaps：屋上の柵の切れ目（家の図面の座標。east は v＝はしご・south は u＝本の道への板）。gift：遊び終わると屋上に出る宝箱（u,v）。
    // detail：これより近いと中の家具や人形までくわしく描く（輪郭線と影は sharp より近い、同じ高さの階だけ）。shade：影を作る近さ。trim：これより遠いと、窓の よろい戸・はしご・板を省く。hint：これより近いと案内の文字が出る
    cubby: { x: -35.8, z: -2, w: 19, d: 22, h: 12,
      gaps: { east: [.8,3.2], south: [1.3,5.3] }, gift: { u: 9.5, v: .4, radius: 2.1, yaw: -Math.PI / 2, gold: true, min: 2 }, detail: 24, sharp: 12, shade: 28, trim: 70, hint: 13 },
    displays: [{ x: -42, z: 16.5, w: 8, d: 11, h: 17 }, { x: -42, z: 27.5, w: 8, d: 11, h: 22 }],
    // 西の道（屋上 12m → 飾り棚A 17m → 本 → 飾り棚B 22m → 塔の区間3）。ドールハウスをクリアするまで閉じている。クリアして wait 秒たつと、屋上の板が倒れて（at 始め・len 倒れる秒）、巻いてあった はしごが床まで下りる。塔への板（corner）は、クリアして、さらに塔の区間3まで自分で登った人にだけ開く（2026-12-31 作者：区間1と2を飛ばせるのは強すぎる）
    west: { ladderZ: 0, board: 4, books: [18.8,20.6], depth: 3, corner: { x: -26, z: 33.6, d: 5.5, h: 22 },
      guard: [-42,26], thick: .5, open: { wait: 2.2, roof: { at: .45, len: .6 }, corner: { at: .4, len: 1 }, ladder: { at: .3, len: .9 }, say: 9 },
      chest: { x: -44, z: 30, yaw: 0, p: 1 } },
    // 高所リフトは一方通行（テラス → 城壁）。board は乗って動きだすまで、leave は人が降りて空でもどるまでの秒。
    lift: { castle: [10.8,51], terrace: [-22.2,63], size: 3, rail: 1.1, thick: .36, board: .8, leave: 1.5, speed: 2.5 },
    // プレイテント：open は入口の向き・wall うしろの布の高さ・eave 屋根の下・top 屋根の先
    tent: { x:-28, z:89, r:3.9, open:2.1, wall:2.1, eave:3.3, top:7.8, chest:{ p:.8 } },
    // にじの すべり台（2026-12-31 に作り直し。作者「楽しくないし、景色も良くない。端っこに行きやすい」）：塔のテラスから、森・机の前・お城の角の塔・線路の上を回って、まん中の大通り（南の踏切の北）に着く（道・線路・門の前をふさがない）。
    // 本体の「ガイドつき」（まん中に吸いつき、スティックで左右に寄る）。pts 道の点・deck 乗り場の始めと終わり（z）・gaps 飛びこえる切れ目（道の距離）・rings 加速する金の輪 [道の距離, 左 -1／右 1]（まん中のままでは くぐれない）・posts 支えのえんぴつ（道の距離・色・よこへずらす量。ずらした分は横木でつなぐ）・
    // coins [始め, 終わり, 列（-1 0 1、w はうねる、a はジャンプの弧）, 種類]
    slider: { w: 4, wall: .75, x: -26, deck: [68,73], rail: 1.1,
      pts: [[-26,30,73],[-26,29.5,76],[-24.2,27.9,80],[-19.6,25.2,82.3],[-14.6,22.4,80.4],[-12.4,19.6,75.4],[-12.4,17.6,69],[-12.8,16.4,62],[-12.6,16.1,54],[-11.3,16.6,46],[-10.9,15,38],[-9.2,14.7,30.5],[-4.6,14.7,24.4],[3,14.6,21.6],[11,14.4,21.4],[19,12.2,22.6],[27,11.9,23],[35,11.7,25],[41,11.4,29.4],[43.6,10.4,36],[43.9,8,44],[43.6,7.5,52],[42.4,7.3,56.8],[39.4,6.7,59.9],[35,5.2,60.8],[30.8,3,60.6],[27.6,1.1,60.5],[25.4,.25,60.5]],
      gaps: [[97,106],[150,159]], rings: [[27,-1],[60,1],[122,1],[167,-1]],
      posts: [[24,0xf2c12e],[43,0x3f9bd8],[62,0x58b368],[72,0xf2c12e],[96,0xe2574c],[116,0x3f9bd8],[124,0x58b368],[144,0xf2c12e,3.8],[154,0xe2574c,-4.9]],
      coins: [[8,18,0],[20,25,-1],[33,44,-1],[49,58,1],[64,77,'w'],[81,92,-1],[95,109,'a',1],[112,120,1],[127,139,-1],[148.5,162,'a',1],[166,175,'w'],[117,117,-1,2]] },
    base: { x:-10, z:2, north:-5.5, south:9.7, h:4, door:1.2, guards:[[-3,-2],[-2,6]],
      chest:{ x:1.8, z:2, yaw:Math.PI } },
    bed: { x:74.5, z:3.5, w:29, d:33, h:10,
      nest:{ line:63.5, enter:3, west:61, east:77.5, north:-12, south:18.6, wall:12, fall:8,
        waves:[[5,0,0],[4,3,0],[4,3,2]], hp:[20,16,12], warn:.8, interval:1.5, safe:.6 },
      beast:{ x:69, north:-6, south:12.5, hp:700, r:1.3, h:4, weight:20, walk:2.6, turn:2.2, wait:1, fast:.7,
        rush:{ tell:.8, len:9, speed:12, width:2.4, dmg:18, kb:8, rest:1, stuck:2.5 },
        staple:{ tell:.7, spread:16, dmg:7, speed:13, life:1.6, gap:.5, rest:.8 },
        tail:{ flank:1.5, tell:.6, arc:200, r:3.4, dmg:10, kb:7.5, rest:.9 },
        triple:{ again:.5, stuck:3 }, hop:{ len:4.4, t:.45, up:4.9, wait:.8 }, shake:.4, intro:3.3, down:2.7,
        // 体力が半分で おこる（mad 秒。その間は効かない）。そのあと とびかかりがふえる：tell のうち air がジャンプ・n 着地で飛びちる芯
        mad:1.3, pounce:{ tell:1.05, air:.5, up:3.6, r:3, dmg:12, kb:7, rest:1.2, n:6, speed:8.5, life:1, shot:6 } },
      lift:{ x:58.2, z:16, size:3, rail:1.1, low:.12, high:11, wait:2, speed:2.5 },
      pad:{ x:80, z:3.5, r:1.5, thick:.39, bounce:16 },
      shelf:{ x:86.5, z:3.5, d:13, h:14, thick:.5, chest:{ x:87.7, z:.5, yaw:Math.PI, p:1, min:1 } },
      // ベッドの下の部屋。南の面（タンスの階段へ歩く道のよこ）が大きく開く。door は開口の西と東、clear は毛布のすそまでの高さ、
      // screen は宝箱をかくす ついたて。side はタンスとの細いすき間をふさぐ、たたんだ毛布。
      under:{ x:61, w:14, north:5, south:20, h:5.8, door:[62.2,71.6], clear:3.7, screen:{ x:68.4, z:11.8, h:3.2 },
        soldier:[65,14.5], gunner:[64.5,8], chest:{ x:72.6, z:7.4, yaw:Math.PI, radius:2.1, gold:true } },
      side:{ x:72.2, z:21, d:2, h:9.6 } },
    // 狭くて見えにくい すき間をふさぐ物（2026-12-31 作者「ベッドの後ろや机の後ろや本当に狭いような見にくい場所は閉じましょう」）：[種類, x0, x1, z0, z1, 高さ]。card 段ボール箱・book 横に積んだ本・wood 机の板
    plugs: [
      ['card',66.4,90,56,59,6],['card',60.5,66.4,56.5,59,2.8],['card',65.5,66.4,51.5,56.5,2.8],   // タンスと大ボスの壁の間
      ['wood',-20.5,-20,-9.75,-6.5,10.8],['wood',20,20.5,-9.75,-6.5,10.8],                          // 机のうしろの通路の両はし
      ['card',-46,-38,9.2,11,11],['card',-46,-38,33,34,6.8],['card',-46,-44.7,82.2,92.4,2.6],       // 西の壁ぎわ
      ['card',36.2,42,-14,-11.72,4.2],['card',49.6,60,-14,-12,3.6],['book',57.98,60,4.2,7.8,4.2],  // 北の壁ぎわ・ベッドの前
      ['card',49.95,51,90,100,4.2],['card',13.8,21,99.58,100,4],['book',29.6,34.5,69.5,72,2.7],   // 大ボスの壁ぎわ・南の壁ぎわ・街
    ],
    dresser: { x: 81, z: 39, w: 18, d: 34, h: 26, pull: 5.6,
      // タンスの道（2026-12-31 に作り直し。作者「絶対に登れるし、落ちてもデメリットないし、縦のギミックしかなくて他に比べると劣ってる」）。1段の高さは h/6：
      // ①引き出しの階段（床 → 1段目 → 北の乗り場 8.7m）②回るハンガー（loop。外がわを南へ、上がりながら 13m へ。はたき bars を跳ぶ。外の ぼうしかけ hat に宝箱）
      // ③波の引き出し（wave。順に出て すぐ引っこむ。南から北へ走る）→ 北の踊り場 13m（着くと はしご ladder が下りる＝ここから やりなおせる）④4・5段目：押す引き出し push の前だけ、ふちの柵がこわれている（押されると床まで落ちる）→ 天板。
      // 高い所から落ちると痛い（hurt：高さ・ダメージ）。z0〜z1 は道の幅・deep は段の奥行き・lip はふちの柵。
      // steps[i]：i 段目へ上がる足場。u 上の引き出しのはしからの距離・w 幅・up 高さ（1段の何分のいくつ）・cycle [周期, 出ている秒, ずれ]（なし＝動かない）。null は ② と ③ で上がる
      // push[i]：i 段目の中で人を押す引き出し。z まん中・w 幅。
      way: { z0: 22, z1: 44, bay: 8, deep: [5.6,4.1,4.7,4.7,4.4], thick: .35, lip: 1, out: 2.7, hurt: [7,12],
        steps: [
          [{ u:6.2, w:3, up:1/3 }, { u:2.4, w:2.8, up:2/3 }],
          [{ u:6.2, w:3, up:1/3, cycle:[6,3.6,0] }, { u:2.4, w:2.8, up:2/3, cycle:[6,3.6,1.2] }],
          null,
          [{ u:2.7, w:3.4, up:1/2, cycle:[5.2,2.8,0], ledge:true }],
          [{ u:2.7, w:3.4, up:1/2, cycle:[4.4,2,0], ledge:true }],
          [{ u:6.2, w:3, up:1/3, cycle:[4.4,2.1,0] }, { u:2.4, w:2.8, up:2/3, cycle:[4.4,2.1,1.2] }],
        ],
        push: [[],[],[],[{ z:33.6, w:3.4, cycle:[4.2,1.2,0] }],[{ z:33.6, w:2.4, cycle:[4,.9,0] },{ z:30, w:2.4, cycle:[4,.9,2] }]],
        loop: { x:[61,66.6], z:[31.3,40.4], n:8, speed:2.4, size:2, rail:3.5, bars:[33.9,38.1] },
        dock: [30,34], south: [39.45,44], north: [22,32.1], ladder: 23.4, cutoff: 3,
        wave: { z:[38.7,37.25,35.8,34.35,32.9], w:1.4, cycle:[5.2,1.15], lag:.25 },
        hat: { x:56.9, z:36, r:1.75 } },
      // 天板の大将。area は戦う所（x0,x1,z0,z1）、at は立つ所、gate は登ってくる口の z、rail はふちの低い木わく、reset は天板を離れてはじめに戻るまでの秒。
      keeper: { area: [72.3,89.7,22.3,54.7], at: [81,41], gate: [23.4,29.4], rail: 1.15, reset: 45, cage: 2.6 } },
    castle: { x: 23, z: 47, w: 22, d: 22, wall: 6, deck: 11.4, top: 19, out: 2.8,   // out は見晴らし台と塔が、北と東の城壁の外へ張り出す長さ
      guards: { soldiers: [[18.4,52.4],[22.5,53]], gear: [16.8,38.1], gunner: [27.8,55.9] },
      chest: { x: 33.2, z: 55.7, yaw: Math.PI },
      // 見晴らし台の隊長。gate は階段の口、fall は落ちたときのダメージ、smash はぎざぎざが飛ぶ範囲、
      // reset は台を離れてはじめに戻るまでの秒、stairs は塔の階段が出る秒。
      captain: { at: [29.6,41.6], gate: [21.3,48.5], hp: 220, fall: 80, smash: .9, reset: 20, stairs: 2,
        rush: { tell: .9, again: .55, len: 15, speed: 13, dmg: 10, kb: 7.5, rest: .9 },
        spin: { near: 3, tell: .75, r: 3, dmg: 8, kb: 7.5, rest: .8 }, dizzy: { t: 2.4, mul: 1.5 },
        gunners: [[20.9,35.5],[34.7,49.3]], call: [[24.4,38.4],[31.4,45.4]] } },
    // 城のひみつの部屋「たいこの まねっこ」（2026-12-31）：天守の1階。お手本の順に4つのたいこをたたく。r 並べる半径・turn 向き・rounds 数・beat お手本の間・hit まちがえた時のダメージ・idle 手が止まるとお手本をもう一度
    // at：4つの たいこ [右, 奥, 向き]。横に ならべて、画面のステータスとボタンに重ならない所へ（2026-12-31 作者「たいこのまねっこが見えにくい」）
    drums: { x:26.1, z:44.7, at:[[-2.3,43.25,-.42],[-.8,42.82,-.14],[.8,42.82,.14],[2.3,43.25,.42]], door:[26.1,47.1], inside:[22.4,29.8,40.2,46.8], stage:41.15,
      rounds:[3,4,5], beat:[.72,.62,.54], eye:[5.9,46.45,1.02],   // eye：高さは天井（4m から上の1つの箱）の中。箱の内がわの面は描かれないので、部屋を上から見おろせる
      hit:12, kb:8, idle:8, chest:{ gold:true, min:1, peso:400, radius:2.1 } },
    track: { x:23, z:32, w:38, d:68,
      // 出発点、続いて時計回りに [角の x, z, 半径]。
      route:[[42,30,0],[42,66,7],[4,66,7],[4,30,14],[7,19,14],[7,-2,7],[42,-2,7]],
      crossings:[[42,46],[23,66],[4,46],[42,9]],
      train:{ w:2.4, d:4.4, h:3, low:.36, speed:5, pitch:5, warning:18, swing:.8 },
      parked:{ x:10.8, z:24.5, h:3.5 },
      sill:4.2, // 翼の三段ジャンプに、レールと歩ける段差 0.4m を足しても届かない高さ
      drawer:{ x:12.4, z:9.4, yaw:Math.PI/2, gold:true, radius:2 },
      // いすの下のホーム。屋根（3m）より少し低いので、座面に頭をぶつけても乗れる。床からはふつうのジャンプ（約2.4m まで）では届かない。
      chair:{ x:29, z:-5.7, yaw:-Math.PI/2, p:.8, deck:{ x:28.8, z:-5.38, w:8.2, d:2.16, h:2.8 } },
      station:{ x:.45, z:38.6, w:2.1, d:8.2, h:4.4, chest:{ x:0, z:35.4, yaw:0 } } },
    arena: { x: 70.5, z: 79.5, w: 39, d: 41, h: 10, thick: 2, gate: 6.5, opening: 8, door: 20, },
    rug: { x: 71, z: 80, r: 14, goal: 2.5 },
    boss: {
      x: 5.5, z: 0, scale: 1, r: 2.4, h: 8, hp: 1300, wall: 12, enter: 7.2, // ラグ中心からのずれ・倍率・体力・壁の高さ・ふちから入る距離
      // stages 段が上がる体力・quick 予告と すきの長さ・pace 歩く速さ・roar ほえる秒・daze 目を回す秒・tired 負けて やり直すたびに へる体力の割合。[ ] は段ごと（始め・2/3 から・1/3 から）
      intro: 5, walk: 2, turn: 2.1, wait: .6, stages: [2/3, 1/3], quick: [1, .92, .84], pace: [1, 1.2, 1.4], roar: 1.9, daze: 3.4, tired: .15,
      // たおした時：pop ふるえてから はじけるまで・shut ふたが閉まる・crown 王冠がのる・name 文字・free カメラがもどる・gift ごほうびのカード・over 結果へ
      fall: { pop: 1.15, shut: 2.4, crown: 3, name: 3.15, free: 4.6, gift: 5.1, over: 6.4, small: .42 },
      slam: { tell: 1, rest: 1.5, reach: 3, radius: 2.6, dmg: 14 },
      // times 続ける回数・again 2回目からの予告・skid 向きなおる秒。よけて壁に ぶつけさせると目を回す
      rush: { tell: 1, again: .72, rest: 1.7, speed: 12, dmg: 12, times: [1, 2, 3], skid: .42 },
      toss: { tell: .8, rest: 1.3, flight: 1.2, dmg: 8 },
      triple: { tell: .8, gap: .25, stuck: 4, rest: .42, dmg: 9 },
      jump: { tell: 1, again: .95, rest: 1.6, height: 5, radius: 8, speed: 10, low: .42, dmg: 11, times: [1, 1, 3] },
      spin: { flank: 2, tell: .8, turn: .6, rest: 1.2, radius: 4, dmg: 11 },
      // 転がす玉：kinds 0 ゴムまり（打ち返せる）1 鉄（よける）・near これより近ければ跳びのいてから・bounce 壁で はね返る回数・back 帰る速さ・bonk 当たった威力・watch 見ている秒
      ball: { tell: .9, again: .7, rest: .7, near: 7, r: 1.05, speed: 10, fast: [1, 1.08, 1.16], dmg: 10, bounce: [0, 1, 1], life: 6, back: 21, bonk: 60, gap: .5, watch: 3.4, kinds: [[0], [0], [1, 0]] },
      hop: { len: 8, t: .55, up: 2.4 },
      // おもちゃの雨：waves 回数・n 1回の数・room すき間・fall おちてくる秒・every この回数ごとに・heal 段が上がるとき いっしょに おちてくる回復の数
      rain: { tell: 1.15, rest: 1.2, waves: [0, 3, 4], n: [0, 7, 8], gap: .8, r: 1.6, room: .9, fall: .5, dmg: 8, heal: 2, every: [99, 6, 5] },
    },
  };
  const PI = Math.PI, TOP = MAP.desk.top;
  const FONT = '"M PLUS Rounded 1c", sans-serif';

  // 各区画の図面から部屋の座標へ。形・当たり・出現点で同じ変換を使う。
  function plan(area, cx, cz, w, d) {
    const sx = area.scale ?? area.w / w, sz = area.scale ?? area.d / d;
    const ox = area.x - cx * sx, oz = area.z - cz * sz;
    const X = x => ox + x * sx, Z = z => oz + z * sz;
    return {
      sx, sz, X, Z,
      group(G, name, y = 0) {
        const g = new G.THREE.Group();
        g.name = name;
        g.position.set(ox, y, oz); g.scale.set(sx, 1, sz);
        G.solo.root.add(g);
        return g;
      },
      box(G, o) {
        return G.col.box({ ...o, x: X(o.x), z: Z(o.z), w: o.w * sx, d: o.d * sz });
      },
      near(p, far) {
        return Math.hypot(Math.max(0, Math.abs(p.x - area.x) - w * sx / 2),
          Math.max(0, Math.abs(p.z - area.z) - d * sz / 2)) <= far;
      },
    };
  }
  // 複数の区画を結ぶ道は部屋の座標をそのまま使う。
  const WORLD = { sx:1, sz:1, X:x => x, Z:z => z, box:(G,o) => G.col.box(o) };
  const DESK = plan(MAP.desk, 0, 0, 46, 26), FLOOR = plan(MAP.floor, 22, 43, 136, 114);
  const SPAWN = { x: DESK.X(MAP.spawn.x), z: DESK.Z(MAP.spawn.z), y: TOP, yaw: MAP.spawn.yaw };
  const RAMP = { x: DESK.X(MAP.ramp.x), z: DESK.Z(13), end: DESK.Z(13) + MAP.ramp.length, w: MAP.ramp.w * DESK.sx };
  const TOWER = plan({ x:MAP.tower.x, z:MAP.tower.z, scale:1 }, 7, 0, 14, 44), PEAK = MAP.tower.h, FACE = MAP.tower.x + MAP.tower.w / 2;   // FACE：塔の東の面
  const CASTLE = plan(MAP.castle, 23, 47, 22, 22), DRESSER = plan(MAP.dresser, 81, 39, 18, 34);
  const [ENTRY_X, ENTRY_Z] = MAP.tower.entry;
  const GATE = { x: MAP.arena.x - (MAP.arena.w - MAP.arena.thick) / 2, z: MAP.arena.z + MAP.arena.gate };

  function count(rand, [min, max]) {
    return min + Math.floor(rand() * (max - min + 1));
  }

  // 置き場所と見回りに使う乱数。模様や本体の乱数に左右されないようにする。
  function random(seed) {
    let n = seed >>> 0;
    return () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }

  // only：「ボスだけ ためす」（ためしの部屋の帯のボタン。2026-12-31）。'king'＝門の前から・'beast'＝ベッドの上から。ペソ・冷凍アイテム・記録は つかない
  function makeRun(only = '') {
    const seed = window.__soloSeed ?? Math.random() * 4294967296;
    const maps = [], fog = MAP.desk.fog.slice();
    const squads = { gears: [], soldiers: [], gunners: [] };
    let tent, drums, left, clearAt, desk, floor, castle, dresser, track, rug, boss, gate, marker, soldier, gear, gunner;
    let area = 'desk', onDesk = false, deskers = [], saved = 0, deployed = false, upWest = false, west, lift, slider, keys, tower, bed, rooms, garrison, keep, doll, calls, camps, films;
    let nest, roster = [], shades = [];
    // 影は自分のまわり（本体の影の広さ 約30m）にしか出ない。それより遠い区画は、影を作る計算を休ませる
    const SHADE = 34;
    function shade(group, near) { const list = []; group.traverse(m => { if (m.castShadow) list.push(m); }); shades.push({ list, near, on:true }); }
    function onDie(e, by, G) {
      if (--left) G.solo.top = 'てきを たおそう　のこり ' + left;
      else {
        G.solo.top = 'つくえの上 クリア！';
        clearAt = G.clock;
      }
    }
    return {
      loot: !only, items: { potion:3, bomb:3 }, tries: 2, spawn: only==='king' ? { x:GATE.x-5, y:0, z:GATE.z, yaw:PI/2 } : only ? { x:MAP.bed.nest.line-1, y:MAP.bed.h, z:MAP.bed.nest.enter, yaw:PI/2 } : SPAWN,   // tries：倒れたとき、中間地点から つづけられる回数
      map: MAP.room.mini, sky: MAP.room.sky, fog,
      build(G) {
        function tex(...args) {
          const t = G.util.canvasTex(...args);
          maps.push(t);
          return t;
        }
        FLAT = []; LOOT = window.PenLoot.build(G);
        const built = buildDesk(G, tex);
        ({ desk, gate, marker } = built);
        buildRoom(G, tex, built.print);
        const materials = floorMaterials(G, tex);
        floor = buildFloor(G, materials);
        buildPlugs(G); west = buildWest(G, materials);
        lift = buildLift(G);
        slider = buildSlider(G, materials); tent = buildTent(G);
        bed = buildBed(G, materials);
        castle = buildCastle(G, tex); drums = buildDrumRoom(G); drums.group.userData.room = drums; drums.group.visible = false;   // 近づいたときだけ描く（drums.update）
       
        dresser = buildDresser(G, materials);
        track = buildTrack(G, materials);
        rug = buildRug(G, materials);
        const prints = enemyPrints(tex);
        boss = buildBoss(G, rug, prints, random(seed ^ 0x4b6));
        soldier = makeDanboru(G, tex, prints);
        gear = makeZenmai(G, tex);
        gunner = makeKeshigomu(G, tex);
        farBodies(G, tex, [soldier, gear, gunner]);
        rooms = buildHideouts(G, soldier, gear, gunner, random(seed ^ 0x6d1), squads, [track.chest, bed.chest, castle.chest], tex);
        keys = buildKeys(G);
        tower = buildTower(G, materials, { tex, soldier, rand: random(seed ^ 0x6c2) });
        calls = buildCalls(G, soldier, gear, gunner, random(seed ^ 0xca11), squads); camps = buildCamps(G, soldier, gear, gunner, random(seed ^ 0x51f0), squads); G.solo.root.userData.camps = camps;
        doll = buildDollhouse(G, { x:MAP.cubby.x, z:MAP.cubby.z }, { rand: random(seed ^ 0xd011), room: MAP.cubby });
        doll.group.userData.doll = doll;   // テストから見る
        garrison = buildGarrison(G, castle, soldier, gunner, random(seed ^ 0x6c3));
        nest = buildNest(G, bed.group, soldier, gear, gunner, random(seed ^ 0xbed));
        keep = buildKeep(G, tex, soldier, random(seed ^ 0xc2));
        for (const [g,layout] of [[desk,DESK],[castle.group,CASTLE],[dresser.group,DRESSER],[bed.group,bed.layout],[track.group,track.layout]]) shade(g, p => layout.near(p,SHADE));
        shade(doll.group, p => doll.map.near(p,MAP.cubby.shade)); shades[shades.length-1].doll = true;
        // 番人たちと床の物：番人は遠いと影を休ませる（ドールハウスで遊んでいる間は、家のほかの影をぜんぶ休ませる）
        shade(floor, () => true); for (const n of ['arena','king']) { const g = G.solo.root.getObjectByName(n); if (g) shade(g, () => true); }
        for (const g of G.solo.root.children) if (/^(hocho|captain|taisho)$/.test(g.name)) shade(g, p => Math.hypot(g.position.x - p.x, g.position.z - p.z) < SHADE);
        shade(slider.group, p => slider.near(p,SHADE + 6)); shade(tent, p => Math.hypot(p.x-MAP.tent.x,p.z-MAP.tent.z)<SHADE); shade(rug.group, p => Math.hypot(p.x - MAP.rug.x, p.z - MAP.rug.z) < SHADE + MAP.arena.w / 2);
        // 全員が消えても、回の終わりに共有の形・材質を本体が片づけられるよう原型を残す。
        soldier.visible = gear.visible = gunner.visible = false;
        G.solo.root.add(soldier, gear, gunner);
        placeLoot(LOOT); LOOT.show(); settle(G); FILM = films = buildFilms(G); G.solo.root.userData.films = films;
        G.solo.point({ x:SPAWN.x, y:SPAWN.y, z:SPAWN.z, yaw:SPAWN.yaw, name:'つくえの上' });
        if (!only) deskers = deskEnemies(G, soldier, random(seed), onDie); left = deskers.length;
        if (only) {
          clearAt = G.clock; deployed = upWest = true; rug.lamp(3); if (only==='king') { area = 'gate'; G.solo.top = '星のラグへ'; } else { area = 'floor'; nest.skip(); }
          G.solo.point({ ...this.spawn, name:only==='king' ? 'おもちゃ箱キングの もん' : 'ベッドの うえ' });
        } else if (left) G.solo.top = 'てきを たおそう　のこり ' + left;
        else clearAt = G.clock;
      },
      // 見つけた宝箱の数と、ぜんぶの数（始めからある物＋たむろが落とす物＋お人形の家のごほうび）
      tally() { const L = LOOT.chests, camp = [...MAP.camps.floor,...MAP.camps.maze].filter(c => c.prize).length, own = L.filter(c => !/^(camp|doll-gift)/.test(c.o.name)).length; return [L.filter(c => c.opened).length,own+camp+1]; },
      won: () => area==='boss' && !!boss.enemy && !boss.enemy.alive,   // 大ボスを倒している（相打ちのとき、本体がただで起こす）
      // 倒れて中間地点へもどる直前：戦いの途中だった所を、始めにもどす（番人は、離れると自分で始めにもどる）
      back(G) {
        doll.quit(); if (G.carry.active) G.carry.drop(); if (only==='beast') nest.reset();
        if (area==='boss' && boss.enemy && !boss.enemy.alive) return;
        if (area==='boss') { boss.reset(); area = 'gate'; clearAt = G.clock-3; G.solo.top = '星のラグへ'; }
      },
      update(dt, G) {
        films.update(area);
        const p = G.player.pos, see = films.eye || p;   // see：ムービーの間は、映している所をくわしく描く
        // 坂を降りるにつれて霧を近づける。run.fog は本体のカメラも参照する。
        const high = Math.min(1, p.y / TOP), altitude = G.util.clamp((p.y - TOP) / (PEAK - TOP), 0, 1);
        for (let i = 0; i < 2; i++) {
          fog[i] = MAP.floor.fog[i] + high * (MAP.desk.fog[i] - MAP.floor.fog[i])
            + altitude * (MAP.tower.fog[i] - MAP.desk.fog[i]);
        }
        const far = fog[1] + 20;
        desk.visible = DESK.near(see, far) || Math.hypot(see.x - RAMP.x, see.z - RAMP.end) <= far;
        floor.visible = FLOOR.near(see, far);
        castle.group.visible = CASTLE.near(see, far); for (const m of castle.group.children) if (/^castle-trim/.test(m.name)) m.visible = !doll || !doll.live;
        dresser.group.visible = DRESSER.near(see, far + MAP.dresser.pull);
        track.group.visible = track.layout.near(see, far + 3);
        rug.group.visible = Math.hypot(see.x - MAP.rug.x, see.z - MAP.rug.z) <= far + MAP.rug.r + 1;
        bed.group.visible = bed.layout.near(see, far);
        tower.show(see, far);
        doll.show(!films.eye || doll.live ? p : Math.hypot(see.x-MAP.cubby.x,see.z-MAP.cubby.z)<8 ? G.camera.position : see, far);
        for (const s of shades) { const on = (!doll || !doll.live || s.doll) && s.near(see); if (on !== s.on) { s.on = on; for (const m of s.list) m.castShadow = on; } }
        west.group.visible = see.x - MAP.west.corner.x <= far;
        west.porch.visible = doll.fine && !doll.live;
        slider.group.visible = slider.near(see,far); tent.visible = Math.hypot(see.x-MAP.tent.x,see.z-MAP.tent.z)<=far+MAP.tent.r; const riding = slider.update();
        const drawer = track.update(p);
        bed.update();
        dresser.update(p);
        rooms.update(p, area === 'floor');
        const way = lift(p);
        keys.animate(p); LOOT.update(!!doll && doll.live); const boxed = LOOT.check(p);
        // つばさの三段ジャンプで、戦いの途中に机の外へ出たら、始めの所へもどす（外では まだ何も始まっていないので、進めなくなる）
        if (left) for (const e of deskers) if (e.alive && e.pos.y<TOP-.6) e.damage(e.hp,G.player);   // 机の外へ ふっとばした敵は、倒した数に入れる（のこると坂が開かない）
        if (left && p.y>TOP-.6 && Math.abs(p.x-MAP.desk.x)<23 && Math.abs(p.z-MAP.desk.z)<13) onDesk = true;
        if (left && onDesk && G.player.alive && p.y<TOP-.6) { p.set(SPAWN.x,SPAWN.y,SPAWN.z); G.player.vy = 0; G.player.kb.set(0,0,0); G.player.yaw = SPAWN.yaw; G.fx.toast('まだ てきが のこっているよ！'); }
        if (left || !G.player.alive) return;
        if (area === 'desk') {
          const elapsed = G.clock - clearAt;
          if (elapsed < 1) return;
          films.once('ramp',MAP.films.ramp);
          // 足もとを軸に倒れ、ふちを離れて落ちきるまで通せんぼ。
          const t = Math.min(1, elapsed - 1);
          gate.mesh.rotation.x = t * t * PI;
          gate.mesh.position.z = 12.5 + 6 * t * t;
          gate.mesh.position.y = -TOP * Math.max(0, 2 * t - 1) ** 2;
          if (t < 1) return;
          gate.mesh.visible = false;
          G.col.remove(gate.col);
          area = 'ramp';
          marker.visible = true;
          G.solo.top = 'じょうぎの坂へ';
        }
        if (area === 'ramp') {
          marker.position.y = 2.8 + .24 * Math.sin(G.clock * 5);
          if (G.player.sld || p.y < TOP - .5) marker.visible = false;
          // 机の上では、まだ床の敵を出さない。
          const viaWest = p.x <= MAP.cubby.x + MAP.cubby.w / 2 || tower.contains(p);
          if (!G.player.ground || G.player.sld || (!viaWest && p.y >= TOP - .5)) return;
          marker.visible = false;
          area = 'floor'; G.solo.point({ x:p.x, y:p.y, z:p.z, yaw:G.player.yaw, name:'へやの いりぐち' });
          keys.show();
          camps.deploy('floor');
          G.solo.top = 'へやを たんけんしよう';
        }
        if (area === 'floor') {
          if (!deployed && (p.z >= FLOOR.Z(54) || p.x >= FLOOR.X(1))) {
            deployed = true;
            camps.deploy('maze'); castleEnemies(G, soldier, gear, gunner, random(seed ^ 0x39ab), squads);
          }
          if (!upWest && p.x <= MAP.cubby.x + MAP.cubby.w / 2 && p.y >= MAP.cubby.h) {
            upWest = true;
            westEnemies(G, gear, random(seed ^ 0x57ef), squads);
          }
          if (roster.length !== squads.gears.length + squads.soldiers.length + squads.gunners.length) {
            roster = squads.gears.concat(squads.soldiers, squads.gunners);
          }
          const shortcut = west.update(p, doll.won, tower.climbed) || way, fort = garrison.update(p, deployed), top = keep.update(p, deployed);
          const climb = tower.update(p, deployed, doll.live), message = nest.update(p), play = doll.update(p), battle = nest.active || tower.busy || doll.live || fort || top;
          if (only && nest.over) { G.solo.end('clear','ホッチキスじゅうを たおした！'); return; }
          const secret = drums.update(p); rooms.check(p); if (drums.inside) for (const g of [desk,dresser.group,track.group,rug.group,bed.group,slider.group,west.group,doll.group,tower.group,tower.run.group,tower.crane.group,tower.cogs.group]) g.visible = false;   // 窓のない部屋の中：外は中庭だけ描く
          const treasure = boxed && (boxed.o.gold ? '金の たからばこ！' : 'たからばこを あけた！');
          if (battle || films.on) {
            for (const e of roster) e.data.asleep = true;
          } else selectEnemies(roster, p);
          // ドールハウスの2階からは部屋じゅうが見えて重いので、遠くで眠っている敵は描かない
          for (const e of roster) e.data.hidden = doll.live && Math.hypot(e.pos.x-p.x,e.pos.z-p.z)>12;
          // 高い所から飛びこんで、かぎなしで闘技場の中に下りたら、門の前へもどす。
          const { arena } = MAP;
          if (p.y<arena.h && p.x>GATE.x+arena.thick/2+.5 && p.z>arena.z-arena.d/2+arena.thick) {
            p.set(GATE.x-4,0,GATE.z); G.player.vy = 0; G.fx.puff(p,0xffffff,12);
            G.fx.toast('かぎを あつめてから 入ろう');
          }
          if (keys.collect(p,{ tower:tower.open, castle:garrison.open, dresser:keep.open })) { G.solo.point({ x:p.x, y:p.y, z:p.z, yaw:G.player.yaw, name:{ tower:'ビー玉の とう', castle:'おしろ', dresser:'タンスの上' }[keys.last]+'の かぎ' }); saved = G.clock+3.2; films.key(keys); }
          if (saved && G.clock>saved && !films.on) { saved = 0; G.fx.toast('ここまで きろくした！ たおれても ここから つづけられる'); }
          calls(p,keys); camps.update();
          const atGate = p.y < 2 && Math.hypot(p.x - GATE.x, p.z - GATE.z) <= MAP.rug.goal;
          rug.arrow.visible = atGate && !keys.complete;
          if (rug.arrow.visible) keys.guide(p,rug.arrow);
          rug.beacon.visible = keys.complete && !atGate; rug.lamp(keys.taken);
          if (atGate && keys.complete) {
            tower.clear(); doll.clear();
            G.enemy.clear();
            area = 'gate'; clearAt = G.clock; G.solo.point({ x:GATE.x-5, y:0, z:GATE.z, yaw:PI/2, name:'おもちゃ箱キングの もん' });
            keys.hide();
            G.fx.sfx('equip', G.player);
            G.solo.top = '星のラグへ';
          } else if (atGate) G.solo.top = 'かぎが たりない ' + keys.count;
          else if (riding) G.solo.top = riding;
          else if (doll.live) G.solo.top = play;
          else if (secret) G.solo.top = secret;
          else if (treasure && !battle) G.solo.top = treasure;
          else if (message || fort || top || shortcut) G.solo.top = message || fort || top || shortcut;
          else if (drawer || treasure) G.solo.top = drawer || treasure;
          else if (only) G.solo.top = 'ベッドの ぬしが まっている！';
          else if (keys.justTaken) G.solo.top = 'かぎ ' + keys.count;
          else if (keys.complete) G.solo.top = 'かぎが そろった！ ひかる もんへ';
          else if (climb) G.solo.top = climb;
          else if (play) G.solo.top = play;
          else if (keys.left('castle') && CASTLE.near(p,3)) G.solo.top = 'おしろを のぼろう';
          else if (keys.left('tower') && Math.hypot(p.x - ENTRY_X, p.z - ENTRY_Z) < 12) G.solo.top = 'ビー玉の とうを のぼろう';
          else if (keys.left('dresser') && keys.near(p,'dresser',10)) G.solo.top = 'タンスの ひきだしを のぼろう';
          else G.solo.top = keys.taken ? 'のこりの かぎ：' + keys.rest : 'へやを たんけんしよう';
        } else if (area === 'gate') {
          const elapsed = G.clock - clearAt;
          rug.open(elapsed);
          if (elapsed >= .9 && Math.hypot(p.x - MAP.rug.x, p.z - MAP.rug.z) < MAP.rug.r - MAP.boss.enter) {
            area = 'boss';
            boss.intro();
          }
        } else if (area === 'boss') boss.update();
      },
      onEnd(why, G) {
        // disposeTree は形と材質を片づける。模様とインスタンス用のバッファはここで返す。
        keys?.hide(); LOOT?.retire(); LOOT = null; FILM = null;
        tower?.retire();
        nest?.retire();
        boss?.retire();
        for (const t of maps) t.dispose();
        G.solo.root.traverse(m => { if (m.isInstancedMesh) m.dispose(); });
      },
    };
  }

  // ----- 勉強机。上の面の中央を (0, 0) として、置物の高さは天板から測る -----
  function star(c, x, y, r, color) {
    c.fillStyle = color; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * PI / 5, s = i % 2 ? .45 * r : r;
      c.lineTo(x + Math.sin(a) * s, y - Math.cos(a) * s);
    }
    c.closePath(); c.fill();
  }

  // 同じ区画の箱（または指定した単位形）を模様と影の有無ごとにまとめる。
  // うしろ（-x）と底を張らない箱。壁につけて積む積み木に使う
  function openBox(G) { const g = G.util.BX(1,1,1).clone(), k = [...g.index.array]; g.setIndex([...k.slice(0,6),...k.slice(12,18),...k.slice(24)]); return g; }
  // 丸い柱・ポッチの底は、いつも何かの上でかくれているので描かない（1つ 32 → 24三角形）
  function noBase(g) { const n = g.parameters.radialSegments*9; g.setIndex([...g.index.array].slice(0,n)); g.clearGroups(); return g; }
  function boxes(G, parent, geometry) {
    const T = G.THREE, { M, BX } = G.util;
    const plain = M(0xffffff), cube = geometry || BX(1, 1, 1), batches = new Map();
    const stamp = new T.Object3D();
    function box(x, y, z, w, h, d, color, yaw = 0, mat = plain, shadow = false, tilt = 0) {
      if (!batches.has(mat)) batches.set(mat, [[], []]);
      stamp.position.set(x, y, z); stamp.scale.set(w, h, d); stamp.rotation.set(tilt, yaw, 0, 'YXZ'); stamp.updateMatrix();
      const item = [stamp.matrix.clone(), new T.Color(color)]; batches.get(mat)[+shadow].push(item); return item;
    }
    function finish() {
      for (const [mat, sets] of batches) sets.forEach((items, shadow) => {
        if (!items.length) return;
        const m = new T.InstancedMesh(cube, mat, items.length);
        m.castShadow = !!shadow; m.receiveShadow = true;
        items.forEach(([matrix, color], i) => { m.setMatrixAt(i, matrix); m.setColorAt(i, color); });
        parent.add(m); FLAT?.push([m, items]);
      });
    }
    return { box, plain, finish };
  }

  // 重なってちらつく所をなくす（2026-12-31 作者「置物や表示が重なってバグってる場所があった」）：積み木（boxes）の面で、同じ所・同じ高さに色のちがう面がある組をさがし、
  // 小さい方を 3mm ずつ外へふくらませる（見た目では分からない大きさ）。部屋を作り終わったら1回だけ。テストは solo-flick.js
  let FLAT = null;
  function settle(G) {
    const T = G.THREE, W = new T.Matrix4(), planes = new Map(), E = [0,1,2].map(() => new T.Vector3()), C = new T.Vector3(), STEP = .007;   // 前へ出す長さ。3mm だと、60m より遠くから見たとき まだ ちらついた（奥行きの細かさは遠いほど粗い）
    G.solo.root.updateMatrixWorld(true);
    for (const [m,items] of FLAT) {
      // この形の、平らな面のある向き（単位の箱の6面のうち）
      const { position:p, normal:n } = m.geometry.attributes, dirs = []; for (let k=0; k<3; k++) for (const s of [1,-1]) for (let i=0; i<n.count; i++) if (n.getComponent ? n.getComponent(i,k)*s>.999 : n.array[i*3+k]*s>.999) if (Math.abs(p.array[i*3+k]*s-.5)<1e-3) { dirs.push([k,s]); break; }
      if (!dirs.length) continue;
      items.forEach((item,i) => {
        W.multiplyMatrices(m.matrixWorld,item[0]); W.extractBasis(...E); C.setFromMatrixPosition(W); const L = E.map(e => e.length()); E.forEach((e,k) => e.divideScalar(L[k] || 1)); const q = { m, i, item, L, lv:[0,0,0], c:item[1], mat:m.material };
        for (const [k,s] of dirs) {
          const a = (k+1)%3, b = (k+2)%3, nx = E[k].x*s, ny = E[k].y*s, nz = E[k].z*s, d = nx*C.x+ny*C.y+nz*C.z+L[k]/2, size = L[a]*L[b]; if ((ny<-.9 && d>-.02) || size<.004) continue;   // 床についた底は見えない
          const f = { q, k, size, d, x:C.x, y:C.y, z:C.z, a:[E[a].x,E[a].y,E[a].z,L[a]/2], b:[E[b].x,E[b].y,E[b].z,L[b]/2] }, key = Math.round(nx*50)+','+Math.round(ny*50)+','+Math.round(nz*50)+':', h = Math.floor(d/.02);
          for (const o of [0,1]) { const t = key+(h+o); let list = planes.get(t); if (!list) planes.set(t,list = []); list.push(f); }
        }
      });
    }
    const dot = (u,v) => u[0]*v[0]+u[1]*v[1]+u[2]*v[2], gap = (f,g,u) => { const r = (f.x-g.x)*u[0]+(f.y-g.y)*u[1]+(f.z-g.z)*u[2]; let e = .012; for (const v of [f.a,f.b,g.a,g.b]) e -= Math.abs(dot(v,u))*v[3]; return Math.abs(r)+e>0; };
    const all = new Set(); let n = 0;
    for (const list of planes.values()) if (list.length>1) for (const f of list) all.add(f);
    // 大きい面から順に決める：同じ所にある、自分より大きい面より1段 前へ
    const near = new Map(); for (const list of planes.values()) for (let i=0; i<list.length; i++) for (let j=i+1; j<list.length; j++) {
      const f = list[i], g = list[j]; if (f.q===g.q || Math.abs(f.d-g.d)>.0025 || (f.q.mat===g.q.mat && Math.abs(f.q.c.r-g.q.c.r)+Math.abs(f.q.c.g-g.q.c.g)+Math.abs(f.q.c.b-g.q.c.b)<.02)) continue;
      if (gap(f,g,f.a) || gap(f,g,f.b) || gap(f,g,g.a) || gap(f,g,g.b)) continue; const [big,small] = f.size>=g.size ? [f,g] : [g,f]; let e = near.get(small); if (!e) near.set(small,e = new Set()); e.add(big);
    }
    const order = [...near.keys()].sort((a,b) => b.size-a.size); for (let pass=0; pass<5; pass++) for (const f of order) f.q.lv[f.k] = Math.min(6,Math.max(f.q.lv[f.k],...[...near.get(f)].map(g => g.q.lv[g.k]+1)));
    const X = new T.Vector3(), done = new Set(); for (const f of near.keys()) { const q = f.q; if (done.has(q)) continue; done.add(q); n++; X.set(...q.lv.map((v,k) => 1+2*STEP*v/(q.L[k] || 1))); q.item.grow = X.clone(); q.m.setMatrixAt(q.i,W.copy(q.item[0]).scale(X)); q.m.instanceMatrix.needsUpdate = true; }
    FLAT = null; return n;
  }

  // まとめた模様（よこ 448）の x0〜x1 だけを貼る、うすい板
  function sheet(G, mat, x0, x1, w, h, d, x, y, z, yaw, parent) {
    const geo = new G.THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
    for (let i=0; i<uv.count; i++) uv.setX(i,(x0+(x1-x0)*uv.getX(i))/448);
    const m = G.util.add(new G.THREE.Mesh(geo, mat), x, y, z, parent); m.rotation.y = yaw; m.castShadow = false; return m;
  }

  function buildDesk(G, tex) {
    const T = G.THREE, { M, BX, add } = G.util;
    const desk = DESK.group(G, 'desk', TOP);
    function place(geo, mat, x, y, z, yaw = 0, shadow = true) {
      const m = add(new T.Mesh(geo, mat), x, y, z, desk);
      m.rotation.y = yaw; m.castShadow = shadow;
      return m;
    }
    function solid(x, z, w, h, d, yaw = 0, ledge = false) {
      return DESK.box(G, { x, z, w, d, h: TOP + h, y0: TOP, yaw, ledge });
    }
    const { box, plain, finish } = boxes(G, desk);
    // 上を向いた面は日差しで明るくなるので、木目や紙の色を少し抑えて貼る。
    const wood = M(0x9a9faa, { roughness: .8, map: tex(256, 256, c => {
      const rnd = random(73);
      c.fillStyle = '#a8784a'; c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 96; i++) {
        const y = rnd() * 256;
        c.strokeStyle = i % 3 ? '#6035151c' : '#f7c18031'; c.lineWidth = .6 + rnd() * 2.5;
        c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(76, y + rnd() * 16 - 8, 180, y - rnd() * 13, 256, y); c.stroke();
      }
      c.fillStyle = '#60271418'; c.fillRect(0, 0, 256, 128);
      for (const y of [0, 128]) {
        c.fillStyle = '#6f4124'; c.fillRect(0, y, 256, 1);
        c.fillStyle = '#d19761'; c.fillRect(0, y + 1, 256, 1);
      }
    }, [4, 4]) });
    place(BX(46, 1.2, 26), wood, 0, -.6, 0);
    DESK.box(G, { x: 0, z: 0, w: 46, d: 26, y0: TOP - 1.2, h: TOP });

    // 机といすの部品は床からの高さで指定し、同じ寸法で見た目と当たりを作る。
    function furniture(x, z, w, d, y0, h, color, shadow = false) {
      box(x, (y0 + h) / 2 - TOP, z, w, h - y0, d, color, 0, plain, shadow);
      DESK.box(G, { x, z, w, d, y0, h });
    }
    const base = TOP - 1.2;
    box(0, -1.2, 0, 46.4, .32, 26.4, 0x764125);
    for (const x of [-20.8, 20.8]) for (const z of [-10.8, 10.8]) {
      furniture(x, z, 2.1, 2.1, 0, base, 0xa6693e, true);
      box(x, .45 - TOP, z, 2.18, .9, 2.18, 0x683821);
    }
    furniture(0, 10.8, 41, 1.4, TOP - 3.1, TOP - 1.3, 0x93532d);
    furniture(0, -6, 41, 1, 0, base, 0x4d3026);
    // 裏板は部屋の壁まで。奥の板との間は両脇から通り抜けられる。
    furniture(0, -12.5, 46, 3, 0, base, 0x80502f);
    furniture(11, 3.2, 15, 17, 6.6, base, 0x563126, true); // 影を落とす（下の隠し部屋に日が差さない）
    furniture(11,11.9,14.6,.56,7.31,base-.11,0xb37540);
    furniture(11,12.24,4,.32,8.72,9.28,0x74402a);
    box(11,9.15-TOP,12.45,3.7,.44,.25,0xd29853);
    // たたんだ段ボールと幕板の間は空けておく。
    for (let i = 0; i < 4; i++) {
      furniture(-17 + 5.8 * i, 10, 5.7, .65, 0, 6.4, 0x805132);
      box(-17 + 5.8 * i, 5.3 - TOP, 10.34, .8, 2.2, .05, 0xaf8350);
    }
    // 本の背を外に向けた壁。真ん中だけ下の本を抜いて、チョークの矢印を描く。
    const b = MAP.base;
    for (const [from,to,low] of [[b.north,b.z-1,0],[b.z-1,b.z+1,b.door],[b.z+1,b.south,0]]) {
      const z = (from+to)/2, d = to-from, n = low ? 4 : 6, t = (b.h-low)/n;
      DESK.box(G,{ x:b.x,z,w:1,d,h:b.h,y0:low });
      for (let i=0; i<n; i++) {
        const y = low+(i+.5)*t-TOP, color = [0x1b4263,0x8a2a1e,0x2f6b3a][i%3];
        box(b.x,y,z,1,t,d-.01,color);
        box(b.x+.1,y,z,.82,t-.16,d-.06,0xe2bf88);
        for (const sign of [-1,1]) box(b.x-.5,y,z+sign*(d/2-.26),.03,t-.06,.12,0xe9ae4c);
      }
    }
    box(b.x-.52,2.27-TOP,b.z,.08,1.55,1.65,0x173e44);
    box(b.x-.57,2.38-TOP,b.z,.03,.94,.13,0xffedb9);
    for (const sign of [-1,1]) box(b.x-.58,2.01-TOP,b.z+sign*.24,.03,.14,.78,0xffedb9,0,plain,false,-sign*.75);
    // いすの下のホーム。駅と同じ黄色い帯と緑の矢印で「ここへ跳べる」を伝える。奥と東の手すりは、跳びすぎて落ちないため。
    const { x:dx,z:dz,w:dw,d:dd,h:dh } = MAP.track.chair.deck, front = dz+dd/2;
    furniture(dx,dz,dw,dd,dh-.42,dh,0xa9683b);
    for (let i=-3; i<=3; i++) box(dx+i*dw/7,dh+.012-TOP,dz,.04,.024,dd,0x7a4426);
    // ふちの黄色い帯。上の面にも細く回して、ななめから見ても線でつながって見えるようにする。
    box(dx,dh-.17-TOP,front,dw+.06,.44,.06,0xffbb26);
    box(dx,dh+.03-TOP,front-.1,dw+.06,.06,.24,0xffbb26);
    box(dx-dw/2,dh-.17-TOP,dz,.06,.44,dd+.06,0xffbb26);
    furniture(dx,dz-dd/2+.1,7,.2,dh,dh+.75,0xd39854);
    furniture(dx+dw/2-.1,front-.65,.2,1.3,dh,dh+.75,0xd39854);
    for (const x of [-3.1,3.1]) box(dx+x,dh-.72-TOP,dz+.25,.3,.62,1.5,0x7a4426);
    for (const x of [-2.6,2.4]) for (const sign of [-1,1])
      box(dx+x+sign*.4,dh+.045-TOP,dz+.15,.26,.04,1.3,0x65ffd7,sign*.76);
    // いすの座面の下も、背もたれと座面の間も通れる。
    for (const x of [25, 33]) for (const z of [-6, 2]) {
      furniture(x, z, 1, 1, 0, 6.3, 0x80502f, true);
    }
    for (const z of [-6, 2]) furniture(33, z, .95, .95, 6, 14, 0x8f5b36);
    box(29, 6.2 - TOP, -2, 10, 1, 10, 0xb57c45, 0, plain, true);
    box(29, 6.95 - TOP, -2, 9.8, .5, 9.8, 0x347f91);
    box(33, 12.3 - TOP, -2, 1, 4.2, 10, 0x287993, 0, plain, true);
    box(33, 14.3 - TOP, -2, 1.08, .36, 10, 0xe2aa48);
    DESK.box(G, { x: 29, z: -2, w: 10, d: 10, y0: 5.7, h: 7.2 });
    DESK.box(G, { x: 33, z: -2, w: 1, d: 10, y0: 10.2, h: 14.5 });
    // 教科書の表紙（星と惑星の絵）と、部屋の壁の絵（時計とクレヨンの絵）。模様は全部で16枚までなので1枚にまとめる。
    const print = M(0xffffff, { map: tex(448, 256, c => {
      c.save(); c.translate(192, 0);
      c.fillStyle = '#ecd096'; c.fillRect(0, 0, 256, 256);
      c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = '#354963';
      c.beginPath(); c.arc(128, 68, 57, 0, PI * 2); c.stroke();
      for (let i = 0; i < 12; i++) {
        const a = PI * i / 6;
        c.fillStyle = '#354963'; c.fillRect(125 + Math.cos(a) * 46, 65 + Math.sin(a) * 46, 6, 6);
      }
      c.beginPath(); c.moveTo(103, 51); c.lineTo(128, 68); c.lineTo(153, 41); c.stroke();
      star(c, 47, 83, 25, '#da9039'); star(c, 209, 47, 25, '#da9039');
      for (const [color, points] of [['#297448', [5,233,61,221,171,231,248,215]],
        ['#4873ba', [91,223,94,175,165,176,168,226,141,225,140,204,121,205,122,224]],
        ['#ba5136', [79,176,128,136,180,178,79,176]], ['#26734f', [47,222,49,163,27,197,68,201,49,163]]]) {
        c.strokeStyle = color; c.beginPath();
        for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
        c.stroke();
      }
      star(c, 213, 155, 23, '#dc8835');
      c.restore();
      c.fillStyle = '#1b426d'; c.fillRect(0, 0, 192, 256);
      c.strokeStyle = '#dba657'; c.lineWidth = 3; c.strokeRect(10, 10, 172, 236);
      c.fillStyle = '#4ca597'; c.beginPath(); c.arc(96, 139, 38, 0, 2 * PI); c.fill();
      c.strokeStyle = '#fcd483'; c.lineWidth = 6;
      c.beginPath(); c.ellipse(96, 139, 64, 11, -.45, 0, 2 * PI); c.stroke();
      star(c, 43, 89, 13, '#fcd483'); star(c, 146, 185, 9, '#fcd483');
      c.fillStyle = '#f6d988'; c.font = 'bold 27px ' + FONT; c.textAlign = 'center'; c.fillText('り か', 96, 59);
    }) });
    function book(x, z, yaw, color, cover = false) {
      const s = Math.sin(yaw), c = Math.cos(yaw);
      solid(x, z, 9, 13, 2.2, yaw);
      box(x, 6.5, z, 8.8, 12.66, 1.94, 0xdcb886, yaw, plain, true);
      for (const a of [-1, 1]) {
        box(x + s * a, 6.5, z + c * a, 9, 13, .2, color, yaw, plain, true);
        if (cover) sheet(G, print, 0, 192, 8.5, 12.7, .03, x + s * a * 1.11, 6.5, z + c * a * 1.11, yaw, desk);
      }
      box(x - c * 4.36, 6.5, z + s * 4.36, .28, 13, 2.2, color, yaw);
      for (const y of [1, 1.45, 11.6]) box(x - c * 4.37, y, z + s * 4.37, .31, .15, 2.24, 0xe4ae59, yaw);
    }
    book(6, 5, .31, 0x1b2b55, true);
    book(-15.5, -11.88, 0, 0x2f6b3a);
    book(21.88, -7.5, -PI / 2, 0x8a2a1e);

    // ふち。低い所もノートの上からジャンプして届かない高さにする。
    const ruler = M(0xffffff, { map: tex(256, 64, c => {
      c.fillStyle = '#edb846'; c.fillRect(0, 0, 256, 64);
      c.fillStyle = '#674223'; c.font = 'bold 12px ' + FONT; c.textAlign = 'center';
      for (let i = 0; i <= 60; i++) {
        const x = 8 + i * 4;
        c.fillRect(x, 0, 1, i % 5 ? 9 : 21);
        if (!(i % 5)) c.fillText(i / 5, x, 36);
      }
      c.fillRect(0, 55, 256, 2);
    }) });
    function rim(x, z, w, yaw, color) {
      solid(x, z, w, 3.8, 1, yaw);
      if (!color) {
        box(x, .3, z, w, .6, 1, 0x965235, yaw, plain, true);
        for (const y of [1.4, 3]) box(x, y, z, w, 1.6, .28, 0xffffff, yaw, ruler, true);
      } else {
        box(x, 1.9, z, w, 3.8, 1, color, yaw, plain, true);
        box(x, 2.97, z, w, .24, 1.03, 0x273758, yaw);
        box(x + Math.cos(yaw) * w * .3, 2.74, z - Math.sin(yaw) * w * .3, .38, .7, 1.09, 0xdbae65, yaw);
      }
    }
    rim(-21.5, -12.5, 3, 0, 0x295474);
    rim(-4.5, -12.5, 13, 0);
    rim(7, -12.5, 10, 0, 0x347880);
    rim(17.5, -12.5, 11, 0, 0x28456a);
    rim(-22.5, -3.5, 17, PI / 2, 0x28456a);
    rim(-22.5, 8.5, 7, PI / 2);
    rim(22.5, 4.5, 15, PI / 2, 0x347880);
    // この定規だけは根元から倒せるよう、独立させる。東の台は坂への案内に残す。
    // 西の端は倒さない。低い台にすると、そこからドールハウスの屋上へ跳べてしまう（屋上はクリアしてから）。
    const ramp = MAP.ramp, west = ramp.x - ramp.w / 2, wide = -10 - west, mid = west + wide / 2;
    rim((west - 23) / 2, 12.5, west + 23, 0);
    const gate = { mesh: new T.Group(), col: solid(mid, 12.5, wide, 3.8, 1) };
    desk.add(gate.mesh); gate.mesh.position.set(mid, 0, 12.5);
    const upright = BX(wide, 1.6, .28);
    for (const y of [1.4, 3]) add(new T.Mesh(upright, ruler), 0, y, 0, gate.mesh);
    const side = wide - ramp.w, stub = -10 - side / 2;
    box(stub, .3, 12.5, side, .6, 1, 0x965235, 0, plain, true);
    solid(stub, 12.5, side, .6, 1);
    add(new T.Mesh(BX(ramp.w, .6, 1), M(0x965235)), ramp.x - mid, .3, 0, gate.mesh);
    rim(-4.5, 12.5, 11, 0, 0x28456a);
    rim(5.5, 12.5, 9, 0, 0x347880);       // 机の下への降り口
    // 見晴らし台。低い柵の上もふちと同じ高さまで落下を防ぐ。
    solid(16.5, 12.5, 13, 3.8, 1);
    box(16.5, .98, 12.5, 13, .24, .54, 0xe1a642, 0, plain, true);
    box(16.5, .13, 12.5, 13, .26, .65, 0x26516c);
    for (let i = 0; i <= 10; i++) box(10.2 + i * 1.26, .56, 12.5, .24, .68, .34, 0x287c72);

    // 定規色の枠の中は透ける板にして、部屋を見渡せるようにする。
    for (const x of [10.08, 22.92]) box(x, 2.38, 12.5, .16, 2.56, .54, 0xedb846);
    box(16.5, 3.73, 12.5, 13, .14, .54, 0xedb846);
    place(BX(12.68, 2.56, .5), M(0x83dafa, { transparent: true, opacity: .26, depthWrite: false }),
      16.5, 2.38, 12.5, 0, false);

    // 3冊のノートをまとめて1つの登れる段差にする。
    solid(-9, -5, 5.6, 1.32, 6.6, 0, true);
    [0x2e63b8, 0xf2c230, 0xba4734].forEach((color, i) => {
      const y = .22 + i * .44;
      box(-9, y, -5, 5.6, .44, 6.6, color, 0, plain, true);
      box(-8.93, y, -5, 5.5, .3, 6.62, 0xe2bf88);
      box(-6.24, y, -5, .1, .3, 6.38, 0xe2bf88);
      box(-11.5, y + .22, -5, .29, .018, 6.6, 0x353858);
    });
    box(-9, 1.33, -6.3, 3, .02, 1.4, 0xd9ba86);
    for (const z of [-6.5, -6.1]) box(-9, 1.35, z, 2.45, .01, .06, 0x29415e);

    // 見開きのノート。青い罫線、星、紙ひこうきのらくがき。
    const paper = M(0x949fb8, { map: tex(256, 192, c => {
      c.fillStyle = '#e8d8b0'; c.fillRect(0, 0, 256, 192);
      c.fillStyle = '#8aa9ab';
      for (let y = 24; y < 184; y += 12) for (const x of [8, 138]) c.fillRect(x, y, 110, 1);
      c.fillStyle = '#ae865e'; c.fillRect(126, 0, 4, 192);
      c.strokeStyle = '#355f87'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(31, 62); c.lineTo(91, 43); c.lineTo(66, 93); c.lineTo(54, 73); c.closePath();
      c.lineTo(91, 43); c.stroke();
      c.setLineDash([4, 4]); c.beginPath(); c.moveTo(50, 77); c.bezierCurveTo(12, 169, 73, 112, 99, 151); c.stroke();
      for (const [x, y, r] of [[193, 76, 22], [162, 110, 9], [222, 49, 8]]) star(c, x, y, r, '#c39236');
    }) });
    solid(-4, 5.9, 9.2, .24, 6.5, .12);
    box(-4, .05, 5.9, 9.2, .1, 6.5, 0x287c72, .12);
    box(-4, .17, 5.9, 9, .14, 6.3, 0xffffff, .12, paper);

    solid(-11.8, 4.1, 2.4, 1, 1.3, -.38);
    box(-11.8, .5, 4.1, 2.4, 1, 1.28, 0x638cb0, -.38, plain, true);
    box(-11.61, .5, 4.17, 1.45, 1.02, 1.3, 0x2e63b8, -.38);
    box(-12.12, .5, 3.97, .13, 1.04, 1.32, 0x51b4ce, -.38);

    // 六角の軸と削った木、芯、金具、消しゴムを共用。寝かせた1本・ペン立ての4本。
    const shaft = new T.CylinderGeometry(.45, .45, 8.6, 6);
    const tip = new T.CylinderGeometry(.13, .45, .93, 6), lead = new T.ConeGeometry(.13, .37, 6);
    const ferrule = new T.CylinderGeometry(.46, .46, .5, 12), rubber = new T.CylinderGeometry(.45, .45, .6, 12);
    const pencils = [];
    for (const [geo, color, offset] of [[shaft, 0xffffff, 0], [tip, 0xe8c08a, 4.765],
      [lead, 0x282535, 5.415], [ferrule, 0x9eacb9, -4.55], [rubber, 0xe18184, -5.1]]) {
      const mesh = new T.InstancedMesh(geo, M(color), 5);
      mesh.castShadow = geo === shaft; mesh.receiveShadow = true;
      desk.add(mesh);
      pencils.push({ mesh, offset });
    }
    const stamp = new T.Object3D();
    let pencilIndex = 0;
    function pencil(x, y, z, tilt, yaw, color, length = 1, breadth = .9) {
      stamp.scale.set(1, length, breadth / .9);
      stamp.rotation.set(0, yaw, tilt, 'YXZ');
      for (const { mesh, offset } of pencils) {
        stamp.position.set(x, y, z); stamp.translateY(offset * length); stamp.updateMatrix();
        mesh.setMatrixAt(pencilIndex, stamp.matrix);
        if (!offset) mesh.setColorAt(pencilIndex, new T.Color(color));
      }
      pencilIndex++;
    }
    pencil(2, .45, -4.25, PI / 2, -.26, 0x2f9a57);
    solid(2, -4.25, 11, .9, .9, -.26);
    const cup = M(0x287993, { side: T.DoubleSide, roughness: .45 }), band = M(0xf2b744);
    // ふちの外に留めた読書灯。電球は明るい色だけで光源は足さない。
    box(-7, 6, 12.6, .5, 12, .55, 0x185365);
    box(-5, 11.8, 12.6, 4.5, .5, .55, 0x185365);
    place(new T.CylinderGeometry(.85, 2.4, 2.5, 10), cup, -3, 10.4, 12.6);
    place(new T.CylinderGeometry(2.4, 2.4, .3, 10), band, -3, 9.15, 12.6);
    solid(-7, 12.6, .5, 12, .55);
    place(new T.CylinderGeometry(2.3, 2.1, 5.5, 12, 1, true), cup, 13, 2.75, -6.8);
    const hoop = new T.CylinderGeometry(2.37, 2.37, .24, 12, 1, true);
    for (const y of [4.88, 5.4]) place(hoop, band, 13, y, -6.8, 0, false);
    // 鉛筆のすき間は口のすぐ下まで消しゴムのかすで埋める。
    place(new T.CylinderGeometry(2.29, 2.27, .4, 12), M(0xd4ac85), 13, 5.15, -6.8, 0, false);
    for (let i = 0; i < 12; i++) {
      const a = i * PI / 6, r = i % 3 ? 1.86 : .64;
      box(13 + r * Math.cos(a), 5.36, -6.8 + r * Math.sin(a), .44, .1, .2, i % 2 ? 0xe8d8b0 : 0xe18184, a + .6);
    }
    // 交差する4つの箱で円柱に近い当たりを作る。
    for (const yaw of [0, PI / 4, PI / 2, -PI / 4]) solid(13, -6.8, 4.2, 5.5, 2);
    [0xd33a2c, 0x2e63b8, 0xf2c230, 0x2f9a57].forEach((color, i) => {
      const a = i * PI / 2 + .3;
      pencil(13 + Math.cos(a) * 1.35, 5.4, -6.8 - Math.sin(a) * 1.35, -.12 - i * .02, a, color);
    });

    finish();
    const marker = buildRamp(G, desk, ruler);
    return { desk, gate, marker, ruler, print };
  }

  // ----- 机のふちから床へ。板の上面と当たりの端をぴったり合わせる -----
  function buildRamp(G, desk, ruler) {
    const T = G.THREE, { x, z, end, w } = RAMP;
    const d = end - z, thick = MAP.ramp.thick;
    G.col.ramp({ x, z: z + d / 2, w, d, h: TOP, h1: 0, thick, slide: true });
    const board = G.util.BX(d / DESK.sz, thick, MAP.ramp.w).rotateY(-PI / 2);
    const pos = board.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) - pos.getZ(i) * TOP * DESK.sz / d);
    board.computeVertexNormals();
    G.util.add(new T.Mesh(board, ruler), MAP.ramp.x, -(TOP + thick) / 2, 13 + d / (2 * DESK.sz), desk);

    // どちらからでも見える、青緑の光の中の下向き矢印。
    const marker = new T.Group();
    marker.name = 'ramp-arrow'; marker.visible = false;
    marker.position.set(MAP.ramp.x, 2.8, 13); desk.add(marker);
    const arrow = cut(T, [[-.36, 1], [.36, 1], [.36, .1], [.95, .1], [0, -1], [-.95, .1], [-.36, .1]], .38);
    marker.add(new T.Mesh(arrow, new T.MeshBasicMaterial({ color: 0x3af5d2 })));
    const halo = new T.Mesh(arrow, new T.MeshBasicMaterial({ color: 0x00bbde, transparent: true, opacity: .36, depthWrite: false }));
    halo.scale.setScalar(1.3); marker.add(halo);
    return marker;
  }

  // 床板と部屋の壁は全区画で共有する。
  function buildRoom(G, tex, print) {
    const T = G.THREE, { M, BX, add } = G.util;
    const room = new T.Group();
    G.solo.root.add(room);
    const { box, finish } = boxes(G, room);
    const wood = M(0xaba4a0, { map: tex(256, 256, c => {
      const rnd = random(41);
      for (let y = 0; y < 256; y += 64) {
        c.fillStyle = y % 128 ? '#7a5636' : '#845c3d'; c.fillRect(0, y, 256, 64);
        for (let i = 0; i < 24; i++) {
          const a = y + rnd() * 64;
          c.strokeStyle = i % 2 ? '#e5ac6430' : '#3b210f32'; c.lineWidth = rnd() * 2;
          c.beginPath(); c.moveTo(0, a); c.bezierCurveTo(100, a + rnd() * 14, 144, a - rnd() * 13, 256, a); c.stroke();
        }
        const x = (y * 1.5) % 256;
        c.fillStyle = '#492a1a'; c.fillRect(x, y, 2, 64); c.fillRect(0, y, 256, 2);
        c.fillStyle = '#c08851'; c.fillRect(x + 2, y, 1, 64); c.fillRect(0, y + 2, 256, 1);
      }
    }, [8, 12]) });
    const { x, z, w, d } = MAP.room;
    add(new T.Mesh(BX(w, .4, d), wood), x, -.2, z, room).castShadow = false;
    for (const side of [-1, 1]) {
      const wx = x + side * (w + 1) / 2, wz = z + side * (d + 1) / 2;
      G.col.box({ x, z: wz, w: w + 2, d: 1, h: 52 });
      G.col.box({ x: wx, z, w: 1, d, h: 52 });
      for (const [y, h, color] of [[8, 16, 0x7fb4bd], [16, .45, 0xba874e], [34.2, 36, 0xe6ca9b], [.5, 1, 0x724429]]) {
        const depth = h <= 1 ? 1.12 : 1;
        box(x, y, wz, w + 2, h, depth, color);
        box(wx, y, z, depth, h, d, color);
      }
    }
    const back = z - d / 2;
    // うしろの出窓。ガラスを空色にして、両側にひだとタッセル。
    for (const cx of [-6, 54]) {
      box(cx, 27, back + .25, 32, 21, .6, 0x855334);
      box(cx, 27, back + .6, 30, 19, .2, 0x7ac3e2);
      box(cx, 27, back + .9, .7, 20, .5, 0xd3a862);
      for (const y of [17, 27, 37]) box(cx, y, back + .9, 31, .68, .5, 0xd3a862);
      box(cx, 38.5, back + 1, 39, .6, .6, 0x674329);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          box(cx + side * (11 + i * 1.5), 26.5, back + 1.5 + .5 * (i % 2),
            1.7, 23 - i % 2, 1, i % 2 ? 0x387780 : 0x52a79b);
        }
        box(cx + side * 14, 23, back + 2.25, 7.9, 1.1, .6, 0xe4a446);
      }
    }
    for (const [cx, cz, yaw] of [[24, back + .8, 0], [61, z + d / 2 - .7, PI]]) {
      sheet(G, print, 192, 448, 16, 16, .2, cx, 24, cz, yaw, room);
      for (const side of [-1, 1]) box(cx + side * 6, 32, cz, 2, 1.5, .3, 0xcc9354);
    }
    finish();
  }

  function floorMaterials(G, tex) {
    const { M } = G.util;
    const colors = [0xd33a2c, 0x2e63b8, 0xf2c230, 0x2f9a57];
    const blocks = M(0xffffff, { map: tex(128, 128, c => {
      c.fillStyle = '#faf2e6'; c.fillRect(0, 0, 128, 128);
      c.strokeStyle = '#baaa9b'; c.lineWidth = 6; c.strokeRect(0, 0, 128, 128);
      c.strokeStyle = '#ffeac9'; c.lineWidth = 3; c.strokeRect(9, 9, 110, 110);
      star(c, 64, 64, 34, '#d4c2af');
    }) });
    // 道路マット。広場の十字路とバス通りに横断歩道を描く。
    const road = M(0xffffff, { map: tex(256, 256, c => {
      c.fillStyle = '#58957c'; c.fillRect(0, 0, 256, 256);
      c.strokeStyle = '#edbb62'; c.lineWidth = 6; c.strokeRect(0, 0, 256, 256);
      c.beginPath(); c.rect(53, 52, 155, 142);
      c.moveTo(0, 148); c.lineTo(256, 148);
      c.moveTo(136, 0); c.lineTo(136, 256);
      for (const [width, color] of [[34, '#cca477'], [29, '#49566a'], [2, '#f4cd77']]) {
        if (width === 2) c.setLineDash([7, 6]);
        c.lineWidth = width; c.strokeStyle = color; c.stroke();
      }
      c.fillStyle = '#e9d6a3';
      for (let i = -2; i <= 2; i++) {
        c.fillRect(158, 147 + 5*i, 9, 3);
        c.fillRect(135 + 5*i, 119, 3, 9);
        c.fillRect(78, 147 + 5*i, 9, 3);
      }
    }) });
    // 伏せた本の小口。背から左右に開く紙の束と、真ん中の折り目の影。
    const pages = M(0xffffff, { map: tex(256, 256, c => {
      c.fillStyle = '#ffe9b6'; c.fillRect(0, 0, 256, 256);
      for (const side of [-1,1]) {
        for (let j = 1; j <= 14; j++) {
          const x = side * j * 9;
          c.beginPath(); c.moveTo(128, 0);
          c.quadraticCurveTo(128 + x*.38, 163, 128 + x, 256);
          c.strokeStyle = j % 3 ? '#e7bf89' : '#bc8049';
          c.lineWidth = j % 3 ? 1 : 2; c.stroke();
        }
      }
      c.fillStyle = '#92532e'; c.beginPath(); c.moveTo(128, 0);
      c.quadraticCurveTo(126, 180, 96, 256); c.lineTo(160, 256);
      c.quadraticCurveTo(130, 180, 128, 0); c.fill();
    }) });
    return { colors, blocks, road, pages };
  }

  function terrain(G, group, plan, materials) {
    const { box, plain, finish } = boxes(G, group);
    // 地形の箱はすべて見た目と当たりを対にして置く。
    function solid(x, z, w, d, h, color, mat = plain, y0 = 0, ledge = false) {
      box(x, (h + y0) / 2, z, w, h - y0, d, color, 0, mat, Math.max(w, d, h - y0) > 1);
      plan.box(G, { x, z, w, d, h, y0, ledge });
    }
    return { box, plain, finish, solid };
  }

  // 狭くて見えにくい すき間に置く、段ボール箱・本・板（数字は MAP.plugs）。まとめて1回で描く
  function buildPlugs(G) {
    const group = new G.THREE.Group(); group.name = 'plugs'; G.solo.root.add(group);
    const { box, finish } = boxes(G, group), rnd = random(77), solid = (x,z,w,d,h,c,y0 = 0) => { box(x,(h+y0)/2,z,w,h-y0,d,c); WORLD.box(G,{ x, z, w, d, h, y0 }); },   // 影は落とさない（すき間なので見えない）
      card = [0xc99a62,0xbd8b52,0xd2a771,0xb98a52], covers = [0xc4473d,0x2f6db5,0xe0a92e,0x3a8f5c];
    for (const [kind,x0,x1,z0,z1,h] of MAP.plugs) {
      const w = x1-x0, d = z1-z0, x = (x0+x1)/2, z = (z0+z1)/2;
      if (kind==='wood') { solid(x,z,w,d,h,0x774429); continue; }
      if (kind==='book') { const n = Math.max(2,Math.round(h/.9)), t = h/n; WORLD.box(G,{ x, z, w, d, h });   // 当たりは1つ
        for (let i=0; i<n; i++) { const c = covers[(i+Math.round(x0))&3], k = i%2 ? .12 : 0; for (const y of [t*i+.06,t*(i+1)-.06]) box(x,y,z,w-k,.12,d-k,c); box(x,t*(i+.5),z,w-k-.24,t-.24,d-k-.24,0xefe0bd); box(x-(w-k)/2+.08,t*(i+.5),z,.16,t-.24,d-k,c); } continue; }
      // 段ボール箱：長い方を 4.5m くらいずつ・高さは 4m くらいずつに分けて積む。上はガムテープ
      const long = w>=d, n = Math.max(1,Math.round((long ? w : d)/4)), m = Math.max(1,Math.round(h/3.6)); let at = 0;
      const cuts = [...Array(n)].map(() => .8+rnd()*.4), sum = cuts.reduce((a,b) => a+b,0);
      for (let i=0; i<n; i++) { const l = cuts[i]/sum*(long ? w : d), u = at+l/2; at += l; const bx = long ? x0+u : x, bz = long ? z : z0+u, bw = long ? l : w, bd = long ? d : l;
        for (let j=0; j<m; j++) { const y0 = h*j/m, y1 = h*(j+1)/m, c = card[(i+j*2+Math.floor(rnd()*2))&3]; solid(bx,bz,bw,bd,y1,c,y0);
          const tw = Math.min(bw,bd)*.22, y = (y0+y1)/2; if (long) box(bx,y,bz,tw,y1-y0+.03,bd+.03,0xe8cf9b); else box(bx,y,bz,bw+.03,y1-y0+.03,tw,0xe8cf9b); } }
    }
    finish(); return group;
  }

  // 物の中心からの距離 u,v を回して置く。形と当たりの向きは共通。
  // 地区をまたいでも箱・車輪・えんぴつの先など同じ形はまとめて描く。
  function buildFloor(G, { colors, blocks, road, pages }) {
    const group = FLOOR.group(G, 'floor'), T = G.THREE;
    group.userData.districts = MAP.districts;
    const wide = Math.cos(PI/8), narrow = Math.sin(PI/8), diagonal = wide/Math.SQRT2;
    const cubes = boxes(G, group), round = boxes(G, group, noBase(new T.CylinderGeometry(.5,.5,1,8).rotateY(PI/8)));
    const wheels = boxes(G, group, noBase(new T.CylinderGeometry(.5,.5,1,8).rotateZ(PI/2)));   // 外がわの面だけ（右の車輪は半回転して置く）
    const roundLog = boxes(G, group, new T.CylinderGeometry(.5,.5,1,8).rotateY(PI/8).rotateX(PI/2).scale(1,1/wide,1));
    const tips = boxes(G, group, noBase(new T.CylinderGeometry(.3,.5,1,8).rotateY(PI/8)));
    // 切り口の座標がそのまま模様の座標になるよう、0〜1 で作ってから中央に寄せる。
    const ridge = boxes(G, group, cut(T, [[0,0],[.5,1],[1,0]], 1).translate(-.5,0,0).rotateY(PI/2));
    // 八角形の内側に、縦長・横長・正方形の3つを重ねる。直径に対する幅と厚みの比。
    const octagon = [[wide,narrow],[narrow,wide],[diagonal,diagonal]];
    const [mx,mz,mw,md] = MAP.districts.town.mat;
    cubes.box(mx,.018,mz,mw,.035,md,0xffffff,0,road);
    const gold = 0xf4b637, dark = 0x283858, glass = 0x5698ad, paper = 0xe1bd83;
    for (const district of Object.values(MAP.districts)) district.items.forEach(build);
    for (const batch of [cubes,round,wheels,roundLog,tips,ridge]) batch.finish();
    return group;

    function build([kind,x,z,w,d,h,angle = 0,cover], i) {
      const yaw = angle * PI/180, c = Math.cos(yaw), s = Math.sin(yaw);
      const ink = colors[i%4], trim = colors[(i+1)%4], ledge = h >= 2.4 && h <= 3.2;
      const X = (u,v) => x + c*u + s*v, Z = (u,v) => z + c*v - s*u;
      function part(u,v,y,a,b,t,color, mat, shape = cubes, tilt = 0, shadow = false) {
        shape.box(X(u,v), y, Z(u,v), a,t,b, color, yaw, mat, shadow, tilt);
      }
      function collider(u,v,low,high,a,b) {
        FLOOR.box(G, { x:X(u,v), z:Z(u,v), w:a, d:b, y0:low, h:high, yaw, ledge:ledge && high === h });
      }
      function solid(u,v,low,high,a,b,color,mat,shape) {
        const mid = (low+high)/2, height = high-low;
        part(u,v,mid,a,b,height,color,mat,shape,0,Math.max(a,b,height)>1);
        if (shape === roundLog) {
          for (const [p,q] of octagon) {
            const half = height*q/(2*wide);
            collider(u,v,mid-half,mid+half,a*p,b);
          }
        } else if (shape === round) {
          for (const [p,q] of octagon) collider(u,v,low,high,a*p,b*q);
        } else collider(u,v,low,high,a,b);
      }
      switch (kind) {
        case '家': case 'ビル': {
          const tower = kind === 'ビル', n = tower ? 3 : 1;
          solid(0,0,0,h,w,d,tower ? 0x2a6796 : [0xcf6338,0xf0ad43,0x499f94][i%3]);
          for (let j = 0; j < n; j++) {
            const y = h*(j+.55)/n;
            part(0,0,y,w+.05,d*.65,h*.31/n,glass);
            for (const side of [-1,1]) part(side*w*.29,0,y,w*.2,d+.05,h*.31/n,0xffcf76);
          }
          part(0,d/2,.32*h/n,w*.24,.1,.64*h/n,dark);
          part(0,0,h-.17,w+.32,d+.32,.37,tower ? gold : dark);
          if (tower) {
            part(0,0,h-.92,2,d+.12,1.6,gold,blocks);
            part(0,0,h+.055,3,3,.06,trim,blocks);
          }
          break;
        }
        case '信号':
          solid(0,0,0,h-1.65,w*.55,d*.55,dark);
          solid(0,0,h-1.65,h,w,d,0x293348);
          for (let j = 0; j < 3; j++) part(0,d/2,h-.33-j*.5,.38,.1,.38,[0x92392b,gold,0x43bf72][j]);
          break;
        case 'バス': case '車': case 'ダンプ': {
          const bus = kind === 'バス', dump = kind === 'ダンプ';
          const paint = dump ? gold : bus ? 0xdf5838 : ink, r = h*.21;
          solid(0,0,0,h*.53,w,d,paint);
          const len = d*(bus ? .98 : dump ? .4 : .61), v = dump ? d*.3 : 0;
          solid(0,v,h*.53,h,w-.18,len,glass);
          part(0,v,h-.09,w+.06,len+.06,.22,paint);
          for (let j = -1; j <= 1; j++) part(0,v+len*.45*j,h*.75,w,.14,.44*h,paint);
          if (dump) {
            solid(0,-d*.21,h*.53,h*.92,w,d*.58,0xeb7028);
            part(0,-d*.21,h*.92,w*.85,d*.48,.04,dark);
          }
          for (const side of [-1,1]) {
            part(side*w*.31,d/2,h*.37,w*.2,.08,.14*h,0xffd579);
            for (const b of [-.31,.31]) {
              for (const [u,a,q,color] of [[w/2,.42,2*r,dark],[w/2+.22,.06,r,paper]]) wheels.box(X(side*u,d*b),r,Z(side*u,d*b),a,q,q,color,yaw+(side>0 ? PI : 0));
            }
          }
          break;
        }
        case '木': {
          const tree = MAP.districts.grove.tree;
          const trunk = G.util.clamp(w*tree.trunkRatio,tree.minTrunk,tree.maxTrunk);
          const base = ledge ? tree.clearance : Math.max(tree.tallClearance,h*.38);
          const layers = h > 6 ? 4 : 3, t = (h-base)/layers;
          const green = i%2 ? [0x137056,0x219659,0x50b84c,0x97ce44] : [0x246b3e,0x479940,0x82bc36,0xacd94e];
          solid(0,0,0,base,trunk,trunk,0xaa612e);
          for (let j = 0; j < layers; j++) {
            const scale = 1-(1-tree.topRatio)*j/(layers-1);
            const a = w*scale, b = d*scale, y = base+t*j;
            part(0,0,y+t/2,a,b,t,green[j],blocks,cubes,0,Math.max(a,b)>1);
            // 幹の上に乗っても葉に埋まらないよう、どの木も各段を同じ形でふさぐ。
            FLOOR.box(G, { x,z,w:a,d:b,y0:y,h:y+t,yaw,ledge });
          }
          break;
        }
        case '柱':
          solid(0,0,0,h*.38,w-.36,d-.36,0x98562e);
          solid(0,0,h*.38,h,w,d,[0x218273,0x479940,0x79a936,0x217057][i%4],blocks);
          part(0,0,h*.38+.11,w+.08,d+.08,.22,0x206252);
          break;
        case '倒木':
          solid(0,0,0,h,w,d,0xb77436,blocks);
          part(0,0,h*.5,w+.05,d*.68,h*.68,0xd49953);
          break;
        case '切株':
          solid(0,0,0,h,w,d,0x9f532c,undefined,round);
          for (let j = 0; j < 3; j++) part(0,0,h+.02*j,w*(.89-.23*j),d*(.89-.23*j),.035,
            j === 1 ? 0xb57239 : paper,undefined,round);
          break;
        case '本': case '見開き': {
          const open = kind === '見開き', n = open ? 1 : Math.max(1, Math.round(h/1.25));
          const jackets = [0x8a2a1e,0x245486,0x26715d,0x90365b];
          for (let j = 0; j < n; j++) {
            const t = h/n, y = (j+.5)*t, a = w-.12*(j%3);
            solid(0,0,j*t,j === n-1 ? h : (j+1)*t,a,d,jackets[(i+j)%4]);
            part(0,.09,y,a+.04,d-.12,t*.69,paper);
            part(0,-d/2,y,a*.42,.06,t*.18,gold);
            if (open) {
              for (const side of [-1,1]) {
                part(side*w/4,0,h,a*.47,d-.24,.08,paper);
                part(side*w/4,0,h+.05,2.2,2.2,.04,side > 0 ? ink : trim,blocks);
              }
            }
          }
          break;
        }
        case '山': {
          // 伏せた本。小口まで紙が詰まった三角柱の上に、左右の表紙を沿わせる。
          part(0,0,0,w,d,h,0xffffff,pages,ridge,0,true);
          part(0,0,h-.08,w+.26,.64,.5,cover);
          for (const a of [-.39,.39]) part(w*a,0,h-.08,.26,.69,.54,gold);
          for (const side of [-1,1]) {
            const v = side*d/4, slope = side*Math.atan2(h,d/2);
            G.col.ramp({ x:FLOOR.X(X(0,v)), z:FLOOR.Z(Z(0,v)), w:w*FLOOR.sx, d:d/2*FLOOR.sz,
              yaw, h:side < 0 ? 0 : h, h1:side < 0 ? h : 0 });
            const b = Math.hypot(h,d/2);
            part(0,v,h/2,w+.22,b,.34,cover,undefined,cubes,slope);
            part(0,v,h/2,w*.52,b*.55,.37,0xffcf51,blocks,cubes,slope);
            for (const a of [-.39,.39]) part(w*a,v,h/2,.14,b,.38,gold,undefined,cubes,slope);
          }
          break;
        }
        case '箱':
          solid(0,0,0,h,w,d,[0x285589,0x287f78,0x914b85][i%3]);
          part(0,0,h*.75,w+.06,d+.06,h*.45,gold);
          part(0,0,h*.74,w*.36,d+.1,h*.37,ink,blocks);
          for (let j = 0; j < 7; j++) {
            const a = w*(j-3)/8;
            part(a,0,h*.29,w*.1,d+.08,h*.35,colors[j%4]);
            part(a,0,h,w*.1,d*.85,.06,colors[j%4]);
          }
          break;
        case 'クレヨン': case '色鉛筆': {
          const wax = kind === 'クレヨン', n = wax ? 1 : Math.round(w/d);
          for (let j = 0; j < n; j++) {
            const a = w/n, u = a*(j-(n-1)/2), paint = wax ? 0xd94a78 : colors[(i+j)%4];
            // 軸より細い先に合わせて縁を内側に取る。隣の先とのすき間は足場の許容幅（両側で0.3m）以内。
            part(u,0,h*.4,a,d,h*.8,paint,undefined,round,0,true);
            part(u,0,h*.9,a,d,h*.2,wax ? paint : paper,undefined,tips);
            part(u,0,h*.96,a*.75,d*.75,h*.1,paint,undefined,tips);
            for (const [p,q] of octagon) {
              if (wax) {
                collider(u,0,0,h*.8,a*p,d*q);
                collider(u,0,h*.8,h,a*p*.78,d*q*.78);
              } else collider(u,0,0,h,a*p*.93,d*q*.86);
            }
            for (const y of [.16,.72]) part(u,0,h*y,a+.07,d+.07,.13,dark,undefined,round);
            if (wax) part(u,0,h*.44,a+.05,d+.05,h*.46,0xf08188,blocks,round);
          }
          break;
        }
        case '画用紙':
          solid(0,0,0,h,w,d,paper,undefined,roundLog);
          part(0,0,h/2,w+.04,d*.27,h+.04,trim,undefined,roundLog);
          part(0,0,h/2,w*.6,d+.05,h*.6,0x975031,undefined,roundLog);
          break;
        case 'ブロック': {
          const n = Math.round(h/1.5), studs = Math.round(d/1.6);
          for (let j = 0; j < n; j++) solid(0,0,h*j/n,h*(j+1)/n,w,d,colors[(i+j)%4]);
          for (const u of [-.24,.24]) for (let j = 0; j < studs; j++) {
            part(w*u,d*((j+.5)/studs-.5),h,.84,.84,.32,colors[(i+n-1)%4],undefined,round);
          }
          break;
        }
        case 'クレーン':
          solid(0,0,0,1.4,w,d,dark);
          solid(0,0,1.4,h-2,1.6,1.6,gold);
          for (let j = 0; j < 4; j++) {
            part(0,0,2.1+j*1.4,1.65,1.96,.26,dark,undefined,cubes,j%2 ? -.76 : .76);
          }
          solid(0,.38,h-2,h-1,2.1,2.45,glass);
          solid(0,1.9,h-1,h,1.6,10,gold);
          solid(0,-2.3,h-2.4,h-1,1.8,1.55,0x40526a);
          for (let j = 0; j < 9; j++) part(0,j-2,h-.5,1.66,1.18,.19,dark,undefined,cubes,j%2 ? -.76 : .76);
          solid(0,6.2,4.6,h-1,.09,.09,dark);
          solid(0,6.2,3.8,4.6,.65,.78,gold);
          part(0,6.2,3.58,.22,.2,.49,dark);
          part(0,6.4,3.42,.22,.58,.18,dark);
          break;
      }
    }
  }

  // 棚と西の道で共用。金色のはしごは登り口、みどりの山形は次の足場を指す。
  function climbingTools(G, group, layout, materials) {
    const kit = terrain(G, group, layout, materials), { box, plain } = kit;
    // climb：登れる当たりだけ（あとから下りてくる はしごは、形を先に作って、下りきってから当たりを足す）
    function climb(x, z, low, high, west = true) {
      G.col.ladder({ x: layout.X(x) + (west ? .1 : 0), z: layout.Z(z) - (west ? 0 : .1),
        w: 2 * (west ? layout.sz : layout.sx), y0: low, h: high, yaw: west ? -PI / 2 : 0 });
    }
    function ladder(x, z, low, high, west = true, hung = false) {
      const yaw = west ? -PI / 2 : 0;
      if (!hung) climb(x, z, low, high, west);
      function bar(u, y, w, h) {
        box(x + (west ? .15 : u), y, z + (west ? u : -.15), w, h, .16, 0xf5bd43, yaw);
      }
      for (const u of [-1,1]) bar(u, (low + high) / 2, .16, high - low);
      for (let y = low + .35; y < high; y += .55) bar(0, y, 2, .13);
    }
    function arrow(x, y, z, yaw = 0) {
      for (const s of [-1,1]) box(x + s*.32*Math.cos(yaw), y+.025, z - s*.32*Math.sin(yaw),
        .23, .04, 1.12, 0x5fffd2, yaw - s*.68);
    }
    // 表紙と裏表紙、背の帯、紙の束で1冊。足場になる外寸がそのまま当たり。
    function book(x, z, w, d, low, high, color, ledge = false) {
      const t = high - low, y = (low + high) / 2;
      layout.box(G, { x, z, w, d, y0: low, h: high, ledge });
      box(x, y, z, w-.12, t-.2, d-.1, 0xe2bf88, 0, plain, true);
      for (const h of [low+.06, high-.06]) box(x,h,z,w,.12,d,color);
      box(x-w/2+.08,y,z,.16,t,d,color);
      for (const sign of [-1,1]) box(x+w/2-.05,y,z+sign*d*.32,.08,t,.12,color);
    }
    return { ...kit, ladder, climb, arrow, book };
  }

  function buildWest(G, materials) {
    const { colors, blocks } = materials, { cubby, west, displays: [a,b] } = MAP, porch = new G.THREE.Group();
    const group = new G.THREE.Group();
    group.name = 'west'; porch.name = 'doll-porch'; G.solo.root.add(group,porch);
    const { box, solid, finish, ladder, arrow, book, plain } = climbingTools(G, group, WORLD, materials);
    for (const [i, area] of [a,b].entries()) {
      const { x, z, w, h, d } = area, face = x + w / 2, rows = 4, cols = 2;
      solid(x, z, w, d, h, 0x854a31);
      for (let j = 0; j < rows; j++) for (let k = 0; k < cols; k++) {
        const v = z + ((k + .5) / cols - .5) * d, y = (j + .5) * h / rows;
        const color = colors[(j + k + i + 1) % 4];
        box(face, y, v, .16, h / rows - .6, d / cols - .6, 0x412d3c);
        for (const side of [-1, 1]) box(face + .13, y - .45, v + side, .14, 2.4, 1.9, side < 0 ? color : 0xe69936, 0, blocks);
      }
    }
    const start = cubby.z + cubby.d/2, end = a.z - a.d/2, seam = b.z - b.d/2;
    ladder(a.x,end,cubby.h,a.h,false);
    for (let i = 0; i < west.books.length; i++) {
      const d = (west.books.length-i)*west.depth;
      book(a.x,seam-d/2,a.w*.75,d,i ? west.books[i-1] : a.h,west.books[i],i ? 0x216455 : 0x234d81);
    }
    const chest = buildChest(G,group,WORLD,west.chest,b.h);
    finish();
    const { corner:c, thick } = west, edge = b.x+b.w/2, { cogs } = MAP.tower;
    // z の辺を軸に倒す板（dir：-1＝北へ・1＝南へ）。立てた板も倒した板も、厚みを含めて当たりを合わせる。
    function plank(parent,name,x,y,z,w,d,dir,arrows,when,shadow = true) {
      const base = new G.THREE.Group(), pivot = new G.THREE.Group(), kit = climbingTools(G,pivot,WORLD,materials);
      base.position.set(x,y,z); base.rotation.y = dir>0 ? PI : 0; parent.add(base);
      pivot.name = name; pivot.rotation.x = PI/2; base.add(pivot);
      // 金具は、木の端から少し引っこめる（同じ面に重なると ちらつく）
      kit.box(0,-thick/2,-d/2,w,thick,d,0xa66035,0,kit.plain,shadow);
      for (const s of [-1,1]) {
        kit.box(s*(w/2-.24),0,-d/2,.24,.05,d-.03,0xffbc38);
        // 立っている間に見える裏面にも、ちょうつがいと金の縁を付ける。
        kit.box(0,-thick,-d/2+s*(d/2-.2),w-.03,.06,.23,0xffbc38);
        const u = s*w*.33;
        kit.box(u,-thick,-d/2,.48,.08,d-.03,0x294960);
        for (const v of [-.45,.45-d]) kit.box(u,-thick-.05,v,.21,.05,.21,0xffbc38);
      }
      for (const [u,v,yaw] of arrows) kit.arrow(u,0,v,yaw);
      kit.finish();
      // see：立てた板のそばでカメラが寄らない（かくれる時は本体が透かす）
      const stop = G.col.box({x,z:z+dir*thick/2,w,d:thick,y0:y,h:y+d,see:true});
      return { pivot,stop,when,floor:{x,z:z+dir*d/2,w,d,y0:y-thick,h:y} };
    }
    const boards = [
      plank(porch,'doll-board',a.x,cubby.h,start,west.board,end-start,1,[[0,(start-end)/2,PI]],west.open.roof,false),
      plank(group,'west-corner',(edge+c.x)/2,c.h,c.z,c.x-edge,c.d,-1,[-2,0,2].map(u => [u,-c.d/2,PI/2]),west.open.corner),
    ];
    // 屋上のふちに巻いてある はしご。下りるときは、巻いた分がほどけながら床へ落ちる。
    const lx = cubby.x+cubby.w/2+.42, hang = new G.THREE.Group(), roll = new G.THREE.Group(), hung = climbingTools(G,hang,WORLD,materials), coil = boxes(G,roll);
    hang.name = 'doll-ladder'; hang.position.y = cubby.h; hung.ladder(lx,west.ladderZ,-cubby.h,0,true,true); hung.finish();
    for (let i=0; i<9; i++) { const t = i*PI*2/9, m = i%3 ? .34 : .2; coil.box(Math.cos(t)*m,Math.sin(t)*m,0,.13,.13,1.9,i%3 ? 0xf5bd43 : 0xd99a26); }
    for (const s of [-1,1]) for (let i=0; i<4; i++) coil.box(0,0,s,.86-.13*i,.36+.17*i,.15,0xf5bd43);
    coil.finish(); roll.name = 'doll-ladder-roll'; porch.add(hang,roll);
    function unroll(k) { hang.visible = k>0; hang.scale.y = Math.max(.045,k); roll.visible = k<1; roll.position.set(lx+.5,cubby.h-.4-(cubby.h-.75)*k,west.ladderZ); roll.rotation.z = -k*22; roll.scale.x = roll.scale.y = 1-.55*k; }
    unroll(0);
    const [roof,link] = boards; let since, wonAt, climbs = false;
    const part1 = (o,from) => Math.min(1,Math.max(0,(G.clock-from-o.at)/o.len));
    // クリアしたごほうび：道が開く所を見せる短いムービー（ほかのムービーの途中などで始められなければ、開くだけ）
    function open() {
      if (since!==undefined) return; since = G.clock; if (!firstTime('west')) { G.fx.place('みちが ひらいた！','やねの さきへ すすめる'); return; }
      if (!G.player.alive || !G.cine.start({ face:{ x:a.x, z:end } })) return;
      G.cine.shot({ from:{ x:-31,y:17.6,z:-8.5 }, to:{ x:-32.2,y:17,z:-6.5 }, look:{ x:-39.6,y:cubby.h+.4,z:start-2 }, lookTo:{ x:-40.2,y:cubby.h+1.3,z:start }, t:1.6 });
      G.cine.shot({ from:{ x:-27,y:29,z:14 }, to:{ x:-28.5,y:28,z:16.5 }, look:{ x:-41,y:19,z:20 }, lookTo:{ x:west.chest.x,y:b.h,z:west.chest.z-2 }, t:2 });
    }
    function update(p,won,climbed) {
      if (G.player.ground) chest.check(p);
      if (won && since===undefined) { if (wonAt===undefined) wonAt = G.clock; if (G.clock-wonAt>west.open.wait) open(); }
      if (since!==undefined) { roof.from = since; if (climbed && link.from===undefined) link.from = G.clock; }
      for (const board of boards) {
        if (board.ready || board.from===undefined) continue;
        const t = part1(board.when,board.from); if (!t) continue;
        if (board.stop) { G.col.remove(board.stop); board.stop = null; G.fx.sfx('throw',null,.7); }
        board.pivot.rotation.x = (1-t*t)*PI/2;
        if (t<1) continue;
        const f = board.floor;
        if (!board.down) { board.down = true; G.fx.sfx('bash',null,1); G.fx.shake(.2); for (const u of [-.4,0,.4]) G.fx.puff({ x:f.x+u*f.w, y:f.h, z:f.z },0xfff3e6,6); }
        // 倒れる途中に飛び降りて板を横切ったときだけ、体が抜けるまでその板の当たりを待つ。
        if (p.y<f.h-.4 && p.y+1.6>f.y0 && Math.abs(p.x-f.x)<f.w/2+.5 && Math.abs(p.z-f.z)<f.d/2+.5) continue;
        G.col.box(f); board.ready = true;
      }
      if (since!==undefined && !climbs) { const t = part1(west.open.ladder,since); unroll(t*t); if (t===1) { climbs = true; hung.climb(lx,west.ladderZ,0,cubby.h); G.fx.sfx('equip',null,.8); } }
      if (G.clock-link.from<west.open.say/2) return 'かえりみちが ひらいた！';
      if (G.clock-since<west.open.say) return 'うえの みちが ひらいた！';
      if (link.from===undefined && Math.abs(p.y-c.h)<2 && p.x>=edge-2 && p.x<=c.x+1 && p.z>=c.z-c.d-1 && p.z<=c.z+2.2) return climbed ? 'おにんぎょうの いえを クリアすると ひらく' : 'とうの はぐるままで のぼると ひらく';
    }
    group.userData.open = open;   // userData：テストから開ける
    return {group,porch,update};
  }

  // 板と左右の柵を一つの動く床にする。両端で乗り移る面は城壁・テラスと平行。
  function buildLift(G) {
    const { castle:[x,z], terrace:[u,v], size, rail, thick, board, leave, speed } = MAP.lift;
    const low = MAP.castle.wall, high = MAP.tower.h, travel = Math.hypot(u-x,v-z,high-low)/speed;
    // リフトがいない間も場所がわかるよう、両端を縁取る。乗れるのはテラスだけなので、城がわは赤と白。
    const dock = boxes(G,G.solo.root);
    for (const [a,b,y,dir,base,stripe] of [[x,z,low,1,0xc23b2b,0xfff2dc],[u,v,high,-1,0x176681,0xffbd25]]) {
      const edge = a + dir*(size/2+.3);
      dock.box(edge+dir*.25,y+.013,b,.48,.025,size,base);
      for (let i = -3; i<=3; i++) dock.box(edge+dir*.25,y+.032,b+i*.4,.38,.02,.18,stripe,-.35);
    }
    dock.finish();
    const mesh = new G.THREE.Group(), { box, finish } = boxes(G,mesh);
    mesh.name = 'high-lift';
    const parts = [{ w:size, d:size, h:thick }];
    box(0,thick/2,0,size,thick,size,0x176681,0,undefined,true);
    for (let i = -2; i <= 2; i++) box(i*size/5,thick,0,size/5-.04,.02,size-.3,0xcb8b49);
    for (const sign of [-1,1]) {
      const side = sign*(size/2-.1);
      parts.push({ z:side, w:size, d:.2, y0:thick, h:thick+rail });
      box(0,thick+rail-.09,side,size,.18,.2,0xffbd25);
      box(0,thick+rail/2,side,size,.12,.16,0x329898);
      for (const dx of [-1,0,1]) box(dx*(size/2-.1),thick+rail/2,side,.16,rail,.16,0x21938b);
    }
    finish();
    const lift = G.col.mover({ x:u,z:v,y:high-thick,parts,mesh });
    // k は 0 城壁 〜 1 テラス。もどる途中に城から跳び乗られたら引き返すので、城からテラスへは上がれない。
    let k = 1, go = 0, since = G.clock, now = G.clock;
    return function update(p) {
      const dt = G.clock-now; now = G.clock;
      const dx = Math.abs(p.x-x-(u-x)*k), dz = Math.abs(p.z-z-(v-z)*k), dy = p.y-low-(high-low)*k;
      const on = dx<size/2+.3 && dz<size/2+.3 && dy>-.5 && dy<2.5;
      if (go) {
        if (on) go = -1;
        k = G.util.clamp(k+go*dt/travel,0,1);
        if (k===0 || k===1) { go = 0; since = G.clock; }
      } else if (k===1) {
        if (!on) since = G.clock;
        else if (G.clock-since>=board) go = -1;
      } else {
        if (Math.hypot(dx,dz)<size/2+2.5 && Math.abs(dy)<3) since = G.clock;
        else if (G.clock-since>=leave) go = 1;
      }
      lift.set(x+(u-x)*k,low+(high-low)*k-thick,z+(v-z)*k,0);
      if (k>0 && Math.hypot(p.x-x,p.z-z)<4.5 && Math.abs(p.y-low)<.1) return 'リフトは うえから のる';
    };
  }

  // プレイテント（2026-12-31。前のらせんの跡地。部屋の北西のすみ）：6本の棒に しまの布をかけた、子どもの ひみつきち。うしろ半分は布の壁。中に宝箱
  function buildTent(G) {
    const T = G.THREE, { x, z, r, open, wall, eave, top, chest } = MAP.tent, group = new T.Group(); group.name = 'tent'; G.solo.root.add(group);
    const { box, finish, plain } = boxes(G,group), rods = boxes(G,group,noBase(new T.CylinderGeometry(.5,.5,1,6))), at = (a,k = r) => [x+Math.sin(a)*k,z+Math.cos(a)*k], N = 6, side = 2*r*Math.sin(PI/N), mid = r*Math.cos(PI/N);
    for (let i=0; i<N; i++) {
      const a = open+(i+.5)*2*PI/N, [u,v] = at(a); rods.box(u,eave/2+.1,v,.44,eave+.2,.44,0xe9b56a,0,rods.plain,true); G.col.box({ x:u, z:v, w:.3, d:.3, yaw:0, h:eave });
      if (!i) continue; const b = open+i*2*PI/N, [p,q] = at(b,mid); if (i===1 || i===N-1) continue;   // 入口の面と、その両どなりは開いている
      G.col.box({ x:p, z:q, w:side-.3, d:.24, yaw:b, h:wall, see:true }); for (let k=0; k<4; k++) { const o = (k-1.5)*side/4.3; box(p+Math.cos(b)*o,wall/2,q-Math.sin(b)*o,side/4.3,wall,.16,k%2 ? 0xfff2dc : 0x3f9bd8,b,plain,true); } box(p,wall,q,side-.2,.14,.26,0xffcf35,b);
    }
    // 屋根：しまの円すい。当たりは3段の箱（カメラは寄らない）
    const g = new T.ConeGeometry(r*1.16,top-eave,N*2,1,true).rotateY(open+PI/(N*2)).toNonIndexed(), P = g.attributes.position, C = [], c = new T.Color(), v = new T.Vector3(); for (let i=0; i<P.count; i+=3) { v.set(0,0,0); for (let k=0; k<3; k++) v.add(new T.Vector3().fromBufferAttribute(P,i+k)); const n = Math.round((Math.atan2(v.x,v.z)-open)/(PI/N)*1+100); c.set(n%2 ? 0xe2574c : 0xfff2dc); for (let k=0; k<3; k++) C.push(c.r,c.g,c.b); }
    g.setAttribute('color',new T.Float32BufferAttribute(C,3)); g.computeVertexNormals(); part(G,group,'tent-roof',g,G.util.M(0xffffff,{ vertexColors:true, side:T.DoubleSide }),x,(top+eave)/2,z);
    for (const k of [0,1,2]) { const y0 = eave+(top-eave)*k/3, w = r*1.16*(1-(k+.5)/3)*1.5; G.col.box({ x, z, w, d:w, yaw:open, y0:k ? y0 : y0+.02, h:y0+(top-eave)/3, see:true }); }
    rods.box(x,top+.5,z,.16,1.4,.16,0xe9b56a); box(x+Math.sin(open+PI/2)*.5,top+.95,z+Math.cos(open+PI/2)*.5,1,.6,.05,0xffcf35,open); 
    // 敷物と、ならべた星のかざり
    box(x,.02,z,r*1.5,.04,r*1.5,0xf2b557,open); box(x,.045,z,r*1.32,.03,r*1.32,0x5aa7a0,open); for (const [k,color] of [[-1,0xe2574c],[1,0x58b368]]) { const [p,q] = at(open+PI+k*.75,r*.62); box(p,.3,q,1.3,.55,1.3,color,open+k*.5,plain,true); box(p,.6,q,1.05,.12,1.05,0xfff2dc,open+k*.5); G.col.box({ x:p, z:q, w:1.3, d:1.3, yaw:open+k*.5, h:.62 }); }
    rods.finish(); const [p,q] = at(open+PI,r*.5); buildChest(G,group,WORLD,{ ...chest, x:p, z:q, yaw:open-PI/2 },.06); finish();
    return group;
  }
  function buildSlider(G, materials) {
    const S = MAP.slider, T = G.THREE, h = MAP.tower.h, { w, wall, rail } = S, [z0,z1] = S.deck, x = S.x;
    const group = new T.Group(); group.name = 'spiral'; G.solo.root.add(group);
    const { solid, box, plain, arrow, finish } = climbingTools(G,group,WORLD,materials);
    // 乗り場：テラスから のびる短い廊下。すべり台のふちまで手すり
    solid(x,(z0+z1)/2,w,z1-z0,h,0x17799c,plain,h-.4);
    for (const side of [-1,1]) { const u = x+side*(w/2+.1), a = side<0 ? z0 : 64.6; solid(u,(a+z1)/2,.2,z1-a,h+rail,0x368cb2,plain,h); box(u,h+rail-.07,(a+z1)/2,.24,.16,z1-a,0xf4b633); }
    for (let v = z0+1; v < z1; v += 2) arrow(x,h,v);
    const slide = G.col.slider({ pts:S.pts, w, wall, guide:true, gaps:S.gaps, seg:1.6 }), len = slide.len, pts = slide.pts, n = pts.length-1, at = d => slide.at(d);
    const body = slide.mesh(G.util.M(0x8fd8ff,{ transparent:true, opacity:.42, depthWrite:false })); body.name = 'spiral-slide'; body.castShadow = body.receiveShadow = false; group.add(body);
    // 点ごとの右向き（曲がる所は前後の間）
    const right = pts.map((q,i) => { const a = pts[Math.max(0,i-1)], b = pts[Math.min(n,i+1)], dx = b[0]-a[0], dz = b[2]-a[2], l = Math.hypot(dx,dz); return [dz/l,-dx/l]; });
    // 帯を1枚の形に：[左, 右, 高さ, 色（道の番号から）]。切れ目の所は張らない
    const P = [], C = [], I = [], c = new T.Color();
    const band = (u0,u1,y,color) => { for (let i=0; i<n; i++) { if (slide.hole(i)) continue; const k = P.length/3; for (const j of [i,i+1]) for (const u of [u0,u1]) { const q = pts[j], r = right[j]; P.push(q[0]+r[0]*u,q[1]+y,q[2]+r[1]*u); color(j,i); C.push(c.r,c.g,c.b); } I.push(k,k+2,k+1,k+1,k+2,k+3); } };
    const hw = w/2, hue = i => (i/26)%1;
    for (let k=0; k<5; k++) band(-hw+k*w/5,-hw+(k+1)*w/5,.02,(j,i) => c.setHSL((hue(j)+k*.045)%1,.78,(i%6<3 ? .66 : .6)));   // にじ色の床
    for (const s of [-1,1]) { band(s<0 ? -hw-.25 : hw,s<0 ? -hw : hw+.25,wall+.015,() => c.set(0xffcf35)); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(P,3)); geo.setAttribute('color',new T.Float32BufferAttribute(C,3)); geo.setIndex(I); geo.computeVertexNormals();
    const rainbow = part(G,group,'spiral-rim',geo,G.util.M(0xffffff,{ vertexColors:true, side:T.DoubleSide, roughness:.5 }),0,0,0); rainbow.receiveShadow = true;
    // 長い形を3つに分ける：画面に入っている所だけ描かれるように（点は共通・面の番号だけ分ける）
    for (const m of [body,rainbow]) {
      const g = m.geometry, pos = g.attributes.position, idx = g.index.array, sets = [[],[],[]], v = new T.Vector3();
      for (let i=0; i<idx.length; i+=3) sets[pos.getX(idx[i])>30 ? 2 : pos.getZ(idx[i])<40 ? 1 : 0].push(idx[i],idx[i+1],idx[i+2]);
      sets.forEach((set,k) => { if (!set.length) return; const q = k ? new T.BufferGeometry() : g; if (k) for (const n in g.attributes) q.setAttribute(n,g.attributes[n]); q.setIndex(set); const b = new T.Box3(); for (const i of set) b.expandByPoint(v.fromBufferAttribute(pos,i)); q.boundingBox = b; q.boundingSphere = b.getBoundingSphere(new T.Sphere()); if (k) { const o = new T.Mesh(q,m.material); o.name = m.name; o.castShadow = false; o.receiveShadow = m.receiveShadow; group.add(o); } });
    }
    // 切れ目の両はしと、始め・終わり：金のふちどり
    const yawAt = d => at(d).yaw; for (const d of [...S.gaps.flat().map((d,i) => slide.gaps[i>>1][i&1]),len-.1]) { const q = at(d), a = q.yaw; box(q.x,q.y+.03,q.z,w,.1,.45,0xffcf35,a); box(q.x,q.y-.2,q.z,w+.5,.3,.3,0xf28c28,a); }
    // 支え：えんぴつ（六角）。床の物をよけた所だけ
    const kit = boxes(G,group,noBase(new T.CylinderGeometry(.5,.5,1,6))), cone = boxes(G,group,new T.CylinderGeometry(.5,.14,1,6));
    for (const [d,color,u=0] of S.posts) { const g = at(d), y = g.y-.32-(u ? .3 : 0), q = { x:g.x+Math.cos(g.yaw)*u, z:g.z-Math.sin(g.yaw)*u }; if (u) box(g.x+Math.cos(g.yaw)*u*.6,y+.12,g.z-Math.sin(g.yaw)*u*.6,Math.abs(u)*.8+1.4,.3,.7,0xf28c28,g.yaw,plain,true); G.col.box({ x:q.x, z:q.z, w:1.1, d:1.1, h:y }); cone.box(q.x,.7,q.z,1.3,1.4,1.3,0xf0d2a0,0); kit.box(q.x,(1.4+y-.9)/2,q.z,1.3,y-.9-1.4,1.3,color,0,kit.plain,true); kit.box(q.x,y-.65,q.z,1.38,.5,1.38,0xc9d3dc,0); kit.box(q.x,y-.2,q.z,1.5,.4,1.5,0xf28ca0,0); }
    kit.finish(); cone.finish(); finish();
    // 金の輪：くぐると速くなって、銀貨
    const RING = hw-1.15, rm = new T.InstancedMesh(new T.TorusGeometry(1.2,.14,5,16),G.util.M(0xffd23a,{ emissive:0x6a4a00, roughness:.35 }),S.rings.length), o = new T.Object3D(); rm.name = 'spiral-rings'; group.add(rm); const passed = S.rings.map(() => -9);
    const ringAt = i => { const [d,side] = S.rings[i], g = at(d), off = side*RING, q = { x:g.x+Math.cos(g.yaw)*off, y:g.y, z:g.z-Math.sin(g.yaw)*off, yaw:g.yaw }, k = G.clock-passed[i], u = k<.5 ? 1+Math.sin(k/.5*PI)*.35 : 1; o.position.set(q.x,q.y+1.1,q.z); o.rotation.set(0,q.yaw,0); o.scale.setScalar(u); o.updateMatrix(); rm.setMatrixAt(i,o.matrix); }; S.rings.forEach((_,i) => ringAt(i));
    // コイン：列にそって。a は切れ目の上の弧
    for (const [a,b,lane,kind=0] of S.coins) { const m = Math.round((b-a)/2.1); for (let i=0; i<=m; i++) { const t = m ? i/m : 0, d = a+(b-a)*t, q = at(d), u = (lane==='w' ? Math.sin(t*PI*2.5) : lane==='a' ? 0 : lane)*(hw-.6), y = lane==='a' ? 1+4*1.7*t*(1-t) : .8; LOOT.coin(kind,q.x+Math.cos(q.yaw)*u,q.y+y,q.z-Math.sin(q.yaw)*u,{ ground:false, raise:0, tight:true }); } }
    let last = -1; group.userData.slider = { at, len, gaps:slide.gaps };   // テストから見る
    return { group, at, len, near(p,far) { return S.pts.some(q => Math.hypot(p.x-q[0],p.z-q[2])<=far); },
      update() {
        const r = G.player.rid, d = r ? r.d : -1; if (r && last>=0) S.rings.forEach(([v,side],i) => { if (last<v && d>=v && Math.abs(r.u-side*RING)<.75) { passed[i] = G.clock; r.boost = 1.1; G.loot.pay(10); G.fx.sfx('coin5',G.player); G.fx.sfx('dash',G.player,.7); const q = at(v); G.fx.sparks({ x:q.x+Math.cos(q.yaw)*side*RING, y:q.y+1.1, z:q.z-Math.sin(q.yaw)*side*RING },0xffe27a,16,6); } }); last = d;
        if (passed.some(t => G.clock-t<.7)) { S.rings.forEach((_,i) => ringAt(i)); rm.instanceMatrix.needsUpdate = true; }
        return r ? 'にじの すべり台！' : undefined;
      } };
  }

  // ベッドの下の ひみつきち（2026-12-31。前は茶色い壁だけだった）：クレヨンの落書き・色の電球・懐中電灯・クッションと本。近くにいるときだけ描く
  function denArt(G,toys,under,tex) {
    const T = G.THREE, { x,w,north,h } = under, W = 1024, H = 420, { box } = toys, east = x+w;
    const map = tex(W,H,c => {
      c.clearRect(0,0,W,H); c.lineCap = c.lineJoin = 'round';
      // クレヨン：同じ線を少しずらして3回かき、ざらっとさせる
      const pen = (color,wide,draw) => { c.strokeStyle = c.fillStyle = color; for (let i=0; i<3; i++) { c.globalAlpha = .55; c.lineWidth = wide*(1-.22*i); c.save(); c.translate(Math.sin(i*2.1)*1.6,Math.cos(i*1.7)*1.6); c.beginPath(); draw(c); c.stroke(); c.restore(); } c.globalAlpha = 1; };
      const line = (...p) => q => p.forEach(([u,v],i) => i ? q.lineTo(u,v) : q.moveTo(u,v)), ring = (u,v,r,k = 1) => q => { q.moveTo(u+r,v); q.ellipse(u,v,r,r*k,0,0,2*PI); };
      // ペンペン：まるい体・ツノ2本・くちばし・おなかの王冠
      const pen2 = (u,v,r,body) => { pen(body,7,ring(u,v,r,1.12)); pen('#ffd34d',7,line([u-r*.62,v-r*.95],[u-r*.95,v-r*1.75],[u-r*.2,v-r*1.12])); pen('#ffd34d',7,line([u+r*.62,v-r*.95],[u+r*.95,v-r*1.75],[u+r*.2,v-r*1.12])); for (const k of [-1,1]) pen('#ffffff',6,ring(u+k*r*.36,v-r*.35,3.5)); pen('#ff9c3a',6,line([u-r*.16,v-r*.12],[u,v+r*.1],[u+r*.16,v-r*.12],[u-r*.16,v-r*.12])); pen('#ffd34d',5,line([u-r*.3,v+r*.7],[u-r*.36,v+r*.38],[u-r*.12,v+r*.54],[u,v+r*.32],[u+r*.12,v+r*.54],[u+r*.36,v+r*.38],[u+r*.3,v+r*.7],[u-r*.3,v+r*.7])); pen('#ff9c3a',6,line([u-r*.5,v+r*1.3],[u-r*.3,v+r*1.12])); pen('#ff9c3a',6,line([u+r*.5,v+r*1.3],[u+r*.3,v+r*1.12])); };
      pen2(170,290,58,'#fff3dc'); pen2(300,316,42,'#9fdcff'); pen2(388,330,32,'#ffb3c8');
      pen('#ffe15a',8,ring(82,86,36)); for (let i=0; i<10; i++) { const a = i*PI/5; pen('#ffe15a',7,line([82+48*Math.cos(a),86+48*Math.sin(a)],[82+66*Math.cos(a),86+66*Math.sin(a)])); }
      // おしろ・ロケット・ほし
      pen('#ff8f6b',7,line([520,378],[520,268],[540,268],[540,286],[562,286],[562,268],[584,268],[584,286],[606,286],[606,268],[626,268],[626,378],[520,378])); pen('#7fe0a4',7,line([556,378],[556,340],[590,340],[590,378])); pen('#ff6b7d',7,line([573,266],[573,214],[610,228],[573,240]));
      pen('#8fd0ff',7,line([736,300],[736,200],[762,150],[788,200],[788,300],[736,300])); pen('#ff6b7d',7,line([736,262],[706,310],[736,300])); pen('#ff6b7d',7,line([788,262],[818,310],[788,300])); pen('#ffffff',6,ring(762,222,13)); for (const [u,l] of [[746,34],[762,54],[778,34]]) pen('#ffb03a',7,line([u,312],[u,312+l]));
      for (const [u,v,r,color] of [[440,84,24,'#ffe15a'],[660,120,18,'#9fdcff'],[880,96,26,'#ffb3c8'],[700,60,13,'#ffe15a'],[236,170,15,'#7fe0a4'],[850,214,16,'#ffe15a']]) pen(color,6,q => { for (let i=0; i<=10; i++) { const a = i*PI/5, s = i%2 ? r*.45 : r; q[i ? 'lineTo' : 'moveTo'](u+s*Math.sin(a),v-s*Math.cos(a)); } });
      c.textAlign = 'center'; c.font = '900 74px '+FONT; c.lineWidth = 3; for (const [i,t] of [...'ひみつきち'].entries()) { c.save(); c.translate(214+i*74,108+7*Math.sin(i*1.9)); c.rotate(.09*Math.sin(i*2.3)); c.fillStyle = ['#ffd34d','#ff9c9c','#8fe8b0','#9fdcff','#ffc2e0'][i]; c.fillText(t,0,0); c.restore(); }
      pen('#ffe15a',10,line([868,330],[976,330])); pen('#ffe15a',10,line([944,300],[978,330],[944,360]));   // 宝箱は右のおく
    });
    const art = new T.Mesh(new T.PlaneGeometry(w-.2,(w-.2)*H/W),new T.MeshBasicMaterial({ map, transparent:true, depthWrite:false, opacity:.92 })); art.name = 'den-art'; art.position.set(x+w/2,h/2+.02,north+.05); toys.group.add(art);
    // 色の電球のひも：北と西の壁の上
    const glow = new T.MeshBasicMaterial({ color:0xffffff }), COL = [0xffd75a,0xff7a6b,0x6be0a0,0x7cc4ff], wire = 0x20304a; let n = 0;
    const string = (ax,az,bx,bz,k) => { const L = Math.hypot(bx-ax,bz-az)/k, yaw = Math.atan2(-(bz-az),bx-ax); for (let i=0; i<k; i++) for (let j=0; j<3; j++) { const t = (i+(j+.5)/3)/k, s = Math.sin(PI*(j+.5)/3), y = h-.22-.36*s, u = ax+(bx-ax)*t, v = az+(bz-az)*t; box(u,y,v,L/3+.03,.035,.035,wire,yaw); box(u,y-.17,v,.2,.26,.2,COL[n++%4],.6,glow); } };
    string(x+.2,north+.16,east-.2,north+.16,5); string(x+.16,15.6,x+.16,north+.3,4);
    // 懐中電灯：床に置いて、宝箱の方を照らす
    const beam = new T.Mesh(new T.CylinderGeometry(1.5,.24,6.4,18,1,true).rotateZ(-PI/2).translate(3.2,0,0),new T.MeshBasicMaterial({ color:0xffe9a0, transparent:true, opacity:.13, depthWrite:false, side:T.DoubleSide, blending:T.AdditiveBlending })); beam.name = 'den-beam'; beam.position.set(63.35,.42,7); beam.rotation.set(0,-.02,.13); toys.group.add(beam);
    const pool = new T.Mesh(new T.CircleGeometry(1.7,24).rotateX(-PI/2).scale(1.55,1,.8),new T.MeshBasicMaterial({ color:0xffe08a, transparent:true, opacity:.16, depthWrite:false, blending:T.AdditiveBlending })); pool.position.set(70.2,.05,7.3); toys.group.add(pool);
    box(62.5,.36,7,1.3,.4,.4,0xe0503f,0,undefined,true,.1); box(63.2,.42,7,.3,.62,.62,0x2c3a5e,0,undefined,true,.1); box(63.36,.44,7,.06,.5,.5,0xfff3c0,0,glow,false,.1);
    // ついたてに貼った紙
    for (const [u,v,a,b,color,tilt] of [[69.6,1.9,1.1,1.4,0xfdf3d8,.06],[71.3,2.2,1.3,.95,0xffd98a,-.05],[72.9,1.7,1,1.3,0xbfe6ff,.04],[71.5,1,1.1,.8,0xffc2c8,.08]]) { box(u,v,12.03,a,b,.03,color,0,undefined,false,tilt); box(u,v+b/2,12.075,.36,.13,.05,0xc9a05a,0,undefined,false,tilt); for (let i=0; i<3; i++) box(u-.04*i,v+b*(.18-.2*i),12.055,a*(.66-.12*i),.05,.02,0x5b6a8c,0,undefined,false,tilt); }
    // クッション・積んだ本・開いたまんが
    box(70.2,.2,9.6,1.9,.4,1.7,0xd8505a,.3,undefined,true); box(70.2,.42,9.6,1.3,.12,1.1,0xf08a7a,.3); box(63,.2,10.6,1.8,.4,1.7,0x3f9fb0,-.35,undefined,true); box(63,.42,10.6,1.2,.12,1.1,0x7fd0cc,-.35);
    for (const [i,color] of [0x2f7f6a,0xe0a63a,0x365fae].entries()) { box(62.2+.06*i,.17+.32*i,13.6,1.5,.3,1.05,color,.18*i-.1,undefined,!i); box(62.26+.06*i,.17+.32*i,13.62,1.44,.2,1.09,0xf6ead0,.18*i-.1); }
    for (const k of [-1,1]) box(66.4+k*.44,.1,13.2,.86,.05,1.2,0xfdf6e4,0,undefined,false,k*.12); for (const [u,v,color] of [[-.44,-.3,0x9fd6ff],[-.44,.28,0xffd98a],[.44,-.02,0xffb6b0]]) box(66.4+u,.14,13.2+v,.62,.03,.44,color,0,undefined,false,Math.sign(u)*.12);
  }
  function buildHideouts(G,soldier,gear,gunner,rand,squads,outside,tex) {
    const T = G.THREE, { base,bed } = MAP, { under } = bed;
    function room(name,chest) {
      const group = new T.Group();
      group.name = name;
      G.solo.root.add(group);
      const kit = terrain(G,group,WORLD);
      return { group,...kit,chest:buildChest(G,group,WORLD,chest,0) };
    }
    const fort = room('base',base.chest), toys = room('under',under.chest);
    // 箱の机に電球とえんぴつ。壁には旗と、クレヨンで描いた家とお日さま。
    const { box } = fort;
    fort.solid(-3,-4,3,1.6,1.1,0xb98a52);
    box(-3,.55,-3.18,.46,1.09,.04,0xe0bb80);
    box(-3,1.11,-4,.46,.025,1.61,0xe0bb80);
    box(-4,1.18,-4,.56,.16,.56,0x374268);
    box(-4,1.48,-4,.15,.55,.15,0x36514e);
    const bulb = new T.Mesh(new T.SphereGeometry(.31,10,7),new T.MeshBasicMaterial({color:0xffde70}));
    bulb.position.set(-4,1.93,-4); fort.group.add(bulb);
    box(-2.34,1.18,-4,1.15,.14,.14,0x2f9a57,.18);
    box(2,1.75,8,.12,3.5,.12,0xd29552);
    box(2,2.79,7.02,.08,1.16,1.92,0x2367ad);
    for (const sign of [-1,1]) box(1.95,2.79,7.02,.04,.82,.14,0xffc233,0,undefined,false,sign*.8);
    for (const sign of [-1,1]) {
      box(3.46,1.7,base.z+sign*1.25,.06,2.63,.12,0x3ebcce);
      box(3.45,3.5,base.z+sign*.72,.07,.17,1.91,0xff943e,0,undefined,false,sign*.65);
    }
    for (let j=0; j<8; j++) box(3.46,4.4,-1.1,.05,.12,1.54,0xfbc233,0,undefined,false,j*PI/8);
    fort.finish();

    denArt(G,toys,under,tex);
    // 片方の靴下、転がったビー玉、ほこりと積み木。
    const sock = [66.6,9.2];
    toys.box(sock[0],.046,sock[1]+.75,.9,.09,1.85,0x328cac);
    toys.box(sock[0],.062,sock[1],1.9,.12,.75,0x328cac);
    toys.box(sock[0],.06,sock[1]+1.55,.94,.12,.32,0xffc247);
    toys.box(sock[0]+.89,.065,sock[1],.3,.13,.75,0xffc247);
    toys.box(73.6,.44,14.6,.88,.88,.88,0x297e8b,.25);
    toys.box(73.6,.91,14.6,.72,.1,.72,0xf5bd45,.25);
    const balls = boxes(G,toys.group,new T.SphereGeometry(.5,8,5));
    for (const [x,z,color] of [[70.4,15,0x53c998],[71,15.3,0xff9e22],[69.6,14,0x578dff]]) {
      balls.box(x,.19,z,.38,.38,.38,color);
      balls.box(x-.14,.29,z,.08,.08,.08,0xffedb9);
    }
    for (const [x,z] of [[61.8,6.2],[73.2,17.6]]) {
      for (let i=0; i<5; i++) balls.box(x+i*.18,.09,z+Math.sin(i)*.14,.38,.24,.4,0xa59788);
    }
    balls.finish(); toys.finish();

    // 見はりは近づいたときに一度だけ出す。離れると部屋と一緒に休み、倒した敵は戻さない。
    function guard(e,squad,room) {
      e.data.room = room;
      squad.push(e);
    }
    function update(p,exploring) {
      fort.group.visible = p.y<10.8 && p.x>=base.x-5 && p.x<=4 && p.z>=base.north-1 && p.z<=base.south+1;
      toys.group.visible = p.y<under.h && Math.abs(p.x-67)<13 && p.z>=under.north && p.z<=under.south+13;
      if (!exploring) return;
      if (fort.group.visible && !fort.visited) {
        fort.visited = true;
        for (const [x,z] of base.guards) guard(addDanboru(G,soldier,x,z,rand,squads.soldiers),squads.soldiers,fort.group);
      }
      if (toys.group.visible && !toys.visited) {
        toys.visited = true;
        guard(addDanboru(G,soldier,...under.soldier,rand,squads.soldiers),squads.soldiers,toys.group);
        guard(addKeshigomu(G,gunner,...under.gunner,rand,squads.gunners,0),squads.gunners,toys.group);
      }
    }
    const chests = [fort.chest,toys.chest,...outside];
    function check(p) {
      if (!G.player.ground) return;
      for (const chest of chests) {
        chest.check(p);
        if (G.clock<chest.until) return chest===toys.chest ? 'ひみつの たからばこ！' : 'たからばこを あけた！';
      }
    }
    return { update,check,add(chest) { chests.push(chest); } };
  }

  function bedLift(G) {
    const { x,z,size,rail,low,high,wait,speed } = MAP.bed.lift;
    const mesh = new G.THREE.Group(), { box,finish } = boxes(G,mesh);
    mesh.name = 'bed-lift';
    // 床の下まで続く箱にして、下りてくる板と側板のすき間に入れないようにする。
    const parts = [{ w:size,d:size,h:0,y0:-high }];
    box(0,-high/2,0,size,high,size,0x176681);
    for (let i=-2; i<=2; i++) box(i*size/5,0,0,size/5-.04,.02,size-.3,0xcb8b49);
    for (const side of [-1,1]) {
      const edge = side*(size/2-.1);
      parts.push({ z:edge,w:size,d:.2,y0:0,h:rail });
      box(0,rail-.09,edge,size,.18,.2,0xffbd25);
      box(0,rail/2,edge,size,.12,.16,0x329898);
      for (const dx of [-1,0,1]) box(dx*(size/2-.1),rail/2,edge,.16,rail,.16,0x21938b);
      for (let i=1; i<high; i+=2) {
        box(0,-i,side*size/2,size,.16,.05,0x329898);
        box(side*size/2,-i,0,.05,.16,size,0x329898);
      }
    }
    finish();
    const lift = G.col.mover({ x,z,y:low,parts,mesh });
    const start = G.clock, half = wait+(high-low)/speed;
    return function update() {
      const t = (G.clock-start)%(2*half);
      const y = low+speed*Math.max(0,Math.min(t-wait,half-wait,2*half-t));
      lift.set(x,y,z,0);
    };
  }

  function buildBed(G, materials) {
    const { x,z,h,under,pad,shelf } = MAP.bed;
    const layout = plan(MAP.bed, 0, 0, 29, 33), group = layout.group(G, 'bed');
    const { box, solid, plain, finish } = terrain(G, group, layout, materials);
    const wood = 0x876047, dark = 0x6a4434;
    solid(-14,0,1,33,h+1,wood);
    solid(14,0,1,33,h+4,wood);
    for (const side of [-1, 1]) {
      const top = side < 0 ? h + 1 : h + 4;
      box(side * 14, top - .41, 0, 1.15, .8, 33.1, 0xc18248);
      for (let i = -4; i <= 4; i++) box(side * 14.5, top * .55, i * 3.4, .16, top * .58, 1.8, 0xad7648);
    }
    // 下の部屋。北と東は詰めて、南の面を大きく開ける。天井は布団のすぐ下まで上げて、カメラが下がれるようにする。
    const { door, clear, screen } = under, front = 16.4, north = under.north-z, east = under.x+under.w-x, west = door[0]-x, right = door[1]-x;
    const mid = (north+front)/2, deep = front-north;
    solid(0,(north-front)/2,27,front+north,h*.6,dark);
    solid((east+13.5)/2,mid,13.5-east,deep,h*.6,dark);
    solid(east-under.w/2,mid,under.w,deep,h*.6,dark,plain,under.h);
    solid((west-13.5)/2,front-.3,west+13.5,.6,h*.6,dark);
    solid((right+east)/2,front-.3,east-right,.6,h*.6,dark);
    for (const u of [west,right]) box(u,clear/2,front-.2,.36,clear,.7,0xc18d47);
    // 開口の上から毛布のすそと、小さい明かりが下がる。遠くからも入口とわかる目印。
    const lamp = new G.THREE.MeshBasicMaterial({ color:0xffdc6a }), quilt = [0x488fa0,0x77b2ac,0x277780], n = 9, wide = (right-west)/n;
    solid((west+right)/2,front-.15,right-west,.3,h*.6,0x277780,plain,clear);
    for (let i=0; i<n; i++) {
      const u = west+wide*(i+.5), drop = i%2 ? .5 : .28;
      box(u,(h*.6+clear-drop)/2,front+.16,wide-.04,h*.6-clear+drop,.12,quilt[i%3]);
      if (i) box(u-wide/2,clear-.42-.12*(i%2),front+.2,.2,.26,.2,0xffffff,0,lamp);
    }
    // 宝箱は入口から見えない。ついたての西をまわると奥へ出る。
    const su = (screen.x-x+east)/2, sw = east-screen.x+x;
    solid(su,screen.z-z,sw,.4,screen.h,0x374268);
    box(su,screen.h-.12,screen.z-z,sw,.26,.52,0xc18d47);
    // ベッドと壁・タンスの間の、入っても何もない細いすき間をふさぐ。
    solid(.5,-17,30,1,h,0xe0bb80);
    solid(15,0,1,33,h+4,wood);
    const { side } = MAP.bed, from = side.x-x, long = 15.5-from;
    for (let i=0; i<3; i++) solid(from+long/2,side.z-z,long,side.d,side.h*(i+1)/3,[0x488fa0,0xe4c396,0x277780][i],plain,side.h*i/3);
    box(0, h * .55, 0, 27, .8, 33, 0xb87445);
    solid(0, 0, 27, 32.9, h * .88, 0x91b5bf, plain, h * .6);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) {
      solid(-11.5 + i * 4, (j - 3) * 4.7, 4, 4.7, h, [0x277780, 0x488fa0, 0x77b2ac][i % 2 + j % 2], plain, h * .88);
    }
    solid(7.75, 0, 2.5, 33, h + .35, 0xe0bb80, plain, h * .88);
    solid(11.2, 0, 4, 19, h + .6, 0xe4c396, plain, h * .88);
    box(11.2, h - .3, 0, 4.1, .28, 19.1, 0x61999e);

    // 棚の東端1mは既存の側板。残りを横に足し、枕の上に支え板を立てる。
    const width = x+13.5-shelf.x, u = shelf.x-x+width/2, v = shelf.z-z;
    solid(u,v,width,shelf.d,shelf.h,0xcb8541,plain,shelf.h-shelf.thick);
    for (const sign of [-1,1]) solid(u,v+sign*(shelf.d/2-.2),width,.4,shelf.h-shelf.thick,wood,plain,h+.6);
    const chest = buildChest(G,group,layout,{ ...shelf.chest,x:shelf.chest.x-x,z:shelf.chest.z-z },shelf.h);

    // 布団のふち（+0.35）より高く、歩いて乗れるようにする。丸い当たりは細い帯で近似。
    const { r,thick,bounce } = pad, row = r*2/7;
    for (let i=-3; i<=3; i++) {
      G.col.box({ x:pad.x,z:pad.z+i*row,w:2*Math.sqrt(r*r-(i*row)**2),d:row,y0:h,h:h+thick,bounce });
    }
    const T = G.THREE;
    const rim = new T.Mesh(new T.CylinderGeometry(r,r,thick-.01,12),G.util.M(0xffcc24));
    rim.position.set(pad.x-x,h+(thick-.01)/2,pad.z-z); group.add(rim);
    const mat = new T.Mesh(new T.CylinderGeometry(r-.21,r-.21,.04,12),G.util.M(0x294572));
    mat.position.set(0,thick/2-.015,0); rim.add(mat);
    for (const sign of [-1,1]) box(pad.x-x+.18,h+thick+.025,pad.z-z+sign*.3,.16,.03,1,0xffd33a,-sign*.8);
    finish();
    return { layout,group,chest,update:bedLift(G) };
  }

  // 布団から出る場所。山と輪は、それぞれ9体ぶんをまとめて描く。ぬしの登場にも使う。
  function quiltSigns(G) {
    const T = G.THREE, stamp = new T.Object3D(), { h } = MAP.bed;
    const bumps = new T.InstancedMesh(new T.SphereGeometry(1,12,5,0,2*PI,0,PI/2),G.util.M(0xffffff),9);
    const rings = new T.InstancedMesh(new T.RingGeometry(.84,.91,24).rotateX(-PI/2),
      new T.MeshBasicMaterial({ color:0xffffff }),9);
    bumps.name = 'bed-bumps'; rings.name = 'bed-rings';
    G.solo.root.add(bumps,rings);
    const colors = [0x277780,0x488fa0,0x77b2ac].map(c => new T.Color(c));
    function show(spots,t,size=1) {
      bumps.visible = rings.visible = !!spots.length;
      bumps.count = rings.count = spots.length;
      for (let i=0; i<spots.length; i++) {
        const {x,z} = spots[i];
        stamp.position.set(x,h,z);
        stamp.scale.set(.82*size, (.06+.62*t+.05*Math.sin(t*17))*size, .82*size);
        stamp.updateMatrix(); bumps.setMatrixAt(i,stamp.matrix);
        bumps.setColorAt(i,colors[Math.floor((x-61)/4)%2+Math.floor((z+12.95)/4.7)%2]);
        stamp.position.y += .06;
        stamp.scale.setScalar(size*(1+.1*Math.sin(t*PI)));
        stamp.updateMatrix(); rings.setMatrixAt(i,stamp.matrix);
      }
      bumps.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = true;
      if (bumps.instanceColor) bumps.instanceColor.needsUpdate = true;
    }
    show([]);
    return show;
  }

  function buildNest(G,group,soldier,gear,gunner,rand) {
    const T = G.THREE, { h,nest:c } = MAP.bed, { west,east,north,south } = c;
    const line = part(G,group,'bed-line',G.util.BX(.16,.05,32.9),new T.MeshBasicMaterial({ color:0x52efff }),
      c.line-MAP.bed.x,h+.04,0);
    const wall = new T.Group(), walls = [], w = east-west, d = south-north, x = (west+east)/2, z = (north+south)/2;
    wall.name = 'bed-wall'; wall.visible = false; wall.position.set(x,h,z); G.solo.root.add(wall);
    const pulse = lightWall(G,wall,c.wall,36,{w,d});
    function seal() {
      line.visible = false; wall.visible = true;
      const opts = { y0:h,h:h+c.wall,see:true };
      for (const side of [-1,1]) {
        walls.push(G.col.box({ ...opts,x:x+side*(w/2+.7),z,w:1.4,d:d+2.8 }),
          G.col.box({ ...opts,x,z:z+side*(d/2+.7),w,d:1.4 }));
      }
    }
    function release() {
      for (const box of walls) G.col.remove(box);
      walls.length = 0;
      wall.visible = false;
    }
    const show = quiltSigns(G), beast = buildBeast(G,show,rand);
    let phase = 'wait', wave = 0, next = 0, squads;
    const grid = [], spots = [], foes = [], fading = [];
    // すみでも候補は18か所以上。中央の宝箱用の場所を空け、点どうしを1.9m以上離す。
    for (let u=west+1.6; u<=east-1.5; u+=1.9) for (let v=north+1.5; v<=south-1.5; v+=1.95) {
      if (Math.hypot(u-70,v-3.5)>3) grid.push({x:u,z:v});
    }
    function safe(s,p) {
      const dist = Math.hypot(s.x-p.x,s.z-p.z);
      return dist>=5 && dist<=11 && !foes.some(e => Math.hypot(s.x-e.pos.x,s.z-e.pos.z)<1.8);
    }
    function warn(p) {
      const choices = grid.filter(s => safe(s,p));
      const [a,b,g] = c.waves[wave];
      spots.length = 0;
      for (let i=foes.length; i<a+b+g && choices.length; i++) {
        spots.push(choices.splice(Math.floor(rand()*choices.length),1)[0]);
      }
      phase = 'warning'; next = G.clock+c.warn;
      show(spots,0);
    }
    function spawn(p) {
      const [a,b,g] = c.waves[wave];
      for (const s of spots) {
        // 走り続けても回が進むよう、近づかれた所だけを選び直す。
        if (!safe(s,p)) continue;
        const k = foes.length<a ? 0 : foes.length<a+b ? 1 : 2, squad = squads[k];
        const e = k===0 ? addDanboru(G,soldier,s.x,s.z,rand,squad,undefined,h) :
          k===1 ? addZenmai(G,gear,s.x,s.z,rand,squad,h) : addKeshigomu(G,gunner,s.x,s.z,rand,squad,h);
        e.data.bed = true; e.data.cool = c.safe;
        e.hp = e.max = c.hp[k]; e.vy = 5.5;
        e.yaw = Math.atan2(p.x-s.x,p.z-s.z);
        squad.push(e); foes.push(e);
      }
      if (foes.length<a+b+g) warn(p);
      else { show([]); phase = 'fight'; }
    }
    function begin(p) {
      if (wave===c.waves.length) {
        phase = 'boss';
        beast.begin(p);
      } else {
        squads = [[],[],[]];
        warn(p);
      }
    }
    function clearWave() {
      for (const e of [...fading,...foes]) { e.data.shot?.end(); e.remove(); }
      fading.length = foes.length = 0;
    }
    function update(p) {
      if (phase==='done') return G.clock<next ? 'ホッチキスじゅうを たおした！' : undefined;
      if (phase==='wait') {
        if (p.x<=c.line) {
          if (p.x>=56 && p.y>=10.5 && Math.abs(p.z-MAP.bed.z)<=MAP.bed.d/2) return 'この先 てきの すみか';
          return;
        }
        if (!G.player.ground || Math.abs(p.y-h)>.05 || p.x>east || p.z<north || p.z>south) return;
        seal(); begin(p);
      }
      if ((p.y<c.fall || p.x<west-6 || p.x>east+6 || p.z<north-6 || p.z>south+6) && !beast.down) {   // 落ちた・中間地点へもどった
        clearWave(); beast.retire(); show([]); release();
        line.visible = true; phase = 'wait';
        return;
      }
      pulse();
      if (phase==='interval' && G.clock>=next-1e-6) {
        if (wave===c.waves.length) clearWave();
        begin(p);
      }
      if (phase==='boss') {
        if (!beast.update()) return G.cine.active ? '' : 'ホッチキスじゅうを たおそう';
        release(); phase = 'done'; next = G.clock+2.5;
        return 'ホッチキスじゅうを たおした！';
      }
      if (phase==='warning') {
        if (G.clock>=next-1e-6) spawn(p);
        else show(spots,1-(next-G.clock)/c.warn);
      }
      for (const e of foes) if (e.alive && e.pos.y<c.fall) { e.damage(e.hp,G.player); e.remove(); }
      if (phase==='fight' && !foes.some(e => e.alive)) {
        // 本体の倒れる動きが終わる前に落ちても、前の回の敵を片づけられるようにする。
        fading.length = 0;
        fading.push(...foes); foes.length = 0;
        ++wave; phase = 'interval';
        next = G.clock+c.interval-(wave<c.waves.length ? c.warn : 0);
      }
      return wave<c.waves.length ? 'てきを ぜんぶ たおそう '+(wave+1)+'/3' : 'ベッドの ぬしが くる！';
    }
    return { update, get active() { return wall.visible; }, retire:beast.retire, skip() { wave = c.waves.length; },
      reset() { if (phase==='wait' || phase==='done' || beast.down) return; clearWave(); beast.retire(); show([]); release(); line.visible = true; phase = 'wait'; },   // 「ボスだけ」で やり直すとき
      get over() { return phase==='done' && G.clock>next+3; } };
  }

  function buildDresser(G, materials) {
    const { h, pull, way } = MAP.dresser, { z0, z1, bay, deep, thick, lip, out } = way, rise = h/6;
    const group = DRESSER.group(G, 'dresser'), { box, solid, plain, finish } = terrain(G, group, DRESSER, materials);
    const wood = 0xba7941, trim = 0xf2b557, teal = 0x5fffd2, cloth = [0x5d93b8,0xc9707c,0xcaa552,0x6aa38a,0x8b7bb5], drawers = [];
    solid(81, 39, 18, 34, h, 0x774429);
    // 閉まっている引き出しの前板。6段×3列。
    for (let i=0; i<6; i++) for (let j=0; j<3; j++) {
      const y = rise*(i+.5)-.12, z = z0+(z1-z0)*(j+.5)/3;
      box(72,y,z,.22,rise-.75,6.9,wood);
    }
    // 12個の引き出しは、箱を全部まとめて3回（body 影あり・trim・face 日かげでも明るい前板）で描く。
    const pieces = { body:[], trim:[], face:[] }, put = (mesh,kind,x,y,z,w,tall,d,color,yaw = 0,tilt = 0) => pieces[kind].push({ mesh, x, y, z, w, tall, d, color, yaw, tilt });
    // 出入りする引き出し1つ。黄色い前板が目印。上は たたんだ布で平ら。y は上の面、reach は出きったときの長さ。
    function drawer(x,z,w,y,tall,reach,cycle,color,o = {}) {
      const long = reach+.5, mesh = new G.THREE.Group();
      mesh.name = 'dresser-drawer'; group.add(mesh);
      put(mesh,'body',.1,tall/2-.01,0,long-.2,tall-.06,w-.16,0x9b562d); put(mesh,'trim',.1,tall-.037,0,long-.3,.06,w-.5,color);
      put(mesh,'face',-long/2+.09,tall/2,0,.28,tall,w-.02,o.push ? 0xd8602c : 0xe9b02c); put(mesh,'trim',-long/2-.13,tall/2,0,.2,Math.min(.34,tall*.4),w*.34,0x7a3b1c);
      if (o.arrow) for (const s of [-1,1]) put(mesh,'trim',s*.26,tall+.015,0,.16,.03,.85,teal,(o.arrow>0 ? -s : s)*.68);
      const mover = G.col.mover({ x:x+long/2, z, y:y-tall, mesh, parts:[{ w:long, d:w, h:tall, y0:0, ledge:o.ledge }] });
      drawers.push({ mover, mesh, x:x+long/2, y:y-tall, z, reach, slow:o.slow || (o.push ? .9 : .6), cycle, w, tall });
    }
    // ふちの柵。holes（z の始めと終わり）の所はこわれている：割れた板と赤い帯
    function fence(y,d,a,b,holes = [],color = wood) {
      let from = a; for (const [p,q] of [...holes,[b,b]]) { if (p-from>.2) { const m = (from+p)/2, l = p-from; solid(72-d+.17,m,.34,l,y+lip,color,plain,y-.55); box(72-d+.17,y+lip,m,.44,.1,l,trim); } from = q; }
      for (const [p,q] of holes) { box(72-d+.17,y-.28,(p+q)/2,.34,.54,q-p,color); box(72-d+.3,y+.03,(p+q)/2,.5,.04,q-p,0xd8432c); for (const [z,k] of [[p+.18,1],[q-.18,-1]]) { box(72-d+.17,y+.42,z,.3,.84,.3,0x8a5527,0,plain,false,k*.22); box(72-d+.17,y+.2,z+k*.3,.28,.4,.26,0x8a5527,0,plain,false,k*.4); } }
    }
    // 1段ぶんの床（開いた引き出し）
    function tier(y,d,a,b,color,holes) {
      const mid = (a+b)/2, len = b-a, x = 72-d/2;
      solid(x,mid,d,len,y,0xc58a50,plain,y-thick,true); box(x+.1,y+.015,mid,d-.8,.03,len-.5,color);
      if (holes) { fence(y,d,a,b,holes); for (const k of [-1,1]) box(72-d-.1,y-.25,mid+k*len*.27,.24,.3,1.5,trim); }
      else { box(72-d+.08,y-.2,mid,.3,.5,len,wood); box(72-d+.2,y+.03,mid,.4,.04,len,0xffcf35); }
    }
    for (let i=0; i<=5; i++) {
      const south = i%2===0, edge = south ? z1-bay : z0+bay, floor = i*rise, dir = south ? 1 : -1;
      for (const s of way.steps[i] || []) {
        const z = edge+dir*s.u, y = floor+rise*s.up;
        // つぎの足場（南の登り口では -z、北では +z）へ矢印。
        if (s.cycle) drawer(72,z,s.w,y,Math.min(1,rise*s.up-.3),out,s.cycle,cloth[Math.min(4,i)],{ arrow:-dir, ledge:s.ledge });
        else {
          const x = 72-out/2;
          solid(x,z,out,s.w,y,0x9b562d); box(x,y+.015,z,out-.5,.03,s.w-.5,cloth[0]); box(72-out-.1,y-.7,z,.24,1.3,s.w,wood); box(72-out-.24,y-.7,z,.14,.34,1.05,trim);
          for (const k of [-1,1]) box(x+k*.26,y+.04,z,.16,.03,.85,teal,dir*k*.68);
        }
      }
      if (i===5) break;
      const y = floor+rise, d = deep[i];
      if (i===1) tier(y,d,...way.dock,cloth[1]);                       // ハンガーの乗り場
      else if (i===2) { tier(y,4.1,...way.south,cloth[2]); const [a,b] = way.north, L = way.ladder; tier(y,d,a,b,cloth[2],[[L-1.1,L+1.1]]); }   // 13m：南の下り場と、北の踊り場（はしごの所だけ柵がない）
      else {
        const a = south ? z0+(i ? 0 : way.cutoff) : z0+bay, b = south ? z1-bay : z1, holes = way.push[i].map(q => [q.z-q.w/2-.25,q.z+q.w/2+.25]).sort((p,q) => p[0]-q[0]);
        tier(y,d,a,b,cloth[i],holes); box(72-d/2,y+.02,edge-dir*.12,d,.06,.24,trim);
        for (const q of way.push[i]) drawer(72,q.z,q.w,y+1.5,1.46,d-.3,q.cycle,0xe8c9a0,{ push:true });
      }
    }
    // 道の北は側板でふさぐ（ベッドから飛び移れない・タンスとベッドのすき間も見えない）
    solid(72-3,z0-.35,6,.7,h,0x8f522d,plain,rise+.1); box(72-3,h-.2,z0-.35,6.1,.5,.86,0xd29a52);

    // ③ 波の引き出し：南から北へ、順に出てくる
    { const W = way.wave; W.z.forEach((z,i) => drawer(72,z,W.w,3*rise,.9,out+1,[...W.cycle,i*W.lag],cloth[i%5],{ slow:.35, arrow:-1 })); }
    // 閉まっている引き出しの取っ手。出入りする引き出しが通る所には付けない（取っ手をつきぬけて出てくるため）
    for (let i=0; i<6; i++) for (let j=0; j<3; j++) { const y = rise*(i+.5)+.38, z = z0+(z1-z0)*(j+.5)/3; if (!drawers.some(q => Math.abs(q.z-z)<q.w/2+1.35 && y+.2>q.y-.05 && y-.2<q.y+q.tall+.05)) box(71.86,y,z,.22,.4,2.6,0x673c2b); }

    // ② 回るハンガー：競走場の形の道。乗り場（北・低い）→ 外がわを南へ上がる → 南の下り場（高い）→ 内がわを北へ下りる
    const LP = way.loop, T3 = G.THREE, rad = (LP.x[1]-LP.x[0])/2, lcx = (LP.x[0]+LP.x[1])/2, run = LP.z[1]-LP.z[0], arcL = PI*rad, total = 2*(run+arcL), low = 2*rise, high = 3*rise;
    function railAt(s) {
      s = (s%total+total)%total; let x, z;
      if (s<arcL) { const a = s/rad; x = lcx+Math.cos(a)*rad; z = LP.z[0]-Math.sin(a)*rad; }
      else if (s<arcL+run) { x = LP.x[0]; z = LP.z[0]+s-arcL; }
      else if (s<2*arcL+run) { const a = (s-arcL-run)/rad; x = lcx-Math.cos(a)*rad; z = LP.z[1]+Math.sin(a)*rad; }
      else { x = LP.x[1]; z = LP.z[1]-(s-2*arcL-run); }
      const up = 2*arcL+run, c = (v) => { v = Math.min(1,Math.max(0,v)); return v*v*(3-2*v); }, k = s<up ? c((s-1.5)/(up-4)) : 1-c((s-up-2.6)/(run-5.4));
      return { x, y:low+(high-low)*k, z };
    }
    const hangers = Array.from({ length:LP.n },(_,i) => {
      const mesh = new T3.Group(), S = LP.size, q = railAt(total*i/LP.n); mesh.name = 'dresser-hanger'; group.add(mesh);
      put(mesh,'body',0,.11,0,S,.22,S,0xe9b56a); put(mesh,'trim',0,.225,0,S-.3,.03,S-.3,[0xe2574c,0x3f9bd8,0xf2c12e,0x58b368][i%4]);
      for (const k of [-1,1]) { put(mesh,'trim',0,1.2,k*(S/2-.08),.09,1.98,.09,0xf4ead2); put(mesh,'trim',0,2.47,k*.52,.2,.17,1.2,0xc98a45,0,k*.42); }
      put(mesh,'trim',0,3.02,0,.1,.86,.1,0xdfe6ec); put(mesh,'trim',0,3.42,.12,.1,.1,.34,0xdfe6ec);
      return { s:total*i/LP.n, mover:G.col.mover({ x:q.x, y:q.y-.22, z:q.z, mesh, parts:[{ w:S, d:S, h:.22, y0:0, ledge:true }] }) };
    });
    {
      const pts = Array.from({ length:44 },(_,i) => { const q = railAt(total*i/44); return new T3.Vector3(q.x,q.y+LP.rail-.05,q.z); });
      const rail = part(G,group,'hanger-rail',new T3.TubeGeometry(new T3.CatmullRomCurve3(pts,true),44,.13,4,true),G.util.M(0xdfe6ec,{ roughness:.35 }),0,0,0); rail.castShadow = false;
      // まん中の2本柱：両がわのレールをつる腕と、外がわへ のびる「はたき」（足もとの高さ。跳んでよける）
      for (const z of LP.bars) {
        const a = railAt(arcL+z-LP.z[0]).y, b = railAt(2*arcL+run+LP.z[1]-z).y, top = Math.max(a,b)+LP.rail+.5;
        solid(lcx,z,.7,.7,top,0xf4ead2,plain); box(lcx,.25,z,1.7,.5,1.7,0x8f522d); box(lcx,top+.2,z,1,.4,1,0xffc93c);
        box((lcx+LP.x[0])/2,a+LP.rail+.12,z,rad+.3,.2,.24,0xffc93c); box((lcx+LP.x[1])/2,b+LP.rail+.12,z,rad+.3,.2,.24,0xffc93c);
        const x0 = LP.x[0]-1.5, x1 = lcx-.35; solid((x0+x1)/2,z,x1-x0,.34,a+.86,0xd8432c,plain,a+.42);
        for (let i=0; i<4; i++) box(x0+.35+i*.72,a+.64,z,.34,.47,.37,i%2 ? 0xd8432c : 0xfff2dc); box(x0-.05,a+.64,z,.5,.9,.9,0xfff2dc); box(x0-.05,a+.64,z,.56,.5,.96,0xf28ca0);
      }
    }
    // ぼうしかけ：外がわから跳び移ると宝箱
    const hat = way.hat, hatY = railAt(arcL+hat.z-LP.z[0]).y;
    {
      const kit = boxes(G,group,new T3.CylinderGeometry(.5,.5,1,14)); for (const yaw of [0,PI/4]) G.col.box({ x:hat.x, z:hat.z, w:hat.r*1.42, d:hat.r*1.42, yaw, y0:hatY-.5, h:hatY, ledge:true }); G.col.box({ x:hat.x, z:hat.z, w:.7, d:.7, h:hatY-.5 });
      kit.box(hat.x,.2,hat.z,2.4,.4,2.4,0x7a4522,0,kit.plain,true); kit.box(hat.x,hatY/2,hat.z,.7,hatY-.6,.7,0xa86a35,0,kit.plain,true); kit.box(hat.x,hatY-.25,hat.z,hat.r*2,.5,hat.r*2,0x2f5f8f,0,kit.plain,true); kit.box(hat.x,hatY-.02,hat.z,hat.r*1.86,.07,hat.r*1.86,0xf2c12e); kit.box(hat.x,hatY-.8,hat.z,1.5,.7,1.5,0x2f5f8f); kit.finish();
      buildChest(G,group,WORLD,{ x:hat.x-.5, z:hat.z, yaw:0, p:.9, min:1 },hatY);
    }
    // コイン：はたきを跳ぶ弧・外がわの道・波の引き出しの上・柵のこわれた ふち
    { const o = { ground:false, raise:0 }; for (const z of LP.bars) for (const k of [-1,0,1]) { const q = railAt(arcL+z-LP.z[0]+k*1.15); LOOT.coin(k ? 0 : 1,q.x,q.y+(k ? 1.7 : 2.3),q.z,o); }
      for (const v of [.18,.36,.62,.8]) { const q = railAt(arcL*(v<.5 ? v*2 : 1)+(v<.5 ? 0 : run+arcL*(v-.5)*2)); LOOT.coin(0,q.x,q.y+.8,q.z,o); }
      way.wave.z.forEach((z,i) => LOOT.coin(i===2 ? 1 : 0,70.4,high+.75,z,o)); for (const i of [3,4]) for (const q of way.push[i]) LOOT.coin(1,72-deep[i]+.75,(i+1)*rise+.75,q.z,o); }
    // はしご：北の踊り場に着くと、巻いてあったのが床まで下りる
    const ladX = 72-deep[2]-.12, hang = new T3.Group(), hung = climbingTools(G,hang,WORLD,materials); hang.name = 'dresser-ladder'; hang.position.y = high; hung.ladder(ladX-.25,way.ladder,-high,0,true,true); hung.finish(); group.add(hang); hang.scale.y = .05;
    let fell = null, rope = null, climbs = false;
    // 道の南は、天板と同じ高さの出っぱりでふさぐ。
    solid(72-(pull-.6)/2,(z1+55)/2,pull-.6,55-z1,h,0x8f522d);
    // 天板と最後の数段から、鍵なしで闘技場に飛び移れないよう側板を立てる。
    solid(81 - pull / 2, 55.5, 18 + pull, 1, h + 4, 0x83472a, plain, h);
    solid(72 - pull / 2, 55.5, pull, 1, h, 0x83472a);
    solid(72 - pull + .3, 50, .6, 12, h + 4, 0x905333);
    box(81 - pull / 2, h + 3.6, 55.5, 18 + pull, .52, 1.1, 0xd29a52);
    box(72 - pull + .3, h + 3.6, 50, .72, .52, 12, 0xd29a52);
    // 天板は大将の陣地。北と西のふちに低い木わく（ふっとんでも落ちにくい。大将の突進もぶつかる）、床に敷物、奥にのぼり旗。
    const { rail, gate } = MAP.dresser.keeper;
    const edge = (x,z,w,d) => { solid(x,z,w,d,h+rail,0x8f522d,plain,h); box(x,h+rail,z,w+.12,.14,d+.12,0xd29a52); };
    edge(81,22.2,18,.4); edge(72.2,(22+gate[0])/2,.4,gate[0]-22); edge(72.2,(gate[1]+55)/2,.4,55-gate[1]);
    box(81,h+.015,37.5,14.6,.03,23,0x1d5743); box(81,h+.03,37.5,13.8,.03,22.2,0xb9ad8c); box(81,h+.045,37.5,13,.03,21.4,0x276a50);
    for (const x of [74.6,77,85,87.4]) {
      box(x,h+3.1,54.3,.16,6.2,.16,0x6b4226); box(x+.7,h+6,54.3,1.5,.12,.12,0x6b4226);
      box(x+.75,h+4.1,54.3,1.24,3.6,.06,0x2f8a63); box(x+.75,h+4.9,54.24,.8,.8,.06,0xf4e8c8); box(x+.75,h+3.2,54.24,.8,.16,.06,0xffc93c);
    }
    finish();
    const stamp = new T3.Object3D(), sets = Object.entries(pieces).map(([kind,list]) => {
      const m = new T3.InstancedMesh(G.util.BX(1,1,1),kind==='face' ? new T3.MeshBasicMaterial({ color:0xffffff }) : plain,list.length);
      list.forEach((q,i) => m.setColorAt(i,new T3.Color(q.color)));
      m.castShadow = kind==='body'; m.receiveShadow = kind!=='face'; m.frustumCulled = false; group.add(m);
      return [m,list];
    });
    function draw() {
      for (const [m,list] of sets) {
        list.forEach((q,i) => {
          const o = q.mesh.position;
          stamp.position.set(o.x+q.x,o.y+q.y,o.z+q.z+(q.mesh.userData.shake || 0)); stamp.rotation.set(q.tilt,q.yaw,0); stamp.scale.set(q.w,q.tall,q.d); stamp.updateMatrix();
          m.setMatrixAt(i,stamp.matrix);
        });
        m.instanceMatrix.needsUpdate = true;
      }
    }
    draw();
    let near = false;
    return { group, update(p) {
      const was = near; near = p.x>50 && p.z>10 && p.z<62;
      if (!near) return;
      const { ease } = G.util, poke = .5, warn = .6, back = .45;
      for (const d of drawers) {
        const [T,hold,at] = d.cycle, t = ((G.clock-at)%T+T)%T, end = d.slow+hold;
        // 出る前は少し顔を出してガタガタ、引っこむ前もガタガタ。
        const k = t<d.slow ? ease(t/d.slow) : t<end ? 1 : t<end+back ? 1-ease((t-end)/back) : 0;
        const soon = t>T-poke ? 1 : 0, shake = soon || (t>end-warn && t<end);
        d.mover.set(d.x-.2-(d.reach-.2)*k-.16*(soon ? Math.min(1,(t-T+poke)/.12) : k ? 1 : 0)*(1-k),d.y,d.z,0,!was);
        d.mesh.userData.shake = shake ? .06*Math.sin(G.clock*52) : 0;
      }
      for (const a of hangers) { const q = railAt(a.s+G.clock*LP.speed); a.mover.set(q.x,q.y-.22,q.z,0,!was); }
      draw();
      // 踊り場に着いた：はしごを下ろす
      const P = G.player, [za,zb] = way.north;
      if (rope===null && P.ground && Math.abs(p.y-high)<.1 && p.z>za && p.z<zb && p.x>72-deep[2]-.2) { rope = G.clock; G.fx.toast('はしごが おりた！'); FILM?.once('rope',[[1.8,[60,16,30],[60,12,30],[70,12,27],[70,5,27]]]); G.fx.sfx('equip',P,.8); }
      if (rope!==null && !climbs) { const t = Math.min(1,(G.clock-rope)/.9); hang.scale.y = Math.max(.05,t*t); if (t===1) { climbs = true; G.col.ladder({ x:ladX-.1, z:way.ladder, w:2, y0:0, h:high, yaw:PI/2 }); G.fx.sfx('bash',null,.5); } }
      // 高い所から落ちると痛い
      if (P.ground || P.lad || P.clb || P.hng) { if (fell!==null && P.ground && P.alive && fell-p.y>way.hurt[0] && p.x>54 && p.x<72 && p.z>20 && p.z<z1+2) { const d = Math.min(way.hurt[1],P.hp-1); if (d>0) G.enemy.area({ x:p.x, y:p.y, z:p.z },1,{ dmg:d, kb:0, ub:true }); G.fx.shake(.2); G.fx.toast(climbs ? 'おちた！ はしごで とちゅうから もどれる' : 'おちた！'); } fell = p.y; }
    } };
  }

  // ----- 積み木の城（2026-12-27 Claude）。図面は城の中心からの u（東が +）・v（南が +）。高さは床から -----
  // 城壁 6m → 見晴らし台 11.4m（張り出し。隊長と戦う所）→ 塔 19m（鍵）。登る所は全部ふつうの階段。
  function castleShapes(T) {
    const flat = g => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); return g; };
    const slab = points => {
      const shape = new T.Shape(points.map(([x,y]) => new T.Vector2(x,y)));
      return flat(new T.ExtrudeGeometry(shape,{ depth:1, bevelEnabled:false }).translate(0,0,-.5));
    };
    const arc = (n,from,to,f) => Array.from({length:n+1},(_,i) => f(from+(to-from)*i/n));
    // どれも 1×1×1。arch は下が半円に抜けた板、mark はペンペンマーク。
    return {
      roof: flat(new T.ConeGeometry(Math.SQRT1_2,1,4).rotateY(PI/4)),
      gable: slab([[-.5,-.5],[.5,-.5],[0,.5]]),
      arch: slab([[-.5,-.5],...arc(12,PI,0,a => [.46*Math.cos(a),-.5+.84*Math.sin(a)]),[.5,-.5],[.5,.5],[-.5,.5]]),
      door: slab([[-.5,-.5],[.5,-.5],...arc(10,0,PI,a => [.5*Math.cos(a),.1+.4*Math.sin(a)])]),
      mark: slab([[-.5,.42],[-.27,.12],[0,.5],[.27,.12],[.5,.42],...arc(10,0,-PI,a => [.5*Math.cos(a),-.02+.48*Math.sin(a)])]),
      pennant: slab([[-.5,-.5],[.5,0],[-.5,.5]]),
      rod: flat(new T.CylinderGeometry(.5,.5,1,8)), ball: new T.SphereGeometry(.5,10,8),
    };
  }

  // 形のちがう飾りを、影の有無の2つにまとめて描く（形ごとに分けると描く回数がふえる）。
  function fused(G, group) {
    const T = G.THREE, sets = [[],[]], stamp = new T.Object3D();
    return {
      put(shape,x,y,z,w,h,d,color,yaw,shadow,tilt) {
        stamp.position.set(x,y,z); stamp.scale.set(w,h,d); stamp.rotation.set(tilt,yaw,0,'YXZ'); stamp.updateMatrix();
        sets[+shadow].push([shape.clone().applyMatrix4(stamp.matrix),color,0,0,0]);
      },
      finish() {
        const mat = G.util.M(0xffffff,{ vertexColors:true });
        sets.forEach((parts,shadow) => {
          const m = part(G,group,'castle-trim'+shadow,painted(T,parts,'color'),mat,0,0,0);
          m.castShadow = !!shadow; m.receiveShadow = true;
        });
      },
    };
  }

  // あとで動く積み木。見た目（インスタンス）と当たりを1つずつ対にして、しまう・飛ばす。
  function loosePieces(G, group, mat, solidAt) {
    const T = G.THREE, kit = boxes(G,group), list = [], flying = new Set();
    const matrix = new T.Matrix4(), size = new T.Vector3(), turn = new T.Quaternion(), at = new T.Vector3(), axis = new T.Vector3(.6,.5,.62).normalize();
    let mesh;
    function draw(i, x, y, z, k, angle = 0) {
      const p = list[i];
      matrix.compose(at.set(x,y,z),turn.setFromAxisAngle(axis,angle),size.set(p.w,p.h,p.d).multiplyScalar(k)); if (p.item.grow) matrix.scale(p.item.grow);
      mesh.setMatrixAt(i,matrix); mesh.instanceMatrix.needsUpdate = true;
    }
    return {
      list,
      add(u0,u1,v0,v1,y0,y1,color,from = [0,0]) {
        const box = [u0,u1,v0,v1,y0,y1];
        const p = { x:MAP.castle.x+(u0+u1)/2, y:(y0+y1)/2, z:MAP.castle.z+(v0+v1)/2, w:u1-u0, h:y1-y0, d:v1-v0, box, from, out:1, col:solidAt(...box) };
        p.item = kit.box(p.x,p.y,p.z,p.w,p.h,p.d,color,0,mat,true);
        list.push(p);
      },
      finish() { kit.finish(); mesh = group.children[group.children.length-1]; },
      // t：0 しまった（見えない・当たりなし）〜 1 出ている。from はしまう向き。
      set(i,t) {
        const p = list[i];
        flying.delete(p);
        if (t>=1 && p.out<1) p.col = solidAt(...p.box);
        else if (t<1 && p.out>=1) G.col.remove(p.col);
        p.out = t;
        draw(i,p.x+p.from[0]*(1-t),p.y,p.z+p.from[1]*(1-t),t>0 ? 1 : 0);
        mesh.visible = list.some(q => q.out>0);
      },
      // ふちから外へ飛んでいく。当たりはすぐ消す。
      toss(i,vx,vz) {
        const p = list[i];
        this.set(i,0);
        Object.assign(p,{ i, t:0, vx, vz });
        flying.add(p);
      },
      update(dt) {
        for (const p of flying) {
          p.t += dt;
          draw(p.i,p.x+p.vx*p.t,p.y+6.5*p.t-11*p.t*p.t,p.z+p.vz*p.t,p.t<1.5 ? Math.min(1,(1.5-p.t)*3) : 0,p.t*7);
          if (p.t>=1.5) flying.delete(p);
        }
      },
    };
  }

  function buildCastle(G, tex) {
    const T = G.THREE, { x:CX,z:CZ,wall:H1,deck:H2,top:H3,out:E,chest } = MAP.castle;
    const group = CASTLE.group(G,'castle');
    const C = { red:0xd8402f, blue:0x2f6bc4, yellow:0xf5c531, green:0x38a55f, w1:0xf0cf9a, w2:0xe5bb80, w3:0xd6a365,
      dark:0x5b3a22, gold:0xffc93c, teal:0x4edacb, ink:0x3a2618 };
    // うすい木目と、角のまるみに見える明るいふち。色は積み木ごとに付ける。
    const wood = G.util.M(0xffffff,{ map:tex(128,128,c => {
      c.fillStyle = '#fbf4ea'; c.fillRect(0,0,128,128);
      c.strokeStyle = '#e9dccb'; c.lineWidth = 2;
      for (let i=0; i<6; i++) {
        const y = 18+i*18;
        c.beginPath(); c.moveTo(0,y); c.bezierCurveTo(40,y-7,84,y+8,128,y-2); c.stroke();
      }
      c.strokeStyle = '#8d755f'; c.lineWidth = 5; c.strokeRect(0,0,128,128);
      c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.strokeRect(6,6,116,116);
    }) });
    const kit = boxes(G,group), trim = fused(G,group), shapes = castleShapes(T);
    // deco は見た目だけ、col は当たりだけ、solid は両方。into がある間の solid は、あとで動く積み木になる。
    let into = null;
    function deco(u,y,v,w,h,d,color,yaw = 0,{ shape,shadow = true,tilt = 0 } = {}) {
      if (shape) trim.put(shapes[shape],CX+u,y,CZ+v,w,h,d,color,yaw,shadow,tilt);
      else kit.box(CX+u,y,CZ+v,w,h,d,color,yaw,wood,shadow,tilt);
    }
    const col = (u0,u1,v0,v1,y0,y1) => CASTLE.box(G,{ x:CX+(u0+u1)/2, z:CZ+(v0+v1)/2, w:u1-u0, d:v1-v0, y0, h:y1 });
    function solid(u0,u1,v0,v1,y0,y1,color) {
      if (into) { into.pieces.add(u0,u1,v0,v1,y0,y1,color,into.from); return; }
      deco((u0+u1)/2,(y0+y1)/2,(v0+v1)/2,u1-u0,y1-y0,v1-v0,color);
      col(u0,u1,v0,v1,y0,y1);
    }
    const crown = loosePieces(G,group,wood,col), steps = loosePieces(G,group,wood,col);

    const rnd = random(7), mix = [C.w1,C.w2,C.w1,C.red,C.w2,C.blue,C.w1,C.yellow,C.w3,C.green];
    let last;
    function pick() {
      let c;
      do c = mix[Math.floor(rnd()*mix.length)]; while (c===last && c!==C.w1);
      return last = c;
    }
    // 1段ごとに半分ずらして積む壁。当たりは1枚。
    function wall(u0,u1,v0,v1,y0,y1,rows,color = pick,len = 2.2) {
      const along = u1-u0>=v1-v0, from = along ? u0 : v0, to = along ? u1 : v1, h = (y1-y0)/rows;
      for (let r=0; r<rows; r++) {
        const cuts = [from];
        for (let a=from+(r%2 ? len/2 : len); a<to-len*.4; a+=len) cuts.push(a);
        cuts.push(to);
        for (let i=0; i<cuts.length-1; i++) {
          const mid = (cuts[i]+cuts[i+1])/2, w = cuts[i+1]-cuts[i], y = y0+h*(r+.5);
          if (along) deco(mid,y,(v0+v1)/2,w,h,v1-v0,color(r));
          else deco((u0+u1)/2,y,mid,u1-u0,h,w,color(r));
        }
      }
      col(u0,u1,v0,v1,y0,y1);
    }
    // ふちのぎざぎざ。すき間 0.7m はペンペンも敵も通れない。
    function teeth(axis,fix,from,to,y,color = C.w1,thick = .6,h = 1.05,skip) {
      const n = Math.max(1,Math.round((to-from+.7)/1.65)), w = (to-from-.7*(n-1))/n;
      for (let i=0; i<n; i++) {
        const a = from+i*(w+.7), b = a+w;
        if (skip && b>skip[0] && a<skip[1]) continue;
        if (axis==='u') solid(a,b,fix-thick/2,fix+thick/2,y,y+h,color);
        else solid(fix-thick/2,fix+thick/2,a,b,y,y+h,color);
      }
    }
    // とんがり屋根。当たりは中に収まる箱4段。
    function roof(u,v,w,y,h) {
      deco(u,y+.14,v,w+.3,.28,w+.3,C.red);
      deco(u,y+.28+h/2,v,w,h,w,C.red,0,{ shape:'roof' });
      for (let i=0; i<4; i++) {
        const r = w/2*(1-(i+.5)/4);
        col(u-r,u+r,v-r,v+r,i ? y+.28+h*(i-.5)/4 : y,y+.28+h*(i+.5)/4);
      }
      deco(u,y+h+.35,v,.5,.5,.5,C.gold,0,{ shape:'ball' });
    }
    function flag(u,v,y,s,color) {
      const len = s*1.7, yaw = -.35;
      deco(u,y+s,v,.16,s*2,.16,C.dark,0,{ shape:'rod' });
      deco(u+Math.cos(yaw)*len/2,y+s*1.5,v-Math.sin(yaw)*len/2,len,s*.95,.12,color,yaw,{ shape:'pennant' });
    }
    // 1段1つの積み木。外がわに1つおきの手すり。床から詰めるのは low を渡したときだけ。
    function stairs(u,v,du,dv,wide,n,y0,rise,rail,low) {
      for (let i=0; i<n; i++) {
        const top = y0+rise*(i+1), a = u+du*i, b = v+dv*i;
        const u0 = Math.min(a,a+du), u1 = du ? Math.max(a,a+du) : u+wide, v0 = Math.min(b,b+dv), v1 = dv ? Math.max(b,b+dv) : v+wide;
        solid(u0,u1,v0,v1,low ?? top-.75,top,[C.w1,C.w2][i%2]);
        if (!into) {
          const edge = du ? (du>0 ? u0+.06 : u1-.06) : (dv>0 ? v0+.06 : v1-.06);
          if (du) deco(edge,top+.015,(v0+v1)/2,.12,.03,wide-.5,C.teal,0,{ shadow:false });
          else deco((u0+u1)/2,top+.015,edge,wide-.5,.03,.12,C.teal,0,{ shadow:false });
        }
        if (i%2 && i>2) {
          if (du) solid(u0,u1,rail>0 ? v1-.3 : v0,rail>0 ? v1 : v0+.3,top,top+.8,C.red);
          else solid(rail>0 ? u1-.3 : u0,rail>0 ? u1 : u0+.3,v0,v1,top,top+.8,C.red);
        }
      }
    }
    // 窓は木のわくと、くぼんで見える暗い中。
    function windowAt(u,y,v,w,h,side) {
      const across = side==='e' || side==='w', yaw = across ? PI/2 : 0, s = side==='e' || side==='s' ? .05 : -.05;
      deco(u,y,v,w+.5,h+.4,.16,C.w3,yaw,{ shape:'door', shadow:false });
      deco(u+(across ? s : 0),y-.06,v+(across ? 0 : s),w,h,.16,C.ink,yaw,{ shape:'door', shadow:false });
    }

    // 1. 城壁。上は幅 2m の道。門は西と南で、どちらも踏切の正面。
    const O = 10.4, I = 7.8, A = 6.4;
    for (const [u0,u1,v0,v1] of [[-A,A,-O,-I],[I,O,-A,A],[-O,-I,-A,-4.5],[-O,-I,2.5,A],[-A,-3.5,I,O],[3.5,A,I,O]]) wall(u0,u1,v0,v1,0,H1,5);
    teeth('u',.3-O,-A,-4.6,H1); teeth('u',.3-O,-2.5,A,H1);
    teeth('v',O-.3,-A,A,H1,C.w1,.6,1.05,[-2.6,.6]); // 東のすき間はドミノの橋の場所（仕事6d2）
    teeth('v',.3-O,-A,-4.6,H1); teeth('v',.3-O,5.6,A,H1); // 西の v 2.6〜5.4 は高所リフトの着き場
    teeth('u',O-.3,-A,-3.6,H1); teeth('u',O-.3,3.6,A,H1);
    for (const [west,m,color,second] of [[true,-1,C.red,C.yellow],[false,0,C.blue,C.green]]) {
      // a は門のよこ、b は城の中心からの遠さ。
      const put = (a0,a1,b0,b1,y0,y1,c) => west ? solid(-b1,-b0,a0,a1,y0,y1,c) : solid(a0,a1,b0,b1,y0,y1,c);
      const at = (a,y,b,w,h,d,c,o) => west ? deco(-b,y,a,w,h,d,c,PI/2,o) : deco(a,y,b,w,h,d,c,0,o);
      for (const a of [m-3.5,m+2]) [color,C.w1,second].forEach((c,i) => put(a,a+1.5,I,11.1,1.5*i,1.5*(i+1),c));
      put(m-3.5,m+3.5,I,11.1,4.5,H1,color);
      at(m,3.42,9.45,4.3,2.2,3.26,C.w2,{ shape:'arch' });
      put(m-3.5,m+3.5,10.4,11.1,H1,H1+.9,C.w1);
      at(m,H1+2.25,10.75,7.6,2.7,.75,color,{ shape:'gable' });
      at(m,H1+1.75,11.2,1.5,1.5,.3,C.gold,{ shape:'mark' });
      if (west) col(-11.1,-10.4,m-1.9,m+1.9,H1+.9,H1+2.2);
      else col(m-1.9,m+1.9,10.4,11.1,H1+.9,H1+2.2);
      // はね橋と、つっているひも
      put(m-1.9,m+1.9,11.1,14.6,0,.2,C.w3);
      for (let i=0; i<6; i++) at(m,.215,11.4+i*.58,3.8,.03,.06,C.dark,{ shadow:false });
      const rope = Math.hypot(3.3,4.6), tilt = -Math.atan2(3.3,4.6);
      for (const s of [-1.75,1.75]) at(m+s,2.5,12.75,.12,rope,.12,C.dark,{ shape:'rod', tilt });
    }

    // 2. 角の塔。上は柱4本で、城壁の道が通りぬける。北東だけは大きい塔（7.）の下になる。
    for (const [su,sv,color,banner] of [[-1,-1,C.blue,C.yellow],[1,-1,C.green],[1,1,C.red,C.blue],[-1,1,C.yellow,C.blue]]) {
      const u = 8.7*su, v = 8.7*sv, r = 2.3, k = 1.5;
      [color,C.w1,C.w2,C.w1].forEach((c,i) => solid(u-r,u+r,v-r,v+r,1.5*i,1.5*(i+1),c));
      for (const a of [-1,1]) for (const b of [-1,1]) {
        solid(u+(a<0 ? -r : k),u+(a<0 ? -k : r),v+(b<0 ? -r : k),v+(b<0 ? -k : r),H1,9,a*b>0 ? C.w1 : C.w2);
      }
      for (const s of [-1.9,1.9]) {
        deco(u,8.5,v+s,3.1,1,.7,C.w3,0,{ shape:'arch' });
        deco(u+s,8.5,v,3.1,1,.7,C.w3,PI/2,{ shape:'arch' });
      }
      windowAt(u,3.7,v+sv*r,1,1.9,sv<0 ? 'n' : 's');
      windowAt(u+su*r,3.7,v,1,1.9,su<0 ? 'w' : 'e');
      if (!banner) continue;
      solid(u-2.6,u+2.6,v-2.6,v+2.6,9,9.7,color);
      for (const s of [-2.35,2.35]) {
        teeth('u',v+s,u-2.6,u+2.6,9.7,C.w1,.5,.8);
        solid(u+s-.25,u+s+.25,v-.55,v+.55,9.7,10.5,C.w1);
      }
      roof(u,v,3.9,9.7,4.3);
      flag(u,v,14,1.4,banner);
    }

    // 3. 天守。下は ひみつの部屋で、南の低い入口（天井 1.2m）から ほふくで入る。中身は仕事6d2。
    const K = { u0:-1.6, u1:7.8, v0:-7.8, v1:.6 }, under = H2-.9, sill = 1.3125;
    const keep = r => r===0 ? C.blue : r===4 ? C.yellow : [C.w1,C.w2,C.w1,C.w3][Math.floor(rnd()*4)];
    wall(K.u0,K.u1,K.v0,K.v0+1,0,under,8,keep,2.3);
    wall(K.u1-1,K.u1,K.v0+1,K.v1-1,0,under,8,keep,2.3);
    wall(K.u0,K.u0+1,K.v0+1,K.v1-1,0,under,8,keep,2.3);
    wall(K.u0,2.1,K.v1-1,K.v1,0,sill,1,keep,2.3);
    wall(4.1,K.u1,K.v1-1,K.v1,0,sill,1,keep,2.3);
    wall(2.1,4.1,K.v1-1,K.v1,1.2,sill,1,keep,2.3);
    wall(K.u0,K.u1,K.v1-1,K.v1,sill,under,7,r => keep(r+1),2.3);
    solid(K.u0+1,K.u1-1,K.v0+1,K.v1-1,4,under,C.w2);
    for (const v of [-5.6,-3]) windowAt(K.u0,8.2,v,1,1.9,'w');
    for (const u of [.4,3.1,5.8]) windowAt(u,8.4,K.v0,1,1.9,'n');
    for (const u of [.3,5.9]) windowAt(u,3.4,K.v1,1.1,1.9,'s');
    deco(3.1,2.35,K.v1+.06,1.4,1.4,.16,C.gold,0,{ shape:'mark', shadow:false });
    // 中庭の床は明るい市松（見た目だけ）
    for (let i=0; i<6; i++) for (let j=0; j<6; j++) {
      const u = 2.6*i-6.5, v = 2.6*j-6.5;
      if (u<K.u0 || v>-.5) deco(u,.015,v,2.56,.03,2.56,(i+j)%2 ? C.w2 : C.w3,0,{ shadow:false });
    }

    // 4. 中庭 → 城壁（17段。最後の1段が城壁）  5. 城壁の東 → 見晴らし台（15段）
    const D = { u0:-3.8, u1:O+E, v0:-O-E, v1:3.8 };
    stairs(-3.8,.52,0,-.52,2.2,16,0,H1/17,-1,0);
    stairs(I,D.v1,-.6,0,2.2,14,H1,(H2-H1)/15,1);
    solid(-2.8,-.6,D.v1,6,under,H2,C.w1);
    solid(-2.8,-.6,5.7,6,H2,H2+.8,C.red); solid(-3.1,-2.8,D.v1,6,under,H2+.8,C.red);

    // 6. 見晴らし台。北と東の城壁の外まで張り出して 17m 四方。中庭・城壁の道・外の地面の上は柱とアーチで支える。
    const t0 = 6.4+E, t1 = 11+E, s0 = -11-E, s1 = -6.4-E, N = 8.7+E; // 大きい塔（外の角。N はまん中）
    solid(D.u0,t0,D.v0,D.v1,under,H2,C.red); solid(t0,D.u1,s1,D.v1,under,H2,C.red);
    for (let i=0; i<6; i++) for (let j=0; j<6; j++) {
      if (i<5 || j) deco(-1.9+2.6*i,H2+.012,-11.3+2.6*j,2.55,.024,2.55,(i+j)%2 ? C.w1 : C.w2,0,{ shadow:false });
    }
    for (const [u,v,y] of [[-3.4,3.4,0],[.7,3.4,0],[5.5,3.4,0],[-3.4,-10,H1],[-.2,-10,H1],[3,-10,H1],[10,-3.2,H1],[10,.8,H1],[10,3.4,H1]]) {
      solid(u-.4,u+.4,v-.4,v+.4,y,y+1.2,C.blue); solid(u-.4,u+.4,v-.4,v+.4,y+1.2,under,C.w1);
    }
    for (const [a,b,v] of [[-3,.3,3.4],[1.1,5.1,3.4],[5.9,10,3.4],[-3,-.6,-10],[.2,2.6,-10],[3.4,t0-.03,-10]]) {
      deco((a+b)/2,under-.6,v,b-a,1.2,.6,C.w3,0,{ shape:'arch' });
    }
    for (const [a,b] of [[s1,-3.6],[-2.8,.4]]) deco(10,under-.6,(a+b)/2,b-a,1.2,.6,C.w3,PI/2,{ shape:'arch' });
    // 外がわの柱は地面から。東のまん中は、ドミノの橋の場所をあける。
    const A0 = -O-E+.4, B0 = O+E-.4;
    for (const [u,v] of [[-3.4,A0],[1.2,A0],[5.8,A0],[B0,-4.4],[B0,3.4]]) {
      solid(u-.5,u+.5,v-.5,v+.5,0,1.2,C.blue); solid(u-.4,u+.4,v-.4,v+.4,1.2,under-1.2,C.w1); solid(u-.5,u+.5,v-.5,v+.5,under-1.2,under,C.w3);
    }
    for (const [a,b] of [[-2.9,.7],[1.7,5.3],[6.3,t0-.03]]) deco((a+b)/2,under-.6,A0,b-a,1.2,.6,C.w3,0,{ shape:'arch' });
    for (const [a,b] of [[s1,-4.9],[-3.9,2.9]]) deco(B0,under-.6,(a+b)/2,b-a,1.2,.6,C.w3,PI/2,{ shape:'arch' });
    // 大きい塔の足もと。城壁の道が通る角の塔の、外がわに立つ。
    [C.green,C.w1,C.w2,C.red,C.w1,C.w2].forEach((c,i) => { solid(t0,t1,s0,-11,1.5*i,1.5*(i+1),c); solid(11,t1,-11,s1,1.5*i,1.5*(i+1),c); });
    windowAt(N,3.3,s0,1.2,2.1,'n'); windowAt(t1,3.3,-N,1.2,2.1,'e');
    solid(t0-E,t0,-11,-6.4,9,under,C.green); solid(t0,11,s1,-6.4,9,under,C.green);
    for (const v of [-6.6,-3.6,-.6]) {
      solid(-2.6,-1.6,v-.4,v+.4,under-1.6,under-.8,C.w3); solid(-3.5,-1.6,v-.4,v+.4,under-.8,under,C.w3);
    }
    // ぎざぎざは隊長の突進で飛ぶ。西のまん中（v -3.4〜-.4）は はじめから開いている落とし口で、先は中庭。
    into = { pieces:crown };
    teeth('v',D.u0+.3,D.v0,-3.4,H2,C.blue); teeth('v',D.u0+.3,-.4,D.v1,H2,C.blue);
    teeth('u',D.v0+.3,D.u0+1.3,t0,H2,C.blue); teeth('u',D.v1-.3,-.5,D.u1,H2,C.blue);
    teeth('v',D.u1-.3,s1+.7,D.v1-1.3,H2,C.blue);
    into = null;
    for (let i=0; i<7; i++) deco(D.u0+.3,H2+.014,.4*i-3.1,.6,.028,.2,C.gold,-.35,{ shadow:false });

    // 7. 大きい塔と、西 → 北 → 東にまわる22段。隊長たちを倒すまで塔の中にしまう。
    [C.w1,C.w2,C.w1,C.yellow,C.w1,C.w2,C.w1].forEach((c,i) => solid(t0,t1,s0,s1,9+10/7*i,9+10/7*(i+1),c));
    windowAt(N,14.4,s1,1.2,2.3,'s');
    deco(N,17.2,s1+.08,1.7,1.7,.2,C.gold,0,{ shape:'mark', shadow:false });
    const rise = (H3-H2)/22, B = 1.8, hide = B+.1, y1 = H2+rise*11, y2 = H2+rise*20, y3 = H2+rise*21;
    const landing = (u0,u1,v0,v1,y) => solid(u0,u1,v0,v1,y-.75,y,C.w1);
    into = { pieces:steps, from:[hide,0] };
    stairs(t0-B,s0+5.5,0,-.55,B,10,H2,rise,-1);
    into.from = [hide,hide];
    landing(t0-B,t0,s0-B,s0,y1);
    solid(t0-B,t0-B+.3,s0-B,s0,y1,y1+.8,C.red); solid(t0-B+.3,t0,s0-B,s0-B+.3,y1,y1+.8,C.red);
    into.from = [0,hide];
    stairs(t0,s0-B,.575,0,B,8,y1,rise,-1);
    into.from = [-hide,hide];
    landing(t1,t1+B,s0-B,s0,y2);
    solid(t1,t1+B,s0-B,s0-B+.3,y2,y2+.8,C.red); solid(t1+B-.3,t1+B,s0-B+.3,s0,y2,y2+.8,C.red);
    into.from = [-hide,0];
    landing(t1,t1+B,s0,s1-.8,y3);
    solid(t1+B-.3,t1+B,s0,s1-.8,y3,y3+.8,C.red); solid(t1,t1+B-.3,s1-1.1,s1-.8,y3,y3+.8,C.red);
    into = null;

    // 8. てっぺん。柱4本の中に鍵。東の口だけ開いている。
    for (const u of [t0,t1-.7]) for (const v of [s0,s1-.7]) solid(u,u+.7,v,v+.7,H3,22.4,C.w1);
    for (const v of [s0+.35,s1-.35]) deco(N,21.8,v,3.3,1.2,.6,C.w3,0,{ shape:'arch' });
    for (const u of [t0+.35,t1-.35]) deco(u,21.8,-N,3.3,1.2,.6,C.w3,PI/2,{ shape:'arch' });
    solid(t0,t1,s1-.3,s1,H3,H3+.8,C.red); solid(t0,t0+.3,s0,s1-.3,H3,H3+.8,C.red); solid(t0+.3,t1,s0,s0+.3,H3,H3+.8,C.red);
    solid(N-2.7,N+2.7,-N-2.7,2.7-N,22.4,23.1,C.blue);
    for (const s of [-2.45,2.45]) {
      teeth('u',s-N,N-2.7,N+2.7,23.1,C.blue,.5,.8);
      solid(N+s-.25,N+s+.25,-N-.55,.55-N,23.1,23.9,C.blue);
    }
    roof(N,-N,4.4,23.1,5.2);
    flag(N,-N,28.3,2,C.yellow);

    // 南東の角の塔の中に回復の宝箱。見晴らし台の戦いの前に寄れる。
    const treasure = buildChest(G,group,CASTLE,chest,H1);
    kit.finish(); trim.finish();
    crown.finish(); steps.finish();
    steps.list.forEach((_,i) => steps.set(i,0));
    return { group,crown,steps,chest:treasure, deck:{ x0:CX+D.u0, x1:CX+D.u1, z0:CZ+D.v0, z1:CZ+D.v1 } };
  }

  // 城のひみつの部屋「たいこの まねっこ」（2026-12-31 作者の頼み「城の秘密の部屋を作成」。たいこ隊の れんしゅう部屋）。
  // 空とぶ ばちが、4つの たいこを順にたたく → 同じ順にたたく。3回できると、おりが上がって金の宝箱。まちがえると、たいこから びっくりパンチ。
  function buildDrumRoom(G) {
    const T = G.THREE, D = MAP.drums, { clamp, toonMat } = G.util, group = new T.Group(); group.name = 'drum-room'; G.solo.root.add(group);
    const COL = [0xe8453a,0xf6c12b,0x35a85a,0x3a7fd8], mat = toonMat(0xffffff,{ vcol:true, shade:0x9b7f86, gloss:.35 }), cyl = (a,b,h,n = 16,open = false) => new T.CylinderGeometry(a,b,h,n,1,open), Rd = .52, Hd = .78;
    const put = (parent,name,geo,m,x = 0,y = 0,z = 0,line) => { const o = new T.Mesh(geo,m); o.name = name; o.position.set(x,y,z); parent.add(o); if (line) G.util.addOutline(o); return o; };
    const spots = D.at.map(([x,z,a]) => ({ x:D.x+x, z, a }));
    // ----- 部屋のかざり（1つの形）：じゅうたん・金の台・たからの山・たれ幕・ランプ -----
    const P = [], add = (g,c,x,y,z) => P.push([g,c,x-D.x,y,z-D.z]), bx = (x,y,z,w,h,d,c) => add(new T.BoxGeometry(w,h,d),c,x,y,z);
    add(cyl(3.05,3.05,.02,36),0xf2b83c,26.1,.012,D.z-.35); add(cyl(2.88,2.88,.03,36),0xb8323f,26.1,.02,D.z-.35); add(new T.RingGeometry(2.2,2.34,36).rotateX(-PI/2),0xffd98a,26.1,.045,D.z-.35);
    bx(26.1,.07,D.stage-.05,2.5,.14,1.7,0xf2b83c); bx(26.1,.09,D.stage-.05,2.34,.16,1.6,0x6b2740);
    for (const [x,z,r,n] of [[23.2,40.95,.62,5],[29,40.95,.66,6],[22.95,46.1,.42,3],[29.25,46.1,.45,3]]) {   // 金貨の山と、宝石
      add(new T.ConeGeometry(r*1.25,r*.95,11,1,true),0xf0b62e,x,r*.47,z);
      for (let i=0; i<n*4; i++) { const a = i*2.4, k = .2+.95*((i*.37)%1), y = r*.95*(1-k/1.2)+.05; add(cyl(.11,.11,.035,9).rotateX(.5*Math.sin(i*3)).rotateZ(.5*Math.cos(i*5)),i%3 ? 0xffd34d : 0xe9a21f,x+Math.sin(a)*r*k,Math.max(.03,y),z+Math.cos(a)*r*k); }
      [0x3fd0ff,0xff5f8d,0x6be36a].slice(0,n>3 ? 3 : 1).forEach((c,i) => { const a = 1+i*2.1; add(new T.OctahedronGeometry(.15),c,x+Math.sin(a)*r*.7,r*.62,z+Math.cos(a)*r*.7); });
    }
    for (const x of [23.6,28.6]) {   // うしろの壁の たれ幕（たいこのしるし）
      bx(x,3.5,40.32,1.7,.12,.14,0xf2b83c); bx(x,2.55,40.28,1.45,1.8,.07,0x3558a8); bx(x,1.62,40.28,1.45,.14,.09,0xf2b83c);
      add(cyl(.42,.42,.05,18).rotateX(PI/2),0xfff3dc,x,2.65,40.33); add(new T.RingGeometry(.36,.44,18),0xe8453a,x,2.65,40.37); for (const q of [-1,1]) add(new T.BoxGeometry(.09,1,.05).rotateZ(q*.7),0xc98a4a,x,2.65,40.4);
    }
    for (const [x,z] of [[22.62,43.2],[29.58,43.2]]) { const q = x<26 ? 1 : -1; bx(x,2.55,z,.3,.1,.1,0xd18f2b); bx(x+q*.18,2.38,z,.06,.3,.06,0xd18f2b); add(cyl(.2,.26,.08,8),0xd18f2b,x+q*.18,2.24,z); add(cyl(.26,.14,.06,8),0xd18f2b,x+q*.18,1.82,z); }
    put(group,'drum-deco',painted(T,P),mat,D.x,0,D.z);
    const lamp = new T.MeshBasicMaterial({ color:0xffe9a8, fog:false }), glow = new T.MeshBasicMaterial({ color:0xffcf6a, transparent:true, opacity:.2, depthWrite:false, blending:T.AdditiveBlending, fog:false });
    for (const x of [22.8,29.4]) { put(group,'drum-lamp',new T.SphereGeometry(.17,10,8),lamp,x,2.03,43.2); put(group,'drum-glow',new T.SphereGeometry(.55,12,8),glow,x,2.03,43.2); }
    // 入口の のれん（外から見える、たいこのしるし）
    const flap = []; for (let i=0; i<4; i++) flap.push([new T.BoxGeometry(.47,.5-.04*(i%2),.04),i%2 ? 0xd23c3c : 0xe8574d,(i-1.5)*.5,-.25+.02*(i%2),0]); flap.push([new T.BoxGeometry(2.1,.08,.1),0xf2b83c,0,.02,0],[cyl(.17,.17,.02,14).rotateX(PI/2),0xfff3dc,0,-.24,.035]);
    const noren = put(G.solo.root,'drum-noren',painted(T,flap),mat,D.door[0],1.16,47.68);
    // ----- たいこ：色の胴・金のわ・白い皮。皮のしるしは まる・さんかく・しかく・ほし -----
    const mark = [() => new T.CircleGeometry(.24,18),() => new T.CircleGeometry(.3,3,PI/2),() => new T.PlaneGeometry(.42,.42),() => { const q = new T.Shape(); for (let i=0; i<10; i++) { const a = i*PI/5, r = i%2 ? .13 : .3; q[i ? 'lineTo' : 'moveTo'](Math.sin(a)*r,Math.cos(a)*r); } return new T.ShapeGeometry(q); }];
    const drums = spots.map((at,i) => {
      const parts = [[cyl(Rd,Rd*.94,Hd-.1,18,true),COL[i],0,Hd/2,0],[cyl(Rd*.98,Rd*.98,.02,18),0xfff6e4,0,Hd+.005,0]]; for (const y of [.07,Hd-.05]) parts.push([cyl(Rd+.045,Rd+.045,.12,18),0xf2b83c,0,y,0]);
      for (let k=0; k<8; k++) { const a = k*PI/4, m = new T.BoxGeometry(.045,.56,.03).rotateZ(k%2 ? .36 : -.36).translate(0,0,Rd+.01).rotateY(a); parts.push([m,0xfff3dc,0,Hd/2,0]); }
      parts.push([mark[i]().rotateX(-PI/2).rotateY(PI),COL[i],0,Hd+.03,0]);
      const g = new T.Group(); g.position.set(at.x,0,at.z); g.rotation.y = -at.a; group.add(g); const body = put(g,'drum',painted(T,parts),mat,0,0,0,true); body.castShadow = false;
      const beam = put(g,'drum-beam',cyl(Rd*1.25,Rd*.95,2.6,16,true).translate(0,1.3,0),new T.MeshBasicMaterial({ color:COL[i], transparent:true, opacity:0, depthWrite:false, side:T.DoubleSide, blending:T.AdditiveBlending, fog:false }),0,Hd,0); beam.visible = false;
      const wave = put(g,'drum-wave',new T.RingGeometry(.82,1,24).rotateX(-PI/2),new T.MeshBasicMaterial({ color:COL[i], transparent:true, opacity:0, depthWrite:false, side:T.DoubleSide, fog:false }),0,Hd+.05,0); wave.visible = false;
      // たたいたときに上へ出る、大きい しるし（どれが鳴ったか、ひと目で分かるように）
      const sign = put(g,'drum-sign',painted(T,[[new T.CircleGeometry(.56,24),COL[i],0,0,0],[new T.CircleGeometry(.48,24),0xffffff,0,0,.01],[mark[i]().scale(1.15,1.15,1),COL[i],0,0,.02]]),toonMat(0xffffff,{ vcol:true, shade:0xffffff }),0,Hd+1.1,0); sign.visible = false;
      return { i, at, g, body, beam, wave, sign, t:9, foe:null, pos:new T.Vector3(at.x,Hd,at.z) };
    });
    // 空とぶ ばち
    const stick = put(group,'drum-stick',painted(T,[[cyl(.05,.065,.95,8).translate(0,.42,0),0xe0a45c,0,0,0],[new T.SphereGeometry(.17,12,9).translate(0,-.08,0),0xfff3dc,0,0,0],[cyl(.1,.1,.06,8).translate(0,.9,0),0xe8453a,0,0,0]]),mat,D.x,2,D.z-1,true);
    // びっくりパンチ：ばねの先のグローブ
    const punch = new T.Group(), coil = put(punch,'drum-coil',new T.CylinderGeometry(.13,.13,1,8,5,true).rotateX(PI/2).translate(0,0,.5),toonMat(0xc9d2dc,{ shade:0x7c8796, gloss:.6 })), fist = put(punch,'drum-fist',painted(T,[[new T.SphereGeometry(.34,14,10).scale(1,.92,1.05),0xe8453a,0,0,0],[new T.SphereGeometry(.15,10,8).scale(1,.9,1.3),0xc7352c,-.3,.05,.02],[cyl(.24,.27,.2,14).rotateX(PI/2),0xfff3dc,0,0,-.36]]),mat,0,0,1,true); punch.visible = false; group.add(punch);
    // おり：宝箱をかこむ。3回できると天井へ上がる
    const bars = []; for (const a of [-1,1]) for (let i=-3; i<=3; i++) { bars.push([cyl(.05,.05,1.9,6),0xf5b938,i*.36,.95,a*.78]); if (Math.abs(i)<3) bars.push([cyl(.05,.05,1.9,6),0xf5b938,a*1.08,.95,i*.26]); }
    for (const y of [.12,1.9]) bars.push([new T.BoxGeometry(2.3,.1,.12),0xd98427,0,y,.78],[new T.BoxGeometry(2.3,.1,.12),0xd98427,0,y,-.78],[new T.BoxGeometry(.12,.1,1.6),0xd98427,1.08,y,0],[new T.BoxGeometry(.12,.1,1.6),0xd98427,-1.08,y,0]); bars.push([new T.BoxGeometry(2.3,.06,1.7),0xf5b938,0,1.98,0],[new T.BoxGeometry(.6,.62,.1),0xe8453a,0,1,.86],[new T.BoxGeometry(.12,.24,.04),0x3a2618,0,.98,.92]);
    const cage = put(group,'drum-cage',painted(T,bars),mat,D.x,.14,D.stage-.05), gate = G.col.box({ x:D.x, z:D.stage-.05, w:2.3, d:1.7, h:2.1, see:true });
    const chest = buildChest(G,group,WORLD,{ ...D.chest, x:D.x, z:D.stage-.05, yaw:-PI/2 },.17,true);

    // ----- 遊び -----
    let phase = 'sleep', at = 0, round = 0, seq = [], k = 0, last = null, lastT = 0, hits = [], met = false, foes = false, won = false, call = 0, hush = false, from = new T.Vector3(D.x,2,D.z-1), now = G.clock, blow = null, say = '', eyed = false, lastSeq = [];
    const to = new T.Vector3(), [x0,x1,z0,z1] = D.inside, go = q => { phase = q; at = G.clock; };
    const isIn = p => p.y<3.5 && p.x>x0 && p.x<x1 && p.z>z0 && p.z<z1;
    function boom(d,vol = 1) { d.t = 0; G.fx.sfx('drum'+d.i,{ pos:d.pos },vol); }
    function fresh() { seq = []; while (seq.length<D.rounds[round]) { const n = Math.floor(Math.random()*4); if (n!==seq[seq.length-1]) seq.push(n); } }
    function demo() { from.copy(stick.position); k = 0; last = null; hits = []; go('show'); say = 'おてほんを よく みて…（'+(round+1)+'/'+D.rounds.length+'）'; }
    function wake() { if (foes) return; foes = true; for (const d of drums) d.foe = G.enemy.add({ name:'たいこ', x:d.at.x, z:d.at.z, y:0, r:Rd+.05, h:1.9, hp:1e6, weight:1000, armor:true, grab:false, fly:true, solid:true, bar:false, map:false, pose:false, data:{ noLoot:true, drum:d.i },
      onHit(h) { if (h.player && !h.silent && phase==='copy') hits.push(d); else if (h.player && !h.silent && d.t>.25) boom(d,.6); h.dmg = 1; } }); }
    function sleep() { if (!foes) return; foes = false; for (const d of drums) { d.foe.remove(); d.foe = null; } }
    function wrong(d) {
      const p = G.player.pos; go('wrong'); say = 'ちがう！'; G.fx.sfx('iron',{ pos:d.pos },1); G.fx.shake(.12); blow = { d, hit:false, yaw:Math.atan2(p.x-d.at.x,p.z-d.at.z), len:clamp(Math.hypot(p.x-d.at.x,p.z-d.at.z)+.3,.9,3.4) };
      punch.position.set(d.at.x,Hd-.05,d.at.z); punch.rotation.y = blow.yaw; punch.visible = true;
    }
    function open() {
      go('open'); won = true; say = 'ぜんぶ できた！'; G.fx.sfx('powerup',G.player); G.col.remove(gate); sleep();   // たいこは床へしずむ（宝箱への道をあける）
    }
    // たたいた たいこ：当たったら、いちばん正面にある たいこを たたいたことにする（広くふる武器や、銃のねらいの助けで となりに当たっても、ねらった方が鳴る）
    function judge(p) {
      const f = [Math.sin(G.player.yaw),Math.cos(G.player.yaw)], score = d => { const x = d.at.x-p.x, z = d.at.z-p.z, l = Math.hypot(x,z) || 1; return (x*f[0]+z*f[1])/l-l*.12; };
      const d = drums.slice().sort((a,b) => score(b)-score(a))[0]; hits = []; if (d===last || G.clock-lastT<.2) return;
      last = d; lastT = at = G.clock; boom(d); G.fx.sparks({ x:d.at.x, y:Hd+.3, z:d.at.z },COL[d.i],8,3);
      if (d.i!==seq[k]) { wrong(d); return; }
      if (++k<seq.length) { say = 'おなじ じゅんに たたこう！ あと '+(seq.length-k); return; }
      if (++round<D.rounds.length) { lastSeq = seq; go('clap'); say = 'じょうず！ つぎは '+D.rounds[round]+'つ'; G.fx.sfx('getice',G.player,.6); } else open();
    }
    function draw(dt) {
      for (const d of drums) { d.t += dt; const q = clamp(1-d.t/.5,0,1), s = d.t<.32 ? Math.sin(d.t/.32*PI)*(1-d.t/.32) : 0; d.g.scale.set(1+.1*s,1-.26*s,1+.1*s); d.beam.visible = d.wave.visible = q>0; { const e = clamp(d.t/.1,0,1), o = clamp((.62-d.t)/.2,0,1); d.sign.visible = o>0 && phase!=='sleep'; if (d.sign.visible) { d.sign.scale.setScalar(Math.max(.01,(.6+.5*e-.1*clamp((d.t-.1)/.1,0,1))*o)); d.sign.quaternion.copy(d.g.quaternion).invert().multiply(G.camera.quaternion); } } if (q>0) { d.beam.material.opacity = q*.75; d.wave.material.opacity = q*.9; const w = Rd*(1+(1-q)*1.5); d.wave.scale.set(w,1,w); } }
      noren.rotation.x = .05*Math.sin(G.clock*1.6);
    }
    return { group, noren, chest, drums, get phase() { return phase; }, get seq() { return seq; }, get step() { return k; }, get round() { return round; }, get won() { return won; }, get inside() { return isIn(G.player.pos); },
      retire() { sleep(); board(null); },
      update(p) {
        const dt = clamp(G.clock-now,0,.1), door = Math.hypot(p.x-D.door[0],p.z-D.door[1]), inside = isIn(p), t = G.clock-at; now = G.clock;
        if (hush!==(inside && !won)) { hush = !hush; G.fx.quiet(hush); }   // 遊んでいる間は、曲を止めて たいこの音だけにする
        noren.visible = p.y<7 && door<34; group.visible = p.y<5 && (inside || door<11); if (!group.visible && phase==='sleep') { sleep(); if (eyed) { eyed = false; G.roomCam(null); } return ''; }
        draw(dt); const near = !G.cine.active;
        // 部屋のカメラ：入口の上の高い所から、4つの たいこが いつも全部見えるように（うしろのカメラだと、壁に押されて2つしか見えなかった）
        if (inside && !G.player.crawl && p.z<z1-.25) { const s = 1+.3*clamp((p.z-44.6)/1.6,0,1); G.roomCam({ at:[D.x,D.eye[0],D.eye[1]], look:[D.x+(p.x-D.x)*.08,.5,43.55+.75*(s-1)/.3], yaw:PI, tan:D.eye[2] }); eyed = true; }
        else if (eyed) { eyed = false; G.roomCam(null); }
        // 外にいる間は、ときどき中から たいこの音（ひみつの部屋の手がかり）
        if (!won && !inside && door<12 && G.clock>call) { call = G.clock+4.6; const n = Math.floor(Math.random()*4); [0,.22,.44].forEach((s,i) => LOOT.after(s,() => { if (phase==='sleep') boom(drums[(n+i)%4],.5); })); }
        if (phase==='open' || phase==='won') {
          const e = clamp((t-.35)/1.1,0,1); cage.position.y = .14+4.2*e*e*(3-2*e); cage.visible = e<1; stick.position.y = 2+t*1.6; stick.visible = t<1.4; if (phase==='open' && t>1.5) { phase = 'won'; chest.reveal(); G.fx.toast('おりが あいた！'); }
          const f = clamp((t-.2)/1.2,0,1); for (const d of drums) { d.g.position.y = -1.2*f*f; d.g.visible = f<1; } board(null);
          return t<4 && inside ? say : '';
        }
        if (!inside) { if (phase!=='sleep' && t>2.5) { round = 0; phase = 'sleep'; punch.visible = false; sleep(); board(null); } else if (phase==='sleep' && door>7) sleep(); hover(dt); return ''; }
        wake();
        if (phase==='sleep') {
          go('greet'); round = 0; fresh(); say = 'たいこの れんしゅう部屋だ！';
          if (!met) { met = true; if (G.player.alive && firstTime('drums') && G.cine.start({ face:{ x:D.x, z:D.stage } })) { G.cine.shot({ from:{ x:D.x-2.9,y:2.7,z:46.2 }, to:{ x:D.x-1.2,y:2.3,z:46.3 }, look:{ x:D.x+.6,y:.8,z:42 }, lookTo:{ x:D.x,y:.9,z:D.stage }, t:2.4 }); G.cine.title('たいこの まねっこ','ひみつの へや',2.2); } }
        }
        if (phase==='greet' || phase==='clap') { hover(dt); if (phase==='greet' && Math.floor(t/.3)<4 && Math.floor((t-dt)/.3)!==Math.floor(t/.3)) boom(drums[Math.floor(t/.3)],.7); if (near && t>(phase==='greet' ? 1.6 : 1.1)) { if (phase==='clap') fresh(); demo(); } }
        else if (phase==='show') {
          const B = D.beat[round], lead = .5, u = (t-lead)/B, n = Math.floor(u);
          if (t<lead) { to.copy(drums[seq[0]].pos); to.y += 1.1; stick.position.lerpVectors(from,to,t/lead); stick.rotation.set(0,0,.5); }
          else if (n>=seq.length) { go('copy'); say = 'おなじ じゅんに たたこう！ あと '+seq.length; G.fx.sfx('go',G.player,.5); }
          else {
            const a = drums[seq[n]].pos, b = drums[seq[Math.min(n+1,seq.length-1)]].pos, f = u-n, s = f<.18 ? f/.18 : 1; if (k<=n) { k = n+1; boom(drums[seq[n]]); }
            to.copy(a); if (f>.35) to.lerp(b,(f-.35)/.65); stick.position.copy(to); stick.position.y = Hd+.2+(f<.35 ? .9*s*Math.min(1,f*3.4) : .9*(1-Math.pow(Math.max(0,(f-.72)/.28),2)*.95)); stick.rotation.set(0,0,.5-.5*Math.cos(f*2*PI));
          }
          if (phase==='copy') k = 0;
        } else if (phase==='copy') { hover(dt); if (hits.length) judge(p); if (phase==='copy' && t>D.idle) demo(); }
        else if (phase==='wrong') {
          const o = blow, e = t<.14 ? t/.14 : t<.45 ? 1 : clamp(1-(t-.45)/.3,0,1), l = Math.max(.05,e*o.len); coil.scale.set(1,1,l); fist.position.z = l+.2; punch.visible = e>0; hover(dt);
          if (!o.hit && t>.1) { o.hit = true; const x = o.d.at.x+Math.sin(o.yaw)*o.len, z = o.d.at.z+Math.cos(o.yaw)*o.len; G.enemy.area({ x, y:p.y, z },1.2,{ dmg:D.hit, kb:D.kb, ub:true }); }
          if (t>1.5) { fresh(); demo(); }
        }
        board(phase==='show' ? seq.map((i,n) => ({ i, st:n<k ? n===k-1 ? 'now' : 'on' : 'hide' })) : phase==='copy' ? seq.map((i,n) => ({ i, st:n<k ? 'on' : n===k ? 'next' : 'hide' })) : phase==='clap' ? lastSeq.map(i => ({ i, st:'on' })) : phase==='wrong' ? seq.map((i,n) => ({ i, st:n<k ? 'on' : n===k ? 'miss' : 'hide' })) : null);
        return say;
      } };
    // 画面の上に、たたく順のしるしを出す。お手本の間は たたいた分が見え、自分の番では当たった分だけ見える
    function board(list) { if (G.notes) G.notes(list && list.map(q => ({ shape:q.i, color:COL[q.i], state:q.st }))); }
    function hover(dt) { to.set(D.x+Math.sin(G.clock*1.3)*.5,2.35+Math.sin(G.clock*2.6)*.12,D.z-2.3); stick.position.lerp(to,Math.min(1,dt*4)); stick.rotation.set(0,0,.35+.12*Math.sin(G.clock*3)); }
  }

  // 車体は丸い車輪やボイラーを含めて1両1回で描く。留置車も客車の形を共用。
  function trainModels(G) {
    const T = G.THREE, { w,d,h,low } = MAP.track.train;
    const metal = G.util.M(0xffffff,{ vertexColors:true, roughness:.55 });
    const gold = 0xffbd2c, red = 0xd33a2c, ink = 0x20324b, blue = 0x215ebe;
    function model(engine) {
      const parts = [];
      const box = (x,y,z,a,b,c,color) => parts.push([G.util.BX(a,b,c),color,x,y,z]);
      function round(x,y,z,r,l,color,axis) {
        const g = new T.CylinderGeometry(r,r,l,8);
        if (axis==='z') g.rotateX(PI/2);
        parts.push([g,color,x,y,z]);
      }
      box(0,(1.12+low)/2,0,w-.72,1.12-low,d-.08,ink);
      box(0,1.14,0,w,.16,d,red);
      for (const sign of [-1,1]) {
        for (const z of [-1.5,0,1.5]) {
          // 車輪の裏側や重なる円柱を省き、外側の円盤に赤と金の飾りを重ねる。
          const tire = new T.CylinderGeometry(.43,.43,.33,8,1,true).rotateZ(PI/2);
          parts.push([tire,ink,sign*.99,low+.43,z]);
          for (const [x,r,color] of [[1.155,.43,ink],[1.19,.31,red],[1.22,.15,gold]])
            parts.push([new T.CircleGeometry(r,8).rotateY(sign*PI/2),color,sign*x,low+.43,z]);
        }
        box(sign*1.22,.79,0,.05,.12,3,gold);
      }
      const len = engine ? 1.85 : d, mid = (len-d)/2;
      box(0,1.94,mid,w-.23,1.46,len-.08,engine ? red : 0x209879);
      box(0,1.58,mid,w-.19,.13,len,gold);
      box(0,h-.19,mid,w,.38,len,engine ? gold : blue);
      box(0,2.63,mid,w-.08,.08,len-.04,ink); // 端の面は、屋根より 2cm 内、車体より 2cm 外
      for (let i=0; i<(engine ? 1 : 3); i++) {
        const z = engine ? mid : (i-1)*1.36;
        box(0,2.15,z,w-.15,.91,1.11,ink);
        box(0,2.15,z,w-.12,.74,.94,0x86c9dd);
        box(0,2.38,z,w-.08,.09,.96,0xc0ebff);
      }
      if (engine) {
        // ボイラーの両脇に手すりと踏み板。運転席から煙突まで平らな屋根が続く。
        box(0,h-.08,.26,w,.16,1.21,blue);
        for (const sign of [-1,1]) {
          box(sign*1.02,2.4,.84,.12,.13,2.54,gold);
          box(sign*1.02,1.39,.84,.16,.36,2.54,blue);
          for (const z of [.1,1.93]) box(sign*1.02,1.8,z,.11,1.2,.11,ink);
        }
        round(0,1.86,.79,.81,2.42,blue,'z');
        for (const z of [.14,1.18,1.95]) round(0,1.86,z,.84,.11,gold,'z');
        round(0,1.86,2.03,.7,.12,ink,'z');
        round(0,1.86,2.14,.46,.12,0xffde3f,'z');
        round(0,1.86,2.21,.32,.04,0xfff395,'z');
        round(0,2.68,1.4,.28,.46,ink);
        round(0,2.91,1.4,.4,.18,ink);
        box(0,.82,2.1,w,.82,.2,red);
        for (let i=-2; i<=2; i++) box(i*.43,.82,2.21,.09,.71,.03,gold);
      }
      const geo = painted(T,parts,'color');
      const m = new T.Mesh(geo,metal);
      m.receiveShadow = true;
      return m;
    }
    return { engine:model(true), coach:model(false) };
  }

  // 隠し部屋の電球と、その光。横穴（わくの内がわ）を通った光だけが、トンネルの向かいの壁に落ちる。
  // 光は「うしろの色 ×（1＋明るさ）」で重ねるので、板の継ぎ目や鉛筆がそのまま見える。光（Light）もテクスチャも足さない。
  function drawerLamp(G,group) {
    const T = G.THREE, { sill } = MAP.track, at = new T.Vector3(15.3,5.55,6.7), cord = 1.05;
    const lit = new T.Group(), pos = [], nor = [], out = [];
    lit.name = 'drawer-light'; group.add(lit);
    // 四角い面を1枚。o は角、u・v は辺。through＝1 は横穴ごしに照らされる面。
    function face(o,u,v,through) {
      const a = new T.Vector3(...o), b = a.clone().add(new T.Vector3(...u)), d = a.clone().add(new T.Vector3(...v)), c = b.clone().add(d).sub(a);
      const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
      // 2枚重ねて、明るさを（1＋明るさ）の2乗まで上げる。
      for (let k=0; k<2; k++) for (const p of [a,b,c,a,c,d]) { pos.push(p.x,p.y,p.z); nor.push(n.x,n.y,n.z); out.push(through); }
    }
    face([4.69,0,11.7],[0,0,-16.01],[0,6.6,0],1);
    face([4.69,0,-4.31],[13.1,0,0],[0,6.6,0],1);
    face([4.69,6.59,-4.31],[13.1,0,0],[0,0,16],1);
    face([9.77,.16,11],[0,0,-5.97],[0,6.4,0],0);
    face([14.03,.16,.82],[3.75,0,0],[0,6.4,0],0);
    face([17.78,.16,.82],[0,0,10.16],[0,6.4,0],0);
    face([13.7,.16,10.98],[-3.93,0,0],[0,6.4,0],0);
    face([17.78,3.5,10.98],[-4.08,0,0],[0,3.1,0],0);
    face([9.77,.16,10.98],[8.01,0,0],[0,0,-10.16],0);
    for (const deg of [15,45,75]) {
      const s = Math.sin(deg*PI/180), c = Math.cos(deg*PI/180);
      face([14-4.08*s-1.08*c,.16,5-4.08*c+1.08*s],[2.16*c,0,-2.16*s],[0,sill-.16,0],0);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
    geo.setAttribute('through',new T.Float32BufferAttribute(out,1));
    const from = { value:at.clone() };
    const wash = new T.Mesh(geo,new T.ShaderMaterial({
      uniforms:{ from, sill:{ value:sill } }, transparent:true, depthWrite:false, side:T.DoubleSide,
      blending:T.CustomBlending, blendSrc:T.DstColorFactor, blendDst:T.OneFactor,
      vertexShader:`attribute float through; varying vec3 p, n; varying float k;
        void main() { p = (modelMatrix*vec4(position,1.)).xyz; n = normal; k = through; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader:`uniform vec3 from; uniform float sill; varying vec3 p, n; varying float k;
        void main() {
          vec3 d = p-from; float r = length(d), g = max(dot(n,-d)/r,0.);
          if (k>.5) {
            // 横穴は、(14,5) から 4.35m の円の4分の1。光の線が円を出る所の高さと左右で、通るかを決める。
            vec2 o = from.xz-vec2(14.,5.), h = d.xz;
            float a = dot(h,h), b = dot(o,h), t = (-b+sqrt(max(b*b-a*(dot(o,o)-18.9),0.)))/a;
            vec3 q = from+d*t; float e = .07;
            g = (.35+.65*g)*smoothstep(-e,e,q.y-sill-.02)*smoothstep(-e,e,6.34-q.y)*smoothstep(-e,e,13.93-q.x)*smoothstep(-e,e,4.88-q.z)*step(t,1.);
            g *= 1.3/(1.+r*r*.004);
          } else g = (.25+.75*g)*1.02/(1.+r*r*.035);
          // 木の色は赤が強いので、緑と青を多めに持ち上げて、電球の黄色みにする。
          gl_FragColor = vec4(min(vec3(.56,.8,.74)*g,1.),1.);
        }` }));
    wash.renderOrder = -1; lit.add(wash); // 煙より先に描く（煙まで明るくしない）
    // コードと口金は1つにまとめる。電球とにじみは光る色。
    const hang = new T.Group(), dark = 0x39271f;
    hang.position.set(at.x,at.y+cord,at.z); lit.add(hang);
    hang.add(new T.Mesh(painted(T,[[new T.CylinderGeometry(.025,.025,cord-.3,5),dark,0,-(cord-.3)/2,0],
      [new T.CylinderGeometry(.13,.16,.3,8),0xd9a441,0,-cord+.36,0],[new T.CylinderGeometry(.2,.2,.05,8),dark,0,-.02,0]],'color'),
      G.util.M(0xffffff,{ vertexColors:true })));
    const bulb = new T.Mesh(new T.SphereGeometry(.24,10,8),new T.MeshBasicMaterial({ color:0xfff2c4, fog:false }));
    bulb.position.y = -cord; bulb.scale.y = 1.15; hang.add(bulb);
    const halo = new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({ transparent:true, depthWrite:false, blending:T.AdditiveBlending,
      vertexShader:'varying vec2 q; void main() { q = position.xy*2.; vec4 c = modelViewMatrix*vec4(0.,0.,0.,1.); c.xy += position.xy*3.4; c.z += .3; gl_Position = projectionMatrix*c; }',
      fragmentShader:'varying vec2 q; void main() { float a = max(1.-length(q),0.); gl_FragColor = vec4(vec3(1.,.72,.32)*(a*a*.55+a*a*a*a*.5),1.); }' }));
    halo.position.y = -cord; halo.frustumCulled = false; hang.add(halo);
    // 電球は少しゆれて、壁の光もいっしょに動く。近くにいるときだけ描く。
    return function update(p) {
      lit.visible = p.y<9 && Math.hypot(p.x-9,p.z-3)<30;
      if (!lit.visible) return;
      const t = G.clock, w = .1;
      hang.rotation.set(w*.6*Math.sin(t*1.9),0,w*Math.sin(t*2.3));
      from.value.set(hang.position.x+cord*Math.sin(hang.rotation.z),at.y,hang.position.z-cord*Math.sin(hang.rotation.x));
    };
  }

  // 引き出しの下二段。曲がり角の内側だけ、壁の上を横穴にする。
  function buildTunnel(G,group,{box,plain}) {
    const T = G.THREE, { sill } = MAP.track, oak = 0xa06139, trim = 0xd39854;
    function wall(x0,x1,z0,z1,y0=0,h=6.6) {
      const x=(x0+x1)/2, z=(z0+z1)/2, w=x1-x0, d=z1-z0;
      box(x,(y0+h)/2,z,w,h-y0,d,oak,0,plain,true); // 影を落とす（部屋の中に日が差さない）
      G.col.box({ x,z,w,d,y0,h });
    }
    wall(3.5,4.5,-5.3,11.7);
    wall(3.5,18.5,-5.3,-4.5);
    wall(17.8,18.5,.2,11.7);
    wall(9.3,9.75,5,11);
    wall(14,18.4,.3,.8);
    wall(9.2,13.7,11,11.7);
    wall(13.7,18.3,11,11.7,3.5);
    for (const deg of [15,45,75]) {
      const yaw=deg*PI/180, s=Math.sin(yaw), c=Math.cos(yaw);
      const x=14-4.35*s, z=5-4.35*c;
      box(x,sill/2,z,2.5,sill,.5,oak,yaw);
      G.col.box({ x,z,w:2.5,d:.5,h:sill,yaw });
      // 横穴の木のわく：下の台・その下の細い板・上の板。
      box(x,sill-.07,z,2.6,.18,.7,trim,yaw);
      box(x,sill-.24,z,2.55,.16,.58,0x8a5230,yaw);
      box(x,6.47,z,2.6,.26,.62,trim,yaw);
    }
    box(9.5,(sill+6.6)/2,4.98,.64,6.6-sill,.18,trim);
    box(14.02,(sill+6.6)/2,.52,.18,6.6-sill,.66,trim);
    for (const y of [.35,2.9,5.94]) {
      box(4.53,y,3.55,.09,.18,16.1,trim);
      box(11.5,y,-4.47,14,.18,.09,trim);
    }
    for (const z of [-2,1.6,5.2,8.8]) box(4.51,3.3,z,.045,6.6,.07,0x753f29);
    for (const x of [6.5,10,13.5,17]) box(x,3.3,-4.49,.07,6.6,.045,0x753f29);
    // 木のさんに挟まった色えんぴつ。
    for (const [z,color] of [[5,0x288578],[9,0x2e63b8]]) {
      box(4.58,1.95,z,.14,.29,3.2,color,0,plain,false,.22);
      box(4.58,2.32,z-1.61,.18,.33,.35,0xe7967c,0,plain,false,.22);
      box(4.58,1.57,z+1.69,.13,.18,.36,0xe6b572,0,plain,false,.22);
      box(4.58,1.51,z+1.91,.12,.09,.15,color,0,plain,false,.22);
    }
    // 積み木の門。開口の内側に出っ張らせない。
    for (const x of [4,9.7]) for (let j=0;j<5;j++)
      box(x,.66+j*1.32,11.94,.98,1.29,.6,[0x285790,0x2f9a57,0xe79932][j%3]);
    for (let i=-3;i<=3;i++) box(6.85+.97*i,7.19,12,.95,1.15,.73,
      i===0 ? 0xf2c230 : i%2 ? 0x2e63b8 : 0x2f9a57);
    for (const s of [-1,1]) box(6.85+s*.19,7.18,12.38,.1,.12,.59,0x50322b,PI/2,plain,false,s*.76);

    const leaf = new T.Group(), panel = boxes(G,leaf);
    leaf.name='drawer-exit'; leaf.position.set(16.05,0,12.2); group.add(leaf);
    function face(draw,x,y,z) {
      draw(x,y,z,4.5,3.38,.28,0xb37540,0,undefined,true);
      draw(x,y,z+.27,1.8,.48,.32,0x74402a,0,undefined,true);
      draw(x,y+.1,z+.46,1.74,.37,.16,trim,0,undefined,true);
    }
    for (const x of [11.45,16.05]) face(box,x,5.4,12.06);
    face(box,11.45,1.69,12.06);
    face(panel.box,0,1.69,-.14); panel.finish();
    const door = G.col.box({ x:16.05,z:12.06,w:4.5,d:.28,h:3.38 });
    const room = new T.Group(), inside = boxes(G,room), draw = inside.box;
    room.name='drawer'; group.add(room);
    // 便せんと切手、青い帯の消しゴム、二つのクリップ。飛びおりる角を空ける。
    draw(13.75,.025,5.9,8,.05,10.2,0xce995b);
    for (const x of [10.5,12,13.5,15,16.5]) draw(x,.052,5.9,.03,.009,10.2,oak);
    draw(14.6,.085,5.3,3,.06,2.1,0xe8d8b0,.26);
    for (let i=0;i<4;i++) draw(14.45,.12,4.9+.32*i,1.65,.01,.045,0x6895ae,.26);
    draw(15.56,.13,4.47,.62,.04,.63,0x22618c,.26);
    draw(15.56,.16,4.47,.38,.03,.38,0xf4af37,1);
    draw(16.9,.26,2.25,1.1,.42,2.4,0xb4cde0);
    draw(16.9,.27,2.12,1.13,.45,1.57,0x305cb2);
    for (const [x,z,color] of [[10.6,7.9,0x247468],[16.9,7,0x6c5297]]) {
      for (const u of [-.26,0,.26]) draw(x+u,.1,z,.085,.09,u?1.55:1,color);
      draw(x,.1,z+.74,.58,.09,.09,color);
      draw(x-.13,.1,z-.73,.32,.09,.09,color);
      draw(x,.1,z-.6,.09,.09,.28,color);
    }
    const chest = buildChest(G,room,WORLD,MAP.track.drawer,0,true);
    inside.finish();
    const lamp = drawerLamp(G,group);
    let found=false, until=0, opening=null, open=false;
    return function update(p) {
      room.visible = p.y<7 && ((p.x>3 && p.x<19 && p.z>-5.3 && p.z<12.3) ||
        (opening!==null && Math.hypot(p.x-16,p.z-12)<18));
      lamp(p);
      if (!found && p.y<sill && p.x>9.75 && p.x<17.8 && p.z>.8 && p.z<11 &&
          (p.x>=14 || p.z>=5 || Math.hypot(p.x-14,p.z-5)<4.1)) {
        found=true; until=G.clock+2; chest.reveal();
      }
      if (found && G.player.ground) chest.check(p);
      if (opening===null && found && p.x>13.8 && p.x<18.3 && p.z>=10.72 && p.z<11.92 && p.y<3.5) {
        opening=G.clock; G.col.remove(door);
      }
      if (opening!==null && !open) {
        const t = Math.min(1,(G.clock-opening)/.6);
        leaf.rotation.x=t*t*PI/2;
        if (t===1) {
          open=true;
          G.col.box({ x:16.05,z:13.89,w:4.5,d:3.38,h:.28 });
        }
      }
      if (G.clock<until) return 'ひみつの ひきだし！';
      if (G.clock<chest.until) return 'たからばこを あけた！';
    };
  }

  // 直線の接点と角の二等分線から円弧を求める。車両・線路・警笛は同じ道を使う。
  function railway(G,group) {
    const { route } = MAP.track, pts = [];
    const bends = route.map(([x,z,r],i) => {
      const [u,v] = route[(i+route.length-1)%route.length], [a,b] = route[(i+1)%route.length];
      const from = Math.atan2(x-u,z-v), to = Math.atan2(a-x,b-z);
      const turn = Math.atan2(Math.sin(to-from),Math.cos(to-from));
      const trim = r*Math.tan(Math.abs(turn)/2);
      return { from,turn,r, x0:x-trim*Math.sin(from), z0:z-trim*Math.cos(from),
        x1:x+trim*Math.sin(to), z1:z+trim*Math.cos(to) };
    });
    // 床に向いた底面と、つながったレールの切り口を省く。レールとまくら木を各1回で描く。
    function strip(ends) {
      const g = G.util.BX(1,1,1), normal = g.attributes.normal;
      g.setIndex(Array.from(g.index.array).filter(i => normal.getY(i)>=0 && (ends || !normal.getZ(i))));
      return boxes(G,group,g);
    }
    const rails=strip(false), sleepers=strip(true);
    function rail(x,z,yaw,d) {
      rails.box(x,.22,z,.19,.16,d+.03,0xe0aa54,yaw);
      G.col.box({ x,z,yaw,w:.19,d,h:.3,y0:.14 });
    }
    function tie(x,z,yaw) {
      sleepers.box(x,.07,z,2.8,.14,.47,0x51372e,yaw);
      G.col.box({ x,z,yaw,w:2.8,d:.47,h:.14 });
    }
    bends.forEach(({x1:x,z1:z},i) => {
      const { x0,z0,from,turn,r } = bends[(i+1)%bends.length];
      const dx = x0-x, dz = z0-z, len = Math.hypot(dx,dz), n = Math.ceil(len), ties = Math.round(len*.75);
      for (let j=0; j<n; j++) pts.push([x+dx*j/n,0,z+dz*j/n]);
      for (let j=0; j<ties; j++) tie(x+dx*(j+.5)/ties,z+dz*(j+.5)/ties,from);
      for (const u of [-.82,.82]) rail(x+dx/2+u*Math.cos(from),z+dz/2-u*Math.sin(from),from,len);
      if (!r) return;
      const radius = Math.sign(turn)*r, cx = x0+radius*Math.cos(from), cz = z0-radius*Math.sin(from);
      const steps = Math.ceil(r*Math.abs(turn)/.94), da = turn/steps;
      for (let j=0; j<steps; j++) {
        const a = from+da*j, b = a+da/2;
        pts.push([cx-radius*Math.cos(a),0,cz+radius*Math.sin(a)]);
        tie(cx-radius*Math.cos(b),cz+radius*Math.sin(b),b);
        for (const t of [radius-.82,radius+.82]) {
          const d = t*Math.cos(da/2);
          rail(cx-d*Math.cos(b),cz+d*Math.sin(b),b,2*t*Math.sin(da/2)-.012);
        }
      }
    });
    rails.finish(); sleepers.finish();
    const path = G.col.path(pts,{loop:true});
    // 曲がり角の先も線路に沿って測る。50cm ごとの短い線分に投影する。
    const n = Math.ceil(path.len*2), step = path.len/n;
    const samples = Array.from({length:n},(_,i) => path.at(i*step));
    function nearest(x,z) {
      let best = 1.6**2, at = -1;
      for (let i=0; i<n; i++) {
        const a = samples[i], u = x-a.x, v = z-a.z;
        if (Math.abs(u)>2.1 || Math.abs(v)>2.1) continue;
        const b = samples[(i+1)%n], dx = b.x-a.x, dz = b.z-a.z;
        const f = G.util.clamp((u*dx+v*dz)/(dx*dx+dz*dz),0,1);
        const d = (u-f*dx)**2+(v-f*dz)**2;
        if (d<=best) { best=d; at=(i+f)*step; }
      }
      return at;
    }
    return { path,nearest };
  }

  function crossings(G,group,kit,materials,road) {
    const T = G.THREE, { box,solid } = kit, { blocks,colors } = materials;
    const { train,crossings } = MAP.track, { speed,warning,swing,d,pitch } = train;
    const parts = [], yellow = 0xffc32d, black = 0x273549;
    // しま模様の境目で箱同士が接する面を省き、両端だけふさぐ。
    const stripe = G.util.BX(.23,.24,1);
    stripe.setIndex(Array.from(stripe.index.array).filter(i => !stripe.attributes.normal.getZ(i)));
    for (const y of [0,1.1]) {
      for (let j=0; j<6; j++) parts.push([stripe,j%2 ? yellow : black,0,y,.5+j]);
      parts.push([new T.PlaneGeometry(.23,.24).rotateY(PI),black,0,y,0],
        [new T.PlaneGeometry(.23,.24),yellow,0,y,6]);
    }
    for (const z of [.15,3,5.85]) parts.push([G.util.BX(.18,.92,.17),black,0,.55,z]);
    const arms = new T.InstancedMesh(painted(T,parts,'color'),G.util.M(0xffffff,{vertexColors:true}),8);
    const lights = new T.InstancedMesh(new T.SphereGeometry(.27,6,4),new T.MeshBasicMaterial({color:0xffed38}),8);
    const stamp = new T.Object3D();
    arms.name = 'barriers'; group.add(arms,lights);
    const gates = crossings.map(([x,z],i) => {
      const south = z===66, yaw = south ? PI/2 : 0;
      solid(x,z,south?5:4,south?4:5,.36,0xbe8341,undefined,.31);
      const sides = [-1,1].map(sign => {
        const u = x+(south?0:sign*3), v = z+(south?sign*3:0);
        const px = u-(south?sign*3:0), pz = v-(south?0:sign*3);
        solid(px,pz,.38,.38,3.5,black);
        for (let j=0; j<4; j++) box(px,.4+.8*j,pz,.42,.36,.42,yellow);
        for (const tilt of [-1,1]) box(px,3.45,pz,.17,.26,1.86,yellow,yaw,undefined,false,tilt*.76);
        // 東は柵がないので、街道側の腕の先にも受け柱を残す。
        if (x===42 && z===46 && sign===1) {
          solid(u,v+3,.38,.38,1,black);
          box(u,.75,v+3,.42,.36,.42,yellow);
        }
        if (i===3) {
          for (const [mid,len] of [[4.5,2.6],[13.2,2]]) {
            solid(u,mid,.2,len,1.2,0x35638a);
            box(u,1.15,mid,.27,.14,len+.04,yellow); // 上と端の面を、青い板から 2cm 出す
          }
        }
        return { sign,px,pz,yaw:yaw+(sign<0 ? PI : 0),col:null,
          wall:{ x:u,z:v,w:6.2,d:.3,h:2.4,yaw:south?0:PI/2,see:true } };
      });
      // 西の北側は駅。南の柵は線路の外側。
      if (south || x===4) for (const s of [-1,1]) {
        if (!south && s<0) continue;
        for (let j=0; j<5; j++) {
          const a = s*(4.1+1.65*j);
          solid(x+(south?a:-3),z+(south?3:a),south?1.65:1,south?1:1.65,
            j%2 ? 2.7 : 3.7,colors[((south?3:2)+j)%4],blocks);
        }
      }
      return { pos:new T.Vector3(x,2.6,z),south,sides,at:road.nearest(x,z),bell:-1 };
    });
    function under(p,wall) {
      return p.y<2.4 && Math.abs(p.x-wall.x)<=(wall.yaw ? .3 : 3.1) && Math.abs(p.z-wall.z)<=(wall.yaw ? 3.1 : .3);
    }
    return function update(t,distance,p) {
      let index=0,lit=0;
      const len = road.path.len;
      for (const gate of gates) {
        const { pos,south,at,sides } = gate;
        const passed = (distance-at+1.5*len)%len-len/2;
        const before = passed+d/2+warning, after = passed-d/2-2*pitch-2.5;
        const closed = G.util.clamp(Math.min(before/(speed*swing),1-after/(speed*swing)),0,1);
        const dx = Math.abs(p.x-pos.x), dz = Math.abs(p.z-pos.z);
        const inside = p.y<2.4 && (south?dz:dx)<3 && (south?dx:dz)<=3.1;
        if (closed && dx*dx+dz*dz<=225 && t>=gate.bell) {
          G.fx.sfx('tick',gate,.75); gate.bell=t+.4;
        }
        for (const side of sides) {
          const { wall,px,pz,yaw } = side;
          stamp.position.set(px,1.1,pz);
          stamp.rotation.set((closed-1)*PI/2,yaw,0,'YXZ'); stamp.updateMatrix();
          arms.setMatrixAt(index++,stamp.matrix);
          if (closed && t*3%1<.6) lights.setMatrixAt(lit++,stamp.matrix.makeTranslation(px,2.64,pz));
          // 中の人には両側を開ける。下りた腕の真下に敵がいたら、その腕だけ待つ。
          if (closed<1 || inside || under(p,wall) || G.enemy.list.some(e => e.alive && under(e.pos,wall))) {
            if (side.col) { G.col.remove(side.col); side.col=null; }
          } else if (!side.col) {
            side.col = G.col.box(wall);
          }
        }
      }
      lights.count=lit; lights.visible=lit>0;
      arms.instanceMatrix.needsUpdate = lights.instanceMatrix.needsUpdate = true;
    };
  }

  function runTrain(G,models,road,gates) {
    const T = G.THREE, { speed,pitch,h,w,d,low } = MAP.track.train, start = G.clock;
    const { path,nearest } = road;
    const cars = [models.engine,models.coach,models.coach.clone()].map((mesh,i) => {
      mesh.name = 'train-'+i;
      const p = path.at(-i*pitch);
      return G.col.mover({ x:p.x,y:0,z:p.z,yaw:p.yaw,mesh,parts:[{ w,d,h,y0:low,ledge:true }] });
    });
    const smoke = new T.InstancedMesh(new T.SphereGeometry(1,8,5),
      new T.MeshBasicMaterial({color:0xfff6e3,transparent:true,opacity:.72,depthWrite:false}),4);
    const lamp = part(G,models.engine,'headlight',new T.CircleGeometry(.45,10),
      new T.MeshBasicMaterial({color:0xffec31}),0,1.86,2.24);
    models.engine.add(smoke);
    const puff = new T.Object3D(), engine = { pos:models.engine.position };
    let touch = -2, horn = -1;
    return function update(p) {
      const t = G.clock-start, distance = t*speed;
      for (let i=0; i<cars.length; i++) {
        const q = path.at(distance-i*pitch);
        cars[i].set(q.x,0,q.z,q.yaw);
      }
      const { x,z,yaw } = cars[0], s = Math.sin(yaw), c = Math.cos(yaw);
      const a = (p.x-x)*s+(p.z-z)*c, b = (p.x-x)*c-(p.z-z)*s;
      const at = p.y<2 && Math.hypot(p.x-x,p.z-z)<18 ? nearest(p.x,p.z) : -1;
      const warn = at>=0 && (at-distance%path.len+path.len)%path.len<=15+d/2;
      lamp.visible = warn && t*3%1<.6;
      if (warn && t>=horn) { G.fx.sfx('go',engine,.85); horn=t+1; }
      // 押され続けている間は再発しない。ガード・回避も本体に任せる。
      if (p.y<2 && a>1 && a<d/2+.8 && Math.abs(b)<w/2+.4) {
        if (t-touch>1) {
          const sign = b<0 ? -1 : 1, k = .5/Math.hypot(.6,1);
          G.enemy.area({ x:p.x-k*(.6*s+sign*c),y:p.y+.8,z:p.z-k*(.6*c-sign*s) },1,{ dmg:15,kb:12,up:4 });
        }
        touch=t;
      }
      // 兵と砲兵も正面で押される。直線の終わりまで運ばれないよう、自分の足で横へ抜ける（ゼンマイは丸くて、ひとりでに外れる）。
      for (const e of G.enemy.list) {
        if (!e.alive || (e.name!=='ダンボール兵' && e.name!=='けしごむ砲兵') || e.pos.y>=h) continue;
        const u=e.pos.x-x, v=e.pos.z-z, front=u*s+v*c, side=u*c-v*s;
        if (front>1 && front<d/2+.6 && Math.abs(side)<w/2+.55) {
          const sign = side<0 ? -1 : 1;
          e.data.trainUntil=G.clock+.15;
          e.data.trainX=sign*c; e.data.trainZ=-sign*s;
        }
      }
      for (let i=0; i<smoke.count; i++) {
        const age = (t+i/smoke.count)%1;
        puff.position.set(.08*Math.sin(i*3),h+.15+age*1.7,1.4-age*2.8);
        puff.scale.setScalar(.13+.24*Math.sin(age*PI));
        puff.updateMatrix(); smoke.setMatrixAt(i,puff.matrix);
      }
      smoke.instanceMatrix.needsUpdate = true;
      gates(t,distance,p);
    };
  }

  function buildTrack(G,materials) {
    const { station,parked,train,chair } = MAP.track;
    const layout = plan(MAP.track,23,32,38,68), group = layout.group(G,'track');
    const kit = terrain(G,group,layout,materials), {box,solid} = kit, {blocks} = materials;
    const road = railway(G,group), models = trainModels(G);
    const move = runTrain(G,models,road,crossings(G,group,kit,materials,road));
    // 北東は城の大きい塔が立っている。
    for (const [x,z] of [[9.6,33.6],[9.6,60.4],[36.4,60.4]]) {
      solid(x,z,3.6,3.6,1.8,0xe6aa3c,blocks);
      solid(x,z,3,3,3.8,0x285790,blocks,1.8);
    }
    const car = models.coach.clone();
    car.scale.y = parked.h/train.h;
    car.position.set(parked.x,0,parked.z);
    group.add(car);
    box(parked.x,.21,parked.z,train.w-.26,.42,train.d-.15,0x71402a);
    G.col.box({ x:parked.x,z:parked.z,w:train.w,d:train.d,h:parked.h,ledge:true });

    const { w,d,h,x,z } = station;
    solid(x,z,w,d,h,0x287692,blocks);
    box(x,h-.22,z,w+.06,.4,d+.06,0xffbb26);
    for (const sign of [-1,1]) {
      box(x,h+.024,z+1.12+sign*.27,.18,.04,.99,0x65ffd7,PI/2+sign*.76);
    }
    const chest = buildChest(G,group,layout,station.chest,h);
    const beam = new G.THREE.Group(), batch = boxes(G,beam);
    beam.name='chair'; group.add(beam);
    const extra = buildChest(G,beam,WORLD,chair,chair.deck.h);
    batch.finish();
    const drawer = buildTunnel(G,group,kit);
    kit.finish();
    function update(p) {
      move(p);
      beam.visible = Math.hypot(p.x-chair.x,p.z-chair.z)<=35;
      if (G.player.ground) extra.check(p);
      return drawer(p) || (G.clock<extra.until ? 'たからばこを あけた！' : '');
    }
    return { group,layout,update,chest };
  }


  // 宝箱（2026-12-31 に作り直し。形・開く動き・中身は js/loot.js）。中身は冷凍アイテムかペソ。回復は出さない（作者）。
  // o：yaw 前の向き（0 が +x）・gold 金の宝箱・item 決まった冷凍アイテム・min いちばん下のレア度・p アイテムが出る割合。show：これが描かれている間だけ見える
  let LOOT = null;   // この回の拾う物（makeRun の build が作る）
  function buildChest(G,group,layout,{x,z,...o},y,hidden=false,show=group) {
    const c = LOOT.chest({ ...o, x:layout.X(x), z:layout.Z(z), y, hidden, name:(group.name || 'solo')+'-chest', show:() => show.visible });
    return { c, get until() { return c.until; }, get opened() { return c.opened; }, reveal() { c.reveal(); }, check(p) { c.check(p); } };
  }

  // コイン・回復・強化を置く（場所は MAP.loot。床の高さは y から下をさがす）
  function placeLoot(L) {
    const { food, coins } = MAP.loot;
    for (const [kind,x,y,z] of food) L.food(kind,x,y,z);
    for (const c of coins) c(L);
  }

  function buildKeys(G) {
    const T = G.THREE, key = new T.Group(), gold = G.util.toonMat(0xfac13a, { shade: 0xd48a37 });
    part(G, key, 'ring', new T.TorusGeometry(.38, .13, 6, 12), gold, 0, .48, 0, true);
    part(G, key, 'teeth', cut(T, [[-.11,.1],[.11,.1],[.11,-.4],[.44,-.4],[.44,-.6],
      [.11,-.6],[.11,-.76],[.48,-.76],[.48,-.98],[-.11,-.98]], .2), gold, 0, 0, 0, true);
    part(G, key, 'glint', cut(T, [[0,1],[.16,.16],[.8,0],[.16,-.16],[0,-1],[-.16,-.16],
      [-.8,0],[-.16,.16]], .08), new T.MeshBasicMaterial({ color: 0xffec68, fog: false }), .48, 1.08, 0);
    const items = MAP.keys.map((spec,i) => {
      const mesh = i ? key.clone() : key;
      mesh.name = spec.name+'-key';
      mesh.position.set(spec.x,spec.h+1.25,spec.z);
      G.solo.root.add(mesh);
      return { ...spec, mesh, glint:mesh.getObjectByName('glint') };
    });
    // 取ったしるし：鍵がペンペンの頭の上で回って、きらっと消える（取った鍵はすぐ見えなくするので、見せるだけの物を1つ用意する）
    const got = key.clone(), GOT = 1.25; got.name = 'key-got'; got.visible = false; G.solo.root.add(got);
    let taken = 0, until = 0, last = '', gotT = -9;
    const badge = document.createElement('div');
    // 上からの位置は index.html の #solo-key（体力のパネルの下。スティックの上は本体のダッシュのボタンが使う）。
    badge.id = 'solo-key'; badge.setAttribute('aria-label', 'かぎ');
    badge.style.cssText = 'position:absolute;left:calc(12px + var(--sl));height:28px;display:flex;align-items:center;' +
      'padding:0 9px 0 3px;color:#ffdc74;font-size:15px;font-weight:900;background:#152b50dd;border-radius:16px;pointer-events:none;z-index:3';
    badge.innerHTML = '<svg width="27" height="27" viewBox="0 0 32 32" fill="none" stroke="#ffcc48" stroke-width="3">' +
      '<circle cx="21" cy="11" r="5"/><path d="M18 14L7 25M9 23l3 3M12 20l3 3"/></svg><span></span>';
    return {
      get count() { return taken+'/'+items.length; },
      get complete() { return taken===items.length; }, get taken() { return taken; }, get last() { return last; },
      get names() { return items.filter(k => k.mesh.visible).map(k => k.name); }, get rest() { return items.filter(k => k.mesh.visible).map(k => k.say).join('・'); },
      near(p,name,far) { const { entry } = items.find(k => k.name===name); return p.y<4 && Math.hypot(p.x-entry.x,p.z-entry.z)<far; },
      left(name) { return items.some(k => k.name===name && k.mesh.visible); },
      get justTaken() { return G.clock<until; },
      show() {
        badge.lastChild.textContent = this.count;
        G.renderer.domElement.parentElement.appendChild(badge);
      },
      hide() { badge.remove(); },
      animate(p) {
        const u = (G.clock-gotT)/GOT; got.visible = u>=0 && u<1;
        if (got.visible) { const up = 1-Math.pow(1-Math.min(1,u/.45),3), out = G.util.clamp((u-.8)/.2,0,1); got.position.set(p.x,p.y+1.7+.42*up,p.z); got.rotation.y = G.clock*(3+9*(1-up)); got.scale.setScalar(Math.max(.001,(.2+.18*up)*(1-out*out))); }
        for (const {mesh,glint,h} of items) if (mesh.visible) {
          mesh.rotation.y = G.clock * 1.6;
          mesh.position.y = h + 1.25 + .12 * Math.sin(G.clock * 3);
          glint.scale.setScalar((1.3 + Math.sin(5 * G.clock)) * Math.max(.3, (h - p.y) / 24));
        }
      },
      collect(p,open) {
        for (const k of items) {
          if (!k.mesh.visible || open[k.name]===false || Math.abs(p.y-k.h)>=1.2 || Math.hypot(p.x-k.x,p.z-k.z)>k.radius) continue;
          k.mesh.visible = false; last = k.name;
          taken++; until = G.clock+2;
          badge.lastChild.textContent = this.count;
          // 冒険のいちばん大事なごほうび：勝ちの短い曲・一瞬ゆっくり・頭の上で回る鍵
          gotT = G.clock; G.fx.jingle('win'); G.fx.slow(.35,.35);
          G.fx.sparks(k.mesh.position,0xffce42,22,5); return true;
        }
      },
      guide(p,arrow) {
        let nearest, distance = Infinity;
        for (const k of items) if (k.mesh.visible) {
          const d = Math.hypot(p.x-k.x,p.z-k.z);
          if (d<distance) { nearest = k; distance = d; }
        }
        const target = nearest.entry || nearest;
        arrow.rotation.y = Math.atan2(target.x-arrow.position.x,target.z-arrow.position.z);
        arrow.position.y = 2.9 + .22 * Math.sin(G.clock*4);
      },
    };
  }

  // てっぺんの鳥かご。金の棒と屋根だけに当たりを付け、遠くからも中の鍵を見せる。
  function buildCage(G,{x,z,h},size,name = 'tower-cage') {
    const cage = new G.THREE.Group(), {box,finish} = boxes(G,cage), cols = [];
    cage.name = name; cage.position.set(x,h,z); G.solo.root.add(cage);
    const gold = 0xf5b938, edge = size/2;
    function bar(u,v,w,d,y0,top,color) {
      box(u,(top+y0)/2,v,w,top-y0,d,color);
      cols.push(G.col.box({x:x+u,z:z+v,w,d,y0:h+y0,h:h+top}));
    }
    for (const s of [-1,1]) {
      for (let i=-2; i<=2; i++) {
        const u = i*edge/2;
        bar(u,s*edge,.1,.1,0,2.7,gold);
        if (Math.abs(i)<2) bar(s*edge,u,.1,.1,0,2.7,gold);
      }
      for (const y of [.16,2.5]) {
        box(0,y,s*edge,size+.2,.16,.15,0xd98427);
        box(s*edge,y,0,.15,.16,size,0xd98427);
      }
    }
    bar(0,0,size+.32,size+.32,2.7,2.89,gold);
    for (let i=0; i<3; i++) box(0,3+i*.22,0,size-.7*i,.22,size-.7*i,i===1 ? gold : 0xc57723);
    finish();
    const ring = new G.THREE.TorusGeometry(.32,.08,6,12);
    part(G,cage,'handle',ring,G.util.M(gold),0,3.8,0);
    const base = boxes(G,G.solo.root);
    base.box(x,h+.02,z,4,.04,4,0x326680);
    base.finish();
    return {
      raise(t) {
        while (cols.length) G.col.remove(cols.pop());
        cage.position.y = h+5*G.util.ease(t);
        cage.visible = t<1;
      },
    };
  }


  // 西の道の、2つ目の飾り棚の見はり
  function westEnemies(G, gear, rand, squads) {
    const [a,b] = MAP.west.guard;
    squads.gears.push(addZenmai(G, gear, a + .8 * (rand() - .5), b, rand, squads.gears, MAP.displays[1].h));
  }

  // 四角い闘技場。西の門以外に切れ目を作らず、東は部屋の壁と出口を使う。
  function buildArena(G, materials) {
    const a = MAP.arena, T = G.THREE;
    const layout = plan(a, a.x, a.z, a.w, a.d), group = layout.group(G, 'arena');
    const { solid, box, finish } = terrain(G, group, layout, materials);
    const north = a.z - a.d / 2, south = a.z + a.d / 2, east = a.x + a.w / 2;
    const t = a.thick, dz = GATE.z, dx = GATE.x;
    function wall(start, end, z, side) {
      const n = Math.ceil((end - start) / 3), len = (end - start) / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
        const u = start + (i + .5) * len;
        solid(side ? dx : u, side ? u : z, side ? t : len, side ? len : t, a.h * (j + 1) / 4,
          materials.colors[(i + j) % 4], materials.blocks, a.h * j / 4);
      }
    }
    wall(east - a.w, east, north + t / 2, false);
    wall(east - a.w, east, south - t / 2, false);
    wall(north + t, dz - a.opening / 2, 0, true);
    wall(dz + a.opening / 2, south - t, 0, true);
    // 門のまぐさ。下に沈む紺の扉は、戦いの間だけもう一度閉じる。
    const height = a.h - 2;
    solid(dx, dz, t, a.opening, a.h, 0x214473, materials.blocks, height);
    const door = new T.Group(), panels = boxes(G, door);
    door.name = 'rug-door'; door.position.set(dx, 0, dz); group.add(door);
    const close = () => G.col.box({ x: dx, z: dz, w: t, d: a.opening, h: height });
    let closed = close();
    panels.box(0, height / 2, 0, t, height, a.opening, 0x1b3864, 0, materials.blocks);
    for (const side of [-1,1]) {
      panels.box(0, height / 2, side * a.opening * .45, t + .1, height, .33, 0xe3ae56);
      panels.box(0, height * .5, side * .65, t + .2, 1.4, .28, 0xe3ae56);
      box(dx - 2.6, .025, dz + side * 2.15, 3.2, .02, .12, 0xe3ae56);
    }
    panels.box(0, height * .5 + .72, 0, t + .2, .22, 1.58, 0xe3ae56);
    panels.box(0, height * .33, 0, t + .26, 1.5, 2.3, 0xe3ae56);
    panels.box(0, height * .33, 0, t + .33, .74, .32, 0x422c26);
    panels.finish();
    box(dx - 2.6, .01, dz, 3.2, .02, 4.8, 0x1b3864);
    function open(time) {
      if (!closed) return;
      door.position.y = -height * G.util.ease(G.util.clamp((time - .2) / .7, 0, 1));
      if (time >= .9) {
        G.col.remove(closed); closed = null; door.visible = false;
      }
    }
    function seal() {
      closed = close(); door.position.y = 0; door.visible = true;
    }
    // 右の壁の扉。枠・かまち・取っ手も同じ厚さで当たりを付ける。
    const z = MAP.rug.z;
    solid(east - .4, z, .8, 10, a.door, 0x653421);
    solid(east - .9, z, .2, 8.6, a.door - .75, 0xb37a46);
    for (const y of [5, 14]) for (const side of [-1,1]) {
      box(east - 1, y, z + side * 2, .1, 7.6, 3.5, 0x774323);
      box(east - 1.05, y, z + side * 2, .1, 7, 3, 0x9f5c31);
    }
    solid(east - 1.46, z - 3.2, .92, .9, 10, 0xe7ae43, undefined, 9);
    finish();
    // 暗い縁の中に金色のしるし。壁と重ならない高さに置く。
    const gold = new T.MeshBasicMaterial({ color: 0xffc330, fog: false });
    const navy = new T.MeshBasicMaterial({ color: 0x183262, fog: false });
    function badge(name, x, y, z, shape) {
      const plate = part(G, group, name, new T.CylinderGeometry(2.5, 2.5, .22, 12).rotateZ(PI / 2), navy, x, y, z);
      const icon = new T.Mesh(shape, gold);
      icon.rotation.y = -PI / 2; icon.position.x = -.2; plate.add(icon);
    }
    badge('gate-key', dx, a.h + 2.45, dz, cut(T, [[-.58,.04],[-.58,.97],[.25,1.61],[1.35,1.12],[1.5,.15],
      [.74,-.54],[.03,-.47],[-.67,-1.15],[-1,-.83],[-1.3,-1.14],[-1,-1.47],[-1.36,-1.8],[-1.84,-1.24]], .14));
    const hole = new T.Mesh(new T.CircleGeometry(.49, 10), navy);
    hole.rotation.y = -PI / 2;
    hole.position.set(dx - .42, a.h + 3.02, dz + .46);
    group.add(hole);
    badge('exit-crown', east - .8, a.door + 2.45, z, cut(T, [[-1.35,-1],[-1.85,1.1],[-.8,.16],
      [0,1.47],[.8,.16],[1.85,1.1],[1.35,-1]], .14));
    return { open, seal };
  }

  // ラグは円筒、布団は四角柱。外から中が見えるよう内面だけを光らせる。
  function lightWall(G, wall, height, n, {r,w,d}) {
    const T = G.THREE;
    function band(h) {
      if (r) return new T.CylinderGeometry(r, r, h, n, 1, true);
      return new T.CylinderGeometry(Math.SQRT2, Math.SQRT2, h, 4, 1, true)
        .rotateY(PI/4).scale(w/2, 1, d/2);
    }
    const glow = band(height).translate(0, height/2, 0);
    const colors = [];
    for (let i = 0; i < glow.attributes.position.count; i++) {
      const k = glow.attributes.position.getY(i) > 1 ? 0 : 1;
      colors.push(.12 * k, .65 * k, k);
    }
    glow.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const shine = { side: T.BackSide, fog: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending };
    part(G, wall, 'veil', glow, new T.MeshBasicMaterial({ ...shine, vertexColors: true, opacity: .47 }), 0, 0, 0);
    const line = band(.09);
    const rim = new T.MeshBasicMaterial({ ...shine, color: 0x52efff });
    part(G, wall, 'rim', line, rim, 0, .22, 0);
    const wave = part(G, wall, 'wave', line, rim.clone(), 0, 0, 0);
    const gleams = new T.InstancedMesh(new T.OctahedronGeometry(1), rim, n * 2);
    const stamp = new T.Object3D();
    for (let i = 0; i < gleams.count; i++) {
      const a = 2 * PI * i / gleams.count;
      const k = r ? 1 : 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      stamp.position.set(((r || w/2)-.05)*k*Math.sin(a), i % 2 ? .8 : 1.5, ((r || d/2)-.05)*k*Math.cos(a));
      stamp.scale.set(.12, i % 2 ? .21 : .5, .12);
      stamp.updateMatrix(); gleams.setMatrixAt(i, stamp.matrix);
    }
    wall.add(gleams);
    return function pulse() {
      const t = G.clock * .45 % 1;
      wave.position.y = .28 + 4 * t; wave.material.opacity = .85 * (1 - t);
      gleams.position.y = .22 * Math.sin(G.clock * 3);
      if (r) gleams.rotation.y = G.clock * .06;
    };
  }

  function buildRug(G, materials) {
    const arena = buildArena(G, materials);
    const T = G.THREE, { M, BX } = G.util, { x, z, r } = MAP.rug;
    const rug = new T.Group();
    rug.name = 'rug'; rug.position.set(x, 0, z); G.solo.root.add(rug);
    function mat(geo, color, y) {
      const mesh = new T.Mesh(geo, M(color));
      mesh.rotation.x = -PI / 2; mesh.position.y = y; mesh.receiveShadow = true; rug.add(mesh);
    }
    mat(new T.CircleGeometry(r, 48), 0x263f72, .02);
    mat(new T.RingGeometry(r * .93, r, 48), 0xe4a94e, .03);
    const stars = [];
    for (let i = 0; i < 12; i++) {
      const a = i * PI / 6, shape = new T.Shape();
      for (let j = 0; j < 10; j++) {
        const b = a + j * PI / 5, s = r * (j % 2 ? .041 : .094);
        const u = r * .76 * Math.sin(a) + s * Math.sin(b), v = r * .76 * Math.cos(a) + s * Math.cos(b);
        if (!j) shape.moveTo(u, v); else shape.lineTo(u, v);
      }
      stars.push(shape);
    }
    mat(new T.ShapeGeometry(stars), 0xefbb4a, .04);
    const n = 36, radius = r + .7, width = 2 * radius * Math.tan(PI / n);
    // 閉じた門の前で、光る矢印が近い鍵への登り口を指す。
    const arrow = new T.Group();
    arrow.name = 'key-arrow'; arrow.visible = false;
    arrow.position.set(GATE.x - 2, 3, GATE.z);
    const pointer = cut(T, [[-.24,-1],[.24,-1],[.24,0],[.72,0],[0,1.2],[-.72,0],[-.24,0]], .25);
    part(G, arrow, 'point', pointer, new T.MeshBasicMaterial({ color: 0x54efd0 }), 0, 0, 0).rotation.x = PI / 2;
    G.solo.root.add(arrow);
    const beacon = arrow.clone();
    beacon.name = 'gate-arrow';
    beacon.rotation.set(PI / 2, 0, 0);
    beacon.position.set(GATE.x - 1.8, 5.5, GATE.z);
    G.solo.root.add(beacon);
    // 机からは影だけ。ラグに入ったら同じ位置の本物に切り替える。
    const king = new T.Group();
    king.name = 'toy-king'; king.rotation.y = Math.atan2(GATE.x - x - MAP.boss.x, GATE.z - z - MAP.boss.z);
    king.scale.setScalar(MAP.boss.scale);
    king.position.set(MAP.boss.x, 0, MAP.boss.z);
    rug.add(king);
    function piece(geo, color, y, z = 0) {
      const m = new T.Mesh(geo, M(color));
      m.position.set(0, y, z); king.add(m);
    }
    piece(BX(4.8, 3.35, 4.3), 0x935933, 2.05);
    piece(BX(4.9, .38, 4.4), 0xe5ad54, 3.61);
    piece(BX(1.05, 1.04, .25), 0xf2b646, 3.35, 2.22);
    piece(new T.SphereGeometry(1, 12, 8).scale(1.4, 1.42, 1.28), 0x30405a, 5.12);
    piece(cut(T, [[-1.12, 0], [-1.42, 1.45], [-.68, .65], [0, 1.7], [.68, .65], [1.42, 1.45], [1.12, 0]], 1.6), 0xf4c368, 6.3);

    // 戦う間は門を閉じ、ラグの円周に光の壁を立てる。
    const wall = new T.Group(), colliders = [];
    wall.name = 'king-wall'; wall.visible = false; rug.add(wall);
    const pulse = lightWall(G, wall, MAP.boss.wall, n, {r});
    function seal() {
      arena.seal();
      wall.visible = true;
      for (let i = 0; i < n; i++) {
        const a = 2 * PI * i / n;
        colliders.push(G.col.box({ x: x - radius * Math.cos(a), z: z + radius * Math.sin(a),
          w: width + .12, d: 1.4, h: MAP.boss.wall, yaw: a - PI / 2, see: true }));   // see：カメラは光の壁の外まで下がれる
      }
    }
    function release() {
      for (const c of colliders) G.col.remove(c); colliders.length = 0;
      arena.open(1); wall.visible = false;
    }
    // 門の上の3つの星：取った鍵の数だけ光る
    const starGeo = new T.OctahedronGeometry(.5), dark = new T.MeshBasicMaterial({ color:0x55659c }), lit = new T.MeshBasicMaterial({ color:0xffdf4a, fog:false }), lamps = [-1,0,1].map(k => part(G,G.solo.root,'gate-star',starGeo,k ? dark : lit,GATE.x-MAP.arena.thick/2-.35,MAP.films.star,GATE.z+k*1.5)); lamps[1].material = dark;
    const lamp = n => lamps.forEach((m,i) => { m.material = i<n ? lit : dark; m.scale.setScalar(i<n ? 1.15+.12*Math.sin(G.clock*4+i) : .85); m.rotation.y = i<n ? G.clock*1.4 : 0; });
    return { group: rug, arrow, beacon, lamp, open: arena.open, king, seal, pulse, release };
  }

  function cut(T, points, depth) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
  }

  // 同時に動く色ちがいの部品を、頂点色でひとつの形にまとめる。
  function painted(T, parts, attribute = 'tcol') {
    const geo = new T.BufferGeometry(), points = [], normals = [], colors = [];
    for (const [shape, color, x, y, z] of parts) {
      const { position, normal } = (shape.index ? shape.toNonIndexed() : shape).attributes;
      const c = new T.Color(color);
      for (let i = 0; i < position.count; i++) {
        points.push(x + position.getX(i), y + position.getY(i), z + position.getZ(i));
        normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
        colors.push(c.r, c.g, c.b);
      }
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    geo.setAttribute(attribute, new T.Float32BufferAttribute(colors, 3));
    return geo;
  }

  function part(G, parent, name, geo, mat, x, y, z, outline = false) {
    const m = new G.THREE.Mesh(geo, mat);
    m.name = name; m.position.set(x, y, z); parent.add(m);
    if (outline) G.util.addOutline(m);
    return m;
  }

  // 左半分はピコハン、右上は兵の盾、右下は段ボールの切り口。元の大きさで1枚に収める。
  function enemyPrints(tex) {
    const map = tex(256, 256, c => {
      c.fillStyle = '#b98048';
      c.fillRect(0, 0, 256, 256);
    });
    function region(x, y, w, h) {
      return (shapes, draw) => {
        const c = map.image.getContext('2d');
        c.save();
        c.translate(x, y);
        c.beginPath(); c.rect(0, 0, w, h); c.clip();
        draw(c);
        c.restore();
        // 隣の色を拾わないよう、端の画素の中心までに収める。絵は左上、UV は左下が原点。
        for (const shape of shapes) {
          const uv = shape.attributes.uv;
          for (let i = 0; i < uv.count; i++) {
            const u = Math.min(1, Math.max(0, uv.getX(i))), v = Math.min(1, Math.max(0, uv.getY(i)));
            uv.setXY(i, (x + .5 + (w - 1) * u) / 256, 1 - (y + .5 + (h - 1) * (1 - v)) / 256);
          }
        }
        return map;
      };
    }
    return { hammer: region(0, 0, 128, 256), shield: region(128, 0, 128, 160), edge: region(144, 192, 96, 32) };
  }

  // ----- おもちゃ箱キング。足もとが原点、+z が正面。動く単位ごとに部品をまとめる -----
  function makeKing(G, prints) {
    const T = G.THREE, { BX, toonMat, V3 } = G.util;
    const mesh = new T.Group(), body = new T.Group(), sides = [-1, 1];
    mesh.name = 'king'; mesh.add(body); mesh.scale.setScalar(MAP.boss.scale);
    const ink = toonMat(0xffffff, { vcol: true, shade: 0xc2b1b2, gloss: .12 });
    const gold = 0xf5c373, brass = 0xa76332, trim = 0xffdf89, wood = 0x955631, oak = 0xb4754c;
    const dark = 0x502d22, blue = 0x344662, navy = 0x172134, white = 0xfffdf4, red = 0xe84b42;
    const iron = 0x737780, steel = 0xb5b3ac, rope = 0xd9aa72;
    const ball = (x, y, z, n = 8) => new T.SphereGeometry(1, n, n === 12 ? 6 : 4).scale(x, y, z);
    const stone = (x,y,z) => new T.IcosahedronGeometry(1).scale(x,y,z);
    const drum = (r, d, n = 10) => new T.CylinderGeometry(r, r, d, n).rotateX(PI / 2);
    const pin = r => new T.CircleGeometry(r,8);
    // 金属の上側に明るさを足し、下側は少し暗くする。飾りごとに材質を分けずに済む。
    function paint(parent, name, shapes, x = 0, y = 0, z = 0, outline = false) {
      const geo = painted(T, shapes), { tcol, position } = geo.attributes;
      let start = 0;
      for (const [shape, color, , cy] of shapes) {
        const end = start + (shape.index || shape.attributes.position).count;
        if ([gold,trim,iron,steel,brass,red,wood,oak,rope].includes(color)) {
          shape.computeBoundingBox();
          const { min, max } = shape.boundingBox;
          for (let i = start; i < end; i++) {
            const h = (position.getY(i)-cy-min.y) / (max.y-min.y || 1);
            const k = .81+.29*h;
            tcol.setXYZ(i, tcol.getX(i)*k, tcol.getY(i)*k, tcol.getZ(i)*k);
          }
        }
        start = end;
      }
      return part(G, parent, name, geo, ink, x, y, z, outline);
    }
    const emblem = cut(T, [[-.6,.34],[-.25,.06],[0,.56],[.25,.06],[.6,.34],[.44,-.32],[-.44,-.32]], .09);
    function spring(r, h, wire, turns) {
      const path = [];
      for (let i = 0; i <= turns * 8; i++) {
        const a = i * PI / 4;
        path.push(V3(r * Math.cos(a), h * i / (turns * 8), r * Math.sin(a)));
      }
      return new T.TubeGeometry(new T.CatmullRomCurve3(path), turns * 7, wire, 4);
    }
    function gear(r) {
      const p = [];
      for (let i = 0; i < 32; i++) {
        const a = (i + .5) * PI / 16, d = i % 4 < 2 ? r : .77 * r;
        p.push([Math.cos(a) * d, Math.sin(a) * d]);
      }
      return cut(T, p, .17);
    }

    // 台車の軸の外まで車輪を出す。木の芯、鉄のタイヤと金の軸受け。
    const cart = [[BX(5.05,.5,4.55),wood,0,.73,0],[BX(5.1,.1,4.6),oak,0,.91,0]];
    const wheels = [];
    const wheel = paint(mesh, 'wheel', [
      [drum(.66,.46,12),iron,0,0,0], [new T.CircleGeometry(.6,12),steel,0,0,.253],
      [new T.CircleGeometry(.5,12),wood,0,0,.28], [BX(.06,.96,.04),dark,0,0,.306], [drum(.19,.18,6),gold,0,0,.34],
    ]);
    for (const s of sides) {
      cart.push([BX(1.14,.53,4.66),iron,s * 1.93,.7,0]);
      for (const end of sides) {
        for (const x of [1.62,2.27]) cart.push([pin(.1).rotateY(end < 0 ? PI : 0),steel,s*x,.7,end*2.36]);
        const tire = wheels.length ? wheel.clone() : wheel;
        tire.position.set(s*2.78,.66,end*1.6);
        if (tire !== wheel) mesh.add(tire);
        wheels.push(tire);
      }
    }
    paint(mesh, 'cart', cart);
    const coil = paint(mesh, 'king-spring', [[spring(.87, 1, .13, 3),steel,0,0,0],
      [new T.CylinderGeometry(1.05,1.05,.09,12),iron,0,0,0]]);
    coil.visible = false;

    // 前は鉄帯2本。角金具、背面のちょうつがいと、側面の縄を別の面に置く。
    const chest = [[BX(4.5,2.7,4),dark,0,2.39,0]], straps = [];
    for (let i = 0; i < 5; i++) chest.push([BX(4.58,.402,4.08),i%2 ? 0xab693e : oak,0,1.56+.42*i,0]);
    for (const y of [1.17,3.61]) straps.push([BX(4.8,.38,4.3),gold,0,y,0]);
    const corners = [[0,0],[.68,0],[.68,.26],[.59,.46],[.39,.63],[.23,.66],[0,.66]];
    for (const s of sides) {
      straps.push([BX(.35,2.14,.11),iron,s*1.1,2.4,2.08]);
      chest.push(
        [BX(.69,.57,.18),brass,s*1.16,3.81,-2.16],[BX(.73,.15,.23),gold,s*1.16,3.77,-2.21]);
      for (const y of [1.65,2.4,3.15]) chest.push([pin(.085),steel,s*1.1,y,2.17]);
      for (const end of sides) {
        straps.push([BX(.37,2.16,.37),gold,s*2.19,2.4,end*1.93]);
        for (const y of [1.17,3.61]) {
          const corner = cut(T, corners,.15);
          if (s > 0) corner.rotateY(PI);
          if (y > 2) corner.rotateX(PI);
          straps.push([corner,0xffd27b,s*2.42,y > 2 ? 3.85 : .93,end*2.19]);
          for (const x of [.98,2.18]) chest.push([pin(.105).rotateY(end < 0 ? PI : 0),brass,s*x,y,end*(x > 2 ? 2.29 : 2.18)]);
          chest.push([pin(.1).rotateY(s*PI/2),brass,s*2.43,y,end*1.05]);
        }
        chest.push([drum(.31,.21,8).rotateY(PI/2),brass,s*2.36,2.71,end*.91],
          [new T.CircleGeometry(.22,8).rotateY(s*PI/2),trim,s*2.51,2.71,end*.91]);
      }
      chest.push([new T.TorusGeometry(.91,.14,5,10,PI).scale(1,.81,1).rotateZ(PI).rotateY(PI/2),rope,s*2.56,2.71,0]);
      for (let i = 1; i < 10; i+=2) {
        const a = i*PI/10;
        chest.push([new T.CylinderGeometry(.15,.15,.048,5,1,true).rotateX(a+.29),wood,s*2.56,2.71-.74*Math.sin(a),.91*Math.cos(a)]);
      }
    }
    paint(body, 'fittings', straps, 0,0,0,true);
    paint(body, 'chest', chest).castShadow = true;

    // 鍵穴と月桂樹は前板に直接付け、一緒に引っ込める。
    const lock = [[cut(T,[[-.56,.51],[.56,.51],[.56,-.29],[0,-.58],[-.56,-.29]],.19),gold,0,1.13,.18],
      [cut(T,[[-.15,-.24],[-.075,0],[-.15,.08],[-.15,.21],[-.08,.29],[.08,.29],[.15,.21],[.15,.08],[.075,0],[.15,-.24]],.06),navy,0,1.13,.32]];
    const crest = [[emblem.clone().scale(.78,.69,1),gold,0,-.11,0],[BX(.63,.09,.1),gold,0,-.46,0]];
    for (const s of sides) {
      crest.push([new T.TorusGeometry(.71,.035,3,6,1.65).rotateZ(-1.49).rotateY(s < 0 ? PI : 0),gold,0,.02,0]);
      for (let i = 0; i < 4; i++) {
        const a = .36+i*.4;
        for (const k of sides) crest.push([new T.CircleGeometry(1,5).scale(.062,.15,1).translate(0,.1,0).rotateZ(s*(a-PI/2+k*.62)),
          trim,s*.71*Math.sin(a),.02-.71*Math.cos(a),.05]);
      }
    }
    const hatch = paint(body,'hatch',lock,0,2.23,2.15,true);
    paint(hatch,'laurel',crest);
    const core = new T.Group();
    core.name = 'king-core'; core.position.set(0,2.39,2.19); core.visible = false; body.add(core);
    paint(core, 'cog', [[drum(.98,.12,12),navy,0,0,0],[gear(.92),gold,0,0,.14]]);
    part(G, core, 'light', drum(.5,.14), new T.MeshBasicMaterial({ color: 0x25eaff }), 0,0,.24);
    const spark = part(G, core, 'spark', new T.OctahedronGeometry(.36), new T.MeshBasicMaterial({ color: 0xfffc98 }), 0,0,.33);
    part(G, core, 'halo', drum(1,.08,12), new T.MeshBasicMaterial({ color: 0x31efff, transparent: true,
      opacity: .3, depthWrite: false, blending: T.AdditiveBlending }), 0,0,.36);
    const key = paint(body, 'wind-key', [[drum(.18,1.35),gold,0,0,.64],[drum(.36,.21),brass,0,0,1.22],
      [BX(.27,.68,.43),gold,0,0,0], ...sides.map(s => [new T.TorusGeometry(.36,.133,4,9).rotateY(PI/2),gold,0,s*.52,0])],
    0,2.43,-3.29);

    // かまぼこ形の木ぶた。手前の縁が頭の後ろに来るよう、ちょうつがいから起こす。
    const arch = Array.from({ length: 11 }, (_,i) => [-1.18*Math.sin(i*PI/10),1.29*(1-Math.cos(i*PI/10))]);
    const cover = [[cut(T,arch,4.12).rotateY(-PI/2),wood,0,0,0],[BX(4.26,.19,.21),gold,0,2.51,0]];
    for (const s of sides) {
      cover.push([cut(T,arch,.22).rotateY(-PI/2),gold,s*2.17,0,0],
        [cut(T,arch,.08).scale(.78,.8,1).rotateY(-PI/2),oak,s*2.32,.26,0]);
      for (const i of [2,5,8]) cover.push([pin(.082).rotateY(s*PI/2),brass,s*2.32,arch[i][1]*.9+.129,arch[i][0]*.9]);
      for (const i of [3,5,7]) cover.push([BX(.035,i===5 ? 2.01 : 1.64,.03),wood,s*2.38,1.29,-.47-(i-5)*.16]);
    }
    for (const s of sides) {
      cover.push([cut(T,arch,.16).scale(1.052,.96,1).rotateY(-PI/2),gold,s*1.38,.049,-.032]);
    }
    for (const i of [2,4,6,8]) cover.push([BX(4.19,.045,.035),dark,0,arch[i][1],arch[i][0]-.038]);
    const lid = paint(body,'lid',cover,0,3.75,-2);
    const toys = paint(body, 'toys', [
      [BX(.68,.87,.72).rotateZ(.39),red,-1.8,4,.87], [BX(.72,.75,.7).rotateZ(.26),0x3975c2,-1.55,4,1.64],
      [ball(.49,.49,.49),0xffd52f,-.74,3.97,1.62], [BX(.77,.75,.67).rotateZ(.45),0x5faf54,.1,3.77,1.55],
      [gear(.73),gold,1.07,3.9,1.66], [pin(.37),navy,1.07,3.9,1.78],[pin(.28),steel,1.07,3.9,1.81],
      [spring(.235,1.24,.065,4).rotateZ(-.35),steel,1.66,3.86,1.08],
      [ball(.5,.5,.5),red,1.77,3.88,.15], [BX(.77,.9,.72).rotateX(-.39),0x4a89c9,1.61,3.96,-.93],
      [spring(.24,1.17,.07,3).rotateZ(.43),iron,-1.71,3.83,-.48],
      [gear(.63),gold,-.98,4.02,-1.5],[pin(.31).rotateY(PI),iron,-.98,4.02,-1.63],
      [BX(.69,.65,.6).rotateZ(.55),0x3ca660,1.01,4.11,-1.52],
      [stone(.47,.44,.47),red,.12,3.97,-1.68],
    ],0,0,0);

    // 顔の白い部分をくちばしの下でつなぎ、まゆの下に黒い切れ長の縁を残す。
    const mask = ball(1.235,.88,.77,12), vertices = mask.attributes.position;
    for (let i=0; i<vertices.count; i++) {
      const x = Math.abs(vertices.getX(i)), y = vertices.getY(i);
      if (y > .2) vertices.setY(i,y + .2 - .77*Math.max(0,1-x/.42));
    }
    mask.computeVertexNormals();
    const head = paint(body, 'king-head', [
      [ball(1.43,1.38,1.3,12),blue,0,0,0], [ball(1.29,1.32,1.08),blue,0,-1.36,0],
      [ball(1.05,1.12,.67),white,0,-1.4,.54], [mask,white,0,-.092,.78],
    ], 0,5.4,.12,true);
    head.castShadow = true;
    const brows = [], eyes = [], closed = [], drops = [];
    for (const s of sides) {
      const brow = cut(T, [[.19,.23],[.43,.44],[.98,.65],[1.41,.73],[1.74,1],[1.57,.67],[1.77,.78],
        [1.55,.51],[1.32,.43],[.93,.41],[.5,.29],[.19,.15]],.13);
      if (s < 0) brow.rotateY(PI);
      const pos = brow.attributes.position;
      for (let i=0; i<pos.count; i++) pos.setZ(i,pos.getZ(i)-.38*pos.getX(i)**2);
      brow.computeVertexNormals();
      brows.push([brow,gold,0,0,1.64]);
      eyes.push([ball(.298,.305,.078).rotateY(s*.49),navy,s*.67,.17,1.425],[ball(.22,.242,.069).rotateY(s*.49),gold,s*.685,.166,1.475],
        [stone(.067,.102,.034),0xfff0a0,s*.67,.14,1.535],
        [BX(.91,.087,.096).rotateZ(s*.42).rotateY(s*.4),navy,s*.586,.305,1.526]);
      closed.push([BX(.42,.073,.09).rotateZ(s*.57),navy,s*.65,.18,1.53],
        [BX(.42,.073,.09).rotateZ(-s*.28),navy,s*.67,.027,1.53]);
      for (const dy of [0,.47]) drops.push([new T.ConeGeometry(.105,.46,5).rotateZ(s*(1.91+dy)),0x8fe8ff,s*1.61,dy,1]);
    }
    paint(head, 'brows', brows,0,0,0,true);
    const face = paint(head,'face',eyes), blink = paint(head,'closed',closed), sweat = paint(head,'sweat',drops);
    const bill = new T.ConeGeometry(.49,.58,4).rotateX(PI/2).scale(1,.56,1);
    paint(head, 'bill', [[bill,gold,0,0,0]],0,-.15,1.82,true);
    const beak = paint(head,'beak',[[bill.clone().scale(.91,.82,1),0xcd782e,0,0,.27]],0,-.24,1.54,true);

    // 王冠は5つの山と谷を交互につなぐ。
    const rim = [], gems = [];
    for (let i = 0; i < 10; i++) {
      const a = i*PI/5, x = Math.sin(a), z = Math.cos(a), peak = i%2 === 0;
      const radius = peak ? 1.41 : 1.23, y = !peak ? .57 : i === 0 ? 1.505 : 1.32;
      rim.push(V3(1.15*x,0,1.15*z), V3(radius*x,y,radius*z));
      if (peak) gems.push([ball(.14,.14,.14),trim,1.41*x,y,1.41*z]);
      const r = peak ? .219 : .095, h = peak ? .51 : .31, ruby = i === 0 || i === 4 || i === 6;
      gems.push([pin(r+.041).rotateY(a),dark,x*1.265,h,z*1.265],
        [pin(r).rotateY(a),ruby ? 0xda3543 : 0x3482cc,x*1.295,h,z*1.295]);
      if (peak) gems.push([pin(.055).rotateY(a),white,x*1.32-.067*z,h+.075,z*1.32+.067*x]);
    }
    const band = new T.BufferGeometry().setFromPoints(rim);
    const indices = [];
    for (let i = 0; i < rim.length; i+=2) {
      const j = (i+2)%rim.length;
      indices.push(i,j,i+1,j,j+1,i+1);
    }
    band.setIndex(indices); band.computeVertexNormals();
    // 谷からのぞく奥の山は内側なので暗くする。
    const lining = band.clone().scale(.974,1,.974);
    lining.setIndex(indices.slice().reverse()); lining.computeVertexNormals();
    const crown = paint(head,'crown',[[band,gold,0,0,0],[lining,brass,0,0,0],
      [new T.CylinderGeometry(1.21,1.19,.135,12,1,true),brass,0,.03,0],
      [new T.CylinderGeometry(1.22,1.22,.075,12,1,true),trim,0,.13,0]],0,.955,0);
    paint(crown,'jewels',gems);

    const outline = [[0,1.86],[1.21,1.44],[1.12,-.65],[.87,-1.1],[0,-1.86],[-.87,-1.1],[-1.12,-.65],[-1.21,1.44]];
    const shieldParts = [[cut(T,outline,.3),gold,0,0,0],[cut(T,outline,.38).scale(.82,.84,1),wood,0,0,0],
      [emblem,gold,0,.23,.29],[BX(.82,.12,.09),gold,0,-.27,.29],[BX(.44,.4,.58),brass,0,0,-.38]];
    for (const x of [-.55,0,.55]) shieldParts.push([BX(.041,x ? 2.39 : 2.96,.05),dark,x,.094,.208]);
    for (const [x,y] of outline) shieldParts.push([pin(.082),brass,x*.906,y*.91,.19]);
    const shield = paint(body,'shield',shieldParts,0,0,0,true);

    // ピコハンの頭を横軸にする。蛇腹は細い赤い段と、その間の暗い谷。
    const mallet = [[new T.CylinderGeometry(.18,.16,4.04,8),oak,0,-1.98,0],
      [new T.CylinderGeometry(.26,.24,.23,8),iron,0,-3.94,0],[new T.CylinderGeometry(.24,.24,.14,8),gold,0,-3.76,0],
      [new T.CylinderGeometry(.25,.25,2.01,8),brass,0,-.04,0],[new T.CylinderGeometry(.23,.23,.16,8),iron,0,.99,0]];
    const points = Array.from({ length: 10 }, (_, i) => {
      const r = i%2 ? .305 : .64;
      return [r*Math.sin(i*PI/5), r*Math.cos(i*PI/5)];
    });
    const barrel = (r, d) => drum(r,d,10).rotateY(PI/2);
    for (const s of sides) {
      mallet.push([barrel(.795,.21),gold,s*.734,0,0],[new T.CylinderGeometry(.78,.78,.69,10,1,true).rotateZ(PI/2),0x9d3034,1.17*s,0,0],
        [cut(T,points,.075).rotateY(s*PI/2),trim,1.58*s,0,0]);
      for (let i = 0; i < 3; i++) mallet.push([barrel(.86,.158),red,s*(.95+i*.23),0,0]);
      for (let i = 0; i < 6; i++) {
        const a = i*PI/3;
        mallet.push([pin(.073).rotateX(-a),brass,s*.73,.809*Math.sin(a),.809*Math.cos(a)]);
      }
    }
    const hammer = paint(body,'hammer',mallet,0,0,0);
    hammer.castShadow = true;
    // 円筒の表裏に1回ずつ、どちら側からも文字が読める向きで巻く。
    const label = new T.CylinderGeometry(.755,.755,1.31,12,1,true,-PI/2).toNonIndexed();
    const uv = label.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const a = uv.getX(i)*2, u = uv.getY(i), back = i >= uv.count/2;
      uv.setXY(i,back ? 1-u : u,back ? a-1 : 1-a);
    }
    const stamp = prints.hammer([label], c => {
      const g = c.createLinearGradient(0,0,0,256);
      g.addColorStop(0,'#ac632c'); g.addColorStop(.32,'#ffe59b'); g.addColorStop(.65,'#f4be60'); g.addColorStop(1,'#ac632c');
      c.fillStyle = g; c.fillRect(0,0,128,256);
      c.strokeStyle = c.fillStyle = '#542b1b'; c.lineWidth = 4; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(44,67); c.lineTo(54,76); c.lineTo(64,62); c.lineTo(74,76); c.lineTo(84,67);
      c.lineTo(80,87); c.lineTo(48,87); c.closePath(); c.stroke();
      c.textAlign = 'center';
      for (const [word, size, y] of [['KING',40,128],['100t',51,177]]) {
        c.font = '900 '+size+'px '+FONT; c.lineWidth = 1.8;
        c.strokeText(word,64,y,114); c.fillText(word,64,y,114);
      }
    });
    part(G,hammer,'king-100t',label.rotateZ(-PI/2),toonMat(0xffffff,{ map:stamp, shade:0xc09879 }),0,0,0);

    // 肩から握りまでを1としてヒレを伸ばす。革の肩当てと二重の縄も一緒に回す。
    const wing = [[ball(.48,.62,.46),blue,0,.55,0],
      [new T.CylinderGeometry(.53,.44,.3,8),wood,0,.19,0],
      [new T.CylinderGeometry(.55,.55,.046,8),gold,0,.36,0],
      [new T.CylinderGeometry(.46,.46,.04,8,1,true),brass,0,.05,0]];
    for (const y of [.64,.72]) wing.push([new T.TorusGeometry(.46,.064,4,8).rotateX(PI/2).scale(1,.51,1),rope,0,y,0]);
    for (const s of sides) wing.push([pin(.085).rotateY(s*PI/2),gold,s*.51,.21,0]);
    const right = paint(body,'right',wing,-1.99,4.44,.9);
    const left = part(G,body,'left',right.geometry,ink,1.99,4.44,.9);
    const dir = V3(), up = V3(0,1,0);
    function reach(wing, target, offset, z) {
      dir.set(0,offset,z).applyQuaternion(target.quaternion).add(target.position).sub(wing.position);
      wing.scale.y = dir.length();
      wing.quaternion.setFromUnitVectors(up, dir.normalize());
    }
    const stars = dizzyStars(G,body,7.1,.92); stars.scale.setScalar(1.7);
    // おこるほど赤くなる
    const calm = new T.Color(0xffffff), angry = new T.Color(0xff9d86);
    function rage(k) { ink.uniforms.uColor.value.lerpColors(calm,angry,k*.8); }
    let roll = 0;
    function pose(t, step = 0, raise = 0, hit = 0, run = 0, throwUp = 0, stuck = 0, wobble = 0,
      roar = 0, spin = 0, bounce = 0, travel = 0, squash = 0, lean = 0) {
      body.scale.set(1-.55*squash,1+squash,1-.55*squash); body.rotation.x = lean;
      stars.visible = !!stuck; stars.rotation.y = 3.4*t;
      body.position.y = .05*Math.abs(step) - .24*run - .11*hit;
      body.rotation.z = .022*step + .115*wobble;
      roll += travel / .66;
      for (const tire of wheels) tire.rotation.set(roll,Math.sign(tire.position.x)*PI/2,0);
      coil.visible = bounce > 0;
      coil.position.y = .5 - bounce;
      coil.scale.y = bounce;
      key.rotation.z = roll + 1.5*t;
      head.position.y = 5.4 + .046*Math.sin(t*3) - run*.67 - throwUp*2.48;
      head.scale.setScalar(1 - .73*throwUp);
      head.rotation.x = .12*hit - .19*roar;
      head.rotation.z = stuck*.14;
      face.visible = !stuck; blink.visible = sweat.visible = !!stuck;
      sweat.scale.setScalar(1 + .25*(t*4%1));
      beak.rotation.x = .1 + .64*roar + .26*raise + .71*stuck;
      lid.rotation.x = .29 - throwUp*.65 - .35*stuck + .035*Math.sin(t*4);
      toys.position.y = .6*throwUp;
      hatch.visible = !stuck;
      core.visible = !!stuck;
      core.rotation.z = t*2.7;
      spark.scale.setScalar(1 + .23*Math.sin(t*9));
      const brace = run*(1-spin);
      shield.position.set(4.01 - 2.78*brace + .37*spin, 2.64 + .42*brace - .32*hit - .46*spin, 2.53 + .61*brace - 2.3*spin);
      shield.rotation.set(.08,.32*(1-brace)+spin*1.19,.14+.06*step);
      hammer.position.set(-4.02 + .27*raise + 3.36*hit-1.02*stuck,5.15+.2*step+1.94*raise-3.39*hit-.26*stuck,
        3.7-.74*raise+(MAP.boss.slam.reach-3.7)*hit);
      hammer.rotation.set(.02*(1-hit),.64+2.03*hit-.43*stuck,.3+.39*raise+1.27*hit,'YXZ');
      reach(right,hammer,-2.73,0); reach(left,shield,0,-.45);
    }
    pose(0);
    return { mesh, pose, rage, body, hammer, shield, toys, lid, crown, core, coil, head, wings: [right, left], stars };
  }

  // 紹介の間は人形だけ。スキップでも最後まで見ても onEnd から同じ状態で戦い始める。
  function buildBoss(G, rug, prints, rand) {
    const b = MAP.boss, scale = b.scale, x = MAP.rug.x + b.x, z = MAP.rug.z + b.z;
    const name = 'おもちゃ箱キング', sub = '子供部屋の王さま';
    const yaw = Math.atan2(GATE.x - x, GATE.z - z), model = makeKing(G, prints);
    const stage = new G.THREE.Group();
    stage.position.set(x, 0, z); stage.rotation.y = yaw; stage.visible = false;
    stage.add(model.mesh); G.solo.root.add(stage);
    const attack = kingAttacks(G, model, rand);
    const fall = kingFall(G, model);
    let king, titled = false, downAt, gift = false, late = false, lost = 0;   // lost：王さまに負けて もんから やり直した回数
    function start() {
      G.fx.quiet(false);
      if (!G.player.alive) return;
      stage.visible = false;
      rug.seal();
      attack.reset(); model.pose(0);
      king = G.enemy.add({
        name, x, z, yaw, mesh: model.mesh, hp: b.hp, r: b.r * scale, h: b.h * scale, // 見上げるカメラの基準は王冠の先
        weight: 50, armor: true, bar: false, pose: false,
        data: attack.data, update: attack.update,
        onHit: attack.onHit,
        onDie() {
          downAt = G.clock; gift = false; late = !G.player.alive;
          attack.cancel();
          G.fx.shake(.26); G.fx.slow(.25,.4); G.fx.quiet(true); if (!late) fall.start(king);
          LOOT.after(1.5,() => LOOT.vacuum());   // 箱が広がる・レジェンドは必ず
          return false;
        },
      });
      if (lost) { king.hp = b.hp*(1-b.tired*lost); G.fx.toast('王さまも つかれている！ つぎは いける！'); }
      G.boss.show(king, { sub, marks: b.stages, bgm: 'boss' });
      G.fx.sfx('go');
    }
    function intro() {
      rug.king.visible = false;
      stage.visible = true;
      G.solo.top = '';
      G.fx.quiet(true);   // 紹介の間は しずかに。終わると戦いの曲が始まる
      G.cine.start({ face: { x, z }, onEnd: start });
      // 門を動かしても正面に回りこむ。最初は足もとから、次に王冠まで見上げる。
      const point = (u, h, v) => ({ x: x + scale * (u * Math.cos(yaw) + v * Math.sin(yaw)), y: h * scale,
        z: z + scale * (v * Math.cos(yaw) - u * Math.sin(yaw)) });
      if (!firstTime('king')) { G.cine.shot({ from: point(-1.2, 2.2, 12.6), to: point(.8, 2.5, 11.4), look: point(-.4, 4.6, 0), lookTo: point(0, 5.05, 0), fov: 62, fovTo: 60, t: 1.9 }); return; }
      G.cine.shot({ from: point(7, .6, 6), to: point(3, 1.25, 9), look: point(0, 1.8, 0),
        lookTo: point(0, 5.25, 0), fov: 45, fovTo: 52, t: b.intro * .37 });
      G.cine.shot({ from: point(-2, 1.95, 12.5), to: point(1.2, 2.5, 11.1), look: point(-.55, 4.85, 0),
        lookTo: point(0, 5.05, 0), fov: 63, fovTo: 61, t: b.intro * .63 });
    }
    // 倒れて、もんの前から やりなおすとき：攻撃は始めから。体力は、負けるたびに少しへって始まる（tired。3回目の負けで冒険ぜんぶが終わるのは つらいため）
    function reset() {
      if (king) lost++;
      if (G.cine.active) G.cine.end();
      attack.reset(); G.boss.hide(); if (king) king.remove(); retire(); king = null; titled = false;
      model.mesh.position.set(0,0,0); model.pose(0); G.enemy.clear(); rug.release(); rug.king.visible = true;
    }
    function retire() {
      // 本体が敵を消した後も、回の片づけで形と材質が見つかるよう原型の置き場に戻す。
      stage.visible = false; stage.add(model.mesh);
    }
    function update() {
      if (G.cine.active && !king) {
        const t = 1 - G.cine.left / b.intro;
        if (!titled && t >= .37) {
          titled = true;
          G.cine.title(name, sub, b.intro * .6);
          G.fx.sfx('special');
        }
        const roar = G.util.ease(G.util.clamp(Math.min((t - .27) * 5, (1 - t) * 4), 0, 1));
        model.pose(G.clock, 0, roar, 0, 0, 0, 0, roar * Math.sin(t * 27) * .28, roar);
        return;
      }
      if (!king) return;
      rug.pulse();
      if (king.alive) return;
      if (late) { late = false; downAt = G.clock; fall.start(king); }   // 相打ち：ペンペンが起きてから（本体の soloRise('win')）、倒した演出を始める
      // 最後の一撃：ふるえる → ふたが はじけて おもちゃが ふき出す → ただの おもちゃ箱にもどって、王冠がのる
      const F = b.fall; let t = G.clock - downAt; if (fall.skip && t < F.free) { downAt = G.clock - F.free; t = F.free; }
      fall.update(t);
      if (t >= F.free && !gift && model.mesh.parent !== stage) {
        stage.position.set(king.pos.x,0,king.pos.z); stage.rotation.y = king.yaw; stage.visible = true; stage.add(model.mesh); model.mesh.position.y = 0;   // 小さくなった箱は床にのこる
        king.remove(); rug.release();
        G.solo.top = 'クリア！';
      }
      if (t >= F.gift && !gift) { gift = true; const id = G.loot.roll(3); G.loot.grow(2); if (!G.loot.gain(id)) G.loot.pay(1000); }   // 箱が広がる・レジェンドは 持っていれば冷凍庫へ
      if (t >= F.over) G.solo.end('clear', 'おもちゃ箱キングを たおした！');
    }
    return { intro, update, retire, reset, get enemy() { return king; } };
  }

  // ボスを たおした時に見せるカメラの向き：out(x, z) がはみ出す長さ。ペンペンが前をふさがず、yaw0（今の正面）に近い所
  function finishYaw(G, P, yaw0, d, out) {
    const p = G.player.pos, near = Math.atan2(p.x-P.x,p.z-P.z), diff = (a,c) => Math.abs(Math.atan2(Math.sin(a-c),Math.cos(a-c))); let best = 1e9, yaw = yaw0;
    for (let i=0; i<24; i++) { const a = i*PI/12, cost = Math.max(0,out(P.x+d*Math.sin(a),P.z+d*Math.cos(a)))*3+Math.max(0,.62-diff(a,near))*4+diff(a,yaw0)*.8; if (cost<best) { best = cost; yaw = a; } }
    return yaw0+Math.atan2(Math.sin(yaw-yaw0),Math.cos(yaw-yaw0));
  }

  // 大ボスを たおした時の動きとカメラ（2026-12-31）。t は たおしてからの秒。数字は MAP.boss.fall
  function kingFall(G, m) {
    const T = G.THREE, { V3, clamp, ease, BX } = G.util, F = MAP.boss.fall, rug = MAP.rug, scale = MAP.boss.scale, N = 34, C = 46;
    const fx = new T.Group(); fx.name = 'king-fall'; fx.visible = false; G.solo.root.add(fx);
    const many = (name,geo,mat,n) => { const q = new T.InstancedMesh(geo,mat,n); q.name = name; q.frustumCulled = false; fx.add(q); return q; };
    const plain = G.util.M(0xffffff), kinds = [many('fall-cube',BX(.8,.8,.8),plain,N),many('fall-ball',new T.SphereGeometry(.52,10,8),plain,N)];
    const paper = many('fall-paper',new T.PlaneGeometry(.34,.22),new T.MeshBasicMaterial({ color:0xffffff, side:T.DoubleSide }),C), hues = [0xe8443a,0x2f78c8,0xffc93a,0x46b26a,0xf08a3c,0x9a6ad0], dye = new T.Color();
    for (const q of [...kinds,paper]) { q.setColorAt(0,dye.set(0xffffff)); q.count = 0; }   // 色の入れ物は count の数だけ作られる（0 にする前に）
    const mat = new T.Matrix4(), at = V3(), size = V3(), quat = new T.Quaternion(), turn = new T.Euler(), P = V3(), D = V3(), S = V3(), from = V3(), home = V3(), rnd = (a,b) => a+(b-a)*Math.random();
    let e, yaw0, yaw1, last, bits = [], done, over;
    const k01 = (t,a,b) => clamp((t-a)/(b-a),0,1), once = (key,fn) => { if (!done[key]) { done[key] = 1; fn(); } };
    const cam = (d,h,side = 0) => ({ x:P.x+D.x*d+S.x*side, y:h, z:P.z+D.z*d+S.z*side }), aim = h => ({ x:P.x, y:h, z:P.z });
    function start(king) {
      e = king; done = {}; bits = []; last = 0; over = false; P.copy(e.pos).setY(0); yaw0 = e.yaw;
      // カメラの向き：ラグの内がわで、ペンペンが前をふさがず、今の正面に近い所
      yaw1 = finishYaw(G,P,yaw0,12.4,(x,z) => Math.hypot(x-rug.x,z-rug.z)-rug.r+1.4); D.set(Math.sin(yaw1),0,Math.cos(yaw1)); S.set(D.z,0,-D.x);
      if (!G.cine.start({ onEnd(skipped) { over = !!skipped; } })) return;
      G.cine.shot({ from:cam(12.4,3.4,-2.2), to:cam(11.4,2.7,-.9), look:aim(4.1), lookTo:aim(4.2), fov:56, fovTo:53, t:F.pop });
      G.cine.shot({ to:cam(12.4,3.3,.4), lookTo:aim(6.6), fovTo:63, t:F.shut-F.pop-.1, ease:false });
      G.cine.shot({ to:cam(8.4,2.5,.9), lookTo:aim(.45), fovTo:46, t:F.name-F.shut+.1 });
      G.cine.shot({ to:cam(7.8,2.3,1.1), lookTo:aim(.5), t:F.free-F.name, ease:false });
    }
    // ふき出す おもちゃと紙ふぶき（カメラのほうへは とばさない）
    function burst() {
      G.fx.shake(.5); G.fx.sfx('boom',e); G.fx.sfx('powerup'); G.fx.impact(at.set(P.x,4.4,P.z),0xffe08a,true);
      fx.visible = true; m.crown.getWorldPosition(from); G.solo.root.attach(m.crown); home.copy(P).setY(0);
      for (let i=0; i<N; i++) { const a = yaw1+rnd(.95,2*PI-.95), v = rnd(1.6,6.4); bits.push({ q:kinds[i%2], x:P.x+rnd(-.9,.9), y:3.9+rnd(0,.8), z:P.z+rnd(-.9,.9), vx:v*Math.sin(a), vz:v*Math.cos(a), vy:rnd(8.5,16.5), g:21, r:.42, s:rnd(.75,1.25), w:rnd(3,8), a, color:hues[i%6], wait:rnd(0,.42), life:rnd(1.7,2.5) }); }
      for (let i=0; i<C; i++) { const a = yaw1+rnd(.5,2*PI-.5), v = rnd(1,7); bits.push({ q:paper, x:P.x, y:4.6, z:P.z, vx:v*Math.sin(a), vz:v*Math.cos(a), vy:rnd(9,15), g:9, drag:1.9, r:.04, s:rnd(.8,1.5), w:rnd(5,11), a, color:hues[(i*5+1)%6], wait:0, life:rnd(2.6,3.6) }); }
    }
    function draw(dt) {
      for (const q of [...kinds,paper]) q.count = 0;
      for (const o of bits) {
        if ((o.wait -= dt)>0 || (o.life -= dt)<=0) continue;
        o.vy -= o.g*dt; if (o.drag) { const k = Math.exp(-o.drag*dt); o.vx *= k; o.vz *= k; o.vy = Math.max(o.vy*k,-1.7); }
        o.x += o.vx*dt; o.y += o.vy*dt; o.z += o.vz*dt; if (o.y<o.r*o.s) { o.y = o.r*o.s; o.vy = o.drag ? 0 : Math.abs(o.vy)*.45; o.vx *= .7; o.vz *= .7; o.w *= .6; }
        o.a += o.w*dt; const s = o.s*Math.min(1,o.life*3); quat.setFromEuler(turn.set(o.a,o.a*.7,o.a*.4)); o.q.setMatrixAt(o.q.count,mat.compose(at.set(o.x,o.y,o.z),quat,size.setScalar(s))); o.q.setColorAt(o.q.count++,dye.set(o.color));
      }
      for (const q of [...kinds,paper]) { q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; q.visible = q.count>0; }
    }
    function update(t) {
      const dt = clamp(t-last,0,.05), now = G.clock; last = t; if (!e) return;
      if (!e.g) { draw(dt); return; }   // 片づけたあと：のこりの紙ふぶきだけ
      const sh = clamp(t/F.pop,0,1), open = k01(t,F.pop,F.pop+.16), sink = ease(k01(t,F.pop+.42,F.pop+.95)), small = ease(k01(t,F.pop+.55,F.shut-.08)), shut = k01(t,F.shut-.1,F.shut), hop = t>F.shut ? Math.exp(-(t-F.shut)*9)*Math.sin((t-F.shut)*26) : 0, land = t>F.crown ? Math.exp(-(t-F.crown)*8)*Math.sin((t-F.crown)*24) : 0;
      e.yaw = e.g.rotation.y = yaw0+(yaw1-yaw0)*ease(k01(t,.15,F.pop)); e.g.position.copy(e.pos);
      // ふるえる（だんだん はげしく）→ はじけた後は元の姿勢
      const jig = t<F.pop ? Math.sin(now*46)*(.12+.42*sh*sh) : 0;
      m.pose(now,0,0,0,0,sink,t<F.pop ? 1 : 0,jig,t<F.pop ? 0 : 1-sink,0,0,0,t<F.pop ? .035*Math.sin(now*31)*sh : .16*hop+.05*land,0);
      m.rage(t<F.pop ? 1-sh : 0); m.core.visible = m.stars.visible = t<F.pop; m.coil.visible = false;
      m.mesh.position.y = -Math.min(e.pos.y,12*t*t); m.mesh.scale.setScalar(scale*(1-(1-F.small)*small));   // 跳んでいる途中で倒したときは、床まで落ちる
      for (const [q,at] of [['puff1',.4],['puff2',.7],['puff3',.95]]) if (t>at && t<F.pop) once(q,() => { G.fx.sfx('poke',e); G.fx.puff(V3(P.x+rnd(-1.6,1.6),4.4,P.z+rnd(-1.2,1.2)),0xffffff,7); });
      if (t<F.pop) return;
      once('burst',() => { G.boss.hide(); burst(); }); draw(dt);
      const u = t-F.pop, fly = clamp(u/1.05,0,1);
      m.lid.rotation.x = shut ? -1.1+(SHUT+1.1)*shut : .29-(1.39+.25*Math.sin(Math.min(1,u/.5)*PI))*open; m.toys.visible = shut<.6;
      m.head.visible = sink<.97; m.toys.position.y = 0;
      for (const w of m.wings) { w.visible = fly<.12; }
      // ハンマーと盾は、回りながら とんでいって小さくなる
      for (const [q,sd] of [[m.hammer,-1],[m.shield,1]]) { q.visible = fly<1; q.position.x += sd*5.5*fly; q.position.y += 9*fly-8*fly*fly; q.rotation.z += sd*-5*fly; q.scale.setScalar(Math.max(.01,1-fly**3)); }
      if (t>F.shut) once('shut',() => { G.fx.sfx('guard',e); G.fx.puff(P,0xffffff,14); G.fx.shake(.12); });
      // 王冠：高く上がって、ふたの上に 落ちてくる
      const L = F.crown-F.pop, k = clamp(u/L,0,1), top = F.small*scale*TOP, g = 13, v = (top-from.y+g*L*L/2)/L, q = 1-.52*ease(k);
      m.crown.position.set(from.x+(home.x-from.x)*k,k<1 ? from.y+v*u-g*u*u/2 : top+Math.abs(land)*.42,from.z+(home.z-from.z)*k); m.crown.rotation.set(0,yaw1+(1-k)*2.4,(1-k)*PI*4); m.crown.scale.setScalar(scale*q);
      if (k>=1) once('crown',() => { G.fx.sfx('bash',e); G.fx.sparks(m.crown.position,0xffe08a,14,4); });
      if (t>F.name) once('name',() => { G.fx.sfx('chest'); if (G.cine.active) G.cine.title('クリア！','ただの おもちゃ箱に もどった',F.free-F.name); });
    }
    const TOP = 4.75, SHUT = 1.45;   // ふたを閉めた箱の高さ（大きさ1のとき）・閉めた角度
    return { start, update, get skip() { return over; } };
  }

  // 大ボスの攻撃（2026-12-31 作り直し）。赤は予告だけで、光った瞬間にねらいを固定する。
  // 体力 2/3・1/3 で段（d.stage）が上がり、ほえる（その間は効かない。1発で段をとばせない）→ おもちゃの雨。技の回数がふえ、予告が短くなる。
  // むねの はぐるま（正面だけ2倍）が出るのは3つ。どれも、ここまでの番人の おさらい：
  //   ① 突進をよけて 壁に ぶつけさせた ② ゴムまりを 打ち返して 当てた（鉄の玉は打ち返せない） ③ 3連たたきの さいごに ハンマーが ささった
  function kingAttacks(G, model, rand = Math.random) {
    const T = G.THREE, { V3, clamp, ease, toonMat, BX } = G.util;
    const b = MAP.boss, { scale, slam, rush, toss, triple, jump, spin:whirl, ball, rain, hop } = b, rug = MAP.rug;
    const fx = new T.Group(); G.solo.root.add(fx);
    const warn = new T.MeshBasicMaterial({ color: 0xff362d, transparent: true, depthWrite: false });
    const circle = new T.RingGeometry(.91, 1, 36).rotateX(-PI / 2);
    const mark = discMark(G,'king-target'), ring = G.solo.root.getObjectByName('king-target');
    const stripe = new T.Group(); stripe.name = 'king-line'; stripe.visible = false; fx.add(stripe);
    const lane = laneMark(G,stripe,(b.r + .35) * scale * 2,1,0);
    const wave = part(G, fx, 'king-shock', circle, new T.MeshBasicMaterial({
      color: 0xffd954, transparent: true, depthWrite: false }), 0, 0, 0);
    // 輪の中をうすくぬる（2026-12-28 作者「攻撃マークが見えない」。輪だけでは細い）。輪といっしょに動く。
    const inside = new T.MeshBasicMaterial({ color: 0xff1829, transparent: true, opacity: .45, depthWrite: false }), disc = new T.CircleGeometry(.92, 36).rotateX(-PI / 2);
    const toys = [new T.SphereGeometry(.5, 10, 6), BX(.84, .84, .84)].map((geo, i) => {
      const target = part(G, fx, 'toy-target', circle, warn, 0, 0, 0);
      target.scale.setScalar(.95 * scale); part(G, target, 'king-fill', disc, inside, 0, -.01, 0);
      const mesh = part(G, fx, 'toy-shot', geo, toonMat(i ? 0x53e2a7 : 0xffb22c), 0, 0, 0, true);
      mesh.scale.setScalar(scale);
      mesh.visible = target.visible = false;
      return { target, mesh, shot: null, onEnd() { target.visible = mesh.visible = false; fx.add(mesh); } };
    });
    ring.visible = wave.visible = false;
    const d = { phase: 'walk', move: '', time: 0, count: 0, stage: 0, next: null, dazed: 0, bats: 0 };
    const point = V3(), from = V3(), velocity = V3(), takeoff = V3(), landing = V3();
    const strike = { r: (b.r + .35) * scale, arc: 160, dmg: rush.dmg, kb: 6, cd: 5 };
    let waveTime = 0, hot = false, stride = 0, flank = 0, repeats = 0, since = 0, rained = 0, turning = false, struck = false, hint = 0;
    let spinStart = 0, spent = false, steam = 0;
    const by = list => list[Math.min(d.stage,list.length-1)], quick = t => t*by(b.quick);

    // 形の動き：目標の数字へバネで動かす（重いハンマーや体が、少し行きすぎて もどる）
    const P = { raise:0, hit:0, run:0, toss:0, shield:0, lean:0, roar:0, squash:0 }, X = { ...P }, V = { ...P };
    const hard = k => k==='hit' ? 1100 : k==='squash' ? 300 : k==='lean' ? 150 : 420;
    function still() { for (const k in P) P[k] = X[k] = V[k] = 0; }

    function cancel() {
      for (const a of toys) {
        if (a.shot?.alive) a.shot.end();
        a.target.visible = false;
      }
      for (const m of balls) drop(m);
      drops.length = 0; drawRain();
      lane.show(0); mark.hide(); stripe.visible = wave.visible = model.core.visible = hot = false;
      open(false);
    }
    function open(on) { G.solo.top = on ? 'まえの はぐるまを たたこう！' : ''; G.boss.open(on); }
    function phase(e, next) {
      if (d.phase==='stuck' || d.phase==='daze') open(false);
      d.phase = next; d.time = 0;
      e.state = /tell|charge|spin|rain/.test(next) ? 'attack' : 'idle';
      e.vel.set(0, 0, 0);
    }
    // 目を回す・ささって動けない：弱点が出る
    function expose(e, name) { since = 0; phase(e,name); d.dazed++; open(true); G.fx.sfx('chargeFull', e); G.fx.slow(.35,.28); }

    // ----- ゴムまり（打ち返せる）と 鉄の玉（よける）。まっすぐ転がり、壁で はね返る -----
    const gores = [0xe8443a,0xfff4dc,0x2f78c8,0xffc93a], skin = toonMat(0xffffff,{ vcol:true, shade:0xb9abc8, gloss:.5 });
    const balls = [
      painted(T,Array.from({ length:8 },(_,i) => [new T.SphereGeometry(1,3,10,i*PI/4,PI/4),gores[i%4],0,0,0])),
      painted(T,[[new T.SphereGeometry(1,18,10),0x59606c,0,0,0],[new T.TorusGeometry(.985,.075,5,22),0x9aa3b0,0,0,0],[new T.TorusGeometry(.985,.075,5,22).rotateY(PI/2),0x9aa3b0,0,0,0]]),
    ].map((geo,iron) => {
      const mesh = part(G,fx,iron ? 'king-iron' : 'king-ball',geo,skin,0,0,0,true), road = new T.Group(); mesh.visible = false; mesh.castShadow = true; mesh.scale.setScalar(ball.r); fx.add(road);
      return { iron:!!iron, mesh, road, strip:laneMark(G,road,ball.r*1.9,1,0), pos:mesh.position, live:false, foe:null };
    });
    const axis = V3(), turn = new T.Quaternion();
    let mercy = 0, clang = 0;
    function drop(m) { m.live = m.mesh.visible = false; m.strip.show(0); if (m.foe) { m.foe.remove(); m.foe = null; } }
    function pop(m) { const at = m.pos.clone(), color = m.iron ? 0xb8c0cc : 0xffd23a; G.fx.impact(at,color,true); G.fx.sparks(at,color,16,8); G.fx.sfx(m.iron ? 'iron' : 'bash',m,.8); drop(m); }
    function roll(e, m) {
      const u = Math.sin(e.yaw), v = Math.cos(e.yaw); drop(m);
      Object.assign(m,{ live:true, by:null, fx:u, fz:v, v:ball.speed*by(ball.fast), vy:-7, t:0, bounce:by(ball.bounce), hurt:0, snd:0 });
      m.pos.set(e.pos.x+u*(e.r+ball.r+.2),3.2,e.pos.z+v*(e.r+ball.r+.2)); m.mesh.visible = true;
      m.foe = G.enemy.add({ name:m.iron ? 'てつの玉' : 'ゴムまり', x:m.pos.x, z:m.pos.z, y:0, r:ball.r+.2, h:ball.r*2+.3, hp:1e6, weight:1000, armor:true, grab:false, fly:true, solid:false, lock:false, bar:false, map:false, pose:false, onHit(h) { batted(e,m,h); } });
      G.fx.sfx('go',e); G.fx.sfx('roll',e);
    }
    function batted(e, m, h) {
      if (h.silent || !h.by || !m.live || m.by) return;
      if (m.iron) { if (G.clock>clang) { clang = G.clock+.5; G.fx.sfx('iron',m,1); G.fx.sparks(m.pos.clone(),0xffd98a,10,6); G.fx.toast('てつの玉は かたい！ よけよう！'); } return; }
      const x = e.pos.x-m.pos.x, z = e.pos.z-m.pos.z, l = Math.hypot(x,z) || 1;
      Object.assign(m,{ by:h.by, fx:x/l, fz:z/l, v:ball.back, vy:4, t:0 }); d.bats++; m.strip.show(0);
      G.fx.sfx('bash',m,1); G.fx.impact(m.pos.clone(),0xffd23a,true); G.fx.puff({ x:m.pos.x, y:0, z:m.pos.z },0xffe3a0,8); G.fx.shake(.14);
    }
    function rollBalls(dt, e) {
      const me = G.player, p = me.pos, now = G.clock, K = HOCHO.back;
      for (const m of balls) {
        if (!m.live) continue;
        m.t += dt; const ds = m.v*dt, r = ball.r;
        m.pos.x += m.fx*ds; m.pos.z += m.fz*ds; m.vy -= 26*dt; m.pos.y += m.vy*dt;
        if (m.pos.y<r) { m.pos.y = r; if (m.vy<-3) { G.fx.puff({ x:m.pos.x, y:0, z:m.pos.z },0xd9b98a,4); G.fx.sfx('slam',m,.35); m.vy *= m.iron ? -.15 : -.34; } else m.vy = 0; }
        m.mesh.quaternion.premultiply(turn.setFromAxisAngle(axis.set(m.fz,0,-m.fx),ds/r));
        const k = m.by ? 0 : K.ahead, f = m.foe;   // 当たりは床から玉の上まで（はねている間も たたける）
        f.pos.set(m.pos.x+m.fx*k,0,m.pos.z+m.fz*k); f.h = m.pos.y+r+.3; f.vy = f.burnT = 0; f.hp = f.max;
        const x = p.x-m.pos.x, z = p.z-m.pos.z; f.bat = !m.by && !m.iron && x*m.fx+z*m.fz>0;
        // 帰ってきた玉が 王さまに当たる
        const near = Math.hypot(e.pos.x-m.pos.x,e.pos.z-m.pos.z)<r+e.r;
        if (m.by && near) { pop(m); bonk(e,m.by); if (!e.alive) return; continue; }
        // ラグのふちの壁で はね返る（回数を使いきるか、王さまに さわると割れる）
        const cx = m.pos.x-rug.x, cz = m.pos.z-rug.z, l = Math.hypot(cx,cz) || 1, out = (m.fx*cx+m.fz*cz)/l;
        if (l>rug.r-r-.1 && out>0) {
          if (m.by || m.bounce--<=0) { pop(m); continue; }
          m.fx -= 2*out*cx/l; m.fz -= 2*out*cz/l; m.pos.x = rug.x+cx/l*(rug.r-r-.1); m.pos.z = rug.z+cz/l*(rug.r-r-.1);
          // はね返りは、半分だけペンペンの方へ曲がる
          const a = p.x-m.pos.x, c = p.z-m.pos.z, q = Math.hypot(a,c) || 1; m.fx += a/q*.8; m.fz += c/q*.8; const n = Math.hypot(m.fx,m.fz) || 1; m.fx /= n; m.fz /= n;
          G.fx.sfx('slam',m,.7); G.fx.sparks(m.pos.clone(),0x9ae8ff,10,6); m.hurt = 0;
        }
        if (m.t>ball.life || (!m.by && near && m.t>.8)) { pop(m); continue; }
        // ペンペンに当たる（玉へ向けて ふり始めているときと、通りすぎた玉は当たらない）
        if (!m.by && me.alive && m.hurt<now && mercy<now && x*x+z*z<(r+.45)**2 && p.y<m.pos.y+r*.7 && x*m.fx+z*m.fz>-.35*r) {
          const swing = !m.iron && me.state==='attack' && me.st<K.late && -(x*Math.sin(me.yaw)+z*Math.cos(me.yaw))>.5*Math.hypot(x,z);
          if (!swing) {
            if (G.enemy.area({ x:m.pos.x, y:p.y+.8, z:m.pos.z },r+1.1,{ dmg:ball.dmg, kb:8.5, up:6, from:f, hgt:3, ub:m.iron })) { mercy = now+1.2; G.fx.shake(.2); if (!m.iron) { pop(m); continue; } }
            else if (me.state==='guard') { pop(m); continue; }
            else m.hurt = now+.12;
          }
        }
        // 前の床の赤い帯
        const dot = cx*m.fx+cz*m.fz, len = Math.min(m.v*.7,Math.sqrt(Math.max(0,dot*dot+(rug.r-.3)**2-l*l))-dot);
        if (!m.by && len>.6) { m.road.position.set(m.pos.x,.02,m.pos.z); m.road.rotation.y = Math.atan2(m.fx,m.fz); m.strip.show(1,len); } else m.strip.show(0);
        if (now>=m.snd) { m.snd = now+.2; G.fx.sfx('roll',m,.7); }
      }
    }
    function bonk(e, who) {
      G.fx.impact(point.copy(e.pos).setY(3.4),0xffe08a,true); G.fx.sfx('bash',e); G.fx.shake(.34);
      V.squash = -5; V.lean = -3; e.damage(ball.bonk,who); if (!e.alive || turning || d.phase==='roar') return;
      // 跳んでいる途中・予告の途中に当たった：その技をやめて、床へおとす（赤い印も消す）
      e.fly = false; e.vy = 0; mark.hide(); lane.show(0); stripe.visible = false;
      d.move = 'ball'; expose(e,'daze'); hintOnce('めを まわした！ いまだ！');
    }
    function hintOnce(text) { if (!hint) { hint = 1; G.fx.toast(text); } }

    // ----- おもちゃの雨：赤い丸に おもちゃが ふってくる。1つは ペンペンの足もと、ほかは すき間をあけて -----
    const RN = 21, drops = [], flat = new T.Matrix4(), at = V3(), size = V3(), face = new T.Quaternion(), spinE = new T.Euler(), dye = new T.Color();
    const many = (name,geo,mat,order) => { const m = new T.InstancedMesh(geo,mat,RN); m.name = name; m.frustumCulled = false; m.renderOrder = order; m.visible = false; fx.add(m); return m; };
    const spots = [many('rain-area',new T.CircleGeometry(1,28).rotateX(-PI/2),markPaint(G,0xff1829,.34),1), many('rain-fill',new T.CircleGeometry(1,28).rotateX(-PI/2),markPaint(G,0xff1829,.5),2), many('rain-rim',new T.RingGeometry(.95,1,36).rotateX(-PI/2),markPaint(G,0xfff0dc,.85),3)];
    const plain = G.util.M(0xffffff), falls = [many('rain-cube',BX(1.25,1.25,1.25),plain,0),many('rain-ball',new T.SphereGeometry(.78,10,8),plain,0)], hues = [0xe8443a,0x2f78c8,0xffc93a,0x46b26a,0xf08a3c,0x9a6ad0];
    for (const m of falls) m.setColorAt(0,dye.set(0xffffff));
    function drawRain() {
      const on = drops.length>0; for (const m of [...spots,...falls]) { m.visible = on; m.count = 0; } if (!on) return;
      const put = (m,x,y,z,s,sy,q) => { m.setMatrixAt(m.count++,flat.compose(at.set(x,y,z),q || face.identity(),size.set(s,sy,s))); };
      for (const o of drops) {
        const k = o.t/o.len, u = clamp((o.t-o.len+rain.fall)/rain.fall,0,1), after = (o.t-o.len)/.4;
        if (k<1) { put(spots[0],o.x,.06,o.z,rain.r,1); put(spots[1],o.x,.075,o.z,rain.r*Math.max(.01,k),1); put(spots[2],o.x,.09,o.z,rain.r,1); }
        const m = falls[o.kind], y = k<1 ? .6+15*(1-u*u) : .6+1.7*Math.sin(PI*Math.min(1,after)), s = k<1 ? (u>0 ? 1.1 : 0) : 1.1*(1-Math.max(0,after)**2);
        if (s>.01) { m.setColorAt(m.count,dye.set(o.color)); put(m,o.x,y,o.z,s,s,new T.Quaternion().setFromEuler(spinE.set(o.t*5,o.t*3+o.x,0))); }
      }
      for (const m of [...spots,...falls]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
    function pour(e) {
      const p = G.player.pos, wave = [], put = (x,z) => { const o = { x, z, t:0, len:quick(rain.tell), kind:drops.length%2, color:hues[Math.floor(rand()*hues.length)], hit:false }; wave.push(o); drops.push(o); };
      put(p.x,p.z);
      for (let i=0; i<60 && wave.length<by(rain.n) && drops.length<RN; i++) {
        // 近くに多く落とす（遠くに落ちても こわくない）
        const a = rand()*2*PI, q = 2.6+rand()*8, x = p.x+q*Math.sin(a), z = p.z+q*Math.cos(a);
        if (Math.hypot(x-rug.x,z-rug.z)<rug.r-rain.r && Math.hypot(x-e.pos.x,z-e.pos.z)>e.r+1 && wave.every(o => Math.hypot(o.x-x,o.z-z)>rain.r*2+rain.room)) put(x,z);
      }
      G.fx.sfx('charge',e,.5);
    }
    // 段が上がったときの雨には、回復が まざっている
    let gift = 0;
    function gifts(e) { const u = Math.atan2(G.player.pos.x-e.pos.x,G.player.pos.z-e.pos.z); LOOT?.spill('heal',e.pos.x+Math.sin(u)*2.6,6,e.pos.z+Math.cos(u)*2.6,{ dir:u, wide:1.2, v:5, up:7 }); }
    function fallRain(dt, e) {
      for (const o of drops) {
        o.t += dt;
        if (!o.hit && o.t>=o.len) { o.hit = true; at.set(o.x,0,o.z); G.enemy.area({ x:o.x, y:0, z:o.z },rain.r-.35,{ from:e, dmg:rain.dmg, kb:4.5 }); G.fx.puff({ x:o.x, y:0, z:o.z },0xffe0a0,5); G.fx.sfx('slam',at.clone(),.35); }
      }
      for (let i=drops.length-1; i>=0; i--) if (drops[i].t>drops[i].len+.4) drops.splice(i,1);
      drawRain();
    }

    // ----- 予告 -----
    const laneLength = (x, z, u, v) => { const px = x-rug.x, pz = z-rug.z, dot = px*u+pz*v; return Math.sqrt(Math.max(.01,dot*dot+rug.r**2-px*px-pz*pz))-dot; };   // 半直線と円の交点まで
    function warnMove(e) {
      phase(e, 'tell');
      d.count++;
      const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw);
      point.copy(e.pos); point.y = .09;
      if (d.move === 'rush') {
        const length = laneLength(point.x,point.z,dx,dz); struck = false;
        stripe.position.set(point.x,.03,point.z); stripe.rotation.y = e.yaw; stripe.scale.z = length; stripe.visible = true; lane.show(.01,1);
        point.x += dx * e.r; point.z += dz * e.r;
      } else if (d.move === 'jump' || d.move === 'spin') {
        spent = false;
        if (d.move === 'jump') {
          // 壁側にもペンペン1羽の幅を空ける。着地点はこの瞬間のまま。
          const x = G.player.pos.x - rug.x, z = G.player.pos.z - rug.z;
          const k = Math.min(1, (rug.r - e.r - 1.2) / (Math.hypot(x, z) || 1));
          point.set(rug.x + x*k, .09, rug.z + z*k);
          takeoff.copy(e.pos);
        }
        aim(point,d.move === 'jump' ? e.r : whirl.radius * scale);
      } else if (d.move === 'toss') {
        const p = G.player.pos, offset = (d.count % 2 ? 3 : -3) * scale;
        for (let i = 0; i < toys.length; i++) {
          const target = toys[i].target;
          const x = p.x - rug.x + dz * offset * i, z = p.z - rug.z - dx * offset * i;
          const k = Math.min(1, (rug.r - .6) / (Math.hypot(x, z) || 1));
          target.position.set(rug.x + x * k, .09, rug.z + z * k);
          target.visible = true;
        }
        point.copy(toys[0].target.position);
      } else if (d.move === 'ball') {
        point.x += dx*(e.r+1); point.z += dz*(e.r+1);
      } else {
        point.x += dx * slam.reach * scale; point.z += dz * slam.reach * scale;
        aim(point,slam.radius * scale);
      }
      // 頭が画面から切れていても、足もとの予告は見える高さにする。
      point.y = 1;
      G.enemy.tell(point, true);
      G.fx.sfx('charge', e, .6);
    }
    const spot = V3(); let spotR = 1;
    function aim(p, r) { spot.copy(p); spotR = r; mark.aim(p.x,.03,p.z,r,.01); }
    const tellTime = () => { const m = b[d.move], again = d.count>1 && m.again ? m.again : m.tell; return quick(again); };
    function throwToys(e) {
      // 着地点から初速を逆算。弾が消えるまで次を出さず、同時に2個まで。
      const grav = 20 * scale, t = toss.flight;
      const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw);
      for (const a of toys) {
        const side = a === toys[0] ? -.74 : .55;
        from.set(e.pos.x + (dx + dz*side)*scale, 4.18*scale, e.pos.z + (dz - dx*side)*scale);
        velocity.copy(a.target.position).sub(from).divideScalar(t);
        velocity.y += grav * t / 2;
        a.mesh.visible = true;
        a.shot = G.enemy.shot(e, { from, dir: velocity, spd: velocity.length(), grav, spin: 7,
          r: .5 * scale, dmg: toss.dmg, kb: 3, mesh: a.mesh, life: t + .25, onEnd: a.onEnd });
      }
      G.fx.sfx('swing', e);
      phase(e, 'flight');
    }
    // ジャンプの衝撃は広がる輪が通る瞬間に一度だけ判定する。
    function expand(dt, e) {
      const land = wave.userData.land;
      const duration = land ? jump.radius / jump.speed : .43;
      const radius = scale * (land ? jump.radius : slam.radius);
      const before = wave.scale.x;
      waveTime = Math.max(0,waveTime - dt);
      wave.visible = waveTime > 0;
      wave.material.opacity = Math.min(1, 2*waveTime/duration);
      wave.scale.setScalar(radius*(1-waveTime/duration));
      if (!hot) return;
      const p = G.player.pos, c = wave.position, dist = Math.hypot(p.x-c.x,p.z-c.z);
      if (dist < before-.45 || dist > wave.scale.x+.45) return;
      hot = false;
      G.enemy.area(c,wave.scale.x,{ from:e, dmg:jump.dmg, kb:6, hgt:jump.low*scale });
    }
    function shock(land, t) { wave.userData.land = hot = land; wave.position.copy(spot).setY(.09); wave.scale.setScalar(land ? 0 : .01); wave.visible = true; wave.material.opacity = 1; waveTime = t; }
    function land(e) {
      mark.hide(); shock(true,jump.radius / jump.speed); V.squash = -4.5;
      G.fx.shake(.23); G.fx.sfx('slam',e); G.fx.puff(e.pos,0xffdc82,12);
      if (d.count < by(jump.times) && !turning) phase(e,'land');
      else phase(e,'rest');
    }
    function smash(e) {
      const multi = d.move === 'triple';
      mark.hide(); shock(false,.43); P.hit = X.hit = 1; V.hit = 0; V.squash = -2.2; V.lean = 1.6;
      G.enemy.area(spot, slam.radius * scale, { from: e, dmg: multi ? triple.dmg : slam.dmg, kb: 5.5 });
      G.fx.shake(.19); G.fx.sfx('slam', e);
      G.fx.sparks(spot, 0xffc948, 12, 6); G.fx.puff(spot,0xffdc82,7);
      if (!multi) phase(e, 'rest');
      else if (d.count < 3) phase(e, 'gap');
      else expose(e,'stuck');
    }

    // ----- つぎの技。さっきの技は くじを減らし、続けて2回まで。弱点の出る技が4回来なければ、かならず出す -----
    function choose(e, dist, counter) {
      const S = d.stage, near = dist <= (slam.reach + slam.radius * .84) * scale, last = d.move, bag = [];
      const put = (m, n) => { if (m===last && repeats>=2) return; for (let i=0; i<(m===last ? 1 : n); i++) bag.push(m); };
      if (counter) return 'spin';
      if (S && rained>=by(rain.every)) return 'rain';
      if (since>=4) { if (near && S) put('triple',3); else put('rush',2); put('ball',1); }
      else if (near) { put('slam',4); if (S) put('triple',4); put('ball',1); put('jump',S ? 3 : 2); put('rush',2); if (!S) put('toss',1); }
      else { put('rush',4); put('ball',3); put(S ? 'jump' : 'toss',3); if (!S) put('jump',2); }
      return bag.length ? bag[Math.floor(rand()*bag.length)] : near ? 'slam' : 'rush';
    }
    function begin(e, move, dist) {
      repeats = move === d.move ? repeats + 1 : 1;
      since++; rained++; d.move = move; d.count = 0; flank = 0;
      if (move === 'rain') { rained = 0; phase(e,'rain'); return; }
      // 玉は、近いときは うしろへ跳んで間合いを作ってから
      if (move === 'ball' && dist < ball.near) { leap(e); return; }
      warnMove(e);
    }
    function leap(e) {
      const p = G.player.pos, away = Math.atan2(e.pos.x-p.x,e.pos.z-p.z); let best = -1; takeoff.copy(e.pos);
      for (const w of [0,.5,-.5,1,-1,1.5,-1.5,2.1,-2.1]) {
        const x = e.pos.x+hop.len*Math.sin(away+w)-rug.x, z = e.pos.z+hop.len*Math.cos(away+w)-rug.z, k = Math.min(1,(rug.r-e.r-.6)/(Math.hypot(x,z) || 1)), ax = rug.x+x*k, az = rug.z+z*k, q = Math.hypot(ax-p.x,az-p.z);
        if (q>best+.1) { best = q; landing.set(ax,0,az); }
      }
      phase(e,'hop'); V.squash = 3; G.fx.sfx('jump',e); G.fx.puff(e.pos,0xffdc82,8);
    }
    // 段が上がる：ほえている間は効かない
    function rage(e) { turning = false; cancel(); phase(e,'roar'); d.stage++; G.fx.pace(1+.06*d.stage); gift = rain.heal; G.fx.sfx('special',e); G.fx.shake(.3); G.fx.slow(.4,.3); G.fx.toast(d.stage>1 ? '王さまが カンカンだ！ ここが がんばりどころ！' : '王さまが おこった！ おもちゃの雨が くるぞ！'); }
    function onHit(h, e) {
      if (d.phase==='roar') return false;
      if (h.player && h.front && model.core.visible) h.dmg *= 2;
      if (d.stage<2) {   // 1発で次の段を とびこえない
        const floor = e.max*b.stages[d.stage]; if (turning) return false;
        if (e.hp-h.dmg<=floor) { h.dmg = Math.max(.01,e.hp-floor); turning = true; }
      }
    }

    function update(dt, e) {
      const p = G.player.pos, x = p.x - e.pos.x, z = p.z - e.pos.z, dist = Math.hypot(x, z);
      e.vel.set(0, 0, 0);
      if (!G.player.alive || e.busy) {
        e.fly = false; flank = 0; still();
        model.pose(G.clock);
        cancel(); phase(e, 'walk'); return;
      }
      d.time += dt;
      if (wave.visible) expand(dt,e);
      if (drops.length) fallRain(dt,e);
      rollBalls(dt,e); if (!e.alive) return;
      if (turning && !e.fly && d.phase!=='charge') rage(e);
      let step = 0, stuck = 0, wobble = 0, bounce = 0;
      const t = d.time, move = d.move;
      for (const k in P) P[k] = 0;
      // 横と後ろに居続けた時間。攻撃中なら終わってから反撃し、正面に戻れば取り消す。
      // 正面の左右70度はコアをねらえる範囲。そこから外に回り込んだら数える。
      const atSide = dist <= whirl.radius * scale && x * Math.sin(e.yaw) + z * Math.cos(e.yaw) < .34 * dist;
      flank = atSide && !/spin|stuck|daze|roar/.test(d.phase) && !e.fly ? flank + dt : 0;
      if (d.phase === 'walk') {
        const counter = flank > 0 && !(move === 'spin' && repeats >= 2);
        const angle = counter ? PI : e.face(p.x, p.z, b.turn, dt);
        if (dist > 3.7 * scale && angle < .55) {
          e.vel.set(x, 0, z).setLength(b.walk * by(b.pace) * scale);
          const before = Math.floor(stride / PI);
          stride += dt * 5 * by(b.pace);
          step = Math.sin(stride);
          if (Math.floor(stride / PI) !== before) { G.fx.shake(.05); G.fx.sfx('slam', e, .28); V.squash -= .6; }
        }
        if (t + 1e-6 >= quick(b.wait) && (angle < .14 || counter && flank + 1e-6 >= quick(whirl.flank))) {
          const next = d.next || choose(e,dist,counter); d.next = null; begin(e,next,dist);
        }
      } else if (d.phase === 'tell') {
        const k = Math.min(1, (t + 1e-6) / tellTime());
        warn.opacity = .62 + .28 * Math.sin(k * 16);
        if (move === 'rush') {
          lane.show(Math.max(.01,k),1); P.run = ease(k); P.lean = -.1*k; wobble = Math.sin(t*40)*.09*k;
          if (k === 1) { lane.show(0); stripe.visible = false; phase(e, 'charge'); V.lean = 2; V.squash = -1.5; G.fx.sfx('go', e); }
        } else if (move === 'jump') {
          // 最初の2割で縮み、残りを放物線で移動。体の当たりも一緒に上げる。
          const u = Math.max(0,(k-.2)/.8);
          P.run = Math.min(1,k*5) * (1-u); P.squash = u>0 ? .07*(1-u) : -.12; P.lean = .06;
          e.fly = k < 1; e.vy = 0;
          if (u > 0) e.pos.lerpVectors(takeoff,spot,ease(u));
          e.pos.y = 4*u*(1-u)*jump.height*scale;
          bounce = Math.min(e.pos.y/scale,1.65)*(1-u*.8);
          mark.aim(spot.x,.03,spot.z,spotR,k);
          if (k === 1) land(e);
        } else if (move === 'spin') {
          P.run = ease(k); P.lean = -.05*k;
          P.shield = ease(Math.max(0,4*k-3)); mark.aim(spot.x,.03,spot.z,spotR,k);
          if (k === 1) {
            spinStart = e.yaw;
            mark.hide(); phase(e,'spin'); G.fx.sfx('swing',e);
          }
        } else if (move === 'toss' || move === 'ball') {
          P.toss = ease(k); P.lean = -.07*k;
          wobble = Math.sin(t * 30) * .26;
          if (move === 'ball') {   // 転がる道を先に見せる。さいごの 0.25秒は向きを変えない
            if (t < tellTime()-.25) e.face(p.x,p.z,b.turn*1.6,dt);
            const m = balls[by(ball.kinds)[d.count-1]], u = Math.sin(e.yaw), v = Math.cos(e.yaw), ax = e.pos.x+u*(e.r+.2), az = e.pos.z+v*(e.r+.2); m.road.position.set(ax,.02,az); m.road.rotation.y = e.yaw; m.strip.show(Math.max(.01,k),Math.max(.5,laneLength(ax,az,u,v)-.4));
          }
          if (k === 1) {
            if (move === 'toss') throwToys(e);
            else { const list = by(ball.kinds); roll(e,balls[list[d.count-1]]); V.lean = 2.4; V.squash = 2; phase(e,d.count<list.length ? 'gap' : 'watch'); }
          }
        } else {
          const swing = ease(clamp((k - .72) / .28, 0, 1));
          P.raise = ease(Math.min(1, k * 1.8)) * (1 - swing); P.lean = -.08*P.raise+.05*swing;
          P.hit = swing + (move === 'triple' && d.count > 1 ? 1 - ease(Math.min(1, k * 2)) : 0);
          mark.aim(spot.x,.03,spot.z,spotR,k);
          if (k === 1) { smash(e); stuck = +(d.phase === 'stuck'); }
        }
      } else if (d.phase === 'hop') {
        const k = Math.min(1,(t+1e-6)/hop.t); e.fly = k<1; e.vy = 0; e.pos.lerpVectors(takeoff,landing,ease(k)); e.pos.y = 4*k*(1-k)*hop.up; bounce = Math.min(e.pos.y,1.2); P.lean = -.06;
        e.face(p.x,p.z,6,dt);
        if (k===1) { V.squash = -3.5; G.fx.sfx('slam',e,.6); G.fx.shake(.12); G.fx.puff(e.pos,0xffdc82,8); e.yaw = Math.atan2(p.x-e.pos.x,p.z-e.pos.z); warnMove(e); }
      } else if (d.phase === 'land') {
        P.run = .5; P.squash = -.04; if (t>=.32) warnMove(e);
      } else if (d.phase === 'spin') {
        const k = Math.min(1,(t+1e-6)/whirl.turn);
        e.yaw = spinStart + 2*PI*k;
        P.run = 1-ease(Math.min(1,k*6));
        P.shield = X.shield = 1;
        // 盾が通ったときだけ。当たらなくても、ガード・回避した相手を再判定しない。
        const facing = x*Math.cos(e.yaw) - z*Math.sin(e.yaw);
        if (!spent && dist <= whirl.radius*scale+.45 && facing >= .91*dist) {
          spent = true;
          G.enemy.area(e.pos,whirl.radius*scale,{ from:e, dmg:whirl.dmg, kb:6, hgt:2 });
        }
        if (k === 1) { e.yaw = spinStart; phase(e,'rest'); }
      } else if (d.phase === 'charge') {
        const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw), more = d.count < by(rush.times) && !turning;
        P.run = 1; P.lean = .09; step = Math.sin(t * 17);
        if (G.enemy.strike(e, strike)) struck = true;
        // 本体の押し合いは地形の判定より後。壁との間にいるペンペンを押し出さない。
        const speed = rush.speed * scale, nx = e.pos.x - rug.x + dx * speed * dt, nz = e.pos.z - rug.z + dz * speed * dt, out = nx * dx + nz * dz > 0, far = Math.hypot(nx, nz) + e.r;
        const pinned = dist < e.r + 1.5 && x * dx + z * dz > 0 && out && far + 1 > rug.r;
        if (more && out && far + 1.6 > rug.r) { phase(e,'skid'); G.fx.sfx('swing',e); G.fx.puff(e.pos,0xe8d2a0,10); }
        else if (pinned || (e.wall && e.wall.x * dx + e.wall.z * dz < 0)) {
          G.fx.shake(.3); G.fx.sfx('bash', e); V.squash = -5; V.lean = -3.4;
          G.fx.puff(e.pos, 0x77ddff, 12); G.fx.sparks(point.set(e.pos.x+dx*e.r,2.6,e.pos.z+dz*e.r),0x9ae8ff,18,8);
          if (pinned || struck) phase(e, 'rest'); else { expose(e,'daze'); hintOnce('かべに ぶつかった！ いまだ！'); }
        } else e.vel.set(dx, 0, dz).multiplyScalar(speed);
      } else if (d.phase === 'skid') {
        // すべりながら向きなおって、もう一度
        const k = t/rush.skid; P.run = 1; P.lean = -.1; wobble = Math.sin(t*36)*.12;
        e.face(p.x,p.z,9,dt); if (k>=1) { e.yaw = Math.atan2(x,z); warnMove(e); }
      } else if (d.phase === 'flight') {
        P.toss = 1 - ease(Math.min(1, t / toss.flight));
        if (!toys[0].shot.alive && !toys[1].shot.alive) {
          if (d.count < 2) warnMove(e);
          else phase(e, 'rest');
        }
      } else if (d.phase === 'watch') {
        // 転がした玉を見ている。割れるか、時間がたつまで
        P.toss = Math.max(0,.5-t); e.face(p.x,p.z,b.turn,dt); P.lean = .03*Math.sin(t*5);
        if ((!balls[0].live && !balls[1].live) || t>=ball.watch) phase(e,'rest');
      } else if (d.phase === 'rain') {
        const n = by(rain.waves), all = n*rain.gap; P.toss = t<all ? 1 : 0; wobble = t<all ? Math.sin(t*32)*.24 : 0;
        if (d.count<n && t>=.55+d.count*rain.gap) { d.count++; pour(e); if (gift>0) { gift--; gifts(e); } V.squash = 2.4; V.lean = -1; G.fx.sfx('jump',e); G.fx.sparks(point.set(e.pos.x,5.2,e.pos.z),0xffd23a,10,9); }
        if (d.count>=n && !drops.length) phase(e,'rest');
      } else if (d.phase === 'roar') {
        const k = t/b.roar; P.roar = k<.85 ? 1 : 0; P.lean = -.1; P.squash = .05; wobble = Math.sin(t*27)*.28;
        if (Math.floor(t*6)!==Math.floor((t-dt)*6)) { G.fx.shake(.1); G.fx.puff(point.set(e.pos.x,5.6,e.pos.z),0xffffff,4); }
        if (k>=1) { d.move = ''; begin(e,'rain',dist); }
      } else if (d.phase === 'gap') {
        if (move==='triple') P.hit = 1; else P.toss = .6;
        e.face(p.x, p.z, 4, dt);
        if (t + 1e-6 >= (move==='triple' ? triple.gap : ball.gap)) warnMove(e);
      } else if (d.phase === 'stuck') {
        P.hit = stuck = 1;
        if (t + 1e-6 >= triple.stuck) { stuck = 0; phase(e, 'rest'); }
      } else if (d.phase === 'daze') {
        // はね返って、くるっとこちらを向いて 目を回す
        const k = Math.min(1,t/.5); wobble = Math.sin(t*5.5)*.5; P.lean = .04*Math.sin(t*3.1);
        if (t<.5) { const a = Math.atan2(e.pos.x-rug.x,e.pos.z-rug.z); e.face(p.x,p.z,11,dt); if (move==='rush') e.vel.set(-Math.sin(a),0,-Math.cos(a)).multiplyScalar(7*(1-k)); }
        stuck = 1;
        if (t + 1e-6 >= b.daze) { stuck = 0; phase(e,'rest'); }
      } else if (d.phase === 'rest') {
        const len = b[move]?.rest*by(b.quick), k = Math.min(1, (t + 1e-6) / len);
        if (move === 'rush') {
          P.run = 1 - ease(Math.min(1, k * 2));
          wobble = Math.sin(t * 11) * (1 - k);
          if (k < .42 && struck) e.vel.set(-Math.sin(e.yaw), 0, -Math.cos(e.yaw)).multiplyScalar(2.2);
        } else if (move === 'spin') P.shield = 1 - ease(k);
        else if (move === 'jump') P.run = .7*(1 - ease(k));
        else if (move === 'slam' || move === 'triple') P.hit = 1 - ease(k);
        if (k === 1) phase(e, 'walk');
      }
      // さいごの段は、ふたから湯気
      if (d.stage>1 && (steam -= dt)<0) { steam = .55; G.fx.puff(point.set(e.pos.x-Math.sin(e.yaw)*1.4,e.pos.y+5.6,e.pos.z-Math.cos(e.yaw)*1.4),0xffffff,3); }
      spring(X,V,P,dt,hard);
      model.rage(d.stage/2);
      model.pose(G.clock, step, Math.max(0,X.raise), clamp(X.hit,0,1.04), clamp(X.run,-.05,1.08), clamp(X.toss,0,1.04), stuck, wobble, clamp(X.roar,0,1.1), clamp(X.shield,0,1.05), bounce, e.vel.length()*dt/scale, clamp(X.squash,-.24,.24), X.lean);
    }
    function reset() { cancel(); still(); Object.assign(d,{ phase:'walk', move:'', time:0, count:0, stage:0, next:null }); turning = struck = false; repeats = since = rained = flank = 0; model.rage(0); }
    return { data: d, update, cancel, onHit, reset };
  }

  // 巨大ホッチキス獣。前は +z。青いカバーの後端のピンを軸に開き、ばねは金具の高さに合わせる。
  function makeStapler(G) {
    const T = G.THREE, { BX,V3,toonMat,clamp } = G.util, sides = [-1,1];
    const ink = toonMat(0xffffff,{ vcol:true,shade:0xb5bdd3,gloss:.18 });
    const blue = 0x426897, edge = 0x263f64, silver = 0xd6dce0, iron = 0x868e99, dark = 0x40444c;
    const gold = 0xe0af55, wood = 0xeeb972, grain = 0x99592d, black = 0x292933, yellow = 0xffd45c;
    const mesh = new T.Group(), body = new T.Group(), neck = new T.Group();
    mesh.name = 'stapler'; mesh.add(body); body.add(neck);
    const axle = (r,w,n=8) => new T.CylinderGeometry(r,r,w,n).rotateZ(PI/2);
    const wire = (path,r,n) => new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p => V3(...p))),n,r,4);
    const profile = (points,w) => cut(T,points,w).rotateY(-PI/2);
    let parts = [];
    const add = (...args) => parts.push(args);
    function join(parent,name,x=0,y=0,z=0,outline=true) {
      // 目盛りの一本一本には輪郭を付けず、板だけを囲む。
      const plain = outline && parts.findIndex(p => p[1]===grain);
      const m = part(G,parent,name,painted(T,plain>0 ? parts.slice(0,plain) : parts),ink,x,y,z,outline);
      if (plain>0) m.geometry = painted(T,parts);
      parts = [];
      return m;
    }
    // 両端の長いキバと、その間の小さい歯。板と歯を一続きに切り抜く。
    function teeth(up,y,z) {
      const p = [[-.41,0],[.41,0],[.41,.43],[.3,.2]];
      for (let i=0; i<4; i++) p.push([.225-.15*i,.31],[.15-.15*i,.2]);
      p.push([-.41,.43]);
      add(cut(T,p,.072).rotateX(up ? PI : 0),0xf1f4f7,0,y,z);
    }
    // 丸めた角と、後ろからピンがのぞく切り欠き。奥へ行くほど薄くする。
    const cover = cut(T,[[-.525,-.12],[-.525,.30],[-.49,.39],[-.40,.43],[.40,.43],[.49,.39],
      [.525,.30],[.525,-.12],[.45,-.12],[.45,.10],[-.45,.10],[-.45,-.12]],2.4).translate(0,0,.98);
    const vertices = cover.attributes.position;
    for (let i=0; i<vertices.count; i++) {
      const y = vertices.getY(i), z = vertices.getZ(i), k = (2.18-z)/2.4;
      vertices.setY(i,y-(y>.11 ? .17 : y>0 ? -.053 : .045)*k);
    }
    cover.computeVertexNormals();
    add(cover,blue,0,0,0);
    add(BX(.94,.22,1.56),blue,0,.01,1.37);
    add(profile([[.48,-.07],[2.05,-.07],[2.05,-.28],[.7,-.23]],.79),silver,0,0,0);
    teeth(true,-.1,2.11);
    for (const s of sides) add(axle(.108,.105),gold,s*.535,0,0);
    add(axle(.054,.87),gold,0,-.22,1.79);
    for (const s of sides) {
      add(BX(.12,.075,.39).rotateX(-.26),iron,s*.59,.25,1.55);
      add(axle(.174,.104,12),dark,s*.54,.088,1.56);
    }
    const jaw = join(neck,'upper-jaw',0,.61,-.77);
    jaw.castShadow = true;
    const eye = new T.SphereGeometry(1,10,6).scale(.079,.15,.15);
    const light = new T.MeshBasicMaterial({color:0xffe669});
    for (const s of sides) part(G,jaw,'eye',eye,light,s*.578,.09,1.56);
    add(BX(.95,.26,2.55),blue,0,.18,.43);
    add(BX(.85,.1,2.37),edge,0,.05,.43);
    add(BX(.76,.09,2.25),silver,0,.36,.36);
    add(BX(.49,.04,1.32),iron,0,.419,.75);
    teeth(false,.36,1.52);
    for (const s of sides) {
      add(profile([[-.95,.32],[-.99,.61],[-.75,.72],[-.1,.39],[1.43,.39],[1.43,.31]],.079),silver,s*.34,0,0);
    }
    add(axle(.062,.82),iron,0,.645,-.86);
    const lower = join(neck,'lower-jaw');
    lower.castShadow = true;
    // ばねは上下の金の座金とまとめ、巻きの間隔だけを変える。
    const coil = [];
    for (let i=0; i<=40; i++) coil.push([.155*Math.sin(i*PI/4),i/40,.155*Math.cos(i*PI/4)]);
    add(wire(coil,.038,40),silver,0,0,0);
    for (const y of [0,1]) add(new T.CylinderGeometry(.202,.202,.082,10),gold,0,y,0);
    const spring = join(neck,'spring',0,.45,.39);
    spring.material = toonMat(0xffffff,{ vcol:true,gloss:.22 });
    const flash = part(G,neck,'mouth-flash',new T.SphereGeometry(.33,8,6),
      new T.MeshBasicMaterial({color:0xfffffa}),0,.68,.89);
    flash.visible = false;
    add(BX(1,.55,1.9),blue,0,1.775,-.14);
    add(BX(.94,.1,1.85),black,0,1.49,-.14);
    add(BX(.94,.47,.075),silver,0,1.78,.84);
    for (const s of sides) {
      for (const y of [1.63,1.93]) {
        add(axle(.044,2.1).rotateY(PI/2),iron,s*.374,y,-.1);
      }
      // 肩のダブルクリップ。黒い折り板から銀の取っ手を外へ開く。
      add(axle(.17,.38),iron,s*.59,1.73,.44);
      add(BX(.39,.66,.68).rotateZ(-s*.37),black,s*.808,1.83,.6);
      for (const t of sides) add(new T.CylinderGeometry(.045,.045,.61,6).rotateX(PI/2),
        dark,s*(.7+t*.148),1.52,.6);
      add(wire([[.86*s,1.52,.29],[1.16*s,1.89,.51],[1.17*s,2.15,.48],[1.2*s,2.24,.63],
        [1.21*s,2.17,.83],[1.16*s,1.93,.79],[.86*s,1.52,.94]],.026,14),silver,0,0,0);
      add(wire([[.86*s,1.55,.964],[1.22*s,1.93,.99],[1.39*s,1.96,.99],[1.32*s,2.17,.99],
        [1.22*s,2.21,.99],[1.14*s,2.07,.99],[.67*s,1.88,.97]],.023,12),silver,0,0,0);
    }
    join(body,'stapler-case');
    // すねは表と外側、しっぽは表と裏に目盛りを入れる。
    function ticks(s,height,width,depth) {
      for (let i=0; i<11; i++) {
        const k = i%5===0 ? .14 : i%2===0 ? .09 : .054, y = (.5-i/10)*(height-.07);
        // 角から 2cm 内がわで止める（板の横の面と同じ高さだと、ちらつく）。
        const x = s*((width-k)/2-.02);
        add(BX(k,.013,.04),grain,x,y,depth/2+.005);
        if (depth>.2) add(BX(.04,.013,k),grain,-s*(width/2+.005),y,(depth-k)/2-.02);
        else add(BX(k,.013,.04),grain,x,y,-depth/2-.005);
      }
    }
    const legs = [];
    for (const front of [true,false]) for (const s of sides) {
      const x = s*(front ? .82 : .69), z = front ? .52 : -.73;
      const a = front ? .595 : .71, b = .82;
      add(BX(.3,a,.33),silver,0,-a/2,0);
      add(axle(.168,.4),iron,0,-a,0);
      add(axle(.1,.52),silver,0,-a,0);
      if (front) {
        add(BX(.099,.5,.36),wood,s*.18,-.31,0);
      } else {
        add(axle(.165,.56),silver,0,0,0);
        add(profile([[-.18,0],[-.135,.133],[0,.19],[.135,.133],[.18,0],[.18,-a],
          [.128,-a-.13],[0,-a-.18],[-.128,-a-.13],[-.18,-a]],.115),wood,s*.243,0,0);
        for (const y of [0,-a]) add(axle(.094,.13),iron,s*.278,y,0);
      }
      const thigh = join(mesh,front ? 'forearm' : 'thigh');
      add(BX(.47,.67,.38),wood,0,0,0);
      if (front) ticks(-s,.67,.47,.38);
      else {
        add(BX(.51,.28,.25),black,0,-.12,-.242);
        add(wire([[-.19,-.2,-.31],[-.06,.11,-.44],[-.09,.2,-.46],[.09,.2,-.46],[.06,.11,-.44],
          [.19,-.2,-.31]],.022,9),silver,0,0,0);
      }
      const shin = join(mesh,'ruler-shin');
      add(axle(.127,.3),iron,0,0,0);
      add(axle(.081,.36),silver,0,0,0);
      add(BX(.57,.37,.59),blue,0,-.255,-.08);
      add(BX(.51,.31,.85),0xfff8e7,0,-.255,.078);
      const foot = join(mesh,'eraser');
      legs.push({ x,z,a,b,s,front,thigh,shin,foot });
    }
    const tail = new T.Group();
    body.add(tail); tail.position.set(0,1.91,-1.13);
    for (let i=0; i<2; i++) {
      add(wire([[0,.17,0],[-.069,.09,0],[-.095,.39,0],[0,.5,0],[.095,.39,0],
        [.105,.028,0],[0,-.068,0],[-.125,.028,0],[-.124,.32,0]],.026,16),gold,0,0,0);
      join(tail,'paperclip',0,i*.5,0,false).rotation.y = i*.93;
    }
    add(BX(.277,.91,.11),yellow,0,0,0);
    ticks(1,.91,.277,.11);
    const ruler = join(tail,'tail-ruler',0,1.46,0);

    // 接地中の足は部屋の座標で固定し、振り出すときだけ次の着地点へ。ひざは前後で逆に曲げる。
    let stride = 0, lastX, lastZ, lastYaw;
    function feet(e) {
      const yaw = e?.yaw || 0, co = Math.cos(yaw), si = Math.sin(yaw), px = e?.pos.x || 0, pz = e?.pos.z || 0;
      const dx = px-lastX, dz = pz-lastZ, da = yaw-lastYaw;
      const moved = e && Math.hypot(dx,dz)<1 ? Math.hypot(dx,dz,da) : 0, pace = Math.min(1,moved*22);
      stride += moved/.65;
      lastX = px; lastZ = pz; lastYaw = yaw;
      for (const l of legs) {
        const { x,z,a,b,s,front,thigh,shin,foot } = l, f = front ? 1 : -1;
        const u = x+s*(front ? .12 : -.04), v = z+f*.31;
        const phase = (stride+(s===f ? 0 : 1))%2;
        const tx = px+co*u+si*v, tz = pz+co*v-si*u;
        if (!pace || moved>.5) {
          l.x0 = tx; l.z0 = tz;
        } else if (phase>=1) {
          const k = Math.min(1,moved/.65/(2-phase)), lead = Math.min(8,.26/moved);
          l.x0 += (tx+lead*(dx+da*(tz-pz))-l.x0)*k;
          l.z0 += (tz+lead*(dz-da*(tx-px))-l.z0)*k;
        }
        foot.position.set(co*(l.x0-px)-si*(l.z0-pz),.44+.17*pace*Math.max(0,-Math.sin(phase*PI)),
          si*(l.x0-px)+co*(l.z0-pz));
        const y = 1.77+body.position.y, drop = y-foot.position.y, reach = foot.position.z-z;
        const len = Math.hypot(drop,reach), bend = Math.acos(clamp((len*len+a*a-b*b)/(2*a*len),-1,1));
        const angle = Math.atan2(-reach,drop)+f*bend;
        thigh.position.set(x,y,z); thigh.rotation.x = angle;
        const kneeY = y-a*Math.cos(angle), kneeZ = z-a*Math.sin(angle);
        const rx = foot.position.x-x, ry = kneeY-foot.position.y, rz = foot.position.z-kneeZ;
        shin.position.set(x+rx/2,kneeY-ry/2,kneeZ+rz/2);
        shin.rotation.set(Math.atan2(-rz,ry),0,Math.atan2(rx,Math.hypot(ry,rz)));
        shin.scale.y = Math.hypot(rx,ry,rz)/b;
      }
    }
    function pose(t,e,open=.48,crouch=0,stuck=0,raise=0,sweep=0,shake=0) {
      const wiggle = Math.sin(27*t)*stuck;
      body.position.y = -.33*crouch+.045*wiggle;
      neck.position.y = 2.01;
      neck.rotation.set(.24*crouch+(e?.data.buried ? .98 : -.06)*stuck,.32*shake*Math.sin(34*t),.09*wiggle,'YXZ');
      jaw.rotation.x = -open-.019*Math.sin(3*t);
      spring.scale.y = Math.max(.06,1.16*Math.tan(-jaw.rotation.x)+.16-.24/Math.cos(jaw.rotation.x));
      spring.material.emissive.setHex(stuck ? 0xffbd18 : 0);
      const sway = .55+(e?.vel.lengthSq() ? .35 : .14)*Math.sin(t*4);
      tail.rotation.set(-.43+.15*raise-1.64*Math.abs(sweep),sweep*1.3,-sway*(1-raise)*(1-Math.abs(sweep))+.18*wiggle,'YXZ');
      ruler.rotation.set(0,-sweep*1.3,.1*Math.sin(t*5),'YXZ');
      feet(e);
    }
    pose(0);
    return { mesh,pose,flash };
  }

  // 予告は部屋の座標。壁までの長さ、芯の向き、しっぽの扇は当たりと同じ数字から出す。
  function beastAttacks(G,model,rand) {
    const T = G.THREE, { V3,toonMat,clamp,ease } = G.util;
    const { beast:b,nest:c,h } = MAP.bed, { rush,staple,tail,hop,pounce } = b;
    const marks = new T.Group();
    marks.name = 'stapler-marks'; marks.visible = false; G.solo.root.add(marks);
    const red = new T.MeshBasicMaterial({color:0xff1829,transparent:true,opacity:.69,depthWrite:false});
    const strip = new T.PlaneGeometry(1,1).rotateX(-PI/2).translate(0,0,.5);
    const lane = part(G,marks,'bite-lane',strip,red,0,0,0);
    const spread = staple.spread*PI/180, arc = tail.arc*PI/180;
    const fan = part(G,marks,'tail-fan',new T.CircleGeometry(tail.r,32,PI/2-arc/2,arc).rotateX(-PI/2),red,0,0,0);
    const stapleShape = cut(T,[[-.38,-.21],[-.28,-.21],[-.28,.12],[.28,.12],[.28,-.21],[.38,-.21],[.38,.23],[-.38,.23]],.12);
    const steel = toonMat(0xe8eff7,{shade:0x96a9bf,gloss:.4});
    const rays = [-spread,0,spread].map(a => {
      const m = part(G,marks,'staple-line',strip,red,0,0,1.15);
      m.rotation.y = a;
      return m;
    });
    // 前の3本が飛んでいる間にもう一度撃てる。
    const stock = Array.from({length:6},() => {
      const m = part(G,G.solo.root,'staple',stapleShape,steel,0,0,0,true);
      m.visible = false;
      return m;
    });
    const shots = [], from = V3(), dir = V3(), takeoff = V3(), spot = V3();
    const ring = discMark(G,'stapler-pounce'), stars = dizzyStars(G,G.solo.root,0,.95); stars.scale.setScalar(1.5); let hint = false, open2 = false;
    // ささって2倍の間：体力の棒と、頭の星で知らせる
    function weak(on, e) {
      if (on===open2) return; open2 = on; stars.visible = on; G.boss.open(on);
      if (on) { G.fx.slow(.4,.2); if (!hint) { hint = true; G.fx.toast('キバが ささった！ いまだ！'); } }
    }
    function cancel() {
      ring.hide(); weak(false);
      marks.visible = model.flash.visible = false;
      for (const s of shots) s.end();
      shots.length = 0;
      for (const m of stock) {
        m.visible = false;
        if (!m.parent) G.solo.root.add(m);
      }
    }
    function distance(p,yaw,pad) {
      const u = Math.sin(yaw), v = Math.cos(yaw);
      return Math.min(Math.abs(u)<1e-6 ? Infinity : ((u>0 ? c.east-pad : c.west+pad)-p.x)/u,
        Math.abs(v)<1e-6 ? Infinity : ((v>0 ? c.south-pad : c.north+pad)-p.z)/v);
    }
    function phase(e,name,t) {
      e.data.phase = name; e.data.t = e.data.duration = t;
      e.state = name==='tell' || name==='charge' ? 'attack' : 'idle';
    }
    function tell(e,again=false) {
      const d = e.data, shot = d.move==='staple', sweep = d.move==='tail', leapt = d.move==='pounce';
      if (!sweep) e.yaw = Math.atan2(G.player.pos.x-e.pos.x,G.player.pos.z-e.pos.z);
      d.fx = Math.sin(e.yaw); d.fz = Math.cos(e.yaw);
      phase(e,'tell',leapt ? pounce.tell : sweep ? tail.tell : shot ? staple.tell : again ? b.triple.again : rush.tell);
      marks.position.set(e.pos.x,h+.055,e.pos.z); marks.rotation.y = e.yaw;
      marks.visible = true; fan.visible = sweep; lane.visible = !shot && !sweep && !leapt;
      if (leapt) { const p = G.player.pos, q = e.r+.35; takeoff.copy(e.pos); spot.set(clamp(p.x,c.west+q,c.east-q),h,clamp(p.z,c.north+q,c.south-q)); ring.aim(spot.x,h,spot.z,pounce.r,.01); e.solid = false; }
      if (lane.visible) lane.scale.set(rush.width,1,Math.max(.1,Math.min(rush.len,distance(e.pos,e.yaw,e.r))));
      model.flash.visible = shot;
      if (shot) from.set(d.fx*1.15,2.52,d.fz*1.15).add(e.pos);
      for (const m of rays) {
        m.visible = shot;
        if (shot) m.scale.set(.12,1,Math.min(distance(from,e.yaw+m.rotation.y,0),staple.life*staple.speed));
      }
      G.enemy.tell(e,true);
    }
    function fire(e) {
      const d = e.data;
      const slope = -1.65/Math.max(.8,Math.hypot(G.player.pos.x-from.x,G.player.pos.z-from.z));
      for (let i=0; i<3; i++) {
        const a = e.yaw+rays[i].rotation.y, mesh = stock[d.index*3+i];
        mesh.visible = true;
        dir.set(Math.sin(a),slope,Math.cos(a));
        shots.push(G.enemy.shot(e,{ from,dir,mesh,r:.21,spd:staple.speed,life:staple.life,dmg:staple.dmg }));
      }
      G.fx.sfx('guard',e);
      if (d.index++===0) phase(e,'gap',staple.gap);
      else phase(e,'rest',staple.rest);
    }
    // とびかかって着地：まわりに当たり、芯が床ぞいに飛びちる（跳ぶ・すき間・ガード）
    function pounceLand(e) {
      ring.hide(); e.fly = false; e.pos.y = h; e.solid = true; shots.length = 0;
      G.enemy.area({ x:e.pos.x,y:h,z:e.pos.z },pounce.r,{ from:e,dmg:pounce.dmg,kb:pounce.kb });
      G.fx.sfx('slam',e); G.fx.shake(.24); G.fx.puff(e.pos,0x77b2ac,12);
      for (let i=0; i<pounce.n; i++) {
        const a = e.yaw+(i+.5)*2*PI/pounce.n, mesh = stock[i]; mesh.visible = true;
        from.set(Math.sin(a)*1.4,.75,Math.cos(a)*1.4).add(e.pos); dir.set(Math.sin(a),0,Math.cos(a));
        shots.push(G.enemy.shot(e,{ from,dir,mesh,r:.21,spd:pounce.speed,life:pounce.life,dmg:pounce.shot }));
      }
      phase(e,'rest',pounce.rest);
    }
    function onHit(hit, e) {
      const d = e.data; if (d.phase==='mad') return false;
      if (hit.player && d.phase==='stuck') hit.dmg *= 2;   // どこからでも（顔は壁に着いていて、前へは回れないため）
      if (!d.mad) { if (d.turn) return false; if (e.hp-hit.dmg<=b.hp/2) { hit.dmg = Math.max(.01,e.hp-b.hp/2); d.turn = true; } }   // 半分で1回おこる。1発でとばせない
    }
    function finishRush(e,wall) {
      const d = e.data;
      G.fx.sfx('slam',e); G.fx.shake(wall ? .16 : .07);
      d.buried = d.move==='triple' && d.index===2;
      if (d.buried || wall) {
        phase(e,'stuck',d.buried ? b.triple.stuck : rush.stuck);
        G.fx.sparks(e.pos,0xffcd54,9,4);
      } else if (d.move==='triple') {
        d.index++; tell(e,true);
      } else phase(e,'rest',rush.rest);
      e.solid = d.phase!=='stuck';
    }
    // はりつかれたままだと、突進（3m より遠い）も芯（5m より遠い）も出せない。跳びのいて間合いを作り、すぐ次の技へ。
    // 壁ぎわでは、いちばん離れられる向きへ。ダメージはない。
    function leap(e) {
      const d = e.data, p = G.player.pos, away = Math.atan2(e.pos.x-p.x,e.pos.z-p.z);
      let best = -1;
      for (const turn of [0,.5,-.5,1,-1,1.5,-1.5]) {
        const a = away+turn*d.side, u = Math.sin(a), v = Math.cos(a), len = Math.max(0,Math.min(hop.len,distance(e.pos,a,e.r)));
        const room = Math.hypot(e.pos.x+len*u-p.x,e.pos.z+len*v-p.z);
        if (room>best+.05) { best = room; d.fx = u; d.fz = v; d.pace = len/hop.t; }
      }
      phase(e,'hop',hop.t);
      e.vy = hop.up; e.ground = e.solid = false;
      d.hopped = true; d.flank = d.stall = 0;
      G.fx.sfx('jump',e); G.fx.puff(e.pos,0x77b2ac,8);
    }
    function choose(e,dt) {
      const d = e.data, p = G.player.pos, dx = p.x-e.pos.x, dz = p.z-e.pos.z, dist = Math.hypot(dx,dz);
      const half = d.mad, behind = d.flank>0;
      const angle = behind ? PI : e.face(p.x,p.z,b.turn,dt);
      // 3連も突進の仲間。同じ技は続けて2回まで。
      const allow = move => d.last!==move || d.repeat<2;
      const bite = half && d.triple ? 'triple' : 'rush';
      // 出せる技を集めてくじを引く。さっきと同じ技は札を半分にし、近い時は「跳びのく」も入れる（順番が毎回同じにならないように）。
      const pool = [], put = m => { pool.push(m); if (d.last!==m) pool.push(m); };
      let move;
      if (d.t<=1e-6) {
        if (behind) { if (d.flank>=tail.flank && allow('tail')) put('tail'); }
        else if (angle<.18) {
          if (dist>(d.hopped ? 1.2 : 3) && allow('rush')) put('rush');
          if (dist>(d.hopped ? 2 : 5) && allow('staple')) put('staple');
          if (d.mad && allow('pounce')) put('pounce');
        }
        d.stall = pool.length || (behind && allow('tail')) ? 0 : (d.stall || 0)+dt;
        if (d.stall>=hop.wait || (pool.length && dist<=5 && !d.hopped)) put('hop');
        move = pool[Math.floor(rand()*pool.length)];
      }
      if (move==='hop') { leap(e); return; }
      if (move) {
        d.hopped = false;
        d.repeat = move===d.last ? d.repeat+1 : 1;
        d.last = move; d.index = d.flank = 0;
        d.move = move==='rush' ? bite : move;
        if (half && move==='rush') d.triple = !d.triple;
        if (move==='staple') shots.length = 0;
        tell(e);
        return;
      }
      // 近すぎる時は斜めに回り、ふところに張りつかれても次の攻撃の間合いを作る。
      if (behind && allow('tail')) return;
      const side = d.side, close = dist<(allow('rush') ? 3.6 : 5.6);
      if (close) {
        e.vel.set(-dx+dz*side,0,-dz-dx*side);
        if (distance(e.pos,Math.atan2(e.vel.x,e.vel.z),e.r)<.3) {
          d.side = -side;
          e.vel.set(-dz*side,0,dx*side);
        }
      } else if (dist>6) e.vel.set(dx,0,dz);
      else e.vel.set(dz*side,0,-dx*side);
      e.vel.setLength(b.walk);
      mindEdge(e,G,dt,dx,dz);
    }
    const pass = { r:rush.width/2,arc:180,dmg:rush.dmg,kb:rush.kb,cd:rush.len/rush.speed+.02 };
    function update(dt,e) {
      const d = e.data, p = G.player.pos, dx = p.x-e.pos.x, dz = p.z-e.pos.z;
      e.vel.set(0,0,0);
      if (!G.player.alive || e.busy) { cancel(); e.fly = false; return; }
      if (d.turn && !d.mad && e.ground && d.phase!=='charge' && d.phase!=='hop') {
        cancel(); d.mad = true; G.fx.pace(1.08); e.solid = true; phase(e,'mad',b.mad); G.fx.sfx('special',e); G.fx.shake(.24); G.fx.slow(.4,.25); G.fx.toast('ホッチキスじゅうが おこった！ とびかかって くるぞ！');
      }
      weak(d.phase==='stuck',e); if (open2) { stars.position.set(e.pos.x+.5*Math.sin(e.yaw),e.pos.y+3.35,e.pos.z+.5*Math.cos(e.yaw)); stars.rotation.y += dt*3.6; }
      d.t -= dt;
      const dist = Math.hypot(dx,dz);
      d.flank = dist<=tail.r+.45 && dx*Math.sin(e.yaw)+dz*Math.cos(e.yaw)<=dist*Math.cos(PI-arc/2) ? d.flank+dt : 0;
      if (d.phase==='walk') choose(e,dt);
      else if (d.phase==='tell' && d.t<=1e-6) {
        marks.visible = model.flash.visible = false;
        if (d.move==='tail') {
          e.yaw += PI; G.enemy.strike(e,tail); e.yaw -= PI;
          phase(e,'rest',tail.rest);
        } else if (d.move==='staple') fire(e);
        else if (d.move==='pounce') pounceLand(e);
        else {
          phase(e,'charge',rush.len/rush.speed);
          e.solid = false;
        }
      } else if (d.phase==='gap' && d.t<=1e-6) tell(e,true);
      else if (d.phase==='charge') {
        // wall は直前の移動の結果。最後の一歩で当たった場合も必ず引っかける。
        const wall = e.wall && e.wall.x*d.fx+e.wall.z*d.fz<-.001;
        if (wall || d.t<=1e-6 || atEdge(e,G,d.fx,d.fz)) {
          G.enemy.strike(e,pass);
          finishRush(e,wall);
        }
      } else if (d.phase==='stuck' && d.t<=1e-6) {
        phase(e,'shake',b.shake);
      } else if (d.phase==='hop') {
        e.face(p.x,p.z,9,dt); d.flank = 0;
        if (d.t<=1e-6 && e.ground) {
          e.solid = true; phase(e,'walk',0);
          G.fx.sfx('slam',e,.4); G.fx.shake(.06); G.fx.puff(e.pos,0x77b2ac,8);
        }
      } else if (d.t<=1e-6) {
        e.solid = true;
        if (d.phase==='shake' && d.move==='triple' && d.index<2) {
          d.index++; tell(e,true);
        } else phase(e,'walk',d.mad ? b.fast : b.wait);
      }
      let open=.48, low=0, raise=0, sweep=0, shake=0;
      const k = ease(clamp(1-d.t/d.duration,0,1));
      if (d.phase==='hop') {
        if (d.t>0 && !atEdge(e,G,d.fx,d.fz)) e.vel.set(d.fx,0,d.fz).multiplyScalar(d.pace*Math.min(1,d.t/dt));
        low = .7*Math.abs(1-2*k); open = .3;   // 縮んで跳び、着地でまた沈む
      } else if (d.phase==='charge') {
        const speed = rush.speed*Math.min(1,d.t/dt);
        e.vel.set(speed*d.fx,0,speed*d.fz);
        G.enemy.strike(e,pass);
        low = 1; open = .82-.72*clamp(1-d.t/.09,0,1);
      } else if (d.phase==='tell') {
        if (d.move==='pounce') {   // しゃがんで、大きく跳ぶ
          const q = clamp((pounce.tell-d.t-(pounce.tell-pounce.air))/pounce.air,0,1), u = ease(q); ring.aim(spot.x,h,spot.z,pounce.r,1-d.t/d.duration);
          low = q>0 ? 0 : Math.min(1,k*2.4); open = q>0 ? .3+.6*q : .4; e.fly = q>0 && d.t>1e-6;
          if (q>0) { e.vy = 0; e.pos.x = takeoff.x+(spot.x-takeoff.x)*u; e.pos.z = takeoff.z+(spot.z-takeoff.z)*u; e.pos.y = h+4*q*(1-q)*pounce.up; }
        } else if (d.move==='tail') raise = k;
        else if (d.move==='staple') model.flash.scale.setScalar(.25+k);
        else { low = k; open += .33*k; }
      } else if (d.phase==='stuck') {
        low = 1; open = .76;
      } else if (d.phase==='shake') shake = 1-k;
      else if (d.phase==='mad') { shake = 1; open = .95; raise = .5*Math.sin(PI*k); }
      else if (d.phase==='gap' || d.phase==='rest') {
        if (d.move==='tail') sweep = Math.sin(PI*Math.min(1,k*2)*2);
        else open = .09+.4*Math.min(1,k*3);
      }
      model.pose(G.clock,e,open,low,+(d.phase==='stuck'),raise,sweep,shake);
    }
    return { update,cancel,onHit };
  }

  // 部品ごとに、倒された瞬間の姿勢から床に寝る姿勢へ。回し終えた形の一番低い点で止める。
  function scatterStapler(G,model) {
    const T = G.THREE, bits = [], pieces = [], { h,nest } = MAP.bed;
    const vertex = new T.Vector3(), transform = new T.Matrix4();
    model.mesh.traverse(m => {
      if (m.isMesh && !m.userData.ol && m!==model.flash && m.name!=='eye') pieces.push(m);
    });
    for (const [i,m] of pieces.entries()) {
      G.solo.root.attach(m);
      const a = i*2.4, r = 1.1+(i%4)*.42;
      const start = m.position.clone(), end = start.clone();
      end.x = G.util.clamp(start.x+Math.sin(a)*r,nest.west+1,nest.east-1);
      end.z = G.util.clamp(start.z+Math.cos(a)*r,nest.north+1,nest.south-1);
      const rotation = new T.Quaternion().setFromEuler(new T.Euler(i<3 || m.name==='eraser' ? 0 : PI/2,a,0,'YXZ'));
      const v = m.geometry.attributes.position;
      transform.makeRotationFromQuaternion(rotation).scale(m.scale);
      let bottom = Infinity;
      for (let j=0; j<v.count; j++) bottom = Math.min(bottom,vertex.fromBufferAttribute(v,j).applyMatrix4(transform).y);
      end.y = h-bottom;
      bits.push({m,start,end,scale:m.scale.clone(),q:m.quaternion.clone(),rotation});
    }
    return t => {
      const k = Math.min(1,t/.7), size = 1-G.util.ease(G.util.clamp((t-MAP.bed.beast.down+.45)/.4,0,1));
      for (const b of bits) {
        const m = b.m;
        m.position.lerpVectors(b.start,b.end,k);
        m.position.y = b.start.y+(b.end.y-b.start.y)*k*k+4*k*(1-k)-(b.end.y-h)*(1-size);
        m.quaternion.slerpQuaternions(b.q,b.rotation,Math.min(1,k*1.4));
        m.scale.copy(b.scale).multiplyScalar(size);
        if (t>=MAP.bed.beast.down) { m.visible = false; model.mesh.add(m); }
      }
    };
  }

  function buildBeast(G,show,rand) {
    const { h,beast:b,nest } = MAP.bed, name = '巨大ホッチキスじゅう', sub = 'ベッドの ぬし';
    const model = makeStapler(G), attack = beastAttacks(G,model,rand), stage = new G.THREE.Group();
    stage.visible = model.mesh.visible = false; stage.add(model.mesh); G.solo.root.add(stage);
    let e, seen = false, introducing = false, titled = false, spot, downAt, scatter;
    function start() {
      show([]); stage.visible = false;
      if (!G.player.alive) return;
      const {x,z} = spot;
      model.mesh.visible = true;
      model.mesh.scale.setScalar(1); model.pose(0);
      e = G.enemy.add({
        name,x,z,y:h,yaw:Math.atan2(G.player.pos.x-x,G.player.pos.z-z),mesh:model.mesh,
        r:b.r,h:b.h,hp:b.hp,weight:b.weight,armor:true,pose:false,bar:false,
        data:{ phase:'walk',t:b.wait,duration:b.wait,flank:0,triple:true,side:rand()<.5 ? 1 : -1 },
        update:attack.update,
        onHit:attack.onHit,
        onDie() {
          attack.cancel();
          downAt = G.clock;
          scatter = scatterStapler(G,model);
          G.fx.shake(.18); finish();
          if (G.loot.grow(1,true)) LOOT.after(b.down+.6,() => G.loot.grown());   // はじめて倒すと、クーラーボックスが 4×4 に広がる（相打ちで終わっても のこるように、広げるのは すぐ・見せるのは あと）
          return false;
        },
      });
      G.boss.show(e,{sub,marks:[.5]});
    }
    // たおした時：文房具に ばらけて落ちるのを、1カットで見せる（スキップできる）
    function finish() {
      const P = e.pos, n = MAP.bed.nest, a = finishYaw(G,P,e.yaw,8.6,(x,z) => Math.max(n.west+1-x,x-n.east+1,n.north+1-z,z-n.south+1)), sx = Math.sin(a), sz = Math.cos(a);
      G.fx.slow(.25,.4); if (!G.player.alive || !G.cine.start()) return;   // 相打ちのときは、カメラを取らない
      G.cine.shot({ from:{ x:P.x+8.6*sx,y:h+3.1,z:P.z+8.6*sz }, to:{ x:P.x+7.4*sx,y:h+2.7,z:P.z+7.4*sz }, look:{ x:P.x,y:h+1.7,z:P.z }, lookTo:{ x:P.x,y:h-.4,z:P.z }, fov:52, fovTo:48, t:b.down-.35 });
      LOOT.after(.75,() => { if (G.cine.active) G.cine.title('たおした！','ホッチキスじゅうは 文房具に もどった',b.down-1.1); });
    }
    function begin(p) {
      const z = p.z>(b.north+b.south)/2 ? b.north : b.south;
      spot = { x:b.x,z };
      if (seen || !firstTime('bed')) { if (!seen) G.fx.place('巨大ホッチキス獣','ベッドの うえの ぬし'); seen = true; start(); return; }
      seen = introducing = true;
      stage.position.set(b.x,h,z);
      stage.rotation.y = Math.atan2(p.x-b.x,p.z-z);
      stage.updateWorldMatrix(true,false);
      const point = (x,y,z) => stage.localToWorld(G.util.V3(x,y,z));
      G.cine.start({face:spot,onEnd() {
        if (introducing) { introducing = false; start(); }
      }});
      G.cine.shot({ from:point(3,2,8), to:point(2,1,7),look:point(0,.4,0),lookTo:point(0,2.4,0),t:1.6 });
      G.cine.shot({ to:point(-.75,.87,5.7),lookTo:point(0,2.08,0),fovTo:49,t:b.intro-1.6 });
    }
    function retire() {
      attack.cancel();
      if (introducing && G.cine.active) { introducing = false; G.cine.end(); }
      stage.visible = model.mesh.visible = false; stage.add(model.mesh);
      if (e) {
        if (G.boss.enemy===e) G.boss.hide();
        e.remove(); e = null;
      }
    }
    function update() {
      if (G.cine.active && introducing) {
        const t = b.intro-G.cine.left;
        if (t<.8) show([spot],t/.8,2.4);
        else {
          if (!stage.visible) { show([]); stage.visible = model.mesh.visible = true; }
          const k = Math.min(1,(t-.8)/.8);
          stage.position.y = h+5*k*(1-k);
          model.mesh.scale.setScalar(.3+.7*Math.min(1,5*k));
          const snap = Math.max(0,1-Math.abs(t-2.2)*4);
          model.pose(t,null,.56-.46*snap,.55*snap);
          if (!titled && t>=2.2) {
            G.cine.title(name,sub,1);
            G.fx.sfx('guard'); G.fx.shake(.1);
            titled = true;
          }
        }
        return false;
      }
      if (e?.alive && e.pos.y<nest.fall) e.damage(e.hp,G.player);
      if (!scatter) return false;
      const t = G.clock-downAt;
      scatter(Math.min(t,b.down));
      if (t<b.down) return false;
      retire();
      return true;
    }
    return { begin,update,retire,get down() { return !!scatter; } };
  }

  // ----- ダンボール兵。+z が正面。顔とテープは箱の面に直接描く -----
  function makeDanboru(G, tex, prints) {
    const T = G.THREE, { BX, toonMat } = G.util;
    const model = new T.Group();
    const shade = 0xc5b2aa, kraft = toonMat(0xc99f68, { shade }), dark = toonMat(0xb98a52, { shade });
    function tape(c, x, y, w, h) {
      c.fillStyle = '#debf91'; c.strokeStyle = '#885e39'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y);
      for (let i = 0; i <= 6; i++) c.lineTo(x + w - i * w / 6, y + h - (i % 2) * 4);
      c.closePath(); c.fill(); c.stroke();
    }
    // 左上が前、右上が後ろ、左下が側面、右下が上面。箱1つにつき描画1回。
    function carton(w, h, d, head) {
      const geo = BX(w, h, d), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const face = Math.floor(i / 4);
        uv.setXY(i, (uv.getX(i) * 126 + 1 + (face === 5 || face === 2 ? 128 : 0)) / 256,
          (uv.getY(i) * 126 + 1 + (face >= 4 ? 128 : 0)) / 256);
      }
      const map = tex(256, 256, c => {
        c.fillStyle = head ? '#d9ab72' : '#cc985f'; c.fillRect(0, 0, 256, 256);
        c.fillStyle = '#825633'; c.fillRect(191, 0, 2, 128);
        tape(c, 179, head ? 91 : -3, 26, 42);
        tape(c, 51, 125, 26, 43);
        if (head) {
          tape(c, 124, 178, 136, 28);
          for (const x of [31, 97]) {
            c.fillStyle = '#24191b'; c.beginPath(); c.ellipse(x, 62, 12, 17, 0, 0, 2 * PI); c.fill();
            c.fillStyle = '#fff5da'; c.beginPath(); c.arc(x - 3, 56, 4, 0, 2 * PI); c.fill();
            c.strokeStyle = '#35211b'; c.lineWidth = 5; c.lineCap = 'round';
            c.beginPath(); c.moveTo(x - 10, x < 64 ? 29 : 39); c.lineTo(x + 10, x < 64 ? 39 : 29); c.stroke();
          }
        } else {
          c.fillStyle = '#ebc28b'; c.strokeStyle = '#996a40';
          c.save(); c.beginPath(); c.rect(0, 0, 128, 128); c.clip();
          c.beginPath(); c.ellipse(64, 94, 45, 74, 0, 0, 2 * PI); c.fill(); c.stroke(); c.restore();
          tape(c, 14, -5, 21, 33); tape(c, 93, -5, 21, 33);
          tape(c, -4, 80, 136, 23); tape(c, -4, 208, 136, 23);
        }
      });
      const m = part(G, model, head ? 'head' : 'body', geo, toonMat(0xffffff, { map, shade }), 0, head ? 1.18 : .515, 0, true);
      m.castShadow = true;
      return m;
    }
    carton(.64, .69, .54, false);
    part(G, model, 'neck', BX(.28, .07, .25), dark, 0, .88, 0);
    const head = carton(.59, .55, .52, true);
    part(G, head, 'beak', new T.ConeGeometry(.115, .18, 4), dark, 0, -.108, .35).rotation.x = PI / 2;
    part(G, model, 'tail', new T.ConeGeometry(.12, .27, 4), kraft, 0, .31, -.38).rotation.x = -1.99;

    // 前から見える切り口だけに、段ボールの波を描く。
    const crest = cut(T, [[-.14, 0], [-.08, .13], [0, .16], [0, .1], [.12, .14], [.12, 0]], .064);
    const foot = cut(T, [[-.28, 0], [.12, 0], [.12, .19], [-.05, .19], [-.05, .08], [-.28, .08]], .2);
    for (const geo of [crest, foot]) {
      const { position, normal, uv } = geo.attributes;
      for (let i = 0; i < uv.count; i++) {
        const y = position.getY(i), z = position.getZ(i);
        if (normal.getX(i) > -.8) uv.setXY(i, .12, .7);
        else if (geo === crest) uv.setXY(i, y / .13, .5 + z / .064);
        else uv.setXY(i, .5 + z / .2, y / .08);
      }
    }
    const edge = toonMat(0xffffff, { shade, map: prints.edge([crest, foot], c => {
      c.fillStyle = '#d5a56c'; c.fillRect(0, 0, 96, 32);
      c.strokeStyle = '#926039'; c.lineWidth = 4; c.beginPath();
      for (let i = 0; i <= 8; i++) c.lineTo(i * 12, i % 2 ? 27 : 5);
      c.stroke(); c.strokeRect(0, 0, 96, 32);
    }) });
    part(G, head, 'crest', crest, edge, 0, .275, 0).rotation.y = PI / 2;
    const wing = cut(T, [[-.1, .04], [.1, .04], [.1, -.32], [.047, -.46], [-.047, -.46], [-.1, -.32]], .08);
    for (const side of [-1, 1]) {
      part(G, model, 'foot' + side, foot, edge, side * .18, 0, .04).rotation.y = PI / 2;
      const arm = part(G, model, 'wing' + side, wing, kraft, side * .35, .78, .02);
      arm.rotation.set(-.45, PI / 2, side * .4, 'ZXY');
    }
    const stick = new T.LatheGeometry([new T.Vector2(0, -.46), new T.Vector2(.032, -.46),
      new T.Vector2(.032, .83), new T.Vector2(0, 1.1)], 6);
    part(G, model, 'spear', stick, toonMat(0xecca90, { shade }), -.52, .48, .24, true).rotation.x = .15;

    const shield = cut(T, [[-.24, .33], [.24, .33], [.24, -.18], [0, -.33], [-.24, -.18]], .08);
    const { position, uv } = shield.attributes;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, position.getZ(i) > 0 ? .5 + position.getX(i) / .49 : 0, .5 + position.getY(i) / .67);
    }
    const cross = prints.shield([shield], c => {
      c.fillStyle = '#a67340'; c.fillRect(0, 0, 128, 160);
      c.fillStyle = '#d2a56e'; c.beginPath(); c.moveTo(9, 9); c.lineTo(119, 9); c.lineTo(119, 116);
      c.lineTo(64, 151); c.lineTo(9, 116); c.fill();
      for (const a of [-.65, .65]) {
        c.save(); c.translate(64, 71); c.rotate(a); tape(c, -12, -54, 24, 108); c.restore();
      }
    });
    part(G, model, 'shield', shield, toonMat(0xffffff, { map: cross, shade }), .48, .57, .35, true).rotation.y = .48;
    return model;
  }

  // 入口側と奥で1組ずつ。各組は4か所のうち2〜3か所に出す。
  function deskEnemies(G, model, rand, onDie) {
    const groups = [
      [[-2, -.8], [-1, 1.6], [1, .2], [1, 2.7]],
      [[-3, -8], [-.5, -9.2], [.5, -6.8], [2.5, -8.4]],
      [[10, -.3], [12.5, -2], [13, 1], [15, -.4]],
      [[13, 6], [15, 8.5], [16, 5], [18, 7.5]],
    ];
    const spots = [];
    for (const offset of [0, 2]) {
      const group = groups[offset + Math.floor(rand() * 2)];
      const n = Math.min(group.length, count(rand, MAP.desk.soldiersPerGroup));
      for (let i = 0; i < n; i++) spots.push(group.splice(Math.floor(rand() * group.length), 1)[0]);
    }
    const squad = [];
    for (const [x, z] of spots) squad.push(addDanboru(G, model, DESK.X(x), DESK.Z(z), rand, squad, onDie, TOP));
    return squad;
  }

  // 遠くの敵の形：動かない1つの形にまとめる（敵1体は9〜12個の部品なので、そのままだと敵だけで100回描く）。模様と材質は、全種類で1つ。色だけの部品は、模様のすみの1色の四角を見る
  function farBodies(G, tex, models) {
    const T = G.THREE, cells = [], v = new T.Vector3(), n3 = new T.Matrix3(), inv = new T.Matrix4();
    const list = models.map(model => { const parts = []; model.updateMatrixWorld(true); model.traverse(m => { if (m.isMesh && m.visible && !m.userData.ol && m.material.uniforms && !m.material.transparent && !['beak','neck','tail'].includes(m.name)) parts.push(m); }); return parts; });
    for (const m of list.flat()) { if (cells.some(c => c.m===m.material)) continue; const u = m.material.uniforms, img = u.tMap.value && u.tMap.value.image; cells.push({ m:m.material, img, w:img ? img.width : 8, h:img ? img.height : 8, color:u.uColor.value.getStyle() }); }
    // 大きい模様から、左から右へ、入らなければ次の段へ
    const W = 512; let x0 = 0, y0 = 0, row = 0; for (const c of [...cells].sort((a,b) => b.h-a.h)) { if (x0+c.w>W) { x0 = 0; y0 += row; row = 0; } c.x = x0; c.y = y0; x0 += c.w; row = Math.max(row,c.h); }
    const H = y0+row, map = tex(W, H, g => { for (const c of cells) { g.fillStyle = c.color; g.fillRect(c.x,c.y,c.w,c.h); if (c.img) { g.globalCompositeOperation = 'multiply'; g.drawImage(c.img,c.x,c.y); g.globalCompositeOperation = 'source-over'; } } });
    const mat = G.util.toonMat(0xffffff,{ map, shade:'#'+list[0][0].material.uniforms.uShade.value.getHexString() });
    models.forEach((model,k) => {
      const pos = [], nor = [], uvs = []; inv.copy(model.matrixWorld).invert();
      for (const m of list[k]) {
        const c = cells.find(c => c.m===m.material), geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, { position,normal,uv } = geo.attributes, x = new T.Matrix4().multiplyMatrices(inv,m.matrixWorld); n3.getNormalMatrix(x);
        for (let i=0; i<position.count; i++) {
          v.fromBufferAttribute(position,i).applyMatrix4(x); pos.push(v.x,v.y,v.z); v.fromBufferAttribute(normal,i).applyMatrix3(n3).normalize(); nor.push(v.x,v.y,v.z);
          const a = c.img && uv ? Math.min(1,Math.max(0,uv.getX(i))) : .5, b = c.img && uv ? Math.min(1,Math.max(0,uv.getY(i))) : .5; uvs.push((c.x+.5+a*(c.w-1))/W,1-(c.y+.5+(1-b)*(c.h-1))/H);
        }
        if (geo!==m.geometry) geo.dispose();
      }
      const g = new T.BufferGeometry(); for (const [k,a,n] of [['position',pos,3],['normal',nor,3],['uv',uvs,2]]) g.setAttribute(k,new T.Float32BufferAttribute(a,n));
      const few = pos.length/9>300 ? window.PenLoot.thin(T,g,.14) : g; if (few!==g) g.dispose();   // 21m より遠いので、細かい三角形はまとめる
      model.far = { g:few, m:mat };
    });
  }
  // 小さく映る敵は輪郭と影を省く。攻撃の予告と本体の形は残す。もっと遠い（far）と、1つにまとめた動かない形。
  function enemyMesh(model) {
    const mesh = model.clone(), Group = model.constructor;
    mesh.visible = true; layers(mesh);
    if (model.far) {
      const near = new Group(); let Mesh; mesh.traverse(m => { if (m.isMesh) Mesh = m.constructor; });
      for (const m of [...mesh.children]) if (!['stars','warning'].includes(m.name)) near.add(m);
      const far = new Mesh(model.far.g,model.far.m); far.name = 'far'; far.visible = false; near.name = 'near'; mesh.add(near,far); mesh.near = near; mesh.far = far;
    }
    return mesh;
  }
  function layers(mesh) {
    // close のときだけ描く物：輪郭線と、遠くでは見えない小さい部品（くちばし・首・しっぽ）
    mesh.outlines = []; mesh.shadows = [];
    mesh.traverse(m => {
      if (m.userData.ol || ['beak','neck','tail'].includes(m.name)) mesh.outlines.push(m);
      if (m.castShadow) mesh.shadows.push(m);
    });
    return mesh;
  }

  const FIGHT = 24, FAR = 21;
  function showEnemy(e, dist, G, near = 20) {
    const m = e.mesh, eye = FILM && FILM.eye, range = eye ? 1.7*Math.hypot(e.pos.x-eye.x,e.pos.y-eye.y,e.pos.z-eye.z) : Math.hypot(dist, e.pos.y - G.player.pos.y);
    m.visible = (!e.data.room || e.data.room.visible) && !e.data.hidden && range <= Math.min(MAP.maze.range + 10, G.scene.fog.far + 20);
    // 列車と番人が一緒に見える全景でも、近くの敵に影や輪郭線を使う余裕を残す。番人は、戦っている間だけ闘技場の角から角まで（FIGHT）。
    const close = range < near && !e.data.quiet;
    if (m.far) { const plain = range > FAR; if (m.far.visible!==plain) { m.far.visible = plain; m.near.visible = !plain; } }
    if (m.close === close) return;
    m.close = close;
    for (const outline of m.outlines) outline.visible = close;
    for (const part of m.shadows) part.castShadow = close;
  }

  // 大きいダンボール兵：同じ形を大きくして、赤い羽かざりをつける。おそい・予告が長い・遠くまでとどく・つかめない（数字は MAP.camps.big）
  function addBig(G, model, x, z, rand, squad, y = 0) {
    const B = MAP.camps.big, { scale, speed, tell, hit, drop, ...body } = B, e = addDanboru(G,model,x,z,rand,squad,undefined,y,{ ...body, grab:false }), T = G.THREE;
    e.mesh.scale.setScalar(scale); Object.assign(e.data,{ big:true, hit, speed, tell, drop });
    addBig.plume ||= new T.SphereGeometry(.13,6,5).scale(.55,1.7,1).translate(0,.2,0); addBig.mat = addBig.mat && addBig.run===G.solo.root ? addBig.mat : G.util.toonMat(0xd8362c); addBig.run = G.solo.root;
    const box = new T.Box3().setFromObject(e.data.head), top = e.data.head.worldToLocal(new T.Vector3((box.min.x+box.max.x)/2,box.max.y,(box.min.z+box.max.z)/2)); for (const k of [-1,0,1]) { const m = new T.Mesh(addBig.plume,addBig.mat); m.position.copy(top); m.position.y -= .04; m.position.z += k*.12-.03; m.rotation.x = k*.5; m.scale.setScalar(k ? .85 : 1.1); e.data.head.add(m); }
    return e;
  }

  function addDanboru(G, model, x, z, rand, squad, onDie, y = 0, extra) {
    const mesh = enemyMesh(model);
    const data = { x, z, rand, squad, step: 0, wait: .4 + rand(), tx: x, tz: z, returning: false, detour: 0,
      shieldAt: 0, swing: 0, cool: 0, look: 0 };
    for (const name of ['head', 'foot1', 'foot-1', 'wing1', 'wing-1', 'spear', 'shield']) data[name] = mesh.getObjectByName(name);
    return G.enemy.add({
      name: 'ダンボール兵', x, z, y, yaw: y === TOP ? Math.atan2(SPAWN.x - x, SPAWN.z - z) : Math.atan2(RAMP.x - x, RAMP.end - z),
      r: .55, h: 1.5, hp: 30, weight: 1, mesh, data, onDie, update: updateDanboru,
      onHit(h, e, G) {
        if (h.silent) return;
        // つかまれている間は本体が update を止めるので、ここで予告を消す。
        if (h.ub) { e.state = 'idle'; data.swing = 0; }
        if (!h.front && !h.ub) return;
        const strong = h.ub || h.kb >= 6;
        if (!strong && G.clock < data.shieldAt) return;
        data.shieldAt = G.clock + 2.5;
        return strong;
      },
      ...extra,
    });
  }

  const THRUST = { r: 1.9, arc: 50, dmg: 8, kb: 4 };
  function updateDanboru(dt, e, G) {
    const p = G.player, d = e.data, T = d.hit || THRUST, v = d.speed || 3.2;
    const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
    e.vel.set(0, 0, 0);
    showEnemy(e, dist, G);
    d.cool = Math.max(0, d.cool - dt);
    d.look = 0; d.stroll = false;
    if (e.busy || !p.alive || d.asleep || !e.mesh.visible) {
      d.swing = 0; e.state = 'idle';
      if (d.asleep || !e.mesh.visible) return;
    } else if (d.swing > 0) {
      // 予告中は向きを固定。突いた後の戻りまで、ほかの兵に順番を渡さない。
      d.swing = Math.max(0, d.swing - dt);
      if (e.state === 'attack' && d.swing <= .4 + 1e-6) {
        if (G.enemy.sees(e, p)) G.enemy.strike(e, T);
        e.state = 'idle'; d.cool = .4 + 1.4;
      }
    } else {
      if (G.clock < d.trainUntil) {
        walk(e, e.pos.x+d.trainX, e.pos.z+d.trainZ, 3.2, dt);
      } else if (!returnHome(e, dt, v)) {
        if ((d.bed || (!d.give && dist <= 12)) && G.enemy.sees(e, p)) {
          let active = 0;
          for (const other of d.squad) if (other.alive && other.data.swing > 0) active++;
          const angle = e.face(p.pos.x, p.pos.z, 6, dt);
          if (active >= 2 || d.cool > 0) {
            if (dist > T.r + 1.7) e.vel.set(dx * v / dist, 0, dz * v / dist);
            else if (dist < T.r + .9 && dist > .01) e.vel.set(-dx * 1.2 / dist, 0, -dz * 1.2 / dist);
          } else if (dist > T.r) {
            e.vel.set(dx * v / dist, 0, dz * v / dist);
          } else if (angle < .1) {
            d.swing = (d.tell || .5) + .4; e.state = 'attack'; G.enemy.tell(e);
          }
        } else patrol(e, dt, 1.2);
      }

      avoidWall(e, G);
      mindEdge(e, G, dt, dx, dz);
    }
    poseDanboru(e, dt, d.shieldAt - G.clock);
  }

  function patrol(e, dt, speed) {
    const d = e.data;
    d.stroll = true;
    if (d.wait > 0) {
      d.wait -= dt; d.look = Math.sin(d.wait * 6) * .53;
      if (d.wait <= 0) {
        const a = d.rand() * 2 * PI, r = 1 + 2 * d.rand();
        d.tx = d.x + Math.cos(a) * r; d.tz = d.z + Math.sin(a) * r;
      }
    } else if (e.wall || Math.hypot(d.tx - e.pos.x, d.tz - e.pos.z) < .12) {
      d.wait = .7 + d.rand();
    } else walk(e, d.tx, d.tz, speed, dt);
  }

  function returnHome(e, dt, speed) {
    const d = e.data;
    if (d.bed) return false;
    const home = Math.hypot(e.pos.x - d.x, e.pos.z - d.z);
    if (home > 20) d.returning = true;
    if (home < .4) { d.returning = false; d.detour = 0; }
    if (d.returning) {
      if (d.detour > 0) {
        d.detour -= dt;
        walk(e, e.pos.x + d.alongX, e.pos.z + d.alongZ, speed, dt);
      } else walk(e, d.x, d.z, speed, dt);
    }
    return d.returning;
  }

  // 敵は自分から高い所を降りない（2026-12-27 作者「高い所から落ちてくる」）。低い段（drop まで）は、跳んでもどれるので降りてよい。
  // ペンペンの攻撃でふっとばして落とすのは、そのまま。ahead は体の先どこまで見るか、stop はふちで待つ秒、give は追うのをやめる秒。
  const EDGE = { drop: 1.1, ahead: .3, stop: 1, give: 4 };
  function atEdge(e, G, x, z) {
    const d = e.data, k = (e.r + EDGE.ahead) / Math.hypot(x, z);
    if (e.ground) d.foot = e.pos.y;
    // 跳んでいる間は、跳んだ所の高さとくらべる。
    const y = Math.min(d.foot ?? e.pos.y, e.pos.y);
    return G.col.drop(e.pos.x + x * k, e.pos.z + z * k, y) > EDGE.drop;
  }
  // 歩く先がふちなら、ふちに沿うか、止まる。止まったら true。
  function holdEdge(e, G) {
    const { x, z } = e.vel;
    if (!(x || z) || !atEdge(e, G, x, z)) return false;
    const speed = Math.hypot(x, z), ways = Math.abs(x) > Math.abs(z) ? [[x,0],[0,z]] : [[0,z],[x,0]];
    for (const [a,b] of ways) if (Math.hypot(a, b) > speed * .3 && !atEdge(e, G, a, b)) { e.vel.set(a, 0, b); return false; }
    e.vel.set(0, 0, 0);
    return true;
  }
  // 追いかける・見回る・もどる敵の、ふちの番。段差をはさんだままなら、あきらめて持ち場へもどる。
  function mindEdge(e, G, dt, dx, dz) {
    const d = e.data, near = e.vel.x * dx + e.vel.z * dz > 0;
    d.give = Math.max(0, (d.give || 0) - dt);
    const fence = d.fence; d.fence = false;
    if (!holdEdge(e, G) && !fence) { d.edge = Math.max(0, (d.edge || 0) - dt); return; }
    if (d.returning) {
      // 持ち場が下の階になった：今いる所を持ち場にする。
      if ((d.edge = (d.edge || 0) + dt) > EDGE.stop) { d.x = e.pos.x; d.z = e.pos.z; d.returning = false; d.edge = 0; }
    } else if (d.stroll) d.wait = .9;
    else if (near && (d.edge = (d.edge || 0) + dt) > EDGE.stop) { d.edge = 0; d.give = EDGE.give; d.returning = true; }
  }

  function avoidWall(e, G) {
    const d = e.data;
    // 目は鉛筆の上を通るが、足は引っかかる。低い段差なら跳び、帰り道の本はふちに沿って回る。
    const w = e.wall;
    if (w && e.ground && e.vel.x * w.x + e.vel.z * w.z < -.01) {
      const y = G.col.groundAt(e.pos.x - w.x * .8, e.pos.z - w.z * .8, e.pos.y + 1);
      // 手すりやぎざぎざの向こうが下の階なら、跳びのらない（ふちと同じ）。
      const k = 2 / Math.hypot(e.vel.x, e.vel.z);
      d.fence = G.col.drop(e.pos.x + e.vel.x * k, e.pos.z + e.vel.z * k, e.pos.y) > EDGE.drop;
      if (d.fence) return;
      if (y > e.pos.y + .4) e.vy = 8;
      else if (d.returning && d.detour <= 0) {
        const side = e.vel.z * w.x > e.vel.x * w.z ? 1 : -1;
        d.alongX = -w.z * side; d.alongZ = w.x * side;
        d.detour = .6;
      }
    }
  }

  function walk(e, x, z, speed, dt) {
    e.face(x, z, 4, dt);
    e.vel.set(x - e.pos.x, 0, z - e.pos.z).setLength(speed);
  }

  function poseDanboru(e, dt, shieldTime) {
    const d = e.data, speed = e.vel.length();
    d.step += dt * speed * 5;
    const step = speed ? Math.sin(d.step) : 0;
    const pull = e.state === 'attack' ? Math.min(1, ((d.tell || .5) + .4 - d.swing) * 5) : 0;
    const stab = e.state === 'attack' ? 0 : Math.min(1, d.swing / .27);
    const open = Math.max(0, Math.min(1, shieldTime * 5, (2.5 - shieldTime) * 10));
    d.head.rotation.y = d.look;
    e.mesh.position.y = .032 * Math.abs(step);
    e.mesh.rotation.x = .17 * stab - .1 * pull;
    for (let side = -1; side <= 1; side += 2) {
      const foot = d['foot' + side];
      foot.position.y = Math.max(0, side * step) * .06;
      foot.position.z = .04 + side * step * .15;
    }
    d['wing-1'].rotation.x = -.45 - step * .18 + .9 * pull - 1.05 * stab;
    d['wing1'].rotation.x = -.45 + step * .18 + open * .82;
    d.spear.rotation.x = .15 + .1 * step + 1.22 * pull + 1.53 * stab;
    d.spear.position.set(-.52 + .08 * stab, .48 + .13 * pull + .32 * stab, .24 - .42 * pull + .11 * step + .47 * stab);
    d.shield.rotation.y = .48 + 1.08 * open;
    d.shield.rotation.z = -.38 * open;
    d.shield.position.set(.48 + .21 * open, .57 - .13 * open + .06 * pull, .35 - .58 * open - step * .08);
  }

  // ----- ゼンマイ歯車ペンギン。ブリキの胴と丸い頭は同じ回転体 -----
  function makeZenmai(G, tex) {
    const T = G.THREE, { toonMat } = G.util;
    const model = new T.Group(), body = new T.Group();
    model.add(body); body.name = 'spin';
    const brass = toonMat(0xf0b447, { shade: 0xb48a65, gloss: .55, spec: 0xffe58c });
    const tin = toonMat(0x829bb0, { shade: 0x8796ae });
    // 背を継ぎ目にして、高さに合わせて模様を貼る。首輪・鋲・眉もここに描く。
    const profile = [[0, .13], [.29, .14], [.39, .23], [.4, .28], [.294, .79], [.304, .85],
      [.273, .89], [.25, 1.1], [.2, 1.2], [.097, 1.28], [.07, 1.34], [0, 1.34]];
    const shell = new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), 12, PI);
    const { uv, position } = shell.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .498, position.getY(i) / 1.35);
    // 1枚に2つ：左が胴の板、右が歯車の丸（1個 64px。中心は x 320・y 64）。模様の数を減らすため（全体で16枚まで）。
    const metal = tex(512, 256, c => {
      c.fillStyle = '#f2b848'; c.fillRect(254, 0, 258, 256);
      for (const r of [19, 10]) { c.strokeStyle = '#74401a'; c.lineWidth = 3; c.beginPath(); c.arc(320, 64, r, 0, PI * 2); c.stroke(); }
      c.fillStyle = '#829ab1'; c.fillRect(0, 0, 256, 256);
      c.fillStyle = '#51667c'; c.fillRect(0, 200, 256, 56);
      c.fillStyle = '#acc1cc'; c.fillRect(0, 203, 256, 6);
      c.fillStyle = '#46586a';
      for (const x of [0, 82, 174, 255]) {
        c.fillRect(x, 0, 2, 199);
        for (let y = 35; y < 196; y += 27) for (const dx of [-4, 6]) {
          c.beginPath(); c.arc(x + dx, y, 2, 0, PI * 2); c.fill();
        }
      }
      c.fillStyle = '#493020'; c.fillRect(0, 91, 256, 18);
      c.fillStyle = '#efb549'; c.fillRect(0, 94, 256, 11); c.fillRect(0, 0, 256, 15);
      for (const side of [-1, 1]) {
        const x = 128 + side * 21;
        c.fillStyle = '#121928'; c.beginPath(); c.ellipse(x, 60, 9, 11, 0, 0, 2 * PI); c.fill();
        c.fillStyle = '#faedcc'; c.beginPath(); c.arc(x - 2, 56, 2.6, 0, 2 * PI); c.fill();
        c.save(); c.translate(x, 42); c.rotate(-side * .33);
        c.fillStyle = '#3b2d22'; c.fillRect(-13, -5, 26, 10);
        c.fillStyle = '#edb148'; c.fillRect(-11, -3, 22, 6); c.restore();
      }
    });
    part(G, body, 'tin', shell, toonMat(0xffffff, { map: metal, shade: 0x8e9fb4, gloss: .45 }), 0, 0, 0, true).castShadow = true;
    part(G, body, 'beak', new T.ConeGeometry(.094, .19, 4), brass, 0, .955, .34).rotation.x = PI / 2;
    part(G, body, 'tail', new T.ConeGeometry(.09, .22, 6), tin, 0, .27, -.45).rotation.x = -1.9;
    const teeth = [];
    for (let i = 0; i < 32; i++) {
      const a = (i - .5) * PI / 16, r = i % 4 < 2 ? .193 : .15;
      teeth.push([Math.sin(a) * r, Math.cos(a) * r]);
    }
    const gear = cut(T, teeth, .056);
    function bolt(geo, scale) {
      const { uv, position } = geo.attributes;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (320 + position.getX(i) * scale * 64) / 512, 1 - (64 - position.getY(i) * scale * 64) / 256);
    }
    bolt(gear, 2.5);
    const cog = toonMat(0xffffff, { map: metal, shade: 0xb48a65, gloss: .55, spec: 0xffe58c });
    part(G, body, 'gear', gear, cog, 0, .51, .354).rotation.x = -.19;
    const wing = cut(T, [[-.11, 0], [-.07, .09], [.07, .09], [.11, 0], [.1, -.11],
      [.14, -.13], [.14, -.18], [.1, -.18], [.12, -.25], [.08, -.26], [.09, -.32],
      [.04, -.34], [0, -.42], [-.04, -.34], [-.09, -.32], [-.08, -.26], [-.12, -.25],
      [-.1, -.18], [-.14, -.18], [-.14, -.13], [-.1, -.11]], .068);
    bolt(wing, 5);
    const foot = cut(T, [[-.095, -.1], [.095, -.1], [.12, .16], [.05, .14], [0, .2], [-.05, .14], [-.12, .16]], .135);
    for (const side of [-1, 1]) {
      const arm = part(G, body, 'wing' + side, wing, cog, side * .347, .68, 0, true);
      arm.rotation.set(0, side * 1.38, side * .43, 'ZXY');
      part(G, body, 'foot' + side, foot, brass, side * .16, .07, .04).rotation.x = PI / 2;
    }
    // 真鍮の巻き鍵。左右の穴はくり抜き、軸を中心に回す。
    part(G, body, 'shaft', new T.CylinderGeometry(.048, .048, .34, 8), brass, 0, .68, -.45).rotation.x = PI / 2;
    const key = new T.Shape();
    key.moveTo(0, -.062);
    for (const side of [1, -1]) {
      for (let i = -4; i <= 4; i++) {
        const a = i * PI / 6;
        key.lineTo(side * (.147 + .113 * Math.cos(a)), side * .113 * Math.sin(a));
      }
      key.lineTo(0, side * .062);
      const hole = new T.Path(); hole.absarc(side * .147, 0, .056, 0, 2 * PI);
      key.holes.push(hole);
    }
    const handle = new T.ExtrudeGeometry(key, { depth: .056, curveSegments: 4, bevelEnabled: false });
    part(G, body, 'key', handle, brass, 0, .68, -.65, true);

    const stars = [];
    for (let i = 0; i < 3; i++) {
      const a = i * PI * 2 / 3, shape = new T.Shape();
      shape.moveTo(.4 * Math.cos(a), .4 * Math.sin(a) + .13);
      for (let j = 1; j < 10; j++) {
        const b = j * PI / 5, r = j % 2 ? .052 : .13;
        shape.lineTo(.4 * Math.cos(a) + r * Math.sin(b), .4 * Math.sin(a) + r * Math.cos(b));
      }
      stars.push(shape);
    }
    const sparkle = part(G, model, 'stars', new T.ShapeGeometry(stars),
      new T.MeshBasicMaterial({ color: 0xffd331, side: T.DoubleSide }), 0, 1.55, .28);
    sparkle.rotation.x = -1; sparkle.visible = false;
    const strip = part(G, model, 'warning', new T.PlaneGeometry(1.2, 12),
      new T.MeshBasicMaterial({ color: 0xff1829, transparent: true, opacity: .62, depthWrite: false }), 0, .04, 6);
    strip.rotation.x = -PI / 2; strip.visible = false;
    return model;
  }

  // ----- 番人の形の道具。色は点ごとに持たせ（tcol）、1つの材質で描く。plain は模様のない白い所（uv）、line は貼り物のふちの色 -----
  function shapeKit(G, mat, line, [pu,pv] = [0,0]) {
    const T = G.THREE;
    // 色と模様の位置を持たせる。uv を渡さなければ、模様のない白い所を指す。
    function dress(geo, color, uv) {
      const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal;
      const tcol = new Float32Array(p.count*3), tuv = new Float32Array(p.count*2), c = new T.Color();
      for (let i=0; i<p.count; i++) {
        const a = [p.getX(i),p.getY(i),p.getZ(i)], b = [n.getX(i),n.getY(i),n.getZ(i)];
        const at = uv && uv(a,b); tuv[i*2] = at ? at[0] : pu; tuv[i*2+1] = at ? at[1] : pv;
        c.set(at ? at[2] ?? 0xffffff : typeof color==='function' ? color(a,b) : color).toArray(tcol,i*3);
      }
      const out = new T.BufferGeometry();
      out.setAttribute('position',p.clone()); out.setAttribute('normal',n.clone());
      out.setAttribute('uv',new T.BufferAttribute(tuv,2)); out.setAttribute('tcol',new T.BufferAttribute(tcol,3));
      return out;
    }
    const box = (w,h,d,color) => dress(new T.BoxGeometry(w,h,d),color);
    // ふちを濃い色で囲んだ、うすい貼り物（テープ・目・勲章）
    function outset(points, k) {
      const n = points.length, area = points.reduce((s,[x,y],i) => { const [a,b] = points[(i+1)%n]; return s+x*b-a*y; },0), turn = area>0 ? 1 : -1;
      return points.map(([x,y],i) => {
        const [a,b] = points[(i+n-1)%n], [c,d] = points[(i+1)%n];
        const l = Math.hypot(x-a,y-b) || 1, m = Math.hypot(c-x,d-y) || 1, nx = turn*((y-b)/l+(d-y)/m), ny = -turn*((x-a)/l+(c-x)/m), q = Math.max(.7,(nx*nx+ny*ny)/2);
        return [x+k*nx/q,y+k*ny/q];
      });
    }
    const sheet = (points,z) => new T.ShapeGeometry(new T.Shape(points.map(([x,y]) => new T.Vector2(x,y)))).translate(0,0,z);
    const decal = (points,color,edge = line,k = .017) => [dress(sheet(outset(points,k),.006),edge),dress(sheet(points,.012),color)];
    const ring = (rx,ry,n = 14) => Array.from({ length:n },(_,i) => [rx*Math.cos(i*2*PI/n),ry*Math.sin(i*2*PI/n)]);
    // 部品の組み立て。put(形か形の並び, x,y,z, 回す x,y,z)
    const mtx = new T.Matrix4(), rot = new T.Euler();
    function put(geos, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, order = 'YXZ') {
      const m = mtx.makeRotationFromEuler(rot.set(rx,ry,rz,order)).setPosition(x,y,z).clone();
      return [geos].flat(Infinity).map(g => g.clone().applyMatrix4(m));
    }
    function merge(parent, name, list, x = 0, y = 0, z = 0, outline = true) {
      const geo = new T.BufferGeometry(), all = list.flat(Infinity);
      for (const [key,n] of [['position',3],['normal',3],['uv',2],['tcol',3]]) {
        const data = new Float32Array(all.reduce((s,g) => s+g.attributes[key].array.length,0));
        let i = 0;
        for (const g of all) { data.set(g.attributes[key].array,i); i += g.attributes[key].array.length; }
        geo.setAttribute(key,new T.BufferAttribute(data,n));
      }
      return part(G,parent,name,geo,mat,x,y,z,outline);
    }
    const rect = (w,h) => [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]];
    return { dress,box,outset,sheet,decal,ring,put,merge,rect };
  }

  // ----- 番人の攻撃の予告（赤い光は予告だけ）。中の濃い所がのびきる（広がりきる）と当たる。ふちは白 -----
  const markPaint = (G,color,opacity) => new G.THREE.MeshBasicMaterial({ color, transparent:true, opacity, depthWrite:false });
  // 突進の帯：parent の足もとから前へ。show(k 0〜1。0 でかくす, 長さの割合)
  function laneMark(G, parent, w, len, z) {
    const T = G.THREE, warn = new T.Group(), strip = () => new T.PlaneGeometry(w,len).rotateX(-PI/2).translate(0,0,len/2);
    warn.name = 'warning'; warn.visible = false; warn.position.set(0,.05,z); parent.add(warn);
    part(G,warn,'lane',strip(),markPaint(G,0xff1829,.34),0,0,0); const fill = part(G,warn,'fill',strip(),markPaint(G,0xff1829,.55),0,.012,0);
    const rim = new T.BufferGeometry(), edge = [-1,1].map(k => new T.PlaneGeometry(.1,len).rotateX(-PI/2).translate(k*w/2,0,len/2).toNonIndexed());
    rim.setAttribute('position',new T.BufferAttribute(new Float32Array(edge.flatMap(g => [...g.attributes.position.array])),3));
    part(G,warn,'side',rim,markPaint(G,0xfff0dc,.85),0,.02,0);
    return { show(k, part = 1) { warn.visible = k>0; warn.scale.z = part; fill.scale.z = Math.max(.01,Math.min(1,k)); } };
  }
  // まるい予告：aim(中心 x,y,z, 半径, k 0〜1)・hide()
  function discMark(G, name) {
    const T = G.THREE, mark = new T.Group(), disc = () => new T.CircleGeometry(1,40).rotateX(-PI/2);
    mark.name = name; mark.visible = false; G.solo.root.add(mark);
    part(G,mark,'area',disc(),markPaint(G,0xff1829,.34),0,0,0); const inner = part(G,mark,'fill',disc(),markPaint(G,0xff1829,.5),0,.012,0);
    part(G,mark,'rim',new T.RingGeometry(.97,1,48).rotateX(-PI/2),markPaint(G,0xfff0dc,.85),0,.02,0);
    return {
      aim(x,y,z,R,k) { mark.visible = true; mark.position.set(x,y+.06,z); mark.scale.set(R,1,R); const f = Math.max(.01,Math.min(1,k)); inner.scale.set(f,1,f); },
      hide() { mark.visible = false; },
    };
  }
  // 目を回したしるし：頭のまわりの星3つ
  function dizzyStars(G, parent, y, r = .8) {
    const T = G.THREE, star = Array.from({ length:10 },(_,i) => { const q = i%2 ? .1 : .22, a = i*PI/5; return new T.Vector2(q*Math.sin(a),q*Math.cos(a)); }), pos = [], nor = [], idx = [];
    for (let i=0; i<3; i++) {
      const g = new T.ShapeGeometry(new T.Shape(star)).rotateY(i*PI*2/3).translate(r*Math.sin(i*PI*2/3),0,r*Math.cos(i*PI*2/3)), at = pos.length/3;
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); idx.push(...[...g.index.array].map(k => k+at));
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(pos,3)); geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3)); geo.setIndex(idx);
    const m = part(G,parent,'stars',geo,new T.MeshBasicMaterial({ color:0xffd84a, side:T.DoubleSide }),0,y,0); m.visible = false;
    return m;
  }
  // 形の数字を1つずつバネで目標へ動かす（重い物が行きすぎて もどる動きになる）。hard(名前) はバネの強さ
  function spring(X, V, p, dt, hard) {
    const n = Math.max(1,Math.ceil(dt*120)), h = dt/n;
    for (const k in X) { const f = hard(k), c = 1.25*Math.sqrt(f); for (let i=0; i<n; i++) { V[k] += ((p[k]-X[k])*f-V[k]*c)*h; X[k] += V[k]*h; } }
  }

  // ----- 城の番人「みはりの たいちょう」。たいこ隊の隊長で、体が大きい たいこ。両手の ばち で自分のおなかを たたく。
  // 頭・足・手を引っこめると たいこ だけになり、車輪のように転がる。模様の画像は使わず、点ごとの色だけ。+z が正面・足もとが 0。
  // R たいこの半径（ふちの輪まで）・deep 厚さ・mid たいこのまん中の高さ（この3つに scale をかけた大きさで出る）
  const DRUM = { R:1.06, deep:1.3, mid:1.44, scale:.84 };
  function makeDrummer(G) {
    const T = G.THREE, { toonMat } = G.util, S = DRUM, sides = [-1,1];
    const blue = 0x2f6bc8, navy = 0x233463, gold = 0xf2b83c, brass = 0xd18f2c, skin = 0xf6e3b4, rim = 0xe2c48a, cream = 0xf7ecd0, wood = 0xf0c98e;
    const beak = 0xee8f2c, red = 0xcf4430, ink = 0x1b2033, stick = 0xd9a25c, line = 0x1b2747;
    const mat = toonMat(0xffffff,{ vcol:true, shade:0xa3a0c4, gloss:.35, spec:0xfff0c8 });
    const { dress,box,outset,sheet,decal,ring,put,merge } = shapeKit(G,mat,line);
    const lathe = (pts,n,color) => dress(new T.LatheGeometry(pts.map(([x,y]) => new T.Vector2(x,y)),n),color);
    const tube = (r0,r1,h,n,color,open = false) => dress(new T.CylinderGeometry(r0,r1,h,n,1,open),color);
    // 平らな面を1枚ずつ：[[点…],色]
    function plates(list) {
      const pos = [], col = [], c = new T.Color(), g = new T.BufferGeometry();
      for (const [pts,color] of list) for (let i=1; i<pts.length-1; i++) for (const p of [pts[0],pts[i],pts[i+1]]) { pos.push(...p); c.set(color).toArray(col,col.length); }
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setAttribute('tcol',new T.Float32BufferAttribute(col,3));
      g.setAttribute('uv',new T.BufferAttribute(new Float32Array(pos.length/3*2),2)); g.computeVertexNormals();
      return g;
    }
    const mirror = p => [...p,...p.slice().reverse().filter(([x]) => x>0).map(([x,y]) => [-x,y])];

    const model = new T.Group(), body = new T.Group(), drum = new T.Group();
    model.name = 'captain'; body.scale.setScalar(S.scale); body.name = 'captain-body'; drum.name = 'drum'; model.add(body); drum.position.y = S.mid; body.add(drum);

    // ----- たいこ。軸は前うしろ（z）。青い胴に、ふちの金の輪と、ジグザグのひも -----
    const N = 24, half = S.deep/2, in0 = S.R-.09, hoop = z => put(lathe([[in0-.05,-.1],[S.R-.02,-.1],[S.R,-.07],[S.R,.07],[S.R-.02,.1],[in0-.05,.1]],N,(a,b) => Math.abs(b[1])>.8 ? brass : gold),0,0,z,PI/2);
    const cord = [], K = 9, long = half-.13;
    for (let i=0; i<K*2; i++) {
      const a = i*PI/K, b = (i+1)*PI/K, p = new T.Vector3(in0*Math.sin(a),in0*Math.cos(a),i%2 ? long : -long), q = new T.Vector3(in0*Math.sin(b),in0*Math.cos(b),i%2 ? -long : long);
      const d = q.clone().sub(p), g = tube(.038,.038,d.length(),4,cream,true);
      g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())).setPosition(p.add(q).multiplyScalar(.5)));
      cord.push(g);
      // ひもを しめる革
      if (i%2) cord.push(put(box(.15,.1,.2,red),in0*Math.sin(a),in0*Math.cos(a),long-.2,0,0,-a));
    }
    const tower = mirror([[0,.42],[.09,.42],[.09,.3],[.21,.3],[.21,.42],[.38,.42],[.38,.16],[.26,.06],[.26,-.26],[.36,-.36],[.36,-.46],[0,-.46]]);
    const gate = mirror([[0,-.06],[.07,-.09],[.11,-.17],[.11,-.46],[0,-.46]]);
    const face = side => [dress(new T.CircleGeometry(in0-.02,N).translate(0,0,half-.03),rim), dress(new T.CircleGeometry(in0-.13,N).translate(0,0,half-.02),skin)].map(g => side>0 ? g : g.rotateY(PI));
    const belts = sides.map(s => put(decal([[-.1,-.88],[.1,-.88],[.1,.88],[-.1,.88]],cream,line,.02),0,0,-half-(s>0 ? 0 : .012),0,PI,s*.72));
    merge(drum,'shell',[put(tube(in0-.04,in0-.04,S.deep-.1,N,blue,true),0,0,0,PI/2), hoop(half-.06), hoop(.06-half), cord, face(1), face(-1),
      put(decal(tower,blue,gold,.035),0,.03,half-.015), put(dress(sheet(gate,.02),navy),0,.03,half-.015),
      belts, put([decal(ring(.2,.2),gold,line,.02)],0,0,-half-.03,0,PI)]).castShadow = true;

    // ----- 足：黒い長ぐつと、ペンギンの つま先 -----
    const toe = [[-.2,-.3],[.2,-.3],[.3,.26],[.17,.24],[.1,.38],[0,.27],[-.1,.38],[-.17,.24],[-.3,.26]];
    for (const s of sides) merge(body,'foot'+s,[put(dress(cut(T,toe,.15),(a,b) => Math.abs(b[2])>.5 ? beak : 0xb9641c),0,.075,0,PI/2), tube(.2,.23,.4,10,navy).translate(0,.32,-.06), tube(.235,.235,.08,10,gold).translate(0,.5,-.06)],s*.44,0,.05);

    // ----- 頭：木のこけしのような丸い頭。紺のずきんに、木の色の顔 -----
    const neck = S.mid+S.R-.04, HK = 1.2, head = new T.Group(); head.name = 'head'; head.position.set(0,neck,.04); body.add(head);
    const prof = [[.36,0],[.5,.06],[.57,.24],[.58,.5],[.54,.76],[.4,.9]], RH = .58;
    const rad = y => { let i = 1; while (i<prof.length-1 && prof[i][1]<y) i++; const [a,b] = prof[i-1], [c,d] = prof[i]; return a+(c-a)*Math.max(0,Math.min(1,(y-b)/(d-b))); };
    const on = (x,y,off) => { const a = x/RH, r = rad(y)+off; return [r*Math.sin(a),y,r*Math.cos(a)]; };
    // 丸い面にそって貼る。center からまわりの点まで、rings 段に分けて曲げる。
    function wrap(pts, color, off = .016, rings = 3, center = [pts.reduce((s,p) => s+p[0],0)/pts.length,pts.reduce((s,p) => s+p[1],0)/pts.length]) {
      const pos = [], nor = [], at = (p,k) => { const x = center[0]+(p[0]-center[0])*k, y = center[1]+(p[1]-center[1])*k; pos.push(...on(x,y,off)); nor.push(Math.sin(x/RH),0,Math.cos(x/RH)); };
      pts.forEach((p,i) => { const q = pts[(i+1)%pts.length]; for (let j=0; j<rings; j++) { const a = j/rings, b = (j+1)/rings; at(p,a); at(p,b); at(q,b); if (j) { at(p,a); at(q,b); at(q,a); } } });
      const g = new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
      return dress(g,color);
    }
    const strap = (pts,w,color,off) => pts.slice(1).map((q,i) => { const p = pts[i], l = Math.hypot(q[0]-p[0],q[1]-p[1]), a = (p[1]-q[1])/l*w/2, b = (q[0]-p[0])/l*w/2; return wrap([[p[0]-a,p[1]-b],[q[0]-a,q[1]-b],[q[0]+a,q[1]+b],[p[0]+a,p[1]+b]],color,off,1); });
    const mask = mirror([[0,.5],[.1,.6],[.24,.66],[.38,.62],[.46,.48],[.45,.3],[.36,.14],[.2,.05],[0,.03]]).reverse();
    const brow = [[0,-.06],[.3,.06],[.35,.15],[.2,.14],[-.02,.05]], place = (pts,x,y,m = 1) => (m>0 ? pts : pts.slice().reverse()).map(([a,b]) => [x+m*a,y+b]);
    merge(head,'face',[lathe(prof,16,navy), wrap(mask,wood,.014,3,[0,.32]),
      wrap(place(ring(.088,.13,12),-.2,.34),ink,.024,1), wrap(place(ring(.03,.038,8),-.228,.39),0xfff5da,.032,1),
      ...sides.map(s => wrap(place(ring(.07,.055,10),s*.36,.21),0xe58b5a,.022,1)),
      wrap(place(brow,-.05,.48,-1),ink,.034,1), wrap(place(brow,.05,.5,1),ink,.034,1),
      strap([[-.74,.74],[-.7,.4],[-.56,.14],[-.34,.03],[0,-.0],[.34,.03],[.56,.14],[.7,.4],[.74,.74]],.075,gold,.03),
    ]).castShadow = true;
    const cone = (r,h,color,under) => dress(new T.ConeGeometry(r,h,6).rotateX(PI/2).translate(0,0,h/2),(a,b) => b[1]<-.2 ? under : color);
    merge(head,'beak',[put(cone(.17,.42,beak,0xb9641c),0,.24,.52,.12), put(cone(.12,.26,0xd9791f,0xa8561a),0,.14,.5,.3)]);
    // 見はりの望遠鏡。左目につけたまま。
    const ringAt = (r,z,h,color = gold) => put(tube(r,r,h,12,color),0,0,z,PI/2);
    merge(head,'scope',[put([...[[.1,.12,.02,.2],[.125,.125,.2,.2],[.155,.155,.38,.2]].map(([r0,r1,z,l]) => put(tube(r1,r0,l,12,brass,true),0,0,z+l/2,PI/2)),
      ringAt(.135,.02,.05), ringAt(.145,.21,.05), ringAt(.175,.39,.05), ringAt(.18,.58,.06), [dress(new T.CircleGeometry(.14,12).translate(0,0,.615),0x8fe0f2), dress(sheet([[-.09,-.01],[-.03,-.07],[.07,.05],[.01,.1]],.62),0xf2fdff)]].flat(),.2,.38,.5,0,.18)]);

    // ----- 帽子：城の塔の形をした、長いつつ帽子 -----
    const hat = new T.Group(); hat.name = 'hat'; hat.position.set(0,.74,0); head.add(hat);
    const peak = [], M = 8;
    for (let i=0; i<M; i++) {
      const at = (j,k,d) => { const a = (j/M-.5)*2.5, c = Math.cos(a*.72), r = .56+k*.32*c; return [r*Math.sin(a),.05-k*.1*c-d,r*Math.cos(a)]; };
      peak.push([[at(i,0,0),at(i,1,0),at(i+1,1,0),at(i+1,0,0)],ink],[[at(i,1,.05),at(i,0,.05),at(i+1,0,.05),at(i+1,1,.05)],0x10131f],[[at(i,1,0),at(i,1,.05),at(i+1,1,.05),at(i+1,1,0)],gold]);
    }
    const teeth = [];
    for (let i=0; i<8; i++) { const a = (i+.5)*PI/4; teeth.push(put(box(.29,.22,.15,blue),.6*Math.sin(a),.79,.6*Math.cos(a),0,a)); }
    const plume = [[0,0],[.09,.06],[.15,.2],[.13,.27],[.17,.36],[.14,.44],[.16,.54],[.1,.68],[0,.76]];
    merge(hat,'shako',[lathe([[.57,-.02],[.565,.12],[.6,.5],[.69,.56],[.69,.7],[.53,.7],[0,.64]],16,(a,b) => a[1]>.52 && Math.hypot(a[0],a[2])>.56 ? blue : navy),
      tube(.585,.58,.09,16,gold,true).translate(0,.07,0), tube(.62,.61,.06,16,gold,true).translate(0,.485,0), teeth, plates(peak),
      put([...decal(ring(.18,.18,14),gold,line,.02), ...decal(tower.map(([x,y]) => [x*.27,y*.27]),blue,line,.008).map(g => g.translate(0,0,.01))],0,.285,.598,.09)]).castShadow = true;
    merge(hat,'plume',[put(lathe(plume,8,a => a[1]>.5 ? cream : red),0,.56,.66,-.16), put(tube(.085,.05,.16,8,gold),0,.52,.67)]);

    // ----- 肩：金の肩かざりと ふさ -----
    for (const s of sides) {
      const fringe = Array.from({ length:7 },(_,i) => { const a = (i-3)*.46; return put(dress(new T.ConeGeometry(.075,.26,3,1,true).rotateX(PI),brass),.3*Math.cos(a),-.13,.38*Math.sin(a)); });
      merge(body,'shoulder'+s,[put([dress(new T.SphereGeometry(.36,10,4,0,2*PI,0,PI/2).scale(1,.5,1.15),gold), tube(.37,.37,.06,10,brass).scale(1,1,1.15), ...fringe.flat().map(g => s>0 ? g : g.rotateY(PI))],0,0,0,0,0,-s*.42)],s*.82,S.mid+.76,.02);
    }
    // ----- 手：青いそで・金のそで口・白い手ぶくろ。ばちは手首につく -----
    for (const s of sides) {
      const arm = new T.Group(), wrist = new T.Group(); arm.name = 'arm'+s; wrist.name = 'wrist'+s; arm.position.set(s*.96,S.mid+.6,.05); body.add(arm); wrist.position.set(0,-.78,0); arm.add(wrist);
      merge(arm,'sleeve'+s,[lathe([[.0,.16],[.15,.1],[.19,-.05],[.21,-.5]].reverse(),10,blue), tube(.235,.235,.12,10,gold).translate(0,-.52,0), dress(new T.SphereGeometry(.2,8,6).scale(1.05,1.15,.95).translate(0,-.74,0),cream)]);
      merge(wrist,'stick'+s,[tube(.05,.06,1.35,8,stick).translate(0,.35,0), dress(new T.SphereGeometry(.23,10,7).scale(1,1.1,1),red).translate(0,1.06,0), tube(.11,.09,.1,10,gold).translate(0,.82,0), dress(new T.SphereGeometry(.09,6,4),gold).translate(0,-.34,0)]);
    }
    // ----- うしろ：えんび服の2本のすそ -----
    const tail = [[-.02,0],[-.38,0],[-.44,-.5],[-.34,-1.02],[-.2,-1.16],[-.06,-.72]];
    merge(body,'coat',[...sides.map(s => put([dress(cut(T,s>0 ? tail.map(([x,y]) => [-x,y]) : tail,.07),navy), ...sides.map(k => put(decal((s>0 ? tail.map(([x,y]) => [-x,y]) : tail).map(([x,y]) => [x*.86+(s>0 ? .03 : -.03),y*.9-.04]),blue,gold,.028),0,0,k*.036,0,k>0 ? 0 : PI)).slice(1)],0,0,0,.2)),
      ...sides.map(s => put(decal(ring(.07,.07,10),gold,line,.014),s*.2,-.02,-.04,0,PI))],0,S.mid-.18,-half-.1);

    // ----- 目を回した星と、突進の予告の帯 -----
    const stars = dizzyStars(G,body,neck+1.25,1.05), lane = laneMark(G,model,2.3,MAP.castle.captain.rush.len,.3);

    // ----- 動かすしくみ -----
    const find = name => model.getObjectByName(name), arms = sides.map(s => [s,find('arm'+s),find('wrist'+s)]), feet = sides.map(s => [s,find('foot'+s)]), coat = find('coat'), pads = sides.map(s => find('shoulder'+s));
    model.REST = { pitch:0, roll:0, twist:0, lift:0, tall:1, tuck:0, turn:0, nod:0, look:0, hat:0, stride:0, coat:0,
      // 手（a 右・b 左）：腕ののびる向き（外・上・前）と、ばちの向き（外・上・前）
      a0:.85, a1:-.35, a2:.35, a3:.2, a4:1, a5:.1, b0:.6, b1:-.75, b2:.45, b3:-.35, b4:.55, b5:.8 };
    const v = new T.Vector3(), up = new T.Vector3(0,1,0), qa = new T.Quaternion(), qb = new T.Quaternion();
    model.tell = lane.show; model.dizzy = (on, t) => { stars.visible = on; stars.rotation.y = t*4; };
    model.pose = (p, phase = 0) => {
      const k = 1-p.tuck, small = Math.max(.001,k);
      body.rotation.set(p.pitch,p.twist,p.roll,'YXZ'); body.position.y = S.scale*(p.lift-(S.mid-S.R)*p.tuck); const fat = S.scale*(1+(1-p.tall)*.4); body.scale.set(fat,S.scale*p.tall,fat);
      drum.rotation.z = p.turn;
      head.position.y = neck-.75*p.tuck; head.scale.setScalar(small*HK); head.rotation.set(p.nod,p.look,0);
      hat.position.y = .74+.25*p.hat; hat.rotation.set(-.2*p.hat,0,.16*p.hat);
      for (const [s,arm,wrist] of arms) {
        const n = s<0 ? 'a' : 'b';
        qa.setFromUnitVectors(up,v.set(-s*p[n+0],-p[n+1],-p[n+2]).normalize()); arm.quaternion.copy(qa);
        qb.setFromUnitVectors(up,v.set(s*p[n+3],p[n+4],p[n+5]).normalize()); wrist.quaternion.copy(qa.invert().multiply(qb)); arm.scale.setScalar(small);
      }
      for (const m of pads) m.scale.setScalar(small);
      coat.scale.setScalar(small); coat.rotation.x = p.coat;
      for (const [s,f] of feet) {
        const a = Math.sin(phase)*s, b = Math.max(0,Math.cos(phase)*s);
        f.position.set(s*.44,.2*b*p.stride+.5*p.tuck,.05+.36*a*p.stride); f.rotation.x = -.35*b*p.stride; f.scale.setScalar(small);
      }
      for (const m of [head,coat,...pads,...arms.map(a => a[1]),...feet.map(a => a[1])]) m.visible = k>.02;
    };
    model.stand = (o = {}) => model.pose({ ...model.REST, ...o });
    model.stand();
    return model;
  }

  // ----- タンスの番人「ダンボール大将」。体は引っこしの段ボール箱で、開いたふた4枚が肩当て・えり・胸当てになる。
  // ふたを閉めると「箱かくれんぼ」の箱になる。前は盾（びんの王冠＝鉄）で守り、背中の「あけぐち」が弱い。
  // 部品はぜんぶ1つの材質（模様1枚 512×512 と点ごとの色）。+z が正面・足もとが 0。
  const TAISHO = { w:1.8, h:1.55, d:1.45, foot:.5, flap:.72, pitch:.125,
    out:{ front:2.86, back:.2, side:1.86 },   // ふたの開き（0＝まっすぐ上）
    r:1.15, tall:3.2, hp:260, walk:2.2, turn:2, near:4.5,
    // 突進：raise 軍配を上げる・point 指して身をかがめる（最後の lock 秒は向きを変えない）・len 走る長さ・skid 止まりきれずに滑る・
    // stick 盾が床に刺さって背中があく・wall 壁にぶつかったときの stick・pull 引きぬく・rest つぎまで・mul 背中があいている間の倍率
    rush:{ raise:.5, point:.62, lock:.24, speed:14, len:12, skid:.38, stick:2.4, wall:3.1, pull:.65, rest:1.4, dmg:12, kb:8.5, width:2.7, mul:1.5 },
    // ぐるぐるあおぎ（くっつかれたとき）：hug これだけくっつかれたら始める秒・wind ためる・spin 1回転・r 届く半径・hgt これより高く跳べば当たらない・rest すき
    sweep:{ hug:.55, wind:.62, spin:.42, r:3.7, hgt:1, dmg:9, kb:11, rest:.8 },
    // 箱プレス（離れているとき）：squat ふたを閉めてしゃがむ・air 飛んでいる秒・up 高さ・lock 最後のこの秒は落ちる所を変えない・fast 横に飛ぶ速さの上限・daze 落ちたあと背中があく秒
    press:{ squat:.5, air:1.3, up:5.5, lock:.5, fast:15, r:3, dmg:13, kb:9, daze:1.8 },
    // 箱かくれんぼ（体力が half を切ったとき1回）：gap 箱の間・swaps 入れかえる回数・swap 1回の秒・pick えらぶ秒・hint 当たりの箱がくしゃみをする秒・hit 当たりのダメージ・daze 目を回す秒
    // half を切ったあとは、突進と箱プレスが2回続く（1回目のあとは すきがない）
    hide:{ half:.5, gap:4, drop:.75, swaps:5, swap:.64, pick:8, hint:3, hit:30, daze:3.4 } };
  function makeTaisho(G, tex) {
    const T = G.THREE, { toonMat, V3 } = G.util, S = TAISHO, SIZE = 512, PX = 100, sides = [-1,1];
    const kraft = 0xd09a5e, pale = 0xe0b27a, deep = 0xa56f3f, dark = 0x5e3b22, ink = 0x2b2440, tapeC = 0xefd9ab, line = 0x6e4628;
    const accent = 0x2f8a63, lace = 0x1f6b4b, gold = 0xe9b44c, steel = 0xaab4c0, wood = 0xecca90, red = 0xd8402f;
    // 模様の置き場所（左上から px）。1m＝100px（5つ目の数字があればそれ）。edge は横にくり返す切り口で、1周が段ボールの山 32個ぶん。
    const R = { front:[1,1,178,153], back:[182,1,178,153], side:[363,1,144,153], shield:[1,158,150,204], news:[156,158,354,204],
      cap:[1,368,94,94], plain:[100,370,8,8], collar:[294,366,216,90,120], edge:[0,466,SIZE,16], edge2:[0,484,SIZE,27] };
    const css = c => '#'+c.toString(16).padStart(6,'0');

    // ----- 模様 -----
    const map = tex(SIZE,SIZE,c => {
      c.fillStyle = '#fff'; c.fillRect(0,0,SIZE,SIZE);
      function at(name, draw) {
        const [x,y,w,h,k = PX] = R[name];
        c.save(); c.beginPath(); c.rect(x-1,y-1,w+2,h+2); c.clip(); c.translate(x,y); c.scale(k,k); draw(w/k,h/k); c.restore();
      }
      const poly = pts => { c.beginPath(); pts.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y)); c.closePath(); };
      function board(w,h,color = css(kraft)) {
        c.fillStyle = color; c.fillRect(-.1,-.1,w+.2,h+.2);
        c.fillStyle = 'rgba(255,226,170,.28)'; c.fillRect(0,0,w,.05);
        c.fillStyle = 'rgba(92,52,24,.2)'; c.fillRect(0,h-.13,w,.13);
        c.strokeStyle = 'rgba(110,66,34,.5)'; c.lineWidth = .014;
        for (const [x,y,l,a] of [[.1,.32,.15,.5],[w-.25,h-.4,.2,-.4],[w*.45,.17,.13,.1]]) { c.beginPath(); c.moveTo(x,y); c.lineTo(x+l,y+l*a); c.stroke(); }
      }
      function tape(x,y,w,h,color = css(tapeC)) {
        c.fillStyle = color; c.strokeStyle = css(line); c.lineWidth = .02;
        c.beginPath(); c.moveTo(x,y); c.lineTo(x+w,y);
        for (let i=0; i<=6; i++) c.lineTo(x+w-i*w/6,y+h-(i%2)*.045);
        c.closePath(); c.fill(); c.stroke();
      }
      // 引っこしの箱の絵：上むきの矢印・コップ・かさ
      function arrows(x,y,s) {
        for (const k of [0,.62]) { poly([[.25,0],[.5,.3],[.34,.3],[.34,.82],[.16,.82],[.16,.3],[0,.3]].map(([a,b]) => [x+(a+k)*s,y+b*s])); c.fill(); }
        c.fillRect(x,y+.92*s,1.12*s,.1*s);
      }
      function glass(x,y,s) {
        poly([[0,0],[.62,0],[.54,.46],[.36,.56],[.36,.86],[.56,.93],[.56,1.02],[.06,1.02],[.06,.93],[.26,.86],[.26,.56],[.08,.46]].map(([a,b]) => [x+a*s,y+b*s])); c.fill();
      }
      function umbrella(x,y,s) {
        c.beginPath(); c.arc(x+.45*s,y+.45*s,.45*s,PI,0); c.closePath(); c.fill();
        c.lineWidth = .09*s; c.strokeStyle = c.fillStyle; c.beginPath(); c.moveTo(x+.45*s,y+.4*s); c.lineTo(x+.45*s,y+.88*s); c.arc(x+.57*s,y+.88*s,.12*s,PI,0,true); c.stroke();
      }
      at('front',(w,h) => {
        board(w,h); c.fillStyle = '#4a3350';
        arrows(.13,h-.5,.32); glass(.62,h-.5,.32); umbrella(.95,h-.5,.32);
        c.lineWidth = .025; c.strokeStyle = '#4a3350'; c.strokeRect(.07,h-.57,1.27,.46);
        tape(w/2-.12,-.02,.24,.38);
      });
      at('side',(w,h) => {
        board(w,h,css(0xc99358));
        c.fillStyle = css(dark); c.beginPath(); c.arc(w/2-.17,.42,.1,PI/2,PI*1.5); c.arc(w/2+.17,.42,.1,-PI/2,PI/2); c.fill();
        c.fillStyle = '#4a3350'; arrows(.12,h-.52,.34);
        c.fillStyle = css(tapeC); c.strokeStyle = css(line); c.lineWidth = .02;
      });
      // 背中：「あけぐち」。歯の形の切りとり線と、赤い下むきの三角。
      at('back',(w,h) => {
        board(w,h);
        const x = w/2, half = .27;
        c.fillStyle = css(pale); c.fillRect(x-half,0,2*half,1.02);
        c.strokeStyle = css(dark); c.lineWidth = .03; c.lineJoin = 'miter';
        for (const s of sides) { c.beginPath(); for (let i=0; i<=10; i++) c.lineTo(x+s*(half+(i%2 ? .05 : 0)),i*.102); c.stroke(); }
        c.beginPath(); c.arc(x,1.02,half,0,PI); c.fill(); c.stroke();
        c.fillStyle = css(red);
        for (const y of [.5,.71,.92]) { poly([[x-.16,y],[x+.16,y],[x,y+.16]]); c.fill(); }
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(x,.34); c.scale(.01,.01); c.font = '900 13px '+FONT; c.fillText('あけぐち',0,0,50); c.restore();
      });
      // えりの外がわ（うしろから見える）：筆で書いた「大将」
      at('collar',(w,h) => {
        c.fillStyle = css(kraft); c.fillRect(-.1,-.1,w+.2,h+.2);
        c.fillStyle = '#33263f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.translate(w/2,.35); c.scale(.01,.01); c.font = '900 56px '+FONT;
        c.fillText('大',-31,2); c.fillText('将',31,2);
      });
      at('shield',(w,h) => {
        c.fillStyle = css(pale); c.fillRect(-.1,-.1,w+.2,h+.2);
        c.fillStyle = 'rgba(92,52,24,.16)'; c.fillRect(0,h-.3,w,.3);
        c.strokeStyle = 'rgba(110,66,34,.45)'; c.lineWidth = .016;
        for (const [x,y,a,b] of [[.2,.5,.42,.42],[1.2,1.62,1.36,1.5],[.22,1.45,.36,1.6],[1.18,.4,1.3,.52]]) { c.beginPath(); c.moveTo(x,y); c.lineTo(a,b); c.stroke(); }
      });
      // 新聞：たて書きの記事・黒い見出し・写真のわく
      at('news',(w,h) => {
        c.fillStyle = '#d8d0ba'; c.fillRect(-.1,-.1,w+.2,h+.2);
        const rnd = random(77);
        c.fillStyle = '#7b7468';
        for (let col=0; col<Math.floor(w/.13); col++) for (let row=0; row<4; row++) {
          const x = .04+col*.13, y0 = .05+row*.5, len = rnd()<.25 ? .22 : .42;
          for (let y=y0; y<y0+len; y+=.056) if (rnd()>.07) { c.fillRect(x+.01*rnd(),y,.066,.018); c.fillRect(x+.02+.02*rnd(),y+.012,.02,.03); c.fillRect(x+.008,y+.03,.05+.02*rnd(),.012); }
        }
        c.fillStyle = '#9b9384'; for (let row=1; row<4; row++) c.fillRect(0,row*.5,w,.012);
        function headline(text,x,y,s,box) {
          c.save(); c.translate(x,y); c.scale(.01,.01);
          c.fillStyle = box ? '#302b3a' : '#d8d0ba'; c.fillRect(-s*58,-s*58,s*116,s*104*text.length+s*12);
          c.fillStyle = box ? '#efe8d4' : '#302b3a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 '+Math.round(s*100)+'px '+FONT;
          [...text].forEach((t,i) => c.fillText(t,0,i*s*104)); c.restore();
        }
        headline('大将',.36,.36,.5,true); headline('号外',1.5,.34,.42); headline('強いぞ',2.72,.32,.44,true);
        c.fillStyle = '#a39b8b'; c.fillRect(1.9,.9,.62,.5); c.fillStyle = '#5d5666'; c.beginPath(); c.arc(2.2,1.14,.13,0,2*PI); c.fill(); c.fillRect(2.05,1.22,.3,.18);
        c.strokeStyle = '#5d5666'; c.lineWidth = .02; c.strokeRect(1.9,.9,.62,.5);
      });
      // びんの王冠の表：丸に「大」（筆の形で描く。字体に左右されない）
      at('cap',(w,h) => {
        c.fillStyle = css(accent); c.fillRect(-.1,-.1,w+.2,h+.2);
        c.translate(w/2,h/2); c.scale(.47,.47);
        c.fillStyle = '#fff1cf'; c.beginPath(); c.arc(0,0,.83,0,2*PI); c.fill();
        c.fillStyle = css(accent); c.beginPath(); c.arc(0,0,.72,0,2*PI); c.fill();
        c.fillStyle = '#fff1cf';
        poly([[-.56,-.24],[-.5,-.34],[.5,-.3],[.58,-.2],[.5,-.13],[-.5,-.12]]); c.fill();
        poly([[-.09,-.62],[.1,-.6],[.1,-.2],[.02,.14],[-.2,.42],[-.5,.6],[-.56,.52],[-.3,.3],[-.13,.02],[-.09,-.24]]); c.fill();
        c.save(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = .07; c.lineCap = 'round'; c.beginPath(); c.arc(0,0,.94,-2.5,-1.75); c.stroke(); c.restore();
        poly([[.02,-.14],[.12,-.1],[.24,.18],[.44,.38],[.62,.46],[.5,.6],[.3,.52],[.1,.26],[-.02,.02]]); c.fill();
      });
      // 段ボールの切り口：うすい紙2枚の間に波。edge2 は2枚重ね。
      function flute(y,h) {
        c.fillStyle = '#8a5a34'; c.fillRect(0,y,SIZE,h);
        c.strokeStyle = '#e8bd85'; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath();
        for (let i=-1; i<=65; i++) c.lineTo(i*8,i%2 ? y+3 : y+h-3);
        c.stroke(); c.fillStyle = '#e2b47c'; c.fillRect(0,y,SIZE,2.5); c.fillRect(0,y+h-2.5,SIZE,2.5);
      }
      flute(R.edge[1],16); flute(R.edge2[1],14); flute(R.edge2[1]+13,14);
    },[1,1]);
    const mat = toonMat(0xffffff,{ map, vcol:true, shade:0xb39aa4 });

    // ----- 形の道具 -----
    const U = (name,x,y) => { const [a,b,w,h,k = PX] = R[name]; return [(a+Math.min(w,Math.max(0,x*k)))/SIZE, 1-(b+Math.min(h,Math.max(0,y*k)))/SIZE]; };
    const [pu,pv] = U('plain',.04,.04), { dress,box,sheet,decal,ring,put,merge,rect } = shapeKit(G,mat,line,[pu,pv]);
    // 段ボールの板。+z が表。まわりの切り口には波の模様。print は [模様,左,上]（m）。
    function board(points, depth, { color = kraft, back = deep, print, ply = 1, side } = {}) {
      const strip = ply>1 ? R.edge2 : R.edge;
      return dress(cut(T,points,depth),(a,b) => b[2]>0 ? color : back,(a,b) => {
        if (Math.abs(b[2])>.5) return b[2]>0 && print ? U(print[0],a[0]-print[1],print[2]-a[1]) : null;
        return [(a[1]*b[0]-a[0]*b[1])/(32*S.pitch), 1-(strip[1]+.5+(strip[3]-1)*(.5-a[2]/depth))/SIZE, side];
      });
    }
    function tape(w,h,color = tapeC, flat = false) {
      const p = [];
      for (let i=0; i<=5; i++) p.push([-w/2+w*i/5,-h/2+(i%2 && !flat ? .035 : 0)]);
      for (let i=5; i>=0; i--) p.push([-w/2+w*i/5,h/2-(i%2 ? .035 : 0)]);
      return decal(p,color);
    }
    const model = new T.Group(), body = new T.Group();
    model.name = 'taisho'; body.name = 'taisho-body'; model.add(body);

    // ----- 足：ペンギンの足の形に切った板を2枚重ね -----
    const toes = [[-.23,-.4],[.23,-.4],[.35,.34],[.21,.3],[.12,.47],[0,.34],[-.12,.47],[-.21,.3],[-.35,.34]];
    for (const s of sides) merge(model,'foot'+s,[
      put(board(toes,.17,{ ply:2, color:deep, back:pale }),0,.085,0,PI/2), box(.36,.4,.34,kraft).translate(0,.35,-.1),
      put(tape(.37,.13),0,.33,.075),
    ],s*.47,0,.05);

    // ----- 体の箱 -----
    const top = S.foot+S.h, wide = S.w/2, long = S.d/2;
    const carton = dress(new T.BoxGeometry(S.w,S.h,S.d),(a,b) => b[1]>0 ? dark : deep,(a,b) => {
      const y = S.h/2-a[1];
      if (b[2]>.5) return U('front',a[0]+wide,y);
      if (b[2]<-.5) return U('back',wide-a[0],y);
      if (Math.abs(b[0])>.5) return U('side',b[0]>0 ? long-a[2] : a[2]+long,y);
    });
    const tail = new T.ConeGeometry(.23,.56,4).rotateY(PI/4).scale(1.1,1,.6);
    const trunk = merge(body,'trunk',[put(carton,0,S.foot+S.h/2,0),
      put(dress(tail,kraft),0,S.foot+.09,-long-.2,-1.95),
      // 背中の引っぱるつまみ（赤）
      put(board([[-.17,-.04],[.17,-.04],[.17,.12],[.1,.2],[-.1,.2],[-.17,.12]],.05,{ color:red, back:red }),0,top-.2,-long-.075,.35,PI),
      ...sides.map(s => [put(tape(.24,.24,tapeC,true),s*(wide-.24),S.foot+.13,long+.002), put(tape(.24,.24,tapeC,true),s*(wide-.24),S.foot+.13,-long-.002,0,PI)]),
    ]);
    trunk.castShadow = true;

    // ----- ふた4枚。付け根が原点で、まっすぐ上（+y）が 0 度 -----
    const L = S.flap, flapOf = (w,t = .07) => [[-w/2,0],[w/2,0],[w/2-.03,L],[-w/2+.03,L]];
    function hinge(name, list, x, z, yaw, open) {
      const g = new T.Group();
      g.name = 'flap-'+name; g.position.set(x,top,z); g.rotation.set(open,yaw,0,'YXZ'); body.add(g);
      merge(g,'lid-'+name,list);
      return g;
    }
    // 表（+z）は箱の外がわ。開くと内がわ（-z）が上や前を向くので、飾りは内がわにつける。
    const star = Array.from({ length:10 },(_,i) => { const r = i%2 ? .075 : .17, a = i*PI/5; return [r*Math.sin(a),r*Math.cos(a)]; });
    const button = [decal(ring(.13,.13),gold), decal(ring(.085,.085,10),0xf6d084,0xa8742c,.012).map(g => g.translate(0,0,.008)),
      ...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b]) => dress(sheet(ring(.018,.018,6),.03).translate(a*.034,b*.034,0),dark))];
    const ribbon = decal([[-.075,.26],[.075,.26],[.075,0],[-.075,0]],accent);
    const inside = list => put(list.flat(),0,0,-.036,0,PI,PI);   // 内がわ・上下さかさ（たれたときに正しい向き）
    hinge('front',[board(flapOf(S.w),.07,{ color:kraft, back:pale }),
      inside([put(tape(.26,.2),-.72,-.05,0), put(tape(.26,.2),.72,-.05,0),
        put(ribbon,-.45,-.36,0), put(button.flat(),-.45,-.4,.012), put(ribbon,-.11,-.36,0), put(decal(star,gold,0x8a5a24),-.11,-.42,.012)])],
      0,long+.005,0,S.out.front);
    hinge('back',[board(flapOf(S.w),.07,{ back:deep, print:['collar',-.9,.75] }), ...sides.map(s => put(tape(.16,.24,tapeC,true),s*.78,.12,.036))],0,-long,PI,S.out.back);
    for (const s of sides) {
      // 肩当て：ふたの先に、短い板を2段つなぐ。糸のかわりに緑のテープ。
      const lame = (y,z,a,w) => [put(board([[-w/2,0],[w/2,0],[w/2-.05,.34],[-w/2+.05,.34]],.12,{ ply:2, color:deep, back:pale }),0,y,z,a),
        ...[-.42,0,.42].map(x => put(decal([[-.055,.03],[.055,.03],[.055,.31],[-.055,.31]],accent,lace),x*w,y+.064*Math.sin(a),z-.064*Math.cos(a),PI+a,0,PI))];
      const g = hinge('side'+s,[board(flapOf(S.d),.07,{ color:deep, back:pale }),
        ...[-.42,0,.42].map(x => put(decal([[-.055,.42],[.055,.42],[.055,.69],[-.055,.69]],accent,lace),x*S.d,0,-.036,0,PI,0)),
        inside([put(tape(.24,.3),0,-.02,0)])],s*wide,0,s*PI/2,S.out.side);
      merge(g,'sode'+s,[lame(L-.03,.05,.62,1.42),lame(L+.2,.25,1.0,1.3)]);
    }

    // ----- 頭：小さい箱に、怒った目・くちばし・ひげ -----
    const HW = .56, HH = .47, HD = .5, head = new T.Group();
    head.name = 'head'; head.position.set(0,top+.45,.06); body.add(head);
    const face = HD+.002, brow = [[-.05,-.1],[.1,-.05],[.42,.08],[.47,.16],[.28,.16],[-.05,.05]];
    const whisker = [[0,.05],[.12,.09],[.26,.05],[.38,.06],[.5,.17],[.6,.33],[.6,.12],[.5,-.05],[.35,-.14],[.17,-.13],[0,-.05]];
    const flip = p => p.map(([x,y]) => [-x,y]);
    merge(head,'face',[dress(new T.BoxGeometry(HW*2,HH*2,HD*2),(a,b) => b[1]<-.5 ? deep : Math.abs(b[2])>.5 ? 0xdca86c : kraft),
      put(tape(.24,.4),0,.3,-HD-.002,0,PI), put(tape(.22,.36),HW+.002,.2,.05,0,PI/2), put(tape(.22,.36),-HW-.002,.2,.05,0,-PI/2),
      ...sides.map(s => [put([dress(sheet(ring(.108,.15),.012),0x24191b),dress(sheet(ring(.036,.045,10),.02).translate(-.035,.055,0),0xfff5da)],s*.31,.04,face),
        put(board(s>0 ? brow : flip(brow),.1,{ color:0x3d2a24, back:0x3d2a24, side:0x6b5146 }),s*.1,.145,face+.085)]),
      // ほおの傷（ばんそうこう）
      put(tape(.09,.26),.45,-.2,face,0,0,.8), put(tape(.09,.26).map(g => g.translate(0,0,.008)),.45,-.2,face,0,0,-.8),
    ]).castShadow = true;
    merge(head,'beak',[put(dress(new T.ConeGeometry(.22,.46,4).rotateY(PI/4).scale(1.1,1,.85),(a,b) => b[2]>0 ? 0xb8662c : 0xdd8a3c),0,-.13,face+.2,PI/2+.16),
      put(board(whisker,.1,{ color:0x4a3226, back:ink, side:0x6b5146 }),0,-.27,face+.085), put(board(flip(whisker),.1,{ color:0x4a3226, back:ink, side:0x6b5146 }),0,-.27,face+.085)]);

    // ----- 新聞紙のかぶと。平らな面と折り目だけ -----
    function paper(faces, k = 1) {
      const pos = [], uv = [], col = [], c = new T.Color();
      for (const [pts,ox,oy,shade = 1,turn = 0] of faces) {
        const v = pts.map(p => new T.Vector3(...p)), ex = v[1].clone().sub(v[0]).normalize(), n = ex.clone().cross(v[2].clone().sub(v[0])).normalize(), ey = n.clone().cross(ex);
        for (let i=1; i<v.length-1; i++) for (const p of [v[0],v[i],v[i+1]]) {
          const d = p.clone().sub(v[0]), a = d.dot(ex), b = d.dot(ey), q = Math.cos(turn), r = Math.sin(turn);
          pos.push(p.x,p.y,p.z);
          if (ox===null) { uv.push(pu,pv); c.set(shade); } else { uv.push(...U('news',ox+k*(a*q-b*r),oy-k*(a*r+b*q))); c.setScalar(shade); }
          col.push(c.r,c.g,c.b);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); g.setAttribute('tcol',new T.Float32BufferAttribute(col,3));
      g.computeVertexNormals();
      return g;
    }
    const A = [0,1.02,-.04], rim = [[1.12,-.1,0],[.6,0,.62],[-.6,0,.62],[-1.12,-.1,0],[-.6,0,-.62],[.6,0,-.62]];
    const lerp = (a,b,k) => a.map((v,i) => v+(b[i]-v)*k), push = (p,k) => [p[0]*k,p[1],p[2]*k];
    const hull = [], offs = [[2.3,1.6],[.1,1.7],[1.1,1.75],[2.1,1.7],[.3,1.75],[1.2,1.7]];
    for (let i=0; i<6; i++) {
      const j = (i+1)%6, a = rim[j], b = rim[i], [ox,oy] = offs[i];
      hull.push([[a,b,A],ox,oy,i%2 ? 1 : .93]);
      // 折り返しのつば。上のふちを少しうかせて、段を見せる。
      const a0 = push(a,1.05), b0 = push(b,1.05), a1 = push(lerp(a,A,.25),1.12), b1 = push(lerp(b,A,.25),1.12), a2 = lerp(a,A,.25), b2 = lerp(b,A,.25);
      a0[1] -= .05; b0[1] -= .05;
      hull.push([[a0,b0,b1,a1],.1+.5*i,1.05,1.05],[[a1,b1,b2,a2],null,0,0xf2ecd8],[[b0,a0,push(a,.9),push(b,.9)],null,0,0x8d8574]);
    }
    // 前に折り上げた三角
    const F = (x,y,z) => [x,y,z];
    hull.push([[F(-.52,.2,.62),F(.52,.2,.62),F(0,.86,.2)],2.4,.8,1.03]);
    // 鍬形（くわがた）：折り目で2つの面に分かれる、大きな角。
    const horn = s => {
      const p = [F(s*.02,.06,.72),F(s*.34,.04,.7),F(s*.84,.42,.52),F(s*1.16,1.26,.2),F(s*.6,.7,.36),F(s*.1,.42,.54)], mid = F(s*.48,.4,.66), back = p.map(([x,y,z]) => F(x*.99,y,z-.07));
      const out = [], order = s>0 ? q => q : q => q.slice().reverse();
      const lower = [[p[0],p[1],mid],[p[1],p[2],mid],[p[2],p[3],mid]], upper = [[p[3],p[4],mid],[p[4],p[5],mid],[p[5],p[0],mid]];
      for (const t of lower) out.push([order(t),null,0,lace]);
      for (const t of upper) out.push([order(t),null,0,accent]);
      for (let i=0; i<6; i++) { const j = (i+1)%6; out.push([order([p[j],p[i],back[i],back[j]]),null,0,0xe9e2cd]); }
      out.push([order([...back].reverse()),null,0,0xd8d0ba]);
      return out;
    };
    const kabuto = merge(head,'kabuto',[paper(hull),paper(horn(1)),paper(horn(-1)),
      put(dress(new T.CylinderGeometry(.2,.2,.08,14).rotateX(PI/2),0xb9822f),0,.2,.7,-.2), put(decal(ring(.165,.165),gold,0x8a5a24,.02),0,.208,.74,-.2),
      ...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b]) => put(dress(sheet(ring(.032,.032,6),.02),dark),a*.06,.208+b*.06,.745-b*.012,-.2))],0,.36,-.02);
    kabuto.castShadow = true;

    // ----- ヒレ（2枚重ねの板） -----
    const fin = [[-.2,.12],[-.1,.22],[.1,.22],[.2,.12],[.27,-.6],[.13,-.96],[-.13,-.96],[-.27,-.6]];
    for (const s of sides) {
      const g = new T.Group();
      g.name = 'arm'+s; g.position.set(s*(wide+.05),top-.42,.06); body.add(g);
      merge(g,'fin'+s,[put(board(fin,.17,{ ply:2, color:kraft, back:kraft }),0,0,0,0,PI/2),
        box(.2,.15,.51,tapeC).translate(0,-.42,0)]);
    }

    // ----- 盾：大きい板2枚に、びんの王冠を打ちつけた -----
    const plate = [[-.56,1.06],[.56,1.06],[.77,.84],[.77,-.6],[.42,-1.06],[-.42,-1.06],[-.77,-.6],[-.77,.84]];
    const shield = new T.Group(); shield.name = 'shield'; body.add(shield);
    const cap = [], M = 42, cy = .12;
    for (let i=0; i<M; i++) {
      const a = i*2*PI/M, b = (i+1)*2*PI/M, ra = i%2 ? .6 : .53, rb = i%2 ? .53 : .6, f = .485;
      const p = [[ra*Math.cos(a),ra*Math.sin(a),.12],[rb*Math.cos(b),rb*Math.sin(b),.12],[f*Math.cos(b),f*Math.sin(b),.29],[f*Math.cos(a),f*Math.sin(a),.29]];
      cap.push([p,null,0,i%2 ? accent : lace]);
    }
    const disc = dress(new T.CircleGeometry(.485,28).translate(0,0,.29),accent,a => U('cap',a[0]*.96+.47,.47-a[1]*.96));
    const strap = (x,y,r,l) => put(tape(.2,l),x,y,.094,0,0,r);
    merge(shield,'plate',[board(plate,.13,{ ply:2, color:kraft, back:deep }),
      put(board(plate.map(([x,y]) => [x*.84,y*.88]),.05,{ color:pale, print:['shield',-.75,1.02] }),0,0,.066),
      ...sides.map(s => [strap(s*.45,.64,-s*.66,.6),strap(s*.44,-.42,s*.66,.62)]),
      put([paper(cap),disc],0,cy,-.03),
      // うら：持ち手と、横の当て板
      put(board(rect(1.3,.2),.06,{ color:kraft }),0,.55,-.09,0,PI), put(board(rect(1.1,.2),.06,{ color:kraft }),0,-.5,-.09,0,PI),
      ...sides.map(s => put(tape(.16,.34),s*.45,.55,-.125,0,PI)), box(.13,.75,.07,tapeC).translate(0,.02,-.17),
    ]).castShadow = true;

    // ----- 軍配：木の棒を通した、ひょうたん形の板 -----
    const fan = new T.Group(); fan.name = 'fan'; body.add(fan);
    const half = [[.07,.3],[.34,.33],[.52,.52],[.52,.74],[.36,.93],[.46,1.08],[.46,1.28],[.28,1.46],[.08,1.52]];
    const leaf = [...half,...flip(half).reverse()];
    const sun = side => put(decal(ring(.24,.24,18),0xfff1cf,accent,.05),0,.68,side*.046,0,side>0 ? 0 : PI);
    merge(fan,'leaf',[board(leaf,.09,{ color:0x3a3350, back:0x3a3350 }), sun(1), sun(-1),
      dress(new T.CylinderGeometry(.055,.055,2.2,6),wood).translate(0,.62,0),
      dress(new T.CylinderGeometry(.075,.075,.5,8),accent).translate(0,-.12,0), dress(new T.CylinderGeometry(.1,.1,.08,8),gold).translate(0,-.42,0)]);

    // ----- 動かすしくみ。pose(p) に、立ち姿（REST）から変えた数字を渡す -----
    const find = name => model.getObjectByName(name), right = find('arm-1'), left = find('arm1'), kabu = find('kabuto'), feet = sides.map(s => [s,find('foot'+s)]);
    // 軍配は右手につける。rest は立てて持つ向き、along は腕の先へのばした向き。
    const wrist = new T.Group(); wrist.position.set(0,-.86,0); right.add(wrist); wrist.add(fan);
    const restQ = new T.Quaternion().setFromEuler(new T.Euler(-.5,.75,-.62,'ZXY')).invert().multiply(new T.Quaternion().setFromEuler(new T.Euler(.16,.3,.3)));
    const alongQ = new T.Quaternion().setFromEuler(new T.Euler(PI-.25,0,0));
    // 背中があいたしるし：あけぐちの矢印が、上から順に水色に光る。
    const glow = new T.MeshBasicMaterial({ color:0x8ff6ff }), arrows = [.5,.71,.92].map((y,i) =>
      part(G,body,'open'+i,sheet([[-.21,.03],[0,-.2],[.21,.03]],0).rotateY(PI),glow,0,top-y,-long-.02));
    const spin = dizzyStars(G,head,1.25);
    const lane = laneMark(G,model,S.rush.width,S.rush.len+3.2,.9);
    model.REST = { pitch:0, roll:0, twist:0, lift:0, long:1, guard:0, push:0, up:0, tilt:0, armX:-.5, armY:.75, armZ:-.62, wrist:0, sink:0, nod:0, look:0, hat:0, stride:0, back:0, scrape:0, tall:1 };
    let closed = false;
    model.pose = (p, phase = 0, t = 0, weak = false, dizzy = false, tell = 0) => {
      const g = p.guard, mix = (a,b) => a+(b-a)*g;
      body.rotation.set(p.pitch,p.twist,p.roll,'YXZ'); body.position.set(0,p.lift-(closed ? S.foot*p.tall : 0),0);
      const fat = 1+(1-p.tall)*.45; body.scale.set((1+(1-p.long)*.35)*fat,(1+(1-p.long)*.3)*p.tall,p.long*fat);
      shield.position.set(mix(1.0,.12),mix(1.2,1.3)+p.up,mix(1.12,1.28)+p.push); shield.rotation.set(-.03+p.tilt,mix(.42,.04),mix(-.05,0));
      left.rotation.set(mix(-.95,-1.25)-.5*p.up,-.75,mix(.42,.1),'ZXY');
      right.rotation.set(p.armX,p.armY,p.armZ,'ZXY'); wrist.quaternion.copy(restQ).slerp(alongQ,Math.max(0,Math.min(1,p.wrist)));
      head.position.y = top+.45-p.sink; head.rotation.set(p.nod,p.look,0);
      kabu.position.set(0,.36-.2*p.hat,-.02+.1*p.hat); kabu.rotation.set(.3*p.hat,0,-.09*p.hat);
      for (const [s,f] of feet) {
        const a = Math.sin(phase)*s, b = Math.max(0,Math.cos(phase)*s);
        f.position.set(s*.47,.2*b*p.stride,.05-p.back+.42*a*p.stride-(s<0 ? p.scrape : 0)); f.rotation.x = -.35*b*p.stride;
      }
      arrows.forEach((m,i) => { m.visible = weak; m.scale.setScalar(weak && Math.floor(t*7)%3===i ? 1.35 : .85); });
      spin.visible = dizzy; spin.rotation.y = t*4;
      lane.show(tell);
    };
    model.stand = (guard = 0) => model.pose({ ...model.REST, guard });
    // 箱の形。閉じたふたは1枚の別の形（中の飾りが外へ出ないように、開いたふたと入れかえる）。
    const cover = box(S.w+.02,.07,S.d+.02,kraft).translate(0,top+.035,0), seam = [[-wide,-.012],[wide,-.012],[wide,.012],[-wide,.012]];
    const lid = merge(body,'cover',[cover, put(dress(sheet(seam,0),line),0,top+.073,0,-PI/2), put(tape(.34,S.w+.04,tapeC),0,top+.076,0,-PI/2,PI/2),
      ...sides.map(s => put(tape(.34,.3).map(g => g.translate(0,-.12,0)),s*(wide+.016),top+.05,0,0,s*PI/2))]);
    lid.visible = false; lid.castShadow = true;
    model.shut = on => {
      closed = on;
      for (const n of ['head','arm1','arm-1','shield','flap-front','flap-back','flap-side1','flap-side-1']) model.getObjectByName(n).visible = !on;
      for (const s of sides) model.getObjectByName('foot'+s).visible = !on;
      lid.visible = on; body.position.y = on ? -S.foot : 0; body.scale.set(1,1,1);
    };
    model.stand();
    return model;
  }

  // ダンボール大将の戦い方（タンスの上と、ためしの部屋）。前からの攻撃は盾で防ぎ、横とうしろは当たる。
  // 離れていれば突進か箱プレス、くっつかれたら ぐるぐるあおぎ。体力が半分で箱かくれんぼ、そのあとは2回続けて攻撃する。
  // o：{ x, z, y, yaw, on(位置) 始める場所か, soldier はずれの箱から出る兵の原型, rand, onDie }。片づけは e.data.clear()。
  function addTaisho(G, model, o) {
    const S = TAISHO, C = S.rush, W = S.sweep, B = S.press, H = S.hide, rand = o.rand || Math.random, mobs = [], X = { ...model.REST }, V = {}, p = { ...model.REST };
    for (const k in X) V[k] = 0;
    let act = 'ready', t = 0, len = 1, phase = 0, dust = 0, fx = 0, fz = 0, stiff = 150, dizzy = false, told = false, kick = 0;
    let last = '', same = 0, chain = 0, hug = 0, hid = false, ox = 0, oy = 0, oz = 0, tx = 0, ty = 0, tz = 0, hits = false, boxes = [], swap = null, turn = 0, side = [1,0];
    const { clamp } = G.util, wave = (u,a,b) => u>a && u<b ? Math.sin(PI*(u-a)/(b-a)) : 0;
    const e = G.enemy.add({ name:'ダンボール大将', x:o.x, z:o.z, y:o.y || 0, yaw:o.yaw || 0, r:S.r, h:S.tall, hp:S.hp, weight:12, armor:true, pose:false, mesh:model,
      update:think, onHit, onDie() { e.pose = true; model.rotation.y = 0; model.shut(false); model.pose({ ...X, guard:.2 },phase,0); clear(true); o.onDie?.(e); } });
    model.visible = true; model.rotation.y = 0; model.shut(false);
    const mark = discMark(G,'taisho-mark'), aim = mark.aim;
    // 立てる所か（体の下の4すみまで、今の床と同じ高さ）。
    const floorOk = (x,z,y) => [[0,0],[1,0],[-1,0],[0,1],[0,-1]].every(([a,b]) => Math.abs(G.col.groundAt(x+a*S.r,z+b*S.r,y+.5)-y)<.6);
    // 今いる所から (x,z) へ向かって、立てるいちばん遠い所。
    const reach = (x,z,y,x0 = e.pos.x,z0 = e.pos.z) => { for (let k=1; k>.05; k-=.1) { const a = x0+(x-x0)*k, b = z0+(z-z0)*k; if (floorOk(a,b,y)) return [a,b]; } return [x0,z0]; };
    // 片づけ：箱・予告・よんだ兵。all でなければ兵は残す。
    function clear(all) {
      mark.hide(); for (const b of boxes) b.remove(); boxes = [];
      if (all) for (const m of mobs.splice(0)) if (m.alive) { if (e.alive) m.remove(); else m.damage(999,G.player); }
    }
    const go = (name,time) => { act = name; t = len = time; dust = 0; e.state = /raise|point|rush|wind|spin|squat|air/.test(name) ? 'attack' : 'idle'; e.data.act = name; };
    // つぎの攻撃をえらぶ（同じ技は2回まで続く。くっつかれ続けても、3回目は箱プレス）。e.data.next はテスト用。
    const pick = (near, short) => {
      const want = e.data.next; e.data.next = null;
      let name = want || (near && !(last==='sweep' && same>=2) ? 'sweep' : near || short || rand()<.5 ? 'press' : 'rush');
      if (!want && !near && !short && name===last && same>=2) name = name==='rush' ? 'press' : 'rush';
      same = name===last ? same+1 : 1; last = name; return name;
    };
    function start(name, quick) {
      G.enemy.tell(e,true); hug = 0; hits = false;
      if (name==='sweep') { go('wind',W.wind); G.fx.sfx('charge',e); }
      else if (name==='press') { model.shut(true); X.tall = .7; go('squat',quick ? B.squat*.7 : B.squat); G.fx.sfx('equip',e); }
      else { go(quick ? 'point' : 'raise',quick ? C.point : C.raise); G.fx.sfx('chargeFull',e); }
    }
    // 2回続ける1回目が終わった：すきを見せずに、もう1つの技へ。
    const more = () => { if (chain<=0) return false; chain--; start(last==='rush' ? 'press' : 'rush',true); last = last==='rush' ? 'press' : 'rush'; same = 1; return true; };
    const near = (a = 0) => ({ x:e.pos.x+Math.sin(e.yaw)*a, y:e.pos.y, z:e.pos.z+Math.cos(e.yaw)*a });
    function onHit(h) {
      if (act==='ready') return false;
      if (act==='hide') { h.dmg = 0; return; }
      if (h.silent) return;
      if (h.front && !h.ub && act!=='daze') { V.push -= 5; V.roll += 1.2*(kick = -kick || 1); return false; }   // 盾がはじく
      if (act==='stick' || act==='daze') { h.dmg *= C.mul; V.lift += 1.2; }
      V.pitch += h.front ? -1.4 : 1.4; V.nod += 3; V.hat += 2;
      G.fx.puff({ x:e.pos.x-Math.sin(e.yaw)*.8, y:e.pos.y+1.3, z:e.pos.z-Math.cos(e.yaw)*.8 },0xd09a5e,5);
    }
    function think(dt, e) {
      const P = G.player, dx = P.pos.x-e.pos.x, dz = P.pos.z-e.pos.z, dist = Math.hypot(dx,dz);
      e.vel.set(0,0,0); t -= dt;
      const u = clamp(1-t/len,0,1), T = G.clock;
      Object.assign(p,model.REST); p.lift = .015*Math.sin(T*2.4); p.nod = .02*Math.sin(T*2.4+1);
      let tell = 0, speed = 0; stiff = 150;
      if (act==='ready') {
        if (P.alive && (!o.on || o.on(P.pos))) go('walk',1.1);
      } else if (act==='walk') {
        p.guard = .9; p.look = .06*Math.sin(T*1.3);
        const before = e.yaw, angle = e.face(P.pos.x,P.pos.z,S.turn,dt);
        if (dist>S.near && angle<1) { speed = S.walk; e.vel.set(dx/dist*speed,0,dz/dist*speed); holdEdge(e,G); }
        const step = Math.min(1,e.vel.length()/2+Math.abs(e.yaw-before)/dt*.4), was = Math.floor(phase/PI-.5);
        phase += dt*(step>.05 ? 7.5 : 0);
        p.stride = .8*step; p.roll = -.07*step*Math.sin(phase+PI/2); p.lift += .06*step*Math.abs(Math.sin(phase)); p.twist = .05*step*Math.sin(phase);
        if (step>.3 && Math.floor(phase/PI-.5)!==was && dist<12) G.fx.sfx('slam',e,.16);
        const level = P.alive && e.ground && Math.abs(P.pos.y-e.pos.y)<3;
        hug = level && dist<W.r-.5 ? hug+dt : 0;
        if (!hid && e.hp<e.max*H.half && e.ground) hideIn();
        else if (e.data.next && t<=0 && level && angle<.2) start(pick());
        else if (hug>W.hug) start(pick(true));
        else if (t<=0 && angle<.2 && level && dist>W.r-.5) { chain = hid ? 1 : 0; start(pick(false,dist<5.5)); }
      } else if (act==='raise') {
        // 軍配を高くふり上げて、のび上がる。
        e.face(P.pos.x,P.pos.z,2.6,dt); tell = .45*u;
        Object.assign(p,{ guard:.6, push:-.12, armX:-2.75, armY:0, armZ:.62, wrist:1, lift:.14, pitch:-.18, roll:.09, twist:-.3, nod:-.14, stride:.01 });
        if (t<=0) { go('point',C.point); G.fx.sfx('swing',e); }
      } else if (act==='point') {
        // 軍配を相手へふり下ろし、身をかがめて足で床をかく。
        if (t>C.lock) e.face(P.pos.x,P.pos.z,2.6,dt);
        const dig = wave(u,.3,.62)+wave(u,.62,.94);
        tell = .45+.55*u; stiff = 260;
        Object.assign(p,{ guard:1, push:-.16, up:.02, tilt:.06, armX:-1.62, armY:.35, armZ:-.3, wrist:.8, lift:-.24, pitch:-.12-.12*u, twist:.18, sink:.14, scrape:-.34+.72*dig, back:-.12 });
        if ((dust -= dt)<=0 && u>.45) { dust = .16; const q = near(-.5); G.fx.puff(q,0xd8b48a,3); }
        if (t<=0) {
          fx = Math.sin(e.yaw); fz = Math.cos(e.yaw);
          go('rush',C.len/C.speed); G.fx.sfx('go',e); G.fx.puff(near(-1),0xd8b48a,10); V.pitch += 3; V.push += 3;
        }
      } else if (act==='rush') {
        stiff = 320; phase += dt*25;
        Object.assign(p,{ guard:1, push:.22, up:.12, tilt:-.27, armX:.95, armY:.5, armZ:-.8, wrist:.45, lift:-.12+.13*Math.abs(Math.sin(phase)), pitch:.4, roll:.06*Math.sin(phase), sink:.2, nod:-.24, stride:1.6, back:.26, long:1.04 });
        speed = C.speed*Math.min(1,.35+(len-t)*7);
        const wall = e.wall && e.wall.x*fx+e.wall.z*fz<-.4;
        G.enemy.strike(e,{ r:e.r+1, arc:120, dmg:C.dmg, kb:C.kb, cd:1.2 });
        if ((dust -= dt)<=0) { dust = .07; G.fx.puff(near(-.9),0xd8b48a,3); G.fx.shake(.05); }
        if (wall) {
          // 壁にぶつかると、箱がつぶれてはね返る。
          go('stick',C.wall); dizzy = true; X.long = .7; V.long = 0; V.pitch = -3; e.kb.set(-fx*5,0,-fz*5);
          G.fx.shake(.3); G.fx.sfx('bash',e); G.fx.sparks(near(1.6),0xefd9ab,14,7); G.fx.puff(near(1.2),0xd09a5e,10); opened(); return draw(dt,0);
        }
        e.vel.set(fx*speed,0,fz*speed);
        if (atEdge(e,G,fx*2.2,fz*2.2)) { e.vel.set(0,0,0); go('skid',C.skid*.6); }
        else if (t<=0) go('skid',chain>0 ? C.skid*.7 : C.skid);
      } else if (act==='skid') {
        // 止まろうとして、足を前に出してのけぞる。
        stiff = 240; speed = C.speed*(1-u)*(1-u*.4);
        Object.assign(p,{ guard:1, push:.12, up:.3, tilt:-.1, armX:-.9, armY:.3, armZ:-1.5, wrist:.3, lift:-.1, pitch:-.32, back:-.62, nod:.14 });
        e.vel.set(fx*speed,0,fz*speed); if (atEdge(e,G,fx,fz)) e.vel.set(0,0,0);
        G.enemy.strike(e,{ r:e.r+.8, arc:100, dmg:C.dmg*.6, kb:C.kb, cd:1.2 });
        if ((dust -= dt)<=0) { dust = .05; G.fx.puff(near(.5),0xd8b48a,4); }
        if (t<=0 && more()) return draw(dt,0);
        if (t<=0) { go('stick',C.stick); V.pitch += 5; G.fx.shake(.22); G.fx.sfx('slam',e); G.fx.sparks(near(1.7),0xefd9ab,10,5); G.fx.puff(near(1.6),0xd8b48a,8); opened(); }
      } else if (act==='stick') {
        // 盾が床に刺さって、つんのめる。3回ひっぱるが、ぬけない。
        const s = len-t, tug = wave(s,.6,.95)+wave(s,1.15,1.5)+wave(s,1.7,2.05)+wave(s,2.4,2.75), w = Math.sin(T*22)*tug;
        stiff = 300; phase += dt*tug*24;
        Object.assign(p,{ guard:1, push:.1+.16*tug, up:.04+.12*tug, tilt:-.42+.4*tug, armX:-1.15-.9*tug, armY:-.35, armZ:-.25+.6*tug, wrist:.2, lift:.02-.12*tug, pitch:.44-.44*tug, roll:.07*w+(dizzy ? .06*Math.sin(T*5) : 0), back:.42-.5*tug, stride:.35*tug, hat:1, nod:.1-.15*tug, look:dizzy ? .3*Math.sin(T*5) : .12*w });
        if (t<=0) { go('pull',C.pull); G.fx.sfx('equip',e); G.fx.puff(near(1.6),0xd8b48a,6); V.pitch -= 4; V.up += 5; dizzy = false; }
      } else if (act==='pull') {
        // ぬけたいきおいでのけぞり、軍配のえでかぶとを上げて構えなおす。
        const k = wave(u,0,.45), hat = wave(u,.3,.9);
        stiff = 170;
        Object.assign(p,{ guard:.9, up:.42*k, push:.05, tilt:-.35*k, pitch:-.2*k, back:-.12*k, armX:-.5-1.7*hat, armY:.75-1.3*hat, armZ:-.62+.55*hat, wrist:.1*hat, hat:u<.55 ? 1 : 0, nod:-.12*hat, twist:.12*k });
        if (t<=0) go('walk',C.rest);
      } else if (act==='wind') {
        // ぐるぐるあおぎ：体をねじって、軍配をうしろへ引く。
        stiff = 200; e.face(P.pos.x,P.pos.z,1.5,dt); aim(e.pos.x,e.pos.y,e.pos.z,W.r,u);
        Object.assign(p,{ guard:.35, armX:-.35, armY:-.5, armZ:-1.35, wrist:1, twist:-.75-.25*u, roll:.12, lift:-.16, sink:.1, pitch:.06, hat:0 });
        if (t<=0) { go('spin',W.spin); G.fx.sfx('swingBig',e); V.lift += 2; }
      } else if (act==='spin') {
        // 軍配を横へのばして、まるごと1回転。
        stiff = 320; turn = -2*PI*(1-(1-u)*(1-u)); model.rotation.y = turn; aim(e.pos.x,e.pos.y,e.pos.z,W.r,1);
        Object.assign(p,{ guard:.35, armX:-.1, armY:0, armZ:-1.6, wrist:1, twist:-.3, roll:-.1, lift:.05, sink:.05 });
        if (!hits && u>.18) { hits = true; G.enemy.area(e.pos,W.r,{ from:e, dmg:W.dmg, kb:W.kb, hgt:W.hgt }); G.fx.shake(.15); }
        if ((dust -= dt)<=0) { dust = .03; const a = e.yaw+turn-PI/2; G.fx.puff({ x:e.pos.x+Math.sin(a)*W.r*.85, y:e.pos.y+.2, z:e.pos.z+Math.cos(a)*W.r*.85 },0xf4ead2,3); }
        if (t<=0) { mark.hide(); model.rotation.y = 0; V.twist -= 4; go('tired',W.rest); }
      } else if (act==='tired') {
        // 回りすぎて、少しふらつく（背中はあかない。横とうしろはいつもどおり当たる）。
        Object.assign(p,{ guard:.5, roll:.12*Math.sin(T*9)*(1-u), look:.25*Math.sin(T*7)*(1-u), armX:-.4, nod:.12*(1-u) });
        if (t<=0) go('walk',C.rest*.7);
      } else if (act==='squat') {
        // 箱プレス：ふたを閉めて、ぐっと縮む。
        stiff = 260; e.face(P.pos.x,P.pos.z,3,dt); p.tall = .62; p.roll = .04*Math.sin(T*40)*u;
        if (t<=0) {
          [ox,oy,oz] = [e.pos.x,e.pos.y,e.pos.z]; [tx,tz] = reach(P.pos.x,P.pos.z,oy); ty = oy;
          e.fly = true; go('air',B.air); X.tall = 1.15; V.tall = 3; G.fx.sfx('jump',e); G.fx.puff(near(),0xd8b48a,12); G.fx.shake(.1);
        }
      } else if (act==='air') {
        // 相手の上へ飛ぶ。最後の lock 秒は、落ちる所が決まっている。
        const left = Math.max(dt,t);
        if (t>B.lock) [tx,tz] = reach(P.pos.x,P.pos.z,oy,ox,oz);
        const q = B.lock*.45, ddx = tx-e.pos.x, ddz = tz-e.pos.z, k = Math.min(1/Math.max(dt,left-q),B.fast/Math.max(.01,Math.hypot(ddx,ddz)));
        e.vel.set(ddx*k,0,ddz*k); if (t<=B.lock) aim(tx = left>q ? tx : e.pos.x,ty,tz = left>q ? tz : e.pos.z,B.r,1-(left-dt)/B.lock); else aim(tx,ty,tz,B.r,.01);
        // 上がって、少し止まって、まっすぐ落ちる。
        const s = left/B.air, y = s>.6 ? B.up*Math.sin((1-s)/.4*PI/2) : left>q ? B.up : B.up*(1-(1-left/q)*(1-left/q));
        e.vy = (oy+y-e.pos.y)/dt; p.pitch = s>.6 ? -.25 : 0; p.roll = left<=q ? 0 : .1*Math.sin(T*14); p.tall = left<=q ? 1.12 : 1; stiff = 260;
        if (t<=0) {
          e.fly = false; e.vy = 0; e.vel.set(0,0,0); e.pos.y = G.col.groundAt(e.pos.x,e.pos.z,oy+.5); mark.hide(); X.tall = .5; V.tall = 0;
          G.enemy.area({ x:e.pos.x, y:oy, z:e.pos.z },B.r,{ from:e, dmg:B.dmg, kb:B.kb, hgt:1.1 });
          G.fx.shake(.35); G.fx.sfx('slam',e); G.fx.sparks(near(),0xefd9ab,14,7);
          for (let i=0; i<8; i++) G.fx.puff({ x:e.pos.x+Math.sin(i*PI/4)*2, y:oy+.1, z:e.pos.z+Math.cos(i*PI/4)*2 },0xd8b48a,3);
          go('land',chain>0 ? .3 : .45);
        }
      } else if (act==='land') {
        stiff = 240; p.tall = u<.4 ? .7 : 1;
        if (t<=0) { popOut(); if (!more()) { go('daze',B.daze); opened(); } }
      } else if (act==='daze') {
        // 箱から出たが、かぶとがずれて前が見えない。盾も下がっていて、どこからでも当たる。
        stiff = 130; phase += dt*5;
        Object.assign(p,{ guard:0, push:-.1, up:-.18, armX:-.2, armY:.3, armZ:-.9, lift:-.05, pitch:.16+.05*Math.sin(T*3), roll:.13*Math.sin(T*4), look:.3*Math.sin(T*3), nod:.16, hat:1, stride:.25, sink:.08 });
        if (t<=0) { dizzy = false; go('pull',C.pull); G.fx.sfx('equip',e); }
      } else if (act==='hideIn') {
        // 箱かくれんぼ：ふたを閉めると、左右に同じ箱がふってくる。
        stiff = 240; p.tall = u<.3 ? .75 : 1; dropBoxes(u);
        if (t<=0) hideOn();
      } else if (act==='hide') { hiding(dt,P); e.iT = .2; return; }
      draw(dt,tell);
    }
    // 箱から出る：ふたが開いて、頭がはねる。
    function popOut() { model.shut(false); X.tall = .75; V.tall = 4; V.lift = 3; X.sink = .5; V.hat = 6; G.fx.sfx('chest',e,.6); G.fx.puff({ x:e.pos.x, y:e.pos.y+2, z:e.pos.z },0xd09a5e,8); }

    // ----- 箱かくれんぼ。本人は空の上へかくして（ロックも外れる）、同じ形の箱3つを動かす -----
    function hideIn() {
      hid = true; chain = 0; e.solid = false; model.shut(true); X.tall = .7; go('hideIn',H.drop); G.fx.sfx('charge',e); G.enemy.tell(e,true);
      const a = Math.atan2(G.player.pos.x-e.pos.x,G.player.pos.z-e.pos.z); e.yaw = a; side = [Math.cos(a),-Math.sin(a)]; oy = e.pos.y;
      // 3つ並べられる所へ、少しずれる（置けなければ間をつめる）。
      let gap = H.gap; const fits = (x,z,g) => [-g,0,g].every(k => floorOk(x+side[0]*k,z+side[1]*k,oy));
      [ox,oz] = [e.pos.x,e.pos.z];
      find: for (; gap>2.6; gap-=.4) for (const k of [0,1,-1,2,-2,3,-3,4,-4]) if (fits(e.pos.x+side[0]*k,e.pos.z+side[1]*k,gap)) { ox += side[0]*k; oz += side[1]*k; break find; }
      for (let i=0; i<3; i++) {
        const mesh = model.clone(); mesh.visible = i!==1;
        const b = G.enemy.add({ name:'箱', x:ox+side[0]*gap*(i-1), z:oz+side[1]*gap*(i-1), y:oy, yaw:a, r:S.r, h:1.7, hp:1e5, weight:1000, armor:true, bar:false, pose:false, map:false, mesh,
          onHit(h) { if (act!=='hide' || swap || h.silent) return false; b.data.hit = true; h.dmg = b.data.real ? H.hit : 1; } });
        b.data.at = i; b.data.real = i===1; b.solid = i!==1; b.iT = 9; boxes.push(b);
      }
    }
    function dropBoxes(u) {
      const k = clamp((u-.25)/.6,0,1), dt = G.clock-(boxes.clock ?? G.clock); boxes.clock = G.clock;
      e.pos.x += (ox-e.pos.x)*Math.min(1,dt*9); e.pos.z += (oz-e.pos.z)*Math.min(1,dt*9);
      for (const b of boxes) if (!b.data.real) { b.mesh.position.y = 7*(1-k*k); b.mesh.visible = k>0; if (k===1 && !b.data.down) { b.data.down = true; b.sq = 1; G.fx.sfx('slam',b,.6); G.fx.puff(b.pos,0xd8b48a,8); G.fx.shake(.12); } }
    }
    function hideOn() {
      // 本人と同じ所の箱を見せて、本人は空の上へ。
      for (const b of boxes) { b.mesh.visible = b.solid = true; b.iT = .2; }
      model.visible = false; e.fly = true; e.vy = 0; e.pos.set(ox,oy+70,oz);
      go('hide',1e9); swap = { n:0, t:-.35, a:null, b:null }; boxes.since = 0;
      G.fx.toast('はこかくれんぼ！ たいしょうは どれだ？');
    }
    const slot = i => boxes.home[i];
    function hiding(dt, P) {
      boxes.home ||= boxes.map(b => b.pos.clone());
      if (swap) {
        for (const b of boxes) b.iT = .2;
        if ((swap.t += dt)<0) return;
        if (!swap.a) {
          // となりどうしか、両はしを入れかえる。はじめの1回は、かならず当たりが動く。
          const i = Math.floor(rand()*3), j = swap.n ? i : boxes.find(b => b.data.real).data.at, k = (j+1+Math.floor(rand()*2))%3, by = n => boxes.find(b => b.data.at===n);
          swap.a = by(j); swap.b = by(k); G.fx.sfx('swing',swap.a,.7);
        }
        const u = clamp(swap.t/H.swap,0,1), v = u*u*(3-2*u);
        // 動かない箱は、横を通る箱に押されてずれないように、その場に置きなおす。
        for (const b of boxes) if (b!==swap.a && b!==swap.b) b.pos.copy(slot(b.data.at));
        for (const [b,c,s] of [[swap.a,swap.b,1],[swap.b,swap.a,-1]]) {
          const p0 = slot(b.data.at), p1 = slot(c.data.at), w = Math.sin(v*PI)*1.7*s;
          b.pos.set(p0.x+(p1.x-p0.x)*v-side[1]*w,oy,p0.z+(p1.z-p0.z)*v+side[0]*w); b.mesh.rotation.z = .1*Math.sin(u*PI)*s;
        }
        if (u===1) {
          [swap.a.data.at,swap.b.data.at] = [swap.b.data.at,swap.a.data.at];
          for (const b of [swap.a,swap.b]) { b.pos.copy(slot(b.data.at)); b.mesh.rotation.z = 0; }
          swap = ++swap.n>=H.swaps ? null : { n:swap.n, t:-.08, a:null, b:null };
          if (!swap) { for (const b of boxes) b.iT = 0; boxes.since = 0; G.fx.sfx('go',e); }
        }
        return;
      }
      const real = boxes.find(b => b.data.real), s = boxes.since += dt;
      // しばらくすると、当たりの箱がくしゃみをして ゆれる。
      real.mesh.rotation.z = s>H.hint && (s-H.hint)%1.6<.4 ? .09*Math.sin(s*45) : 0;
      if (real.data.hit || s>H.pick || !P.alive) return showUp(real,!!real.data.hit);
      for (const b of boxes.slice()) if (b.data.hit) {
        // はずれ：箱がやぶれて、小さい兵が1人出る。
        boxes.splice(boxes.indexOf(b),1); const { x,y,z } = b.pos; b.remove();
        G.fx.puff({ x, y:y+1, z },0xd09a5e,16); G.fx.sparks({ x, y:y+1, z },0xefd9ab,10,6); G.fx.sfx('bash',{ pos:{ x,y,z } });
        if (o.soldier) { const m = addDanboru(G,o.soldier,x,z,rand,mobs,undefined,y); m.yaw = Math.atan2(P.pos.x-x,P.pos.z-z); m.vy = 6; m.ground = false; m.data.cool = 1.2; mobs.push(m); }
        G.fx.toast('はずれ！');
      }
    }
    // 本人が箱から出る。当てられたら目を回し、見つからなければ、そのままあおぐ。
    function showUp(b, found) {
      const { x,z } = b.pos; clear(); swap = null;
      e.fly = false; e.solid = true; e.vy = 0; e.pos.set(x,oy,z); e.iT = 0; e.yaw = Math.atan2(G.player.pos.x-x,G.player.pos.z-z); model.visible = true;
      popOut();
      if (found) { e.hp = Math.max(1,e.hp-H.hit); e.hitT = G.clock; dizzy = true; go('daze',H.daze); G.fx.toast('みつけた！'); G.fx.shake(.25); G.fx.sfx('bash',e); }
      else { G.fx.toast('こっちだ！'); start('sweep'); }
      e.sync(); model.pose(X,phase,G.clock,found,dizzy,0);
    }
    // はじめて背中があいたときだけ、ことばで教える。
    function opened() { if (!told) { told = true; G.fx.toast('うしろが あいた！'); } }
    function draw(dt, tell) {
      spring(X,V,p,dt,k => k==='stride' ? 420 : k==='long' ? 260 : k==='armX' || k==='armZ' ? stiff*1.25 : stiff);
      model.pose(X,phase,G.clock,act==='stick' || act==='daze',dizzy && (act==='stick' || act==='daze'),tell);
    }
    e.data.go = go; e.data.act = act; e.data.clear = () => clear(true); e.data.boxes = () => boxes; e.data.mobs = mobs;
    model.pose(X);
    return e;
  }

  // 番人との戦いの進み方（城の隊長・タンスの大将で共通。2026-12-28）。台に乗ると始まり、離れて reset 秒たつと はじめから。
  // 番人と手下を全部倒すと、かぎへの道が開く。
  // level 台の高さ・inside(p,m) 台の上か・boss() 番人・mobs() 手下・muster() 並べなおす・fight() 戦いの間 毎コマ（まだ終わらせないなら true）・
  // reward(秒) かぎへの道を開く（終わったら true）・say { come, boss, rest, open, after } ことば
  function guardPost(G, { level:H, inside, reset, boss, mobs, muster, fight, reward, say }) {
    let phase = 'away', since = 0, off = 0, now = 0, met = false, shown = false, up = false;
    // 画面の上に番人の体力の棒。目を回している間は「1.5ばい！」（2026-12-31）
    function bar(on) {
      const e = boss(); on = on && !!e && e.alive;
      if (on!==shown) { shown = on; if (on) G.boss.show(e,{ sub:say.sub,marks:[.5] }); else if (!e || G.boss.enemy===e && e.alive) G.boss.hide(); }
      if (shown) G.boss.open(/^(dizzy|daze|stick)$/.test(e.data.act),'1.5ばい！');
    }
    return {
      get phase() { return phase; },
      get open() { return phase==='open'; },
      update(p,exploring) {
        const dt = G.clock-now; now = G.clock;
        if (phase==='away') {
          if (!exploring) return;
          muster(); phase = 'wait';
        }
        const on = p.y>H-1 && inside(p,0), asleep = phase==='wait' || !on || !!FILM?.on;
        // 台の外にいる間は動かさない。下からは番人の影だけを見せ、輪郭線と手下は省く。
        for (const e of [boss(),...mobs()]) { e.data.asleep = asleep; e.data.quiet = asleep && p.y<H-3; e.data.hidden = e.data.quiet && e!==boss(); }
        if (phase==='wait') {
          for (const e of mobs()) e.data.cool = 1.5;
          if (!on || !G.player.ground || !inside(p,1)) return;
          if (!met) { met = true; if (FILM?.guard(boss(),say)) return; } if (FILM?.on) return;   // 紹介のムービーが終わってから戦いが始まる
          phase = 'fight'; off = 0; G.fx.toast(say.come);
        }
        if (phase==='fight') {
          off = on ? 0 : off+dt;
          if (off>reset) { bar(false); muster(); phase = 'wait'; return; }
          bar(off<1.5);
          if (boss().alive) up = true; else if (up) { up = false; G.fx.slow(.25,.45); G.fx.shake(.24); }   // 番人を たおした瞬間は、一瞬ゆっくり
          const busy = fight();
          for (const e of mobs()) if (e.alive && e.pos.y<H-1.5) e.damage(e.hp,G.player);
          if (boss().alive || busy || mobs().some(e => e.alive)) return on ? boss().alive ? say.boss : say.rest : undefined;
          phase = 'reward'; since = G.clock;
          G.fx.sfx('equip',G.player);
          G.fx.toast(say.open);
        }
        if (phase==='reward') {
          if (reward(G.clock-since)) { phase = 'open'; since = G.clock; }
          return say.after;   // 「かごが ひらいた！」は お知らせで出しているので、帯には次にすることを書く
        }
        if (G.clock-since<4 && on) return say.after;
      },
    };
  }

  // タンスの天板の戦い：ダンボール大将。かぎは鳥かごの中で、大将を倒すと開く。
  function buildKeep(G, tex, soldier, rand) {
    const { h:H, keeper:cfg } = MAP.dresser, [x0,x1,z0,z1] = cfg.area, [x,z] = cfg.at;
    const model = layers(makeTaisho(G,tex)), cage = buildCage(G,MAP.keys.find(k => k.name==='dresser'),cfg.cage,'dresser-cage');
    model.visible = false; G.solo.root.add(model);
    let boss;
    const post = guardPost(G,{ level:H, reset:cfg.reset, boss:() => boss, mobs:() => boss.data.mobs,
      inside:(p,m) => p.x>x0+m*.2 && p.x<x1 && p.z>z0 && p.z<z1,
      say:{ sub:'タンスの ばんにん', come:'ダンボール大将が まちかまえていた！', boss:'ダンボール大将を たおそう', rest:'のこりの てきを たおそう', open:'かぎの かごが ひらいた！', after:'かぎを とろう' },
      muster() {
        if (boss) { boss.data.clear(); boss.remove(); }
        boss = addTaisho(G,model,{ x, z, y:H, yaw:Math.atan2(x0-x,cfg.gate[0]-z), rand, soldier, on:() => post.phase==='fight' });
      },
      fight() {
        // もし天板から落ちたら、まん中へ跳んでもどってくる。
        if (boss.alive && !boss.fly && boss.pos.y<H-1.5) { boss.pos.set(x,H+4,z); boss.vy = 0; boss.ground = false; boss.data.go('tired',1); }
      },
      reward(t) { cage.raise(Math.min(1,t/MAP.cage.lift)); return t>=MAP.cage.lift; } });
    return {
      get open() { return post.open; },
      update(p,exploring) {
        const text = post.update(p,exploring);
        if (boss?.alive) { boss.data.hidden = boss.data.act==='hide'; showEnemy(boss,Math.hypot(boss.pos.x-p.x,boss.pos.z-p.z),G,post.phase==='fight' ? FIGHT : 20); }
        return text;
      },
    };
  }

  // ===== ビー玉の塔（2026-12-28。本棚と入れかえた）=====
  // 3つの区間を積んで、つなぎ（はしご・口・屋上・柱・玉のパイプ）と番人をのせる。区間の始まり・終わりと、落ちたときのもどし方もここで決める。
  function buildTower(G, materials, { tex, soldier, rand }) {
    const C = MAP.tower, K = C.keeper, T = G.THREE, H = C.h, { M } = G.util, z0 = C.z-C.d/2, z1 = C.z+C.d/2, x0 = C.x-C.w/2, [ax0,ax1,az0,az1] = K.area, [tz0,tz1] = C.terrace.z;
    const skin = marbleSkin(G,tex), geos = [], make = skin.ball; skin.ball = (n,m) => { const g = make(n,m); geos.push(...g); return g; };
    const opt = { soldier, tex, rand, skin, tower:C }, run = buildMarbleRun(G,{ x:C.x, z:C.z },opt), crane = buildCrane(G,{ x:C.x, y:C.crane, z:C.z },opt), cogs = buildCogs(G,C.cogs,opt), parts = [run,crane,cogs];
    const lods = [];   // [物, 近くの形, 遠くの形, 近いか, もっと遠くの形]
    // 遠い区間は、動く物・小さい飾りと影を描かない（far から見える大きい物だけ残す）。near：この区間をくわしく描く所
    const detail = [[run,[],p => p.y<C.crane && run.map.near(p,16)],[crane,['glass','name'],p => p.y>C.crane-4 && p.y<H-1 && crane.map.near(p,3)],[cogs,['pipe','rails','big-cog','bridge'],p => p.y>C.cogs.y-5 && cogs.map.near(p,9) && (p.y<H-.2 || p.z<tz0)]].map(([q,keep,near]) => {
      const fine = new T.Group(), shadows = []; if (q!==run) for (const m of q.group.children.slice()) if (!m.isInstancedMesh && !keep.includes(m.name)) fine.add(m);
      q.group.add(fine); q.group.traverse(m => { if (m.castShadow) shadows.push(m); }); return { near, fine, shadows, on:true };
    });
    const group = new T.Group(); group.name = 'tower'; G.solo.root.add(group);
    const { box, plain, ladder, arrow, finish } = climbingTools(G,group,WORLD,materials), pole = boxes(G,group,new T.CylinderGeometry(.5,.5,1,10)), rings = boxes(G,group,new T.TorusGeometry(1,.07,3,16)), deck = boxes(G,group,new T.PlaneGeometry(1,1).rotateX(-PI/2));
    const wood = [0xc9975c,0xbd8a50,0xd3a468,0xc4914f], gold = 0xf2b32c, blue = 0x2e63b8, red = 0xc8442f, green = 0x2f9a57, pink = 0xe8478a, timber = 0x95592f;
    const wall = (a,b,c,d,y0,h,o) => G.col.box({ x:(a+b)/2, z:(c+d)/2, w:b-a, d:d-c, y0, h, ...o });
    const fill = (a,b,c,d,y0,h,color,shadow = true) => box((a+b)/2,(y0+h)/2,(c+d)/2,b-a,h-y0,d-c,color,0,plain,shadow);
    const block = (a,b,c,d,y0,h,color,o) => { wall(a,b,c,d,y0,h,o); fill(a,b,c,d,y0,h,color); };
    function rail(a,b,c,d,y,color,h = K.rail) {
      wall(a,b,c,d,y,y+h,{ see:true }); const long = b-a>d-c, L = long ? b-a : d-c, n = Math.max(1,Math.round(L/2.8)), u = (a+b)/2, v = (c+d)/2;
      for (const k of [.45,.92]) box(u,y+h*k,v,long ? L : .13,.17,long ? .13 : L,color);
      for (let i=0; i<=n; i++) { const t = (i/n-.5)*(L-.24); box(u+(long ? t : 0),y+h/2,v+(long ? 0 : t),.24,h,.24,gold); box(u+(long ? t : 0),y+h+.1,v+(long ? 0 : t),.34,.22,.34,color); }
    }
    // 積み木を重ねた柱
    function tower(x,z,w,y1,k = 0) { const r = w/2-.07; wall(x-r,x+r,z-r,z+r,0,y1); const n = Math.max(1,Math.round(y1/2.8)), h = y1/n; for (let i=0; i<n; i++) box(x,h*(i+.5),z,w-(i%2)*.14,h-.05,w-(i%2)*.14,[blue,gold,red,green][(i+k)%4],0,plain,true); }

    // ----- 屋上と、東へ張り出す床 -----
    const thick = C.thick, under = H-thick;
    for (const [a,b,c,d] of [[x0,FACE,z0,z1],[FACE,FACE+C.terrace.w,tz0,tz1],[FACE,FACE+C.deck.w,...C.deck.z]]) {
      wall(a,b,c,d,under,H); fill(a,b,c,d,under,H-.1,timber); const n = Math.round((b-a)/2), m = Math.round((d-c)/2);
      // 戦う所は みどりの市松。ほかは木の板
      for (let i=0; i<n; i++) for (let j=0; j<m; j++) { const x = a+(b-a)*(i+.5)/n, z = c+(d-c)*(j+.5)/m, felt = x<ax1 && z>az0; deck.box(x,H,z,(b-a)/n-(felt ? 0 : .06),1,(d-c)/m,felt ? (i+j)%2 ? 0x6f8f5c : 0x5d7d4c : wood[(i*3+(j>>1))%4]); }
    }
    fill(FACE+C.terrace.w-.05,FACE+C.terrace.w+.1,tz0,tz1,H-.4,H-.15,gold); fill(FACE+C.deck.w-.05,FACE+C.deck.w+.1,...C.deck.z,H-.4,H-.15,gold);
    // 張り出しの下の、つっかい棒（見た目だけ）
    for (const z of [tz0+1,(tz0+tz1)/2,tz1-1]) { const a = Math.atan2(5,C.terrace.w-1.4), L = Math.hypot(5,C.terrace.w-1.4); const m = G.util.add(new T.Mesh(G.util.BX(L,.45,.45),M(0x7a4524)),FACE+(C.terrace.w-1.4)/2+.3,under-2.5,z,group); m.rotation.z = a; m.castShadow = true; }
    // 柵：戦う所のまわり（東の口と、かぎへの北の口をあける）・北の屋根・着き場
    const [d0,d1] = K.door, [g0,g1] = K.gate, r = .2;
    rail(ax1-r,ax1,az0,d0,H,red); rail(ax1-r,ax1,d1,az1,H,red); rail(ax0,ax1,az1-r,az1,H,blue); rail(ax0,g0,az0,az0+r,H,blue); rail(g1,ax1-r,az0,az0+r,H,blue);
    rail(x0,FACE,z0,z0+r,H,green); rail(FACE-r,FACE,z0+r,C.cogs.z-6.4,H,green); const lip = FACE+C.terrace.w;
    rail(lip-r,lip,tz0,MAP.lift.terrace[1]-MAP.lift.size/2-.1,H,green); rail(lip,C.cogs.x+6,tz0-r,tz0,H,green);
    for (const z of [d0,d1]) { pole.box(ax1-r/2,H+1.5,z,.4,3,.4,gold,0,plain,true); pole.box(ax1-r/2,H+3.15,z,.7,.5,.7,red,0,plain,true); }
    for (const x of [g0,g1]) { pole.box(x,H+1.5,az0+r/2,.4,3,.4,gold,0,plain,true); pole.box(x,H+3.15,az0+r/2,.7,.5,.7,blue,0,plain,true); }
    // 北のはし：ビー玉の山（遠くからも見える塔のかんむり）
    const tray = [x0+1.6,FACE-1.6,z0+1.4,z0+7.4]; block(tray[0],tray[1],tray[2],tray[3],H,H+.9,0x7d5430); fill(tray[0]-.12,tray[1]+.12,tray[2]-.12,tray[3]+.12,H+.62,H+1,gold);
    { const pile = [[],[],[],[]], put = (x,y,z,k) => { const q = new T.Object3D(); q.position.set(x,y,z); q.rotation.set(k*1.7+x,k*2.3+z,k); q.scale.setScalar(1.35); q.updateMatrix(); pile[k].push(q.matrix); }; let k = 0; const cx = C.x, cz = z0+4.4;
      for (const [y,cols,rows] of [[1.9,4,2],[3.85,3,1],[5.6,1,1]]) for (let i=0; i<cols; i++) for (let j=0; j<rows; j++) put(cx+(i-(cols-1)/2)*2.62,H+y,cz+(j-(rows-1)/2)*2.62,k++%4);
      const g = skin.ball(14,10), far = skin.ball(6,5); pile.forEach((list,i) => { const m = new T.InstancedMesh(g[i],skin.glass,list.length); lods.push([m,g[i],far[i],p => p.y>H-3]); list.forEach((q,j) => m.setMatrixAt(j,q)); group.add(m); }); wall(cx-4.8,cx+4.8,cz-2.1,cz+2.1,H+.9,H+3.1); wall(cx-3.4,cx+3.4,cz-.85,cz+.85,H+3.1,H+5); }

    // ----- 区間1 → 区間2 のはしご（玉の家の東の壁から、床の穴へ）-----
    const top1 = MARBLE.rise*3, hx = x0+C.hole[0], hz = z0+(C.hole[2]+C.hole[3])/2+C.d/2; block(hx-.2,hx,hz-1,z1,top1,C.crane-.3,0xb9824a); ladder(hx,hz-.1,top1,C.crane); arrow(hx+1.6,top1,z1-5,0);
    // 上の機械をささえる柱
    // 北の2本は区間3の下まで通す（途中で切ると、西の道から頭の上に跳び乗って区間1を飛ばせる）
    tower(FACE+.35,z0+.35,.7,C.cogs.y-.8); tower(FACE+.35,C.z-8.2,.7,C.cogs.y-.8,1); tower(FACE+.35,C.z+12.6,.7,C.crane-.3,2); tower(FACE+.35,z1-.35,.7,C.crane-.3,3);
    // 入口の門と看板
    tower(x0+9.55,z0+.35,.7,5,2); wall(x0+9.2,FACE+.7,z0-.1,z0+.7,5,6.9,{ see:true }); fill(x0+9.1,FACE+.8,z0-.1,z0+.65,5,6.9,timber);
    const plate = (w,h,x,y,z,yaw) => { part(G,group,'tower-name',skin.sign('tower',w,h),skin.label,x,y,z).rotation.y = yaw; };
    plate(5.2,1.3,(x0+9.2+FACE+.7)/2,5.95,z0-.12,PI); const sz = C.z+3.6; plate(10,2.5,FACE+.56,C.crane-1.75,sz,PI/2); fill(FACE+.2,FACE+.52,sz-5.3,sz+5.3,C.crane-3.2,C.crane-.3,timber); wall(FACE+.2,FACE+.52,sz-5.3,sz+5.3,C.crane-3.2,C.crane-.3);
    arrow(C.entry[0],0,z0-1.2,0); arrow(C.entry[0],0,z0-3,0);
    // 区間3の土台：下の板と、床からの柱2本。西の道の橋とのすきま
    const { x:cx, y:cy, z:cz } = C.cogs; block(FACE,cx+6,cz-12,cz+12,cy-.8,cy-.3,timber); fill(cx+5.95,cx+6.12,cz-12,cz+12,cy-.7,cy-.4,gold); tower(cx+2.6,cz-11,1.1,cy-.8); tower(cx+3,cz+10.6,1.1,cy-.8,1);
    block(FACE+C.north[0],FACE+C.north[1],MAP.west.corner.z,cz-12,cy-.3,cy,wood[0]); arrow(FACE+1.6,cy,cz-9,PI/2);

    // ----- 玉のパイプ：屋上の砲兵長が落とす玉が、区間1の玉の家まで通る -----
    const Q = C.pipe, curve = new T.CatmullRomCurve3([[Q.x,Q.top,Q.z],[Q.x,(Q.top+Q.low)/2,Q.z],[Q.x,Q.low+2.2,Q.z],[Q.x,Q.low+.62,Q.z-.55],[Q.x,Q.low,z1]].map(a => new T.Vector3(...a)),false,'centripetal');
    const clear = new T.MeshBasicMaterial({ color:0xa8ecff, transparent:true, opacity:.26, side:T.DoubleSide, depthWrite:false }); part(G,group,'marble-pipe',new T.TubeGeometry(curve,24,Q.r,16),clear,0,0,0);
    for (let y=Q.top; y>Q.low+2; y-=2.35) rings.box(Q.x,y,Q.z,Q.r,Q.r,1.6,y===Q.top ? gold : [blue,red,green][Math.round(y/2.35)%3],0,plain,false,PI/2); rings.box(Q.x,Q.low,z1+.05,Q.r,Q.r,2,gold);
    part(G,group,'funnel',new T.CylinderGeometry(Q.r+.75,Q.r,.95,20,1,true),M(gold,{ side:T.DoubleSide }),Q.x,Q.top+.45,Q.z).castShadow = true; wall(Q.x-1.2,Q.x+1.2,Q.z-1.2,Q.z+1.2,Q.low-1.4,Q.top+.9,{ see:true });
    wall(Q.x-.34,Q.x+.34,Q.z-.34,Q.z+.34,0,Q.low-1.4); { const n = 4, h = (Q.low-1.35)/n; for (let i=0; i<n; i++) pole.box(Q.x,h*(i+.5),Q.z,.9,h-.06,.9,[blue,gold,red,green][i],0,plain,true); } pole.box(Q.x,Q.low-1.3,Q.z,2.2,.3,2.2,gold,0,plain,true);
    const ball = new T.Mesh(geos[0],skin.glass), at = new T.Vector3(); ball.name = 'pipe-marble'; ball.scale.setScalar(1.3); ball.visible = false; group.add(ball); let fed = false;
    finish(); pole.finish(); rings.finish(); deck.finish(); const loop = new T.TorusGeometry(1,.07,3,8); geos.push(loop); for (const m of group.children) if (m.isInstancedMesh && m.geometry.type==='TorusGeometry') lods.push([m,m.geometry,loop,p => Math.hypot(p.x-Q.x,p.z-Q.z)<30]);

    // ----- 番人とかぎ -----
    let climbed = false; const key = MAP.keys.find(k => k.name==='tower'), cage = buildCage(G,key,MAP.cage.size), model = layers(makeHocho(G,skin)); model.visible = false; G.solo.root.add(model); let boss, zone = '';
    const inside = (p,m) => p.x>ax0 && p.x<ax1-m && p.z>az0+m && p.z<az1;
    const post = guardPost(G,{ level:H, reset:K.reset, boss:() => boss, mobs:() => [], inside,
      say:{ sub:'ビー玉の とうの ばんにん', come:'けしごむ砲兵長が まちかまえていた！', boss:'けしごむ砲兵長を たおそう', rest:'', open:'かぎの かごが ひらいた！', after:'かぎを とろう' },
      muster() {
        if (boss) { boss.data.clear(); boss.remove(); }
        const [x,z] = K.at; boss = addHocho(G,model,skin,{ x, z, y:H, yaw:Math.atan2(ax1-x,(d0+d1)/2-z), area:K.area, rand, on:() => post.phase==='fight' });
      },
      fight() {}, reward(t) { cage.raise(Math.min(1,t/MAP.cage.lift)); return t>=MAP.cage.lift; } });
    const contains = p => p.y>.2 && p.x<=C.cogs.x+6 && p.z>=z0-.5 && p.z<=z1+.5 && (p.x<=FACE+2 || p.y>cy-.5);

    // 区間の始まりと おわり：近づくと始まり、上の区間へ進むと片づける
    function sections(p, rest) {
      const P = G.player, low = p.y<C.crane-.6;
      if (rest) { if (run.live) run.clear(); return; }
      if (low) { if (!run.live && run.map.near(p,C.wake)) run.start(); } else if (run.live && p.y>C.crane+.5) run.clear();
      if (!crane.live && P.ground && crane.map.near(p,0) && p.y>C.crane-.1 && p.y<cy-.5) crane.start();
      else if (crane.live && !G.carry.active && (p.y>H-1 || (p.y>cy-1 && p.x>FACE+2))) crane.clear();
      if (!cogs.live && P.ground && cogs.map.near(p,0) && p.y>cy-.1 && p.y<cy+5) { climbed = true; cogs.start(); }
      else if (cogs.live && post.phase==='fight' && inside(p,0) && p.y>H-1) cogs.clear();
    }
    // 区間3と、戦いの間の屋上から落ちたら、その階の始めへもどす（床まで 22〜30m 落ちて、始めから登りなおすのは長いので）
    function rescue(p) {
      const P = G.player;
      if (P.ground) { zone = cogs.live && !cogs.stats.done && cogs.map.near(p,0) && p.y>cy-.1 && p.y<H-.1 ? 'cogs' : post.phase==='fight' && contains(p) && p.y>H-.1 ? 'top' : ''; return; }
      if (!zone || P.sld || P.lad || P.clb || p.y>(zone==='cogs' ? cy : H)-2.2) return;
      if (zone==='cogs') { p.set(cogs.entry.x,cy+1.2,cogs.entry.z); P.yaw = 0; } else { p.set(ax1-1.6,H+1.2,(d0+d1)/2); P.yaw = -PI/2; }
      P.vy = 0; P.kb.set(0,0,0); zone = ''; G.fx.puff(p,0xffffff,14); G.fx.sfx('equip',P); G.fx.toast('おっと！ もどってきた');
    }
    function feed() {
      const t = run.live ? run.next : 9, on = t<Q.time && t>0; ball.visible = on; if (!on) { fed = false; return; }
      if (!fed) { fed = true; boss?.data.nudge(); ball.geometry = geos[run.kind]; }
      const k = 1-t/Q.time; ball.position.copy(curve.getPointAt(Math.min(1,k*k*.97+.03*k),at)); ball.rotation.x = -k*k*9;
    }
    // カメラが区間3か屋上の床の上にあると、下の区間1と、区間2のカプセルの山は床にかくれて見えない → 描かない
    const under2 = crane.group.children.filter(m => m.isInstancedMesh && m.geometry.type==='SphereGeometry'), half = (a,n,m) => { const g = new T.SphereGeometry(.5,n,m,0,2*PI,a,PI/2); geos.push(g); return g; }, up = [half(0,6,2),half(0,5,1)], down = [half(PI/2,6,2),half(PI/2,5,1)];   // 2つ目は 40m より遠く
    for (const m of under2) if (m.geometry.parameters.thetaLength<2) { const [b,c] = m.geometry.parameters.thetaStart ? down : up; lods.push([m,m.geometry,b,detail[1].near,c]); }
    const hoop = new T.TorusGeometry(.84,.075,3,7); geos.push(hoop); for (const m of cogs.group.children) if (m.isInstancedMesh && m.geometry.type==='TorusGeometry') lods.push([m,m.geometry,hoop,detail[2].near]);
    const slim = m => { const q = m.geometry.parameters, g = new T.TubeGeometry(q.path,Math.ceil(q.tubularSegments/2),q.radius,5,q.closed); geos.push(g); return g; }; for (const [list,near] of [[cogs.group.children.filter(m => m.name==='pipe'),detail[2].near],[group.children.filter(m => m.name==='marble-pipe'),p => Math.hypot(p.x-C.x,p.z-C.z)<26]]) for (const m of list) lods.push([m,m.geometry,slim(m),near]);
    const tubes = cogs.group.children.filter(m => m.name==='pipe');   // すけた管は、部屋の反対がわ（70m より先）からは見えないので描かない
    const covered = (c,p) => p.y>cy-.3 && p.z>z0 && c.y>cy+.3 && c.z>z0-6 && c.x<(c.z<tz0 ? cx+6.3 : c.z<tz1 ? FACE+C.terrace.w-.3 : FACE+C.deck.w-.3) && c.z<z1-6 && (c.y>H+.3 || c.z<tz0);
    return group.userData.tower = {   // userData：テストから中を見る
      group, run, crane, cogs, post, contains,
      get boss() { return boss; }, get open() { return post.open; }, get busy() { return post.phase==='fight'; }, get climbed() { return climbed; },
      show(p,far) {
        const near = TOWER.near(p,far); for (const q of [{ group },...parts]) q.group.visible = near;
        const hide = near && covered(G.camera.position,p); if (hide) run.group.visible = false; for (const m of under2) m.visible = !hide; const away = Math.hypot(p.x-C.x,p.z-C.z); for (const m of tubes) m.visible = away<70;
        for (const [m,a,b,close,c] of lods) m.geometry = near && close(p) ? a : c && away>40 ? c : b;
        for (const d of detail) { const on = near && d.near(p); if (on===d.on) continue; d.on = d.fine.visible = on; for (const m of d.shadows) m.castShadow = on; }
      },
      clear() { for (const q of parts) q.clear(); boss?.data.clear(); ball.visible = false; },
      retire() { this.clear(); for (const g of geos) g.dispose(); },
      // rest：ドールハウスで遊んでいる間は、玉を止めて休む
      update(p,exploring,rest) {
        rescue(p); sections(p,rest);
        const text = parts.map(q => q.live ? q.update(p) : undefined), fight = post.update(p,exploring), now = G.clock; feed();
        for (const q of parts) for (const e of q.squad) if (e.alive) showEnemy(e,Math.hypot(e.pos.x-p.x,e.pos.z-p.z),G);
        if (boss?.alive) showEnemy(boss,Math.hypot(boss.pos.x-p.x,boss.pos.z-p.z),G,post.phase==='fight' ? FIGHT : p.y>H-3 ? 20 : 10);
        if (fight) return fight;
        const done = q => q.stats?.done && now-q.stats.done>3;
        if (p.y>H-.1 && contains(p) && !post.open) return 'けしごむ砲兵長が まちかまえている';
        if (cogs.live && cogs.map.near(p,0) && p.y>cy-.5) return done(cogs) ? 'おくじょうへ！' : text[2];
        if (crane.live && crane.map.near(p,1)) return done(crane) ? 'となりの はぐるまへ' : text[1];
        if (run.live && run.map.near(p,2) && p.y<C.crane-.5) return done(run) ? 'はしごを のぼって クレーンゲームへ' : text[0];
      },
    };
  }

  // 隊長の動き（見た目だけ。いつ何をするかは buildGarrison の think が決める）。
  // enter(e, 何をする, 前にしていたこと)・draw(e, dt)・hit() 打たれた・clear()
  const BEAT = {   // 手の形（右も左も同じ書き方：腕の 外・上・前、ばちの 外・上・前）
    rest:[.72,-.62,.4,.25,.85,.45], up:[.62,.7,.25,-.05,1,-.1], high:[.5,1,-.12,-.3,.9,-.75], hit:[.3,-.4,.9,-1,-.12,.12], half:[.6,-.05,.75,-.35,.75,.5],
    point:[.35,.3,1,.02,.12,1], back:[.95,-.35,-.35,.5,.6,-.4], limp:[.9,-.72,.1,.65,-.65,.25] };
  function drumMotion(G, model, mark) {
    const { clamp } = G.util, T = G.THREE, { spin,rush } = MAP.castle.captain, wheel = DRUM.R*DRUM.scale, X = {}, V = {}, p = {};
    // おなかの衝撃：青い輪が床を走る（赤は予告だけに使う）。
    const wave = part(G,G.solo.root,'captain-wave',new T.RingGeometry(.84,1,40).rotateX(-PI/2),markPaint(G,0x3f7fe0,.8),0,0,0); wave.visible = false;
    let act = '', was = '', len = 1, curl = 0, phase = 0, turn = 0, rate = 0, stiff = 150, dust = 0, taps = 0, ringAt = -9;
    const at = (e,k,y = .1) => ({ x:e.pos.x+Math.sin(e.yaw)*k, y:e.pos.y+y, z:e.pos.z+Math.cos(e.yaw)*k });
    const hand = (n,h) => { for (let i=0; i<6; i++) p[n+i] = h[i]; };
    const mix = (n,h,k,q) => { for (let i=0; i<6; i++) p[n+i] = h[i]+(k[i]-h[i])*q; };
    // 頭と手足が、ぽんっと出る。
    function open(e, hop) {
      curl = 0; V.tuck = -5; X.tall = .78; V.tall = 3; V.lift = hop; V.hat = 5;
      G.fx.sfx('equip',e); G.fx.puff(at(e,0),0xd8b48a,8);
    }
    function clear() {
      Object.assign(X,model.REST); Object.assign(p,model.REST); for (const k in X) V[k] = 0;
      act = was = ''; curl = phase = turn = rate = 0; ringAt = -9; wave.visible = false; mark.hide(); model.tell(0); model.dizzy(false,0);
    }
    function enter(e, next, from, time) {
      act = next; was = from; len = Math.max(.01,time); taps = 0;
      if (next!=='spinWind') mark.hide();
      if (next!=='wind') model.tell(0);
      if (next==='rush') { G.fx.sfx('go',e); G.fx.puff(at(e,-.9),0xd8b48a,10); V.lift = 1.5; }
      else if (next==='dizzy') { open(e,6.5); rate = 0; V.pitch = -5; G.fx.sfx('bash',e); G.fx.sparks(at(e,1,1),0xffe08a,12,6); }
      else if (next==='spin') {
        // おなかを打った。
        X.tall = .82; V.tall = 0; V.pitch = 2; ringAt = G.clock; wave.position.set(e.pos.x,e.pos.y+.09,e.pos.z);
        G.fx.shake(.28); G.fx.sfx('slam',e); G.fx.sfx('boom',e,.7);
        for (let i=0; i<10; i++) { const a = i*PI/5; G.fx.puff({ x:e.pos.x+1.7*Math.sin(a), y:e.pos.y+.1, z:e.pos.z+1.7*Math.cos(a) },0xb98a52,3); }
      } else if (next==='rest') {
        if (from==='rush') curl = .34; else if (from==='back') { curl = 9; X.tuck = 1; X.twist = PI/2; rate = 9; }
      }
    }
    function draw(e, dt, room) {
      const d = e.data, s = len-d.t, u = clamp(s/len,0,1), C = G.clock, go = Math.hypot(e.vel.x,e.vel.z);
      Object.assign(p,model.REST); stiff = 150; let roll = null;
      p.tall = 1+.016*Math.sin(C*2.4); p.twist = .05*Math.sin(C*1.2); hand('a',BEAT.rest); hand('b',BEAT.rest);
      if (act==='wind') {
        // 望遠鏡でねらい、ばちで指して「そこだ！」。すぐに引っこんで、その場で車輪のように空回りする。続けて来るときは、転がったまま向きを変える。
        const start = was==='rush' ? 0 : .3, v = clamp((u-start)/(1-start),0,1);
        model.tell(u,room);
        if (u<start) { stiff = 260; hand('a',BEAT.point); hand('b',BEAT.back); Object.assign(p,{ pitch:.12, tall:.9, nod:-.06, twist:-.22 }); }
        else {
          if (!taps++ && start) { G.fx.sfx('equip',e); V.lift = 2.6; }
          stiff = 300; roll = 8+26*v*v; p.lift = .035*Math.abs(Math.sin(C*46))*v; p.roll = .035*Math.sin(C*38)*v;
          if (v>.3 && (dust -= dt)<=0) { dust = .09; G.fx.puff(at(e,-.9),0xd8b48a,3); }
        }
      } else if (act==='rush') {
        roll = rush.speed/wheel; stiff = 300; phase += dt*13;
        p.lift = .13*Math.abs(Math.sin(phase)); p.roll = .05*Math.sin(phase*.5);
        if ((dust -= dt)<=0) { dust = .06; G.fx.puff(at(e,-.8),0xd8b48a,3); G.fx.shake(.05); }
      } else if (act==='dizzy') {
        // はね返って頭が飛び出し、足がもつれる。帽子はずれたまま。
        stiff = 120; phase += dt*6; hand('a',BEAT.limp); hand('b',BEAT.limp);
        p.a3 += .3*Math.sin(C*5); p.b3 -= .3*Math.sin(C*5);
        Object.assign(p,{ pitch:.05-.1*Math.sin(C*2.6), roll:.17*Math.sin(C*3.7), twist:.2*Math.sin(C*2.1), nod:.12, look:.35*Math.sin(C*3), hat:.95, stride:.3 });
      } else if (act==='spinWind') {
        // 両手の ばち を高くふり上げて、のび上がる。最後の 0.1秒 でふり下ろす。
        mark.aim(e.pos.x,e.pos.y,e.pos.z,spin.r,u);
        if (d.t>.1) { stiff = 230; mix('a',BEAT.up,BEAT.high,u); mix('b',BEAT.up,BEAT.high,u); Object.assign(p,{ pitch:-.06-.24*u, tall:1+.12*u, nod:-.04-.14*u, lift:.12*u, roll:.045*Math.sin(C*40)*u*u, hat:.35*u }); if (!taps++) G.fx.sfx('swing',e); }
        else { stiff = 900; hand('a',BEAT.hit); hand('b',BEAT.hit); Object.assign(p,{ pitch:.16, tall:.93, nod:.1 }); }
      } else if (act==='spin') {
        // ばちが はね返る。
        stiff = u<.35 ? 600 : 170; const h = u<.35 ? BEAT.hit : BEAT.half; hand('a',h); hand('b',h);
        Object.assign(p,{ pitch:u<.35 ? .16 : -.05, tall:u<.35 ? .9 : 1.03, hat:u<.35 ? .1 : .5 });
      } else if (act==='call') {
        // たいこを ドロドロ鳴らして、空へ合図する。
        const q = .5+.5*Math.sin(s*30), n = Math.floor(s*30/PI-.5);
        stiff = 620; mix('a',BEAT.half,BEAT.hit,q); mix('b',BEAT.half,BEAT.hit,1-q);
        Object.assign(p,{ pitch:-.1, nod:-.22, tall:1+.025*Math.sin(s*60), roll:.03*Math.sin(s*30), hat:.25 });
        if (n>taps) { taps = n; G.fx.sfx('slam',e,.28); if (n%3===0) G.fx.puff(at(e,.9,1.2),0xfff3d0,1); }
      } else if (act==='back') {
        // 城の下へ落ちて、のびている。
        hand('a',BEAT.limp); hand('b',BEAT.limp); Object.assign(p,{ pitch:-.2, roll:.15*Math.sin(C*5), hat:1 });
      } else if (curl>0) {
        // 転がりおわり：回るのがおそくなって、ぽんっと開く。空から来るときは、床に着いてから。
        roll = was==='back' ? 9 : 14*clamp(curl/.34,0,1); stiff = 300;
        if (was==='back') { if (e.ground && s>.1) { G.fx.shake(.2); G.fx.sfx('slam',e); open(e,3); } }
        else if ((curl -= dt)<=0) open(e,2.4);
      } else if (!e.ground) {
        // 足もとがない：手をばたばたする。
        stiff = 260; const q = .5+.5*Math.sin(C*26); mix('a',BEAT.up,BEAT.back,q); mix('b',BEAT.up,BEAT.back,1-q); phase += dt*16; p.stride = 1; p.look = .3*Math.sin(C*9);
      } else if (go>.3) {
        // 行進：足に合わせて、かわりばんこに おなかを打つ。
        const before = Math.floor(phase/PI); phase += dt*7.5; const q = Math.sin(phase);
        stiff = 230; mix('a',BEAT.half,BEAT.hit,clamp(q*1.4,0,1)); mix('b',BEAT.half,BEAT.hit,clamp(-q*1.4,0,1));
        Object.assign(p,{ stride:.95, lift:.06*Math.abs(q), roll:-.07*q, twist:.06*q, pitch:.02, nod:-.05 });
        if (Math.floor(phase/PI)!==before) G.fx.sfx('slam',e,.16);
      } else if (was==='spin' || was==='rush') { if (u<.75) { p.pitch = .09; p.tall = .95+.03*Math.sin(C*9); p.nod = .1; hand('a',BEAT.limp); } }   // ひと息つく
      else if (was==='dizzy' && s<.5) { stiff = 260; p.look = .5*Math.sin(s*34); p.hat = 0; }   // 頭をふって、しゃんとする
      // たいこの回りぐあい。開いているときは、もようがまっすぐになる所へもどす。
      if (roll!==null) { p.tuck = 1; p.twist = PI/2; rate += (roll-rate)*Math.min(1,dt*9); turn += rate*dt; }
      else { rate = 0; turn += (Math.round(turn/(2*PI))*2*PI-turn)*Math.min(1,dt*14); }
      p.turn = X.turn = turn; V.turn = 0;
      spring(X,V,p,dt,k => k==='stride' ? 420 : k==='tuck' ? 340 : k==='hat' ? 130 : /^[ab]\d/.test(k) ? stiff*1.3 : stiff);
      model.pose(X,phase); model.dizzy(act==='dizzy' || act==='back',C);
      const w = (C-ringAt)/.32; wave.visible = w>=0 && w<1; if (wave.visible) { const r = 1+(spin.r-.6)*(1-(1-w)*(1-w)); wave.scale.set(r,1,r); wave.material.opacity = .85*(1-w); }
    }
    clear();
    return { clear, enter, draw, hit() { V.hat += 2.5; V.nod += 1.2; }, fall() { hand('a',BEAT.limp); hand('b',BEAT.limp); Object.assign(X,p,{ tuck:0, twist:0, hat:1 }); model.pose(X,phase); mark.hide(); wave.visible = false; model.tell(0); model.dizzy(true,0); } };
  }

  // 見晴らし台の戦い。突進をふちのぎざぎざに ぶつけさせると目を回す（チャンス）。ぎざぎざは飛んで穴になり、
  // 穴や落とし口から落とすと大ダメージ。半分で兵を2人よぶ。全部倒すと、塔の中から階段が出る。
  function buildGarrison(G, { deck,crown,steps }, soldier, gunner, rand) {
    const { captain:cfg, deck:H } = MAP.castle, { rush,spin,dizzy } = cfg, model = layers(makeDrummer(G)), motion = drumMotion(G,model,discMark(G,'captain-mark')), mobs = [];
    model.visible = false; G.solo.root.add(model);
    let captain, called = false, callAt = 0, clock = 0;

    const inside = (p,m = 0) => p.x>deck.x0+m && p.x<deck.x1-m && p.z>deck.z0+m && p.z<deck.z1-m;
    // 戦いが始まる前は、下や遠くから当てても効かない。
    function guarded(e) {
      const hit = e.onHit;
      e.onHit = (h,...rest) => post.phase==='wait' ? false : hit?.(h,...rest);
      return e;
    }
    // act：rest 待つ・歩く／wind → rush たいこころがり／dizzy 目を回す／spinWind → spin おなかを打つ／call なかまをよぶ／back 落ちた。t は残りの秒
    function go(e,act,t) {
      const d = e.data, from = d.act;
      d.act = act; d.t = t; e.state = /wind|rush|spin/i.test(act) ? 'attack' : 'idle';
      motion.enter(e,act,from,t);
    }
    function wind(e,t,again) {
      go(e,'wind',t); e.data.again = again;
      G.enemy.tell(e);
    }
    // ぶつかった所のぎざぎざを、突進の向きへ飛ばす。
    function smash(e) {
      crown.list.forEach((p,i) => {
        const gap = Math.hypot(Math.max(0,Math.abs(p.x-e.pos.x)-p.w/2),Math.max(0,Math.abs(p.z-e.pos.z)-p.d/2));
        if (p.out<1 || gap>=e.r+cfg.smash) return;
        crown.toss(i,e.data.fx*7+2*(rand()-.5),e.data.fz*7+2*(rand()-.5));
        G.fx.sparks({ x:p.x, y:p.y, z:p.z },0x3f7fe0,10,6);
      });
      G.fx.shake(.18);
    }
    function think(dt,e) {
      const d = e.data, p = G.player.pos, dx = p.x-e.pos.x, dz = p.z-e.pos.z, dist = Math.hypot(dx,dz), hurt = e.hp<e.max/2;
      e.vel.set(0,0,0);
      showEnemy(e,dist,G,post.phase==='fight' ? FIGHT : 20);
      d.t -= dt;
      // 転がりおわりは、少しすべる（ふちの手前で止まる）。
      if (d.slide>0) {
        const v = rush.speed*(d.slide/.25)**2; d.slide -= dt;
        e.vel.set(d.fx*v,0,d.fz*v); if (atEdge(e,G,d.fx,d.fz)) { d.slide = 0; e.vel.set(0,0,0); }
      }
      if (e.pos.y<H-1.5 && d.act!=='back') {
        go(e,'back',1.3); d.slide = 0;
        e.damage(cfg.fall,G.player);
        if (!e.alive) return;
      }
      if (d.act==='back') {
        // 落ちても、塔の前へ跳んでもどってくる。
        if (d.t<=0) { e.pos.set(cfg.at[0],H+5,cfg.at[1]); e.vy = 0; e.ground = false; go(e,'rest',1.2); }
      } else if (d.act==='rest') {
        if (post.phase!=='fight') d.t = 1.2;
        else if (hurt && !called && e.ground && d.t<.6) { called = true; callAt = G.clock+.9; go(e,'call',1.3); }
        else if (!(d.slide>0)) {
          const angle = e.face(p.x,p.z,4,dt);
          if (dist>7) { e.vel.set(dx*2.2/dist,0,dz*2.2/dist); holdEdge(e,G); }
          if (d.t<=0 && e.ground && G.player.alive && Math.abs(p.y-e.pos.y)<3) {
            if (dist<spin.near) { go(e,'spinWind',spin.tell); G.enemy.tell(e); }
            else if (angle<.1) wind(e,rush.tell,hurt);
          }
        }
      } else if (d.act==='spinWind') {
        if (d.t<=0) {
          go(e,'spin',.35);
          G.enemy.area(e.pos,spin.r,{ from:e, dmg:spin.dmg, kb:spin.kb });
        }
      } else if (d.act==='spin') {
        if (d.t<=0) go(e,'rest',spin.rest);
      } else if (d.act==='wind') {
        if (d.t>.3 && !(d.slide>0)) e.face(p.x,p.z,2.4,dt);
        if (d.t<=0) { go(e,'rush',rush.len/rush.speed); d.slide = 0; d.fx = Math.sin(e.yaw); d.fz = Math.cos(e.yaw); }
      } else if (d.act==='rush') {
        if (e.wall && e.wall.x*d.fx+e.wall.z*d.fz<-.4) {
          smash(e);
          go(e,'dizzy',dizzy.t);
        } else if (d.t<=0) {
          d.slide = .25;
          if (d.again) wind(e,rush.again,false);
          else go(e,'rest',rush.rest);
        } else {
          e.vel.set(d.fx*rush.speed,0,d.fz*rush.speed);
          G.enemy.strike(e,{ r:e.r+.7, arc:140, dmg:rush.dmg, kb:rush.kb, cd:.8 });
        }
      } else if (d.t<=0) go(e,'rest',.5);
      // 予告の帯は、台のふちまで。
      const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), left = (v,q,a,b) => Math.abs(v)<.01 ? 99 : ((v>0 ? b : a)-q)/v;
      motion.draw(e,dt,Math.max(.1,Math.min(1,(Math.min(left(fx,e.pos.x,deck.x0,deck.x1),left(fz,e.pos.z,deck.z0,deck.z1))+.2)/rush.len)));
    }

    function clear() {
      for (const e of mobs) e.remove();
      captain?.remove();
      mobs.length = 0; motion.clear();
    }
    function muster() {
      // やり直しのときは、飛ばしたぎざぎざも元へ。
      if (captain) crown.list.forEach((_,i) => crown.set(i,1));
      clear();
      const [x,z] = cfg.at, d = { act:'', t:0, slide:0, fx:0, fz:1 };
      const e = captain = G.enemy.add({ name:'みはりの たいちょう', x, z, y:H, yaw:Math.atan2(cfg.gate[0]-x,cfg.gate[1]-z), r:.85, h:3, hp:cfg.hp, weight:8, armor:true, pose:false, mesh:model, data:d, update:think,
        onHit(h) { if (d.act==='dizzy') h.dmg *= dizzy.mul; motion.hit(); },
        onDie() { e.pose = true; motion.fall(); } });
      model.visible = true; guarded(e); go(e,'rest',1.2);
      for (const [u,v] of cfg.gunners) mobs.push(guarded(addKeshigomu(G,gunner,u,v,rand,mobs,H)));
      called = false; callAt = 0;
    }
    function call() {
      callAt = 0;
      for (const [x,z] of cfg.call) {
        const e = addDanboru(G,soldier,x,z,rand,mobs,undefined,H);
        e.pos.y += 5; e.ground = false;
        mobs.push(e);
      }
      G.fx.toast('なかまを よんだ！');
    }

    const post = guardPost(G,{ level:H, inside, reset:cfg.reset, boss:() => captain, mobs:() => mobs, muster,
      say:{ sub:'おしろの ばんにん', come:'みはりの たいちょうが きた！', boss:'みはりの たいちょうを たおそう', rest:'のこりの てきを たおそう', open:'とうの かいだんが でた！', after:'とうの てっぺんへ' },
      fight() {
        if (callAt && G.clock>=callAt) call();
        return callAt;
      },
      reward(time) {
        // 下の段から順に、塔の中からせり出す。
        const t = time/cfg.stairs, n = steps.list.length;
        let out = 0;
        steps.list.forEach((s,i) => {
          const k = G.util.clamp((t*1.4-i/n)/.4,0,1);
          if (k!==s.out) steps.set(i,k);
          if (k===1) out++;
        });
        return out===n;
      } });
    return {
      get open() { return post.open; },
      update(p,exploring) {
        crown.update(G.clock-clock); clock = G.clock;
        return post.update(p,exploring);
      },
    };
  }

  // 近い順に10体まで動かす。遠くの敵も姿と当たりを残し、予告の途中なら取り消す。
  function selectEnemies(list, p) {
    for (const e of list) e.data.distance = e.pos.distanceToSquared(p);
    list.sort((a, b) => a.data.distance - b.data.distance);
    let active = 0;
    for (const e of list) {
      if (!e.alive) continue;
      e.data.asleep = (e.data.room && !e.data.room.visible) || ++active > MAP.maze.active || e.data.distance > MAP.maze.range ** 2;
    }
  }

  // ----- ムービー（数字は MAP.films）。カメラだけを動かす（形は足さない） -----
  // play(カット, { face, onEnd })・once(名前, カット)＝はじめての1回だけ・guard(敵, ことば)＝番人の紹介・key(鍵)＝鍵を取った所。
  // テスト（__soloSeed がある）では、__films を立てたときだけ流す：ほかのテストは、すぐ動き始めるため
  let FILM = null;
  // はじめての時だけムービーを出す所で使う（1人用の回の外・テストでは いつも true）
  const firstTime = name => !FILM || FILM.first(name);
  const SEEN = 'penpen-solo-films';
  function buildFilms(G) {
    const F = MAP.films, told = new Set(), off = () => window.__soloSeed!==undefined && !window.__films, eye = { x:0, y:0, z:0 }; let begun = false, want = null, cuts = [], at = 0, now = -1, end = 0, live = false;
    const seen = (() => { try { return new Set(JSON.parse(localStorage.getItem(SEEN)) || []); } catch (e) { return new Set(); } })();
    // 前の版でもう見ている端末：番人などのムービーも見たことにする
    if (seen.has('tour') && !seen.has('v2')) for (const k of ['g:みはりの たいちょう','g:ダンボール大将','g:けしごむ砲兵長','west','drums','bed','doll']) seen.add(k); seen.add('v2');
    const mark = name => { seen.add(name); try { localStorage.setItem(SEEN,JSON.stringify([...seen])); } catch (e) {} }, vec = a => ({ x:a[0], y:a[1], z:a[2] });
    function play(list, o = {}) {
      if (off() || G.cine.active || !G.player.alive || !G.cine.start({ face:o.face, onEnd() { live = false; if (o.onEnd) o.onEnd(); } })) return false;
      cuts = list; at = G.clock; now = -1; live = true; end = 0;
      for (const [t,a,b,c,d] of list) G.cine.shot({ from:vec(a), to:vec(b), look:vec(c), lookTo:vec(d), t }); step(); return true;
    }
    // いまのカットの名前を出し、映している点を覚える
    function step() {
      if (!live) return; if (!G.cine.active) { live = false; return; }
      let t = G.clock-at, i = 0; while (i<cuts.length-1 && t>=cuts[i][0]) t -= cuts[i++][0];
      const [n,,,c,d,name,sub] = cuts[i], k = Math.min(1,t/n); eye.x = c[0]+(d[0]-c[0])*k; eye.y = c[1]+(d[1]-c[1])*k; eye.z = c[2]+(d[2]-c[2])*k;
      if (i!==now) { now = i; if (name) G.cine.title(name,sub,Math.max(.6,n-.25)); }
    }
    return {
      seen, play, get on() { return live; }, get eye() { return live ? eye : null; }, get cut() { return now; },
      once(name, list, o) { if (off() || seen.has(name) || !play(list,o)) return false; mark(name); return true; },
      update(area) {
        step(); const P = G.player, p = P.pos; if (want && !G.cine.active) { const k = want; want = null; this.key(k); }
        if (!begun) {
          begun = true; const sleepy = v => { for (const e of G.enemy.list) if (e.data) e.data.asleep = e.data.quiet = v; };
if (p.y>=TOP-.5 && !seen.has('tour') && play(F.tour,{ onEnd() { sleepy(false); } })) { mark('tour'); sleepy(true); }
        }
        if (area==='floor' && !live && P.ground && !off() && !G.cine.active && !G.boss.enemy) for (const [[x0,x1,z0,z1,y0,y1],name,sub] of F.names) if (!told.has(name) && p.x>x0 && p.x<x1 && p.z>z0 && p.z<z1 && p.y>=y0-.1 && p.y<y1) { told.add(name); G.fx.place(name,sub); break; }
      },
      // はじめて見る物か（見たことにする）。2回目からは、ムービーを出さない所に使う。テストでは いつも「はじめて」
      first(name) { if (off()) return true; if (seen.has(name)) return false; mark(name); return true; },
      // 番人：足もとから顔へ寄って、少し引く。はじめて会う時だけ。2回目からは名前だけ
      guard(e, say) {
        if (!off() && !this.first('g:'+e.name)) { G.fx.place(e.name,say.sub || 'かぎの ばんにん'); return false; }
        const P = G.player, yaw = e.yaw = Math.atan2(P.pos.x-e.pos.x,P.pos.z-e.pos.z), h = e.h, q = (r,u,s) => [e.pos.x+Math.sin(yaw)*r+Math.cos(yaw)*s,e.pos.y+u,e.pos.z+Math.cos(yaw)*r-Math.sin(yaw)*s];
        return play([[1.2,q(h*1.25,.45,h*.75),q(h*1.1,h*.45,h*.4),q(0,h*.3,0),q(0,h*.62,0)],[1.7,q(h*1.3,h*.7,-h*.25),q(h*1.55,h*.8,0),q(0,h*.5,0),q(0,h*.42,0),e.name,say.sub || 'かぎの ばんにん']],{ face:e.pos });
      },
key(keys) { if (off()) return false; if (!keys.complete) { G.fx.place('かぎを とった！ '+keys.count,'のこりは '+keys.rest); return true; } if (G.cine.active) { want = keys; return false; } const [t,a,b,c,d] = F.gate; return play([[t+.4,a,b,c,d,'かぎが そろった！','ひかる もんへ いそげ']]); },
    };
  }

  // 床の敵を1体出す：d ダンボール兵・D 大きいダンボール兵・z ゼンマイ・k けしごむ砲兵
  function spawner(G, soldier, gear, gunner, rand, squads) {
    const make = { d:[addDanboru,soldier,'soldiers'], D:[addBig,soldier,'soldiers'], z:[addZenmai,gear,'gears'], k:[addKeshigomu,gunner,'gunners'] };
    return (k,x,z) => { const [add,model,key] = make[k], e = k==='k' ? add(G,model,x,z,rand,squads[key],0) : add(G,model,x,z,rand,squads[key]); squads[key].push(e); return e; };
  }
  // たむろ：組で立たせて、全員たおしたら ごほうび（宝箱は空から落ちてくる）。片づけ（remove）で消えた分は、たおしたことにしない
  function buildCamps(G, soldier, gear, gunner, rand, squads) {
    const C = MAP.camps, spawn = spawner(G,soldier,gear,gunner,rand,squads), live = [], drops = [], chests = [];
    return {
      live, chests,
      deploy(part) { for (const c of C[part]) { const [x,z] = c.at[Math.floor(rand()*c.at.length)], X = FLOOR.X(x), Z = FLOOR.Z(z); live.push({ c, x:X, z:Z, foes:c.list.map(([k,u,v]) => spawn(k,X+u+.5*(rand()-.5),Z+v)) }); } },
      update() {
        for (let i=live.length-1; i>=0; i--) {
          const q = live[i]; if (q.foes.some(e => e.alive || e.hp>0)) continue; live.splice(i,1);
          if (!q.c.prize) { LOOT.pay(C.pay,q.x,1,q.z,{ max:7 }); continue; }
          const chest = buildChest(G,G.solo.root,WORLD,{ x:q.x, z:q.z, ...q.c.prize, name:'camp-chest' },0); chest.c.g.position.y = 9; chests.push(chest); drops.push({ g:chest.c.g, at:G.clock, t:0 });
          G.fx.toast('みんな たおした！ たからばこだ！'); G.fx.sfx('go',G.player,.7);
        }
        for (let i=drops.length-1; i>=0; i--) { const d = drops[i], t0 = d.t; d.t = G.clock-d.at; const k = Math.min(1,d.t/C.fall); d.g.position.y = 9*(1-k*k)+(k===1 ? Math.max(0,.5*Math.sin(Math.min(1,(d.t-C.fall)/.24)*PI)) : 0);
          if (t0<C.fall && d.t>=C.fall) { G.fx.puff({ x:d.g.position.x, y:.2, z:d.g.position.z },0xe8d2ad,12); G.fx.shake(.12); G.fx.sfx('chest',d.g,.6); } if (d.t>C.fall+.3) { d.g.position.y = 0; drops.splice(i,1); } }
      },
    };
  }

  // 鍵を1本取るたびに、床へ新しい敵の組が来る（MAP.calls）。行き先に立たせて、静かになった床を「帰り道」にしない。自分が近い組は、離れるまで待つ
  function buildCalls(G, soldier, gear, gunner, rand, squads) {
    const C = MAP.calls, wait = []; let seen = 0, say = 0;
    const spawn = spawner(G,soldier,gear,gunner,rand,squads);
    return (p,keys) => {
      if (keys.taken>seen) {
        seen = keys.taken; say = G.clock+C.wait;
        // 前の組が残っている行き先には、重ねて出さない
        if (keys.complete) wait.push([C.at.gate,C.last]); else for (const name of keys.names) if (seen>1 || !wait.some(w => w[0]===C.at[name])) wait.push([C.at[name],seen>1 ? C.second : C.first]);
      }
      if (say && G.clock>say) { say = 0; G.fx.toast('あたらしい てきが やってきた！'); G.fx.sfx('go',G.player,.7); }
      for (let i=wait.length-1; i>=0; i--) {
        const [[x,z,yaw],list] = wait[i], X = FLOOR.X(x), Z = FLOOR.Z(z); if (Math.hypot(p.x-X,p.y,p.z-Z)<C.far) continue;
        wait.splice(i,1); const s = Math.sin(yaw), c = Math.cos(yaw);
        for (const [k,u,v] of list) { const e = spawn(k,X+c*u+s*v,Z-s*u+c*v); G.fx.puff(e.pos,0xffffff,8); }
      }
    };
  }

  function castleEnemies(G, soldier, gear, gunner, rand, squads) {
    // 城：中庭に兵2、南の城壁から見おろす砲兵、北の城壁の道にゼンマイ。
    const { soldiers, gear:patrol, gunner:lookout } = MAP.castle.guards;
    for (const [x,z] of soldiers) squads.soldiers.push(addDanboru(G, soldier, x + .8 * (rand() - .5), z, rand, squads.soldiers));
    squads.gears.push(addZenmai(G, gear, ...patrol, rand, squads.gears, MAP.castle.wall));
    squads.gunners.push(addKeshigomu(G, gunner, ...lookout, rand, squads.gunners, MAP.castle.wall));
  }

  function addZenmai(G, model, x, z, rand, squad, y = 0, extra) {
    const mesh = enemyMesh(model);
    const data = { x, z, rand, squad, step: 0, wait: .4 + rand(), tx: x, tz: z, returning: false, detour: 0,
      wind: 0, rush: 0, dizzy: 0, rest: 0, cool: 0 };
    for (const name of ['spin', 'gear', 'key', 'foot1', 'foot-1', 'wing1', 'wing-1', 'warning', 'stars']) {
      data[name] = mesh.getObjectByName(name);
    }
    return G.enemy.add({
      name: 'ゼンマイ歯車ペンギン', x, z, y, yaw: Math.atan2(RAMP.x - x, RAMP.end - z),
      r: .5, h: 1.35, hp: 24, weight: 1, mesh, data, update: updateZenmai,
      onHit(h, e) {
        if (data.dizzy > 0) h.dmg *= 1.5;
        if (h.ub && data.wind > 0) stopRush(e);  // つかまれている間は本体が update を止める
      },
      onDie(e) {
        stopRush(e);
        data.stars.visible = false;
      },
      ...extra,
    });
  }

  function stopRush(e) {
    const d = e.data;
    d.warning.visible = e.armor = false;
    e.solid = true;
    d.wind = d.rush = d.spin.rotation.y = 0;
    if (e.alive) e.state = 'idle';
  }

  const CHARGE = { r: .5 + .7, arc: 140, dmg: 12, kb: 6.5, cd: .6 };
  function updateZenmai(dt, e, G) {
    const d = e.data, p = G.player;
    const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
    e.vel.set(0, 0, 0);
    showEnemy(e, dist, G);
    if (d.asleep || !e.mesh.visible) { stopRush(e); return; }
    d.rest = Math.max(0, d.rest - dt);
    d.cool = Math.max(0, d.cool - dt);
    d.dizzy = Math.max(0, d.dizzy - dt);
    d.teeter = Math.max(0, (d.teeter || 0) - dt); d.stroll = false;
    if (e.busy || !p.alive || d.dizzy > 0) {
      stopRush(e);
    } else if (e.armor) {
      // wall は前のコマに進んだ結果。最後の一歩の衝突も時間切れより先に見る。
      if (e.wall && e.wall.x * d.fx + e.wall.z * d.fz < -.5) {
        stopRush(e);
        d.dizzy = e.stun = 1.5;
        G.fx.shake(.09);
      } else if (atEdge(e, G, d.fx, d.fz)) {
        // ふちで急に止まって、前のめりによろける（すき）。
        stopRush(e);
        d.dizzy = d.teeter = 1.3; d.cool = 2;
        G.fx.puff({ x:e.pos.x + d.fx * .5, y:e.pos.y, z:e.pos.z + d.fz * .5 }, 0xe8d2ad, 5);
      } else if (d.rush <= 1e-6) {
        stopRush(e);
        d.rest = 1; d.cool = 2;
      }
    } else if (d.wind > 0) {
      if (d.wind > .3 + 1e-6) e.face(p.pos.x, p.pos.z, 2, Math.min(dt, d.wind - .3));
      d.wind -= dt;
      if (d.wind <= 1e-6) {
        d.wind = 0; d.warning.visible = false;
        d.fx = Math.sin(e.yaw); d.fz = Math.cos(e.yaw);
        // 押し合いで相手を運んだり、進路をそらされたりしないようにする。
        e.armor = true; e.solid = false;
        d.rush = 1.1;
      }
    } else if (!d.rest) {
      if (!returnHome(e, dt, 2.4)) {
        if ((d.bed || (!d.give && dist <= 14)) && G.enemy.sees(e, p)) {
          const angle = e.face(p.pos.x, p.pos.z, 6, dt);
          if (dist > 10) e.vel.set(dx * 2.4 / dist, 0, dz * 2.4 / dist);
          else if (dist < 4) e.vel.set(-dx, 0, -dz).setLength(1.5);
          else if (!d.cool && angle < .1 && e.ground && Math.abs(p.pos.y - e.pos.y) < 2.5 && !d.squad.some(o => o.alive && o.state === 'attack')) {
            e.state = 'attack'; d.wind = .8; d.warning.visible = true;
            G.enemy.tell(e);
          }
        } else patrol(e, dt, 1.5);
      }
      avoidWall(e, G);
      mindEdge(e, G, dt, dx, dz);
    }
    if (e.armor) {
      const speed = 11 * Math.min(1, d.rush / dt);
      e.vel.set(d.fx * speed, 0, d.fz * speed);
      G.enemy.strike(e, CHARGE);
      d.rush -= dt;
    }
    poseZenmai(e, dt);
  }

  function poseZenmai(e, dt) {
    const d = e.data, speed = e.vel.length();
    d.key.rotation.z += dt * (d.wind ? 24 : e.armor ? 12 : 1.4);
    d.gear.rotation.z -= dt * (2 + speed);
    d.stars.visible = d.dizzy > 0;
    d.stars.rotation.z += dt * 6;
    if (e.armor) d.spin.rotation.y += dt * 25;
    d.spin.rotation.x = d.wind ? -.16 * (1 - d.wind / .8) : d.teeter > 0 ? Math.min(1, d.teeter * 3) * (.2 + .16 * Math.sin(d.teeter * 15)) : 0;
    d.step += dt * speed * 6;
    const step = speed && !e.armor ? Math.sin(d.step) : 0;
    d.spin.rotation.z = step * .09 + d.rest * .23 * Math.sin(d.rest * 14);
    for (let side = -1; side <= 1; side += 2) {
      d['foot' + side].position.set(side * .16, .07 + Math.max(0, step * side) * .07, .04 + step * side * .1);
      d['wing' + side].rotation.z = side * (e.armor ? 1.55 : d.wind ? 1.55 - d.wind * 1.4 : d.teeter > 0 ? 1.1 + .5 * Math.sin(d.teeter * 30 + side) : .43 + step * .12);
    }
  }

  // ----- けしごむ砲兵。動きが同じ小さい部品は頂点の色で塗り分けて1回で描く -----
  function makeKeshigomu(G, tex) {
    const T = G.THREE, { BX, toonMat } = G.util, model = new T.Group();
    const ink = toonMat(0xffffff, { vcol: true, shade: 0xa9aaca });
    // 作者の指定でこの敵は参考絵の白い消しゴムと、左右のチューリップにする。
    // 上半分に顔、下半分に紙のケースの前と後ろを描き、1枚に収める。
    const white = 0xf9f8f2, blue = 0x397fbd, gold = 0xffcf60;
    const map = tex(256, 256, c => {
      c.fillStyle = '#f9f8f2'; c.fillRect(0, 0, 256, 256);
      c.lineJoin = c.lineCap = 'round';
      for (const side of [-1, 1]) {
        c.save(); c.translate(76, 2); c.scale(side, 1);
        // 丸い白目と少し内寄りの瞳、先の細い眉。
        c.strokeStyle = '#1b1821'; c.lineWidth = 2.3;
        c.fillStyle = '#fff';
        c.beginPath(); c.ellipse(33, 74, 12, 12.7, 0, 0, 2 * PI); c.fill(); c.stroke();
        c.fillStyle = '#17151b';
        c.beginPath(); c.arc(32, 74, 7, 0, 2 * PI); c.fill();
        c.fillStyle = '#ffce61'; c.beginPath();
        c.moveTo(17, 53); c.lineTo(47, 39); c.lineTo(51, 50); c.lineTo(19, 59); c.closePath();
        c.fill(); c.stroke();
        c.strokeStyle = '#e98e96'; c.lineWidth = 2.1;
        c.shadowColor = '#ff95a6'; c.shadowBlur = 6;
        c.beginPath(); c.moveTo(40, 98); c.lineTo(46, 91); c.lineTo(47, 98);
        c.lineTo(54, 91); c.lineTo(55, 98); c.lineTo(61, 92); c.stroke();
        c.restore();
      }
      c.fillStyle = '#397fbd'; c.fillRect(0, 148, 256, 108);
      for (const x of [64, 192]) {
        c.fillStyle = '#f9f8f2'; c.fillRect(x - 20, 148, 40, 108);
      }
      c.strokeStyle = '#f4faff'; c.lineWidth = 2.2;
      for (const side of [-1, 1]) {
        c.save(); c.translate(64 + side * 40, 197); c.scale(side, 1);
        c.beginPath(); c.moveTo(-10, -6); c.lineTo(-5, 0); c.lineTo(-1, -5);
        c.lineTo(2, 2); c.lineTo(10, -3); c.bezierCurveTo(12, 25, -16, 20, -10, -6);
        c.moveTo(0, 16); c.quadraticCurveTo(-4, 23, -6, 38);
        c.quadraticCurveTo(-14, 30, -12, 21); c.quadraticCurveTo(-5, 26, -6, 38);
        c.quadraticCurveTo(4, 34, 10, 24); c.quadraticCurveTo(0, 25, -6, 38);
        c.stroke(); c.restore();
      }
    });
    const print = toonMat(0xffffff, { map, shade: 0xb6c5dd });
    // 四隅を丸める。顔と花は前面だけに貼り、ケースの白い帯は背にも回す。
    function eraser(w, h, d, radius, sleeve) {
      const geo = new T.BoxGeometry(w, h, d, 3, 3, 3);
      const { position, normal, uv } = geo.attributes;
      const p = new T.Vector3(), core = new T.Vector3(), n = new T.Vector3();
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i);
        core.set(Math.sign(p.x) * (w / 2 - radius), Math.sign(p.y) * (h / 2 - radius),
          Math.sign(p.z) * (d / 2 - radius));
        // 外側の頂点だけを角の円弧に沿わせる。
        n.set(Math.abs(p.x) > w * .4 ? Math.sign(p.x) : 0, Math.abs(p.y) > h * .4 ? Math.sign(p.y) : 0,
          Math.abs(p.z) > d * .4 ? Math.sign(p.z) : 0).normalize();
        p.copy(core).addScaledVector(n, radius);
        position.setXYZ(i, p.x, p.y, p.z);
        const front = normal.getZ(i) > 0, back = normal.getZ(i) < 0;
        normal.setXYZ(i, n.x, n.y, n.z);
        if (sleeve) {
          const u = front ? 64 + 120 * p.x / w : back ? 192 + 120 * p.x / w : 10;
          uv.setXY(i, u / 256, (62 + p.y / h * 110) / 256);
        } else if (front) uv.setXY(i, (76 + p.x / w * 146) / 256, (188 + p.y / h * 130) / 256);
        else uv.setXY(i, .8, .8);
      }
      return geo;
    }
    part(G, model, 'head', eraser(.59, .54, .42, .07, false), print, 0, 1.135, 0, true).castShadow = true;
    part(G, model, 'sleeve', eraser(.62, .66, .446, .013, true), print, 0, .53, 0, true).castShadow = true;
    // 消しゴムの下端と、くちばし・しっぽ・肩の台を一緒に縁取る。台は弾には付けない。
    const tail = new T.LatheGeometry([[0, 0], [.105, .055], [.086, .136], [0, .227]]
      .map(([x, y]) => new T.Vector2(x, y)), 8).rotateX(-1.23);
    const body = painted(T, [
      [eraser(.59, .18, .42, .046, false), white, 0, .204, 0],
      [new T.CylinderGeometry(.009, .091, .132, 4).rotateX(PI / 2).scale(1, .76, 1), gold, 0, 1.022, .274],
      [tail, white, 0, .197, -.165],
      [BX(.085, .25, .102).rotateZ(.74), 0xc5965c, -.369, .868, .024],
    ]);
    part(G, model, 'body', body, ink, 0, 0, 0, true);
    const wing = painted(T, [
      [BX(.104, .35, .197), 0x265d92, 0, -.148, 0],
      [BX(.109, .324, .192), blue, 0, -.143, .009],
      [BX(.088, .083, .18), white, 0, -.363, 0],
    ]);
    const foot = painted(T, [
      [cut(T, [[-.085, -.085], [.085, -.085], [.115, .13], [.056, .105], [0, .17], [-.056, .105], [-.115, .13]], .044).rotateX(PI / 2), gold, 0, -.038, .025],
      [new T.CylinderGeometry(.046, .046, .128, 8), 0xecad47, 0, .024, 0],
    ]);
    for (const side of [-1, 1]) {
      part(G, model, 'wing' + side, wing, ink, side * .342, .74, 0).rotation.z = side * .46;
      part(G, model, 'foot' + side, foot, ink, side * .155, .06, .05);
    }
    // 六角の緑の軸、削り出した木と芯、真鍮の金具。弾にも同じ鉛筆を縮めて使う。
    const pencil = painted(T, [
      [new T.CylinderGeometry(.098, .098, .92, 6).rotateX(PI / 2), 0x548e57, 0, 0, .17],
      [new T.CylinderGeometry(.039, .098, .16, 6).rotateX(PI / 2), 0xeebf8d, 0, 0, .71],
      [new T.CylinderGeometry(.01, .039, .07, 6).rotateX(PI / 2), 0x302c34, 0, 0, .825],
      [new T.CylinderGeometry(.119, .119, .095, 8).rotateX(PI / 2), 0xd4a463, 0, 0, .028],
      [new T.CylinderGeometry(.11, .11, .07, 6).rotateX(PI / 2), 0xe6bd80, 0, 0, -.29],
      [new T.CylinderGeometry(.054, .054, .02, 6).rotateX(PI / 2), 0x41372f, 0, 0, -.33],
    ]);
    const barrel = part(G, model, 'barrel', pencil, ink, -.455, .99, 0, true);
    const flash = part(G, barrel, 'flash', new T.SphereGeometry(.114, 8, 6),
      new T.MeshBasicMaterial({ color: 0xffed67 }), 0, 0, .86);
    part(G, flash, 'halo', new T.SphereGeometry(.19, 8, 6),
      new T.MeshBasicMaterial({ color: 0xffa121, transparent: true, opacity: .46, depthWrite: false }), 0, 0, 0);
    flash.visible = false;
    return model;
  }

  function addKeshigomu(G, model, x, z, rand, squad, y = G.col.groundAt(x, z)) {
    const mesh = enemyMesh(model), barrel = mesh.getObjectByName('barrel');
    const bullet = barrel.clone(false);
    bullet.name = 'pencil-shot'; bullet.scale.set(.77, .77, .52);
    const data = { squad, barrel, flash: mesh.getObjectByName('flash'), wind: 0, cool: 0, step: 0,
      from: new G.THREE.Vector3(), dir: new G.THREE.Vector3(), bullet };
    for (const name of ['wing1', 'wing-1', 'foot1', 'foot-1']) data[name] = mesh.getObjectByName(name);
    return G.enemy.add({
      name: 'けしごむ砲兵', x, z, y, yaw: -PI / 2,
      r: .5, h: 1.4, hp: 18, weight: .8, mesh, data, update: updateKeshigomu,
      onHit(h, e) { if (h.ub) cancelAim(e); },
      onDie: cancelAim,
    });
  }

  function cancelAim(e) {
    const d = e.data;
    d.wind = 0; d.flash.visible = false;
    if (e.alive) e.state = 'idle';
  }

  // 肩の位置から照準を合わせる。銃口の位置も、弾の向きもここで固定する。
  function aim(e, target) {
    const d = e.data;
    const b = d.barrel.position;
    d.from.set(b.x * Math.cos(e.yaw), b.y, -b.x * Math.sin(e.yaw)).add(e.pos);
    d.dir.copy(target).sub(d.from); d.dir.y += .85;
    d.dir.normalize();
    d.barrel.rotation.set(-Math.asin(d.dir.y), Math.atan2(d.dir.x, d.dir.z) - e.yaw, 0, 'YXZ');
    d.from.addScaledVector(d.dir, .86);
  }

  function updateKeshigomu(dt, e, G) {
    const d = e.data, p = G.player;
    const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
    e.vel.set(0, 0, 0);
    showEnemy(e, dist, G);
    if (d.asleep || !e.mesh.visible || e.busy || !p.alive) { cancelAim(e); return; }
    d.cool = Math.max(0, d.cool - dt);
    const train = G.clock < d.trainUntil;
    if (!train && Math.abs(p.pos.y - e.pos.y) > 3 && (dist > 18 || !G.enemy.sees(e, p))) { cancelAim(e); return; }
    if (train) {
      cancelAim(e);
      walk(e, e.pos.x+d.trainX, e.pos.z+d.trainZ, 3.2, dt);
    } else if (dist < 6) {
      cancelAim(e);
      e.face(p.pos.x, p.pos.z, 6, dt);
      e.vel.set(-dx, 0, -dz).setLength(1.6);
      holdEdge(e, G);
    } else if (d.wind > 0) {
      if (d.wind > .2 + 1e-6) {
        e.face(p.pos.x, p.pos.z, 6, dt);
        aim(e, p.pos);
      }
      d.wind -= dt;
      d.flash.scale.setScalar(1.4 - d.wind * 1.5);
      if (d.wind <= 1e-6) {
        cancelAim(e);
        d.shot = G.enemy.shot(e, { from: d.from, dir: d.dir, mesh: d.bullet, spd: 14, dmg: 7, kb: 3, life: 2 });
        d.cool = 2.2;
      }
    } else if ((d.bed || dist <= 18) && G.enemy.sees(e, p)) {
      const angle = e.face(p.pos.x, p.pos.z, 6, dt);
      if (dist > 14 || dist < 8) {
        e.vel.set(dx, 0, dz).setLength(dist > 14 ? 1.6 : -1.6);
        // 撃つ場所を選ぶときは、低い段も降りない。
        if (G.col.groundAt(e.pos.x + e.vel.x * .4, e.pos.z + e.vel.z * .4, e.pos.y) < e.pos.y - .4) e.vel.set(0, 0, 0);
      }
      if (!e.vel.lengthSq() && !d.cool && angle < .1 && e.ground && dist <= 14) {
        let active = 0;
        for (const other of d.squad) if (other.data.wind || other.data.shot?.alive) active++;
        if (active < 2) {
          aim(e, p.pos);
          d.wind = .6; d.flash.visible = true; d.flash.scale.setScalar(.5);
          e.state = 'attack'; G.enemy.tell(e);
        }
      }
    }
    if (e.vel.lengthSq()) d.step += dt * 10;
    const step = e.vel.lengthSq() ? Math.sin(d.step) : 0;
    d.barrel.position.z = -.18 * Math.max(0, (d.cool - 2) * 5);
    for (let side = -1; side <= 1; side += 2) {
      d['foot' + side].position.set(side * .155, .06 + Math.max(0, step * side) * .07, .05 + step * side * .1);
      d['wing' + side].rotation.x = d.wind && side < 0 ? -1.38 : step * side * .48;
    }
  }

  // ビー玉3色と鉄の玉を、1枚の模様にまとめる（区間1と区間3で使う）。ball(n,m) は4種類の玉の形（3 が鉄）
  function marbleSkin(G, tex) {
    const T = G.THREE, { M } = G.util;
    const IRON = 3, hue = [0x2f7fd6,0x2f9a57,0xe0762a,0x59616d], css = n => '#'+n.toString(16).padStart(6,'0');
    // 1枚の絵に、上は玉のもよう4つ、下は塔の看板（絵の枚数を増やさないため）
    const SIGN = { name:[0,258,1024,94,'★ クレーンゲーム ★',84,'#7d2f86','#ffe27a'], hole:[0,358,512,116,'おとしぐち',75,'#f2b32c','#35224f'], out:[514,358,510,116,'とりだしぐち',65,'#f2b32c','#35224f'], tower:[0,480,512,128,'ビー玉の とう',76,'#7d2f86','#ffe27a'] }, HIGH = 612;
    const swirl = tex(1024,HIGH,c => { for (const [k,[x,y,w,h,text,size,back,fore]] of Object.entries(SIGN)) {
      c.fillStyle = back; c.fillRect(x-1,y-2,w+2,h+4); if (k==='tower') { c.strokeStyle = '#ffd75e'; c.lineWidth = 10; c.strokeRect(x+7,y+7,w-14,h-14); }
      c.fillStyle = fore; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${size}px ${FONT}`; c.fillText(text,x+w/2,y+h*.54);
    } c.scale(4,1); hue.forEach((color,i) => {
      c.save(); c.beginPath(); c.rect(0,i*64,256,64); c.clip(); c.fillStyle = css(color); c.fillRect(0,i*64,256,64);
      if (i===IRON) {   // 鉄の玉：明るい帯と、びょう
        c.fillStyle = '#3d434d'; c.fillRect(0,i*64+22,256,20); c.fillStyle = '#c9a24a'; c.fillRect(0,i*64+20,256,3); c.fillRect(0,i*64+41,256,3);
        c.fillStyle = '#aeb6c2'; for (let x=16; x<256; x+=32) { c.beginPath(); c.ellipse(x,i*64+32,4.5,6,0,0,2*PI); c.fill(); }
        c.restore(); return;
      }
      for (const [y,h,a,n,col] of [[14,15,7,2,'rgba(255,255,255,.75)'],[24,7,8,2,'rgba(20,20,50,.4)'],[44,13,8,1,'rgba(255,244,205,.85)'],[53,5,7,1,'rgba(20,20,50,.35)']]) {
        c.fillStyle = col; c.beginPath();
        for (let x=0; x<=256; x+=8) c.lineTo(x,i*64+y+a*Math.sin(x/256*2*PI*n));
        for (let x=256; x>=0; x-=8) c.lineTo(x,i*64+y+h+a*Math.sin(x/256*2*PI*n+.7));
        c.fill();
      }
      c.restore();
    }); });
    const label = new T.MeshBasicMaterial({ map:swirl }), sign = (k,w,h) => { const g = new T.PlaneGeometry(w,h), uv = g.attributes.uv, [x,y,a,b] = SIGN[k]; for (let i=0; i<uv.count; i++) uv.setXY(i,(x+uv.getX(i)*a)/1024,1-(y+(1-uv.getY(i))*b)/HIGH); return g; };
    const glass = M(0xffffff,{ map:swirl, roughness:.1 }), ball = (n,m) => hue.map((_,i) => { const g = new T.SphereGeometry(1,n,m), uv = g.attributes.uv; for (let k=0; k<uv.count; k++) uv.setY(k,1-(i+.03+.94*(1-uv.getY(k)))*64/HIGH); return g; });
    return { IRON, hue, glass, ball, sign, label };
  }
  // ----- ビー玉の塔（2026-12-28 Claude。docs/next.md の D）。今は区間1「ビー玉の坂」だけの動く見本で、ためしの部屋に置く -----
  // 図面は今の本棚と同じ 14×44m：u は西の壁から東へ（0〜14。東のくぼみだけ外へ出る）、v は まん中から南へ。入口は北東の床。
  // 坂3本を折り返して 10.2m 上がる。西の坂ほど高いので、落ちても1本下の坂（か床）で止まる。大玉は同じ道を上から下まで転がる。
  // 2026-12-31 作者「狭すぎて普通にしてても当たる」→ 道を 4 → 4.6m に広げ、ビー玉を小さくして右か左に寄せた（side）。赤い帯のない側にいれば当たらない
  const MARBLE = { w:14, d:44, half:15.2, rise:3.4, x:[11.6,7,2.4], road:4.6, slab:.35, rail:{ w:.3, h:.8 }, turn:.5,
    // くぼみ：[坂, 東 1・西 -1, v]。w は坂にそった幅、d は奥行き。1本目と2本目の西のくぼみは、となりの坂の下の洞（room：坂の下がわへ、カメラが入る分だけ広げる長さ）
    niche:{ w:3.04, d:1.9, room:3.04, at:[[0,-1,-7.6],[0,1,0],[0,1,7.6],[1,-1,7.6],[1,1,0],[1,1,-7.6],[2,1,0],[2,1,7.6]] },
    guards:[[1,1,0],[1,1,-7.6]],
    // 大玉：r 半径・lane 坂の速さ・bend 曲がり角の速さ・every 出る間かく。小玉：横に3つならぶ（gap の間かく）。after は大玉の何秒あとか、skip は大玉いくつに1回か。iron：大玉いくつに1つが鉄の玉か（たたいてもガードしても止まらない。くぼみか回避）
    big:{ r:1.05, side:.92, lane:7, bend:5.4, every:4.1 }, heavy:1.35, small:{ r:.5, speed:7.6, gap:1.35, after:2, skip:2 }, iron:4,
    accel:7, brake:12, coast:2, slow:3, hit:{ dmg:10, kb:7, up:9 }, tap:{ dmg:5, kb:5 }, bowl:{ dmg:40, kb:10, up:9 },
    // coast：打ち返した玉が上がるときの減り方（小さいほど遠くまで上がり、次の玉とぶつかって割れる）。slow：これより遅い玉は当たらない
    // たたいたとき：base と per×威力 で上へもどる（max まで）。far より遠くからの弾は、威力×shot だけ おそくなる。push は上がわからたたいたとき。ahead は当たりを玉より前に出す長さ（早めにふっても当たる）。late は、玉へ向けてふり始めてからこの秒数は 玉が当たらない（ぎりぎりでも打ち返せる）
    back:{ base:9.5, per:.25, max:14, far:5, shot:1.1, push:13, ahead:1, guard:5, late:.24 }, jam:6, warn:11, reach:14, body:.42, mercy:2.2 };   // body：大玉に当たる体の太さ（柵の上を歩いても当たる）。mercy：大玉に飛ばされたあと、小玉が当たらない秒数（起き上がりに重ねない）
  function buildMarbleRun(G, at, { soldier, captain, tex, rand, skin, tower }) {   // tower：本物の塔に積むとき（上に区間2の床があり、玉は屋上の砲兵長がパイプで落とす）
    const T = G.THREE, C = MARBLE, { M, clamp } = G.util, H = C.half, W = C.road/2, R = (C.x[0]-C.x[1])/2, b0 = C.x[0]-W, b1 = C.x[1]-W, { niche:N, rail, slab } = C;
    const map = plan({ x:at.x, z:at.z, scale:1 },C.w/2,0,C.w,C.d), group = map.group(G,'marble-run');
    const cube = boxes(G,group,tower ? openBox(G) : undefined), kit = boxes(G,group), { box, plain } = kit, round = boxes(G,group,new T.CylinderGeometry(.5,.5,1,16).rotateZ(PI/2)), pole = boxes(G,group,noBase(new T.CylinderGeometry(.5,.5,1,10)));
    const wood = [0xc9975c,0xbd8a50,0xd3a468,0xc4914f], accent = [0x3b78b8,0xc94f3a,0xdc9c34,0x4f9a62], rails = [0x2f9a57,0x2e63b8,0xc8442f], teal = 0x35cdb0;
    const lean = Math.atan2(C.rise,2*H), top = C.rise*3;
    // k 本目の坂の高さ。1・3本目は南へ、2本目は北へ上がる
    const level = (k,v) => C.rise*(k+(clamp(k===1 ? -v : v,-H,H)+H)/(2*H));
    const holes = (k,s) => N.at.filter(n => n[0]===k && n[1]===s).map(n => n[2]).sort((a,b) => a-b);
    // くぼみの v の範囲。洞は坂の下がわへ広い
    const gap = v => [v-N.w/2,v+N.w/2], cave = (k,v) => k===1 ? [v-N.w/2,v+N.w/2+N.room] : [v-N.w/2-N.room,v+N.w/2];
    // -H〜H から、くぼみ（範囲の一覧）をぬいた残り
    function spans(list) {
      const out = []; let a = -H;
      for (const [b,c] of list) { out.push([a,b]); a = c; }
      return out.concat([[a,H]]);
    }
    const solid = (u0,u1,v0,v1,y0,y1,o) => map.box(G,{ x:(u0+u1)/2, z:(v0+v1)/2, w:u1-u0, d:v1-v0, y0, h:y1, ...o });
    // 坂の当たり：u のまん中・幅・v の範囲・坂の面からの高さ up・厚み（なければ床まで）
    const slope = (k,u,w,a,b,up = 0,thick) => G.col.ramp({ x:map.X(u), z:map.Z((a+b)/2), w, d:b-a, h:level(k,a)+up, h1:level(k,b)+up, thick, ...(thick ? { see:up>0 } : {}) });
    // 坂にそった箱（見た目）。y は坂の面からの、箱の上の面の高さ
    const board = (k,u,w,a,b,y,t,color,shadow = false) => box(u,level(k,(a+b)/2)+y-t/2,(a+b)/2,w,t,(b-a)/Math.cos(lean),color,0,plain,shadow,k===1 ? lean : -lean);
    let seed = 0; const tone = () => (seed = (seed*7+3)%31)%6===0 ? accent[seed%4] : wood[seed%4];
    // 積み木の壁：u・v・高さで切り分けた木の積み木
    function stack(u0,u1,v0,v1,y1,nu,nv) {
      const du = (u1-u0)/nu, dv = (v1-v0)/nv, rows = Math.max(1,Math.round(y1/1.7)), dy = y1/rows;
      for (let i=0; i<nu; i++) for (let j=0; j<nv; j++) for (let r=0; r<rows; r++) if (!i || i===nu-1 || !j || j===nv-1) box(u0+du*(i+.5),dy*(r+.5),v0+dv*(j+.5),du-.04,dy-.04,dv-.04,tone());
      box((u0+u1)/2,y1/2,(v0+v1)/2,u1-u0-.1,y1-.1,v1-v0-.1,0x7d5430);
    }
    const curb = (u0,u1,v0,v1,y,color) => { solid(u0,u1,v0,v1,y-.1,y+rail.h); box((u0+u1)/2,y+rail.h/2-.15,(v0+v1)/2,u1-u0+.05,rail.h+.3,v1-v0+.05,color,0,plain,true); };
    const deck = (u0,u1,v0,v1,y) => { const n = Math.round((v1-v0)/1.13); for (let i=0; i<n; i++) box((u0+u1)/2,y-.09,v0+(v1-v0)*(i+.5)/n,u1-u0,.2,(v1-v0)/n-.05,wood[(i*3+1)%4]); };

    // ----- 坂3本と、その下の積み木 -----
    const cols = 20, cw = 2*H/cols;
    C.x.forEach((u,k) => {
      const under = k ? holes(k-1,-1).map(v => cave(k-1,v)) : [], inNiche = v => under.some(([a,b]) => v>a && v<b);
      for (const [a,b] of spans(under)) slope(k,u,C.road,a,b);
      for (const [a,b] of under) { slope(k,u,C.road,a,b,0,slab); solid(u-W,u+W-N.d,a,b,0,Math.min(level(k,a),level(k,b))-slab); }
      for (let j=0; j<cols; j++) {
        const a = -H+j*cw, b = a+cw, v = (a+b)/2, open = inNiche(v), right = open ? u+W-N.d : u+W, high = Math.min(level(k,a),level(k,b))-.24;
        board(k,u,C.road,a+.02,b-.02,0,.26,wood[(j*3+k)%4]);
        for (let y=0, r=0; y<high-.12; y+=1.7, r++) {
          const h = Math.min(1.7,high-y), color = tone(); if (k && !open && y+h<Math.min(level(k-1,a),level(k-1,b))-.4 && !holes(k-1,-1).some(c => v>cave(k-1,c)[0]-cw && v<cave(k-1,c)[1]+cw)) continue;   // 手前の坂にかくれる
          cube.box((u-W+right)/2,y+h/2,v,right-u+W-.03,h-.04,cw-.04,color);
          // 東の面に見える、丸い穴の積み木（ビー玉ころがしの おもちゃらしく）
          if (h>1.2 && !open && (j*7+r*4+k*3)%5===0 && y+h/2>(k ? level(k-1,v)+1.5 : 0)) { round.box(u+W,y+h/2,v,.03,1.04,1.04,0xe2bb82); round.box(u+W+.01,y+h/2,v,.03,.78,.78,0x4d2f1a); }
        }
      }
      for (const s of k===2 ? [1] : [-1,1]) for (const [a,b] of spans(holes(k,s).map(gap))) {
        const x = u+s*(W-rail.w/2);
        slope(k,x,rail.w,a,b,rail.h,rail.h+.2); board(k,x,rail.w+.05,a,b,rail.h,rail.h+.36,rails[k],true);
      }
    });
    // 3本目の西は、とび乗れない高さ（坂の面から 2.9m）の うすい積み木の壁
    slope(2,.2,.4,-H,H,2.9); for (let j=0; j<cols; j++) { const v = -H+(j+.5)*cw, h = level(2,v)+2.8+.08*(j%3-1); for (let y=level(2,v)-.6; y<h; y+=1.45) { const t = Math.min(1.45,h-y); cube.box(.2,y+t/2,v,.4,t-.04,cw-.04,tone()); } }

    // ----- くぼみ：緑の床と、上に玉のついた柱2本が目印 -----
    for (const [k,s,v] of N.at) {
      const y = level(k,v), inner = C.x[k]+s*W, outer = inner+s*N.d, u0 = Math.min(inner,outer), u1 = Math.max(inner,outer), hole = s<0 && k<2, [a,b] = hole ? cave(k,v) : gap(v), mid = (a+b)/2, hang = s>0;
      solid(u0,u1,a,b,hang ? y-slab : 0,y); box((u0+u1)/2,y-.16,mid,N.d,.32,b-a,0xa8743f,0,plain,true); box((u0+u1)/2,y+.012,v,N.d-.24,.03,N.w-.3,teal);
      for (const d of [-1,1]) for (const w of [-1,1]) box((u0+u1)/2+d*.2,y+.035,v+w*.42,.62,.03,.16,0xeafff6,-s*w*d*.62);
      if (hole) { box(inner+s*(N.d-.02),y+1.2,mid,.05,2.4,b-a,0x6b4527); box(inner-.02,Math.min(level(k+1,a),level(k+1,b))-slab-.2,mid,.12,.4,b-a,teal); }
      else {
        curb(s>0 ? outer-.2 : outer,s>0 ? outer : outer+.2,a,b,y,teal);
        for (const e of [a+.1,b-.1]) curb(u0,u1,e-.1,e+.1,y,teal);
        for (const e of [a+.1,b-.1]) { pole.box(inner+s*.12,y+1.05,e,.2,2.1,.2,0xe9d3a4); pole.box(inner+s*.12,y+2.2,e,.42,.34,.42,teal); }
        if (hang && !k && y-slab<1.65) { solid(u0,u1,a,b,0,y-slab); stack(u0,u1,a,b,y-slab,2,2); }   // 低い所は下をふさぐ（しゃがんでもぐれる すき間を作らない）
        else if (hang && !k) { const e = inner+1.5; pole.box(e,(y-slab)/2,v,.5,y-slab,.5,0xc94f3a); G.col.box({ x:map.X(e), z:map.Z(v), w:.38, d:.38, h:y-slab }); }
        if (hang && k) for (const e of [-1,1]) box(inner+.5,y-.62,v+e*1.1,.9,.2,.2,0x8a5a30,0,plain,false,0);
      }
    }

    // ----- 折り返しの広場（A 南 3.4m・B 北 6.8m・C 南 10.2m＝この区間の終わり）-----
    const [yA,yB,yC] = [C.rise,C.rise*2,top], E = C.d/2, r = .3;
    solid(b1,13.9,H,E,0,yA); stack(b1,13.9,H,E,yA-.2,5,4); deck(b1,13.9,H,E,yA);
    curb(13.9-r,13.9,H,E,yA,rails[0]); curb(b1,13.9-r,E-r,E,yA,rails[1]);
    solid(0,b0,-E,-H,0,yB); stack(0,b0,-E,-H,yB-.2,5,4); deck(0,b0,-E,-H,yB);
    curb(b0-r,b0,-E,-H,yB,rails[1]); curb(r,b0-r,-E,-E+r,yB,rails[2]); curb(0,r,-E,-H,yB,rails[2]);
    solid(0,b1,H,E,0,yC); stack(0,b1,H,E,yC-.2,3,4); solid(b1,9.9,H,E,yC-.4,yC); box((b1+9.9)/2,yC-.3,(H+E)/2,9.9-b1,.24,E-H,0x8a5a30,0,plain,true); deck(0,9.9,H,E,yC);
    curb(9.9-r,9.9,H,E,yC,rails[2]); curb(r,9.9-r,E-r,E,yC,rails[2]); curb(0,r,H,E,yC,rails[2]); curb(b1,9.9-r,H,H+r,yC,rails[2]);
    // 曲がり角のまん中の柱（ここを玉が回る）
    for (const [u,v,y] of [[b0,H+C.turn,yA],[b1,-H-C.turn,yB]]) { pole.box(u,y+1.1,v,.55,2.2,.55,0xe9d3a4); pole.box(u,y+2.3,v,.85,.3,.85,0xdc9c34); G.col.box({ x:map.X(u), z:map.Z(v), w:.5, d:.5, y0:y, h:y+2.2 }); }

    // ----- 玉の道：上の家 → 3本目 → B → 2本目 → A → 1本目 → 床 → 塔の中へ。at(s) は s m 転がった所（u, 床の高さ, v, 進む向き, 坂の番号）-----
    const path = []; let total = 0;
    const seg = (len,lane,f) => { path.push({ s0:total, len, lane, f }); total += len; };
    const line = (u0,v0,u1,v1,lane = -1,y) => { const len = Math.hypot(u1-u0,v1-v0), du = (u1-u0)/len, dv = (v1-v0)/len; seg(len,lane,t => [u0+du*t,lane<0 ? y : level(lane,v0+dv*t),v0+dv*t,du,dv]); };
    const bend = (u,v,a0,a1,y) => { const d = Math.sign(a1-a0); seg(R*Math.abs(a1-a0),-1,t => { const a = a0+d*t/R; return [u+R*Math.cos(a),y,v+R*Math.sin(a),-d*Math.sin(a),d*Math.cos(a)]; }); };
    const q = H+C.turn, house = E-1.42;
    line(C.x[2],house,C.x[2],H,-1,yC); line(C.x[2],H,C.x[2],-H,2); line(C.x[2],-H,C.x[2],-q,-1,yB); bend(b1,-q,PI,2*PI,yB); line(C.x[1],-q,C.x[1],-H,-1,yB);
    line(C.x[1],-H,C.x[1],H,1); line(C.x[1],H,C.x[1],q,-1,yA); bend(b0,q,PI,0,yA); line(C.x[0],q,C.x[0],H,-1,yA);
    line(C.x[0],H,C.x[0],-H,0); line(C.x[0],-H,C.x[0],-q,-1,0); bend(b0,-q,0,-PI/2,0); line(b0,-q-R,b0-1.5,-q-R,-1,0);
    const sink = path[1].s0+path[1].len+.7;   // 小玉が落ちる穴
    function where(s) {
      let i = path.length-1; while (i && path[i].s0>s) i--;
      const p = path[i], [u,y,v,du,dv] = p.f(clamp(s-p.s0,0,p.len)); return { u, y, v, du, dv, lane:p.lane, left:p.len-(s-p.s0) };
    }
    const flat = boxes(G,group,new T.PlaneGeometry(1,1).rotateX(-PI/2)); for (let s=.4, p; s<total-1; s+=p.lane<0 ? .24 : .62) { p = where(s); flat.box(p.u,p.y+.014,p.v,.5,1,p.lane<0 ? .42 : .64,0x8f5e34,Math.atan2(p.du,p.dv),plain,false,p.lane<0 ? 0 : lean); }
    for (const o of [-1,0,1]) pole.box(C.x[2]+o*C.small.gap,yB+.03,-H-.7,1.02,.03,1.3,0x3a2415);   // 小玉が落ちる穴
    // 玉が出る家と、玉が帰る穴（半円のアーチ）
    function arch(u,y,v,yaw,w,h,color) {
      const g = new T.Group(), door = k => { const s = new (k ? T.Path : T.Shape)(), a = k ? w/2 : w/2+.38, b = h-w/2; s.moveTo(-a,0); s.lineTo(-a,b); s.absarc(0,b,a,PI,0,true); s.lineTo(a,0); s.closePath(); return s; };
      const frame = door(false); frame.holes.push(door(true));
      g.position.set(u,y,v); g.rotation.y = yaw; group.add(g);
      G.util.add(new T.Mesh(new T.ExtrudeGeometry(frame,{ depth:.3, bevelEnabled:false, curveSegments:10 }),M(color)),0,0,0,g);
      part(G,g,'dark',new T.ShapeGeometry(new T.Shape(door(true).getPoints(10))),new T.MeshBasicMaterial({ color:0x2a180c }),0,0,.03);
    }
    const hu = C.x[2], hy = tower ? tower.crane-.3-yC : 3.5;
    const ha = .3, hb = tower ? tower.hole[0]-.2 : 4.6; solid(ha,hb,E-2.8,E,yC,yC+hy); box((ha+hb)/2,yC+hy/2,E-1.4,hb-ha,hy,2.8,0xb9824a,0,plain,true); if (!tower) box((ha+hb)/2,yC+hy+.12,E-1.4,hb-ha+.3,.3,3.2,0xc8442f,0,plain,true);
    arch(hu,yC,E-2.8,PI,2.9,tower ? 2.72 : 3.05,0xdc9c34); arch(b0,0,-q-R,PI/2,3.6,3.3,0x3b78b8);
    // 終わりの台（C の東がわ）
    pole.box(7.8,yC+.03,tower ? 17.4 : 18.7,2.2,.06,2.2,0xf0b93a);
    cube.finish(); kit.finish(); pole.finish(); round.finish(); flat.finish();

    // ----- 上で玉を転がす隊長（形は仮：けしごむ砲兵を大きくしただけ）-----
    const boss = captain && captain.clone(); if (boss) { boss.visible = true; boss.scale.setScalar(2.1); boss.rotation.y = PI; boss.position.set(hu,yC+hy+.27,E-1.5); group.add(boss); }
    const wings = boss ? [1,-1].map(s => boss.getObjectByName('wing'+s)) : [], flash = boss?.getObjectByName('flash'); if (flash) flash.visible = false;

    const { IRON, hue, glass, ball } = skin || marbleSkin(G,tex);
    const bigs = ball(22,15), smalls = ball(12,8), red = markPaint(G,0xff1829,.46), lane = new T.PlaneGeometry(2,1).rotateX(-PI/2).translate(0,0,.5);

    // 大玉の寄せ：ビー玉は右・左と かわるがわる（赤い帯のない側にいれば当たらない）。鉄は大きくて、まん中
    const sideOf = n => n%C.iron===C.iron-1 ? 0 : (n%2 ? -1 : 1)*C.big.side;
    let marbles = [], pool = [], live = false, mercy = 0, clang = 0, born = 0, count = 0, now = G.clock, jam = 0, squad = [], run = null, lift = 0;
    const axis = new T.Vector3(), turn = new T.Quaternion();
    function make(small,s,off = 0,color = count%IRON,iron = false) {
      if (iron) color = IRON;
      const m = pool.pop() || { mesh:new T.Mesh(bigs[0],glass), mark:new T.Mesh(lane,red) };
      m.mesh.geometry = (small ? smalls : bigs)[color]; m.mesh.castShadow = m.mesh.receiveShadow = true; m.mesh.name = 'marble'; m.mark.name = 'warning';
      Object.assign(m,{ small, iron, r:small ? C.small.r : iron ? C.heavy : C.big.r, s, off, v:small ? C.small.speed : 5, color:hue[color], hurt:0, by:null, dead:false, roll:0, pos:m.pos || new T.Vector3() });
      m.mesh.scale.setScalar(m.r); group.add(m.mesh,m.mark); m.mark.visible = false;
      m.foe = G.enemy.add({ name:'ビー玉', x:at.x, z:at.z, y:0, r:m.r, h:m.r*2, hp:1e6, weight:1000, armor:true, grab:false, fly:true, solid:false, lock:false, bar:false, map:false, pose:false, data:{ marble:m },
        onHit(h) { struck(m,h); } });
      place(m,0); marbles.push(m); return m;
    }
    function drop(m) { m.foe.remove(); group.remove(m.mesh,m.mark); pool.push({ mesh:m.mesh, mark:m.mark, pos:m.pos }); }
    function clear() { marbles.forEach(drop); marbles = []; for (const e of squad) e.remove(); squad = []; live = false; }
    // 玉を s の所に置き、進んだ分だけ転がす。当たり（foe）は少し前に出す
    function place(m,ds) {
      const p = where(m.s), u = p.u+p.dv*m.off, v = p.v-p.du*m.off; m.at = p;
      m.pos.set(map.X(u),p.y+m.r,map.Z(v)); m.mesh.position.set(u,p.y+m.r,v);
      if (ds) m.mesh.quaternion.premultiply(turn.setFromAxisAngle(axis.set(p.dv,0,-p.du),ds/m.r));
      const k = m.v>0 ? (m.small ? .4 : C.back.ahead) : 0, f = m.foe.pos;
      f.set(m.pos.x+p.du*k,p.y,m.pos.z+p.dv*k); m.foe.vy = 0; m.foe.burnT = 0; m.foe.hp = m.foe.max;
    }
    // たたかれた：下がわからなら上へもどる。上がわからなら速く下る。小玉は割れる
    function struck(m,h) {
      const by = h.by; if (h.silent || !by || m.dead) return;
      if (m.small) { m.dead = 'smash'; m.by = by; return; }
      if (m.iron) { if (G.clock>clang) { clang = G.clock+.5; G.fx.sfx('iron',m,1); G.fx.sparks(m.pos.clone(),0xffd98a,10,6); G.fx.toast('てつの玉は かたい！ くぼみへ！'); } return; }
      const dx = by.pos.x-m.pos.x, dz = by.pos.z-m.pos.z, below = dx*m.at.du+dz*m.at.dv>0, B = C.back, was = m.v;
      if (!below) m.v = Math.max(m.v,B.push);
      else if (Math.hypot(dx,dz)>B.far) m.v = Math.max(-B.base,m.v-h.dmg*B.shot);
      else m.v = -Math.min(B.max,B.base+h.dmg*B.per);
      m.by = by; m.hurt = Math.max(m.hurt,G.clock+.25);
      if (was>=0 && m.v<0) { G.fx.sfx('marble',m,1); G.fx.puff({ x:m.pos.x, y:m.at.y, z:m.pos.z },0xd9b98a,8); if (run && !run.done) run.back++; }
    }
    function smash(m) {
      const p = { x:m.pos.x, y:m.pos.y, z:m.pos.z };
      G.fx.impact(new T.Vector3(p.x,p.y,p.z),m.color,!m.small); G.fx.sparks(m.pos.clone(),m.color,m.small ? 10 : 26,m.small ? 5 : 9); G.fx.sparks(m.pos.clone(),0xffffff,m.small ? 4 : 12,m.small ? 4 : 7); G.fx.sfx('glass',m,m.small ? .5 : 1);
    }
    // 当たっているか：玉のまん中から、体（足もと .45〜背の .7 倍）までの近さ
    function touch(m,p,r,h) {
      const dx = p.x-m.pos.x, dz = p.z-m.pos.z, dy = m.pos.y-clamp(m.pos.y,p.y+Math.min(r,h/2),p.y+Math.max(h*.7,r)), R = m.r+r;
      return dx*dx+dz*dz+dy*dy<R*R;
    }
    function hitPlayer(m) {
      const P = G.player, { clock } = G; if (!P.alive || m.hurt>clock || mercy>clock || !touch(m,P.pos,m.small ? .42 : C.body,1.6)) return;
      const dx = P.pos.x-m.pos.x, dz = P.pos.z-m.pos.z; if ((dx*m.at.du+dz*m.at.dv)*Math.sign(m.v)<-.35*m.r || Math.abs(m.v)<C.slow) return;   // 通りすぎた玉のうしろは当たらない
      if (!m.iron && P.state==='attack' && P.st<C.back.late && -(dx*Math.sin(P.yaw)+dz*Math.cos(P.yaw))>.5*Math.hypot(dx,dz)) return;
      const o = m.small ? C.tap : C.hit, n = G.enemy.area({ x:m.pos.x, y:P.pos.y+.8, z:m.pos.z },m.r+1.2,{ ...o, from:m.foe, hgt:3, ub:m.iron });
      if (n) { m.hurt = clock+1.4; if (run && !run.done) run.hit++; if (m.small) m.dead = 'smash'; else { mercy = clock+C.mercy; G.fx.shake(.25); } }
      else if (P.state==='guard') { m.hurt = clock+.4; if (m.small) m.dead = 'smash'; else m.v = -C.back.guard; }
      else m.hurt = clock+.12;
    }
    function bowl(m) {
      if (Math.abs(m.v)<2) return;
      for (const e of G.enemy.list) {
        if (e.data.marble || !e.alive || !touch(m,e.pos,e.r,e.h)) continue;
        const d = Math.sign(m.v), B = C.bowl; e.kb.set(m.at.du*d*B.kb,0,m.at.dv*d*B.kb); e.vy = B.up; e.ground = false; e.stun = 1.2; e.knock = true;
        G.fx.impact(e.pos.clone().setY(e.pos.y+.8),0xffe08a,true); G.fx.sfx('hit',e); e.damage(B.dmg,m.by && m.by.alive ? m.by : null);
        if (run && !run.done) run.bowl++;
        if (m.by) G.fx.toast('ストライク！');
      }
    }
    function start() {
      clear(); live = true; now = G.clock; born = now+1; count = 0; jam = mercy = clang = 0; run = { t:0, hit:0, back:0, bowl:0, crash:0, iron:0, go:false, done:0 };
      // はじめから道の上に玉がある（始めてすぐ1つ目が見える）
      for (let s = C.big.lane*C.big.every*.95; s<total-9; s += C.big.lane*C.big.every*.95) { make(false,s,sideOf(count),count%IRON,count%C.iron===C.iron-1); count++; }
      for (const [k,s,v] of C.guards) { const e = addDanboru(G,soldier,map.X(C.x[k]+s*(W+N.d/2)),map.Z(v),rand,squad,undefined,level(k,v)); e.yaw = s>0 ? -PI/2 : PI/2; e.data.wait = 1e6; squad.push(e); }
    }
    function update(p) {
      const dt = Math.min(.05,G.clock-now); now = G.clock; if (!live) return;
      if (!map.near(p,tower ? tower.reach : C.reach)) { clear(); return; }
      // 出す：大玉は every 秒ごと。skip 回に1回、あとから小玉3つ
      if (jam && now>jam) { jam = 0; born = now+.8; }
      if (!jam) {
        if (now>=born) { make(false,0,sideOf(count),count%IRON,count%C.iron===C.iron-1); lift = 0; born = now+C.big.every; count++; if (count%C.small.skip===0) run.row = now+C.small.after; }
        if (run.row && now>=run.row) { run.row = 0; const hole = (count>>1)%3-1; for (const o of [-1,0,1]) if (o!==hole) make(true,.6,o*C.small.gap,(count+o+3)%IRON); }   // 3つ分の はばに2つ。1つ分は あいている
      }
      const soon = jam ? 0 : clamp(1-(born-now)/.7,0,1); lift += (soon-lift)*Math.min(1,dt*12);
      wings.forEach((w,i) => { w.rotation.x = -2.5*lift; w.rotation.z = (i ? -1 : 1)*(.46+.25*lift); });
      if (boss) boss.rotation.z = jam ? .16*Math.sin(now*9) : 0; if (boss) boss.position.y = yC+hy+.27+.25*Math.max(0,lift-.2)*Math.abs(Math.sin(now*14));
      for (const m of marbles) {
        const want = m.small ? C.small.speed : m.at.lane<0 ? C.big.bend : C.big.lane;
        m.v += clamp(want-m.v,-C.brake*dt,(m.v<0 ? C.coast : C.accel)*dt); const ds = m.v*dt; m.s += ds; place(m,ds); m.foe.bat = m.v>0 && (p.x-m.pos.x)*m.at.du+(p.z-m.pos.z)*m.at.dv>0;   // ロック中でも、こちらへ来る玉を先にたたける
        if (m.s<0) { m.dead = 'home'; jam = now+C.jam; G.fx.toast('玉が つまった！'); G.fx.sfx('slam',m); G.fx.puff(m.pos,0xd9b98a,14); }
        else if (m.s>=(m.small ? sink : total)) m.dead = 'out';
        if (!m.dead) { hitPlayer(m); if (!m.small) bowl(m); }
        // 前の床に赤い帯：この坂の先に ペンペンがいるときだけ
        const on = !m.small && m.v>1 && m.at.lane>=0 && Math.hypot(p.x-m.pos.x,p.z-m.pos.z)<24 && Math.abs(p.y-m.at.y)<3.2, len = Math.min(C.warn,m.at.left-m.r*.5);
        m.mark.visible = on && len>.5;
        if (m.mark.visible) { const a = m.at; m.mark.position.set(a.u+a.dv*m.off+a.du*m.r*.5,level(a.lane,a.v+a.dv*m.r*.5)+.05,a.v+a.dv*m.r*.5); m.mark.scale.x = m.r; m.mark.rotation.set(lean,Math.atan2(a.du,a.dv),0,'YXZ'); m.mark.scale.z = len; }
        if (!m.small && now>=m.roll && Math.abs(m.v)>1) { m.roll = now+.17; if (Math.hypot(p.x-m.pos.x,p.z-m.pos.z)<16) G.fx.sfx('roll',m,.8); }
      }
      // 玉どうしがぶつかると、大玉は両方われて道があく（小玉は小玉だけ。鉄の玉は割れずに、そのまま転がってくる）
      for (let i=0; i<marbles.length; i++) for (let j=i+1; j<marbles.length; j++) {
        const a = marbles[i], b = marbles[j]; if (a.dead || b.dead || (a.small && b.small) || Math.abs(a.s-b.s)>8 || a.pos.distanceTo(b.pos)>a.r+b.r) continue;
        // 小玉はいつも割れる。大玉どうしは両方。ただし鉄の玉は割れない
        const tough = (m,o) => m.iron || (!m.small && o.small); if (!tough(a,b)) a.dead = 'smash'; if (!tough(b,a)) b.dead = 'smash';
        if (a.small || b.small || (!a.dead && !b.dead)) continue;
        if (run && !run.done) run[a.iron || b.iron ? 'iron' : 'crash']++;
        if (a.iron || b.iron) G.fx.sfx('iron',a,1); if (a.by || b.by) G.fx.toast(a.iron || b.iron ? 'てつの玉は われない！' : 'パリン！ みちが あいた');
      }
      if (marbles.some(m => m.dead)) { for (const m of marbles) if (m.dead) { if (m.dead==='smash') smash(m); drop(m); } marbles = marbles.filter(m => !m.dead); }
      // 時間と、おわり
      const u = p.x-map.X(0), v = p.z-map.Z(0);
      if (!run.go && p.y>.15 && u>b0 && v>-H) run.go = now;
      if (run.go && !run.done) run.t = now-run.go;
      if (run.go && !run.done && G.player.ground && p.y>yC-.05 && u>b1 && v>H) { run.done = now; G.fx.sfx('chest',G.player); G.fx.toast('のぼりきった！'); }
      if (run.done) return `のぼりきった！ ${run.t.toFixed(1)}びょう・あたった ${run.hit}かい・うちかえした ${run.back}かい`;
      if (p.y<.15) return 'ビー玉の さかを のぼろう';
      return p.y<yA-.02 ? 'あかい おびの ない ほうへ よけよう！' : p.y<yB-.02 ? 'ビー玉は たたくと もどる！ くろい てつの玉は くぼみへ！' : '小さい玉は とびこえよう！';
    }
    return { group, start, update, clear, entry:{ x:map.X(C.x[0]), z:map.Z(-E-3), yaw:0 }, level, map, x:C.x, niches:N.at, road:C.road, where, total, get next() { return jam ? 9 : born-G.clock; }, get kind() { return count%C.iron===C.iron-1 ? IRON : count%IRON; }, get marbles() { return marbles; }, get squad() { return squad; }, get stats() { return run; }, get live() { return live; } };
  }

  // ===== ビー玉の塔・区間2「クレーンゲーム」（2026-12-28。見本は ためしの部屋の台「クレーン」）=====
  // 自分が景品になる：床のまるい影（アームの真下）に立つと、つかまれて上へ運ばれる。ジャンプで はなれて棚へ。はなれないと、落とし口に落ちて始めから。
  // A 真下の棚へおりる → B スティックでゆれて つるしたほしをよけ、よこの棚へ飛ぶ → C 空中で、左右に動く D のアームへ乗りつぐ → てっぺん。敵も影に入るとつかまれる
  // 図面は区間1と同じ 14×44m（u：西→東、v：-北→+南）。y[1..3] は棚の高さ。数字は全部 Claude の仮
  const CRANE = { w:14, d:44, y:[0,2.8,5.6,8.4], roof:14, reach:16, hand:2.45,
    // アーム：u 走る列・spots 影が止まる v・on どの棚か・lift 運ぶ高さ（足もと）・end おわりの v・mode おわりに 落とす／待つ／置く。D は v の線の上を u0〜u1 で行き来する
    arms:[{ id:'A', color:0xe8478a, u:5.5, spots:[16.5,12,7.5], on:0, lift:4.2, end:-14, mode:'drop' }, { id:'B', color:0x1fa9c9, u:2.5, spots:[-6,-10], on:1, lift:6.9, end:19.5, mode:'drop' },
      { id:'C', color:0xf0832a, u:10.5, spots:[17.5,13], on:2, lift:6.9, end:-1, mode:'hang' }, { id:'D', color:0xe9b41f, v:-5.5, u0:7.4, u1:12.4, period:4.6, on:2, hold:6.9, lift:9.9, end:-18.8, mode:'exit' }],
    // seek 影が動く速さ・go 運ぶ速さ・foe 敵を運ぶ速さ・back もどる速さ・accel・rise 上げる速さ・fall おろす速さ・stay 影が止まる秒・fill 影に入ってからおりるまでの秒・r つかめる広さ・hover 待つ高さ・hang C が待つ秒
    seek:4, go:4.5, foe:9, back:11, accel:7, rise:6, fall:8, stay:2.4, fill:.45, r:1.35, hover:2.3, hang:6,
    // ゆれ：len ふりこの長さ・push スティックの強さ・damp・max いちばん大きいゆれ（m）。はなれるとき：up 上へ・fling ゆれと運ぶ速さの上限
    swing:{ len:3.1, push:15, damp:1, max:2.4, tilt:3.4 }, up:7, fling:9,
    // つるしたほし [u, v, 高さ]。r 当たる遠さ・v はねかえる速さ・dmg。2回目で落ちる
    stars:[[1.5,0,7.7],[3.55,4.8,7.7]], bump:{ r:1.42, v:6, dmg:4 }, leap:{ r:1.8, lo:2, hi:1.8 },
    hole:[4,7,-15.5,-12.5], out:[2.6,19.4], shelf2:[7,14,8,20], shelf3:-16, first:-2, foes:[[8.2,3,0],[9.5,-6,1],[10.5,-11,1],[12,11,2]] };
  function buildCrane(G, at, { soldier, tex, rand, skin, tower }) {   // tower：本物の塔に積むとき（床にはしごの穴・てっぺんの東の口から区間3へ・屋上の床の下に収める）
    const T = G.THREE, C = CRANE, { M, clamp, ease } = G.util, Y0 = at.y || 0, [, y1, y2, y3] = C.y, E = C.d/2, W = C.w, { roof, hand } = C;
    const map = plan({ x:at.x, z:at.z, scale:1 },W/2,0,W,C.d), group = map.group(G,'crane-game',Y0), kit = boxes(G,group), { box, plain } = kit, pole = boxes(G,group,noBase(new T.CylinderGeometry(.5,.5,1,12))), ball = boxes(G,group,new T.SphereGeometry(.5,6,3));
    const cupLo = boxes(G,group,new T.SphereGeometry(.5,10,3,0,2*PI,PI/2,PI/2)), cupHi = boxes(G,group,new T.SphereGeometry(.5,10,3,0,2*PI,0,PI/2));
    const pink = 0xe8478a, cyan = 0x1fa9c9, gold = 0xf2b32c, ink = 0x35224f, gifts = [0xd8433f,0x2f73c4,0x3a9a5b,0x8a4fb5,0xe0812b,0x1f9fb0], bows = [0xffd35a,0xffc13d,0xf26d91,0xffd35a,0x3f6fd0,0xffb347];
    const solid = (u0,u1,v0,v1,a,b,o) => map.box(G,{ x:(u0+u1)/2, z:(v0+v1)/2, w:u1-u0, d:v1-v0, y0:Y0+a, h:Y0+b, ...o });
    const fill = (u0,u1,v0,v1,a,b,color,shadow = true,mat = plain) => box((u0+u1)/2,(a+b)/2,(v0+v1)/2,u1-u0,b-a,v1-v0,color,0,mat,shadow);
    const block = (u0,u1,v0,v1,a,b,color,o) => { solid(u0,u1,v0,v1,a,b,o); fill(u0,u1,v0,v1,a,b,color); };
    // 景品の箱（リボンを十字にかける）
    let seed = 3; const next = n => (seed = (seed*7+5)%97)%n;
    function gift(u0,u1,v0,v1,a,b) {
      const k = next(6), u = (u0+u1)/2, v = (v0+v1)/2, r = Math.min(.5,(u1-u0)*.18), g = .04;
      fill(u0+g,u1-g,v0+g,v1-g,a+.02,b-.02,gifts[k]); fill(u-r/2,u+r/2,v0,v1,a+.01,b,bows[k],false); fill(u0,u1,v-r/2,v+r/2,a+.01,b,bows[k],false); fill(u0+.01,u1-.01,v0+.01,v1-.01,a+(b-a)*.62,a+(b-a)*.62+.1,bows[k],false);
    }
    const capsule = (u,y,v,r) => { const k = next(6); cupLo.box(u,y,v,r*2,r*2,r*2,gifts[k],0,plain,true); cupHi.box(u,y+.01,v,r*2,r*2,r*2,bows[(k+1)%6]); };

    // ----- 床・台（棚1〜3）-----
    const [q0,q1,q2,q3] = tower ? tower.hole : [W,W,E,E]; for (const [a,b,c,d] of [[0,q0,-E,E],[q0,q1,-E,q2],[q0,q1,q3,E],[q1,W,-E,E]]) if (b>a && d>c) solid(a,b,c,d,-.3,0);
    for (let i=0; i<7; i++) for (let j=0; j<12; j++) if (!tower || i*2!==q0 || j*2-2!==q2) box(i*2+1,-.15,-2+j*2+1,2,.3,2,(i+j)%2 ? 0x2d5f7c : 0x36708f);
    const [h0,h1,k0,k1] = C.hole, F = C.first;
    for (const [a,b,c,d] of [[0,h0,-E,F],[h1,W,-E,F],[h0,h1,-E,k0],[h0,h1,k1,F]]) { solid(a,b,c,d,0,y1); fill(a,b,c,d,.02,y1-.2,ink,false); fill(a,b,c,d,y1-.2,y1,0x2c8f6d); }
    for (let i=0; i<5; i++) gift(i*2.8,i*2.8+2.8,F-.6,F+.14,0,y1-.2); for (let j=0; j<7; j++) gift(W-.6,W+.14,-E+j*2.8,-E+j*2.8+2.8,0,y1-.2);
    fill(0,W,F-.02,F+.22,y1-.2,y1+.02,gold,false); fill(W-.02,W+.2,-E,F,y1-.2,y1+.02,gold,false);
    // 棚1の床のしま（B の影が走る列が分かるように、列にそって点）
    for (const a of C.arms) if (a.spots) { const y = C.y[a.on], v0 = Math.min(...a.spots)-1.6, v1 = Math.max(...a.spots)+1.6; for (let v=v0; v<=v1; v+=.8) box(a.u,y+.012,v,.2,.03,.42,a.color); }
    // 落とし口：黄色と黒のふち。落ちると、とりだし口（out）へ
    fill(h0,h1,k0,k1,.02,.06,0x120a1c,false); for (const [a,b,c,d] of [[h0-.02,h0+.1,k0,k1],[h1-.1,h1+.02,k0,k1],[h0,h1,k0-.02,k0+.1],[h0,h1,k1-.1,k1+.02]]) fill(a,b,c,d,.05,y1-.1,0x22132f,false);
    for (let i=0; i<6; i++) { const w = (h1-h0+.6)/6, c = i%2 ? 0x2a2230 : gold, u = h0-.3+w*(i+.5), v = k0-.3+w*(i+.5); for (const s of [k0-.15,k1+.15]) box(u,y1+.3,s,w,.6,.3,c,0,plain,true); for (const s of [h0-.15,h1+.15]) box(s,y1+.3,v,.3,.6,w,c,0,plain,true); }
    for (const [a,b,c,d] of [[h0-.3,h1+.3,k0-.3,k0],[h0-.3,h1+.3,k1,k1+.3],[h0-.3,h0,k0,k1],[h1,h1+.3,k0,k1]]) solid(a,b,c,d,y1,y1+.6);
    // 棚2（東の南）：大きい箱2つの上
    const [s0,s1,t0,t1] = C.shelf2; solid(s0,s1,t0,t1,y2-.6,y2); solid(9.4,s1,t0+.2,t1,0,y2-.6); gift(9.4,s1,t0+.2,14,0,y2-.6); gift(9.4,s1,14,t1,0,y2-.6);
    fill(s0,s1,t0,t1,y2-.6,y2-.2,0x9c3f6b); fill(s0,s1,t0,t1,y2-.2,y2,0x3b6fb0); for (let i=0; i<8; i++) for (const u of [s0+.14]) box(u,y2-.08,t0+(i+.5)*1.5,.3,.2,.75,i%2 ? gold : 0xf26d91);
    fill(s0-.02,s1,t0-.12,t0+.1,y2-.2,y2+.02,gold,false); fill(s0,s1,t1-.2,t1,y2,y2+.7,gold); solid(s0,s1,t1-.2,t1,y2,y2+.7);
    // 棚3（北のてっぺん）：金の柱4本で持ち上げる
    const N = C.shelf3; solid(0,W,-E,N,y3-.6,y3); fill(0,W,-E,N,y3-.6,y3-.2,pink); fill(0,W,-E,N,y3-.2,y3,0xb9713a); fill(0,W,N-.1,N+.12,y3-.42,y3+.02,0xfff0b0,false);
    for (const u of [.6,W-.6]) for (const v of [N-.6,-E+.7]) { pole.box(u,(y1+y3-.6)/2,v,.7,y3-.6-y1,.7,gold,0,plain,true); solid(u-.35,u+.35,v-.35,v+.35,y1,y3-.6); }
    pole.box(7,y3+.03,-19,3.2,.06,3.2,pink); pole.box(7,y3+.06,-19,2.6,.06,2.6,0xffd75e);
    // カプセルの山（西と東のはし）。中には入れない
    for (const [a,b,c,d,o] of [[0,1.1,F+.2,E-.4,1],[12.8,W,F+.2,t0,-1]]) {
      solid(a,b,c,d,0,.95); const e = o>0 ? b : a; fill(e-.08,e+.08,c,d,0,.42,pink); fill(a,b,c,d,0,.58,0x5b3b8f,false);
      for (let v=c+.5, i=0; v<d-.3; v+=.98, i++) { capsule((a+b)/2-.02*o,.5,v,.5); if (i%3) capsule((a+b)/2-o*.16,1.24,v+.46,.44); }
    }

    // ----- 箱の外がわ：西は板、ほかはガラス。上にレール -----
    const back = tower ? .12 : 0; block(-.3,back,-E,E,0,roof,0x5b3b8f); for (let i=0; i<40; i++) { const v = -E+1.2+(i*5.3)%(C.d-2.4), y = 1+(i*3.7)%(roof-2); if (y>(v<F ? y1 : 0)+.8) box(back+.03,y,v,.05,.62,.62,[0x7a55b5,0x8f6acb,0xc9579a][i%3],0,plain); }
    const glass = new T.MeshBasicMaterial({ color:0xc4eeff, transparent:true, opacity:.16, side:T.DoubleSide, depthWrite:false }), pane = (w,h,u,y,v,ry) => { const m = part(G,group,'glass',new T.PlaneGeometry(w,h),glass,u,y,v); m.rotation.y = ry; return m; };
    const see = { see:true }, gl = .13, east = (v0,v1,a,b) => pane(v1-v0,b-a,W+gl,(a+b)/2,(v0+v1)/2,PI/2);
    if (tower) {
      // 東：てっぺんの棚の所（v -22〜-16.2）は口をあける。区間3の壁とかさなる所（v -16.2〜2・高さ y3 から上）にはガラスを張らない。南は入口なし
      const R = tower.h-tower.thick-Y0, D = -16.2, door = y3+3.8, S = tower.terrace.z[0]-at.z;
      east(S,E,0,roof); east(-E,S,0,y3-.6); east(-E,D,door,R); pane(W,roof,W/2,roof/2,-E-gl,0); pane(W,roof,W/2,roof/2,E+gl,0);
      solid(W,W+.3,D,E,0,R,see); solid(W,W+.3,-E,D,0,y3-.6,see); solid(W,W+.3,-E,D,door,R,see); solid(0,W,-E-.3,-E,0,R,see); solid(0,W,E,E+.3,0,R,see);
      for (const [v,h] of [[-E,y3-.6],[-7.4,y3-.6],[7.4,roof],[E,roof]]) fill(W-.05,W+.45,v-.25,v+.25,0,h,pink); for (const u of [0,5,9]) fill(u-.2,u+.2,E-.05,E+.4,0,roof,pink);
      fill(W-.1,W+.06,D-.15,D+.05,y3,door,gold); fill(W-.1,W+.06,-E,D,door-.2,door+.05,gold);
      // はしごの穴の柵
      for (const [a,b,c,d] of [[q0,q1+.12,q2-.12,q2],[q1,q1+.12,q2,q3]]) { solid(a,b,c,d,0,.9,see); fill(a,b,c,d,.75,.9,gold); fill(a,b,c,d,.35,.47,gold,false); } for (const [u,v] of [[q0+.08,q2-.06],[q1+.06,q2-.06],[q1+.06,q3-.1]]) fill(u-.08,u+.08,v-.08,v+.08,0,.95,pink);
    } else {
    pane(C.d,roof,W+gl,roof/2,0,PI/2); pane(W,roof,W/2,roof/2,-E-gl,0); pane(5,roof,2.5,roof/2,E+gl,0); pane(5,roof,11.5,roof/2,E+gl,0); pane(4,roof-3,7,(roof+3)/2,E+gl,0);
    solid(W,W+.3,-E,E,0,roof+4,see); solid(0,W,-E-.3,-E,0,roof+4,see); solid(0,5,E,E+.3,0,roof+4,see); solid(9,W,E,E+.3,0,roof+4,see); solid(5,9,E,E+.3,3,roof+4,see);
    for (const v of [-E,-7.4,7.4,E]) fill(W-.05,W+.45,v-.25,v+.25,0,roof,pink); for (const u of [0,5,9]) fill(u-.2,u+.2,E-.05,E+.4,0,roof,pink);
    } fill(-.2,.2,-E-.4,-E+.05,0,roof,pink); if (!tower) fill(5,9,E-.05,E+.4,2.9,3.3,gold);
    fill(W-.05,W+.45,-E,E,-.3,.35,pink); const band = tower ? tower.terrace.z[0]-at.z+.1 : -E-.3; fill(W-.1,W+.5,band,E+.4,roof,roof+1.7,0x7d2f86); fill(-.3,W+.5,E-.1,E+.5,roof,roof+1.7,0x7d2f86); fill(-.3,W+.5,-E-.5,-E+.1,roof,roof+1.7,0x7d2f86);
    // 光る玉（2組が かわりばんこ）
    const lampA = new T.MeshBasicMaterial({ color:0xffe27a }), lampB = new T.MeshBasicMaterial({ color:0xffe27a });
    for (let i=0; i<40; i++) if (-E+.55+i*1.1>band) for (const y of [roof+.14,roof+1.56]) ball.box(W+.52,y,-E+.55+i*1.1,.24,.24,.24,0xffffff,0,i%2 ? lampA : lampB); for (let i=0; i<13; i++) for (const y of [roof+.14,roof+1.56]) ball.box(.5+i*1.1,y,E+.52,.24,.24,.24,0xffffff,0,i%2 ? lampA : lampB);
    const { sign, label } = skin || marbleSkin(G,tex);
    for (const v of tower ? [12] : [-11,11]) part(G,group,'name',sign('name',12,1.1),label,W+.52,roof+.85,v).rotation.y = PI/2; if (!tower) part(G,group,'name',sign('name',12,1.1),label,7,roof+.85,E+.52);
    part(G,group,'hole-sign',sign('hole',2.6,.6),label,5.5,y1+1.25,k1+.32); for (const u of [4.4,6.6]) pole.box(u,y1+.7,k1+.28,.1,1.4,.1,ink);
    // とりだし口（南の かべ）
    const [ou,ov] = C.out; fill(ou-1.2,ou+1.2,E-.5,E-.1,0,2.5,gold); fill(ou-.95,ou+.95,E-.56,E-.4,0,2.2,0x1c1028,false); solid(ou-1.2,ou+1.2,E-.5,E,0,2.5); part(G,group,'out-sign',sign('out',2.4,.55),label,ou,2.85,E-.45).rotation.y = PI;
    // レール（A・B・C は まっすぐ1列、D は 2本の間を はりが動く）と、わたしの はり
    const over = new T.Group(), sky = boxes(G,over), beam = (u0,u1,v0,v1,a,b,color) => sky.box((u0+u1)/2,(a+b)/2,(v0+v1)/2,u1-u0,b-a,v1-v0,color); group.add(over);   // over：D に乗って高く上がる間は かくす（カメラの前を横切るため）
    const rail = (u,v0,v1,y = roof-.35) => { for (const s of [-.5,.5]) beam(u+s-.09,u+s+.09,v0,v1,y,y+.22,0x8fa0b5); };
    rail(C.arms[0].u,-15.5,18.2); rail(C.arms[1].u,-12,21); rail(C.arms[2].u,-2.6,19.2); for (const u of [6.4,13.4]) beam(u-.12,u+.12,-20.4,-3.9,roof-.35,roof-.1,0x8fa0b5);
    for (const v of [-20.4,-12,-3.6,3.8,11.2,18.6]) beam(0,W,v-.16,v+.16,roof-.12,roof+.2,ink); sky.finish();

    // ----- つるした ほし（顔つき）-----
    const starPts = r => Array.from({ length:10 },(_,i) => { const a = i*PI/5, q = i%2 ? r*.62 : r; return [q*Math.sin(a),q*Math.cos(a)]; }), starMat = G.util.toonMat(0xffc93a,{ shade:0xe08a2a }), black = new T.MeshBasicMaterial({ color:0x33200c }), cheek = new T.MeshBasicMaterial({ color:0xf0705a }), starGeo = cut(T,starPts(1.12),.55), dot = new T.CircleGeometry(1,14);
    const stars = C.stars.map(([u,v,y]) => {
      const g = new T.Group(); g.position.set(u,roof,v); group.add(g); part(G,g,'star',starGeo,starMat,0,y-roof,0,true); const L = roof-y-.9; part(G,g,'rope',new T.CylinderGeometry(.04,.04,L,6),black,0,-L/2,0);
      for (const f of [1,-1]) for (const s of [-1,1]) { const e = part(G,g,'eye',dot,black,s*.26,y-roof+.08,f*.285); e.scale.set(.09,.14,1); const c = part(G,g,'cheek',dot,cheek,s*.46,y-roof-.13,f*.285); c.scale.set(.12,.08,1); if (f<0) e.rotation.y = c.rotation.y = PI; }
      return { g, u, v, y:y-.0, hit:-9, dir:0 };
    });
    kit.finish(); pole.finish(); ball.finish(); cupLo.finish(); cupHi.finish();

    // ----- アーム4つ：台車・ひも・手（3本の爪）・床の影 -----
    const steel = 0xb9c4d2, vmat = G.util.toonMat(0xffffff,{ vcol:true, shade:0x8d8fb0 }), rope = M(0x57606e), cable = new T.CylinderGeometry(.045,.045,1,6).translate(0,.5,0), prong = (() => { const bar = [[-.06,.05],[.2,.07],[1.02,-.78],[1.08,-1.62],[.4,-2.2],[.3,-2.02],[.86,-1.5],[.82,-.82],[.02,-.08]], tip = [[1.09,-1.5],[.4,-2.24],[.27,-1.98],[.83,-1.42]]; return c => painted(T,[[cut(T,bar,.15),steel,0,0,0],[cut(T,tip,.24),c,0,0,0]]); })();
    const paint = (color,opacity) => markPaint(G,color,opacity), disc = new T.CircleGeometry(1,36).rotateX(-PI/2), hoop = new T.RingGeometry(.86,1,40).rotateX(-PI/2), up = new T.Vector3(0,1,0), dirv = new T.Vector3(), axis = new T.Vector3();
    const arms = C.arms.map(o => {
      const a = { ...o, du:0, dv:0, vu:0, vv:0 }, claw = new T.Group(); group.add(claw); a.claw = claw;
      part(G,claw,'hub',painted(T,[[new T.CylinderGeometry(.42,.56,.32,16),o.color,0,0,0],[new T.CylinderGeometry(.24,.42,.24,16),0x3b3350,0,.28,0],[new T.CylinderGeometry(.6,.6,.09,16),0xffd75e,0,-.16,0]]),vmat,0,0,0,true);
      const geo = prong(o.color); const back = o.id==='B' ? PI/6 : -PI/6;   // 爪は、カメラのある うしろのまん中に来ないように
      a.prongs = [0,1,2].map(i => { const q = i*2*PI/3+back, m = part(G,claw,'prong',geo,vmat,.3*Math.cos(q),-.12,-.3*Math.sin(q)); m.castShadow = true; m.rotation.order = 'YXZ'; m.rotation.y = q; return m; });
      a.rope = part(G,group,'rope',cable,rope,0,0,0); a.cart = part(G,group,'cart',painted(T,[[new T.BoxGeometry(1.3,.34,1),o.color,0,0,0],[new T.BoxGeometry(.6,.3,.6),0x3b3350,0,-.28,0]]),vmat,0,roof-.02,0,true);
      if (o.spots) { const g = a.mark = new T.Group(); group.add(g); part(G,g,'shade',disc,paint(0x140a24,.42),0,.045,0).scale.set(C.r*.86,1,C.r*.86); a.full = part(G,g,'fill',disc,paint(o.color,.55),0,.06,0); a.hoop = part(G,g,'hoop',hoop,paint(0xfff1c4,.95),0,.075,0); a.hoop.scale.set(C.r,1,C.r); }
      else { a.beam = part(G,group,'beam',new T.BoxGeometry(7.4,.26,.5),M(0xe9b41f),9.9,roof-.2,0); a.halo = part(G,group,'halo',new T.TorusGeometry(1.25,.05,6,36).rotateX(PI/2),paint(0xfff07a,.9),0,0,0); }
      return a;
    });
    // おりる所のしるし（つかまれている間だけ）
    const land = part(G,group,'land',hoop,paint(0x5fffd2,.95),0,0,0); land.visible = false;

    let live = false, now = G.clock, squad = [], run = null, on = 0;
    const floorY = a => C.y[a.on], me = () => G.player, U = p => p.x-map.X(0), V = p => p.z-map.Z(0), H = p => p.y-Y0;
    function reset(a) { Object.assign(a,{ du:0, dv:0, vu:0, vv:0, open:1, held:null, foe:null, i:0, k:0, spd:0, loose:0, t:now, gone:-9, phase:a.spots ? 'seek' : 'swing', y:a.spots ? floorY(a)+C.hover : a.hold }); if (a.spots) a.v = a.spots[0]; else { a.u = (a.u0+a.u1)/2; a.v = C.arms[3].v; } }
    arms.forEach(reset);
    // 影の中にいる者：ペンペンが先。敵は、ペンペンが同じ棚の近くにいないときだけ
    function inRing(a, R = C.r) {
      const P = me(), y = floorY(a), near = q => Math.hypot(U(q)-a.u,V(q)-a.v); if (P.alive && P.ground && !G.carry.active && Math.abs(H(P.pos)-y)<.4 && near(P.pos)<R) return P;
      return squad.find(e => e.alive && e.ground && !e.data.lifted && Math.abs(H(e.pos)-y)<.4 && near(e.pos)<R) || null;
    }
    const heading = a => a.id==='B' ? 0 : PI;
    function grab(a, who) {
      const q = who.pos; a.du = U(q)-a.u; a.dv = V(q)-a.v; a.vu = a.vv = 0; a.open = 0; a.loose = 0; a.phase = 'lift'; a.t = now; a.spd = 0;
      if (who===me()) { if (!G.carry.take({ view:heading(a) })) { a.phase = 'up'; return; } a.held = 'me'; if (run) run.grab++; G.fx.sfx('guard',G.player,.8); G.fx.sparks(q.clone().setY(q.y+1.2),0xffe27a,14,4); }
      else { a.held = 'foe'; a.foe = who; who.data.lifted = true; G.fx.sfx('guard',who,.6); }
    }
    // はなす。jump：自分ではなれた（ゆれと運ぶ速さで飛ぶ）
    function letGo(a, jump) {
      a.open = 1; a.k = 0; a.gone = now; a.phase = 'back'; a.t = now;
      if (a.held==='me' && G.carry.active) { let x = a.vu, z = a.vv+(a.id==='B' ? 1 : -1)*a.spd; const l = Math.hypot(x,z); if (l>C.fling) { x *= C.fling/l; z *= C.fling/l; } G.carry.drop(jump ? { x, y:C.up, z } : {}); }
      if (a.foe) { const e = a.foe; e.data.lifted = false; e.stun = .5; a.foe = null; }
      a.held = null; a.spd = 0;
    }
    const slide = (x,to,step) => x<to ? Math.min(to,x+step) : Math.max(to,x-step);
    function tick(a, dt) {
      const P = me(), F = floorY(a); let av = 0, mine = a.held==='me';
      if (mine && (!G.carry.active || !P.alive)) letGo(a);   // 当たって落ちた
      if (a.foe && !a.foe.alive) letGo(a);
      if (a.phase==='seek') { a.y = slide(a.y,F+C.hover,C.fall*dt); a.v = slide(a.v,a.spots[a.i],C.seek*dt); if (a.v===a.spots[a.i] && a.y===F+C.hover) { a.phase = 'stay'; a.t = now; a.k = 0; } }
      else if (a.phase==='stay') { a.k = inRing(a) ? a.k+dt/C.fill : Math.max(0,a.k-dt*3); if (a.k>=1) { a.phase = 'down'; G.fx.sfx('swing',{ pos:{ x:map.X(a.u), y:Y0+a.y, z:map.Z(a.v) } },.6); } else if (now-a.t>C.stay && !a.k) { a.i = (a.i+1)%a.spots.length; a.phase = 'seek'; } }
      else if (a.phase==='down') { a.y = slide(a.y,F,C.fall*dt); if (a.y===F) { const who = inRing(a,C.r+.3); if (who) grab(a,who); else { a.phase = 'up'; a.open = .2; } } }
      else if (a.phase==='up') { a.k = 0; a.y = slide(a.y,F+C.hover,C.rise*dt); if (a.y===F+C.hover) { a.open = 1; a.phase = 'seek'; } }
      else if (a.phase==='lift') { a.y = slide(a.y,a.lift,C.rise*Math.min(1,.25+(now-a.t)*2.5)*dt); if (a.y===a.lift) { a.phase = 'go'; } }
      else if (a.phase==='go') { const top = a.held==='foe' ? C.foe : C.go, d = Math.sign(a.end-a.v) || 1, was = a.spd, left = Math.abs(a.end-a.v); a.spd = Math.min(top,a.spd+C.accel*dt,Math.sqrt(2*C.accel*left)+.4); av = d*(a.spd-was)/dt; a.v = slide(a.v,a.end,a.spd*dt); if (a.v===a.end) { a.phase = 'end'; a.t = now; a.spd = 0; } }
      else if (a.phase==='end') {
        if (a.mode==='exit') { a.y = slide(a.y,y3+.15,3*dt); if (a.y<y3+.2) letGo(a); }
        else if (now-a.t>(a.mode==='hang' && mine ? C.hang : .45)) { if (mine) G.fx.toast(a.mode==='hang' ? 'アームが ひらいた…' : a.id==='A' ? 'おとしぐちへ…' : 'はじめに もどった…'); letGo(a); }
      } else if (a.phase==='back') {
        if (now-a.t>.4) { a.y = slide(a.y,a.lift,C.rise*dt); const v = a.spots ? a.spots[0] : C.arms[3].v; a.v = slide(a.v,v,C.back*dt); if (!a.spots) a.y = slide(a.y,a.v===v ? a.hold : a.lift,2*C.rise*dt); if (a.v===v && (a.spots || a.y===a.hold)) { a.phase = a.spots ? 'seek' : 'swing'; a.i = 0; } }
      } else if (a.phase==='swing') {   // D：左右に行き来。空中のペンペンが近くに来ると つかむ
        const mid = (a.u0+a.u1)/2, amp = (a.u1-a.u0)/2, u = mid+amp*Math.sin(now*2*PI/a.period); a.u = slide(a.u,u,9*dt);
        const p = P.pos, dy = H(p)-a.y; if (P.alive && !P.ground && !G.carry.active && now-a.gone>.8 && Math.hypot(U(p)-a.u,V(p)-a.v)<C.leap.r && dy>-C.leap.lo && dy<C.leap.hi) { a.y += clamp(dy,-1.2,1.2); grab(a,P); if (a.held && run) { run.catch++; G.fx.toast('ナイスキャッチ！'); G.fx.sfx('chest',P,.7); G.fx.shake(.12); } }
      }
      // ゆれ（ふりこ）。つかまれている間はスティックでこぐ
      mine = a.held==='me'; const S = C.swing, inp = mine ? G.carry.input : null, w2 = 26/S.len, damp = a.held ? S.damp : 4;
      a.vu += (-w2*a.du-damp*a.vu+(inp ? inp.x*S.push : 0))*dt; a.vv += (-w2*a.dv-damp*a.vv+(inp ? inp.z*S.push : 0)-av*.55)*dt; a.du += a.vu*dt; a.dv += a.vv*dt;
      const L = Math.hypot(a.du,a.dv); if (L>S.max) { const x = a.du/L, z = a.dv/L, out = a.vu*x+a.vv*z; a.du = x*S.max; a.dv = z*S.max; if (out>0) { a.vu -= x*out; a.vv -= z*out; } }
      a.du = clamp(a.du,.75-a.u,W-.75-a.u);
      if (a.held) {
        const yaw = heading(a)+.35*Math.sin(now*1.6), u = a.u+a.du, v = a.v+a.dv, y = a.y+L*L/(2.6*S.len);
        if (mine) {
          G.carry.set({ x:map.X(u), y:Y0+y, z:map.Z(v), yaw, ax:a.du/S.tilt, az:a.dv/S.tilt, view:heading(a) });
          if (a.id==='B') for (const s of stars) if (now-s.hit>.9 && Math.abs(y+.8-s.y)<1.9 && Math.hypot(u-s.u,v-s.v)<C.bump.r) {
            const x = Math.sign(u-s.u) || 1; s.hit = now; s.dir = -x; a.vu = x*C.bump.v; a.loose++; if (run) run.bump++; G.fx.impact(me().pos.clone().setY(me().pos.y+1),0xffd75e,true); G.fx.sfx('slam',me(),.7); G.fx.shake(.18);
            if (a.loose>1) { G.fx.toast('アームが はずれた！'); letGo(a); return; } a.open = .3; G.fx.toast('ゆるんだ！ つぎは おちる！');
          }
          if (inp.jump && now-a.t>.12 && a.phase!=='end' || inp.jump && a.phase==='end' && a.mode!=='exit') { letGo(a,true); if (run) run.jump++; }
        } else { const e = a.foe; e.pos.set(map.X(u),Y0+y,map.Z(v)); e.vy = 0; e.ground = false; e.stun = .3; e.kb.set(0,0,0); e.yaw = yaw; }
      }
    }
    // 見た目：台車・ひも・手・影
    function draw(a, dt) {
      const S = C.swing, L = Math.hypot(a.du,a.dv), th = L/S.tilt, u = a.u+a.du, v = a.v+a.dv, y = a.y+(a.held ? L*L/(2.6*S.len) : 0), c = a.claw, s = L ? Math.sin(th)/L : 0;
      const hang = a.phase==='end' && a.mode==='hang' && now-a.t>C.hang-1.8 ? .05*Math.sin(now*40) : 0;
      c.position.set(u-hand*s*a.du+hang,y+hand*Math.cos(th),v-hand*s*a.dv); if (L>1e-4) c.quaternion.setFromAxisAngle(axis.set(-a.dv/L,0,a.du/L),th); else c.quaternion.identity();
      a.jaw = (a.jaw ?? 1)+(a.open-(a.jaw ?? 1))*Math.min(1,dt*(a.open ? 14 : 22)); for (const m of a.prongs) m.rotation.z = .02+.5*a.jaw;
      a.cart.position.set(a.u,roof-.02-(a.beam ? .3 : 0),a.v); if (a.beam) { a.beam.position.z = a.v; a.halo.position.set(a.u+a.du,a.y+.95,a.v+a.dv); const hot = arms[2].held==='me'; a.halo.visible = a.phase==='swing' && hot; a.halo.scale.setScalar(1+.12*Math.sin(now*9)); }
      dirv.set(a.u-c.position.x,roof-.4-c.position.y-.4,a.v-c.position.z); const len = dirv.length(); a.rope.position.set(c.position.x,c.position.y+.38,c.position.z); a.rope.scale.y = len; a.rope.quaternion.setFromUnitVectors(up,dirv.divideScalar(len));
      if (a.mark) { const show = /seek|stay|down/.test(a.phase); a.mark.visible = show; if (show) { a.mark.position.set(a.u,floorY(a),a.v); const k = a.phase==='down' ? 1 : clamp(a.k,0,1); a.full.visible = k>0; a.full.scale.set(C.r*k+.01,1,C.r*k+.01); a.hoop.material.opacity = a.phase==='seek' ? .5 : .65+.35*Math.sin(now*11); } }
    }
    function clear() { for (const e of squad) e.remove(); squad = []; if (live && G.carry.active) G.carry.drop(); live = false; land.visible = false; arms.forEach(reset); }
    function start() {
      clear(); live = true; now = G.clock; arms.forEach(reset); run = { t:0, go:now, grab:0, jump:0, catch:0, bump:0, hole:0, got:0, done:0 };
      for (const [u,v,f] of C.foes) squad.push(addDanboru(G,soldier,map.X(u),map.Z(v),rand,squad,undefined,Y0+C.y[f]));
    }
    // おりる所：いま はなれたら（スティックを使わずに）どこへ着くか
    function aim() {
      const a = arms.find(a => a.held==='me'); land.visible = false; if (!a || a.mode==='exit') return;
      let x = me().pos.x, y = me().pos.y, z = me().pos.z, vy = C.up; const vz = a.vv+(a.id==='B' ? 1 : -1)*a.spd, dt = .04;
      for (let i=0; i<40; i++) { vy -= 26*dt; const g = G.col.groundAt(x,z,y); y += vy*dt; if (y<=g && vy<0) { y = g; break; } x = clamp(x+a.vu*dt,map.X(.5),map.X(W-.5)); z += vz*dt; }
      land.visible = true; land.position.set(x-map.X(0),y-Y0+.09,z-map.Z(0)); const good = y-Y0>C.y[a.on]+1; land.material.color.set(good ? 0x5fffd2 : 0xffffff); land.material.opacity = good ? .95 : .4; land.scale.setScalar((good ? .85 : .6)+.06*Math.sin(now*10));
    }
    function update(p) {
      const dt = Math.min(.05,G.clock-now); now = G.clock; if (!live || dt<=0) return live ? say : undefined;
      if (!map.near(p,C.reach) || p.y<Y0-3) { clear(); return; }
      const n = Math.ceil(dt/.017); for (let i=0; i<n; i++) for (const a of arms) tick(a,dt/n);
      for (const a of arms) draw(a,dt); aim(); over.visible = arms[3].held!=='me';
      const blink = Math.floor(now*2.5)%2; lampA.color.set(blink ? 0xffe27a : 0xb0508a); lampB.color.set(blink ? 0xb0508a : 0xffe27a);
      for (const s of stars) { const t = now-s.hit; s.g.rotation.z = .05*Math.sin(now*1.3+s.v)+(t<2.5 ? s.dir*.22*Math.exp(-t*1.6)*Math.sin(t*5) : 0); s.g.rotation.x = .04*Math.sin(now*1.1+s.u); }
      // 落とし口：ペンペンは とりだし口へ・敵は おしまい
      const inHole = q => U(q)>h0 && U(q)<h1 && V(q)>k0 && V(q)<k1 && H(q)<1.2, P = me();
      if (P.alive && !G.carry.active && inHole(p)) { p.set(map.X(ou),Y0+.4,map.Z(ov)); P.vy = 4; P.kb.set(0,0,0); P.yaw = PI; run.hole++; G.fx.sfx('jump',P); G.fx.puff(p,0xffd75e,14); G.fx.toast('ガコン！ とりだしぐちに でた'); }
      for (const e of squad) if (e.alive && !e.data.lifted && inHole(e.pos)) { e.damage(e.hp,P); run.got++; G.fx.sfx('chest',P,.6); G.fx.toast('ダンボール兵を ゲット！'); }
      return say = hint(p,P);
    }
    let say = '';
    function hint(p, P) {
      const y = H(p); if (!run.done) run.t = now-run.go;
      if (!run.done && P.ground && y>y3-.05 && V(p)<N) { run.done = now; G.fx.sfx('chest',P); G.fx.toast('けいひん ゲット！'); for (const c of [0xffe27a,0xf26d91,0x5fffd2]) G.fx.sparks(p.clone().setY(p.y+1.2),c,20,8); }
      if (run.done) return `けいひん ゲット！ ${run.t.toFixed(1)}びょう・つかまれた ${run.grab}かい・おとしぐち ${run.hole}かい`;
      const a = arms.find(a => a.held==='me');
      if (a) return a.id==='A' ? 'たなの 上で ジャンプ！ はなれないと おとしぐち' : a.id==='B' ? 'ゆれて ほしを よけよう → よこの たなへ ジャンプ' : a.id==='C' ? 'きいろい アームへ とびうつれ！' : 'てっぺんへ！';
      return y<y1-.3 ? 'まるい かげの 中に 立つと アームに つかまれる' : y<y2-.3 ? 'つぎは 水いろの アーム' : 'オレンジの アームで てっぺんへ';
    }
    return { group, start, update, clear, entry:{ x:map.X(7), y:Y0, z:map.Z(E-3), yaw:PI }, map, arms, stars, get squad() { return squad; }, get stats() { return run; }, get live() { return live; } };
  }

  // ===== ビー玉の塔・区間3「はぐるま」（2026-12-28。見本は ためしの部屋の台「はぐるま」）=====
  // 自分でビー玉をたたいて流すと、しかけが動く。入口は北西。北から南へ3段の舞台で、カメラはずっと南向きでよい
  // 1段目 玉が大きい歯車の おさらに落ちて、歯車が回る → 乗って上へ／2段目 2つのおさらに1つずつ入れると、はね橋がおりる（やじるしで行き先を変える）／3段目 玉が走っている間だけ階段が出る（玉と競走）
  // 塔の東の外がわ（今の着き場とテラスの所。x -32〜-20・z 34〜58・高さ 22→30m）に入る大きさ。u：西→東、v：-北→+南
  const COGS = { w:12, d:24, y:[0,2.7,5.4,8], edge:[-4,3.2,8.4], r:.68, reach:18,
    // 大きい歯車：u・v・まん中の高さ・腕の長さ・台の大きさ・玉1つで回る角（度）・秒。台は 30°ずらして止まる（下の台は 0.6m、よこの台は 2.75m）。東がわが上がる
    wheel:{ u:4.8, v:-5.25, y:2.75, R:2.5, size:1.7, thick:.22, step:120, time:6.4 }, balcony:[8.35,10.5,-6.1,-4],
    // 玉を置く台 [u, v]（段の順）・パイプの u・v・上の高さ（玉のまん中）
    tee:[[2.2,-9.6],[7,-1.5],[1.9,5.3]], pipe:[[2.2,-6.95,6],[7,2.15,5.3],[1.9,7.62,9.2]],
    // shot 打ち上げの速さ・top パイプの出口の速さ・rail レールの速さ・race 3段目のレールの速さ・again つぎの玉が出るまで
    shot:12, top:4.5, rail:3.2, race:1.5, again:.7,
    cups:[[9.5,2.15],[4.5,2.15]], cupY:[4.3,3.45], lever:[3.3,-1.4], bridge:{ u:1.7, w:2, foot:-2.4, up:1.75, half:.75 },
    lifts:{ u:[4.6,7.2,9.8], v:7.4, size:1.7, h:[.9,1.75,2.6], rise:.5, fall:1.1 }, finish:8.6, railV:8.62,
    foes:[[10,-9.8,0],[9.7,-1.2,1],[4.6,-2.6,1],[8.6,4.8,2]] };
  function buildCogs(G, at, { soldier, tex, rand, skin, tower }) {   // tower：本物の塔に積むとき（北の柵に、西の道からの口をあける）
    const T = G.THREE, C = COGS, { clamp, ease, toonMat } = G.util, Y0 = at.y || 0, [, y1, y2, y3] = C.y, [e1,e2,e3] = C.edge, E = C.d/2, W = C.w, r = C.r, S = C.wheel, D = PI/180;
    const map = plan({ x:at.x, z:at.z, scale:1 },W/2,0,W,C.d), group = map.group(G,'cog-works',Y0), kit = boxes(G,group), { box, plain } = kit, pole = boxes(G,group,noBase(new T.CylinderGeometry(.5,.5,1,10))), rings = boxes(G,group,new T.TorusGeometry(.84,.075,3,14));
    const { hue, glass, ball } = skin || marbleSkin(G,tex), balls3 = ball(18,12);
    const wood = [0xc9975c,0xbd8a50,0xd3a468,0xc4914f], accent = [0x3b78b8,0xc94f3a,0xdc9c34,0x4f9a62], red = 0xd8452f, blue = 0x2e6fc4, gold = 0xf2b32c, green = 0x2f9a57, dark = 0x3a2415;
    const solid = (u0,u1,v0,v1,a,b,o) => map.box(G,{ x:(u0+u1)/2, z:(v0+v1)/2, w:u1-u0, d:v1-v0, y0:Y0+a, h:Y0+b, ...o });
    const fill = (u0,u1,v0,v1,a,b,color,shadow = true) => box((u0+u1)/2,(a+b)/2,(v0+v1)/2,u1-u0,b-a,v1-v0,color,0,plain,shadow);
    const block = (u0,u1,v0,v1,a,b,color,o) => { solid(u0,u1,v0,v1,a,b,o); fill(u0,u1,v0,v1,a,b,color); };
    let seed = 5; const next = n => (seed = (seed*7+5)%97)%n, tone = () => next(5) ? wood[next(4)] : accent[next(4)];
    const deck = (u0,u1,v0,v1,y) => { const n = Math.max(1,Math.round((v1-v0)/1.1)); for (let i=0; i<n; i++) box((u0+u1)/2,y-.09,v0+(v1-v0)*(i+.5)/n,u1-u0,.18,(v1-v0)/n-.05,wood[(i*3+1)%4]); };
    // 積み木の壁の面：北の面（v）と東の面（u=W）
    function front(u0,u1,v,a,b) { const n = Math.round((u1-u0)/1.7), m = Math.max(1,Math.round((b-a)/.92)), w = (u1-u0)/n, h = (b-a)/m; for (let j=0; j<m; j++) for (let i=0; i<n; i++) box(u0+w*(i+.5),a+h*(j+.5),v,w-.05,h-.05,.16+.05*next(2),tone(),0,plain,true); }
    function side(v0,v1,a,b) { const n = Math.round((v1-v0)/1.7), m = Math.max(1,Math.round((b-a)/.92)), w = (v1-v0)/n, h = (b-a)/m; for (let j=0; j<m; j++) for (let i=0; i<n; i++) box(W-.02,a+h*(j+.5),v0+w*(i+.5),.16,h-.05,w-.05,tone(),0,plain,true); }
    // 低い柵（1.1m）
    function fence(u0,u1,v0,v1,y,color,h = 1.1) {
      solid(u0,u1,v0,v1,y,y+h,{ see:true }); const long = u1-u0>v1-v0, L = long ? u1-u0 : v1-v0, n = Math.max(1,Math.round(L/1.5)), cu = (u0+u1)/2, cv = (v0+v1)/2;
      for (const k of [.45,.92]) box(cu,y+h*k,cv,long ? L : .12,.16,long ? .12 : L,color,0,plain,true);
      for (let i=0; i<=n; i++) { const t = (i/n-.5)*(L-.2); box(cu+(long ? t : 0),y+h/2,cv+(long ? 0 : t),.2,h,.2,gold,0,plain,true); }
    }

    // ----- 舞台：床と3段 -----
    block(0,W,-E,e1,-.3,-.18,0x6d4526); solid(0,W,-E,e1,-.3,0); deck(0,W,-E,e1,0);
    for (const [a,b,h] of [[e1,e2,y1],[e2,e3,y2],[e3,E,y3]]) { solid(0,W,a,b,0,h); fill(0,W-.1,a+.08,b,0,h-.18,0x7d5430); deck(0,W,a,b,h); fill(0,W,a-.12,a+.06,h-.2,h+.02,gold,false); side(a,b,0,h-.2); }
    front(0,W,e1+.02,0,y1-.2); front(0,W,e2+.02,y1,y2-.2); front(0,W,e3+.02,y2,y3-.2);
    // 柵：北と東。西は塔の壁（北の6mだけ あいている＝クレーンゲームの てっぺんから来る所）
    if (tower) { const [a,b] = tower.north; fence(0,a,-E,-E+.2,0,blue,.75); fence(b,W,-E,-E+.2,0,blue,.75); } else fence(0,W,-E,-E+.2,0,blue,.75); fence(W-.2,W,-E+.2,e1,0,blue); fence(W-.2,W,e1,e2,y1,red); fence(W-.2,W,e2,e3,y2,green); fence(W-.2,W,e3,E,y3,blue);
    solid(-.3,0,-6.4,E,0,11,{ see:true }); fill(-.3,0,-6.4,E,0,11,0x2b7a78); fill(-.36,.04,-6.55,-6.3,0,11,gold); fill(-.36,.04,-6.5,E,10.9,11.2,gold);
    for (let i=0; i<46; i++) { const v = -5.6+(i*3.7)%17, y = .9+(i*2.3)%9.4; if (y>(v<e1 ? 0 : v<e2 ? y1 : v<e3 ? y2 : y3)+.7) { rings.box(.05,y,v,.42,.42,.6,accent[i%4],PI/2); } }
    // 3段目の上のふち：玉との競走で、とちゅうの台から よじ登れないように高い柵（東の台の前だけ あける）
    const gate = C.lifts.u[2]-C.lifts.size/2-.05; solid(0,gate,e3,e3+.2,y3,y3+1.35); for (let u=.3; u<gate; u+=.55) box(u,y3+.67,e3+.1,.48,1.34,.16,accent[Math.round(u/.55)%4],0,plain,true); for (const k of [.4,1.05]) fill(0,gate,e3+.18,e3+.26,y3+k-.07,y3+k+.07,wood[1]);
    // 1段目の、歯車から おりる台（東）
    const [b0,b1,b2,b3] = C.balcony; solid(b0,b1,b2,b3,0,y1); fill(b0+.05,b1-.05,b2+.05,b3,0,y1-.18,0x7d5430); deck(b0,b1,b2,b3,y1); fill(b0,b1,b2-.04,b2+.1,y1-.2,y1+.02,gold,false); fill(b0-.04,b0+.1,b2,b3,y1-.2,y1+.02,gold,false); front(b0,b1,b2,0,y1-.2); fence(b1-.18,b1,b2,b3,y1,red); fence(b0,b1-.18,b2,b2+.18,y1,red);
    for (let i=0; i<3; i++) for (const u of [b0,b1]) box(u,.45+i*.8,(b2+b3)/2,.1,.6,1.7,tone(),0,plain,true);

    // ----- 玉の道：点（玉のまん中）をなめらかにつなぐ -----
    const V = (u,y,v) => new T.Vector3(u,y,v), tmp = V(0,0,0), tan = V(0,0,0);
    function route(points, tube = 0) {
      const c = new T.CatmullRomCurve3(points.map(p => V(...p)),false,'centripetal'); c.arcLengthDivisions = 240; const len = c.getLength();
      return { c, len, tube:tube ? tube(len,c) : 0, at:(s,out) => c.getPointAt(clamp(s/len,0,1),out), dir:(s,out) => c.getTangentAt(clamp(s/len,0,1),out) };
    }
    // パイプの終わり：高さ y を初めてこえた所
    const over = y => (len,c) => { for (let i=0; i<=200; i++) if (c.getPointAt(i/200).y>y) return len*i/200; return len; };
    const rise = ([u,v,top],y,tv) => [[u,y+r,tv],[u,y+r,(tv+v-1)/2],[u,y+r,v-1],[u,y+r+.32,v-.34],[u,y+r+1,v],[u,(y+top)/2+.4,v],[u,top-.9,v]];
    const [p1,p2,p3] = C.pipe, [t1,t2,t3] = C.tee, a210 = [S.u-S.R/2,S.y+S.R*Math.cos(30*D)+r];
    const R1 = route([...rise(p1,0,t1[1]),[p1[0]+.12,p1[2]-.2,p1[1]+.25],[p1[0]+.6,p1[2]+.12,p1[1]+.95],[a210[0]-.06,p1[2]-.1,S.v]],over(p1[2]-.15));
    const R2 = C.cups.map(([u,v]) => { const s = Math.sign(u-p2[0]); return route([...rise(p2,y1,t2[1]),[p2[0]+s*.12,p2[2]-.2,p2[1]],[p2[0]+s*.75,p2[2]+.15,v],[u-s*.75,p2[2]-.1,v],[u-s*.12,p2[2]-.22,v]],over(p2[2]-.15)); });
    const rv = C.railV, ry = p3[2]+.72, R3 = route([...rise(p3,y2,t3[1]),[p3[0]+.04,p3[2]-.1,p3[1]+.15],[p3[0]+.35,p3[2]+.45,p3[1]+.6],[p3[0]+1.2,ry,rv],[(p3[0]+C.finish)/2,ry-.03,rv],[C.finish-.6,ry-.15,rv],[C.finish,ry-.2,rv]],over(p3[2]));
    const home = route([[a210[0],S.y-S.R*Math.cos(30*D)+r,S.v],[3.65,r+.3,-6.3],[3.7,r,-7.2],[3.65,r,-8.9],[3,r,-9.55],[t1[0],r,t1[1]]]);

    // とうめいなパイプ（輪つき）と、2本のレール
    const pipeMat = new T.MeshBasicMaterial({ color:0xa8ecff, transparent:true, opacity:.24, side:T.DoubleSide, depthWrite:false }), vmat = toonMat(0xffffff,{ vcol:true, shade:0x8d7a68 });
    // 歯車と1本目のパイプの色（本体の「透かす」が効く材質）。上の段にいる間は、カメラの前をふさぐので うすくする
    const wmat = G.util.M(0xffffff,{ vertexColors:true }), rmat = G.util.M(0xffffff), pipe1 = pipeMat.clone(); let thin = 0;
    const rods = [], rods1 = [];
    function pipe(R, from, color, mat = pipeMat, ringMat = plain) {
      const pts = []; for (let i=0; i<=26; i++) pts.push(R.at(from+(R.tube-from)*i/26,V(0,0,0)));
      part(G,group,'pipe',new T.TubeGeometry(new T.CatmullRomCurve3(pts,false,'centripetal'),30,.8,12),mat,0,0,0);
      const n = Math.round((R.tube-from)/1.05); for (let i=0; i<=n; i++) { const s = from+(R.tube-from)*i/n; R.at(s,tmp); R.dir(s,tan); rings.box(tmp.x,tmp.y,tmp.z,1,1,i && i<n ? .9 : 2,i && i<n ? color : gold,Math.atan2(tan.x,tan.z),ringMat,true,-Math.asin(clamp(tan.y,-1,1))); }
    }
    function rail(R, from, to, color, list = rods, mat = plain) {
      const side2 = s => { R.dir(s,tan); const l = Math.hypot(tan.x,tan.z) || 1; return [tan.z/l,-tan.x/l]; }, n = Math.max(4,Math.round((to-from)/.35));
      for (const q of [-1,1]) { const pts = []; for (let i=0; i<=n; i++) { const s = from+(to-from)*i/n, [a,b] = side2(s); R.at(s,tmp); pts.push(V(tmp.x+q*a*.44,tmp.y-r*.78,tmp.z+q*b*.44)); } list.push([new T.TubeGeometry(new T.CatmullRomCurve3(pts),Math.round(n*1.3),.07,5),color,0,0,0]); }
      for (let s=from+.25; s<to; s+=.7) { const [a,b] = side2(s); R.at(s,tmp); box(tmp.x,tmp.y-r*.78-.09,tmp.z,1.1,.09,.18,gold,Math.atan2(-b,a),mat,true); }
    }
    pipe(R1,1.75,red,pipe1,rmat); rail(R1,R1.tube,R1.len,red,rods1,rmat); part(G,group,'rails',painted(T,rods1,'color'),wmat,0,0,0).castShadow = true; pipe(R2[0],2.65,blue); for (const R of R2) rail(R,R.tube+.35,R.len,blue); pipe(R3,1.35,green); rail(R3,R3.tube,R3.len,green);
    part(G,group,'rails',painted(T,rods),vmat,0,0,0).castShadow = true;
    // パイプの当たり（たての所）と、レールを支える柱
    C.pipe.forEach(([u,v,top],i) => { solid(u-.45,u+.45,v-.55,v+.35,C.y[i],top-.3,{ see:true }); fill(u-.95,u+.95,v-.95,v+.75,C.y[i],C.y[i]+.05,dark,false); });
    for (let u=3.6; u<=C.finish; u+=1.65) pole.box(u,(y3+1.3+ry-.62)/2,rv,.14,ry-.62-y3-1.3,.14,gold,0,plain,true);
    for (const [u,v] of C.cups) box(u,p2[2]-1.05,(v+e2)/2+.3,.14,.14,1.5,gold);

    // ----- 歯車 -----
    // 歯のある輪。n 歯の数・hole まん中の穴の半径（0 で なし）
    function cog(R, n, depth, hole = 0) {
      const sh = new T.Shape(), th = Math.min(.36,R*.24); for (let i=0; i<n; i++) for (const [k,q] of [[-.32,0],[-.2,1],[.2,1],[.32,0]]) { const a = (i+k)*2*PI/n, d = R-th*.5+q*th; (i || k>-.32 ? sh.lineTo : sh.moveTo).call(sh,d*Math.sin(a),d*Math.cos(a)); }
      sh.closePath(); if (hole) { const h = new T.Path(); h.absarc(0,0,hole,0,2*PI,true); sh.holes.push(h); }
      return new T.ExtrudeGeometry(sh,{ depth, bevelEnabled:false, curveSegments:14 }).translate(0,0,-depth/2);
    }
    const hub = (R,d) => new T.CylinderGeometry(R,R,d,16).rotateX(PI/2);
    function gear(R, n, color, u, y, v) { const holes = Array.from({ length:4 },(_,i) => [hub(R*.17,.27),dark,R*.52*Math.cos(i*PI/2+.4),R*.52*Math.sin(i*PI/2+.4),0]), m = part(G,group,'cog',painted(T,[[cog(R,n,.22),color,0,0,0],[hub(R*.26,.4),gold,0,0,0],...holes]),vmat,u,y,v); m.castShadow = !tower; m.userData.n = n; return m; }
    // 大きい歯車：輪・腕6本（先に台がつく）
    const arm = Array.from({ length:6 },(_,i) => { const g = new T.BoxGeometry(.3,S.R,.16).translate(0,-S.R/2,0).rotateZ((30+60*i)*D); return [g,i%2 ? red : gold,0,0,.02]; });
    const big = part(G,group,'big-cog',painted(T,[[cog(2.05,18,.24,1.5),0x3b78b8,0,0,0],...arm,[hub(.55,.5),red,0,0,0],[hub(.28,.62),gold,0,0,0]],'color'),wmat,S.u,S.y,e1-.24); solid(S.u-1.9,S.u+1.9,e1-.36,e1-.12,.7,4.8,{ see:true }); big.castShadow = true;
    const traySize = S.size, trayGeo = painted(T,[[new T.BoxGeometry(traySize-.05,S.thick,traySize-.05),0xd3a468,0,-S.thick/2,0],[new T.BoxGeometry(.12,.3,traySize),red,-traySize/2+.06,0,0],[new T.BoxGeometry(.12,.3,traySize),red,traySize/2-.06,0,0],[new T.BoxGeometry(traySize-.26,.26,.12),gold,0,-.02,traySize/2-.05],[new T.CylinderGeometry(.5,.5,.02,20),0xf0c46a,0,.01,0]],'color');
    const trays = Array.from({ length:6 },(_,i) => ({ a:30+60*i, mesh:part(G,group,'tray',trayGeo,wmat,0,0,0), mv:G.col.mover({ x:map.X(S.u), y:Y0, z:map.Z(S.v), yaw:0, parts:[{ w:traySize, d:traySize, h:S.thick, see:true }] }) })); trays.forEach(t => { t.mesh.castShadow = t.mesh.receiveShadow = true; });
    // 歯車の前の柵（乗る所と、玉が帰る所だけ あける）と、ふみ台
    for (const [a,b] of [[7,b0],[4.4,5.05]]) fence(a,b,-6.35,-6.17,0,gold,.95); block(5.1,6.95,-7.1,-6.12,0,.3,green); fill(5.25,6.8,-7,-6.2,.3,.315,0xffe08a,false);
    // 2段目：かざりの歯車（おさらが下がると回る）。3段目：階段のうしろの歯車
    const small = [gear(.78,12,red,6.05,y1+1.2,e2-.2),gear(.62,10,green,4.95-.1,y1+.72,e2-.2),gear(.78,12,gold,8,y1+1.25,e2-.2),gear(.62,10,blue,3.3,y1+1.25,e2-.2)], drive = C.lifts.u.map((u,i) => gear(.95,14,[red,gold,blue][i],u+1.3,y2+1.05,e3-.2));

    // ----- 玉を置く台：穴のあいた金の輪と、パイプへの矢印 -----
    const glow = markPaint(G,0xfff07a,.85), hoop = new T.RingGeometry(.8,1.02,36).rotateX(-PI/2);
    const tees = C.tee.map(([u,v],i) => { const y = C.y[i], end = C.pipe[i][1]-1.15; pole.box(u,y+.03,v,1.9,.06,1.9,gold); pole.box(u,y+.05,v,1.3,.04,1.3,0x1c1028); const g = part(G,group,'tee-glow',hoop,glow,u,y+.075,v); for (let a=v+1.05; a<end; a+=.5) for (const s of [-1,1]) box(u+s*.17,y+.012,a,.46,.024,.15,red,s*.75); return g; });

    // ----- 2段目：おさら2つ・行き先のやじるし・はね橋 -----
    const cupGeo = (() => { const pts = [[.05,-.62],[.5,-.58],[.86,-.3],[.98,.06],[.9,.06],[.78,-.24],[.44,-.48],[.05,-.5]].map(([x,y]) => new T.Vector2(x,y)); return painted(T,[[new T.LatheGeometry(pts,24),0xe9b41f,0,0,0]]); })(), cupMat = toonMat(0xffffff,{ vcol:true, shade:0xa5772a, side:T.DoubleSide }), chain = new T.CylinderGeometry(.035,.035,1,5).translate(0,.5,0), rope = G.util.M(0x57606e);
    const cups = C.cups.map(([u,v],i) => { const g = new T.Group(); g.position.set(u,C.cupY[0],v); group.add(g); part(G,g,'cup',cupGeo,cupMat,0,0,0).castShadow = true; const b = part(G,g,'cup-ball',balls3[i],glass,0,.2,0); b.scale.setScalar(r); b.castShadow = true; const ropes = [-.92,.92].map(x => part(G,g,'rope',chain,rope,x,0,0)); return { g, b, ropes, u, v, full:false, k:0, vk:0 }; });
    for (const [u,v] of C.cups) { box(u,y2+1.25,v+.5,2.3,.2,.2,wood[1],0,plain,true); for (const s of [-1,1]) box(u+s*1.05,y2+.62,v+1.2,.2,1.28,.2,wood[1],0,plain,true); for (const s of [-1,1]) box(u+s*1.05,y2+1.2,v+.85,.2,.16,.9,wood[1]); }
    // やじるし：たたくと行き先が変わる。パイプの上のやじるしも同じ向き
    const arrowGeo = c => painted(T,[[cut(T,[[-.95,.24],[.1,.24],[.1,.62],[1,0],[.1,-.62],[.1,-.24],[-.95,-.24]],.24),c,0,0,0]]), [lu,lv] = C.lever, sign = part(G,group,'arrow',arrowGeo(red),vmat,lu,y1+1.55,lv), above = part(G,group,'arrow',arrowGeo(red),vmat,p2[0],p2[2]+1.5,p2[1]); sign.castShadow = above.castShadow = true; above.scale.setScalar(1.1);
    pole.box(lu,y1+.6,lv,.2,1.2,.2,gold,0,plain,true); pole.box(lu,y1+.08,lv,1.1,.16,1.1,blue,0,plain,true); pole.box(lu,y1+1.2,lv,.34,.12,.34,red);
    // はね橋：e2 のふちを軸に、北へたおれて坂になる
    const B = C.bridge, run2 = e2-B.foot, long = Math.hypot(run2,y2-y1), low = -Math.atan2(y2-y1,run2), bridge = new T.Group(); bridge.name = 'bridge'; bridge.position.set(B.u,y2,e2); group.add(bridge);
    { const items = [[new T.BoxGeometry(B.w,.2,long),0x9b6233,0,-.13,-long/2]]; for (let i=0; i<9; i++) items.push([new T.BoxGeometry(B.w-.06,.06,long/9-.07),wood[i%4],0,-.02,-long*(i+.5)/9]); for (const s of [-1,1]) items.push([new T.BoxGeometry(.14,.3,long),red,s*(B.w/2-.055),.06,-long/2]);
      items.push([cut(T,[[-.22,-1],[-.22,.2],[-.6,.2],[0,1],[.6,.2],[.22,.2],[.22,-1]],.05).rotateX(PI/2),0xffe08a,0,-.24,-long*.55]); const m = part(G,bridge,'bridge-board',painted(T,items),vmat,0,0,0); m.castShadow = m.receiveShadow = true; }
    pole.box(B.u-B.w/2-.05,y2+.05,e2,.3,.4,.3,gold); pole.box(B.u+B.w/2+.1,y2+.05,e2,.3,.4,.3,gold);
    const slope = G.col.mover({ x:map.X(B.u), y:Y0-90, z:map.Z((e2+B.foot)/2), yaw:0, parts:[{ w:B.w, d:run2, h:y1, h1:y2, thick:.28 }] });

    // ----- 3段目：出たり引っこんだりする階段 -----
    const L = C.lifts, steps = L.u.map((u,i) => { const h = L.h[i], q = L.size; const m = part(G,group,'step',painted(T,[[new T.BoxGeometry(q,h,q),[red,gold,blue][i],0,-h/2,0],[new T.BoxGeometry(q+.06,.14,q+.06),0xffe08a,0,-.05,0],...[.3,.62].map(k => [new T.BoxGeometry(q+.04,.08,q+.04),wood[1],0,-h*k-.12,0])]),vmat,u,y2,L.v); m.castShadow = m.receiveShadow = true; fill(u-q/2-.12,u+q/2+.12,L.v-q/2-.12,L.v+q/2+.12,y2,y2+.015,dark,false); return { u, h, m, k:0, mv:G.col.mover({ x:map.X(u), y:Y0+y2-h+.03, z:map.Z(L.v), yaw:0, parts:[{ w:q, d:q, h }] }) }; });
    // おわりのしるし（かね）と、ゴールの丸
    const bell = part(G,group,'bell',painted(T,[[new T.CylinderGeometry(.2,.52,.6,16,1,true),gold,0,0,0],[new T.SphereGeometry(.2,12,8),gold,0,.3,0],[new T.SphereGeometry(.13,10,6),red,0,-.34,0]]),cupMat,C.finish+.3,ry-1,rv); pole.box(5.4,y3+.03,10.7,2.2,.06,2.2,red); pole.box(5.4,y3+.06,10.7,1.7,.06,1.7,0xffd75e);
    kit.finish(); pole.finish(); rings.finish();

    // ----- 動き -----
    const world = (u,y,v) => new T.Vector3(map.X(u),Y0+y,map.Z(v)), me = () => G.player, spot = (u,y,v) => ({ pos:{ x:map.X(u), y:Y0+y, z:map.Z(v) } }), turnQ = new T.Quaternion(), axis = V(0,0,0);
    let live = false, now = G.clock, run = null, squad = [], say = '', dir = 0, lever = null, wheel = null, bridgeOn = null, show = 0, clock = 0;
    // 玉：state … up 穴から出る・tee 待つ・run 道を走る・fall 落ちる・ride 歯車に乗る・home 台へ帰る・roll 床を転がる・off なし
    const balls = C.tee.map(([u,v],i) => { const mesh = part(G,group,'marble',balls3[i],glass,u,C.y[i]+r,v); mesh.castShadow = mesh.receiveShadow = true; mesh.scale.setScalar(r); return { i, u, v, y:C.y[i], mesh, color:hue[i], state:'off', t:0, s:0, spd:0, vy:0, foe:null, next:0 }; });
    const set = (b,state) => { b.state = state; b.t = now; };
    function spin(b, dx, dz, ds) { const l = Math.hypot(dx,dz); if (l>1e-4) b.mesh.quaternion.premultiply(turnQ.setFromAxisAngle(axis.set(dz/l,0,-dx/l),ds/r)); }
    function hitBall(b, h) {
      if (h.silent || !h.by || b.state!=='tee') return; if (b.i===0 && wheel.on) return;
      set(b,'run'); b.s = 0; b.spd = 5; if (run) run.hit++; const p = world(b.u,b.y+r,b.v); G.fx.sfx('marble',b.foe,1); G.fx.sfx('pierce',b.foe,.5); G.fx.impact(p,b.color,true); G.fx.sparks(p.clone(),0xffe27a,16,7); G.fx.shake(.12);
      if (b.i===2 && run) run.race++;
    }
    function turn(h) { if (h.silent || !h.by || now-lever.data.t<.35) return; lever.data.t = now; dir = 1-dir; if (run) run.lever++; G.fx.sfx('guard',lever,.9); G.fx.sparks(lever.pos.clone().setY(lever.pos.y+1.5),0xffe27a,10,5); }
    const thing = (o,onHit) => G.enemy.add({ name:'しかけ', y:0, hp:1e6, weight:1000, armor:true, grab:false, fly:true, lock:false, bar:false, map:false, pose:false, onHit, ...o });
    function placeWheel(a, warp) {   // a：回った角（度）
      wheel.a = a; big.rotation.z = a*D; for (const t of trays) { const q = (t.a+a)*D, u = S.u+S.R*Math.sin(q), y = S.y-S.R*Math.cos(q); t.u = u; t.y = y; t.mesh.position.set(u,y,S.v); t.mv.set(map.X(u),Y0+y-S.thick,map.Z(S.v),0,warp); }
    }
    const glide = (q,a = .12) => { const v = 1/(1-a); return q<a ? v*q*q/(2*a) : q>1-a ? 1-v*(1-q)*(1-q)/(2*a) : v*(q-a/2); };
    function placeStep(s, k, warp) { s.k = k; const y = y2+s.h*k+.03; s.m.position.y = y; s.mv.set(map.X(s.u),Y0+y-s.h,map.Z(L.v),0,warp); }
    function reset() {
      wheel = { on:false, a:0, from:0, t:0, b:null, tick:0 }; placeWheel(0,true); dir = 0; show = 0; bridgeOn = { state:'up', a:B.up, v:0 }; slope.set(slope.x,Y0-90,slope.z,0,true);
      for (const c of cups) Object.assign(c,{ full:false, k:0, vk:0 }); for (const s of steps) placeStep(s,0,true); for (const b of balls) { set(b,'up'); b.mesh.visible = true; }
      clock = 0;
    }
    function clear() { for (const e of squad) e.remove(); squad = []; for (const b of balls) if (b.foe) { b.foe.remove(); b.foe = null; } if (lever) { lever.remove(); lever = null; } live = false; }
    function start() {
      clear(); live = true; now = G.clock; reset(); run = { t:0, go:now, hit:0, lever:0, turn:0, cup:0, spill:0, bowl:0, race:0, done:0 };
      for (const b of balls) b.foe = thing({ x:map.X(b.u), y:Y0+b.y, z:map.Z(b.v), r, h:2*r, data:{ marble:b } },h => hitBall(b,h));
      lever = thing({ x:map.X(lu), y:Y0+y1, z:map.Z(lv), r:.5, h:1.9, data:{ t:-9 } },turn);
      for (const [u,v,f] of C.foes) squad.push(addDanboru(G,soldier,map.X(u),map.Z(v),rand,squad,undefined,Y0+C.y[f]));
    }
    // 穴から新しい玉が出る
    function again(b, wait = C.again) { set(b,'off'); b.next = now+wait; b.mesh.visible = false; }
    function land(b) {   // 道の終わり
      if (b.i===0) { b.tray = trays.reduce((m,t) => Math.abs(((t.a+wheel.a)%360+360)%360-210)<Math.abs(((m.a+wheel.a)%360+360)%360-210) ? t : m); set(b,'fall'); b.vy = 0; }
      else if (b.i===1) { set(b,'fall'); b.vy = 0; }
      else { G.fx.sfx('iron',b.foe,.8); G.fx.sparks(world(C.finish,ry-.5,rv),0xffe27a,12,5); bell.userData.t = now; again(b,L.fall); }
    }
    function moveBall(b, dt) {
      const m = b.mesh.position;
      if (b.state==='off') { if (b.next && now>=b.next) { b.next = 0; if (b.i===1 && cups.every(c => c.full)) return; set(b,'up'); } else return; }
      if (b.state==='up') { const k = ease(Math.min(1,(now-b.t)/.45)); b.mesh.visible = true; m.set(b.u,b.y-r+2*r*k+.25*Math.sin(k*PI),b.v); if (k>=1) { set(b,'tee'); G.fx.sfx('step',b.foe,.8); } }
      else if (b.state==='tee') m.set(b.u,b.y+r,b.v);
      else if (b.state==='run' || b.state==='home') {
        const R = b.state==='home' ? home : b.i===0 ? R1 : b.i===2 ? R3 : b.s<R2[0].tube ? R2[dir] : R2[b.way]; if (b.i===1 && b.s<R.tube) b.way = dir;
        const want = b.state==='home' ? 4 : b.s<R.tube ? Math.max(C.top,C.shot-b.s*.9) : b.i===2 ? C.race : C.rail; b.spd += clamp(want-b.spd,-26*dt,40*dt); const ds = b.spd*dt; b.s += ds; R.dir(b.s,tan); spin(b,tan.x || tan.y,tan.z,ds); R.at(b.s,m);
        if (now>=(b.snd || 0)) { b.snd = now+.17; if (R!==home || b.s>1) G.fx.sfx('roll',b.foe,b.i===2 ? 1 : .7); }
        if (b.s>=R.len) { if (b.state==='home') set(b,'tee'); else land(b); }
      } else if (b.state==='fall') {
        b.vy -= 24*dt; m.y += b.vy*dt; const c = b.i===1 && cups[b.way], floor = c ? c.g.position.y+.2 : b.tray.y+r;
        if (c) { m.x += (c.u-m.x)*Math.min(1,dt*10); m.z += (c.v-m.z)*Math.min(1,dt*10); } else { m.x += (b.tray.u-m.x)*Math.min(1,dt*12); m.z += (S.v-m.z)*Math.min(1,dt*12); }
        if (c && c.full) { if (m.y<=floor+2*r-.1) { set(b,'roll'); b.vy = 4.5; b.spd = 3.4; if (run) run.spill++; G.fx.sfx('marble',b.foe,.9); G.fx.toast('この おさらは もう いっぱい！ やじるしを たたこう'); } }
        else if (m.y<=floor) {
          G.fx.sfx('bash',b.foe,1); G.fx.shake(.12); G.fx.sparks(world(m.x,m.y,m.z),0xffe27a,10,4);
          if (c) { c.full = true; c.vk = 3; if (run) run.cup++; again(b,.9); const n = cups.filter(q => q.full).length; G.fx.toast(n>1 ? 'はしが おりる！' : 'あと 1つ！ やじるしを たたいて はんたいの おさらへ'); if (n>1) bridgeOn.wait = now+.5; }
          else { m.y = floor; set(b,'ride'); Object.assign(wheel,{ on:true, from:wheel.a, t:now, b }); if (run) run.turn++; G.fx.sfx('iron',b.foe,.7); }
        }
      } else if (b.state==='ride') m.set(b.tray.u,b.tray.y+r,S.v);
      else if (b.state==='roll') {   // おさらから あふれた玉：北へ転がって、兵をはねて、ふちで割れる
        b.vy -= 24*dt; m.y += b.vy*dt; if (m.y<y1+r) { m.y = y1+r; b.vy = Math.abs(b.vy)>2 ? -b.vy*.35 : 0; } b.spd = Math.min(7,b.spd+4*dt); m.z -= b.spd*dt; spin(b,0,-1,b.spd*dt);
        const w = world(m.x,m.y,m.z); for (const e of squad) if (e.alive && Math.hypot(e.pos.x-w.x,e.pos.z-w.z)<r+e.r+.1 && Math.abs(e.pos.y+.6-w.y)<1.4 && !(e.data.bowlT>now)) { e.data.bowlT = now+1; e.kb.set(0,0,-9); e.vy = 9; e.ground = false; e.stun = 1.2; e.knock = true; G.fx.impact(w,0xffe08a,true); G.fx.sfx('hit',e); e.damage(40,me()); if (run) run.bowl++; G.fx.toast('ストライク！'); }
        if (m.z<e1+.5) { G.fx.impact(w,b.color,true); G.fx.sparks(w.clone(),b.color,22,8); G.fx.sfx('glass',b.foe,.8); again(b); }
      }
      if (b.foe) { const f = b.foe.pos; f.set(map.X(m.x),Y0+m.y-r,map.Z(m.z)); b.foe.vy = 0; b.foe.burnT = 0; b.foe.hp = b.foe.max; b.foe.solid = b.state==='tee' || b.state==='up'; }
    }
    // 回る台と壁の間に入った者を、北へぽんと出す
    const bodies = () => [me(),...squad].filter(q => q && q.alive);
    function pit(q) { const u = q.pos.x-map.X(0), v = q.pos.z-map.Z(0), y = q.pos.y-Y0; if (v<-6.15 || v>e1 || u>b0 || y>2 || trays.some(t => t.mv.has(q))) return; const side = u>6.95 || u<4.3; if (!side) return; q.kb.set(0,0,-11); q.vy = Math.max(q.vy,6); q.ground = false; }
    function moveWheel() {
      if (!wheel.on) return; const k = Math.min(1,(now-wheel.t)/S.time); placeWheel(wheel.from+S.step*glide(k)); bodies().forEach(pit);
      const n = Math.floor(wheel.a/10); if (n!==wheel.tick) { wheel.tick = n; G.fx.sfx('tick',spot(S.u,S.y,S.v),.7); }
      if (k>=1) { wheel.on = false; wheel.a = (wheel.from+S.step)%360; placeWheel(wheel.a); const b = wheel.b; if (b) { set(b,'home'); b.s = 0; b.spd = 1; wheel.b = null; } }
    }
    function moveBridge(dt) {
      const b = bridgeOn, n = cups.filter(c => c.full).length;
      if (b.state==='up' && n) b.state = 'half';
      if (b.state==='half') { b.a += (B.half-b.a)*Math.min(1,dt*2.6); if (n>1 && now>=(b.wait || 0) && b.a<1.2) { b.state = 'fall'; b.v = 0; } }
      else if (b.state==='fall') {
        b.v -= 5.5*Math.cos(b.a)*dt+.6*dt; b.a += b.v*dt; if (b.a<=low) {
          b.a = low; b.state = 'down'; b.v = 0; b.t = now; slope.set(slope.x,Y0,slope.z,0,true); G.fx.sfx('slam',spot(B.u,y1,B.foot),1); G.fx.shake(.3); for (const u of [.9,1.7,2.5]) G.fx.puff({ x:map.X(u), y:Y0+y1, z:map.Z(B.foot) },0xd9b98a,8);
          // 橋の下にいた者は、橋の上へ
          for (const q of bodies()) { const u = q.pos.x-map.X(0), v = q.pos.z-map.Z(0), y = q.pos.y-Y0; if (Math.abs(u-B.u)>B.w/2+.5 || v<B.foot-.5 || v>e2 || y>y2) continue; const top = y1+(y2-y1)*clamp((v-B.foot)/run2,0,1); if (y<top) { q.pos.y = Y0+top+.05; q.vy = 5; q.ground = false; } }
        }
      }
      bridge.rotation.x = b.a+(b.state==='down' && now-b.t<.5 ? .05*Math.abs(Math.sin((now-b.t)*14))*(1-(now-b.t)*2) : 0);
    }
    function moveSteps(dt) {
      const b = balls[2], on = b.state==='run' && b.s>1.2; steps.forEach((s,i) => { const k = clamp(s.k+(on ? dt/L.rise : -dt/L.fall)*(on && b.s<1.2+i*.9 ? 0 : 1),0,1); if (on && !s.k && k) G.fx.sfx('step',spot(s.u,y2,L.v),1); if (k!==s.k || s.moving) { s.moving = k!==s.k; placeStep(s,k); } });
      const left = on ? (R3.len-b.s)/C.race : 9; if (on && left<2 && now>=(b.warn || 0)) { b.warn = now+.25; G.fx.sfx('tick',spot(7,y2,L.v),1); } for (const s of steps) s.m.position.x = s.u+(on && left<1.6 ? .03*Math.sin(now*60) : 0);
      for (const d of drive) d.rotation.z += (on ? 1.5 : 0)*dt*(d===drive[1] ? -1 : 1);
    }
    function drawCups(dt) {
      cups.forEach(c => { c.vk += ((c.full ? 1 : 0)-c.k)*60*dt-c.vk*7*dt; const was = c.k; c.k += c.vk*dt; const y = C.cupY[0]+(C.cupY[1]-C.cupY[0])*c.k; c.g.position.y = y; c.b.visible = c.full; for (const q of c.ropes) q.scale.y = y2+1.2-y; const d = (c.k-was)*5; small.forEach((g,i) => { g.rotation.z += d*(i%2 ? 1.25 : -1); }); });
      show += ((dir ? 1 : 0)-show)*Math.min(1,dt*14); const a = show*PI; sign.rotation.y = above.rotation.y = a; const hot = 1+.05*Math.sin(now*6); above.scale.setScalar(1.1*hot);
      const ring = 1+.08*Math.sin(now*7); tees.forEach((g,i) => { g.visible = balls[i].state==='tee'; g.scale.setScalar(ring); });
      const bt = now-(bell.userData.t ?? -9); bell.rotation.x = bt<2 ? .5*Math.exp(-bt*2)*Math.sin(bt*16) : 0;
    }
    function hint(p) {
      const y = p.y-Y0, v = p.z-map.Z(0), P = me(); if (!run.done) run.t = now-run.go;
      if (!run.done && P.ground && y>y3-.05 && v>e3+.3) { run.done = now; G.fx.sfx('chest',P); G.fx.toast('のぼりきった！'); for (const c of [0xffe27a,0xf26d91,0x5fffd2]) G.fx.sparks(p.clone().setY(p.y+1.2),c,20,8); }
      if (run.done) return `のぼりきった！ ${run.t.toFixed(1)}びょう・ビー玉 ${run.hit}かい`;
      if (y<y1-.2 && v<e1) return wheel.on ? '歯車に のって 上へ！' : 'ビー玉を たたいて パイプへ → 歯車が まわる';
      if (y<y2-.2 && v<e2) return bridgeOn.state==='down' ? 'はしを わたろう' : cups.some(c => c.full) ? 'やじるしを たたくと、玉の 行き先が かわる' : 'ビー玉を 2つの おさらに 1つずつ 入れよう';
      return 'ビー玉が 走っている 間だけ かいだんが 出る！';
    }
    function update(p) {
      const dt = Math.min(.05,G.clock-now); now = G.clock; if (!live || dt<=0) return live ? say : undefined;
      if (!map.near(p,C.reach) || p.y<Y0-3) { clear(); return; }
      moveWheel(); const n = Math.ceil(dt/.017); for (let i=0; i<n; i++) for (const b of balls) moveBall(b,dt/n); moveBridge(dt); moveSteps(dt); drawCups(dt);
      if (lever) { lever.pos.set(map.X(lu),Y0+y1,map.Z(lv)); lever.vy = 0; lever.burnT = 0; lever.hp = lever.max; }
      const up = p.y-Y0>y1-.1 && p.z-map.Z(0)>e1-.3 ? 1 : 0; thin += (up-thin)*Math.min(1,dt*6); if (Math.abs(up-thin)<.01) thin = up;
      for (const m of [wmat,rmat,pipe1]) { m.opacity = (m===pipe1 ? .24 : 1)*(1-.86*thin); if (m!==pipe1) { m.transparent = thin>0; m.depthWrite = thin<.5; } }
      return say = hint(p);
    }
    wheel = { on:false, a:0 }; reset();
    return { group, start, update, clear, entry:{ x:map.X(4.4), y:Y0, z:map.Z(-11), yaw:0 }, map, balls, cups, trays, steps, get wheel() { return wheel; }, get bridge() { return bridgeOn; }, get dir() { return dir; }, get squad() { return squad; }, get stats() { return run; }, get live() { return live; } };
  }

  // ===== 塔の番人「けしごむ砲兵長」（2026-12-28）。使いこんだ大きい消しゴムの体に、紙ケースの軍服。肩に ラムネのびんの大砲をかつぎ、
  // 背中の あみに入ったビー玉を つめて うつ。模様の画像は使わず、点ごとの色だけ（びんの中の玉だけ marbleSkin）。+z が正面・足もとが 0。
  // w・d 体の幅と厚さ・sleeve 紙ケースの下と上・top 頭のてっぺん・gun 大砲の軸の場所
  const HOCHO = { w:1.5, d:1.06, sleeve:[.52,1.72], top:2.72, gun:[-1.24,2.02,-.28], r:.95, h:3,
    // hp 体力・soft ふだんの攻撃の効き方・half ここから手ごわくなる・mercy 当たったあと、次の玉が当たらない秒・laneAt 玉の道が始まる前への長さ
    hp:340, soft:.5, half:.5, walk:1.5, turn:2.4, mercy:1.3, laneAt:1.5,
    // うつ：load つめる・aim ねらう（赤い帯がのびる。lock は向きを変えない最後の秒）・r 玉の半径・speed 速さ・rest つぎまで・quick 2発目のつめる長さの割合・iron 何発に1つが鉄か（半分から）
    shot:{ load:.7, aim:.9, lock:.22, fire:.42, rest:1.5, quick:.75, r:.62, speed:9.5, len:17, dmg:12, kb:8.5, up:6, iron:3 },
    // どすん：near この近さに hug 秒いると・wind かがむ・air はねる・up 高さ・r 届く半径
    press:{ near:3.5, hug:.55, wind:.72, air:.44, up:1.5, r:3.4, dmg:10, kb:10, rest:1 },
    // ばらまく（半分から。あとは every 発うつごとに）：n 玉の数・arc 広さ・iron まん中の玉は鉄・life 割れるまで
    spill:{ wind:1, n:5, arc:1.9, gap:.09, speed:6.2, iron:2, life:4.6, every:4, rest:1.7 },
    // 打ち返し：speed 帰る速さ・dmg 当たった威力・daze 目を回す秒・mul その間の倍率・late 玉へ向けてふり始めてからこの秒は当たらない・ahead 当たりを玉より前へ出す長さ
    back:{ speed:17, dmg:24, daze:3.4, mul:1.5, late:.24, ahead:.7 } };
  function makeHocho(G, skin) {
    const T = G.THREE, { toonMat } = G.util, S = HOCHO, sides = [-1,1], { w:W,d:D,top } = S, [s0,s1] = S.sleeve;
    const white = 0xf6f4ec, blue = 0x2f78c0, deep = 0x225a94, gold = 0xf6bd45, brass = 0xc98a2e, navy = 0x24315c, ink = 0x1b1b28, foot = 0xf7b73c, crumb = 0x6f6b7c, net = 0xe86a2c, glassy = 0x46b9ac, line = 0x1c2a4a;
    const mat = toonMat(0xffffff,{ vcol:true, shade:0xa6a6cb, gloss:.3, spec:0xffffff });
    const { dress,box,sheet,decal,ring,put,merge } = shapeKit(G,mat,line);
    const lathe = (pts,n,color) => dress(new T.LatheGeometry(pts.map(([x,y]) => new T.Vector2(x,y)),n),color), tube = (r0,r1,h,n,color,open = false) => dress(new T.CylinderGeometry(r0,r1,h,n,1,open),color);
    const ball = (r,n,m,color) => dress(new T.SphereGeometry(r,n,m),color);
    // 角の丸い箱（消しゴム）
    function rubber(w, h, d, r, color) {
      const g = new T.BoxGeometry(w,h,d,5,5,5), p = g.attributes.position, nor = g.attributes.normal, n = new T.Vector3();
      const at = (c,H) => { const i = Math.round((c/H+1)*2.5); return [-H,-H+r*.42,-H+r,H-r,H-r*.42,H][i]; }, core = (c,H) => Math.max(-H+r,Math.min(H-r,c));
      for (let i=0; i<p.count; i++) {
        const q = [[p.getX(i),w/2],[p.getY(i),h/2],[p.getZ(i),d/2]].map(([c,H]) => { const a = at(c,H); return [a,core(a,H)]; });
        n.set(...q.map(([a,c]) => a-c)).normalize(); p.setXYZ(i,...q.map(([,c],k) => c+n.getComponent(k)*r)); nor.setXYZ(i,n.x,n.y,n.z);
      }
      return dress(g,color);
    }
    const model = new T.Group(), body = new T.Group(); model.name = 'hocho'; body.name = 'hocho-body'; model.add(body);

    // ----- 体：下に出た消しゴム、青い紙ケース（まん中は白い帯・金のボタン・すそに白いチューリップ）-----
    const sh = s1-s0, sm = (s0+s1)/2, z = D/2+.03, stripe = .46, flat = (pts,color,x,y,off = 0) => put(dress(sheet(pts,.01+off),color),x,y,z);
    const case_ = put(box(W+.06,sh,D+.06,(a,n) => Math.abs(n[1])>.5 ? white : blue),0,sm,0), band = [1,-1].map(k => put(dress(sheet([[-stripe/2,-sh/2],[stripe/2,-sh/2],[stripe/2,sh/2],[-stripe/2,sh/2]],0),white),0,sm,k*(z+.006),0,k>0 ? 0 : PI));
    const rims = [s0+.05,s1-.05].map(y => put(box(W+.09,.1,D+.09,white),0,y,0));
    const tulip = [[-.15,.13],[-.13,-.02],[-.05,-.1],[.05,-.1],[.13,-.02],[.15,.13],[.07,.04],[0,.15],[-.07,.04]], stem = [[-.018,-.1],[-.018,-.42],[.018,-.42],[.018,-.1]].reverse(), leaf = [[.018,-.4],[.05,-.26],[.15,-.17],[.13,-.33]];
    const flowers = sides.map(s => [tulip.slice().reverse(),stem,leaf,leaf.map(([x,y]) => [-x,y]).reverse()].map(p => flat(p,white,s*.5,s0+.74)));
    const buttons = [.4,.64,.88].map(k => put(tube(.075,.075,.06,8,gold),0,s0+sh*k,z+.02,PI/2));
    const belt = put(box(W+.1,.13,D+.1,navy),0,s0+.2,0), buckle = put(decal(ring(.13,.13,12),gold,line,.02),0,s0+.2,z+.03);
    const tail = put(dress(new T.ConeGeometry(.17,.42,6).rotateX(-PI/2+.35),white),0,.5,-D/2-.16);
    const pad = put([ball(1,8,4,gold).scale(.3,.13,.4),tube(.3,.3,.05,10,brass).scale(1,1,1.33)],W/2-.03,s1+.02,0,0,0,-.12);
    const saddle = [put(box(.62,.12,.3,0xb9783f),-W/2-.18,s1-.17,-.1,0,0,.0),put(box(.12,.5,.24,0x9a5f30),-W/2-.08,s1-.42,-.1,0,0,.35)];
    merge(body,'coat',[put(rubber(W-.04,.44,D-.04,.12,white),0,.5,0),case_,band,rims,flowers,buttons,belt,buckle,tail,pad,saddle]).castShadow = true;

    // ----- 背中：ビー玉の あみ袋 -----
    const sack = [], hues = [0x2f7fd6,0x2f9a57,0xe0762a,0xd94f8a,0xf2c14a], spots = [[-.2,-.28],[.2,-.26],[0,-.05],[-.3,.02],[.3,.04],[-.16,.24],[.17,.26],[0,-.42]];
    spots.forEach(([x,y],i) => { const q = 1-(x*x+y*y)*1.1; sack.push(put(ball(.19,8,5,hues[i%5]),x,y,-.16-.26*q)); });
    // あみ：オレンジの袋から玉がはみ出し、太いひもが たてと よこに かかる
    sack.push(put(ball(.46,8,6,0xb8481c).scale(1,1.22,.72),0,-.04,-.12),...[[-.42,-.02],[0,.02],[.42,-.02]].map(([a,y]) => put(dress(new T.TorusGeometry(.53,.034,3,8,PI).rotateZ(-PI/2).rotateY(PI/2),net).scale(1,1.12,1),0,y-.04,-.12,0,a)),
      ...[-.3,.06].map(y => put(dress(new T.TorusGeometry(.49,.034,3,8,PI).rotateX(-PI/2),net),0,y,-.12)),put([tube(.06,.17,.2,6,net),tube(.17,.08,.12,6,net).translate(0,.15,0)],0,.6,-.2),put(tube(.1,.1,.07,8,gold),0,.54,-.2));
    const bag = merge(body,'bag',sack,.12,sm+.02,-D/2-.05); bag.castShadow = true;

    // ----- 頭：少しすりへって かたむいた消しゴム。くちばし・太いまゆ・消しかすの ひげ -----
    const hh = top-s1+.1, head = new T.Group(); head.name = 'head'; head.position.set(0,s1-.06,0); body.add(head);
    const eye = s => [put(decal(ring(.155,.165,16),0xffffff,ink,.026),s*.32,.62,D/2-.005),put(dress(sheet(ring(.085,.095,12),.02),ink),s*.29,.62,D/2),put(dress(sheet(ring(.03,.032,8),.026),0xffffff),s*.29-.03,.66,D/2)];
    const brow = s => { const p = [[-.24,-.02],[.2,-.17],[.25,-.02],[-.2,.15]].map(([x,y]) => [-s*x,y]); return put(decal(s>0 ? p.reverse() : p,gold,ink,.022),s*.36,.86,D/2+.02); };
    const blush = s => [0,1,2].map(i => put(dress(sheet([[-.05,-.05],[-.025,-.05],[.05,.05],[.025,.05]],.008),0xee8c98),s*.55+(i-1)*.06,.42,D/2));
    const curl = s => [[.09,.0,.1],[.2,-.035,.105],[.31,-.045,.095],[.41,-.01,.08],[.47,.07,.062],[.45,.14,.045]].map(([x,y,r],i) => put(ball(r,6,4,i%2 ? 0x827e90 : crumb).scale(1.25,1,.9),s*x,.29+y,D/2+.05,0,0,s*(.3-i*.2)));
    merge(head,'face',[put(rubber(W-.08,hh,D-.04,.15,white),0,hh/2,0),...sides.map(eye),...sides.map(brow),...sides.map(blush),...sides.map(curl),
      put(dress(new T.CylinderGeometry(.02,.2,.34,4).rotateX(PI/2).scale(1,.72,1),(a,n) => n[1]<-.1 ? 0xd9922c : gold),0,.46,D/2+.13)]).castShadow = true;

    // ----- 帽子：士官の帽子。つばの上の しるしは ビー玉 -----
    const hat = new T.Group(); hat.name = 'hat'; hat.position.set(0,hh-.02,.02); head.add(hat);
    const brim = [], arc = [-1.15,-.77,-.38,0,.38,.77,1.15], rim = (a,k,y) => [(.74+k)*Math.sin(a),y,(.57+k)*Math.cos(a)];
    { const pos = [], out = arc.map(a => .3*Math.cos(a*.95)+.02); for (let i=0; i<6; i++) for (const [t,flip] of [[0,0],[-.05,1]]) { const a = rim(arc[i],-.04,.06+t), b = rim(arc[i+1],-.04,.06+t), c = rim(arc[i+1],out[i+1],-.06+t), e = rim(arc[i],out[i],-.06+t); (flip ? [a,b,c,a,c,e] : [a,c,b,a,e,c]).forEach(q => pos.push(...q)); }
      for (let i=0; i<6; i++) { const c = rim(arc[i+1],out[i+1],-.06), e = rim(arc[i],out[i],-.06), c2 = rim(arc[i+1],out[i+1],-.11), e2 = rim(arc[i],out[i],-.11); [e,e2,c2,e,c2,c].forEach(q => pos.push(...q)); }
      const g = new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.computeVertexNormals(); brim.push(dress(g,ink)); }
    merge(hat,'cap',[lathe([[.77,-.06],[.76,.2],[.77,.24],[.98,.42],[.97,.5],[.8,.57],[0,.62]],16,(a,n) => a[1]<.215 ? navy : blue).scale(1,1,.78),tube(.775,.775,.06,16,gold,true).scale(1,1,.78).translate(0,.215,0),tube(.985,.985,.05,16,white,true).scale(1,1,.78).translate(0,.45,0),brim,
      put([ball(.15,9,6,0x54d8c4).translate(0,0,.02),dress(new T.TorusGeometry(.17,.045,4,12),gold),put(tube(.17,.17,.06,14,brass),0,0,-.03,PI/2)],0,.27,.69,-.2)]).castShadow = true;

    // ----- 大砲：ラムネのびん。口が前。くびれの所は とうめいで、つめた玉が見える -----
    const gun = new T.Group(), shell = new T.Group(); gun.name = 'gun'; shell.name = 'shell'; gun.position.set(...S.gun); body.add(gun); gun.add(shell);
    const along = g => g.rotateX(PI/2), hoop = (r,z,h = .1,c = gold) => along(tube(r,r,h,12,c)).translate(0,0,z);
    const shine = (a,n) => n[1]>.55 && n[0]<.25 ? 0xb9f1e6 : n[1]<-.5 ? 0x2f938c : glassy;
    merge(shell,'bottle',[along(lathe([[0,-1.2],[.36,-1.2],[.46,-1.12],[.47,-.3],[.42,-.08],[.3,.08],[.29,.16]],12,shine)),hoop(.485,-1.02,.12),hoop(.485,-.42,.12),hoop(.35,.16,.1),hoop(.47,.98,.12),
      ...[0,1,2].map(i => put(box(.07,.07,.76,gold),.44*Math.sin(i*2.094+PI),.44*Math.cos(i*2.094+PI),.57)),
      along(lathe([[.3,1.02],[.4,1.04],[.47,1.24],[.52,1.42],[.44,1.42],[.36,1.2],[.3,1.1]],12,(a,n) => a[2]>1.3 ? white : 0x3b86d6)),along(tube(.3,.3,.02,12,ink)).translate(0,0,1.13),
      // びんの はり紙：白地に青い線と、赤い丸
      along(tube(.478,.478,.4,12,white,true)).translate(0,0,-.72),...[-.57,-.87].map(z => along(tube(.483,.483,.05,12,0x3b86d6,true)).translate(0,0,z)),
      put(decal(ring(.13,.13,12),0xe0523a,line,.014),-.475,0,-.72,0,-PI/2),put(decal(ring(.13,.13,12),0xe0523a,line,.014),0,.475,-.72,-PI/2)]).castShadow = true;
    const clear = G.util.M(0xaef0e4,{ transparent:true, opacity:.34, depthWrite:false, roughness:.1 });
    part(G,shell,'neck',along(new T.LatheGeometry([[.29,.18],[.4,.34],[.42,.57],[.4,.8],[.3,1]].map(([x,y]) => new T.Vector2(x,y)),16)),clear,0,0,0);
    const load = part(G,body,'load',skin.ball(12,8)[0],skin.glass,0,0,0); load.visible = false;

    // ----- ヒレ（紙ケースの そで）と足 -----
    const fin = [[-.15,.1],[.15,.1],[.19,-.5],[.13,-.72],[-.13,-.72],[-.19,-.5]].reverse(), tip = [[-.172,-.62],[.172,-.62],[.14,-.84],[0,-.9],[-.14,-.84]].reverse();
    for (const s of sides) {
      const arm = new T.Group(); arm.name = 'arm'+s; arm.position.set(s*(W/2+.05),s1-.16,.05); body.add(arm);
      merge(arm,'fin'+s,[put(dress(cut(T,fin,.17),(a,n) => Math.abs(n[2])<.5 ? deep : blue),0,0,0,0,PI/2),put(dress(cut(T,tip,.2),white),0,0,0,0,PI/2),put(box(.2,.07,.36,gold),0,-.55,0)]);
    }
    const toe = [[-.2,-.3],[.2,-.3],[.3,.26],[.17,.24],[.1,.38],[0,.27],[-.1,.38],[-.17,.24],[-.3,.26]];
    for (const s of sides) merge(model,'foot'+s,[put(dress(cut(T,toe,.14),(a,n) => Math.abs(n[2])>.5 ? foot : 0xc9841f),0,.07,0,PI/2),tube(.12,.13,.3,8,foot).translate(0,.22,-.06)],s*.38,0,.06);

    // ----- 目を回した星・うつ帯・ばらまく扇 -----
    const stars = dizzyStars(G,head,hh+.95,.95), find = n => model.getObjectByName(n), arms = sides.map(s => [s,find('arm'+s)]), feet = sides.map(s => [s,find('foot'+s)]);
    const rail = new T.Group(); rail.position.x = S.gun[0]; model.add(rail); model.tell = laneMark(G,rail,S.shot.r*2,S.shot.len,S.laneAt).show;
    const fan = new T.Group(), slice = () => new T.CircleGeometry(1,20,-PI/2-S.spill.arc/2-.12,S.spill.arc+.24).rotateX(-PI/2); fan.name = 'warning'; fan.visible = false; fan.position.y = .05; fan.scale.set(6.5,1,6.5); model.add(fan);
    part(G,fan,'area',slice(),markPaint(G,0xff1829,.34),0,0,0); const fill = part(G,fan,'fill',slice(),markPaint(G,0xff1829,.5),0,.012,0);
    model.fan = k => { fan.visible = k>0; fill.scale.set(Math.max(.01,k),1,Math.max(.01,k)); };
    model.REST = { pitch:0, roll:0, twist:0, lift:0, tall:1, nod:0, look:0, tilt:0, hat:0, stride:0, scrape:0,
      gp:0, gy:0, gk:0,            // 大砲：上向き・横・うしろへ下がる
      a0:.32, a1:1.15, b0:.42, b1:.1 };   // ヒレ（a 右＝大砲をささえる・b 左）：外へ・前へ
    model.dizzy = (on,t) => { stars.visible = on; stars.rotation.y = t*4; };
    model.pose = (p, phase = 0) => {
      const fat = 1+(1-p.tall)*.5; body.rotation.set(p.pitch,p.twist,p.roll,'YXZ'); body.position.set(0,p.lift,0); body.scale.set(fat,p.tall,fat);
      head.rotation.set(p.nod,p.look,p.tilt); hat.position.y = hh-.02+.28*p.hat; hat.rotation.set(-.22*p.hat,0,.2*p.hat);
      gun.rotation.set(-p.gp,p.gy,0,'YXZ'); shell.position.z = -p.gk;
      for (const [s,a] of arms) { const k = s<0 ? 'a' : 'b'; a.rotation.set(-p[k+1],0,s*p[k+0],'ZXY'); }
      for (const [s,f] of feet) { const a = Math.sin(phase)*s, b = Math.max(0,Math.cos(phase)*s); f.position.set(s*.38,.2*b*p.stride+Math.max(0,p.lift),.06+.34*a*p.stride-(s>0 ? p.scrape : 0)); f.rotation.x = -.35*b*p.stride; }
    };
    // つめる玉：kind は色の番号（なし＝かくす）・k 0〜1 あみ から びんの口へ とんで、くびれに おさまるまで
    const geos = skin.ball(12,8), q = new T.Vector3();
    model.load = (kind, k = 1) => {
      load.visible = kind!=null; if (kind==null) return; model.updateWorldMatrix(true,true); load.geometry = geos[kind]; load.scale.setScalar(.3);
      const mouth = shell.localToWorld(q.set(0,0,k<.72 ? 1.5 : 1.5-.93*(k-.72)/.28)); body.worldToLocal(mouth);
      if (k<.72) { const u = k/.72, a = [.12,s1+.05,-D/2-.45]; load.position.set(a[0]+(mouth.x-a[0])*u,a[1]+(mouth.y-a[1])*u+4*1.15*u*(1-u),a[2]+(mouth.z-a[2])*u); load.rotation.x = u*9; } else load.position.copy(mouth);
    };
    // 大砲の口（世界の位置）
    model.mouth = v => { model.updateWorldMatrix(true,true); return shell.localToWorld(v.set(0,0,1.45)); };
    model.stand = (o = {}) => { model.pose({ ...model.REST, ...o }); model.updateMatrixWorld(true); };
    model.stand();
    return model;
  }

  // 砲兵長の戦い方。ふだんは ぷにぷにで攻撃が半分しか効かない。うってくるビー玉を打ち返して当てると、目を回して 1.5倍 効く。
  // 離れていれば うつ、くっつかれたら どすん。体力が半分から、2発つづける・3発に1つが鉄の玉・足もとに玉をばらまく。
  // o：{ x, z, y, yaw, area:[x0,x1,z0,z1] 玉が割れる ふち, on(位置) 始める場所か, rand, onDie }。片づけは e.data.clear()。
  function addHocho(G, model, skin, o) {
    const S = HOCHO, C = S.shot, B = S.press, D = S.spill, K = S.back, T = G.THREE, { clamp } = G.util, rand = o.rand || Math.random, root = G.solo.root, side = -S.gun[0], Y = o.y || 0, [x0,x1,z0,z1] = o.area;
    const X = { ...model.REST }, V = {}, p = { ...model.REST }; for (const k in X) V[k] = 0;
    let act = 'ready', t = 0, len = 1, phase = 0, stiff = 150, hug = 0, n = 0, since = 0, kind = null, chain = 0, soft = false, told = false, seen = false, clang = 0, mercy = 0, poured = 0, wob = 0, softAt = 0;
    const run = { shot:0, back:0, daze:0, hit:0, iron:0 }, mark = discMark(G,'hocho-mark'), wave = (u,a,b) => u>a && u<b ? Math.sin(PI*(u-a)/(b-a)) : 0;
    const e = G.enemy.add({ name:'けしごむ砲兵長', x:o.x, z:o.z, y:Y, yaw:o.yaw || 0, r:S.r, h:S.h, hp:S.hp, weight:12, armor:true, pose:false, mesh:model, update:think,
      onHit(h) {
        if (act==='ready') return false;
        if (act==='daze') { h.dmg *= K.mul; V.tall -= 2.4; V.lift += 1; return; }
        if (h.silent) return;
        // 消しゴムなので、へこんで もどるだけ
        h.dmg *= S.soft; V.tall -= 3.2; V.nod += 2; V.hat += 1.5;
        if (!soft) { soft = true; G.fx.toast('ぷにぷにで 半分しか きかない！ ビー玉を 打ち返そう'); }
        if (G.clock>softAt) { softAt = G.clock+.3; G.fx.sfx('step',e,1); }
      },
      onDie() { e.pose = true; model.rotation.y = 0; model.dizzy(false,0); model.pose({ ...X, gp:-.4 },phase); clear(); o.onDie?.(e); } });
    model.visible = true; model.rotation.y = 0; model.dizzy(false,0); model.load(null); model.tell(0); model.fan(0);
    const go = (name,time) => { act = name; t = len = time; e.state = /load|aim|squat|air|dump|pour/.test(name) ? 'attack' : 'idle'; e.data.act = name; };

    // ----- 玉。平らな床を まっすぐ転がり、ふちで割れる（bounce があれば1回はねる）-----
    const balls = [], pool = [], geos = skin.ball(18,12), red = markPaint(G,0xff1829,.4), strip = new T.PlaneGeometry(C.r*1.9,1).rotateX(-PI/2).translate(0,0,.5), axis = new T.Vector3(), turn = new T.Quaternion(), v3 = new T.Vector3();
    function throwBall(kind, x, y, z, yaw, v, q) {
      const m = pool.pop() || { mesh:new T.Mesh(geos[0],skin.glass), mark:new T.Mesh(strip,red), pos:new T.Vector3() };
      Object.assign(m,{ iron:kind===skin.IRON, color:skin.hue[kind], r:C.r, fx:Math.sin(yaw), fz:Math.cos(yaw), v, vy:-1, t:0, life:9, bounce:0, hurt:0, by:null, dead:'', roll:0, ...q });
      m.pos.set(x,y,z); m.mesh.geometry = geos[kind]; m.mesh.name = 'marble'; m.mark.name = 'warning'; m.mesh.castShadow = true; m.mark.visible = false; root.add(m.mesh,m.mark);
      m.foe = G.enemy.add({ name:'ビー玉', x, z, y:Y, r:m.r+.2, h:m.r*2+.5, hp:1e6, weight:1000, armor:true, grab:false, fly:true, solid:false, lock:false, bar:false, map:false, pose:false, data:{ marble:m }, onHit(h) { struck(m,h); } });
      balls.push(m); return m;
    }
    function drop(m) { m.foe.remove(); root.remove(m.mesh,m.mark); pool.push(m); }
    function clear() { for (const m of balls.splice(0)) drop(m); mark.hide(); model.tell(0); model.fan(0); model.load(null); }
    function struck(m, h) {
      if (h.silent || !h.by || m.dead || m.by) return;
      if (m.iron) { if (G.clock>clang) { clang = G.clock+.5; G.fx.sfx('iron',m,1); G.fx.sparks(m.pos.clone(),0xffd98a,10,6); G.fx.toast('てつの玉は かたい！ よけよう！'); } return; }
      // 打ち返した玉は、砲兵長へ まっすぐ帰る
      const dx = e.pos.x-m.pos.x, dz = e.pos.z-m.pos.z, d = Math.hypot(dx,dz) || 1;
      Object.assign(m,{ by:h.by, fx:dx/d, fz:dz/d, v:K.speed, vy:3, t:0, life:3, bounce:0 }); run.back++;
      G.fx.sfx('marble',m,1); G.fx.impact(m.pos.clone(),m.color,true); G.fx.puff({ x:m.pos.x, y:Y, z:m.pos.z },0xd9b98a,8); G.fx.shake(.12);
    }
    function touch(m, q, r, h) {
      const dx = q.x-m.pos.x, dz = q.z-m.pos.z, dy = m.pos.y-clamp(m.pos.y,q.y+Math.min(r,h/2),q.y+Math.max(h*.7,r)), R = m.r+r;
      return dx*dx+dz*dz+dy*dy<R*R;
    }
    function hitPlayer(m) {
      const P = G.player, now = G.clock; if (!P.alive || m.by || m.hurt>now || mercy>now || !touch(m,P.pos,.45,1.6)) return;
      const dx = P.pos.x-m.pos.x, dz = P.pos.z-m.pos.z; if (dx*m.fx+dz*m.fz<-.35*m.r) return;   // 通りすぎた玉は当たらない
      if (!m.iron && P.state==='attack' && P.st<K.late && -(dx*Math.sin(P.yaw)+dz*Math.cos(P.yaw))>.5*Math.hypot(dx,dz)) return;   // 玉へ向けて ふり始めている
      if (G.enemy.area({ x:m.pos.x, y:P.pos.y+.8, z:m.pos.z },m.r+1.1,{ dmg:C.dmg, kb:C.kb, up:C.up, from:m.foe, hgt:3, ub:m.iron })) { run.hit++; mercy = now+S.mercy; G.fx.shake(.2); if (!m.iron) m.dead = 'smash'; }
      else if (P.state==='guard') m.dead = 'smash';
      else m.hurt = now+.12;
    }
    function rollBalls(dt) {
      const P = G.player.pos;
      for (const m of balls) {
        m.t += dt; const ds = m.v*dt, R = m.r*Math.min(1,.55+m.t*3);
        m.pos.x += m.fx*ds; m.pos.z += m.fz*ds; m.vy -= 26*dt; m.pos.y += m.vy*dt;
        if (m.pos.y<Y+m.r) { m.pos.y = Y+m.r; if (m.vy<-5) { G.fx.puff({ x:m.pos.x, y:Y, z:m.pos.z },0xd9b98a,4); G.fx.sfx('slam',m,.35); m.vy *= -.22; } else m.vy = 0; }
        m.mesh.position.copy(m.pos); m.mesh.scale.setScalar(R); m.mesh.quaternion.premultiply(turn.setFromAxisAngle(axis.set(m.fz,0,-m.fx),ds/m.r));
        // 当たり（foe）は少し前へ出す：早めにふっても当たる
        const k = m.by ? 0 : K.ahead, f = m.foe.pos; f.set(m.pos.x+m.fx*k,Math.max(Y,m.pos.y-m.r),m.pos.z+m.fz*k); m.foe.vy = 0; m.foe.burnT = 0; m.foe.hp = m.foe.max;
        m.foe.bat = !m.by && (P.x-m.pos.x)*m.fx+(P.z-m.pos.z)*m.fz>0;   // ロック中でも、こちらへ来る玉を先にたたける
        const ox = m.pos.x<x0+m.r ? 1 : m.pos.x>x1-m.r ? -1 : 0, oz = m.pos.z<z0+m.r ? 1 : m.pos.z>z1-m.r ? -1 : 0;
        if ((ox && ox*m.fx<0) || (oz && oz*m.fz<0)) {
          if (m.bounce-->0) { if (ox) m.fx = ox*Math.abs(m.fx); if (oz) m.fz = oz*Math.abs(m.fz); G.fx.sfx('marble',m,.5); } else m.dead = 'smash';
        }
        if (m.t>m.life) m.dead = 'smash';
        if (m.dead) continue;
        if (!m.by) hitPlayer(m);
        else if (Math.hypot(e.pos.x-m.pos.x,e.pos.z-m.pos.z)<m.r+e.r+.2) { m.dead = 'smash'; bonk(m.by); if (!e.alive) return; }
        // 前の床の赤い帯
        const left = Math.min(m.fx>0 ? (x1-m.pos.x)/m.fx : m.fx<0 ? (x0-m.pos.x)/m.fx : 99,m.fz>0 ? (z1-m.pos.z)/m.fz : m.fz<0 ? (z0-m.pos.z)/m.fz : 99,m.v*.55);
        m.mark.visible = !m.by && left>.5 && Math.hypot(P.x-m.pos.x,P.z-m.pos.z)<14;
        if (m.mark.visible) { m.mark.position.set(m.pos.x,Y+.05,m.pos.z); m.mark.rotation.y = Math.atan2(m.fx,m.fz); m.mark.scale.z = left; }
        if (G.clock>=m.roll) { m.roll = G.clock+.17; G.fx.sfx('roll',m,.6); }
      }
      // 打ち返した玉は、とちゅうの玉も割る。鉄の玉だけは われない
      for (const a of balls) if (a.by && !a.dead) for (const b of balls) if (b!==a && !b.by && !b.dead && a.pos.distanceTo(b.pos)<a.r+b.r) { a.dead = 'smash'; if (b.iron) { G.fx.sfx('iron',b,1); run.iron++; } else b.dead = 'smash'; break; }
      for (let i=balls.length-1; i>=0; i--) { const m = balls[i]; if (!m.dead) continue; G.fx.impact(m.pos.clone(),m.color,true); G.fx.sparks(m.pos.clone(),m.color,16,8); G.fx.sparks(m.pos.clone(),0xffffff,6,6); G.fx.sfx(m.iron ? 'iron' : 'glass',m,.8); drop(m); balls.splice(i,1); }
    }
    // 打ち返した玉が当たった
    function bonk(by) {
      run.daze++; mark.hide(); model.tell(0); model.fan(0); model.load(null); kind = null; chain = 0;
      G.fx.impact(v3.copy(e.pos).setY(e.pos.y+1.6),0xffe08a,true); G.fx.sfx('bash',e); G.fx.shake(.3);
      V.pitch = -6; V.lift = 4; V.hat = 6; V.tall = -4; V.roll = 3;
      e.damage(K.dmg,by); if (!e.alive) return;
      if (act!=='daze') { go('daze',K.daze); if (!told) { told = true; G.fx.toast('めを まわした！ いまだ！'); } }
    }

    // ----- うつ・どすん・ばらまく -----
    // 大砲は右肩にあるので、玉の道が相手を通るように、体を少し左へ向ける
    function sight(rate, dt) { const dx = G.player.pos.x-e.pos.x, dz = G.player.pos.z-e.pos.z, a = Math.atan2(dx,dz)+Math.asin(Math.min(.6,side/Math.max(2,Math.hypot(dx,dz)))); return e.face(e.pos.x+Math.sin(a)*9,e.pos.z+Math.cos(a)*9,rate,dt); }
    // 玉の道の長さ（ふちまで。len を1とする）
    function room() { const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), x = e.pos.x-side*fz, z = e.pos.z+side*fx, w = (f,q,a,b) => Math.abs(f)<.01 ? 99 : ((f>0 ? b : a)-q)/f; return clamp((Math.min(w(fx,x,x0,x1),w(fz,z,z0,z1))-S.laneAt)/C.len,.05,1); }
    function start(name) {
      hug = 0;
      if (name==='press') { G.enemy.tell(e,true); go('squat',B.wind); G.fx.sfx('charge',e); }
      else if (name==='spill') { since = 0; G.enemy.tell(e,true); go('dump',D.wind); G.fx.sfx('chargeFull',e); }
      else { since++; load(1); }
    }
    function load(k) { const half = e.hp<e.max*S.half; kind = (half ? n%C.iron===C.iron-1 : false) ? skin.IRON : n%skin.IRON; n++; go('load',C.load*k); G.fx.sfx('marble',e,.7); }
    function pick(near) {
      const want = e.data.next; e.data.next = null; if (want) return want;
      if (near) return 'press';
      return e.hp<e.max*S.half && (!seen || since>=D.every) ? (seen = true,'spill') : 'shot';
    }
    function think(dt, e) {
      const P = G.player, dx = P.pos.x-e.pos.x, dz = P.pos.z-e.pos.z, dist = Math.hypot(dx,dz), M = G.clock; e.vel.set(0,0,0); t -= dt;
      const u = clamp(1-t/len,0,1), half = e.hp<e.max*S.half; Object.assign(p,model.REST); stiff = 150;
      p.tall = 1+.018*Math.sin(M*2.4); p.nod = .02*Math.sin(M*2.4+1); p.b0 += .06*Math.sin(M*2.4);
      if (act==='ready') {
        p.gp = .5; p.gk = 0; if (P.alive && (!o.on || o.on(P.pos))) go('walk',1);
      } else if (act==='walk') {
        // 向きを変えながら、よちよち歩く。まん中から離れたら もどる
        const before = e.yaw, angle = sight(S.turn,dt), hx = o.x-e.pos.x, hz = o.z-e.pos.z, home = Math.hypot(hx,hz), level = P.alive && e.ground && Math.abs(P.pos.y-Y)<3;
        if (home>1.2 && dist>4) { e.vel.set(hx/home*S.walk,0,hz/home*S.walk); holdEdge(e,G); }
        const step = Math.min(1,e.vel.length()/1.4+Math.abs(e.yaw-before)/dt*.5), was = Math.floor(phase/PI-.5); phase += dt*(step>.05 ? 8 : 0);
        p.stride = .8*step; p.roll = -.08*step*Math.sin(phase+PI/2); p.lift = .06*step*Math.abs(Math.sin(phase)); p.gp = .35;
        if (step>.3 && Math.floor(phase/PI-.5)!==was && dist<12) G.fx.sfx('slam',e,.12);
        hug = level && dist<B.near ? hug+dt : 0;
        if (e.data.next && t<=0 && level) { if (half) chain = 1; start(pick()); }
        else if (hug>B.hug) start(pick(true));
        else if (t<=0 && level && angle<.3 && dist>B.near) { chain = half ? 1 : 0; start(pick(false)); }
      } else if (act==='load') {
        // びんを立てて、あみから玉をほうりこむ
        sight(2.4,dt); Object.assign(p,{ gp:1.02-.3*wave(u,.72,1), pitch:-.1, look:-.35, nod:-.22, tall:1.03-.09*wave(u,.7,1), b0:1.7*(1-u)+.4, b1:-.7+1.4*u, hat:.12 }); stiff = 220; model.load(kind,u);
        if (t<=0) { go('aim',C.aim); G.enemy.tell(e,true); G.fx.sfx(kind===skin.IRON ? 'iron' : 'reload',e,.8); V.gp = -9; V.tall = -2; }
      } else if (act==='aim') {
        // びんを前へたおし、身をちぢめて ねらう。さいごの lock 秒は向きを変えない
        if (t>C.lock) sight(2.6,dt); const q = u*u; model.load(kind,1); model.tell(u,room()); stiff = 210;
        Object.assign(p,{ gp:.03, gk:.12*q, pitch:.1+.05*q, tall:.98-.12*q, nod:.07, a1:1.25, b0:.55, b1:1.1, scrape:.34, twist:.03*Math.sin(M*52)*q });
        if (t<=0) fire();
      } else if (act==='fire') {
        // はね返り：びんが下がり、体がのけぞり、帽子がうく
        const q = 1-u; Object.assign(p,{ gp:.32*q, gk:.42*q, pitch:-.24*q, tall:1+.05*q, hat:.7*q, scrape:.34, b0:1.1, b1:.4, nod:-.08 }); stiff = 190;
        if (t<=0) { if (chain>0) { chain--; load(C.quick); } else go('walk',half ? C.rest*.8 : C.rest); }
      } else if (act==='squat') {
        e.face(P.pos.x,P.pos.z,1.5,dt); mark.aim(e.pos.x,Y,e.pos.z,B.r,.75*u); stiff = 200;
        Object.assign(p,{ tall:.98-.34*Math.min(1,u*1.4), pitch:.06, b0:1.5, b1:-.2, a0:.7, gp:.5, twist:.04*Math.sin(M*60)*u });
        if (t<=0) { go('air',B.air); G.fx.sfx('jump',e); V.tall = 6; }
      } else if (act==='air') {
        const y = B.up*4*u*(1-u); mark.aim(e.pos.x,Y,e.pos.z,B.r,.75+.25*u); Object.assign(p,{ tall:1.14, b0:2, b1:0, a0:.9, gp:.75, hat:.5*u }); stiff = 260; p.lift = X.lift = y; V.lift = 0;
        if (t<=0) {
          mark.hide(); X.lift = 0; X.tall = .62; V.tall = 0; V.gp = -6; V.hat = 6; go('land',B.rest);
          G.fx.shake(.32); G.fx.sfx('slam',e); G.fx.sfx('boom',e,.5); for (let i=0; i<12; i++) G.fx.puff({ x:e.pos.x+B.r*.7*Math.sin(i*PI/6), y:Y+.1, z:e.pos.z+B.r*.7*Math.cos(i*PI/6) },0xe9dfd0,3);
          if (G.enemy.area({ x:e.pos.x, y:Y+.3, z:e.pos.z },B.r,{ dmg:B.dmg, kb:B.kb, up:5, from:e, hgt:.9 })) run.hit++;
        }
      } else if (act==='land') {
        stiff = 120; if (t<=0) go('walk',.5);
      } else if (act==='dump') {
        // びんの口を足もとへ向けて、ゆさぶる
        e.face(P.pos.x,P.pos.z,2.4,dt); model.fan(u); model.load(0,1); stiff = 200;
        Object.assign(p,{ gp:-.72*Math.min(1,u*2.2), pitch:.16, tall:.97, twist:.1*Math.sin(M*26)*u, a1:1, b0:1.4, b1:.7, hat:.1 });
        if (t<=0) { poured = 0; go('pour',D.n*D.gap+.25); model.load(null); }
      } else if (act==='pour') {
        // 左から右へ ふりながら、玉をばらまく
        const q = clamp(u*len/(D.n*D.gap),0,1); model.fan(0); stiff = 320; Object.assign(p,{ gp:-.72, pitch:.18, twist:(.5-q)*1.3, tall:.96, a1:1, b0:1.5, b1:.8 });
        while (poured<D.n && t<len-poured*D.gap) {
          const i = poured++, a = e.yaw+(.5-i/(D.n-1))*D.arc, k = i===D.iron ? skin.IRON : (i+n)%skin.IRON; throwBall(k,e.pos.x+1.7*Math.sin(a),Y+1,e.pos.z+1.7*Math.cos(a),a,D.speed,{ bounce:1, life:D.life }); G.fx.sfx('marble',e,.8); V.gk = 3;
        }
        if (t<=0) { n++; go('walk',D.rest); }
      } else if (act==='daze') {
        wob += dt*5; Object.assign(p,{ pitch:-.1+.07*Math.cos(wob), roll:.15*Math.sin(wob), tilt:.13*Math.sin(wob+.8), gp:-.55, tall:.93, hat:.55, a0:.3, a1:.35, b0:.3, b1:.05, look:.2*Math.sin(wob*.7) }); stiff = 90;
        if (t<=0) { V.tall = 4; V.hat = -4; G.fx.sfx('equip',e); go('walk',.7); }
      }
      // もし ふちから落ちたら、まん中へ跳んでもどる
      if (e.pos.y<Y-1.5) { e.pos.set(o.x,Y+4,o.z); e.vy = 0; e.ground = false; go('walk',1.2); }
      if (act!=='aim') model.tell(0);
      spring(X,V,p,dt,k => k==='stride' ? 420 : k==='tall' || k==='lift' ? stiff*1.3 : k==='hat' ? 90 : stiff);
      model.pose(X,phase); model.dizzy(act==='daze',M); rollBalls(dt);
    }
    function fire() {
      const m = model.mouth(v3); run.shot++; throwBall(kind,m.x,m.y,m.z,e.yaw,C.speed);
      model.load(null); kind = null; go('fire',C.fire); V.gk = 9; V.pitch = -5; V.hat = 7; V.tall = 3;
      e.kb.set(-Math.sin(e.yaw)*2.5,0,-Math.cos(e.yaw)*2.5); G.fx.sfx('boom',e,.8); G.fx.sfx('snipe',e,.5); G.fx.shake(.16); G.fx.puff({ x:m.x, y:m.y, z:m.z },0xf4f8ff,12); G.fx.sparks(v3.clone(),0x9ff1e4,12,7);
    }
    Object.assign(e.data,{ go, act, clear, balls, run, throwBall, nudge() { if (act==='ready') { V.tall -= 3; V.gk = 5; V.hat += 4; } } }); Object.defineProperty(e.data,'kind',{ get:() => kind });
    model.pose(X);
    return e;
  }

  // ===== おもちゃの形の道具（2026-12-28。ドールハウスの人形・大きな手・おめかしの道具）=====
  // なめらかな形：棒とだ円をつないで、つなぎ目のない1枚の皮にする（球や円柱を寄せ集めると、つなぎ目が見えて安っぽい。作者「クオリティが低い」）
  // list の1つ：棒 { a, b, r:[始めの太さ, 終わりの太さ] }・だ円 { c, r:[x,y,z], q:[回転 x,y,z] }。cut:true でへこませる。k つなぎ目の丸み（1つずつ変えてよい）・cell 点の細かさ（m）
  function skin(T, list, cell, k = .1) {
    const inf = 1e3, prims = list.map(p => {
      const s = { k:p.k ?? k, cut:!!p.cut };
      if (p.c) {
        const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(...(p.q || [0,0,0]))).transpose().elements, [cx,cy,cz] = p.c, [rx,ry,rz] = p.r, R = Math.max(rx,ry,rz);
        s.lo = p.c.map(v => v-R); s.hi = p.c.map(v => v+R);
        s.d = (x,y,z) => { x -= cx; y -= cy; z -= cz; const a = (m[0]*x+m[4]*y+m[8]*z)/rx, b = (m[1]*x+m[5]*y+m[9]*z)/ry, c = (m[2]*x+m[6]*y+m[10]*z)/rz, n = Math.hypot(a,b,c), g = Math.hypot(a/rx,b/ry,c/rz); return g<1e-6 ? -Math.min(rx,ry,rz) : n*(n-1)/g; };
      } else {
        const [ax,ay,az] = p.a, ux = p.b[0]-ax, uy = p.b[1]-ay, uz = p.b[2]-az, L = ux*ux+uy*uy+uz*uz || 1e-9, [r0,r1] = p.r, R = Math.max(r0,r1);
        s.lo = p.a.map((v,i) => Math.min(v,p.b[i])-R); s.hi = p.a.map((v,i) => Math.max(v,p.b[i])+R);
        s.d = (x,y,z) => { x -= ax; y -= ay; z -= az; const t = Math.min(1,Math.max(0,(x*ux+y*uy+z*uz)/L)); return Math.hypot(x-ux*t,y-uy*t,z-uz*t)-r0-(r1-r0)*t; };
      }
      return s;
    });
    const mix = (d,e,s) => { if (s.cut) { const h = Math.max(s.k-Math.abs(d+e),0)/s.k; return Math.max(d,-e)+h*h*s.k/4; } const h = Math.max(s.k-Math.abs(d-e),0)/s.k; return Math.min(d,e)-h*h*s.k/4; };
    const field = (x,y,z) => { let d = inf; for (const s of prims) d = mix(d,s.d(x,y,z),s); return d; };
    const lo = [0,1,2].map(i => Math.min(...prims.filter(s => !s.cut).map(s => s.lo[i]))-cell*2), n = [0,1,2].map(i => Math.ceil((Math.max(...prims.filter(s => !s.cut).map(s => s.hi[i]))+cell*2-lo[i])/cell)+1), [nx,ny,nz] = n;
    const D = new Float32Array(nx*ny*nz).fill(inf), at = (i,j,l) => i+nx*(j+ny*l);
    // 部品ごとに、近くのマス目だけ計算する
    for (const s of prims) { const pad = s.k+cell*2, a = s.lo.map((v,i) => Math.max(0,Math.floor((v-pad-lo[i])/cell))), b = s.hi.map((v,i) => Math.min(n[i]-1,Math.ceil((v+pad-lo[i])/cell))); for (let l=a[2]; l<=b[2]; l++) for (let j=a[1]; j<=b[1]; j++) for (let i=a[0]; i<=b[0]; i++) { const q = at(i,j,l); D[q] = mix(D[q],s.d(lo[0]+i*cell,lo[1]+j*cell,lo[2]+l*cell),s); } }
    const id = new Int32Array(D.length).fill(-1), P = [], N = [], I = [], step = [1,nx,nx*ny], corner = []; for (let c=0; c<8; c++) corner.push([c&1,c>>1&1,c>>2&1]);
    for (let l=0; l<nz-1; l++) for (let j=0; j<ny-1; j++) for (let i=0; i<nx-1; i++) {
      const q = at(i,j,l); let mask = 0; for (let c=0; c<8; c++) if (D[q+corner[c][0]+corner[c][1]*nx+corner[c][2]*step[2]]<0) mask |= 1<<c; if (!mask || mask===255) continue;
      let x = 0, y = 0, z = 0, m = 0; for (let c=0; c<8; c++) for (let e=0; e<3; e++) { if (c>>e&1) continue; const o = c|1<<e, a = D[q+corner[c][0]+corner[c][1]*nx+corner[c][2]*step[2]], b = D[q+corner[o][0]+corner[o][1]*nx+corner[o][2]*step[2]]; if (a<0===b<0) continue; const t = a/(a-b); x += corner[c][0]+(e===0 ? t : 0); y += corner[c][1]+(e===1 ? t : 0); z += corner[c][2]+(e===2 ? t : 0); m++; }
      const p = [lo[0]+(i+x/m)*cell,lo[1]+(j+y/m)*cell,lo[2]+(l+z/m)*cell], h = cell*.25; let g;
      for (let r=0; r<2; r++) { const d = field(...p); g = [field(p[0]+h,p[1],p[2])-d,field(p[0],p[1]+h,p[2])-d,field(p[0],p[1],p[2]+h)-d]; const s = Math.hypot(...g) || 1; g = g.map(v => v/s); if (!r) p.forEach((v,e) => { p[e] = v-g[e]*Math.max(-cell*.5,Math.min(cell*.5,d)); }); }
      id[q] = P.length/3; P.push(...p); N.push(...g);
    }
    for (let l=1; l<nz-1; l++) for (let j=1; j<ny-1; j++) for (let i=1; i<nx-1; i++) { const q = at(i,j,l), a = D[q]<0; for (let e=0; e<3; e++) { if (a===D[q+step[e]]<0) continue; const u = step[(e+1)%3], v = step[(e+2)%3], w = [id[q-u-v],id[q-v],id[q],id[q-u]]; if (w.includes(-1)) continue; if (a) I.push(w[0],w[1],w[2],w[0],w[2],w[3]); else I.push(w[0],w[2],w[1],w[0],w[3],w[2]); } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(P,3)); geo.setAttribute('normal',new T.Float32BufferAttribute(N,3)); geo.setIndex(I); geo.userData.smooth = true; return geo;
  }
  // 色ちがいの形を1つにまとめる。painted とちがい、点を分けない（なめらかな形の点を3倍にしない）。輪郭線の向き（onrm）もここで入れる
  function join(T, parts) {
    const P = [], N = [], C = [], O = [], I = [], c = new T.Color(), v = new T.Vector3();
    for (const [geo, color, x = 0, y = 0, z = 0] of parts) {
      const { position:p, normal:q } = geo.attributes, base = P.length/3; c.set(color);
      const sum = new Map(), key = i => `${Math.round(p.getX(i)*1e4)},${Math.round(p.getY(i)*1e4)},${Math.round(p.getZ(i)*1e4)}`;
      if (!geo.userData.smooth) for (let i=0; i<p.count; i++) { const k = key(i), s = sum.get(k) || [0,0,0]; s[0] += q.getX(i); s[1] += q.getY(i); s[2] += q.getZ(i); sum.set(k,s); }
      for (let i=0; i<p.count; i++) { P.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z); v.set(q.getX(i),q.getY(i),q.getZ(i)); N.push(v.x,v.y,v.z); if (!geo.userData.smooth) v.set(...sum.get(key(i))).normalize(); O.push(v.x,v.y,v.z); C.push(c.r,c.g,c.b); }
      if (geo.index) for (const i of geo.index.array) I.push(base+i); else for (let i=0; i<p.count; i++) I.push(base+i);
    }
    const g = new T.BufferGeometry(); for (const [k,a] of [['position',P],['normal',N],['tcol',C],['onrm',O]]) g.setAttribute(k,new T.Float32BufferAttribute(a,3)); g.setIndex(I); return g;
  }
  // もう色のついた形（join の結果）を、場所と向き（行列）をつけて1つにまとめる
  function weld(T, list) {
    const A = { position:[], normal:[], tcol:[], onrm:[] }, I = [], v = new T.Vector3(), n3 = new T.Matrix3(); let base = 0;
    for (const [g, m] of list) { const a = g.attributes, n = a.position.count; if (m) n3.getNormalMatrix(m); for (let i=0; i<n; i++) { for (const k of ['position','normal','onrm']) { v.fromBufferAttribute(a[k],i); if (m) { if (k==='position') v.applyMatrix4(m); else v.applyMatrix3(n3).normalize(); } A[k].push(v.x,v.y,v.z); } A.tcol.push(a.tcol.getX(i),a.tcol.getY(i),a.tcol.getZ(i)); } for (const i of g.index.array) I.push(base+i); base += n; }
    const out = new T.BufferGeometry(); for (const k in A) out.setAttribute(k,new T.Float32BufferAttribute(A[k],3)); out.setIndex(I); return out;
  }
  // 波うつ すそ（フリル）。r0→r1 へ広がり、y0→y1 へ下がる。n 波の数・amp 波の高さ。うらも張る
  function frill(T, r0, r1, y0, y1, n, amp, seg = n*5) {
    const P = [], I = [], rows = 2; for (const side of [0,1]) for (let j=0; j<=rows; j++) for (let i=0; i<=seg; i++) { const t = j/rows, a = i*2*Math.PI/seg, w = Math.sin(a*n)*t*t, r = r0+(r1-r0)*Math.pow(t,.8)+w*amp*.35; P.push(Math.sin(a)*r,y0+(y1-y0)*t*t+w*amp-side*.018,Math.cos(a)*r); }
    const W = seg+1, half = W*(rows+1); for (let j=0; j<rows; j++) for (let i=0; i<seg; i++) { const a = j*W+i, b = a+1, c = a+W, d = c+1; I.push(a,c,b,b,c,d, half+a,half+b,half+c, half+b,half+d,half+c); }
    for (let i=0; i<seg; i++) { const a = rows*W+i; I.push(a,half+a,a+1,a+1,half+a,half+a+1); }
    const g = new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  // 人形・大きな手・おめかしの道具・ネズミの形。buildDollhouse が1回だけ作る
  function toyKit(G) {
    const T = G.THREE, { toonMat, clamp } = G.util, gold = 0xf2b83c, cream = 0xfff3dc, dark = 0x3d2a2a, skinC = 0xffdcc0;
    const mat = toonMat(0xffffff,{ vcol:true, shade:0xb79aa8, gloss:.2 }), shiny = toonMat(0xffffff,{ vcol:true, shade:0xb08a78, gloss:.75 }), soft = toonMat(0xffffff,{ vcol:true, shade:0xd8a596 });
    const cyl = (r0,r1,h,n = 14,open) => new T.CylinderGeometry(r0,r1,h,n,1,!!open), ball = (r,n = 14,m = 10) => new T.SphereGeometry(r,n,m), torus = (R,r,n = 24,m = 7,arc) => new T.TorusGeometry(R,r,m,n,arc), lathe = (pts,n = 28) => new T.LatheGeometry(pts.map(([x,y]) => new T.Vector2(x,y)),n);
    const ring = (n,r,f) => Array.from({ length:n },(_,i) => f(Math.sin(i*2*PI/n)*r,Math.cos(i*2*PI/n)*r,i)), both = f => [-1,1].flatMap(f), tint = (c,q,k) => new T.Color(c).lerp(new T.Color(q),k).getHex();
    const tube = (pts,r,n = 16,m = 6) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))),n,r,m,false);
    const put = (parent,name,geo,m,x = 0,y = 0,z = 0,line = true) => { const o = new T.Mesh(geo,m); o.name = name; o.position.set(x,y,z); parent.add(o); if (line) G.util.addOutline(o); return o; };
    const starShape = (R,r,d) => { const s = new T.Shape(); for (let i=0; i<10; i++) { const a = i*PI/5, q = i%2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.sin(a)*q,Math.cos(a)*q); } return new T.ExtrudeGeometry(s,{ depth:d, bevelEnabled:true, bevelThickness:.035, bevelSize:.035, bevelSegments:2 }).translate(0,0,-d/2); };

    // ----- 大きな手（この家で遊んでいる子の右手）。指は -z へのび、手の甲が +y、親指は -x。原点は手のひらのまん中 -----
    // 指1本：付け根 a・向き d・長さ L・太さ。節 J は長さの割合（付け根・まん中・先）
    const F = [
      { a:[-.7,.04,-.62], d:[-.15,0,-1], L:1.62, r:[.295,.235] }, { a:[-.235,.09,-.74], d:[-.03,0,-1], L:1.78, r:[.3,.24] }, { a:[.23,.07,-.7], d:[.09,0,-1], L:1.64, r:[.29,.23] }, { a:[.66,0,-.52], d:[.23,0,-1], L:1.28, r:[.25,.2] },
      { a:[-.62,-.14,.42], d:[-.8,-.12,-.6], L:1.5, r:[.35,.26], thumb:true } ].map(f => { const d = new T.Vector3(...f.d).normalize(), a = new T.Vector3(...f.a), up = new T.Vector3(0,1,0), to = f.thumb ? new T.Vector3(.5,-.35,-.75).normalize() : up.clone().negate();
        const tip = a.clone().addScaledVector(d,f.L), J = (f.thumb ? [.04,.55,.99] : [0,.42,.73]).map(t => a.clone().addScaledVector(d,f.L*t));
        return { ...f, a, d, tip, J, axis:f.thumb ? [d.clone().cross(new T.Vector3(.12,-.86,-.5)).normalize(),d.clone().cross(to).normalize(),d.clone().cross(to).normalize()] : [0,1,2].map(() => up.clone().cross(d).normalize()), splay:up }; });
    const arr = v => [v.x,v.y,v.z];
    function handGeo() {
      const list = [ { c:[0,0,.12], r:[.98,.43,.9] }, { a:[-.68,.06,-.42], b:[.6,.02,-.36], r:[.34,.3], k:.25 }, { c:[-.46,-.2,.5], r:[.5,.38,.56], q:[0,.5,0], k:.3 }, { c:[.5,-.14,.48], r:[.42,.36,.56], k:.3 }, { a:[0,.04,.6], b:[0,.06,1.7], r:[.56,.5], k:.4 } ];
      for (const f of F) { const m = f.J[1]; list.push({ a:arr(f.a), b:arr(m), r:[f.r[0],f.r[0]*.93], k:f.thumb ? .28 : .13 }); list.push({ a:arr(m), b:arr(f.tip), r:[f.r[0]*.95,f.r[1]], k:.1 }); }
      // 子どもの手の、甲のえくぼ
      for (const f of F.slice(0,4)) list.push({ c:[f.a.x,f.a.y+f.r[0]*1.12,f.a.z+.06], r:[.12,.1,.12], cut:true, k:.14 });
      const flesh = skin(T,list,.14,.2), nails = F.map(f => { const side = f.thumb ? new T.Vector3(-.45,.85,.1).normalize() : new T.Vector3(0,1,0), p = f.tip.clone().addScaledVector(f.d,f.r[1]*.28).addScaledVector(side,f.r[1]*.66), g = ball(1,8,5).scale(f.r[1]*.62,f.r[1]*.36,f.r[1]*.74); g.applyMatrix4(new T.Matrix4().makeBasis(side.clone().cross(f.d.clone().negate()).normalize(),side,f.d.clone().negate())); g.translate(p.x,p.y,p.z); g.userData.smooth = true; return [g,0xffb7a6]; });
      return join(T,[[flesh,0xffd3b0],...nails]);
    }
    const handSrc = handGeo(), HP = handSrc.attributes.position.array.slice(), HN = handSrc.attributes.normal.array.slice(), step = (t,c,w) => { const k = clamp((t-c)/w+.5,0,1); return k*k*(3-2*k); };
    // 点ごとに、どの指の・どの節から先か
    const HW = Array.from({ length:HP.length/3 },(_,i) => { const p = new T.Vector3(HP[i*3],HP[i*3+1],HP[i*3+2]); let best = null, bd = 9; for (const f of F) { const t = p.clone().sub(f.a).dot(f.d)/f.L, c = f.a.clone().addScaledVector(f.d,f.L*clamp(t,0,1)), d = c.distanceTo(p)-f.r[0]; if (d<bd) { bd = d; best = [f,t]; } } const [f,t] = best, near = 1-step(bd,.22,.3); return { f, w:[step(t,f.thumb ? .02 : 0,f.thumb ? .5 : .34)*near,step(t,f.thumb ? .55 : .42,.24),f.thumb ? 0 : step(t,.73,.2)] }; });
    // 手の形：指ごとに [付け根の曲げ, 先の曲げ, 横へ開く]。順は 人さし・中・薬・小・親指
    const HANDS = {
      open:[[-.12,.22,-.16],[-.16,.2,-.03],[-.1,.24,.1],[-.02,.3,.24],[.1,.05,0]],
      reach:[[.42,.42,-.06],[.4,.42,0],[.52,.5,.04],[.62,.6,.1],[.5,.1,0]],
      pinch:[[.8,.62,.05],[.78,.62,.02],[1.02,.9,0],[1.12,1.1,-.02],[.62,.3,0]],
      grip:[[1.05,.75,.02],[1.02,.78,0],[1.05,.8,0],[1.1,.85,0],[.62,.1,0]],
      rest:[[.3,.4,0],[.38,.45,0],[.46,.5,0],[.55,.55,.04],[.35,.2,0]],
      point:[[.05,.08,0],[1.35,1.35,0],[1.4,1.35,0],[1.4,1.35,0],[1.0,.7,0]],
    };
    // つまむ点（手の中の場所）
    const tipOf = (f,p) => { const v = f.tip.clone(), q = new T.Quaternion(), turn = (o,ax,a) => v.sub(o).applyQuaternion(q.setFromAxisAngle(ax,a)).add(o); if (!f.thumb) turn(f.J[2],f.axis[2],p[1]*.7); turn(f.J[1],f.axis[1],p[1]); turn(f.J[0],f.axis[0],p[0]); turn(f.J[0],f.splay,-p[2]); return v; };
    const PINCH = tipOf(F[0],HANDS.pinch[0]).add(tipOf(F[1],HANDS.pinch[1])).multiplyScalar(.5).lerp(tipOf(F[4],HANDS.pinch[4]),.5), WRIST = new T.Vector3(0,.06,1.28);
    function bend(geo, pose) {
      const P = geo.attributes.position, N = geo.attributes.normal, O = geo.attributes.onrm, p = new T.Vector3(), n = new T.Vector3(), q = new T.Quaternion(), rot = (v,o,ax,a) => { q.setFromAxisAngle(ax,a); if (o) v.sub(o).applyQuaternion(q).add(o); else v.applyQuaternion(q); };
      for (let i=0; i<HW.length; i++) { const { f, w } = HW[i], a = pose[F.indexOf(f)]; p.fromArray(HP,i*3); n.fromArray(HN,i*3); const go = (o,ax,t) => { if (Math.abs(t)<1e-4) return; rot(p,o,ax,t); rot(n,null,ax,t); };
        go(f.J[2],f.axis[2],a[1]*.7*w[2]); go(f.J[1],f.axis[1],a[1]*w[1]); go(f.J[0],f.axis[0],a[0]*w[0]); go(f.J[0],f.splay,-a[2]*w[0]); P.setXYZ(i,p.x,p.y,p.z); N.setXYZ(i,n.x,n.y,n.z); O.setXYZ(i,n.x,n.y,n.z); }
      P.needsUpdate = N.needsUpdate = O.needsUpdate = true;
    }
    const mixHand = (a,b,k) => HANDS[a].map((f,i) => f.map((v,j) => v+(HANDS[b][i][j]-v)*k));
    // そで：パジャマ。手首から +z へ（腕の向き）
    const sleeve = join(T,[[lathe([[.6,-.1],[.78,-.04],[.84,.08],[.8,.2],[.86,.3],[.82,.42],[.88,.52],[.82,.66],[.7,.7]],16).rotateX(PI/2),0xffffff],
      ...Array.from({ length:17 },(_,i) => { const z = .62+i*1.5, r = t => 1.02+.42*Math.min(1,t/5)+.09*Math.sin(t*2.1); return [lathe(Array.from({ length:3 },(_,j) => [r(z-.62+j*.75)-(z<1 && !j ? .2 : 0),z+j*.75]),14).rotateX(PI/2),i%2 ? 0xbfe0f7 : 0x5f9fe0]; })]);
    // side：1＝右手・-1＝左手
    function hand(side = 1, size = 1) {
      const g = new T.Group(), h = new T.Group(), a = new T.Group(); g.add(h,a); g.visible = false;
      const geo = handSrc.clone(), palm = put(h,'hand',geo,soft), arm = put(a,'sleeve',sleeve,mat); palm.frustumCulled = arm.frustumCulled = false; shadeHand(h,a); h.scale.set(side*size,size,size); a.scale.setScalar(size);
      let key = ''; const v = new T.Vector3(), w = new T.Vector3();
      return { g, h, a, size, side,
        pose(from, to = from, k = 1) { const s = from+to+k.toFixed(3); if (s===key) return; key = s; bend(geo,mixHand(from,to,k)); },
        // p：つまむ点（世界）・yaw：指先が向く向き（0＝+z）・pitch：下へ向ける角・roll・shoulder：肩の場所（そでが のびる先）
        place(p, yaw, pitch, roll, shoulder) { h.rotation.set(-pitch,yaw+PI,roll,'YXZ'); v.copy(PINCH).multiply(h.scale).applyEuler(h.rotation); h.position.copy(p).sub(v); w.copy(WRIST).multiply(h.scale).applyEuler(h.rotation).add(h.position); a.position.copy(w); a.up.set(0,1,0); a.lookAt(shoulder.x,shoulder.y,shoulder.z); } };
    }

    // ----- おめかしの道具（床に落ちている形と、人形が着けた形は同じ）。まん中が原点・さしわたし 0.7m くらい -----
    const gem = (r,c,x,y,z) => [new T.OctahedronGeometry(r,0),c,x,y,z];
    const GOODS = {
      ribbon:{ name:'リボン', on:'head', p:[.3,.42,.2], r:[-.1,.25,-.5], geo:() => join(T,[
        [skin(T,both(s => [{ c:[s*.27,.02,0], r:[.25,.2,.12], q:[0,0,s*.12], k:.03 },{ c:[s*.47,.05,0], r:[.1,.21,.13], q:[0,0,-s*.1], k:.12 },{ c:[s*.3,.03,.13], r:[.15,.05,.05], q:[0,0,s*.1], cut:true, k:.07 },{ c:[s*.3,.03,-.13], r:[.15,.05,.05], q:[0,0,s*.1], cut:true, k:.07 }]),.066,.05),0xe8344e],
        [skin(T,both(s => [{ a:[s*.03,-.05,0], b:[s*.2,-.34,.03], r:[.055,.11], k:.05 },{ c:[s*.23,-.47,.03], r:[.07,.11,.2], q:[0,0,s*.1], cut:true, k:.03 }]),.066,.05),0xc92340],[ball(.105,7,5).scale(1,1.12,1),0xff6d80],...both(s => [[.2,.1],[.36,-.03],[.38,.14],[.24,-.07]].map(([x,y]) => [ball(.03,5,4),0xfff3f3,s*x,y,.112]))]) },
      wand:{ name:'ステッキ', on:'hand', p:[0,0,0], r:[0,0,0], geo:() => join(T,[[cyl(.04,.045,.86,10),cream,0,-.2,0],...Array.from({ length:7 },(_,i) => [torus(.043,.014,8,4).rotateX(PI/2+.35),0xff7fa6,0,-.56+i*.12,0]),[ball(.065,8,6),gold,0,-.64,0],[cyl(.075,.05,.07,10),gold,0,.22,0],[starShape(.27,.13,.09),0xffd23c,0,.48,0],[ball(.07,8,6).scale(1,1,.8),0xff6f9c,0,.48,.08],[ball(.07,8,6).scale(1,1,.8),0xff6f9c,0,.48,-.08],...both(s => [[ball(.08,8,6).scale(1.3,.75,.5).rotateZ(s*.35),0xff7fa6,s*.1,.21,.03],[ball(.05,8,6).scale(.7,1.7,.4).rotateZ(s*.4),0xff9fbd,s*.07,.09,.04]])]) },
      tiara:{ name:'ティアラ', on:'head', p:[0,.38,.16], r:[-.3,0,0], geo:() => join(T,[[torus(.37,.034,16,5,PI).rotateX(-PI/2).rotateY(PI),0xe9edf5],[torus(.36,.022,14,4,PI).rotateX(-PI/2).rotateY(PI),0xe9edf5,0,.07,0],
        ...[-1.15,-.75,-.38,0,.38,.75,1.15].flatMap((a,i) => { const h = .15+.2*Math.cos(a*1.15), x = Math.sin(a)*.37, z = Math.cos(a)*.37; return [[tube([[x*1.02-.07*Math.cos(a),.04,z+.07*Math.sin(a)],[x,h,z],[x*1.02+.07*Math.cos(a),.04,z-.07*Math.sin(a)]],.02,5,4),0xe9edf5],gem(i===3 ? .075 : .042,i%2 ? 0xff8fb8 : 0x5cc8ff,x*1.03,h+.03,z*1.03)]; }),gem(.06,0x5cc8ff,0,.12,.4)]) },
      neck:{ name:'くびかざり', on:'body', p:[0,1.46,.02], r:[.22,0,0], geo:() => join(T,[...ring(16,.24,(x,z,i) => i ? [ball(.045+.012*Math.cos(i*PI/8),5,4),i%4 ? 0xfffaf0 : 0x8fd8ff,x,-.05*Math.cos(i*PI/8),z] : gem(.1,0x45c9f2,x,-.13,z+.03)),[torus(.1,.018,14,5),gold,0,-.13,.265],[ball(.035,8,6),gold,0,-.25,.27]]) },
      fan:{ name:'せんす', on:'hand', p:[0,0,0], r:[0,0,0], geo:() => { const parts = [], n = 11; for (let i=0; i<n; i++) { const a = (i-(n-1)/2)*.19; parts.push([new T.BoxGeometry(.1,.3,.018).translate(0,.44,0).rotateY(i%2 ? .5 : -.5).rotateZ(-a),i%2 ? 0xff9fc4 : 0xffd3e4],[new T.BoxGeometry(.108,.06,.02).translate(0,.61,0).rotateY(i%2 ? .5 : -.5).rotateZ(-a),0xffffff],[new T.BoxGeometry(.026,.34,.014).translate(0,.15,0).rotateZ(-a),0xf4e2b8]); } parts.push([cyl(.045,.045,.07,10).rotateX(PI/2),gold],[ball(.03,8,6),0xe8344e,0,-.12,0],[cyl(.012,.012,.1,5),0xe8344e,0,-.06,0],...[-.03,0,.03].map(x => [cyl(.01,.013,.14,5),0xe8344e,x,-.2,0])); for (const x of [-.22,0,.22]) for (let k=0; k<5; k++) { const a = k*2*PI/5; parts.push([ball(.03,4,3),0xffffff,x+Math.sin(a)*.045,.42-Math.abs(x)*.35+Math.cos(a)*.045,.05]); } return join(T,parts); } },
      // 羽：下のふちが3つの丸い羽根になった板を、大きい白と小さい水色で重ねる
      wings:{ name:'はね', on:'body', p:[0,1.22,-.26], r:[0,0,0], geo:() => { const wing = (s,k,d) => { const q = new T.Shape(); q.moveTo(0,.02); q.bezierCurveTo(.12*k,.34*k,.42*k,.66*k,.74*k,.7*k); q.bezierCurveTo(.86*k,.52*k,.8*k,.3*k,.66*k,.2*k); q.bezierCurveTo(.68*k,.06*k,.58*k,-.06*k,.46*k,-.06*k); q.bezierCurveTo(.42*k,-.2*k,.28*k,-.26*k,.18*k,-.2*k); q.bezierCurveTo(.08*k,-.16*k,.02*k,-.08*k,0,.02); return new T.ExtrudeGeometry(q,{ depth:d, curveSegments:5, bevelEnabled:true, bevelThickness:.025, bevelSize:.025, bevelSegments:1 }).translate(0,0,-d/2).scale(1,1,1).rotateY(s>0 ? .32 : PI-.32); }; return join(T,both(s => [[wing(s,1,.04),0xffffff],[wing(s,.6,.13).translate(s*.05,.1,0),0xbfe3ff],[ball(.07,8,6),gold,s*.02,.02,.03]])); } },
      crown:{ name:'かんむり', on:'head', p:[0,.56,-.04], r:[-.14,0,0], geo:() => { const q = new T.Shape(); q.moveTo(-.17,0); q.quadraticCurveTo(-.1,.1,-.045,.21); q.lineTo(0,.3); q.lineTo(.045,.21); q.quadraticCurveTo(.1,.1,.17,0); const horn = () => new T.ExtrudeGeometry(q,{ depth:.035, curveSegments:3, bevelEnabled:true, bevelThickness:.015, bevelSize:.015, bevelSegments:1 }).translate(0,0,.31).rotateX(.1); return join(T,[[ball(.29,12,7).scale(1,.85,1),0xd8344e,0,.06,0],[lathe([[.3,-.12],[.35,-.12],[.365,-.06],[.335,-.03],[.355,.03],[.325,.06],[.3,.05]],18),gold],
        ...Array.from({ length:6 },(_,i) => [horn().rotateY(i*PI/3),gold,0,.03,0]),...ring(6,.4,(x,z,i) => [ball(.055,7,5),[0x45c9f2,0xfffaf0][i%2],x*.93,.35,z*.93]),...ring(6,.375,(x,z,i) => gem(.055,[0xe8344e,0x45c9f2,0x5fd08a][i%3],x,-.03,z)),[ball(.07,8,6),gold,0,.33,0]]); } },
    };

    // ----- オルゴールの人形。体（spin）が回り、頭と腕は別に動く。目は とじた目と あいた目を入れかえる -----
    const HAIR = {
      // おだんご：まん中で分けた前髪
      bun:[{ c:[0,.05,-.05], r:[.535,.52,.52], k:.05 },{ c:[0,-.25,.5], r:[.4,.44,.42], cut:true, k:.06 },{ c:[0,-.62,.1], r:[.5,.3,.5], cut:true, k:.08 },...both(s => [{ a:[s*.03,.44,.3], b:[s*.36,.16,.36], r:[.1,.09], k:.05 },{ a:[s*.36,.16,.36], b:[s*.47,-.2,.2], r:[.09,.035], k:.04 }]),{ c:[0,.62,-.1], r:[.23,.2,.23], k:.04 },{ a:[-.12,.66,.1], b:[.14,.56,.1], r:[.03,.03], cut:true, k:.05 },{ a:[.06,.8,-.06], b:[.2,.62,-.06], r:[.03,.03], cut:true, k:.05 }],
      // ツインテール：ぱっつん前髪
      twin:[{ c:[0,.05,-.05], r:[.535,.52,.52], k:.05 },{ c:[0,-.3,.5], r:[.41,.42,.42], cut:true, k:.05 },{ c:[0,-.62,.1], r:[.5,.3,.5], cut:true, k:.08 },...[-.3,-.15,0,.15,.3].map(x => ({ c:[x,.24,.43-Math.abs(x)*.36], r:[.1,.17,.07], q:[-.25,x*.9,0], k:.035 })),...both(s => [{ a:[s*.42,.12,.3], b:[s*.47,-.26,.2], r:[.085,.03], k:.04 },{ c:[s*.6,.24,-.12], r:[.17,.17,.17], k:.06 },{ c:[s*.76,.06,-.12], r:[.17,.26,.17], q:[0,0,s*.45], k:.1 },{ c:[s*.84,-.24,-.1], r:[.145,.24,.145], q:[0,0,s*.05], k:.1 },{ c:[s*.78,-.5,-.07], r:[.1,.17,.1], q:[0,0,-s*.5], k:.08 }])],
      // たて巻き
      curl:[{ c:[0,.05,-.05], r:[.545,.53,.53], k:.05 },{ c:[.03,-.27,.5], r:[.4,.42,.42], cut:true, k:.05 },{ c:[0,-.62,.12], r:[.44,.26,.5], cut:true, k:.08 },{ a:[-.18,.42,.32], b:[.34,.2,.38], r:[.11,.08], k:.05 },{ a:[-.18,.42,.32], b:[-.42,.08,.3], r:[.1,.07], k:.05 },...both(s => [[.46,.12],[.5,-.14],[.36,-.36]].flatMap(([x,z],n) => Array.from({ length:7 },(_,i) => { const a = i*1.9+n; return { c:[s*(x+Math.sin(a)*.035),-.02-i*.105,z+Math.cos(a)*.035], r:[.105-i*.006,.066,.105-i*.006], q:[.25,0,s*.3], k:.03 }; })))],
    };
    // 腕の形：[上の腕の向き, 下の腕の向き]（右＝-x。左はうら返し）
    const ARMS = { dance:[[-.86,.42,.2],[-.6,.78,.12]], look:[[-.92,.12,.35],[.5,.82,.4]], hip:[[-.86,-.5,-.08],[.62,-.7,.34]], point:[[-.3,-.02,.95],[-.1,.06,1]], glad:[[-.6,.78,.1],[-.2,.97,.1]], calm:[[-.55,-.8,.2],[.1,-.7,.7]] };
    const down = new T.Vector3(0,-1,0), dir = (a,s) => new T.Quaternion().setFromUnitVectors(down,new T.Vector3(a[0]*-s,a[1],a[2]).normalize());
    // light：遠くから見る かんたんな形も作る（体・頭・腕を1つにまとめて、おどる形で固めた物。simple(true) で入れかえる）
    function doll(F, light) {
      const g = new T.Group(), spin = new T.Group(), head = new T.Group(), pale = tint(F.dress,0xffffff,.6), deep = tint(F.dress,0x4a1838,.22); spin.position.y = .7; head.position.y = 1.96; g.add(spin); spin.add(head);
      // 台（オルゴールの箱）
      const base = put(g,'box',join(T,[[lathe([[.2,0],[1.2,0],[1.24,.05],[1.2,.12],[1.08,.15],[1.05,.2],[1.05,.46],[1.08,.52],[1.19,.55],[1.21,.61],[1.17,.67],[1.02,.68],[.95,.69]],16),cream],[torus(1.225,.045,14,3).rotateX(PI/2),gold,0,.06,0],[torus(1.2,.045,16,3).rotateX(PI/2),gold,0,.61,0],[lathe([[.98,.71],[0,.72]],16),F.dress],[torus(.98,.03,16,3).rotateX(PI/2),gold,0,.71,0],
        ...ring(8,1.06,(x,z,i) => [cyl(.12,.12,.07,8).rotateX(PI/2).rotateY(i*2*PI/8),i%2 ? F.dress : gold,x,.33,z]),...ring(8,1.075,(x,z,i) => { const a = (i+.5)*2*PI/8; return [new T.OctahedronGeometry(.075,0),i%2 ? gold : pale,Math.sin(a)*1.05,.33,Math.cos(a)*1.05]; }),...ring(4,1.02,(x,z,i) => { const a = (i+.5)*PI/2; return [ball(.13,5,3),gold,Math.sin(a)*1.08,.04,Math.cos(a)*1.08]; })]),mat);
      // ぜんまいの かぎ（ちょうの形）。残り時間といっしょに回る
      const key = put(g,'key',join(T,[[cyl(.075,.075,.36,10).rotateZ(PI/2),gold,.12,0,0],[cyl(.13,.13,.06,12).rotateZ(PI/2),gold,-.02,0,0],[skin(T,both(s => [{ c:[0,s*.2,0], r:[.07,.2,.17], k:.05 },{ c:[0,s*.21,0], r:[.2,.09,.075], cut:true, k:.03 }]).concat([{ c:[0,0,0], r:[.08,.1,.1] }]),.075,.06),gold,.34,0,0]]),shiny,1.2,.34,0,false);
      // 体：つま先立ちの足・もう片方は ひざに そえる・3まいのフリル・胸もと・ふくらんだそで・うしろのリボン
      const shoe = F.shoe || F.dress, waves = 8;
      const at = (s,geo,color,x,y,z) => [geo.rotateY(s*.42),color,s*x,y,z], lash = (s,up,r) => tube([[-.13,up*.0,0],[-.07,up*.075,.02],[.02,up*.1,.025],[.1,up*.06,.015],[.15,up*-.01,0]].map(([x,y,z]) => [x*s,y,z]),r,7,4);   // 目：顔の丸みにそわせる
      const model = k => {   // k：点の細かさ（1＝くわしい）
      const seg = waves*(k>1 ? 2 : 4), legs = skin(T,[{ a:[0,.2,0], b:[0,.55,.015], r:[.062,.09] },{ a:[0,.55,.015], b:[.03,.95,0], r:[.085,.12] },{ a:[-.1,.95,0], b:[-.4,.72,.2], r:[.12,.085] },{ a:[-.4,.72,.2], b:[-.1,.52,.1], r:[.08,.058] }],.105*k,.05);
      const shoes = skin(T,[{ a:[0,.02,0], b:[0,.2,0], r:[.045,.088] },{ a:[-.13,.545,.11], b:[.035,.42,.1], r:[.075,.04] }],.08*k,.04);
      const bodice = skin(T,[{ c:[0,1.16,0], r:[.21,.22,.17] },{ c:[0,1.32,.01], r:[.245,.16,.185] },...both(s => [{ c:[s*.1,1.33,.1], r:[.1,.09,.08], k:.06 }])],.105*k,.08);
      const body = join(T,[[legs,0xfff0e2],[shoes,shoe],...[[.1,.03,.24],[-.1,-.03,.3]].slice(0,k>1 ? 0 : 2).map(([a,b,y]) => [torus(.085,.014,8,4).rotateX(PI/2+a).rotateY(b),shoe,0,y,0]),
        [frill(T,.12,1.02,1.0,.83,waves,.06,seg),pale],...(k>1 ? [] : [[frill(T,.12,.88,1.05,.93,waves,.05,seg).rotateY(.39),tint(F.dress,0xffffff,.3)]]),[frill(T,.12,.72,1.1,1.02,waves,.045,seg),F.dress],[bodice,F.dress],[torus(.2,.04,k>1 ? 8 : 14,k>1 ? 3 : 5).rotateX(PI/2).scale(1,1,.84),deep,0,1.09,0],
        [skin(T,[{ c:[0,1.44,0], r:[.2,.09,.14] },{ a:[0,1.42,0], b:[0,1.72,0], r:[.1,.085], k:.1 }],.1*k,.05),skinC],...ring(k>1 ? 0 : 10,.19,(x,z) => [ball(.034,4,3),pale,x,1.43,z*.78+.005]),
        ...both(s => [[(k>1 ? ball(.13,5,4) : ball(.13,8,6)).scale(1,.92,1),pale,s*.28,1.4,0],[(k>1 ? ball(.13,5,3) : ball(.13,7,5)).scale(1.25,.8,.5).rotateZ(s*.35),deep,s*.15,1.13,-.2],[skin(T,[{ a:[s*.03,1.08,-.2], b:[s*.16,.84,-.36], r:[.035,.07] }],.08*k,.03),deep]]),[ball(.055,8,6),pale,0,1.12,-.22],...(k>1 ? [] : [1.18,1.27,1.35]).map(y => [ball(.024,5,4),gold,0,y,.17+(y-1.18)*.12])]);
      // 頭
      const face = skin(T,[{ c:[0,0,0], r:[.475,.45,.45] },...both(s => [{ c:[s*.2,-.16,.18], r:[.21,.18,.21], k:.18 },{ c:[s*.47,-.05,-.02], r:[.05,.09,.07], k:.05 }]),{ c:[0,-.36,.16], r:[.13,.08,.12], k:.2 },{ c:[0,-.085,.46], r:[.045,.036,.05], k:.05 }],.1*k,.1);
      const mane = skin(T,HAIR[F.style],(F.style==='curl' ? .085 : .098)*k,.05), deco = F.style==='bun' ? [[torus(.2,.055,18,6).rotateX(PI/2),F.dress,0,.5,-.1]] : F.style==='twin' ? both(s => [[torus(.12,.05,14,6).rotateY(s*PI/2).rotateZ(-s*.6),F.dress,s*.5,.24,-.11],[ball(.07,8,6),pale,s*.5,.33,.02]]) : [[torus(.535,.045,26,6,PI).rotateY(0).rotateX(-.2),F.dress,0,.07,-.02],...both(s => [[ball(.12,10,7).scale(1.2,.85,.55).rotateZ(-s*.4),F.dress,s*.12+.26,.5,.12]]),[ball(.05,8,6),pale,.26,.49,.17]];
      const skull = join(T,[[face,skinC],[mane,F.hair],...deco,...both(s => [[ball(.095,9,6).scale(1,.6,.35).rotateY(s*.75).rotateX(.12),0xff9a9a,s*.335,-.17,.335]])]);
      const shut = join(T,[...both(s => [at(s,lash(s,-1,.021),dark,.205,.02,.425),...(k>1 ? [] : [-.5,0,.5]).map(t => at(s,cyl(.008,.013,.075,5).rotateZ(-s*(t*.9+.35)).translate(s*(.03+t*.17),-.115+Math.abs(t)*.06,.02),dark,.205,.02,.425)),at(s,tube([[-.09,0,0],[0,.03,.01],[.09,0,0]],.013,6,4),tint(F.hair,dark,.4),.2,.19,.43)]),[tube([[-.07,.02,0],[0,-.025,.012],[.07,.02,0]],.014,8,4),0xc2424e,0,-.215,.458]]);
      // 腕：肩（上の腕）とひじ（下の腕と手）
      const upper = skin(T,[{ a:[0,0,0], b:[0,-.34,0], r:[.082,.068] }],.075*k,.02), palm = skin(T,[{ a:[0,0,0], b:[0,-.3,0], r:[.068,.05] },{ c:[0,-.38,0], r:[.045,.085,.06], k:.05 },{ a:[0,-.4,.01], b:[0,-.5,.015], r:[.04,.026], k:.03 },{ a:[0,-.34,.04], b:[0,-.42,.09], r:[.026,.02], k:.03 }],.052*k,.03);
      return { body, skull, shut, upper:join(T,[[upper,skinC]]), lower:join(T,[[palm,skinC],[torus(.058,.022,9,4).rotateX(PI/2),F.dress,0,-.29,0]]) }; };
      const M1 = model(1), body = put(spin,'body',M1.body,mat), skull = put(head,'head',M1.skull,mat), shut = put(head,'eyes-shut',M1.shut,mat,0,0,0,false);
      const wide = put(head,'eyes-open',join(T,[...both(s => [at(s,ball(.15,10,7).scale(.88,1.08,.3),0xffffff,.205,.01,.405),at(s,ball(.118,10,7).scale(.9,1.12,.36),F.iris || 0xffc21f,.2,.005,.422),at(s,ball(.068,8,6).scale(.9,1.2,.45),0x23122e,.197,.005,.443),at(s,ball(.032,5,4),0xffffff,.165,.065,.462),at(s,ball(.017,4,3),0xffffff,.235,-.055,.462),at(s,lash(s,1,.026).translate(0,.085,.02),dark,.205,.01,.425),at(s,cyl(.004,.022,.1,5).rotateZ(-s*1).translate(s*.17,.1,.0),dark,.205,.01,.425),at(s,tube([[-.1*s,-.035,0],[0,.02,.01],[.1*s,.035,0]],.017,6,4),tint(F.hair,dark,.4),.2,.25,.425)]),[ball(.038,8,6).scale(1,1.15,.5),0xb03a48,0,-.225,.452]]),mat,0,0,0,false); wide.visible = false;
      const arms = {}; for (const s of [-1,1]) { const a = new T.Group(), b = new T.Group(); a.position.set(s*.29,1.4,0); b.position.y = -.34; spin.add(a); a.add(b); const u = put(a,'arm',M1.upper,mat), f = put(b,'arm',M1.lower,mat); arms[s] = { s, a, b, u, f }; }
      const worn = {}; for (const [n] of F.wear) { const w = GOODS[n], m = put(w.on==='head' ? head : w.on==='hand' ? arms[-1].b : spin,'wear',w.geo(),shiny,...(w.on==='hand' ? [0,-.42,.04] : w.p)); m.rotation.set(...(w.on==='hand' ? [PI-(n==='fan' ? .1 : .3),0,0] : w.r)); m.visible = false; worn[n] = m; }
      shade(g,weld(T,[[join(T,[[cyl(1.2,1.2,.6,14),0,0,.33,0]])]])); shade(spin,weld(T,[[join(T,[[cyl(.1,1.02,.22,14),0,0,.98,0],[cyl(.2,.2,.5,8),0,0,1.25,0],[ball(.52,10,7),0,0,1.98,0],...both(s => [[cyl(.07,.07,.75,5).rotateZ(-s*.75),0,s*.6,1.62,0]])])]]));
      let was = '';
      const D = { g, spin, head, key, shut, open:wide, worn, arms,
        // 腕の形。k で from → to へ
        arm(from, to = from, k = 1) { const n = from+to+k.toFixed(3); if (n===was) return; was = n; for (const s of [-1,1]) { const A = arms[s], q = [0,1].map(i => { const one = n => s===1 && (n==='point' || n==='look') ? 'hip' : n, f = one(from), t = one(to); return dir(ARMS[f][i],s).slerp(dir(ARMS[t][i],s),k); }); A.a.quaternion.copy(q[0]); A.b.quaternion.copy(q[0]).conjugate().multiply(q[1]); } } };
      D.arm('dance');
      if (light) {
        const L = model(2.45), list = [[L.body],[L.skull,head],[L.shut,head]]; for (const s of [-1,1]) list.push([L.upper,arms[s].a],[L.lower,arms[s].b]);
        g.updateMatrixWorld(true); const inv = spin.matrixWorld.clone().invert(), lite = put(spin,'lite',weld(T,list.map(([q,o]) => [q,o && inv.clone().multiply(o.matrixWorld)])),mat,0,0,0,false); lite.visible = false;
        D.simple = on => { lite.visible = on; for (const m of [body,skull,arms[-1].u,arms[-1].f,arms[1].u,arms[1].f]) m.visible = !on; shut.visible = key.visible = !on; wide.visible = false; };
      }
      return D;
    }
    // ----- ぜんまいネズミ（ブリキのおもちゃ）。鼻が +z -----
    let tin = null;
    function mouse() {
      const g = new T.Group(), body = 0x8fa3c4;
      tin = tin || [join(T,[[skin(T,[{ c:[0,.36,-.08], r:[.33,.3,.44] },{ c:[0,.3,.3], r:[.2,.19,.32], k:.16 },{ c:[0,.08,-.05], r:[.36,.09,.5], k:.06 }],.13,.1),body],[ball(.075,7,5),0xff7f9c,0,.31,.63],...both(s => [[cyl(.19,.19,.05,10).rotateX(PI/2).rotateY(s*.35),body,s*.24,.66,.12],[cyl(.13,.13,.03,10).rotateX(PI/2).rotateY(s*.35),0xffb3c4,s*.253,.66,.15],[ball(.055,6,5),dark,s*.125,.44,.46],[ball(.02,4,3),0xffffff,s*.115,.465,.507],...[.03,-.05].map(y => [cyl(.009,.009,.26,3).rotateZ(PI/2-s*y*4),dark,s*.2,.3+y,.55]),[cyl(.13,.13,.07,9).rotateZ(PI/2),0xd8452f,s*.35,.13,.2],[cyl(.13,.13,.07,9).rotateZ(PI/2),0xd8452f,s*.35,.13,-.3],[cyl(.05,.05,.02,5).rotateZ(PI/2),gold,s*.395,.13,.2],[cyl(.05,.05,.02,5).rotateZ(PI/2),gold,s*.395,.13,-.3]]),[tube([[0,.2,-.5],[.05,.16,-.72],[-.08,.24,-.9],[.03,.42,-1.02]],.03,8,4),0xff9fb2],[torus(.335,.03,14,3,PI*2).scale(1,.92,1),gold,0,.36,-.18]]),
        join(T,[[cyl(.035,.035,.26,8),gold,0,.1,0],...both(s => [[torus(.1,.035,9,4),gold,s*.11,.31,0]]),[ball(.05,7,5),gold,0,.25,0]]), join(T,[[ball(.42,8,5).scale(.85,.8,1.2),0,0,.36,0],[cyl(.19,.19,.05,6).rotateX(PI/2),0,.24,.66,.12],[cyl(.19,.19,.05,6).rotateX(PI/2),0,-.24,.66,.12]])];
      const b = put(g,'mouse',tin[0],shiny), key = put(g,'mouse-key',tin[1],shiny,0,.62,-.12,false); shade(g,tin[2]); return { g, key };
    }
    // ----- 道具の ありか（下が明るく、上へ消える光の柱・床の輪・まわる星）-----
    const haze = new T.MeshBasicMaterial({ color:0xffffff, vertexColors:true, transparent:true, side:T.DoubleSide, depthWrite:false, fog:false }), clear = (geo,f) => { const p = geo.attributes.position, c = []; for (let i=0; i<p.count; i++) c.push(...f(p.getX(i),p.getY(i),p.getZ(i))); geo.setAttribute('color',new T.Float32BufferAttribute(c,4)); return geo; };
    const beamGeo = clear(new T.CylinderGeometry(.78,.52,2.7,14,3,true).translate(0,1.35,0),(x,y) => [1,.86,.32,.5*Math.pow(1-y/2.7,1.6)]), haloGeo = clear(new T.RingGeometry(.3,1,20,2).rotateX(-PI/2),(x,y,z) => { const r = Math.hypot(x,z); return [1,.8,.2,r>.9 ? 0 : r>.5 ? .75 : 0]; });
    const glitter = join(T,ring(5,.72,(x,z,i) => [new T.OctahedronGeometry(.075,0).scale(1,1.6,1),0xffe066,x,.35+.42*(i*2%5),z])), glow = new T.MeshBasicMaterial({ color:0xffe066 });
    function beacon() { const g = new T.Group(), a = put(g,'beam',beamGeo,haze,0,0,0,false), b = put(g,'halo',haloGeo,haze,0,.05,0,false), s = put(g,'glitter',glitter,glow,0,0,0,false); a.renderOrder = b.renderOrder = 2; g.userData.star = s; return g; }
    // ガラス：うすい水色と、ななめの光のすじ。w×h の板（原点は左下）
    function glass(list) {
      const P = [], C = [], quad = (x0,x1,y0,y1,z,a,lean = 0,rgb = [1,1,1]) => { const q = [[x0,y0],[x1,y0],[x1+lean,y1],[x0+lean,y1]]; for (const i of [0,1,2,0,2,3]) { P.push(q[i][0],q[i][1],z); C.push(...rgb,a); } };
      for (const [x0,x1,y0,y1,z] of list) { quad(x0,x1,y0,y1,z,.1,0,[.72,.9,1]); const h = y1-y0, lean = h*.45; for (let x=x0+.5; x+lean+.7<x1; x+=3.1) { quad(x,x+.42,y0,y1,z+.012,.16,lean); quad(x+.62,x+.74,y0,y1,z+.012,.13,lean); } }
      const g = new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('color',new T.Float32BufferAttribute(C,4)); const m = new T.Mesh(g,haze); m.name = 'glass'; m.renderOrder = 3; return m;
    }
    // 影だけを落とす かんたんな形（くわしい形を影の計算でもう一度描くと重い）
    const ghost = new T.MeshBasicMaterial({ colorWrite:false, depthWrite:false }), shade = (parent,geo) => { const m = put(parent,'shade',geo,ghost,0,0,0,false); m.castShadow = true; return m; };
    let fist = null; const shadeHand = (h,a) => { if (!fist) { handSrc.computeBoundingBox(); const b = handSrc.boundingBox, c = b.getCenter(new T.Vector3()), e = b.getSize(new T.Vector3()); fist = [ball(.44,9,6).scale(e.x,e.y,e.z).translate(c.x,c.y,c.z),new T.CylinderGeometry(1.42,1.02,25,9,1,true).rotateX(PI/2).translate(0,0,13)]; } shade(h,fist[0]).frustumCulled = shade(a,fist[1]).frustumCulled = false; };
    return { mat, shiny, hand, doll, mouse, beacon, glass, GOODS, HANDS, join, put };
  }

  // ===== ドールハウス（2026-12-28。見本は ためしの部屋の台「ドールハウス」。同じ日に作者の感想で作り直し：人形・手・道具の形／ドア1つ／ぜんまい＝残り時間／見つかるとダメージ／壁の重なり）=====
  // だるまさんが ころんだ：奥のオルゴールの人形が 目をとじて回っている（音楽が鳴っている）間だけ動ける。音楽が止まると目をあけて こちらを見る。
  // 見られている時に動くと、大きな手（この家で遊んでいる子）につままれて ふりまわされ、ダメージを受けて その階の始めへもどされる。家具のかげ（青い床）なら、見られていても動いてよい。
  // その階の おめかしの道具をひろって人形へ運ぶと、着けてくれる（いくつかまとめて運んでもよい。見つかると、持っていた道具は元の場所へもどる）。全部そろうと、よろこんで見なくなり、手が次の階を積んで、上へ運んでくれる。3階建て（1階 4m）→ 屋上 12m
  // ぜんまい（階ごとの残り時間）が切れるか、体力が残り少ない時に見つかると、つまみ出されて1階から。時間がないと、ちびちび進めば絶対に見つからない（作者「ただめんどくさいゲーム」）
  // u：西→東（0〜19）、v：-奥→+手前（入口）。遊んでいる間は、今いる階より上を大きな手が持ち上げて外している（カメラが天井と壁に当たらない）
  const DOLLS = { w:19, d:22, fh:4, plate:.4, wall:3.6, rail:.95,
    // reach 道具をひろえる近さ・give 人形にわたせる近さ
    // eye 人形の目の高さ・grace 目があいてから見のがす秒・slow これより速く動くと見つかる（m/秒）・warn 音楽が止まるまでの ゆっくりになる秒
    eye:2.6, grace:.4, slow:1.1, warn:.8, reach:.95, give:2.6,
    // line 人形などの輪郭線を描く近さ（重さのため）
    // door 1階のドア（u。ここからしか入れない）・hurry ぜんまいの残りがこの秒より少ないと、あわてた音楽になる・hurt 見つかった（穴に落ちた）ダメージ・bump ネズミに当たったダメージ
    door:[14.6,17.4], line:11, hurry:10, hurt:15, bump:6,
    tune:[4,2,0,2,4,5,4,-1,3,1,3,5,4,-1,2,-1,4,2,0,2,5,7,6,5,4,3,2,1,0,-1,-1,-1],
    // hand 手の動き。終わる時刻（秒）：つまむ・持ち上げる・ふりまわす（up は階を積む）・運ぶ・おろす・はなす。back 階の始めへ・out ドアの外へ・up 次の階へ（ムービー）
    // open 初めて入った時のムービー：つかむ・上の階を持ち上げる・人形を見せて終わる
    hand:{ back:[.38,.73,1.28,2,2.3,2.48], out:[.38,.8,1.35,2.5,3.05,3.25], up:[.5,1.2,2,2.7,3.05,3.3] }, open:[.6,1.8,4.1],
    // time ぜんまいの秒。things：[形, u, v, 幅, 奥行き, 高さ, 色, 向き]。向きは背中のある側（n 奥・s 手前・w 西・e 東）。wear：[道具, u, v, 高さ]
    // mice ぜんまいネズミの通り道 [u0, u1, v0, v1, 始まりの割合, 向き]。床に点線が出る。見られている間も走るので、止まる場所をえらぶ
    floors:[
      { name:'リビング', tip:'おんがくが とまったら うごかないで！', time:45, wall:[0xf8d3dc,0xf3bccb], tile:[0xe9cda6,0xdfbd92], dress:0xf06d9c, hair:0x8a5230, style:'bun', start:[16,8.9], doll:[3.2,-9], beat:.25, play:[1.5,2.6], look:[1.4,1.8], feint:0,
        wear:[['ribbon',2.2,9.4,0],['wand',16.6,-8.6,0]], mice:[], holes:[],
        things:[['sofa',12.2,4.4,5,1.9,1.95,0x4f9fc4,'n'],['tv',4.6,7.6,3.6,1.1,2.3,0x7a4a2c,'s'],['counter',7.4,.2,4.4,1.5,1.55,0xe8a33c],['fridge',17.3,-.6,1.9,1.9,3,0xeef3f4,'e'],['shelf',11.9,-5.6,1.2,4,2.6,0xb9713a,'e'],['plant',18,3.6,.9,.9,.8,0x2f9a57],['plant',7.4,-9.9,.9,.9,.8,0x2f9a57]] },
      { name:'しんしつ', tip:'ネズミの とおりみちで とまらないで！', time:50, wall:[0xcfe3f5,0xb6d2ee], tile:[0xd9c3e6,0xcab0da], dress:0x4f8fdc, hair:0xe9b04a, style:'twin', start:[3,-8.6], doll:[15.8,9], beat:.22, play:[1.3,2.4], look:[1.3,1.7], feint:0,
        wear:[['tiara',9.6,-7.3,1.05],['neck',17.2,-3.4,0],['fan',2.6,7.6,0]], mice:[[4.9,9.7,-4.5,5.6,0,1],[11.2,16.7,-1.4,6.2,.5,-1]], holes:[],
        things:[['bed',9.6,-8.3,3.6,4.6,1.05,0xf29ab4,'n'],['wardrobe',17,-9.9,3.2,1.5,3,0xf3e3c3,'n'],['shelf',2.3,2.4,3.4,1.2,2.4,0x8f6acb,'n'],['mirror',13.6,2.6,.7,3,2.8,0xe9b41f,'e'],['toybox',7.2,-1.2,2.6,1.7,1.5,0xd8452f],['plant',18.1,3,.9,.9,.8,0x2f9a57]] },
      { name:'やねうら', tip:'あなに おちないで！ フェイントも あるよ', time:45, wall:[0xe3c79c,0xd6b684], tile:[0xb98a58,0xa97a4b], dress:0x8e5bc4, hair:0x4a332c, style:'curl', start:[16,8.6], doll:[3.2,-9], beat:.19, play:[1.1,2], look:[1.2,1.6], feint:.3,
        wear:[['wings',17.2,-8.8,0],['crown',2.6,8.6,0]], mice:[], holes:[[6.2,12.4,2.6,5],[8.6,11.8,-6.6,-2.4],[0,4.6,-.6,1.8]],
        things:[['trunk',15.6,1.2,3,1.6,1.7,0x9a5a34],['clock',7.4,8.2,1.5,1.3,3.1,0x7a3f26,'s'],['crates',17.2,-4.6,2.2,2,2.5,0xc9975c],['trunk',5.6,-3.6,2.4,1.5,1.75,0x2f6f86],['drum',13.2,-8.4,1.6,1.6,1.4,0xd8452f]] },
    ] };
  // room：本物の部屋に置くとき（MAP.cubby）。ためしの部屋との違い：ドアから入ると始まる・ドアから出ると終わる（次は1階から）・
  // 終わると屋上に宝箱が出て、もう見はられない・遠いときは1まとめの かんたんな形だけ描く（show）
  function buildDollhouse(G, at, { rand, room }) {
    const T = G.THREE, C = DOLLS, { clamp, M } = G.util, Y0 = at.y || 0, W = C.w, E = C.d/2, FH = C.fh, map = plan({ x:at.x, z:at.z, scale:1 },W/2,0,W,C.d), kit = toyKit(G), { mat, shiny, GOODS } = kit;
    const group = new T.Group(); group.name = 'dollhouse'; G.solo.root.add(group);
    const gold = 0xf2b83c, cream = 0xfff3dc, pink = 0xe9789c, dark = 0x4a3328, shut = 0x7a55b5, lerp = (a,b,k) => a+(b-a)*k, smooth = k => k*k*(3-2*k), span = (t,a,b) => smooth(clamp((t-a)/(b-a),0,1)), paint = list => painted(T,list), pick = a => lerp(a[0],a[1],rand());
    const cyl = (r0,r1,h,n = 12,open) => new T.CylinderGeometry(r0,r1,h,n,1,open), ball = (r,n = 14,m = 10) => new T.SphereGeometry(r,n,m), cube = (w,h,d) => new T.BoxGeometry(w,h,d);

    // ----- 階。当たりは、積んだときに作って、しまうときに消す -----
    const plainGeo = new T.PlaneGeometry(1,1);
    // 遠くから見る形：家ぜんぶ（外がわ・屋上・大きい家具）を1まとめに。くわしい形の代わりに描く。
    // 外から見える物を先に、家の中（deep）をあとに並べて、前の口が見えない向きでは中の分を描かない（mesh.count）
    const farG = room ? map.group(G,'doll-far',Y0) : null, farKit = room ? boxes(G,farG) : null, deep = [], hull = [], trim = []; if (farKit) { group.add(farG); farKit.plain.color.setScalar(.74); }
    const far = room && ((k, ...q) => (k===3 ? hull : deep).push(q));
    function carve(holes) {   // 穴をよけて床を長方形に分ける
      const us = [...new Set([0,W,...holes.flatMap(h => [h[0],h[1]])])].sort((a,b) => a-b), out = [];
      for (let i=0; i<us.length-1; i++) { const u = (us[i]+us[i+1])/2, cut = holes.filter(h => u>h[0] && u<h[1]).sort((a,b) => a[2]-b[2]); let v = -E; for (const h of cut) { if (h[2]>v) out.push([us[i],us[i+1],v,h[2]]); v = h[3]; } if (v<E) out.push([us[i],us[i+1],v,E]); }
      return out;
    }
    // ネズミの通り道：角の丸い四角。at(道のり) → { u, v, yaw }
    function track(u0, u1, v0, v1, r = .9) {
      const pts = [], arc = (cu,cv,a) => { for (let i=0; i<=6; i++) { const b = a+i*PI/12; pts.push([cu+Math.sin(b)*r,cv+Math.cos(b)*r]); } }; arc(u1-r,v1-r,0); arc(u1-r,v0+r,PI/2); arc(u0+r,v0+r,PI); arc(u0+r,v1-r,PI*1.5); pts.push(pts[0]);
      const sum = [0]; for (let i=1; i<pts.length; i++) sum.push(sum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1])); const len = sum[sum.length-1];
      return { len, at(s) { s = ((s%len)+len)%len; let i = 1; while (sum[i]<s) i++; const a = pts[i-1], b = pts[i], k = (s-sum[i-1])/(sum[i]-sum[i-1] || 1); return { u:lerp(a[0],b[0],k), v:lerp(a[1],b[1],k), yaw:Math.atan2(b[0]-a[0],b[1]-a[1]) }; } };
    }
    // 面が同じ所に2枚重なると ちらつく（作者「壁などが重なってて表示がおかしい」）。床の面の高さ：1階は部屋の床の上なので少し高く（ground）、タイル・しるし・マットの順に重ねる。テスト solo-doll.js flick
    function storey(k) {
      const F = C.floors[k], roof = !F, y0 = Y0+FH*k, ground = k ? 0 : .02, g = map.group(G,'storey',y0), fine = new T.Group(), walls = new T.Group(), cols = [], hides = [], blocks = []; group.add(g); g.add(fine,walls);
      const plate = boxes(G,g), kit3 = boxes(G,fine), paper = boxes(G,walls,plainGeo), round = boxes(G,fine,cyl(.5,.5,1,14)), { box } = kit3; for (const b of [plate,kit3,round]) b.plain.color.setScalar(.72); paper.plain.color.setScalar(.8);
      // 高さ1m をこえる家具は、カメラが当たらない（see）。かくれる時は本体が透かす。当てると、せまい部屋でカメラが 1m まで寄る
      const solid = (u0,u1,v0,v1,a,b,o) => cols.push({ x:map.X((u0+u1)/2), z:map.Z((v0+v1)/2), w:u1-u0, d:v1-v0, y0:y0+a, h:y0+b, see:a>=0 && b>1, ...o });
      const inner = (u0,u1,v0,v1,a,b,color,shadow) => box((u0+u1)/2,(a+b)/2,(v0+v1)/2,u1-u0,b-a,v1-v0,color,0,kit3.plain,shadow); const fill = (u0,u1,v0,v1,a,b,color,shadow = true) => { inner(u0,u1,v0,v1,a,b,color,shadow); if (far && shadow && Math.max(u1-u0,v1-v0,b-a)>1) far(k,(u0+u1)/2,FH*k+(a+b)/2,(v0+v1)/2,u1-u0,b-a,v1-v0,color); };
      const holes = F ? F.holes : [];
      if (k) for (const [a,b,c,d] of carve(holes)) { solid(a,b,c,d,-C.plate,0); plate.box((a+b)/2,-C.plate/2,(c+d)/2,b-a,C.plate,d-c,roof ? 0xd9738f : 0xb98a62,0,plate.plain,true); }
      else plate.box(W/2,ground-.03,0,W,.06,C.d,0xb98a62);
      for (const [a,b,c,d] of holes) for (const [u,v,w,q] of [[(a+b)/2,c-.05,b-a+.22,.12],[(a+b)/2,d+.05,b-a+.22,.12],[a-.05,(c+d)/2,.12,d-c-.02],[b+.05,(c+d)/2,.12,d-c-.02]]) if (u>.1) plate.box(u,.02,v,w,.08,q,0xf2b83c);
      if (far) for (const [a,b,c,d] of k ? carve(holes) : [[0,W,-E,E]]) far(k,(a+b)/2,k ? y0-Y0-C.plate/2 : .02,(c+d)/2,b-a,k ? C.plate : .06,d-c,roof ? 0xd9738f : F.tile[1]);
      // 手すり。階の前は、その上がガラスなので、当たりは壁の高さまで（top）
      const rail = (u0,u1,v0,v1,top = C.rail) => { solid(u0,u1,v0,v1,0,top,{ see:true }); const long = u1-u0>v1-v0, L = long ? u1-u0 : v1-v0, n = Math.round(L/1.2), cu = (u0+u1)/2, cv = (v0+v1)/2; plate.box(cu,C.rail-.06,cv,long ? L : .16,.12,long ? .16 : L,cream,0,plate.plain,true); if (far) far(k,cu,FH*k+C.rail-.06,cv,long ? L : .16,.12,long ? .16 : L,cream); plate.box(cu,.36,cv,long ? L-.02 : .07,.07,long ? .07 : L-.02,cream); for (let i=0; i<=n; i++) { const t = (i/n-.5)*(L-.14); plate.box(cu+(long ? t : 0),(C.rail-.12)/2,cv+(long ? 0 : t),.13,C.rail-.12,.13,cream,0,plate.plain,true); } };
      const cut = (a,b,gap,put) => { if (gap) { put(a,gap[0]); put(gap[1],b); } else put(a,b); }, gaps = roof && room ? room.gaps : {};
      // 前：1階は低い壁とガラスで、ドアだけ開いている。2階・3階は手すりとガラス。どこからでも入れると、最初の道具の目の前から始められる（作者）
      if (!k) { for (const [a,b] of [[0,C.door[0]],[C.door[1],W]]) { solid(a,b,E-.18,E,0,C.wall,{ see:true }); plate.box((a+b)/2,.44,E-.09,b-a,.88,.16,pink,0,plate.plain,true); plate.box((a+b)/2,.93,E-.09,b-a,.1,.22,cream,0,plate.plain,true); if (far) far(k,(a+b)/2,.48,E-.09,b-a,.96,.18,pink); } }
      else if (F) rail(0,W,E-.18,E,C.wall); else cut(0,W,gaps.south,(a,b) => rail(a,b,E-.18,E));
      if (roof) { rail(0,W,-E,-E+.18); rail(0,.18,-E+.18,E-.18); cut(-E+.18,E-.18,gaps.east,(a,b) => rail(W-.18,W,a,b)); }
      const S = { k, g, fine, walls, cols, hides, blocks, on:null, y0, F, home:g.position.clone(), tiles:null, doll:null, goods:[], mice:[], line:[], cast:[], sharp:true };   // line・cast：人形と道具の輪郭線・影を作る形（room では、いる階だけ描く）
      shell(S);
      if (roof) { plate.finish(); return S; }
      const [d0,d1] = C.door, top = C.wall-.03, low = C.rail+.03; const panes = kit.glass(k ? [[.02,W-.02,low,top,0]] : [[.02,d0,low,top,0],[d1,W-.02,low,top,0],[d0,d1,3,top,0]]); panes.position.z = E-.09; g.add(panes);
      // 壁：内がわを向いた うすい面だけ（外からは すけて見える）。上のほうに帯、下に腰板、まどは絵のように貼る。rim：上の階を外している間だけ見える、壁の上のふち
      solid(-.3,0,-E,E,0,C.wall,{ see:true }); solid(W,W+.3,-E,E,0,C.wall,{ see:true }); solid(-.3,W+.3,-E-.3,-E,0,C.wall,{ see:true });
      const rim = S.rim = new T.Group(), rk = boxes(G,rim); g.add(rim); rk.plain.color.setScalar(.76); for (const u of [-.12,W+.12]) rk.box(u,C.wall-.04,0,.3,.16,C.d,cream); rk.box(W/2,C.wall-.04,-E-.12,W+.54,.16,.3,cream); rk.finish();
      if (far) { const w = F.wall[0]; far(k,.04,FH*k+C.wall/2,0,.06,C.wall,C.d,w); far(k,W-.04,FH*k+C.wall/2,0,.06,C.wall,C.d,w); far(k,W/2,FH*k+C.wall/2,-E+.04,W,C.wall,.06,w); }
      const stripes = (n,put) => { for (let i=0; i<n; i++) { put(i,2.2,2.8,F.wall[i%2],0); put(i,.42,.84,cream,.012); put(i,3.5,.2,gold,.014); } };
      stripes(20,(i,y,h,color,o) => { const v = -E+(i+.5)*C.d/20; paper.box(o,y,v,C.d/20,h,1,color,PI/2); paper.box(W-o,y,v,C.d/20,h,1,color,-PI/2); }); stripes(17,(i,y,h,color,o) => paper.box((i+.5)*W/17,y,-E+o,W/17,h,1,color,0));
      const pane = (u,v,yaw) => { const n = [Math.sin(yaw),Math.cos(yaw)], t = [Math.cos(yaw),-Math.sin(yaw)], put = (s,y,w,h,color,o) => paper.box(u+n[0]*o+t[0]*s,y,v+n[1]*o+t[1]*s,w,h,1,color,yaw); put(0,2.15,2.5,1.7,0xffffff,.02); put(0,2.15,2.2,1.4,0x9ed7f2,.03); put(0,2.15,.12,1.4,0xffffff,.04); put(0,2.15,2.2,.12,0xffffff,.045); for (const s of [-1,1]) put(s*1.22,2.1,.5,1.9,F.dress,.05); };
      for (const v of [-5.5,2]) { pane(0,v,PI/2); pane(W,v-1.4,-PI/2); } for (const u of [6.4,13.4]) pane(u,-E,0);

      // 家具。hides は人形の目をさえぎる箱 [u0,u1,v0,v1,高さ]
      const put = (u0,u1,v0,v1,a,b,color,hide,o) => { solid(u0,u1,v0,v1,a,b,o); fill(u0,u1,v0,v1,a,b,color); if (hide) hides.push([u0,u1,v0,v1,b]); };
      const make = {
        sofa(u0,u1,v0,v1,h,c,side) { const [a,b] = side==='n' ? [v0,v0+.55] : [v1-.55,v1]; blocks.push([u0,u1,v0,v1]); put(u0,u1,a,b,0,h,c,true); put(u0+.5,u1-.5,side==='n' ? b : v0,side==='n' ? v1 : a,0,.8,0x3d86a8); for (const u of [u0,u1-.5]) put(u,u+.5,side==='n' ? b : v0,side==='n' ? v1 : a,0,1.15,c); for (let i=0; i<3; i++) fill(u0+.6+i*1.28,u0+1.8+i*1.28,b+.02,b+.4,.82,1.55,[0xffe08a,0xf6c0d2,0xbfe8d8][i]); },
        tv(u0,u1,v0,v1,h,c) { blocks.push([u0,u1,v0,v1]); put(u0,u1,v0,v1,0,.85,c); put(u0+.35,u1-.35,(v0+v1)/2-.14,(v0+v1)/2+.14,.85,h,0x2c2a3c,true); hides.push([u0,u1,v0,v1,.85]); fill(u0+.5,u1-.5,v0+.38,v0+.42,1,h-.15,0x6fd0e8,false); fill(u0+.8,u0+1.5,v0+.35,v0+.4,1.25,1.7,0xffe08a,false); for (const u of [u0+.9,u1-.9]) fill(u-.12,u+.12,v0-.04,v0+.02,.4,.52,gold,false); },
        counter(u0,u1,v0,v1,h,c) { blocks.push([u0,u1,v0,v1]); solid(u0,u1,v0,v1,0,h); hides.push([u0,u1,v0,v1,h]); fill(u0+.06,u1-.06,v0+.06,v1-.06,0,h-.14,c); fill(u0,u1,v0,v1,h-.14,h,cream); const n = 4, w = (u1-u0)/n; for (let i=0; i<n; i++) for (const [a,s] of [[v0+.03,-1],[v1-.03,1]]) { fill(u0+w*i+.12,u0+w*(i+1)-.12,a-.04,a+.04,.15,h-.3,0xf6c877,false); fill(u0+w*(i+.5)-.06,u0+w*(i+.5)+.06,a+s*.05-.03,a+s*.05+.03,h-.55,h-.43,dark,false); } round.box(u0+1.2,h+.04,(v0+v1)/2,.7,.08,.7,0xffffff); round.box(u0+1.2,h+.14,(v0+v1)/2,.42,.14,.42,0xe0384c); round.box(u1-1.2,h+.2,(v0+v1)/2,.5,.4,.5,0x4f9fc4); round.box(u1-1.2,h+.42,(v0+v1)/2,.54,.05,.54,0xffffff); },
        fridge(u0,u1,v0,v1,h,c) { blocks.push([u0,u1,v0,v1]); put(u0,u1,v0,v1,0,h,c,true); fill(u0-.05,u0+.01,v0+.06,v1-.06,1.95,2.02,0x8a96a4,false); for (const y of [1.2,2.45]) fill(u0-.14,u0-.02,v0+.22,v0+.32,y-.3,y+.3,0x8a96a4); for (const [y,v,q] of [[2.5,.9,0xe0384c],[1.5,1.2,0xffd23c],[1.35,.8,0x2f9a57]]) fill(u0-.04,u0,v0+v-.12,v0+v+.12,y-.12,y+.12,q,false); },
        shelf(u0,u1,v0,v1,h,c) { blocks.push([u0,u1,v0,v1]); put(u0,u1,v0,v1,0,h,c,true); const long = u1-u0>v1-v0, L = (long ? u1-u0 : v1-v0)-.3, n = Math.floor(L/.34); for (let r=0; r<2; r++) for (const s of [0,1]) { const y = .3+r*(h-.35)/2; for (let i=0; i<n; i++) { const t = (long ? u0 : v0)+.15+(i+.5)*L/n, q = [0xe0384c,0x2f6bc4,0xffd23c,0x2f9a57,0xf6c0d2,0x7a55b5][(i*5+r*2+s*3)%6], b = y+.55+((i*7+r)%4)*.07; if ((i+r*3+s)%7===5) continue; if (long) fill(t-.14,t+.14,(s ? v1 : v0)-.05,(s ? v1 : v0)+.05,y,b,q,false); else fill((s ? u1 : u0)-.05,(s ? u1 : u0)+.05,t-.14,t+.14,y,b,q,false); } } },
        wardrobe(u0,u1,v0,v1,h,c) { blocks.push([u0,u1,v0,v1]); put(u0,u1,v0,v1,0,h,c,true); fill(u0-.08,u1+.02,v0-.03,v1+.08,h-.16,h+.02,pink); for (const s of [0,1]) { const a = u0+.15+s*(u1-u0)/2; fill(a,a+(u1-u0)/2-.3,v1,v1+.05,.3,h-.35,0xffffff,false); fill(s ? a+.08 : a+(u1-u0)/2-.5,s ? a+.2 : a+(u1-u0)/2-.38,v1+.05,v1+.13,1.35,1.65,gold,false); } },
        bed(u0,u1,v0,v1,h,c) { blocks.push([u0,u1,v0,v1]); put(u0,u1,v0,v0+.3,0,2.2,0xb9713a,true); put(u0,u1,v0+.3,v1,0,h,c); hides.push([u0,u1,v0+.3,v1,h]); fill(u0-.04,u1+.04,v0+.3,v1+.04,0,.4,0xb9713a); fill(u0+.3,u1-.3,v0+.35,v0+1.4,h,h+.26,0xffffff); fill(u0-.03,u1+.03,v0+1.7,v0+2.1,h-.4,h+.03,0xffffff,false); for (const u of [u0,u1-.24]) round.box(u+.12,2.28,v0+.15,.34,.2,.34,gold); },
        mirror(u0,u1,v0,v1,h,c) { blocks.push([u0,u1,v0,v1]); put(u0,u1,v0,v1,0,h,c,true); for (const [u,s] of [[u0,-1],[u1,1]]) { fill(u-.03,u+.03,v0+.25,v1-.25,.45,h-.25,0xbfe6f5,false); fill(u+s*.02-.03,u+s*.02+.03,v0+.7,v0+1,.8,h-.6,0xffffff,false); } },
        toybox(u0,u1,v0,v1,h,c) { blocks.push([u0,u1,v0,v1]); put(u0,u1,v0,v1,0,h,c,true); fill(u0-.06,u1+.06,v0-.06,v1+.06,h-.25,h+.01,gold); for (const [a,b,q] of [[.5,.45,0x2f6bc4],[1.3,.7,0xffd23c],[2,.5,0x2f9a57]]) for (const v of [v0-.03,v1+.03]) fill(u0+a-.2,u0+a+.2,v-.04,v+.04,b-.2,b+.2,q,false); },
        trunk(u0,u1,v0,v1,h,c) { blocks.push([u0,u1,v0,v1]); put(u0,u1,v0,v1,0,h,c,true); fill(u0-.04,u1+.04,v0-.04,v1+.04,h*.62,h*.68,dark,false); for (const u of [u0+.45,u1-.65]) fill(u,u+.2,v0-.06,v1+.06,0,h+.03,0xe2b36a,false); for (const v of [v0-.08,v1+.08]) fill((u0+u1)/2-.17,(u0+u1)/2+.17,v-.03,v+.03,h*.5,h*.78,gold,false); },
        clock(u0,u1,v0,v1,h,c) { blocks.push([u0,u1,v0,v1]); put(u0,u1,v0,v1,0,h,c,true); fill(u0-.08,u1+.08,v0-.08,v1+.08,h-.18,h+.02,0x5a2c1a); for (const [v,s] of [[v0,-1],[v1,1]]) { const cu = (u0+u1)/2; fill(cu-.48,cu+.48,v-.04,v+.04,h-1.25,h-.3,cream,false); fill(cu-.03,cu+.03,v+s*.05-.02,v+s*.05+.02,h-.78,h-.42,dark,false); fill(cu,cu+.28,v+s*.05-.02,v+s*.05+.02,h-.81,h-.75,dark,false); fill(cu-.3,cu+.3,v-.03,v+.03,.4,h-1.45,0x2c1a12,false); fill(cu-.12,cu+.12,v+s*.04-.03,v+s*.04+.03,.6,.9,gold,false); } },
        crates(u0,u1,v0,v1,h,c) { blocks.push([u0,u1,v0,v1]); solid(u0,u1,v0,v1,0,h); hides.push([u0,u1,v0,v1,h]); fill(u0,u1,v0,v1,0,h*.55,c); fill(u0+.12,u1-.02,v0+.06,v1-.1,h*.55,h,0xb27f45); for (const y of [.12,h*.5,h*.62,h-.1]) fill(u0-.03,u1+.03,v0-.03,v1+.03,y-.07,y+.07,0x8d6236,false); },
        drum(u0,u1,v0,v1,h,c) { blocks.push([u0,u1,v0,v1]); solid(u0+.1,u1-.1,v0+.1,v1-.1,0,h); hides.push([u0+.1,u1-.1,v0+.1,v1-.1,h]); const u = (u0+u1)/2, v = (v0+v1)/2, d = u1-u0; round.box(u,h/2,v,d,h-.1,d,c,0,round.plain,true); for (const y of [.1,h-.1]) round.box(u,y,v,d+.12,.16,d+.12,gold,0,round.plain,true); round.box(u,h-.02,v,d-.1,.06,d-.1,cream); },
        plant(u0,u1,v0,v1,h,c) { const u = (u0+u1)/2, v = (v0+v1)/2; blocks.push([u0,u1,v0,v1]); solid(u-.32,u+.32,v-.32,v+.32,0,h); round.box(u,h/2-.05,v,.75,h-.1,.75,0xd9793c,0,round.plain,true); round.box(u,h-.08,v,.84,.16,.84,0xe88f52); for (let i=0; i<7; i++) { const a = i*2.4; box(u+Math.sin(a)*.24,h+.35+.12*(i%3),v+Math.cos(a)*.24,.2,.85,.07,i%2 ? c : 0x4fb873,a,kit.plain,true,.5); } },
      };
      for (const [kind,u,v,w,d,h,color,side] of F.things) make[kind](u-w/2,u+w/2,v-d/2,v+d/2,h,color,side);
      // 人形
      const doll = S.doll = kit.doll(F,!!room), [du,dv] = F.doll; doll.g.position.set(du,0,dv); fine.add(doll.g); solid(du-.95,du+.95,dv-.95,dv+.95,0,.7); solid(du-.34,du+.34,dv-.34,dv+.34,1.75,3.05,{ see:true }); if (far) for (const [y,w,h,c] of [[.33,2.2,.66,cream],[1.6,1.5,.26,F.dress],[1.95,.5,.6,F.dress],[2.68,.98,.98,F.hair]]) far(k,du,y0-Y0+y,dv,w,h,w,c); blocks.push([du-1.2,du+1.2,dv-1.2,dv+1.2]);
      // 始まる場所のしるし（ドアマット）
      const mat0 = (u,v,w,d,q) => [[0,pink,.03],[.3,cream,.04],[.5,pink,.05]].forEach(([e,c,h]) => q.box(u,ground+h/2,v,w-e,h,d-e,c)); mat0(F.start[0],F.start[1],2.2,1.6,kit3); if (!k) mat0((d0+d1)/2,E+1.2,2.6,1.5,plate);
      // ネズミと、通り道の点線
      for (const [a,b,c,d,at0,dir] of F.mice) { const L = track(a,b,c,d), q = kit.mouse(), n = Math.round(L.len/.8); fine.add(q.g); S.mice.push({ ...q, L, s:L.len*at0, dir, hit:-9, u:0, v:0 }); for (let i=0; i<n; i++) { const p = L.at(i*L.len/n); box(p.u,ground+.02,p.v,.13,.04,.42,0xffffff,p.yaw); } }
      // 道具
      for (const [kind,u,v,h] of F.wear) {
        const q = new T.Group(); q.position.set(u,h,v); g.add(q); const m = kit.put(q,'goods',GOODS[kind].geo(),shiny,0,1,0), light = kit.beacon(); m.scale.setScalar(1.55); q.add(light);
        S.goods.push({ kind, u, v, h, q, m, light, name:GOODS[kind].name, st:0, t:0, a:null });
      }
      // 床のタイル（1m）。人形から見えない所は いつも青っぽい。見られている間は、見える所が黄色く光る
      const at2 = (list,u,v,m = 0) => list.some(([a,b,c,d]) => u>a-m && u<b+m && v>c-m && v<d+m), cells = [];
      for (let i=0; i<W; i++) for (let j=0; j<C.d; j++) { const u = i+.5, v = -E+j+.5; if (!at2(holes,u,v,.3) && !at2(blocks,u,v,.1) && !(Math.abs(u-F.start[0])<1.4 && Math.abs(v-F.start[1])<1.1)) cells.push({ u, v, base:F.tile[(i+j)%2], safe:!sees(S,u,0,v) }); }
      const tiles = new T.InstancedMesh(new T.PlaneGeometry(.95,.95).rotateX(-PI/2),M(0xb4b4b4),cells.length), o = new T.Object3D(); cells.forEach((c,i) => { o.position.set(c.u,ground+.016,c.v); o.updateMatrix(); tiles.setMatrixAt(i,o.matrix); tiles.setColorAt(i,new T.Color(c.base)); }); tiles.receiveShadow = true; fine.add(tiles); S.tiles = { mesh:tiles, cells, mode:'' };
      plate.finish(); kit3.finish(); paper.finish(); round.finish();
      if (room) for (const q of [doll.g,...S.goods.map(q => q.q),...S.mice.map(q => q.g)]) q.traverse(m => { if (m.userData.ol) S.line.push({ m, o:q }); else if (m.castShadow) { m.castShadow = false; S.cast.push(m); } });
      return S;
    }
    // 外がわ（いま遊んでいる階だけ描かない）：ピンクの板の壁・白いまど・階のさかいの帯・前の柱。1階にはドアと日よけ。階ごとに分けて、上の階といっしょに持ち上がる。上の面は、上の階の下の面とぴったり合う
    function shell(S) {
      const { k } = S, roof = !S.F, g = S.shell = new T.Group(), q = boxes(G,g), lo = k ? -C.plate : 0, hi = roof ? -.05 : C.wall; g.name = 'doll-shell'; S.g.add(g); q.plain.color.setScalar(.76);
      const put = (list,u,y,v,w,h,d,color,s = true,tilt = 0) => { q.box(u,y,v,w,h,d,color,0,q.plain,s,tilt); if (far && !tilt) (list===hull && w*h*d<.5 ? trim : list).push([u,FH*k+y,v,w,h,d,color]); }, slab = (u0,u1,v0,v1,a,b,color,s) => put(color===shut ? trim : hull,(u0+u1)/2,(a+b)/2,(v0+v1)/2,u1-u0,b-a,v1-v0,color,s);
      slab(-.28,-.02,-E-.02,E-.25,lo,hi,0xf2a3b8); slab(W+.02,W+.28,-E-.02,E-.25,lo,hi,0xf2a3b8); slab(-.28,W+.28,-E-.3,-E-.02,lo,hi,0xf2a3b8);
      for (const [a,b] of [[-.5,-.02],[W+.02,W+.5]]) slab(a,b,E-.25,E+.2,lo,hi,cream);
      if (k) { const a = -.42, b = roof ? -.07 : -.02; slab(-.5,W+.5,E+.01,E+.17,a,b,cream); slab(-.36,W+.36,-E-.45,-E-.3,a,b,cream); for (const [u,w] of [[-.36,-.28],[W+.28,W+.36]]) slab(u,w,-E-.3,E-.25,a,b,cream); }
      if (roof) { for (let i=0; i<10; i++) slab(1+i*1.9-.45,1+i*1.9+.45,E+.17,E+.23,-.36,-.12,[pink,0xffd23c,0x7ac9b8][i%3],false); q.finish(); return; }
      // まど。東はまん中を よけて、はしごを通す。部屋に置いたとき、西は部屋の壁のすぐ前なので付けない
      for (const [a,b] of room ? [[W+.28,W+.4]] : [[-.4,-.28],[W+.28,W+.4]]) for (const v of [-6.5,-2.05,6.5]) { slab(a,b,v-1.35,v+1.35,.95,3.05,0xffffff); const m = a<0 ? a-.03 : b; slab(m,m+.03,v-1.1,v+1.1,1.2,2.8,0x8fcdea,false); for (const s of [-1,1]) slab(a,b,v+s*1.8-.35,v+s*1.8+.35,.95,3.05,shut); }
      // ガラスの さん
      const [a,b] = C.door; for (let i=1; i<6; i++) { const u = i*W/6; slab(u-.05,u+.05,E-.15,E-.03,!k && u>a-.3 && u<b+.3 ? 3.05 : C.rail+.03,C.wall-.02,cream,false); }
      if (!k) {   // ドア：白い わく・しまの日よけ・開いてガラスにそわせた戸・ランプ
        for (const u of [a-.1,b+.1]) slab(u-.14,u+.14,E-.2,E+.16,0,3,cream); slab(a-.24,b+.24,E-.22,E+.18,2.78,3.05,cream); const n = 7, w = (b-a+1)/n;
        for (let i=0; i<n; i++) { const u = a-.5+(i+.5)*w, c = i%2 ? 0xffffff : 0xe0465f; put(hull,u,3.02,E+.78,w,.09,1.3,c,true,.34); put(hull,u,2.66,E+1.38,w,.26,.07,c,false); }
        slab(a-3.05,a-.32,E+.03,E+.12,.04,2.72,0xd8506f); for (const [y0,y1,c] of [[.28,1.2,0xf08aa0],[1.45,2.46,0xffffff]]) slab(a-2.78,a-.59,E+.12,E+.15,y0,y1,c,false); slab(a-2.62,a-.75,E+.15,E+.17,1.6,2.31,0x9ed7f2,false); slab(a-1.74,a-1.63,E+.17,E+.19,1.6,2.31,0xffffff,false); slab(a-2.95,a-2.8,E+.15,E+.27,1.24,1.41,gold,false);
        for (const u of [a-.1,b+.1]) { slab(u-.16,u+.16,E+.17,E+.4,2.02,2.46,0xffe9a0,false); slab(u-.2,u+.2,E+.16,E+.44,2.46,2.56,gold,false); }
      }
      q.finish();
    }
    // 人形の目から、ペンペン（足もとの高さ y）の おなか か 頭が見えるか
    function sees(S, u, y, v) {
      const [du,dv] = S.F.doll;
      return [.75,1.35].some(up => !S.hides.some(([a,b,c,d,h]) => { let t0 = 0, t1 = 1; for (const [p,q,lo,hi] of [[du,u,a,b],[C.eye,y+up,0,h],[dv,v,c,d]]) { const e = q-p; if (Math.abs(e)<1e-6) { if (p<lo || p>hi) return false; continue; } const m = (lo-p)/e, n = (hi-p)/e; t0 = Math.max(t0,Math.min(m,n)); t1 = Math.min(t1,Math.max(m,n)); } return t0<t1; }));
    }
    const paintC = new T.Color(), yellow = new T.Color(0xffd84a), blue = new T.Color(0x6f9bea), white = new T.Color(0xffffff);
    function shine(S, mode) {   // play・warn（ちかちか）・look・glad
      const t = S.tiles; if (t.mode===mode) return; t.mode = mode;
      t.cells.forEach((c,i) => { paintC.set(c.base); if (mode==='glad') paintC.lerp(white,.35); else if (c.safe) paintC.lerp(blue,mode==='look' ? .92 : .74); else if (mode==='look') paintC.lerp(yellow,.92); else if (mode==='warn') paintC.lerp(yellow,.45); t.mesh.setColorAt(i,paintC); }); t.mesh.instanceColor.needsUpdate = true;
    }
    const storeys = [0,1,2,3].map(storey);
    function build(S, on) { if (!!S.on===on) return; if (on) S.on = S.cols.map(o => G.col.box(o)); else { for (const c of S.on) G.col.remove(c); S.on = null; } }
    if (far) { for (const q of [...hull,...trim,...deep]) farKit.box(...q,0,farKit.plain,true); farKit.finish(); farG.visible = false; }
    // k0 階から上を、まとめて動かす（底のまん中を軸に、roll でかたむける）
    function raise(k0, x = 0, y = 0, z = 0, roll = 0) { const s = Math.sin(roll), c = Math.cos(roll), H = storeys[k0].home; for (const S of storeys.slice(k0)) { const d = S.home.y-H.y; S.g.position.set(H.x+W/2-W/2*c-d*s+x,H.y-W/2*s+d*c+y,H.z+z); S.g.rotation.z = roll; } }

    // ----- 大きな手（この家で遊んでいる子）。right はペンペンをつまむ・left は階を持つ -----
    const right = kit.hand(1,1.15), left = kit.hand(-1,1.5), dirC = new T.Vector3(), tipP = new T.Vector3(), shoulder = new T.Vector3(); group.add(right.g,left.g); let away = [];
    // p：つまむ点・k：0 画面の外（上）→ 1 つまむ所。右手はカメラから見て右上・左手は左上からのびる
    function reach(H, p, k, roll = 0) {
      G.camera.getWorldDirection(dirC); const L = Math.hypot(dirC.x,dirC.z) || 1, fx = dirC.x/L, fz = dirC.z/L, rx = -fz*H.side, rz = fx*H.side, off = (1-k)*11;
      tipP.set(p.x+rx*off*.55,p.y+off,p.z+rz*off*.55); shoulder.set(tipP.x+rx*10*H.size+fx*2,tipP.y+15*H.size,tipP.z+rz*10*H.size+fz*2);
      H.g.visible = true; H.at = p; H.place(tipP,Math.atan2(-rx*.85+fx*.5,-rz*.85+fz*.5),.95,roll*H.side,shoulder);
    }
    function letGo(H, pose) { if (H.g.visible) away.push({ H, p:H.at.clone(), t:now, pose }); }
    function hideHands() { away = []; right.g.visible = left.g.visible = false; }
    // 音ぷ（オルゴールから上る）
    const noteGeo = paint([[ball(.13,8,6).scale(1.25,.9,.6),0x7a3fae,0,0,0],[cyl(.028,.028,.5,6),0x7a3fae,.14,.26,0],[cube(.2,.07,.05),0x7a3fae,.23,.49,0]]), notes = Array.from({ length:7 },() => { const m = part(G,group,'note',noteGeo,mat,0,0,0); m.visible = false; return { m, t:-9, a:0 }; });

    // ----- 進み方。ph：open 上の階を外すムービー・play 音楽・warn もうすぐ止まる・look 見ている・glad よろこぶ・over 時間切れ・trip 手で運ばれている・done 屋上 -----
    let live = false, now = G.clock, run = null, cur = 0, ph = 'play', t0 = 0, end = 0, beatAt = 0, beat = 0, trip = null, pop = null, from = 0, feint = false, still = null, wind = 0, ticks = 0;
    let shown = false, won = false, near = true, fine = true, thanks = 0;   // shown：ムービーを見せたか・won：終わったか（room）・near：くわしい形を描いているか・thanks：お礼の文字を出す時刻
    // 屋上の宝箱（room）。遊び終わるまで見えない・当たりもない
    const gift = room && (() => { const g = new T.Group(); g.name = 'doll-gift'; g.visible = false; group.add(g); const o = { ...room.gift, x:map.X(room.gift.u), z:map.Z(room.gift.v) }; let chest = null; return { get chest() { return chest; }, open() { g.visible = true; chest = buildChest(G,g,WORLD,o,Y0+FH*3); G.fx.sparks(new T.Vector3(o.x,Y0+FH*3+.8,o.z),0xffe27a,20,5); } }; })();
    const me = () => G.player, spot = (S,u,h,v) => new T.Vector3(map.X(u),S.y0+h,map.Z(v)), yawTo = (S,p) => Math.atan2(p.x-map.X(S.F.doll[0]),p.z-map.Z(S.F.doll[1])), face = S => { const [u,v] = S.F.start, [a,b] = S.F.doll; return Math.atan2(a-u,b-v); };
    const eyes = (S,open) => { S.doll.open.visible = open; S.doll.shut.visible = !open && !S.doll.lite; };
    const act = (S,to) => { const D = S.doll; if (D.to!==to) { D.was = D.to || to; D.to = to; D.t = now; } D.arm(D.was,D.to,smooth(clamp((now-D.t)/.22,0,1))); };
    // 描く重さ（room）：輪郭線は、いる高さの階の、近い物だけ（line m）。人形のくわしい形・影・ネズミは、遊んでいる階だけ
    function sharpen(k) {
      for (const S of storeys) { if (!S.F) continue; const on = S.k===k, full = live && S.k===cur, p = me().pos, u = p.x-map.X(0), v = p.z-map.Z(0); if (on || S.sharp) for (const { m, o } of S.line) m.visible = on && Math.hypot(o.position.x-u,o.position.z-v)<C.line; S.sharp = on; if (S.full===full) continue; S.full = full; for (const m of S.cast) m.castShadow = full; for (const m of S.mice) m.g.visible = full; S.doll.simple(!full); S.doll.lite = !full; eyes(S,full && (ph==='look' || ph==='over')); }
    }
    function view() {
      const film = !!trip && (trip.kind==='open' || trip.kind==='up'), top = !live || (trip && trip.kind==='open') || !!pop ? 3 : trip && trip.next ? cur+1 : cur; if (farG) farG.visible = !near;
      for (const S of storeys) { S.g.visible = near && S.k<=top; S.fine.visible = !live || (S.k>=cur && !(pop && S.k>cur)) || (S.k===1 && cur===2); S.shell.visible = !live || film || S.k!==cur; if (S.rim) S.rim.visible = live && !film && S.k===cur; }
    }
    function go(p) {
      ph = p; t0 = now; const S = storeys[cur], F = S.F;
      if (p==='play') { end = now+pick(F.play); beatAt = now; eyes(S,false); shine(S,'play'); }
      else if (p==='warn') { feint = rand()<F.feint; end = now+C.warn; beat = Math.ceil(beat); beatAt = now; from = S.doll.spin.rotation.y; }
      else if (p==='look') { end = now+pick(F.look); eyes(S,true); shine(S,'look'); G.fx.sfx('stare',{ pos:spot(S,F.doll[0],2,F.doll[1]) },1); still = me().pos.clone(); }
      else if (p==='glad') { end = now+1.7; eyes(S,false); shine(S,'glad'); meter(false); }
      else if (p==='over') { end = now+1.2; eyes(S,true); shine(S,'look'); meter(false); lose(); G.fx.sfx('stare',{ pos:spot(S,F.doll[0],2,F.doll[1]) },1); G.fx.toast('じかんぎれ！'); }
    }
    // ぜんまいの残りを、画面の上のゲージに出す（PenGame.meter。v12 から）
    function meter(on) { if (!G.meter) return; if (on) { const F = storeys[cur].F; G.meter.show({ name:'ぜんまい', get:() => wind/F.time, text:() => `あと ${Math.ceil(wind)}びょう`, warn:C.hurry/F.time }); } else G.meter.hide(); }
    function note(S, len) {
      const n = C.tune[beat++%C.tune.length]; beatAt += len; if (n<0) return; const [u,v] = S.F.doll; G.fx.sfx('box'+n,{ pos:spot(S,u,2,v) },1);
      const q = notes.reduce((a,b) => a.t<b.t ? a : b); q.t = now; q.a = beat*2.1; q.m.position.copy(spot(S,u+Math.sin(q.a)*.9,1.1,v+Math.cos(q.a)*.9)); q.from = q.m.position.y; q.m.visible = true;
    }
    function clear() {
      const was = live; if (live) { trip = null; if (G.carry.active) G.carry.drop(); if (G.cine.active) G.cine.end(); G.fx.quiet(false); meter(false); } live = false; trip = pop = null; hideHands(); for (const n of notes) n.m.visible = false; cur = 3;
      for (const S of storeys) { build(S,true); if (!S.F) continue; eyes(S,false); shine(S,'play'); for (const q of S.goods) { q.st = 0; q.q.visible = q.light.visible = true; q.q.position.set(q.u,q.h,q.v); q.m.position.set(0,1,0); } for (const m of Object.values(S.doll.worn)) m.visible = false; if (won) finished(S); }
      raise(1); if (was && !won) { pop = { t:now, down:true }; raise(1,0,9); } view();
    }
    function finished(S) { for (const q of S.goods) { q.st = 3; q.q.visible = false; } for (const m of Object.values(S.doll.worn)) m.visible = true; }
    // ムービー。shots は [カメラの始め, 終わり, 見る所, 秒]（u・高さ・v）。はじめられなければ（ほかのムービーの途中など）false
    const seat = ([u,y,v]) => ({ x:map.X(u), y:Y0+y, z:map.Z(v) });
    function film(S, shots, title) {
      const [u,v] = S.F ? S.F.doll : [W/2,-E]; if (!G.cine.start({ auto:false, face:seat([u,0,v]), onEnd:() => { if (trip) trip.skip = true; } })) return false;
      for (const [a,b,look,t] of shots) G.cine.shot({ from:seat(a), to:seat(b), look:seat(look), t }); if (title) G.cine.title(...title); return true;
    }
    function start() {
      clear(); pop = null; raise(1); live = true; now = G.clock; cur = 0; for (const S of storeys.slice(1)) build(S,false); run = { t:0, go:now, seen:0, look:0, fall:0, got:0, drop:0, bump:0, laps:[], rest:[], done:0 }; beat = 0; G.fx.quiet(true); const S = storeys[0], P = me();
      const D = seat([S.F.doll[0],1.9,S.F.doll[1]]), [a,b,c] = C.open;
      if (!shown && firstTime('doll') && film(S,[[[26.5,25,16.5],[25.5,24,15.5],[9.3,5.5,.5],b],[[9.4,3.5,.4],[6.6,2.8,-4.3],[S.F.doll[0],1.85,S.F.doll[1]],c-b]])) { shown = true; ph = 'open'; t0 = now; trip = { kind:'open', t0:now }; eyes(S,false); shine(S,'play'); view(); return; }
      shown = true; pop = { t:now }; enter(); view();
    }
    function enter() { const S = storeys[cur]; wind = S.F.time; ticks = C.hurry; go('play'); meter(true); G.fx.toast(S.F.tip); view(); }
    // 上の階を、両手で持ち上げて外す（初めて入った時）→ 人形を見せる
    function unveil(q, dt) {
      const t = q.skip ? 99 : now-q.t0, [a,b,c] = C.open, S = storeys[0], up = clamp((t-a)/(b-a),0,1), grab = span(t,0,a*.8);
      if (t<b) { raise(1,2.5*up*up,17*up*up,0,-.05*Math.sin(up*PI)); const N = storeys[3]; N.g.updateMatrixWorld(true); const hold = (H,u,v) => { H.pose('reach','pinch',span(t,a*.6,a)); reach(H,new T.Vector3(u,C.rail,v).applyMatrix4(N.g.matrixWorld),grab); }; hold(right,W-.1,-3); hold(left,3.5,E-.1); if (!q.pull && t>a) { q.pull = true; G.fx.sfx('throw',me(),1); G.fx.shake(.18); } }
      else if (!q.cut) { q.cut = true; hideHands(); raise(1); q.kind = 'show'; view(); if (!q.skip) G.cine.title('おにんぎょうの いえ','だるまさんが ころんだ',c-b); const P = me(), [u,v] = S.F.start; P.pos.copy(spot(S,u,.05,v)); P.yaw = face(S); beatAt = now; }
      if (q.cut && t<c-1.05) { act(S,'dance'); S.doll.spin.rotation.y += dt*4.2; while (now>=beatAt) note(S,S.F.beat); }
      else if (q.cut) {   // 音楽が止まって、目をあけて こちらを見る（遊び方の見本）
        const P = me(), want = yawTo(S,P.pos), D = S.doll; if (!q.eye) { q.eye = true; from = D.spin.rotation.y; eyes(S,true); shine(S,'look'); G.fx.sfx('stare',{ pos:spot(S,S.F.doll[0],2,S.F.doll[1]) },1); } act(S,'look'); let d = want-from; d = ((d%(2*PI))+2*PI)%(2*PI); D.spin.rotation.y = from+d*span(t,c-1.05,c-.75);
      }
      if (t>=c) { trip = null; if (G.cine.active) G.cine.end(); enter(); }
    }
    const holdAt = p => new T.Vector3(p.x,p.y+1.72,p.z);   // つまむ所（頭の上）
    function lift(kind) {   // 手がつまむ。back＝この階の始めへ・up＝次の階（または屋上）へ・out＝ドアの外へ
      const P = me(), S = storeys[cur], N = kind==='up' ? storeys[cur+1] : S, [u,v] = N.F ? N.F.start : [W/2,4], q = N.F ? kind==='out' ? 0 : face(N) : PI; if (!P.alive || !G.carry.take({ view:q })) return false;
      trip = { kind, t0:now, from:P.pos.clone(), yaw:P.yaw, to:kind==='out' ? new T.Vector3(map.X((C.door[0]+C.door[1])/2),Y0+.06,map.Z(E+3.4)) : spot(N,u,.06,v), face:q, next:false }; ph = 'trip'; away = [];
      if (kind==='up') { const y = FH*(cur+1); film(N,[[[27,y+13,24],[26,y+12.5,23.5],[11,y+1.5,2],C.hand.up[2]],[[26,y+12.5,23.5],[21.5,y+11,17.5],[lerp(10,u,.6),y+1,v*.6],C.hand.up[5]-C.hand.up[2]]]); view(); } return true;
    }
    // ダメージ。倒れることはない（残り 1 まで）。当たると つるしが外れるので、もう一度つるす
    function ouch(n, p = me().pos, kb = 0) { const P = me(), d = Math.min(n,P.hp-1), hung = trip && G.carry.active; if (d>0) G.enemy.area({ x:p.x, y:p.y, z:p.z },1,{ dmg:d, kb, ub:true }); if (hung && !G.carry.active) G.carry.take({ view:trip.face }); }
    const weak = () => me().hp<=C.hurt+1;
    function lose() { for (const q of storeys[cur].goods) if (q.st===1) { q.st = 4; q.t = now; q.a = q.q.position.clone(); run.drop++; } }
    function caught() { run.seen++; lose(); G.fx.sfx('mikiri',me(),1); G.fx.shake(.2); const out = weak(); G.fx.toast(out ? 'みつかった！ もう ふらふらだ…' : run.seen===1 ? 'みつかった！ おにんぎょうは うごいちゃ だめ' : 'みつかった！'); if (!lift(out ? 'out' : 'back')) { if (out) expel(); else { ouch(C.hurt); home(); } } }
    function home() { const S = storeys[cur], P = me(), [u,v] = S.F.start; P.pos.copy(spot(S,u,.3,v)); P.vy = 0; P.kb.set(0,0,0); P.yaw = face(S); go('play'); }
    // つまみ出された（時間切れ・体力がない）：上の階がもどって、次は1階から
    function expel() { const P = me(), [a,b] = C.door; P.pos.set(map.X((a+b)/2),Y0+.06,map.Z(E+3.4)); P.vy = 0; P.kb.set(0,0,0); clear(); G.fx.toast('つまみだされた！ 1かいから もういちど'); }
    function travel(q) {
      const P = me(), up = q.kind==='up', T5 = C.hand[q.kind], [a,b,c,d,e,f] = T5, t = q.skip ? 99 : now-q.t0;
      if (!P.alive || (!G.carry.active && !q.free)) { hideHands(); trip = null; if (G.cine.active) G.cine.end(); if (P.alive) { if (up) arrive(); else if (q.kind==='out') expel(); else home(); } return; }
      const N = up ? storeys[cur+1] : null, high = up ? N.y0+5 : q.kind==='out' ? storeys[cur].y0+C.wall+1.4 : q.from.y+2.7, side = up ? spot(N,17,5,E+4.5) : q.from.clone().setY(high), kUp = span(t,a,b), kGo = span(t,c,d), kDn = span(t,d,e), p = q.from.clone();
      // つまむ → 持ち上げる（up は家の前へよける）→ 運ぶ → おろす
      p.y = lerp(p.y,high,up ? Math.min(1,kUp*1.6) : kUp); if (up) { const k = span(t,a+.12,b+.1); p.x = lerp(p.x,side.x,k); p.z = lerp(p.z,side.z,k); } const over = q.to.y+(up ? 3 : q.kind==='out' ? 7 : 2.7); if (kGo) { p.x = lerp(up ? side.x : q.from.x,q.to.x,kGo); p.z = lerp(up ? side.z : q.from.z,q.to.z,kGo); p.y = lerp(high,q.kind==='out' ? Math.max(high,over)*(1-kGo)+over*kGo : over,kGo); } p.y = lerp(p.y,q.to.y,kDn);
      // ふりまわす：カメラから見て左右に。さいごの ひとふりでダメージ
      let sway = 0; if (!up && t>b && t<c+.12) { const k = (t-b)/(c-b), s = Math.sin(k*PI*5)*Math.sin(Math.min(1,k)*PI*.9); G.camera.getWorldDirection(dirC); const L = Math.hypot(dirC.x,dirC.z) || 1; sway = s; p.x += -dirC.z/L*s*1.1; p.z += dirC.x/L*s*1.1; p.y += Math.abs(s)*.35; if (Math.floor(k*5)!==q.beat && k<1) { q.beat = Math.floor(k*5); G.fx.sfx('throw',P,.5); } if (q.kind==='back' && !q.hit && k>.85) { q.hit = true; ouch(C.hurt); } }
      if (!q.free) { const swing = Math.sin(now*6)*.12*(1-kDn); G.carry.set({ x:p.x, y:p.y, z:p.z, yaw:q.yaw+Math.atan2(Math.sin(q.face-q.yaw),Math.cos(q.face-q.yaw))*kGo, ax:swing+sway*.5*(dirC.x>0 ? 1 : -1)*Math.abs(dirC.x), az:swing*.7+sway*.7*(-dirC.z), view:q.face }); }
      right.pose(t<a ? 'open' : 'pinch',t<a ? 'pinch' : t>e ? 'reach' : 'pinch',t<a ? span(t,a*.45,a) : span(t,e,f)); reach(right,holdAt(q.free ? q.to : p),t<a ? span(t,0,a*.9) : 1-span(t,e+.06,f)*.12,sway*.35);
      if (up) {   // 左手が次の階を上から積む
        const s0 = b-.25; if (!q.next && t>s0) { q.next = true; view(); G.fx.sfx('throw',P,.7); }
        if (q.next && !N.on) { const k = clamp((t-s0)/(c-s0),0,1), y = 14*(1-k*k*(1.6-.6*k)); raise(cur+1,0,y,0,.04*(1-k)); N.g.updateMatrixWorld(true); left.pose('pinch'); reach(left,new T.Vector3(3.5,N.F ? C.wall : C.rail,E-.1).applyMatrix4(N.g.matrixWorld),1); if (k===1) { raise(cur+1); build(N,true); letGo(left,'pinch'); thud(cur+1); } }
      }
      if (t>=e && !q.free) { q.free = true; P.yaw = q.face; G.carry.drop({}); }
      if (t>=f) { letGo(right,'reach'); trip = null; if (G.cine.active) G.cine.end(); if (up) arrive(); else if (q.kind==='out') expel(); else go('play'); }
    }
    function thud(k) { const y = storeys[k].y0; G.fx.sfx('bash',me(),1); G.fx.shake(.22); for (const [u,v] of [[0,E],[W,E],[W/2,E],[W,0],[W,-E]]) G.fx.puff({ x:map.X(u), y:y-.1, z:map.Z(v) },0xfff3e6,6); }
    function arrive() {
      const L = run.laps; L.push(+(now-run.go-L.reduce((a,b) => a+b,0)).toFixed(1)); run.rest.push(+wind.toFixed(1)); raise(1); build(storeys[cur+1],true); cur++;
      if (cur===3) { run.done = now; ph = 'done'; if (room) { won = true; clear(); thanks = now+6; gift.open(); } else { G.fx.quiet(false); view(); } G.fx.jingle('win'); G.fx.sfx('chest',me(),1); G.fx.sparks(me().pos.clone().setY(me().pos.y+1.5),0xffe27a,26,6); } else enter();
    }
    const bye = () => `おめかし かんりょう！ ${(run.done-run.go).toFixed(1)}びょう・みつかった ${run.seen}かい`;
    // 遊んでいない間（room）：近くにいると人形がおどる（音は出さない。BGM と重なるため）。ドアから中へ入ると始まる
    function idle(p, dt) {
      const P = me(), u = p.x-map.X(0), v = p.z-map.Z(0), h = p.y-Y0, d = Math.hypot(Math.max(0,-u,u-W),Math.max(0,v-E,-E-v)); if (won && P.ground) gift.chest.check(p);
      if (near && h<FH*3) for (const S of storeys) if (S.F) { S.doll.spin.rotation.y += dt*(won ? 5 : 1.8); S.doll.spin.position.y = .7+(won ? Math.abs(Math.sin(now*6+S.k))*.12 : 0); S.doll.key.rotation.x += dt*2; act(S,'dance'); if (S.k===1) scurry(S,dt); }
      if (now<thanks) return bye(); if (!P.alive) return ''; if (won) return d && d<room.hint && h<2 ? 'つくえの よこの はしごで おくじょうへ もどれる' : '';
      if (!d && v<E-.5 && h<FH-.4 && P.ground && !G.carry.active && !G.cine.active) { start(); return ''; }
      return v>E && d<room.hint && h<2 ? 'おにんぎょうの いえに ドアから はいってみよう' : '';
    }
    function scurry(S, dt) { for (const m of S.mice) { m.s += dt*3.1*m.dir; const q = m.L.at(m.s); m.u = q.u; m.v = q.v; m.g.position.set(q.u,(S.k ? 0 : .02)+Math.abs(Math.sin(now*17+m.dir))*.045,q.v); m.g.rotation.set(0,q.yaw+(m.dir<0 ? PI : 0),Math.sin(now*17)*.04); m.key.rotation.y += dt*9; } }
    const REST = new Set(['idle','guard','stun','dead']);
    function update(p) {
      const dt = Math.min(.05,Math.max(0,G.clock-now)); now = G.clock; const P = me();
      for (const n of notes) if (n.m.visible) { const k = (now-n.t)/1.3; if (k>1) { n.m.visible = false; continue; } n.m.position.y = n.from+k*2.1; n.m.rotation.y = n.a+k*2; n.m.scale.setScalar(Math.min(1,k*6)*(k>.7 ? (1-k)/.3 : 1)*1.5+.001); }
      for (const a of away) { const k = clamp((now-a.t)/.45,0,1); a.H.pose(a.pose,'open',k); reach(a.H,a.p,1-k*k); if (k===1) a.H.g.visible = false; } away = away.filter(a => a.H.g.visible);
      // 2回目からは、上の階がすばやく上がる。終わると、もどってくる
      if (pop) { const k = clamp((now-pop.t)/(pop.down ? .32 : .5),0,1), off = pop.down; raise(1,0,off ? 9*(1-k*k) : 18*k*k); if (k===1) { pop = null; raise(1); view(); if (off && Math.hypot(p.x-at.x,p.z-at.z)<30) thud(1); } }
      if (!live) return room ? idle(p,dt) : '';
      if (!P.alive) { if (trip) { trip = null; hideHands(); } return ''; }
      if (ph==='done') { if (p.y<Y0+8) clear(); return bye(); }
      run.t = now-run.go; const S = storeys[cur], F = S.F, D = S.doll; scurry(S,dt);
      for (const q of S.goods) if (q.light.visible) q.light.userData.star.rotation.y = now*1.6;
      if (trip) {
        const q = trip; if (q.kind==='open' || q.kind==='show') { unveil(q,dt); return ''; }
        if (q.kind==='back') { wind = Math.max(.01,wind-dt); D.spin.rotation.y = yawTo(S,p); } act(S,q.kind==='up' ? 'glad' : q.kind==='out' ? 'hip' : now-q.t0<C.hand.back[2] ? 'point' : 'hip'); goods(S,p,dt); travel(q); return ph==='trip' ? q.kind==='up' ? 'つぎの かいへ！' : q.kind==='out' ? 'つまみだされる！' : 'もういちど！' : '';
      }
      const u = p.x-map.X(0), v = p.z-map.Z(0), h = p.y-S.y0, off = room ? 1.6 : 6;
      if (cur ? h<-1.3 : (h>-1 && (v>E+off || v<-E-off || u<-off || u>W+off))) {
        if (!cur) { clear(); return ''; } run.fall++; lose(); G.fx.puff(p,0xffffff,12); G.fx.sfx('equip',P); if (weak()) { expel(); return ''; } G.fx.toast('おっと！ おちちゃった'); home(); ouch(C.hurt);
      }
      goods(S,p,dt); if (ph!=='glad' && ph!=='over' && (wind -= dt)<=0) { wind = 0; go('over'); } if (ph!=='glad' && wind>0 && wind<ticks) { ticks = Math.ceil(wind)-1; G.fx.sfx('tick',P,.9); }
      D.key.rotation.x += dt*(ph==='play' || ph==='glad' ? 2+3.5*wind/F.time : ph==='warn' ? 1.5 : 0); const want = yawTo(S,p), pace = wind<C.hurry && ph!=='glad' ? .72 : 1, rest = S.goods.some(q => q.st!==3);
      // ネズミ：音楽の間に当たると、ころんで少しダメージ。人形が見ている所で当たると、動いたことになって見つかる
      for (const m of S.mice) if (ph!=='glad' && ph!=='over' && now-m.hit>1.3 && h>-.3 && h<.52 && Math.hypot(m.u-u,m.v-v)<.75 && P.state!=='dodge') { m.hit = now; run.bump++; if (ph==='look' && now-t0>C.grace && sees(S,u,Math.max(0,h),v)) { caught(); return 'みつかった！'; } ouch(C.bump,spot(S,m.u,.1,m.v),7); G.fx.toast('ネズミに ぶつかった！'); }
      if (ph==='play') { act(S,'dance'); D.spin.rotation.y += dt*4.2/pace; D.spin.position.y = .7+Math.abs(Math.sin(now*6))*.05; D.head.rotation.y = 0; while (now>=beatAt) note(S,F.beat*pace); if (now>end && rest) go('warn'); }
      else if (ph==='warn') {
        act(S,feint ? 'dance' : 'look'); const k = clamp((now-t0)/C.warn,0,1); let d = want-from; d = ((d%(2*PI))+2*PI)%(2*PI); if (d<PI*.6) d += 2*PI; D.spin.rotation.y = from+d*(1-(1-k)*(1-k)); D.spin.position.y = .7; while (now>=beatAt) note(S,.24+.12*(beat%3)); shine(S,Math.floor(k*5)%2 ? 'play' : 'warn');
        if (k===1) go(feint ? 'play' : 'look');
      }
      else if (ph==='look') {
        act(S,'look'); D.spin.rotation.y = want; if (now-t0>C.grace && dt>0) { const sp = Math.hypot(p.x-still.x,p.z-still.z)/dt, vy = Math.abs(p.y-still.y)/dt; if ((sp>C.slow || vy>C.slow || !REST.has(P.state)) && P.state!=='stun' && sees(S,u,Math.max(0,h),v)) { caught(); return 'みつかった！'; } }
        still.copy(p); if (now>end) { run.look++; G.fx.sfx('tick',P,.8); go('play'); }
      }
      else if (ph==='glad') { act(S,'glad'); D.spin.rotation.y += dt*9; D.spin.position.y = .7+Math.abs(Math.sin(now*9))*.22; while (now>=beatAt) note(S,.12); if (now>end && P.ground && !lift('up')) arrive(); }
      else if (ph==='over') { act(S,'hip'); D.spin.rotation.y = want; if (now>end && !lift('out')) expel(); }
      const got = S.goods.filter(q => q.st===3).length, held = S.goods.some(q => q.st===1), count = `${F.name}：おめかし ${got}/${S.goods.length}`;
      return ph==='glad' ? 'おめかし できた！ ありがとう！' : ph==='over' ? 'じかんぎれ！' : ph==='look' ? 'うごくな！（青い ゆかは 見られない）' : ph==='warn' ? 'とまれ！' : `${count}　${held ? 'おにんぎょうに とどけよう' : 'ひかる どうぐを ひろおう'}`;
    }
    // 道具：近づくとひろって頭の上に持つ（いくつでも）→ 人形のそばへ運ぶと、飛んでいって着く。st：0 落ちている・1 持っている・2 人形へ・3 着けた・4 元の場所へもどる
    function goods(S, p, dt) {
      const P = me(), F = S.F, D = S.doll, u = p.x-map.X(0), v = p.z-map.Z(0), h = p.y-S.y0, near = Math.hypot(F.doll[0]-u,F.doll[1]-v)<C.give, free = ph==='play' || ph==='warn' || ph==='look';
      for (const q of S.goods) {
        const m = q.q.position, k = clamp((now-q.t)/(q.st===4 ? .6 : .7),0,1), e = smooth(k); if (q.st!==3) q.m.rotation.y += dt*(q.st===2 ? 9 : 2); q.m.scale.setScalar(q.st===1 ? lerp(1.55,.85,e) : q.st===2 ? .95 : 1.55);
        const fly = (x,y,z,up) => m.set(lerp(q.a.x,x,e),lerp(q.a.y,y,e)+Math.sin(k*PI)*up,lerp(q.a.z,z,e));
        if (q.st===0) { q.m.position.y = 1+Math.sin(now*3+q.u)*.1; if (free && Math.hypot(q.u-u,q.v-v)<C.reach && Math.abs(q.h-h)<1.4) { q.st = 1; q.t = now; q.light.visible = false; q.a = m.clone(); G.fx.sfx('chest',P,.9); G.fx.sparks(spot(S,q.u,q.h+1,q.v),0xffe27a,14,4); G.fx.toast(q.name+'！ おにんぎょうに とどけよう'); } }
        else if (q.st===1) { const mine = S.goods.filter(o => o.st===1), a = now*1.6+mine.indexOf(q)*2*PI/mine.length, w = mine.length>1 ? .55 : 0; fly(u+Math.sin(a)*w,h+1.15,v+Math.cos(a)*w,0); if (free && near && k===1) { q.st = 2; q.t = now; q.a = m.clone(); G.fx.sfx('throw',P,.7); } }
        else if (q.st===2) { fly(F.doll[0],1.6,F.doll[1],1.4); if (k===1) { q.st = 3; q.q.visible = false; D.worn[q.kind].visible = true; run.got++; G.fx.sfx('potion',P,.9); G.fx.sparks(spot(S,F.doll[0],2.8,F.doll[1]),0xffc0da,16,4); if (S.goods.every(g => g.st===3)) go('glad'); } }
        else if (q.st===4) { fly(q.u,q.h,q.v,2); if (k===1) { q.st = 0; q.light.visible = true; } }
      }
    }
    clear();
    const E0 = C.floors[0].start; return { group, start, update, clear, quit() { if (live) clear(); }, entry:{ x:map.X(E0[0]), y:Y0+.05, z:map.Z(E0[1]), yaw:face(storeys[0]) }, map, storeys, sees, hand:right.g, get trip() { return trip; }, get mice() { return live && storeys[cur].mice || []; }, get phase() { return ph; }, get left() { return end-now; }, get since() { return now-t0; }, get cur() { return cur; }, get stats() { return run; }, get live() { return live; }, get won() { return won; }, get fine() { return fine; }, get wind() { return wind; }, set wind(s) { wind = s; }, set shown(on) { shown = on; }, gift,
      show(p, reach) {
        // くわしい形は、遊んでいる間・中にいるとき・近くて前の口が見える所（カメラはペンペンから約10m まで）にいるときだけ
        const sx = Math.max(0,Math.abs(p.x-at.x)-W/2), sz = Math.max(0,Math.abs(p.z-at.z)-E), d = Math.hypot(sx,sz);
        const open = p.z+10.2-at.z-E > sx*.2, on = live || !!pop || (!d && p.y<Y0+FH*3-.3) || (open && d<room.detail);
        group.visible = d<=reach; fine = group.visible && d<room.trim; farG.children[0].count = hull.length+(open || fine ? trim.length : 0)+(open ? deep.length : 0);
        if (on!==near) { near = on; view(); } sharpen(live ? trip && trip.next ? -1 : cur : near && d<room.sharp ? Math.floor((p.y-Y0+.5)/FH) : -1);
      } };
  }

  function init(G) {
    G.solo.register({
      duel: [['king','キングだけ'],['beast','ホッチキスじゅうだけ']].map(([id,name]) => ({ id, name, start:() => G.solo.start(makeRun(id)) })),   // ためしの部屋の帯に出る「ボスだけ ためす」
      card(el) {
        el.innerHTML = '<p>つくえの上の ダンボール兵を ぜんぶたおそう！</p>' +
          '<button class="mb blue" id="solo-go"><span>しゅっぱつ<small>子供部屋のダンジョン</small></span></button>' +
          '<p id="msg" role="status"></p>';
        el.querySelector('#solo-go').onclick = () => G.solo.start(makeRun());
      },
    });
  }
  // ためしの部屋（trial.js）で、番人の動く見本を出す口。形は1回だけ作り、spawn で何度でも出しなおす。
  window.PenGuard = {
    taisho(G) {
      const maps = [], model = makeTaisho(G,(...a) => { const t = G.util.canvasTex(...a); maps.push(t); return t; }), tex = (...a) => { const t = G.util.canvasTex(...a); maps.push(t); return t; };
      const soldier = makeDanboru(G,tex,enemyPrints(tex)); soldier.visible = false; G.solo.root.add(soldier);
      return { model, spawn:o => addTaisho(G,model,{ soldier, ...o }), dispose() { for (const t of maps) t.dispose(); } };
    },
    drummer: G => ({ model:makeDrummer(G) }),
    // けしごむ砲兵長（塔のてっぺんの番人）
    hocho(G) {
      const maps = [], tex = (...a) => { const t = G.util.canvasTex(...a); maps.push(t); return t; }, skin = marbleSkin(G,tex);
      const model = makeHocho(G,skin); return { model, skin, spawn:o => addHocho(G,model,skin,o), dispose() { for (const t of maps) t.dispose(); } };
    },
    // ビー玉の塔の見本（区間1）。at はまん中の x・z
    marble(G, at) {
      const maps = [], tex = (...a) => { const t = G.util.canvasTex(...a); maps.push(t); return t; };
      const soldier = makeDanboru(G,tex,enemyPrints(tex)), captain = makeKeshigomu(G,tex); soldier.visible = captain.visible = false; G.solo.root.add(soldier,captain);
      return Object.assign(buildMarbleRun(G,at,{ soldier, captain, tex, rand:random(0xb1da) }),{ dispose() { for (const t of maps) t.dispose(); } });
    },
    // 区間2「クレーンゲーム」の見本
    crane(G, at) {
      const maps = [], tex = (...a) => { const t = G.util.canvasTex(...a); maps.push(t); return t; }, soldier = makeDanboru(G,tex,enemyPrints(tex)); soldier.visible = false; G.solo.root.add(soldier);
      return Object.assign(buildCrane(G,at,{ soldier, tex, rand:random(0xc4a2) }),{ dispose() { for (const t of maps) t.dispose(); } });
    },
    // ドールハウスの見本
    doll(G, at) {
      return Object.assign(buildDollhouse(G,at,{ rand:random(0xd011) }),{ dispose() {} });
    },
    // 区間3「はぐるま」の見本
    cogs(G, at) {
      const maps = [], tex = (...a) => { const t = G.util.canvasTex(...a); maps.push(t); return t; }, soldier = makeDanboru(G,tex,enemyPrints(tex)); soldier.visible = false; G.solo.root.add(soldier);
      return Object.assign(buildCogs(G,at,{ soldier, tex, rand:random(0x6ea2) }),{ dispose() { for (const t of maps) t.dispose(); } });
    },
  };
  if (window.PenGame) init(window.PenGame);
  else addEventListener('penpen-ready', function () { init(window.PenGame); }, { once: true });
})();
