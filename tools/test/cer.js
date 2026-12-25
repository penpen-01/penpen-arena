// 勝利画面の演出：武器をしまう・演出の選び方・ヒレや体が地面／体／頭と体の装備にめりこまないか（数字）・勝利画面の写真
// マントは見ない：布（js/gear.js の Cloth）が毎コマ体とヒレをよけて動くので、決まった面がない。重なりは数字のテストにしない（docs/gear.md。作者 2026-12-24）
// 生き残りで CPU 3羽を倒して表彰にし、4羽に別の武器（大剣・双剣・銃・片手剣＋盾）と装備をつけて、6つの演出を 0〜4.5秒 たどる
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
const SP = __dirname + '/out';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const errs = [], ng = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|fonts\.g/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); };
  const ev = (f, a) => p.evaluate(f, a);
  const wait = async t => { const c0 = await ev(() => __dbg.clock); await p.waitForFunction(c => __dbg.clock > c, c0 + t, { timeout: 120000 }); };
  const shot = n => p.screenshot({ path: `${SP}/cer-${n}.png` });
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.tap('#t-tap'); await p.waitForTimeout(300);
  await p.tap('#h-vs'); await p.waitForSelector('#cpu'); await p.tap('#cpu'); await p.waitForSelector('#cpugo');
  await p.tap('[data-k="rule:surv"]'); await p.waitForTimeout(150);
  await p.tap('#cpugo'); await p.waitForFunction(() => __dbg.gs === 'play');
  // 4羽に別の武器と装備（自分が大剣）。CPU を倒して、自分の勝ちの表彰にする
  const WPN = ['heavy_blade', 'twin_fang', 'blue_blaster', 'iron_sword'];
  // わかっていること：バンザイのヒレの先は、つばの広いウィザードハット・探検ヘルメット・ナイトヘルムに少しふれる（ほかの演出ではふれない。直すかは作者が決める。docs/gear.md）。ここは つばのせまい帽子で見る
  const GEAR = [{ head: 'silk', body: 'pack' }, { head: 'silk', body: 'cape' }, { head: 'crown', body: 'kcape' }, { head: 'silk', body: 'cape' }];
  await ev(([W, G]) => __dbg.fighters.forEach((f, i) => { f.setWeapon(W[i], true); __dbg.clearGear(f.p); __dbg.buildGear(f.p, G[i]); }), [WPN, GEAR]);
  for (const i of [1, 2, 3]) await ev(i => { const F = __dbg.fighters, o = F[i]; Object.assign(o, { iT: 0, spawnT: 0, state: 'idle', hits: [] }); o.hurt(500, F[0]); }, i);
  await p.waitForFunction(() => __dbg.cer && __dbg.cer.set, null, { timeout: 60000 });
  let r = await ev(() => { const F = __dbg.fighters, C = __dbg.CER; return F.map(f => ({ k: f.cerA && f.cerA.k, w: !!f.winT, hid: [f.p.wpn, f.p.off].every(w => !w || !w.visible), two: f.p.two, sc: f.p.flips.map(F => F.pivot.scale.y).join() })); });
  ok(r[0].w && ['banzai', 'flap', 'pose'].includes(r[0].k), '勝った羽は勝ちの演出 ' + r[0].k);
  const lk = r.slice(1).map(o => o.k);
  ok(lk.every(k => ['stomp', 'slump', 'pound'].includes(k)) && new Set(lk).size === 3, '負けた3羽は別々の負けの演出 ' + lk);
  ok(r.every(o => o.hid && !o.two && o.sc === '1,1'), '武器と盾をしまう（大剣のヒレも元にもどす） ' + JSON.stringify(r.map(o => [o.hid, o.two, o.sc])));
  // 数字：6つの演出を 0〜4.5秒、0.04秒ずつたどって、いちばん悪い所を出す（時間を止めて測る）
  const M = await ev(KS => {
    const D = __dbg, F = D.fighters, T = THREE, v = new T.Vector3(), lo = new T.Vector3();
    D.freeze(true);
    // わざとめりこませる姿勢（測り方が本当にめりこみを見つけるかの確かめ）：ヒレをうしろのリュックへ、上の帽子へ
    D.CER._back = { pose: () => ({ ax: 1.45, ay: -.7, az: .1, fl: 1.4 }) }; D.CER._head = { pose: () => ({ ax: -.4, az: 2.9, ay: .3 }) };
    // 体の形：高さ 0.02 ごとの横幅（x）と前後（z）。ヒレの点が体の中に入った深さを出すのに使う
    const body = f => f.p.torso.children.find(c => c.isMesh && c.material === f.p.mats[0]);
    const pos = body(F[0]).geometry.attributes.position, B = [];
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), k = Math.round(y / .02), o = B[k] || (B[k] = { a: 0, zf: 0, zb: 0 }); o.a = Math.max(o.a, Math.abs(pos.getX(i))); o.zf = Math.max(o.zf, pos.getZ(i)); o.zb = Math.min(o.zb, pos.getZ(i)); }
    const depth = (x, y, z) => { const o = B[Math.round(y / .02)]; if (!o || y < .05) return 0; const zd = z > 0 ? o.zf : -o.zb, q = Math.hypot(x / o.a, z / zd); return q < 1 ? (1 - q) * Math.min(o.a, zd) : 0; };
    // 装備の形：面の通っている所を .03 のます目に印をつける。ヒレの点が印のます（面）に入ったら めりこみ。
    // 前は形を囲む箱で測っていたが、今の頭の装備は あごひもまで1つの形なので、箱だと さわっていないヒレも数えてしまう（2026-12-25）
    const Q = .03, key = p => Math.floor(p.x / Q) + ',' + Math.floor(p.y / Q) + ',' + Math.floor(p.z / Q), cells = m => {
      if (m.geometry.userData.cells) return m.geometry.userData.cells;
      const S = new Set(), g = m.geometry, a = g.attributes.position, ix = g.index, A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), P = new T.Vector3(), n = ix ? ix.count : a.count;
      for (let i = 0; i < n; i += 3) { [A, B, C].forEach((q, j) => q.fromBufferAttribute(a, ix ? ix.getX(i + j) : i + j)); const k = Math.min(60, Math.ceil(Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A)) / (Q * .7)) || 1);
        for (let u = 0; u <= k; u++) for (let w = 0; w <= k - u; w++) S.add(key(P.set(0, 0, 0).addScaledVector(A, 1 - (u + w) / k).addScaledVector(B, u / k).addScaledVector(C, w / k))); }
      return g.userData.cells = S; };
    const out = {};
    for (const f of F) for (const k of KS) {
      const p = f.p, W = { k, w: f.weapon, flip: 9, body: 9, foot: 9, inBody: 0, gear: 0, at: {} };
      const flips = p.flips.map(Fl => ({ m: Fl.pivot.children[0].children.find(c => c.isMesh), pv: Fl.pivot }));
      const gear = []; for (const g of [p.head, p.back]) if (g) g.traverse(m => { if (m.isMesh) { m.geometry.computeBoundingBox(); gear.push(m); } });
      for (const r of p.gear) for (const q in r.parts) r.parts[q].traverse(m => { if (m.isMesh && !m.userData.ol && m.position.z < -.3) { m.geometry.computeBoundingBox(); gear.push(m); } });   // リュックの袋（背負う所を中心に動く形）
      f.cerA = { k, t: 0, nofx: true }; f.sq = f.sqv = 0;
      for (let t = .04; t < 4.5; t += .04) {
        f.cerA.t = t - .04; f.cerAnim(.04); p.root.updateMatrixWorld(true);
        const gy = f.pos.y, bad = (n, x) => { if (x < W[n]) { W[n] = x; W.at[n] = +t.toFixed(2); } };
        for (const { m, pv } of flips) {
          const a = m.geometry.attributes.position, pvW = pv.getWorldPosition(new T.Vector3());
          for (let i = 0; i < a.count; i++) {
            v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); bad('flip', v.y - gy);
            if (v.distanceTo(pvW) > .2) { lo.copy(v); p.torso.worldToLocal(lo); const d = depth(lo.x, lo.y, lo.z); if (d > W.inBody) { W.inBody = d; W.at.inBody = +t.toFixed(2); } }
            for (const g of gear) {
              lo.copy(v); g.worldToLocal(lo);
              if (g.geometry.boundingBox.containsPoint(lo) && v.distanceTo(pvW) > .2 && cells(g).has(key(lo))) { W.gear++; W.at.gear = W.at.gear || +t.toFixed(2); }
            }
          }
        }
        const bm = body(f), ba = bm.geometry.attributes.position;
        for (let i = 0; i < ba.count; i += 3) { v.fromBufferAttribute(ba, i).applyMatrix4(bm.matrixWorld); bad('body', v.y - gy); }
        for (const ft of p.feet) { const m = ft.children[0], a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); bad('foot', v.y - gy); } }
      }
      for (const n of ['flip', 'body', 'foot', 'inBody']) W[n] = +W[n].toFixed(3);
      (out[k] || (out[k] = [])).push(W);
    }
    // 元にもどす（勝った羽は勝ち、負けた羽は負けの演出のまま。写真のために勝った羽は バンザイ から）
    F.forEach((f, i) => { f.cerA = { k: i ? ['stomp', 'slump', 'pound'][i - 1] : 'banzai', t: -.05 * i, sd: f.pos.x < 0 ? 1 : -1 }; });
    delete D.CER._back; delete D.CER._head;
    D.freeze(false);
    return out;
  }, ['banzai', 'flap', 'pose', 'stomp', 'slump', 'pound', '_back', '_head']);
  // 武器はしまうので、どの武器でも同じ形になる（装備だけ羽ごとに別）。数字は1行にまとめ、めりこみは羽ごとに見る
  for (const k in M) {
    // うしろはリュックを背負った羽（0番）だけ、上は帽子と兜だけで見る（王冠は輪なのでヒレがとどかなくてよい）
    if (k[0] === '_') { ok(M[k].every((W, i) => W.gear > 0 || (k === '_back' ? i !== 0 : i === 2)), `わざとめりこませた姿勢（${k}）を見つける ` + M[k].map(W => W.gear)); continue; }
    const W = M[k][0], g = M[k].map(W => W.gear);
    ok(M[k].every(X => X.flip > -.02 && X.body > -.02 && X.foot > -.02 && X.inBody < .045) && g.every(n => n === 0),
      `${k}：ヒレの下 ${W.flip}・体の下 ${W.body}・足の下 ${W.foot}・体の中 ${W.inBody}・装備 ${g} ${JSON.stringify(W.at)}`);
  }
  // 写真：勝利画面（負けた羽は じだんだ・がっくり・たたく）。バンザイは動かしたまま、はばたき・くるっと決めは時間を止めてその時刻の形にする
  await wait(1.5); await shot('banzai');
  for (const [k, T] of [['flap', 1.7], ['pose', 1.1]]) {
    await ev(([k, T]) => { const D = __dbg; D.freeze(true); D.fighters.forEach((f, i) => { const t = i ? [0, .33, 1.4, 1.1][i] : T; f.cerA = Object.assign(f.cerA, { k: i ? f.cerA.k : k, t: t - .4, nofx: true }); for (let j = 0; j < 10; j++) f.cerAnim(.04); f.sync(); }); }, [k, T]);
    await p.waitForTimeout(300); await shot(k);
  }
  await ev(() => { __dbg.freeze(false); __dbg.fighters.forEach(f => { f.cerA.nofx = false; }); });
  await p.waitForFunction(() => __dbg.gs === 'end', null, { timeout: 60000 }); await wait(1.2);
  await shot('result');
  r = await ev(() => __dbg.fighters.map(f => f.cerA && f.cerA.t > 1));
  ok(r.every(Boolean), '結果の画面のうしろでも演出が続く ' + r);
  // もう一度：武器が見えて、演出は消えている
  await p.tap('#again'); await p.waitForFunction(() => __dbg.gs === 'play' || __dbg.gs === 'count', null, { timeout: 20000 });
  r = await ev(() => __dbg.fighters.map(f => [!!f.cerA, f.p.wpn ? f.p.wpn.visible : 'x', !!f.p.gloom]));
  ok(r.every(([c, w, g]) => !c && w !== false && !g), 'もう一度：武器が見えて、演出はない ' + JSON.stringify(r));
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS');
  console.log(ng.length ? `NG ${ng.length}件` : 'ALL OK'); await b.close();
})();
