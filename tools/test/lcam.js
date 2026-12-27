// ロック中のカメラ（js/game.js の lockView・bossCamera・lockFrame・SEE の2つ目の丸）。argv：map（本物の1人用マップの 600か所で、ロックした敵が画面に映るか）・move（壁ぎわで動きながら：急にとばない・行ったり来たりしない）・boss（大ボス戦：床の赤い印とボスが見えるか。画像 out/lcam-boss-*.png）・shot（map でいちばん悪かった所の画像 out/lcam-bad-*.png）
const fs = require('fs'), { chromium } = require('playwright'), { prepare } = require('./solo-room.js'), args = process.argv.slice(2), run = k => !args.length || args.includes(k), tag = process.env.TAG || '';
let ng = 0; const ok = (v, name, info) => { if (!v) ng++; console.log(v ? 'OK' : 'NG', name, info === undefined ? '' : JSON.stringify(info).slice(0, 700)); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 844, height: 390 } }), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if ((m.type() === 'error' && !/ERR_|403/.test(m.text())) || m.text().includes('[solo.js]')) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' }));
  await prepare(page); if (process.env.OLD) await page.route('**/js/game.js*', r => r.fulfill({ contentType: 'application/javascript', path: process.env.OLD }));   // 前の game.js とくらべるとき
  await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title');
  await page.click('#t-tap'); await page.click('#h-solo'); await page.waitForSelector('#solo-go');
  await page.evaluate(() => {
    const G = PenGame, D = __dbg, start = G.solo.start, T = G.THREE; D.freeze(true); G.solo.start = run => { window.__run = run; run.spawn = { x: 7.5, z: 46, y: 0, yaw: 0 }; return start(run); };
    window.__soloSeed = 3080; document.querySelector('#solo-go').click();
    window.__dummy = (x, y, z, r, h) => { G.enemy.clear(); const g = new T.Mesh(G.util.BX(r * 2, h, r * 2), G.util.M(0xff5a5a)); g.position.y = h / 2; return G.enemy.add({ mesh: g, name: 'まと', x, y, z, r, h, hp: 999, weight: 99, bar: false }); };
    // 敵が本当に見えているか：小さい画面（211×98）に描いて、敵の色（紫）の点を数える。戻り値は、何もかくす物がないときに見えるはずの点に対する割合。壁・自分の体・画面の外は、どれも「見えない」になる
    const rt = new T.WebGLRenderTarget(211, 98), buf = new Uint8Array(211 * 98 * 4), mat = new T.MeshBasicMaterial({ color: 0xff00ff, fog: false }), side = new T.PerspectiveCamera(60, 211 / 98, .1, 200);
    const count = cam => { const R = G.renderer, o = R.getRenderTarget(); R.setRenderTarget(rt); R.render(G.scene, cam); R.readRenderTargetPixels(rt, 0, 0, 211, 98, buf); R.setRenderTarget(o); let n = 0; for (let i = 0; i < buf.length; i += 4) if (buf[i] > 150 && buf[i + 1] < 90 && buf[i + 2] > 150) n++; return n; };
    window.__see = e => { const m = e.mesh, o = m.material, sh = G.renderer.shadowMap.autoUpdate; G.renderer.shadowMap.autoUpdate = false; m.material = mat; const C = D.camera; C.updateMatrixWorld(); const n = count(C);
      const L = C.position.distanceTo(new T.Vector3(e.pos.x, e.pos.y + e.h / 2, e.pos.z)), px = 98 / (2 * L * Math.tan(C.fov * Math.PI / 360)); m.material = o; G.renderer.shadowMap.autoUpdate = sh; return Math.min(1, n / (e.r * 2 * e.h * px * px)); };
    // 自分が見えているか：自分を消して描いた絵と、ちがう点の数（画面の点の何%か）
    const buf2 = new Uint8Array(buf.length); window.__seeMe = () => { const R = G.renderer, C = D.camera, sh = R.shadowMap.autoUpdate, g = G.player.p.root; R.shadowMap.autoUpdate = false; count(C); buf2.set(buf); const v = g.visible; g.visible = false; count(C); g.visible = v; R.shadowMap.autoUpdate = sh; let n = 0; for (let i = 0; i < buf.length; i += 4) if (Math.abs(buf[i] - buf2[i]) + Math.abs(buf[i + 1] - buf2[i + 1]) + Math.abs(buf[i + 2] - buf2[i + 2]) > 24) n++; return n / (211 * 98) * 100; };
  });
  await page.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');

  if (run('map') || run('shot')) {
    const r = await page.evaluate(() => {
      const G = PenGame, D = __dbg, P = G.player, C = G.col; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, R = { n: 0, hid: 0, off: 0, tight: 0, tightHid: 0, near: 0, bad: [], deep: 0 };
      const stand = (x, z, y0) => { const y = C.groundAt(x, z, y0); return y > -1 && C.ceilAt(x, z, y) - y > 1.8 && [[.6, 0], [-.6, 0], [0, .6], [0, -.6]].every(([a, b]) => Math.abs(C.groundAt(x + a, z + b, y + .5) - y) < .2) ? y : null; };
      for (let i = 0; i < 60000 && R.n < 600; i++) {
        const x = -45 + 95 * rnd(), z = -10 + 80 * rnd(), y = stand(x, z, [.3, 6.3, 12, 30][Math.floor(rnd() * 4)]); if (y == null) continue;
        const a = rnd() * 6.283, d = 2.2 + 6 * rnd(), ex = x + Math.sin(a) * d, ez = z + Math.cos(a) * d, ey = stand(ex, ez, y + .5); if (ey == null || Math.abs(ey - y) > 1.2) continue;
        P.pos.set(x, y, z); P.vy = 0; P.yaw = a; const e = __dummy(ex, ey, ez, .5, 1.5); D.setLock(null); D.step(2); if (Math.hypot(P.pos.x - x, P.pos.z - z) > .05 || Math.hypot(e.pos.x - ex, e.pos.z - ez) > .05) continue;   // 壁や物の中に置いてしまった（押し出された）所は、本物の試合にはない
        if (!D.lockSees(e)) continue;
        // 壁ぎわ・物の近くだけ（うしろか横 4m のどこかに物がある）
        const o = P.pos.clone(); o.y += 1.4; let wall = 9; for (let k = 0; k < 8; k++) wall = Math.min(wall, C.segHit(o, new G.THREE.Vector3(Math.sin(k * .785), 0, Math.cos(k * .785)), 9, 1)); if (wall > 4) continue;
        D.setLock(null); D.setCamYaw(a + 2.4 * (rnd() - .5)); D.setCamPitch(.27); D.camTick(1); D.setLock(e); D.step(1); const t0 = performance.now(); D.camTick(110); const ms = (performance.now() - t0) / 110; R.ms = (R.ms || 0) + ms / 600; R.msMax = Math.max(R.msMax || 0, ms);
        const v = __see(e), S = D.camS, t = S.d < 3.2; R.sum = (R.sum || 0) + v; if (v < .35) R.poor = (R.poor || 0) + 1; const me = __seeMe(); if (me < .5) { R.noMe = (R.noMe || 0) + 1; (R.badMe = R.badMe || []).push([x, y, z, ex, ey, ez, a].map(v => +v.toFixed(2))); } if (me > 25) R.big = (R.big || 0) + 1; R.n++; if (t) R.tight++; if (S.d < 1.6) R.near++;
        if (v < .06) { R.hid++; if (t) R.tightHid++; const q = new G.THREE.Vector3(e.pos.x, e.pos.y + 1, e.pos.z).project(D.camera); if (Math.abs(q.y) > .9 || Math.abs(q.x) > .95) R.off++; R.bad.push([x, y, z, ex, ey, ez, a].map(v => +v.toFixed(2))); }
        if (Math.asin(-D.camera.getWorldDirection(new G.THREE.Vector3()).y) > .8) R.deep++;
      }
      D.setLock(null); R.pct = +(R.hid / R.n * 100).toFixed(1); R.poor = +((R.poor || 0) / R.n * 100).toFixed(1); R.sum = +(R.sum / R.n).toFixed(2); return R; });
    const { bad, badMe, ...R } = r; R.noMe = R.noMe || 0; R.big = R.big || 0; R.ms = +R.ms.toFixed(3); R.msMax = +R.msMax.toFixed(3); console.log(JSON.stringify(R)); ok(R.n === 600 && R.pct < 1.5, '壁ぎわや物の近くでも、ロックした敵が画面に映る（映らない所の割合 %）', R.pct); ok(R.noMe / R.n < .01, '自分も画面に映っている（映らない所の数）', R.noMe); ok(R.poor < 8, 'ほとんどかくれている所（見えるはずの広さの 35% より少ない）の割合 %', R.poor); fs.writeFileSync(__dirname + '/out/lcam-bad.json', JSON.stringify(bad)); fs.writeFileSync(__dirname + '/out/lcam-badme.json', JSON.stringify(badMe || []));
    if (run('shot')) { const L = JSON.parse(fs.readFileSync(process.env.BAD || __dirname + '/out/lcam-bad.json', 'utf8')); for (let i = 0; i < Math.min(6, L.length); i++) { await page.evaluate(([x, y, z, ex, ey, ez, a]) => { const D = __dbg, P = PenGame.player; P.pos.set(x, y, z); P.yaw = a; const e = __dummy(ex, ey, ez, .5, 1.5); D.setLock(null); D.setCamYaw(a); D.camTick(1); D.setLock(e); D.step(1); D.camTick(120); }, L[Math.floor(i * L.length / 6)]); await page.waitForTimeout(250); await page.screenshot({ path: `${__dirname}/out/lcam-bad${tag}-${i}.png` }); } }
  }

  if (run('move')) {
    // 動きながら：壁ぎわで敵のまわりを歩く。カメラが急にとばない・左右に行ったり来たりしない・敵が映り続ける
    const r = await page.evaluate(() => {
      const G = PenGame, D = __dbg, P = G.player, C = G.col, T = G.THREE; let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, R = { runs: 0, sec: 0, jump: 0, spin: 0, flip: 0, hid: 0, frames: 0, maxStep: 0 };
      const ok = (x, z, y) => Math.abs(C.groundAt(x, z, y + .5) - y) < .3 && C.ceilAt(x, z, y) - y > 1.8;
      for (let i = 0; i < 90000 && R.runs < 200; i++) {
        const x = -45 + 95 * rnd(), z = -10 + 80 * rnd(), y = C.groundAt(x, z, [.3, 6.3, 12][i % 3]), a = rnd() * 6.283, d = 2.5 + 7.5 * rnd(), ex = x + Math.sin(a) * d, ez = z + Math.cos(a) * d; if (y < -1 || !ok(x, z, y) || !ok(ex, ez, y)) continue;
        P.pos.set(x, y, z); P.vy = 0; const e = __dummy(ex, y, ez, .5, 1.5); D.setLock(null); D.step(2); if (Math.hypot(P.pos.x - x, P.pos.z - z) > .05 || Math.hypot(e.pos.x - ex, e.pos.z - ez) > .05 || !D.lockSees(e)) continue; const o = P.pos.clone(); o.y += 1.4; let wall = 9; for (let k = 0; k < 8; k++) wall = Math.min(wall, C.segHit(o, new T.Vector3(Math.sin(k * .785), 0, Math.cos(k * .785)), 9, 1)); if (wall > 3) continue;
        D.setLock(null); D.setCamYaw(a); D.camTick(1); D.setLock(e); D.camTick(90); R.runs++; let dir = rnd() < .5 ? 1 : -1, p0 = D.camera.position.clone(), l0 = P.pos.clone(), ly = 0, last = 0;
        for (let f = 0; f < 240; f++) {
          if (f % 80 === 79) dir = -dir; const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, L = Math.hypot(dx, dz), nx = -dz / L * dir + dx / L * (L - d) * .3, nz = dx / L * dir + dz / L * (L - d) * .3;
          D.step(1, { move: { x: nx, z: nz } }); if (!D.lockT || P.pos.y < y - 1) break; D.camTick(1); R.frames++;
          const v = D.camera.position.distanceTo(p0) - P.pos.distanceTo(l0); R.maxStep = Math.max(R.maxStep, v); if (v > .8) R.jump++; p0.copy(D.camera.position); l0.copy(P.pos);
          const c = D.camS.ly || 0; if (c !== ly) { if (c * ly < 0 && f - last < 60) R.flip++; ly = c; last = f; R.spin++; } if (f % 12 === 0 && D.lockSees(e)) { R.look = (R.look || 0) + 1; const v = __see(e); R.sum = (R.sum || 0) + v; if (v < .35) R.poor = (R.poor || 0) + 1; if (D.camS.d < 1.6) R.near = (R.near || 0) + 1; if (v < .06) { R.hid++; const q = new T.Vector3(e.pos.x, e.pos.y + 1, e.pos.z).project(D.camera), S = D.camS; (R.at = R.at || []).push([R.runs, f, 'xy', +q.x.toFixed(2), +q.y.toFixed(2), 'd', +S.d.toFixed(1), 'ly', S.ly || 0, +(S.lys || 0).toFixed(2), 'pw', +(S.pw || 0).toFixed(2), 'see', +(D.SEE.k2 || 0).toFixed(1), 'L', +L.toFixed(1), P.pos.toArray().map(v => +v.toFixed(1)).join(), [e.pos.x, e.pos.z].map(v => +v.toFixed(1)).join()].join(' ')); } }
        }
      }
      D.setLock(null); R.sec = +(R.frames / 60).toFixed(0); for (const k of ['hid', 'poor', 'near']) R[k] = +((R[k] || 0) / R.look * 100).toFixed(1); R.sum = +(R.sum / R.look).toFixed(2); R.maxStep = +R.maxStep.toFixed(2); return R; });
    const { at, ...R } = r; console.log(JSON.stringify(R)); if (process.env.AT) console.log((at || []).join('\n')); ok(r.jump === 0, '1コマで 0.8m より多く動かない（寄る速さの上限は1コマ 0.3m と、回りこむ分）', r.maxStep); ok(r.flip / r.sec < .05, '左右に行ったり来たりしない（1秒あたり）', +(r.flip / r.sec).toFixed(3)); ok(r.hid < 1, '動いている間も敵が映る（映らない %）', r.hid); ok(r.poor < 3, '動いている間、ほとんどかくれている（%）', r.poor);
  }
  if (run('boss')) {
    // 本物のキング戦で：技ごとに予告の 0.7 のところで止めて撮る。印＝床の赤い印の上の点が、画面（上の棒・下の欄を除く）に入っている割合と、つぶれ方（たて÷よこ。1 で真上から）
    await page.evaluate(() => { window.__step = (n = 1, inp) => { __dbg.step(n, inp); __run.update(n / 60, PenGame); __dbg.fx(n / 60); }; }); await page.evaluate(require('./solo-climb.js'));
    const names = [['slam', 'たたきつけ', 5, 'rush'], ['rush', '突進', 9, 'jump'], ['toss', 'ばらまき', 9, 'rush'], ['jump', 'ばねジャンプ', 9, 'toss'], ['spin', '盾でぐるぐる', 3.6, 'jump'], ['edge', 'ふちを背に', 5, 'rush']], R = [];
    for (const [k, label, dist, prev] of names) {
      const v = await page.evaluate(([k, dist, prev]) => {
        const G = PenGame, D = __dbg, E = G.enemy, T = G.THREE; let P = G.player; const step = (n, inp) => { for (let i = 0; i < n; i++) { D.step(1, inp && inp()); __run.update(1 / 60, G); D.fx(1 / 60); D.camTick(1); } };
        if (!G.boss.enemy) {
          G.solo.end('quit'); __run.spawn = { x: 50.4, y: 0, z: 86, yaw: Math.PI / 2 }; const st = G.solo.start; document.querySelector('#solo-go').click(); P = G.player; for (const e of E.list) e.damage(100); step(121);
          P.pos.set(84, 26, 48); step(1); __castleKey(); P.pos.set(-39, 43, 65); __clearSummit(); P.pos.set(-39, 43, 68); step(1); P.pos.set(50.4, 0, 86); step(66); for (let i = 0; i < 200 && !G.cine.active; i++) step(1, () => ({ move: { x: .95, z: -.3 } })); document.querySelector('#cine-skip').click(); step(5);
        }
        const e = G.boss.enemy, d = e.data, rug = { x: 71, z: 80 }; D.setLock(null); for (let i = 0; i < 900 && d.phase !== 'walk'; i++) step(1); P.hp = 100;
        e.pos.set(rug.x + (k === 'edge' ? 6 : 5), 0, rug.z); e.yaw = k === 'spin' ? Math.PI / 2 : -Math.PI / 2; P.pos.set(k === 'edge' ? rug.x - 11.5 : e.pos.x - dist, 0, rug.z + .5); P.vy = 0; if (k === 'edge') e.pos.x = P.pos.x + 6; D.setCamYaw(Math.PI / 2); D.setLock(e);
        const hold = P.pos.clone(); d.move = prev; d.time = -.9; d.phase = 'walk'; const want = k === 'edge' ? 'slam' : k; for (let i = 0; i < 500 && !(d.phase === 'tell' && d.move === want && d.time > .62); i++) { P.pos.copy(hold); P.hp = 100; step(1); if (d.phase === 'tell' && d.move !== want) { d.phase = 'walk'; d.move = prev; d.time = 0; } }
        const C = D.camera; C.updateMatrixWorld(); let n = 0, inn = 0, x0 = 9, x1 = -9, y0 = 9, y1 = -9; const mk = []; G.solo.root.traverse(m => { if (/^(king-target|king-line|toy-target)$/.test(m.name) && m.visible) mk.push(m); });
        for (const m of mk) m.updateWorldMatrix(true, false); for (const m of mk) for (let a = -.95; a < 1; a += .19) for (let b = -.95; b < 1; b += .19) { if (m.name !== 'king-line' && a * a + b * b > 1) continue; const q = m.localToWorld(m.name === 'king-line' ? new T.Vector3(a / 2, 0, b / 2) : new T.Vector3(a, 0, b)), v = q.clone().project(C); n++; if (v.z < 1 && Math.abs(v.x) < 1 && v.y > -.62 && v.y < .7) inn++; }
        const f = P.pos.clone(), e1 = new T.Vector3(1, 0, 0).applyQuaternion(C.quaternion), fw = C.getWorldDirection(new T.Vector3()).setY(0).normalize(), pr = v => v.clone().project(C), w = pr(f.clone().addScaledVector(e1, .5)).x - pr(f.clone().addScaledVector(e1, -.5)).x, h = pr(f.clone().addScaledVector(fw, .5)).y - pr(f.clone().addScaledVector(fw, -.5)).y, top = pr(new T.Vector3(e.pos.x, e.pos.y + e.h, e.pos.z)).y, feet = pr(f).y;
        return { k, got: d.move + ' ' + d.phase, mark: Math.round(inn / n * 100), flat: +(h * 390 / (w * 844)).toFixed(2), top: +top.toFixed(2), feet: +feet.toFixed(2), px: Math.round((pr(f.clone().setY(f.y + 1.6)).y - feet) / 2 * 390) };
      }, [k, dist, prev]);
      R.push(v); await page.waitForTimeout(200); await page.screenshot({ path: `${__dirname}/out/lcam-boss${tag}-${k}.png` }); console.log(label, JSON.stringify(v));
    }
    ok(R.every(v => v.flat > .45), '床の赤い印が、線のようにつぶれない（たて÷よこ）', R.map(v => v.flat)); ok(R.every(v => v.mark > (v.k === 'rush' || v.k === 'jump' ? 40 : 70)), '印が画面に入っている（%）', R.map(v => v.k + v.mark)); ok(R.every(v => v.feet > -.72 && v.px > 45), '自分の足が下の欄にかくれない・小さすぎない', R.map(v => [v.feet, v.px]));
  }
  console.log(errs.join('\n') || 'NO ERRORS', ng ? `NG ${ng}件` : '全部合格'); if (ng || errs.length) process.exitCode = 1; await b.close();
})().catch(e => { console.error(e); process.exit(1); });
