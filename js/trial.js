// ためしの部屋（Claude のファイル。2026-12-19 作者「試してない仕掛けを試せる所がほしい」）
// 地形の動き（はしご・お腹で滑る・はね台・よじ登り・ほふく）を一列に並べた部屋。ホームの「ひとりで」のカードの下のボタンから入る。
// 本体とは window.PenGame（1人用の接続口）だけでつながる。GPT の solo.js とは別（どちらかがこわれても、もう片方は動く）
(function () {
  'use strict';
  const LANE = 2.6, END = 52;   // 道の半分の幅・おわりの z（ここまで来たら始めに戻る）
  const CINE = { x: -1.8, z: 2.4, r: .8 };   // ムービーの台（スタートの右わき。乗るとムービー。道のまん中は通らない）
  const BOSS = { x: 1.8, z: 2.4, r: .8, bx: 0, bz: -20, k: 3 };   // ボスの台（スタートの左わき）と、ためしのボスの出る所（スタートのうしろ）・大きさ（k 倍。3 で高さ 約10m＝大ボスと同じ）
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
    U.add(new THREE.Mesh(U.BX(30, .1, 96), floor), 0, -.05, 16, root);   // ボスのためにうしろへのばした（z -32〜64）                                   // 床（見た目だけ。当たりは高さ 0）
    for (const s of [-1, 1]) box({ x: s * (LANE + .3), z: 24, w: .6, d: 56, h: 1.1 }, wall);            // 道の両わきの低い壁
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
      sky: 0xe6d6b8, map: 24, spawn: { x: 0, z: 0, yaw: 0 }, build,
      update(dt, G) {
        G.solo.top = 'ためしの部屋';
        const P = G.player;
        if (P && P.pos.z > END && P.pos.y < .5) { P.pos.set(0, 0, 0); P.yaw = 0; }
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
  // ホームの「ひとりで」のカードに出すボタン（本体が呼ぶ）
  window.PenTrial = {
    button(el, G) {
      const b = document.createElement('button'); b.className = 'mb'; b.id = 'trial-go';
      b.innerHTML = '<span>ためしの部屋<small>滑り台など地形の動きを試す</small></span>';
      b.onclick = () => G.solo.start(makeRun()); el.appendChild(b);
    },
  };
})();
