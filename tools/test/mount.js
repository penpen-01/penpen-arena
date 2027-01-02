// 対戦の舞台 2番「おもちゃの山」（js/stage2.js・CPU の道案内 js/nav.js）：なし＝しくみ（登り道・はね台・橋・トンネル・すべり台・柵・当たりと形の高さ・始まりの場所・かんむり・CPU が登る）。約25秒
// 場所は「角度 t（度）と まん中からの長さ r」。山は180度で同じ形なので、両がわを調べる
const fs = require('fs'), { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 480, height: 270 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error' && !/fonts|403|ERR_/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 30000 });
  let ng = 0; const ok = (v, n, x) => { if (!v) ng++; console.log((v ? 'OK ' : 'NG ') + n + (x === undefined ? '' : '  ' + JSON.stringify(x).slice(0, 900))); };
  const start = (r, lv) => p.evaluate(([r, lv]) => { const D = __dbg; D.freeze(false); D.save.cpu.stg = 2; D.save.cpu.rule = r; D.startLocal('cpu'); D.freeze(true); }, [r, lv]);
  const base = await p.evaluate(() => __dbg.colliders.length);
  // 始まりの場所（ルールごと）：地面の上・物の中でない・柵の中
  for (const r of ['duel', 'team', 'score', 'surv']) { await start(r); const s = await p.evaluate(() => __dbg.fighters.map(f => { const D = __dbg, g = D.groundAt(f.pos.x, f.pos.z, f.pos.y + .3); return [Math.abs(f.pos.y - g) < .15, !D.insideSolid(f.pos.clone().setY(f.pos.y + .6)), !D.STG.at.bound(f.pos.clone(), .5), +f.pos.y.toFixed(1)]; })); ok(s.every(v => v[0] && v[1] && v[2] && v[3] === 1.3), `始まりの場所（${r}）は 草地の上`, s); }
  await p.evaluate(() => {
    window.D = __dbg; window.M = D.STK.mt; for (const f of D.fighters) if (f !== D.player) { f.dummy = true; f.pos.set(0, -50, 0); f.hp = f.max; f.alive = false; f.p.root.visible = false; } const P = D.player; P.setGear('none', 'none');
    window.at = (t, r) => M.P(t, r); window.put = (t, r, y) => { const q = at(t, r); P.pos.set(q[0], y, q[1]); P.vy = 0; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); P.cv && P.cv.set(0, 0, 0); P.state = 'idle'; P.sld = null; P.sldV = P.sldT = 0; P.iT = 0; P.sta = 100; P.hp = P.max; D.step(4); };
    window.now = () => [P.pos.x, P.pos.y, P.pos.z].map(v => +v.toFixed(2)); window.trap = () => D.insideSolid(P.pos.clone().setY(P.pos.y + .6));
    // pts：[角度, 長さ, 跳ぶか]
    window.go = (pts, n = 200) => { for (const q of pts) { const g = at(q[0], q[1]); for (let i = 0; i < n; i++) { const dx = g[0] - P.pos.x, dz = g[1] - P.pos.z, d = Math.hypot(dx, dz); if (d < .4 && P.ground) break; D.step(1, { move: { x: dx / d, z: dz / d }, jump: !!q[2] && P.ground && d < 2 }); } } return now(); };
  });
  const s0 = await p.evaluate(() => ({ n: D.colliders.length, ch: D.chests.filter(c => c.g.visible).length, root: D.STG.cur.root.visible })); ok(s0.root && s0.ch === 2, '舞台が入れかわる（宝箱は始め2つ）', s0);
  for (const q of [0, 180]) {
    const r = await p.evaluate(q => {
      const R = {}, P = D.player, Ri = t => 11 - 7.2 * t / 150, air = (t, r, y1, n = 110) => { const g = at(t, r); let top = 0; for (let i = 0; i < n; i++) { const dx = g[0] - P.pos.x, dz = g[1] - P.pos.z, d = Math.hypot(dx, dz); top = Math.max(top, P.pos.y); D.step(1, { move: d > .3 && (P.pos.y > y1 || P.vy > 0) ? { x: dx / d, z: dz / d } : { x: 0, z: 0 } }); if (i > 12 && P.ground) break; } return [now()[1], +top.toFixed(1)]; };
      // 道：下から頂上まで歩く（跳ばない）。途中の高さも見る
      put(q - 4, 12.4, 1.35); R.道 = []; for (let t = 4; t <= 150; t += 6) { go([[q + t, Ri(t) + 1.5]]); if (t % 24 === 4) R.道.push(now()[1]); } go([[q + 154, 3]]); R.道.push(now()[1]);
      // 道から 段へ歩いて移れる
      put(q + 47, Ri(47) + 1, 3.7); R.段1 = go([[q + 42, 8.4], [q + 30, 8.4]])[1]; put(q + 96, Ri(96) + 1, 6); R.段2 = go([[q + 91, 6], [q + 78, 6.1]])[1];
      // はね台：草地 → オレンジの段・段 → 黄色の段・黄色の段 → 頂上
      for (const [n, t, r, y, t2, r2] of [['台1', 72, 11.95, 1.3, 70, 8.9], ['台2', 188, 9.55, 3.6, 188, 5.9], ['台3', 238, 6.05, 5.9, 238, 3]]) { put(q + t + 9, r, y); go([[q + t, r]], 24); R[n] = air(q + t2, r2, y + 1); }
      // 低い橋（外の草地 → 内がわの草地）・積み木から 高い橋 → オレンジの段・みぞから 跳んで上がる
      put(q - 13, 18.6, 1.4); R.低い橋 = go([[q - 13, 15.6], [q - 13, 11.8]])[1]; put(q + 107, 18.3, 1.4); R.高い橋 = [go([[q + 113.6, 18.35, 1]])[1], go([[q + 121, 18.3, 1]])[1], go([[q + 121, 14.2]])[1], go([[q + 121, 10]])[1]];
      put(q + 40, 14.9, .1); R.みぞ = [now()[1], go([[q + 40, 17.3, 1]])[1]]; put(q + 40, 14.9, .1); R.みぞ内 = go([[q + 40, 12.3, 1]])[1];
      // 橋の下・高い橋の下を みぞの底で くぐる
      put(q - 24, M.Mi(q - 24) + 1.35, .1); let hi = 0; for (let t = -20; t <= 132; t += 4) { go([[q + t, M.Mi(q + t) + 1.35]]); hi = Math.max(hi, P.pos.y); } R.みぞを回る = [+hi.toFixed(2), +Math.hypot(P.pos.x - at(q + 132, M.Mi(q + 132) + 1.35)[0], P.pos.z - at(q + 132, M.Mi(q + 132) + 1.35)[1]).toFixed(2)];
      // トンネル：まん中の部屋を通って 反対がわへ
      put(q + 96, 14.6, .1); R.トンネル = go([[q + 96, 3], [q + 276, 3], [q + 276, 14.6]], 500); R.トンネル.push(Math.abs(Math.hypot(R.トンネル[0], R.トンネル[2]) - 14.6) < .6);
      // すべり台：頂上から 外の草地まで。お腹ですべる
      put(q + 168, 2.4, 8.4); let sl = 0, no = 0, i = 0, d = at(q + 164, 5); for (; i < 400; i++) { const dx = d[0] - P.pos.x, dz = d[1] - P.pos.z, l = Math.hypot(dx, dz); D.step(1, { move: P.sld || sl ? { x: 0, z: 0 } : { x: dx / l, z: dz / l } }); if (P.sld) { sl++; no = 0; } else if (sl && ++no > 12) break; } D.step(40); R.すべり台 = [+(sl / 60).toFixed(1), now()[1], +Math.hypot(P.pos.x, P.pos.z).toFixed(1)];
      return R;
    }, q);
    const n = q ? '南' : '北', near = (v, y) => Math.abs(v - y) < .12; ok(near(r.道[r.道.length - 1], 8.3) && r.道.every((v, i) => !i || v > r.道[i - 1]), `${n}：道を歩いて 頂上まで登れる`, r.道); ok(near(r.段1, 3.6) && near(r.段2, 5.9), `${n}：道の途中から 段へ歩いて移れる`, [r.段1, r.段2]);
    ok(r.台1[0] > 3.5 && near(r.台2[0], 5.9) && near(r.台3[0], 8.3), `${n}：はね台3つで 1段ずつ上がれる（着いた高さ・いちばん高い所）`, [r.台1, r.台2, r.台3]); ok(near(r.低い橋, 1.3) && near(r.高い橋[1], 3.6) && near(r.高い橋[3], 3.6), `${n}：低い橋をわたれる・積み木から高い橋でオレンジの段へ`, [r.低い橋, r.高い橋]);
    ok(r.みぞ[0] < .1 && near(r.みぞ[1], 1.3) && near(r.みぞ内, 1.3), `${n}：みぞの底は 0m。どちらがわへも 跳んで上がれる`, [r.みぞ, r.みぞ内]); ok(r.みぞを回る[0] < .1 && r.みぞを回る[1] < .6, `${n}：みぞの底を 橋の下をくぐって回れる`, r.みぞを回る);
    ok(r.トンネル[3] && r.トンネル[1] < .1, `${n}：トンネルで 山の反対がわへ出られる`, r.トンネル); ok(r.すべり台[0] > .8 && r.すべり台[0] < 4 && near(r.すべり台[1], 1.3) && r.すべり台[2] > 16, `${n}：すべり台で 頂上から外の草地へ（秒・高さ・まん中から）`, r.すべり台);
  }
  // 柵：24の向きへ、歩く・回避・ふっとばし・はね台から飛んで出ようとしても 出られない
  const fe = await p.evaluate(() => { const P = D.player; let far = -9, low = 9, inS = 0; for (let t = 0; t < 360; t += 15) for (const k of [0, 1, 2]) { put(t, M.Ro(t) - 1.6, 1.35); if (P.pos.y > 2) put(t + 5, M.Ro(t + 5) - 1.2, 1.35); const u = at(t, 1); for (let i = 0; i < 70; i++) { if (k === 2 && i % 20 === 0) { P.kb.set(u[0] * 22, 0, u[1] * 22); P.vy = 7; } D.step(1, { move: { x: u[0], z: u[1] }, dodge: k === 1 && i % 30 === 0, jump: i % 25 === 0 }); far = Math.max(far, Math.hypot(P.pos.x, P.pos.z) - M.Ro(M.tOf(P.pos.x, P.pos.z))); low = Math.min(low, P.pos.y); } if (trap()) inS++; } return { far: +far.toFixed(2), low: +low.toFixed(2), inS }; }); ok(fe.far < 0 && fe.low > -.05 && !fe.inS, '柵の外へ 出られない・はまらない（ふちからの長さ）', fe);
  // 当たりと見える形の高さ
  const gh = await p.evaluate(() => { D.STG.cur.root.updateMatrixWorld(true); const T = window.THREE, ray = new T.Raycaster(), L = []; D.STG.cur.root.traverse(o => { if (o.isMesh && !/dec|glow|far/.test(o.name)) L.push(o); }); const bad = []; let n = 0; for (let x = -20; x <= 20; x += .5) for (let z = -20; z <= 20; z += .5) { if (Math.hypot(x, z) > M.Ro(M.tOf(x, z)) - .8) continue; n++; const g = D.groundAt(x + .013, z + .017, 12); let best = 9, y = -1; for (const [a, b] of [[0, 0], [.25, 0], [-.25, 0], [0, .25], [0, -.25]]) { ray.set(new T.Vector3(x + a + .013, 12, z + b + .017), new T.Vector3(0, -1, 0)); const h = ray.intersectObjects(L, false)[0], v = h ? h.point.y : -1; if (Math.abs(g - v) < best) { best = Math.abs(g - v); y = v; } if (best < .25) break; } if (best > .25) bad.push([Math.round(M.tOf(x, z)), +Math.hypot(x, z).toFixed(1), +g.toFixed(2), +y.toFixed(2)]); } return { n, bad: bad.length, L: bad.slice(0, 40) }; }); ok(gh.bad < gh.n * .01, `当たりと見える形の高さが そろっている（ちがう点 1% まで。${gh.n}点）`, gh);
  // かんむり：立っている間 技ゲージがはやくたまる
  const kg = await p.evaluate(() => { const P = D.player, t = (r, y) => { put(20, r, y); P.gauge = 0; D.step(120); return +P.gauge.toFixed(2); }; return [t(.2, 8.7), t(2.9, 8.35)]; }); ok(kg[0] > kg[1] * 2.5 && kg[0] < .8, 'かんむりの上では 技ゲージが はやくたまる（2秒で。となりとくらべる）', kg);
  // 道案内の表：始まりの場所 → 頂上・宝箱の全部へ道がある／頂上から全部へもどれる
  const nv = await p.evaluate(() => { const V = D.STG.nav(), C = D.STG.at.chests, S = D.STG.at.seats.all, o = a => ({ x: a[0], y: a[2], z: a[1] }), no = []; for (const s of S) for (const c of C) if (!V.find(o(s), o(c))) no.push([s, c]); for (const c of C) if (!V.find(o(C[0]), o(c)) || !V.find(o(c), o(C[0]))) no.push(['top', c]); for (const s of S) if (!V.find(o(s), o(C[0]), 4)) no.push(['はね台なし', s]); return { n: V.nodes.length, no }; }); ok(!nv.no.length && nv.n > 500, 'CPU の道の表：始まり・頂上・宝箱が 全部つながっている（はね台なしでも頂上へ）', nv);
  // CPU が頂上の相手の所へ登る（強さ4段階 × 始まりの4か所。秒）
  await start('surv'); const cp = await p.evaluate(() => { const D = __dbg, R = {}, P = D.player, S = D.STG.at.seats.all; for (const o of D.fighters.slice(2)) { o.hp = 0; o.alive = false; o.p.root.visible = false; } for (let lv = 0; lv < 4; lv++) { R[lv] = []; for (const s of S) { const f = D.fighters[1]; f.lv = lv; f.setWeapon('iron_sword', true); f.pos.set(s[0], s[2] + .05, s[1]); f.state = 'idle'; f.ai.nv = null; f.ai.kg = null; f.ai.target = null; f.hp = f.max; f.sld = null; let i = 0; for (; i < 2400; i++) { P.pos.set(0, 8.65, 0); P.hp = P.max; P.kb.set(0, 0, 0); P.state = 'idle'; f.hp = f.max; f.update(1 / 60, D.aiInput(f, 1 / 60)); D.step(1); if (f.pos.y > 8.2 && f.ground) break; } R[lv].push(i < 2400 ? +(i / 60).toFixed(1) : 'x' + f.pos.toArray().map(v => v.toFixed(1))); } } return R; }); ok(Object.values(cp).every(l => l.every(v => typeof v === 'number')), 'CPU が頂上まで登る（強さごと。秒）', cp);
  // 相手が はね台の上にいる時に追いつき、そのあと相手が遠くへ行く：はね台で跳ね続けないで、追いかける（前は、跳ねている間 道を決めなおせず、時間切れまで跳ねていた）
  const pd = await p.evaluate(() => { const D = __dbg, R = [], P = D.player, M = D.STK.mt; for (const [t, r, y] of [[72, 11.95, 1.6], [188, 9.55, 3.9], [238, 6.05, 6.2]]) for (let lv = 0; lv < 4; lv++) { const f = D.fighters[1], a = M.P(t, r), b = M.P(t + 180, 18); f.lv = lv; f.pos.set(a[0], y + .1, a[1]); f.vy = 0; f.kb.set(0, 0, 0); f.vel.set(0, 0, 0); f.state = 'idle'; f.ai.nv = null; f.ai.kg = { t: 99, on: false }; f.ai.target = null; f.sld = null; let i = 0; for (; i < 900; i++) { const q = i < 30 ? [a[0], y, a[1]] : [b[0], 1.3, b[1]]; P.pos.set(...q); P.hp = P.max; P.kb.set(0, 0, 0); P.state = 'idle'; P.ground = true; f.hp = f.max; f.update(1 / 60, D.aiInput(f, 1 / 60)); D.step(1); if (i > 30 && Math.hypot(f.pos.x - a[0], f.pos.z - a[1]) > 3) break; } R.push(i < 900 ? +((i - 30) / 60).toFixed(1) : 'x'); } return R; }); ok(pd.every(v => typeof v === 'number' && v < 6), 'CPU が はね台で跳ね続けない（台3つ × 強さ4段階。はなれるまでの秒）', pd);
  const hm = await p.evaluate(() => { const D = __dbg; D.goHome(); return { n: D.colliders.length, i: D.STG.i, root: D.STG.made[2].root.visible }; }); ok(hm.n === base && !hm.i && !hm.root, 'ホームにもどると 0番の当たりにもどる', [hm, base]);
  console.log(errs.length ? 'NG ' + [...new Set(errs)].join('\n') : 'NO ERRORS'); console.log(ng ? `NG が ${ng}` : 'ぜんぶ OK'); await b.close();
})();
