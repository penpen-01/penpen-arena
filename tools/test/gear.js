// 頭と体の装備（js/gear.js）：こわれていないかだけを数字で見る（見た目・重なりは見ない。見た目は gshot.js のシートで。docs/gear.md「テスト」）
// argv: 装備の id（いくつでも。なしなら js/gear.js で作った物を全部）
// 数字：エラーが出ない・着けて外すと元どおり・三角形と描く回数が目安の中・動く所が動く（fly 0 と 1）・布の点が飛んでいかない／床の下へ行かない・
//       ためしの部屋を端から端まで歩いて（はしご・滑る・はねる・よじ登り・ほふく）と勝利画面のあとも元にもどる・1コマの計算の時間
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
const only = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 480, height: 360 } }); const errs = [], ng = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|fonts\.g/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); }, ev = (f, a) => p.evaluate(f, a);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#t-tap'); await p.waitForTimeout(300);
  await ev(() => { const d = document.createElement('div'); window.PenTrial.button(d, PenGame); d.querySelector('button').click(); });
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  const list = await ev(only => {
    __dbg.freeze(true); const P = PenGame.player; P.setWeapon('iron_sword', true); P.setGear('none', 'none');
    // ペンペンの部品の一覧（見えているか・置き方）。着けて外したあとで同じか
    window.__sig = () => { const o = []; P.p.root.traverse(m => { if (m !== P.p.barrier && m !== P.p.gloom) o.push(m.uuid + (m.visible ? 1 : 0)); }); for (const e of P.p.eyes) { const u = e.material.uniforms; o.push(u.uGlow.value.getHex(), u.uHalo.value.getHex()); } return o.join(); };   // 目の光（顔を隠す兜）も
    window.__pose = () => { const r = a => a.map(v => +v.toFixed(3) || 0).join(); return [...P.p.flips.map(F => r([...F.pivot.position.toArray(), ...F.pivot.scale.toArray()])), ...P.p.feet.map(f => r([...f.position.toArray(), f.rotation.x, f.rotation.y])), r(P.p.sl.quaternion.toArray()), r(P.p.torso.scale.toArray())].join('|'); };
    window.__at = z => { P.pos.set(0, 0, z); P.yaw = 0; P.vy = 0; P.ground = true; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); Object.assign(P, { state: 'idle', st: 0, clb: null, lad: null, sld: null, sldT: 0, gc: null, iT: 0, hp: P.max, flash: 0 }); };
    // 布の点：体から離れたいちばん遠い所・床からのいちばん低い所（こわれた数字は 999）
    window.__cloth = () => { let far = 0, low = 9; const c = P.p.torso.getWorldPosition(new THREE.Vector3()); for (const g of P.p.gear) for (const k of g.cloth || []) for (let i = 0; i < k.pts.length; i += 3) { const d = Math.hypot(k.pts[i] - c.x, k.pts[i + 1] - c.y, k.pts[i + 2] - c.z); far = Math.max(far, isFinite(d) ? d : 999); low = Math.min(low, k.pts[i + 1] - P.gfl); } return [far, low]; };
    const all = [['head', Object.keys(PP.HEADS)], ['body', Object.keys(PP.BODIES)]].flatMap(([k, L]) => L.filter(id => __dbg.GK.has(k, id)).map(id => [k, id]));
    return only.length ? all.filter(([, id]) => only.includes(id)) : all;
  }, only);
  ok(list.length > 0, '調べる装備 ' + list.map(l => l[1]));
  for (const [kind, id] of list) {
    const e0 = errs.length, lim = kind === 'head' ? [2500, 3] : id === 'body_roller_dash' ? [7000, 6] : [5000, 5];   // ローラーは車輪8つと、両ヒレ・両足に分かれるので多め
    const r = await ev(([kind, id]) => {
      const P = PenGame.player, D = __dbg, o = {}, go = (n, mv) => { for (let i = 0; i < n; i++) { D.step(1, { move: mv || { x: 0, z: 0 } }, true); P.hp = P.max; const c = __cloth(); far = Math.max(far, c[0]); low = Math.min(low, c[1]); } }; let far = 0, low = 9;
      P.setGear('none', 'none'); __at(2); go(60); const s0 = __sig(), p0 = __pose();
      P.setGear(kind === 'head' ? id : 'none', kind === 'body' ? id : 'none');
      const G = P.p.gear[0]; let tri = 0, calls = 0; for (const k in G.parts) G.parts[k].traverse(m => { if (m.isMesh && !m.userData.ol) { calls++; const g = m.geometry; tri += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); o.tri = tri; o.calls = calls;
      // 動く所：止まっているとき・走っているとき・fly 1 の形の違い
      const snap = () => { const a = []; for (const k in G.parts) G.parts[k].traverse(m => { if (m.isGroup || m.isMesh && !m.userData.ol) { m.updateMatrix(); a.push(...m.matrix.elements); } if (m.isMesh && !m.userData.ol) { if (m.material.color) a.push(...m.material.color.toArray()); const q = m.geometry.attributes.position.array; for (let i = 0; i < q.length; i += 31) a.push(q[i]); } }); return a; }, diff = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
      o.tick = !!G.tick;
      if (G.tick) {
        go(90); const a = snap(), rx = { x: 1, z: 0 }; let m = 0, v = 9; go(20, rx); for (let i = 0; i < 40; i++) { go(1, rx); m = Math.max(m, diff(a, snap())); v = Math.min(v, P.gv); } o.run = +m.toFixed(3); o.v = +v.toFixed(1); __at(2); go(60);   // 横（+x）へ走る：前（+z）は 3m で壁に着いて止まる。ゆれ1往復ぶんの中で、いちばん大きい動き
        P.fly = 1; go(30); P.fly = 0; go(30);
        const t = performance.now(); for (let i = 0; i < 300; i++) P.gearTick(1 / 60); o.ms = +((performance.now() - t) / 300).toFixed(3);
      }
      // ためしの部屋を端から端まで。使った動きを数える
      const seen = {}; __at(2); let zMax = 0;
      for (let i = 0; i < 2600; i++) { go(1, { x: 0, z: 1 }); if (P.lad) seen.lad = 1; if (P.clb) seen.clb = 1; if (P.sld) seen.sld = 1; if (P.crawl) seen.crawl = 1; if (P.flipT >= 0) seen.flip = 1; zMax = Math.max(zMax, P.pos.z); }
      o.seen = Object.keys(seen).sort(); o.z = +zMax.toFixed(1);
      // 勝利画面の6つの演出
      __at(2); go(30); P.stow();
      for (const k of ['banzai', 'flap', 'pose', 'stomp', 'slump', 'pound']) { P.cerA = { k, t: 0, nofx: true, sd: 1 }; for (let i = 0; i < 270; i++) { P.anim(1 / 60, 0); P.sync(); P.gearTick(1 / 60); const c = __cloth(); far = Math.max(far, c[0]); low = Math.min(low, c[1]); } }
      P.cerA = null; P.p.torso.rotation.set(0, 0, 0); P.p.torso.position.y = .07; P.restPose(true);
      // 倒れる・復活（瞬間移動）
      P.setGear('none', 'none'); __at(2); P.pos.x = 0; go(90);
      o.sig = s0 === __sig(); o.pose = p0 === __pose() || [p0, __pose()]; o.left = P.p.gear.length; o.far = +far.toFixed(2); o.low = +low.toFixed(3); return o;
    }, [kind, id]);
    ok(r.tri <= lim[0] && r.calls <= lim[1], `${id}：三角形 ${r.tri}（${lim[0]} まで）・描く回数 ${r.calls}（${lim[1]} まで）`);
    if (r.tick) ok(r.v > (id === 'body_roller_dash' ? 2.2 : 4), `${id}：走り続けている間に測った（いちばんおそい時 ${r.v}）`);
    if (r.tick && /_block_/.test(id)) ok(r.run === 0, `${id}：ふだんは動かない（受けた時だけゆれる。gimmick.js で見る）・1コマの計算 ${r.ms} ミリ秒`);
    else if (r.tick && /_bulb_/.test(id)) ok(r.run > .01, `${id}：光がゆっくり明るくなったり暗くなったりする（走る速さとは関係ない。光る技は gimmick.js で見る） ${r.run}・1コマの計算 ${r.ms} ミリ秒`);
    else if (r.tick) ok(r.run > .05, `${id}：走ると動く ${r.run}・1コマの計算 ${r.ms} ミリ秒`);
    if (r.far) ok(r.far < 2.2 && r.low > -.05, `${id}：布の点は体から ${r.far} まで・床から ${r.low}`);
    ok(['clb', 'crawl', 'flip', 'lad', 'sld'].every(k => r.seen.includes(k)), `${id}：地形の動き ${r.seen}（z ${r.z} まで）と勝利画面を通した`);
    ok(r.sig && r.pose === true && !r.left, `${id}：外すと元どおり ${r.sig} ${JSON.stringify(r.pose)}`);
    ok(errs.length === e0, `${id}：エラーなし`);
  }
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); console.log(ng.length ? `NG ${ng.length}件` : 'ALL OK'); await b.close();
})();
