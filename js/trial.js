// ためしの部屋（Claude のファイル。2026-12-19 作者「試してない仕掛けを試せる所がほしい」）
// 地形の動き（はしご・お腹で滑る・はね台・よじ登り・ほふく）を一列に並べた部屋。ホームの「ひとりで」のカードの下のボタンから入る。
// 道の右の広場（2026-12-19）：乗って動く床（G.col.mover。リフト・列車）と道にそった滑り台（G.col.slider。らせんスライダー）
// 本体とは window.PenGame（1人用の接続口）だけでつながる。GPT の solo.js とは別（どちらかがこわれても、もう片方は動く）
(function () {
  'use strict';
  const LANE = 2.6, END = 52;   // 道の半分の幅・おわりの z（ここまで来たら始めに戻る）
  const CINE = { x: -1.8, z: 2.4, r: .8 };   // ムービーの台（スタートの右わき。乗るとムービー。道のまん中は通らない）
  // 乗って動く床とらせんスライダー（2026-12-19。道の右の広場）：リフトで塔へ上がって、らせんスライダーで下りる。その先に列車
  const TOWER = { x: 7.5, z: 8, w: 4, h: 6 }, LIFT = { x: 7.5, z: 4.85, w: 2.2, top: 5.7, wait: 1.5, move: 2.5 };
  const SPIRAL = { x: 10.7, z: 14.6, r: 3.2, turns: 2 }, TRAIN = { x: 11, z: 32, rx: 5.5, rz: 7, cars: 3, gap: 2.5, v: 2.4 };
  // 高い らせんスライダー（2026-12-20。6c の前に周の数を決める）：高さ 30m・半径 6.5m を 1.5／2／3／4 周。道の左の広場。
  // 台に乗ると、その周の数で作りなおして滑り台の入口へワープ（ためしの部屋だけ。コースではリフトで上がる）。出口はどの周でも -x へ（道から離れる向き）
  // 2026-12-20 作者が試して「3周がいい」・「幅を広くして左右に少し動けると いい」「少し透明にすると景色が見られる」「最初だけ引っかかる」
  //   → 幅 2.2 → 3・半透明（opacity）・入口を らせんの接線の向きの まっすぐ（lead）にした（前は まん中の塔の上から出て すぐ直角に曲がり、そこで止まっていた。塔の上に柵もなかった）
  const BIG = { x: -13, z: 20, r: 6.5, h: 30, w: 3, lead: 3, opacity: .55, opts: [1.5, 2, 3, 4], first: 3, padZ: 4, padX: [-7, -10, -13, -16], pr: .8 };
  const BOSS = { x: 1.8, z: 2.4, r: .8, bx: 0, bz: -20, k: 3 };   // ボスの台（スタートの左わき）と、ためしのボスの出る所（スタートのうしろ）・大きさ（k 倍。3 で高さ 約10m＝大ボスと同じ）
  // タンスの番人「ダンボール大将」の動く見本（2026-12-28）。台に乗ると、左うしろの広場（タンスの上と同じくらいの広さ）へワープして始まる。奥に壁
  const GUARD = { x: -4.4, z: 2.4, r: .8, area: { x: -14, z: -16, w: 18, d: 24 }, from: 7, at: -6 };
  // ビー玉の塔・区間1「ビー玉の坂」の動く見本（2026-12-28。形と動きは js/solo.js の buildMarbleRun）。スタートのいちばん左の青い台に乗ると、+x の奥の塔の入口へワープして始まる
  const MARBLE = { x: 4.4, z: 2.4, r: .8, at: { x: 38, z: 18 } };
  // 区間2「クレーンゲーム」の動く見本（2026-12-28。js/solo.js の buildCrane）。ビー玉の台の左のピンクの台。-x の奥の、高いらせんの向こう
  const CRANE = { x: 7, z: 2.4, r: .8, at: { x: -38, y: .06, z: 18 } };
  // 区間3「はぐるま」の動く見本（2026-12-28。js/solo.js の buildCogs）。クレーンの台の左の緑の台。ビー玉の坂の向こう（+z）
  const COGS = { x: 9.6, z: 2.4, r: .8, at: { x: 38, y: .06, z: 56 } };
  // ドールハウスの動く見本（2026-12-28。js/solo.js の buildDollhouse）。砲兵長の台の左のオレンジの台。クレーンゲームの向こう（+z）
  const DOLL = { x: 14.8, z: 2.4, r: .8, at: { x: -38, y: .06, z: 56 } };
  // 塔の番人「けしごむ砲兵長」の動く見本（2026-12-28。js/solo.js の addHocho）。はぐるまの台の左の紫の台。ふちに低い柵のある 18m四方（塔の てっぺんと同じ広さ）
  const HOCHO = { x: 12.2, z: 2.4, r: .8, at: { x: 26, z: -18 }, half: 9, rail: 1.15 };
  // 看板：道の上に出す字の板（-z から来る自分の方を向く）。x 横の位置・k 大きさ（1 で 3.2×0.8）
  function sign(G, text, z, y, x = 0, k = 1) {
    const U = G.util, THREE = G.THREE;
    const tex = U.canvasTex(512, 128, (c, w, h) => {
      c.fillStyle = '#2f4a3a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f5e6b8'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = '#fff4d0'; let fs = 60; do c.font = `bold ${fs}px sans-serif`; while (c.measureText(text).width > w - 48 && (fs -= 4) > 20);   // 長い字は小さくして板に収める
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 4);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2 * k, .8 * k), new THREE.MeshBasicMaterial({ map: tex }));
    m.rotation.y = Math.PI; m.position.set(x, y, z); G.solo.root.add(m);
  }
  function build(G) {
    const C = G.col, U = G.util, THREE = G.THREE, root = G.solo.root;
    const wood = U.M(0xb98a5a), floor = U.M(0xc99b6b), wall = U.M(0x8f6a45), ruler = U.M(0xf2c94c), pad = U.M(0x4f9fd0), crate = U.M(0xc49a62);
    const box = (o, m) => { U.add(new THREE.Mesh(U.BX(o.w, o.h - (o.y0 || 0), o.d), m), o.x, (o.h + (o.y0 || 0)) / 2, o.z, root); return C.box(o); };
    U.add(new THREE.Mesh(U.BX(104, .1, 104), floor), 2, -.05, 20, root);   // ボスのためにうしろへのばした（z -32〜72。奥は はぐるまのため）・-x は高いらせんとクレーンゲームのために x -50 まで・+x はビー玉の塔のために x 54 まで                                   // 床（見た目だけ。当たりは高さ 0）
    box({ x: -(LANE + .3), z: 41, w: .6, d: 22, h: 1.1 }, wall);            // 道の両わきの低い壁。左はスタートから z 30 まで開けて、高いらせんの広場へ出られる
    box({ x: LANE + .3, z: 32, w: .6, d: 40, h: 1.1 }, wall);               // 右はスタートの近くを開けて、広場（リフト・スライダー・列車）へ出られる
    // 1 はしご → 滑り台（定規の坂。お腹で滑る）
    sign(G, 'はしご → すべり台', 5.97, 3.2, -1.25, .47);   // 箱の面の はしごの左（道の上に出すと、登る間カメラの前にかぶる）
    box({ x: 0, z: 8, w: 4, d: 4, h: 4 }, wood);
    C.ladder({ x: 0, z: 5.9, w: 1, yaw: 0, h: 4 });
    for (const s of [-1, 1]) U.add(new THREE.Mesh(U.BX(.08, 4, .08), wall), s * .45, 2, 5.85, root);
    for (let y = .4; y < 4; y += .45) U.add(new THREE.Mesh(U.BX(.9, .06, .06), wall), 0, y, 5.85, root);
    const a = Math.atan2(4, 10), r = U.add(new THREE.Mesh(U.BX(3.2, .3, Math.hypot(4, 10)), ruler), 0, 2 - .15 * Math.cos(a), 15 - .15 * Math.sin(a), root);
    r.rotation.x = a;
    C.ramp({ x: 0, z: 15, w: 3.2, d: 10, h: 4, h1: 0, thick: .3, slide: true });
    // 2 はね台
    sign(G, 'はね台', 25, 2.6);
    box({ x: 0, z: 28, w: 3, d: 3, h: .35, bounce: 15 }, pad);   // 歩いて乗れる高さ（0.4 まで）
    // 3 よじ登り（縁に向かって歩く）→ 向こうへ降りる
    sign(G, 'よじ登り', 31.5, 3.6);
    box({ x: 0, z: 35, w: 4, d: 4, h: 2.6, ledge: true }, crate);
    // 4 ほふく（低い隙間）
    sign(G, 'ほふく', 42.97, 1.2, 0, .45);   // 天井の板の前の面（道の上に出すと、ほふくの間カメラの前にかぶる）
    box({ x: 0, z: 45, w: LANE * 2, d: 4, y0: 1, h: 1.4 }, wood);
    sign(G, 'おわり（始めにもどる）', END - 1, 1.8);
    // 5 ムービー（ボス戦の紹介ムービーの窓口 G.cine を試す台。2026-12-19）
    U.add(new THREE.Mesh(new THREE.CylinderGeometry(CINE.r, CINE.r, .06, 24), U.M(0xe8b030)), CINE.x, .03, CINE.z, root);
    sign(G, 'ムービー', CINE.z + 1.1, .7, CINE.x, .4);
    // 6 ボス（画面の上のボスの体力の棒 G.boss を試す台。2026-12-19）：乗ると、うしろに大きな箱のボスが出て、紹介ムービーのあと体力の棒が出る
    U.add(new THREE.Mesh(new THREE.CylinderGeometry(BOSS.r, BOSS.r, .06, 24), U.M(0xd04a3a)), BOSS.x, .03, BOSS.z, root);
    sign(G, 'ボス', BOSS.z + 1.1, .7, BOSS.x, .4);
    guardMake(G);
    marbleMake(G); craneMake(G); cogsMake(G); dollMake(G); hochoMake(G);
    moving(G);
    big(G);
  }
  // 9 番人の見本：床に色をぬった広場と、奥の壁（突進がぶつかる）。形は js/solo.js（window.PenGuard）が作る
  let guard = null, foe = null;
  function guardMake(G) {
    guard = foe = null; if (!window.PenGuard) return;
    const U = G.util, THREE = G.THREE, root = G.solo.root, A = GUARD.area;
    U.add(new THREE.Mesh(U.BX(A.w, .04, A.d), U.M(0x9c5a34)), A.x, .02, A.z, root);
    const m = U.add(new THREE.Mesh(U.BX(A.w, 2.6, 1), U.M(0x83472a)), A.x, 1.3, A.z - A.d / 2 - .5, root); m.receiveShadow = true;
    G.col.box({ x: A.x, z: A.z - A.d / 2 - .5, w: A.w, d: 1, h: 2.6 });
    U.add(new THREE.Mesh(new THREE.CylinderGeometry(GUARD.r, GUARD.r, .06, 24), U.M(0x2f8a63)), GUARD.x, .03, GUARD.z, root);
    sign(G, '大将', GUARD.z + 1.1, .7, GUARD.x, .4);
    guard = window.PenGuard.taisho(G); guard.model.visible = false; root.add(guard.model);
  }
  const inGuard = (p, m) => Math.abs(p.x - GUARD.area.x) < GUARD.area.w / 2 + m && Math.abs(p.z - GUARD.area.z) < GUARD.area.d / 2 + m;
  function guardTick(G, run) {
    const P = G.player; if (!guard) return;
    const d = Math.hypot(P.pos.x - GUARD.x, P.pos.z - GUARD.z);
    if (d > GUARD.r + .7) run.guardOk = true;
    else if (d < GUARD.r && run.guardOk && P.ground) {
      run.guardOk = false; if (foe) { foe.data.clear(); foe.remove(); }
      const A = GUARD.area; P.pos.set(A.x, 0, A.z + GUARD.from); P.vy = 0; if (P.vel) P.vel.set(0, 0, 0); P.yaw = Math.PI; if (G.heal) G.heal(999);
      foe = guard.spawn({ x: A.x, z: A.z + GUARD.at, yaw: 0 });
    }
    if (foe && foe.alive && !inGuard(P.pos, 8)) { foe.data.clear(); foe.remove(); foe = null; }   // 広場をはなれたら、しまう
    if (foe && inGuard(P.pos, 8)) G.solo.top = foe.alive ? 'こうげきを よけて うしろを たたこう' : 'たおした！（台に もう一度 乗ると また 出る）';
  }
  // 10 ビー玉の坂の見本。倒れても回が終わらないように、始めるたびに満タンにする
  let marble = null;
  function marbleMake(G) {
    marble = null; if (!window.PenGuard || !window.PenGuard.marble) return;
    G.util.add(new G.THREE.Mesh(new G.THREE.CylinderGeometry(MARBLE.r, MARBLE.r, .06, 24), G.util.M(0x3b78b8)), MARBLE.x, .03, MARBLE.z, G.solo.root);
    sign(G, 'ビー玉', MARBLE.z + 1.1, .7, MARBLE.x, .4);
    marble = window.PenGuard.marble(G, MARBLE.at);
  }
  function marbleTick(G, run) {
    const P = G.player; if (!marble) return;
    const d = Math.hypot(P.pos.x - MARBLE.x, P.pos.z - MARBLE.z);
    if (d > MARBLE.r + .7) run.marbleOk = true;
    else if (d < MARBLE.r && run.marbleOk && P.ground) {
      run.marbleOk = false; const e = marble.entry;
      P.pos.set(e.x, 0, e.z); P.vy = 0; if (P.vel) P.vel.set(0, 0, 0); P.yaw = e.yaw; if (G.heal) G.heal(999); marble.start();
    }
    const say = marble.update(P.pos); if (say) G.solo.top = say;
  }
  // 11 クレーンゲームの見本。遠いときは描かない（ビー玉の坂も）
  let crane = null;
  function craneMake(G) {
    crane = null; if (!window.PenGuard || !window.PenGuard.crane) return;
    G.util.add(new G.THREE.Mesh(new G.THREE.CylinderGeometry(CRANE.r, CRANE.r, .06, 24), G.util.M(0xe8478a)), CRANE.x, .03, CRANE.z, G.solo.root);
    sign(G, 'クレーン', CRANE.z + 1.1, .7, CRANE.x, .4);
    crane = window.PenGuard.crane(G, CRANE.at);
  }
  function craneTick(G, run) {
    const P = G.player; if (!crane) return;
    const d = Math.hypot(P.pos.x - CRANE.x, P.pos.z - CRANE.z);
    if (d > CRANE.r + .7) run.craneOk = true;
    else if (d < CRANE.r && run.craneOk && P.ground) {
      run.craneOk = false; const e = crane.entry;
      P.pos.set(e.x, e.y, e.z); P.vy = 0; if (P.vel) P.vel.set(0, 0, 0); P.yaw = e.yaw; if (G.heal) G.heal(999); crane.start();
    }
    const say = crane.update(P.pos); if (say) G.solo.top = say;
  }
  // 12 はぐるまの見本
  let cogs = null;
  function cogsMake(G) {
    cogs = null; if (!window.PenGuard || !window.PenGuard.cogs) return;
    G.util.add(new G.THREE.Mesh(new G.THREE.CylinderGeometry(COGS.r, COGS.r, .06, 24), G.util.M(0x2f9a57)), COGS.x, .03, COGS.z, G.solo.root);
    sign(G, 'はぐるま', COGS.z + 1.1, .7, COGS.x, .4);
    cogs = window.PenGuard.cogs(G, COGS.at);
  }
  function cogsTick(G, run) {
    const P = G.player; if (!cogs) return;
    const d = Math.hypot(P.pos.x - COGS.x, P.pos.z - COGS.z);
    if (d > COGS.r + .7) run.cogsOk = true;
    else if (d < COGS.r && run.cogsOk && P.ground) {
      run.cogsOk = false; const e = cogs.entry;
      P.pos.set(e.x, e.y, e.z); P.vy = 0; if (P.vel) P.vel.set(0, 0, 0); P.yaw = e.yaw; if (G.heal) G.heal(999); cogs.start();
    }
    const say = cogs.update(P.pos); if (say) G.solo.top = say;
  }
  // 14 ドールハウスの見本
  let doll = null;
  function dollMake(G) {
    doll = null; if (!window.PenGuard || !window.PenGuard.doll) return;
    G.util.add(new G.THREE.Mesh(new G.THREE.CylinderGeometry(DOLL.r, DOLL.r, .06, 24), G.util.M(0xf08a3c)), DOLL.x, .03, DOLL.z, G.solo.root);
    sign(G, 'ドールハウス', DOLL.z + 1.1, .7, DOLL.x, .4);
    doll = window.PenGuard.doll(G, DOLL.at);
  }
  function dollTick(G, run) {
    const P = G.player; if (!doll) return;
    const d = Math.hypot(P.pos.x - DOLL.x, P.pos.z - DOLL.z);
    if (d > DOLL.r + .7) run.dollOk = true;
    else if (d < DOLL.r && run.dollOk && P.ground) {
      run.dollOk = false; const e = doll.entry;
      P.pos.set(e.x, e.y, e.z); P.vy = 0; if (P.vel) P.vel.set(0, 0, 0); P.yaw = e.yaw; if (G.heal) G.heal(999); doll.start();
    }
    const say = doll.update(P.pos); if (say) G.solo.top = say;
  }
  // 13 塔の番人の見本
  let gunner = null, chief = null;
  function hochoMake(G) {
    gunner = chief = null; if (!window.PenGuard || !window.PenGuard.hocho) return;
    const U = G.util, THREE = G.THREE, root = G.solo.root, { at, half: H, rail } = HOCHO, tiles = [U.M(0x6f8f5c), U.M(0x5d7d4c)];
    U.add(new THREE.Mesh(new THREE.CylinderGeometry(HOCHO.r, HOCHO.r, .06, 24), U.M(0x8a5cc0)), HOCHO.x, .03, HOCHO.z, root); sign(G, '砲兵長', HOCHO.z + 1.1, .7, HOCHO.x, .4);
    U.add(new THREE.Mesh(U.BX(H * 2, .04, H * 2), tiles[0]), at.x, .02, at.z, root).receiveShadow = true;
    for (let i = 0; i < 3; i++) U.add(new THREE.Mesh(new THREE.RingGeometry(2.6 + i * 2.6, 3 + i * 2.6, 40).rotateX(-Math.PI / 2), tiles[1]), at.x, .05, at.z, root);
    for (const [dx, dz, w, d] of [[0, -1, 1, 0], [0, 1, 1, 0], [-1, 0, 0, 1], [1, 0, 0, 1]]) { const o = { x: at.x + dx * (H + .2), z: at.z + dz * (H + .2), w: w ? H * 2 + .8 : .4, d: d ? H * 2 : .4, h: rail }; U.add(new THREE.Mesh(U.BX(o.w, o.h, o.d), U.M(0x9a6a3c)), o.x, o.h / 2, o.z, root); G.col.box(o); }
    gunner = window.PenGuard.hocho(G); gunner.model.visible = false; root.add(gunner.model);
  }
  const inHocho = (p, m) => Math.max(Math.abs(p.x - HOCHO.at.x), Math.abs(p.z - HOCHO.at.z)) < HOCHO.half + m;
  function hochoTick(G, run) {
    const P = G.player, A = HOCHO.at; if (!gunner) return;
    const d = Math.hypot(P.pos.x - HOCHO.x, P.pos.z - HOCHO.z);
    if (d > HOCHO.r + .7) run.hochoOk = true;
    else if (d < HOCHO.r && run.hochoOk && P.ground) {
      run.hochoOk = false; if (chief) { chief.data.clear(); chief.remove(); }
      P.pos.set(A.x, .06, A.z - 7); P.vy = 0; if (P.vel) P.vel.set(0, 0, 0); P.yaw = 0; if (G.heal) G.heal(999);
      const H = HOCHO.half; chief = gunner.spawn({ x: A.x, z: A.z + 3, yaw: Math.PI, area: [A.x - H, A.x + H, A.z - H, A.z + H] });
    }
    if (chief && !inHocho(P.pos, 6)) { chief.data.clear(); if (chief.alive) chief.remove(); chief = null; gunner.model.visible = false; }   // 広場をはなれたら、しまう
    if (chief) G.solo.top = chief.alive ? chief.data.act === 'daze' ? 'めを まわしている！ いまだ！' : 'ビー玉を 打ち返して 当てよう（黒い てつの玉は よける）' : 'たおした！（台に もう一度 乗ると また 出る）';
  }
  // 塔の見本3つとドールハウスは、遠いとき・ほかの見本で遊んでいるときは描かない
  function towerShow(G) {
    const p = G.player.pos, busy = [marble, crane, cogs, doll].find(m => m && m.live), on = (m, at, far) => { if (m) m.group.visible = busy ? m === busy : Math.hypot(p.x - at.x, p.z - at.z) < far; };
    on(marble, MARBLE.at, 45); on(crane, CRANE.at, 34); on(cogs, COGS.at, 34); on(doll, DOLL.at, 34);
  }
  // 8 高いらせんスライダー（30m）。周の数を台で選ぶ
  let bigSl = null, bigMesh = null, bigMat = null, bigN = 0;
  function bigMake(G, turns) {
    const C = G.col, B = BIG;
    if (bigSl) { bigSl.remove(); bigSl = null; }
    if (bigMesh) { bigMesh.parent && bigMesh.parent.remove(bigMesh); bigMesh.geometry.dispose(); bigMesh = null; }
    const a0 = Math.atan2(Math.sin(Math.PI - turns * 2 * Math.PI), Math.cos(Math.PI - turns * 2 * Math.PI));   // 出口の角を π（-x へ出る）にそろえる（-π〜π になおす）
    const sp = C.spiral({ x: B.x, z: B.z, r: B.r, y1: B.h - .6, y0: .35, turns, a0 });
    const E = sp[sp.length - 1], S = sp[0], tx = Math.cos(a0), tz = -Math.sin(a0);   // らせんの始めの進む向き（上から見て時計回り）
    const pts = [[S[0] - tx * B.lead, B.h, S[2] - tz * B.lead]].concat(sp, [[E[0] - 3, .12, E[2]], [E[0] - 6.5, 0, E[2]]]);
    bigSl = C.slider({ pts, w: B.w, wall: .8 });
    if (!bigMat) { bigMat = G.util.M(0x3fa7d6); bigMat.transparent = true; bigMat.opacity = B.opacity; bigMat.depthWrite = false; }
    bigMesh = bigSl.mesh(bigMat);
    bigN = turns;
    const p = bigSl.at(.4); return { x: p.x, y: p.y + .05, z: p.z, yaw: p.yaw };   // ワープする所：入口の少し先（道の上）
  }
  function big(G) {
    const C = G.col, U = G.util, THREE = G.THREE, root = G.solo.root, B = BIG;
    bigSl = bigMesh = bigMat = null; bigN = 0;   // 前の回の物は本体が片づけてある（当たり・見た目）
    U.add(new THREE.Mesh(U.BX(3, B.h, 3), U.M(0x9c7a52)), B.x, B.h / 2, B.z, root); C.box({ x: B.x, z: B.z, w: 3, d: 3, h: B.h });   // まん中の柱
    bigMake(G, B.first); bigN = 0;   // 上の帯の「らせん ○周」は台に乗ってから出す
    B.opts.forEach((n, i) => {
      U.add(new THREE.Mesh(new THREE.CylinderGeometry(B.pr, B.pr, .06, 24), U.M(0x3fa7d6)), B.padX[i], .03, B.padZ, root);
      sign(G, n + '周', B.padZ + 1.1, .7, B.padX[i], .4);
    });
    sign(G, 'らせん 30m（台に乗ると入口へワープ）', B.padZ + 2.2, 2.2, (B.padX[0] + B.padX[B.padX.length - 1]) / 2, .8);
  }
  // 台に乗ったら：その周の数で作りなおして、滑り台の入口へ（進む向きを向く）
  function bigPads(G, run) {
    const P = G.player, B = BIG; run.bigOk = run.bigOk || [];
    B.opts.forEach((n, i) => {
      const d = Math.hypot(P.pos.x - B.padX[i], P.pos.z - B.padZ);
      if (d > B.pr + .7) run.bigOk[i] = true;
      else if (d < B.pr && run.bigOk[i] !== false && P.ground) {
        run.bigOk[i] = false;
        const q = bigMake(G, n);
        P.pos.set(q.x, q.y, q.z); P.vy = 0; P.vel && P.vel.set(0, 0, 0); P.yaw = q.yaw;
      }
    });
    G.solo.top = 'ためしの部屋' + (bigN ? '（らせん ' + bigN + '周）' : '');
  }
  // 7 乗って動く床（G.col.mover）とらせんスライダー（G.col.slider）。v6。2026-12-19
  function moving(G) {
    const C = G.col, U = G.util, THREE = G.THREE, root = G.solo.root, T = TOWER;
    // 塔（上が 6m）。うしろ（+x の面）に はしご（リフトがこわれても上がれるように）
    U.add(new THREE.Mesh(U.BX(T.w, T.h, T.w), U.M(0x9c7a52)), T.x, T.h / 2, T.z, root); C.box({ x: T.x, z: T.z, w: T.w, d: T.w, h: T.h });
    C.ladder({ x: T.x + T.w / 2 + .1, z: T.z, w: 1, yaw: -Math.PI / 2, h: T.h });
    for (const s of [-1, 1]) U.add(new THREE.Mesh(U.BX(.08, T.h, .08), U.M(0x6d5236)), T.x + T.w / 2 + .15, T.h / 2, T.z + s * .45, root);
    for (let y = .4; y < T.h; y += .45) U.add(new THREE.Mesh(U.BX(.06, .06, .9), U.M(0x6d5236)), T.x + T.w / 2 + .15, y, T.z, root);
    // おもちゃ箱リフト：塔の前を上下する（下で待つ → 上がる → 上で待つ → 下りる）
    const L = LIFT, lg = new THREE.Group();
    U.add(new THREE.Mesh(U.BX(L.w, .3, L.w), U.M(0xd8573f)), 0, .15, 0, lg);
    for (const a of [-1, 1]) for (const b of [-1, 1]) U.add(new THREE.Mesh(U.BX(.12, .5, .12), U.M(0xf2c94c)), a * (L.w / 2 - .1), .45, b * (L.w / 2 - .1), lg);
    lift = C.mover({ x: L.x, y: 0, z: L.z, parts: [{ w: L.w, d: L.w, h: .3 }], mesh: lg });
    for (const s of [-1, 1]) U.add(new THREE.Mesh(U.BX(.1, T.h + 1, .1), U.M(0x8a8a8a)), L.x + s * (L.w / 2 + .15), (T.h + 1) / 2, L.z, root);   // リフトの柱（見た目だけ）
    sign(G, 'リフト', L.z - 1.3, 1.6, L.x - 2.4, .5);   // リフトの左（乗っている間カメラの前にかぶらない）
    // らせんスライダー：塔の上から まっすぐ出て、2周して床へ
    const sp = C.spiral({ x: SPIRAL.x, z: SPIRAL.z, r: SPIRAL.r, y1: T.h - .5, y0: .35, turns: SPIRAL.turns, a0: -Math.PI / 2 });
    const pts = [[T.x, T.h, T.z + 1.4], [T.x, T.h - .25, SPIRAL.z - 2.2]].concat(sp, [[T.x, .12, SPIRAL.z + 2.4], [T.x, 0, SPIRAL.z + 5.6]]);
    slider = C.slider({ pts, w: 2.2, wall: .8 });   // 幅 2.2（2026-12-19 作者「もう少し広く」。1.6 では動きにくかった）
    slider.mesh(U.M(0xf29a2e));
    U.add(new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, T.h + .5, 12), U.M(0x8a8a8a)), SPIRAL.x, (T.h + .5) / 2, SPIRAL.z, root);   // まん中の柱（見た目だけ）
    sign(G, 'らせんスライダー（塔の上から）', T.z, T.h + 1.2, T.x - 2.9, .6);   // 塔の左に浮かせる（塔の前の面はリフトが通る・塔の上はカメラが通る）
    // 列車：楕円の線路を回る。3両（上に乗れる。横からぶつかると押される）
    const R = TRAIN, tp = [];
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; tp.push([R.x + Math.sin(a) * R.rx, 0, R.z + Math.cos(a) * R.rz]); }
    track = C.path(tp, { loop: true });
    strip(G, track, 1.5, 0x3f6fc4, .02); strip(G, track, .2, 0x9fb8e8, .035, .5); strip(G, track, .2, 0x9fb8e8, .035, -.5);
    const cols = [0x3a62c8, 0x4caf50, 0xd8573f];
    cars = [];
    for (let i = 0; i < R.cars; i++) {
      const g = new THREE.Group();
      U.add(new THREE.Mesh(U.BX(1.3, .7, 2), U.M(cols[i % cols.length])), 0, .55, 0, g);
      for (const a of [-1, 1]) for (const b of [-.6, .6]) { const w = U.add(new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .12, 14), U.M(0x333333)), a * .66, .22, b, g); w.rotation.z = Math.PI / 2; }
      if (i === 0) { U.add(new THREE.Mesh(new THREE.CylinderGeometry(.16, .2, .6, 12), U.M(0x333333)), 0, 1.15, .6, g); U.add(new THREE.Mesh(U.BX(1.1, .5, .7), U.M(0xf2c94c)), 0, 1.15, -.5, g); }   // 先頭：煙突と運転席（当たりは箱だけ）
      cars.push(C.mover({ x: 0, y: 0, z: 0, parts: [{ w: 1.3, d: 2, h: .9, ledge: true }], mesh: g }));
    }
    sign(G, '列車（乗れる）', R.z - R.rz - 1.6, 2.2, R.x, .55);
    tick(G);
  }
  let lift = null, slider = null, track = null, cars = [];
  // 道にそった平たい帯（線路の見た目）。off：道の中心からよこへずらす
  function strip(G, path, w, col, y, off = 0) {
    const THREE = G.THREE, n = Math.ceil(path.len / .5), pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const p = path.at(path.len * i / n), c = Math.cos(p.yaw), s = Math.sin(p.yaw);
      for (const u of [off - w / 2, off + w / 2]) pos.push(p.x + c * u, y, p.z - s * u);
      if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, G.util.M(col)); m.material.side = THREE.DoubleSide; m.receiveShadow = true; G.solo.root.add(m);
  }
  // 動く物を時計どおりに置く（G.clock。ゲームの時計なので、テストで止めると止まる）
  function tick(G) {
    const t = G.clock, L = LIFT, P = 2 * (L.wait + L.move), k = t % P;
    const e = x => x * x * (3 - 2 * x);
    const y = k < L.wait ? 0 : k < L.wait + L.move ? e((k - L.wait) / L.move) * L.top : k < 2 * L.wait + L.move ? L.top : (1 - e((k - 2 * L.wait - L.move) / L.move)) * L.top;
    if (lift) lift.set(L.x, y, L.z, 0);
    if (track) cars.forEach((c, i) => { const p = track.at(t * TRAIN.v - i * TRAIN.gap); c.set(p.x, 0, p.z, p.yaw); });
  }
  // ためしのボス：動かない大きな箱（攻撃しない・ふっとばない）。HP 400。体力の棒の半分に区切りの線
  // 2026-12-19：大ボス（おもちゃ箱キング）と同じ高さ 約10m にした（ボス戦の見上げるカメラを試すため。元は 3.4m）
  function bossMesh(G) {
    const U = G.util, THREE = G.THREE, g = new THREE.Group(); g.scale.setScalar(BOSS.k);
    const body = U.add(new THREE.Mesh(U.BX(2.6, 3, 2.2), U.toonMat(0xd8573f, { shade: 0x9e3a2c })), 0, 1.5, 0, g); U.addOutline(body);
    const lid = U.add(new THREE.Mesh(U.BX(2.9, .4, 2.5), U.toonMat(0xf2c94c, { shade: 0xc99a2a })), 0, 3.2, 0, g); U.addOutline(lid);
    for (const s of [-1, 1]) U.add(new THREE.Mesh(U.BX(.45, .45, .1), U.toonMat(0xffffff, { shade: 0xcccccc })), s * .6, 2.1, 1.12, g);
    return g;
  }
  function bossGo(G) {
    let e = G.boss.enemy;
    if (!e || !e.alive) e = G.enemy.add({ name: 'ためしのボス', x: BOSS.bx, z: BOSS.bz, yaw: 0, r: 1.2 * BOSS.k, h: 3.4 * BOSS.k, hp: 400, weight: 200, armor: true, mesh: bossMesh(G) });
    const b = { x: e.pos.x, y: 2 * BOSS.k, z: e.pos.z }, K = BOSS.k;
    G.cine.start({ face: { x: b.x, z: b.z }, onEnd() { if (e.alive) G.boss.show(e, { sub: 'ボスの体力の棒のためし', marks: [.5] }); } });
    // 足もとから見上げる → 顔へ寄る
    G.cine.shot({ from: { x: 6, y: 1, z: -1 }, to: { x: 4, y: 1.4, z: -4 }, look: { x: b.x, y: 1.2 * K, z: b.z }, lookTo: { x: b.x, y: 2.2 * K, z: b.z }, t: 1.6 });
    G.cine.shot({ to: { x: 0, y: 1.6, z: -3 }, lookTo: { x: b.x, y: 2.4 * K, z: b.z }, t: 1.2, fovTo: 60 });
    G.cine.title('ためしのボス', 'ボスの体力の棒のためし', 2.6);
  }
  function makeRun() {
    return {
      fly: true, sky: 0xe6d6b8, map: 24, spawn: { x: 0, z: 0, yaw: 0 }, build,
      onEnd() { if (guard) guard.dispose(); if (marble) marble.dispose(); if (crane) crane.dispose(); if (cogs) cogs.dispose(); if (doll) doll.dispose(); if (gunner) gunner.dispose(); guard = foe = marble = crane = cogs = doll = gunner = chief = null; },
      update(dt, G) {
        tick(G);
        const P = G.player;
        if (P) { bigPads(G, this); guardTick(G, this); marbleTick(G, this); craneTick(G, this); cogsTick(G, this); dollTick(G, this); hochoTick(G, this); towerShow(G); } else G.solo.top = 'ためしの部屋';
        if (P && P.pos.z > END && P.pos.y < .5 && Math.abs(P.pos.x) < 6) { P.pos.set(0, 0, 0); P.yaw = 0; }
        // ムービーの台：乗るとムービー（降りてからまた乗ると、もう一度）。カメラが部屋の上を飛んで、名前を出し、ペンペンのうしろへもどる
        if (!P || !G.cine) return;
        if (G.boss) {   // ボスの台：乗ると、ためしのボスが出て紹介ムービー → 体力の棒（倒すと消える。また乗るともう一度）
          const db = Math.hypot(P.pos.x - BOSS.x, P.pos.z - BOSS.z);
          if (db > BOSS.r + .7) this.bossOk = true;
          else if (db < BOSS.r && this.bossOk && P.ground && !G.cine.active) { this.bossOk = false; bossGo(G); }
        }
        const d = Math.hypot(P.pos.x - CINE.x, P.pos.z - CINE.z);
        if (d > CINE.r + .7) this.cineOk = true;
        else if (d < CINE.r && this.cineOk && P.ground && !G.cine.active) {
          this.cineOk = false;
          G.cine.start({});
          G.cine.shot({ from: { x: -4, y: 3, z: 0 }, to: { x: -3.5, y: 7, z: 10 }, look: { x: 0, y: 2, z: 8 }, lookTo: { x: 0, y: 1, z: 28 }, t: 2.2 });
          G.cine.shot({ to: { x: 3, y: 9, z: 30 }, lookTo: { x: 0, y: 1, z: 45 }, t: 1.8 });
          G.cine.title('ためしの部屋', 'ムービーのためし', 2.6);
        }
      },
    };
  }
  // 「ひとりで」の画面で、ためしの部屋を選んだときの「しゅっぱつ」（本体の renderSolo が呼ぶ）
  window.PenTrial = {
    button(el, G) {
      const b = document.createElement('button'); b.className = 'mb'; b.id = 'trial-go';
      b.innerHTML = '<span>しゅっぱつ<small>ためしの部屋</small></span>';
      b.onclick = () => G.solo.start(makeRun()); el.appendChild(b);
    },
  };
})();
