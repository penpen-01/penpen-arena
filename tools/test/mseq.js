// 監修用：モーションのコマ送り。試合の中で本当に技を出して、1こまずつ進めながら撮って1枚に並べる（軌跡や光も出る。2026-12-31）。
// argv：武器の id、技（; で区切る。技の名前か 技:時刻,時刻…。時刻を書かなければ 当たる時刻に合わせて自動。cs2 は ためきり、ja は空中から）、向き（back・side・left・front・fs。, で区切る）、出す名前
//   技のほかに idle・walk・run・charge・guard・rush・dodge・skill・sp・reload・stun も書ける
// 例：mseq.js iron_spear "idle;a1;a2" back,side spear → out/mseq-spear.png。DIST=相手との距離（0 で相手なし）・COLS・SW・PORT・CAM=近さ・GEAR=頭,体
const fs = require('fs'), { chromium } = require('playwright');
(async () => {
  const [w = 'iron_sword', ms = 'idle;a1', vs = 'back,side', out = 'a'] = process.argv.slice(2), V = vs.split(','), M = ms.split(';').filter(Boolean).map(s => { const [n, t] = s.split(':'); return [n, t ? t.split(',').map(Number) : null]; });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [], S = [+(process.env.VW || 380), +(process.env.VH || 270)];
  const run = async list => {
    const p = await b.newPage({ viewport: { width: 844, height: 390 } }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/403|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 500)); });
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
    await p.goto(`http://localhost:${process.env.PORT || 8765}/index.html?mock`); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 12000 }).catch(() => { console.log('NG', errs.slice(0, 3).join('\n')); process.exit(1); }); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(500);
    const r = await p.evaluate(([w, list, S, dist, near, gear]) => {
      const D = __dbg, me = D.player, foe = D.fighters[1], R = D.renderer, out = [], nil = { move: { x: 0, z: 0 } }, Z = 11, NOFOE = !dist; D.freeze(true); R.setPixelRatio(1); R.setSize(S[0], S[1], false);
      const shot = v => {
        const c = D.camera, q = me.pos, a = me.yaw + { back: 0, side: -Math.PI / 2, left: Math.PI / 2, front: .5, fs: -1, top: Math.PI }[v];
        if (v === 'back') { D.setCam(null); D.camTick(1); c.aspect = S[0] / S[1]; const k = near ? near / 5 : 1; if (k !== 1) { const t = me.pos.clone(); t.y += 1; c.position.lerp(t, 1 - k); } c.updateProjectionMatrix(); }
        else { const d = v === 'top' ? 3 : 5.2, h = v === 'top' ? 5 : 1.5, f = v === 'side' || v === 'left' ? .7 : .2; c.clearViewOffset && c.clearViewOffset(); c.fov = 42; c.aspect = S[0] / S[1]; c.position.set(q.x + Math.sin(a) * d + Math.sin(me.yaw) * f, q.y + h, q.z + Math.cos(a) * d + Math.cos(me.yaw) * f); c.lookAt(q.x + Math.sin(me.yaw) * f, q.y + .95, q.z + Math.cos(me.yaw) * f); c.updateProjectionMatrix(); D.setCam(() => 0); }
        c.updateMatrixWorld(); R.render(D.scene, c); return R.domElement.toDataURL('image/jpeg', .9);
      };
      for (const [m, ts, v] of list) {
        D.SPK.clear(); D.TF.clear(); for (const f of D.fighters) D.SPK.stop(f); D.fx(3); if (gear) me.setGear(...gear.split(',')); else me.setGear('none', 'none'); foe.setGear('none', 'none'); if (D.projs) for (const pr of D.projs.splice(0)) if (pr.g) D.scene.remove(pr.g);
        for (const f of [me, foe]) { Object.assign(f, { state: 'idle', st: 0, hp: 100, sta: 100, iT: 0, vy: 0, combo: 0, dodgeCd: 0, hs: 0, gauge: 3, stunDur: 0, blindT: 0, slowT: 0, burnT: 0, shockT: 0, alive: true, ground: true, buf: 0, phase: 0 }); f.kb.set(0, 0, 0); }
        for (const f of D.fighters) if (f !== me && (f !== foe || !dist)) f.pos.set(40 + f.slot * 3, 0, 40); for (const f of D.fighters) f.p.root.visible = f === me || (f === foe && !!dist && !NOFOE); if (dist) { foe.pos.set(0, 0, Z + dist); foe.yaw = Math.PI; }
        me.setWeapon(w, true); if (me.ammo !== undefined) me.ammo = 99; me.pos.set(0, 0, Z); me.yaw = 0; D.setLock(dist ? foe : null); D.setCamYaw(0); D.setCamPitch(.3);
        for (let i = 0; i < 40; i++) { D.step(1, {}); } D.camTick(90);
        const mv = m.replace(/2$/, m.startsWith('cs') || m.startsWith('charge') ? '' : '2'), full = m === 'cs2', K = D.MOVES[me.wt] && D.MOVES[me.wt][mv]; let inp = {}, T = ts;
        if (K) { if (m === 'ja') { me.pos.y = 1.9; me.ground = false; me.vy = 1; } me.inAim = null; me.startMove(mv, full ? 2 : 1); const h = K.hits[0].t, h2 = K.hits[K.hits.length - 1].t, d = K.dur; T = T || (K.hits.length > 1 && h2 - h > .1 ? [h * .5, h, (h + h2) / 2, h2, h2 + .06, (h2 + d) / 2] : [h * .5, h - .03, h + .02, h + .07, h + .16, (h + d) / 2 + .08]); }
        else { inp = { cwalk: { charge: true, move: { x: .7, z: .7 } }, walk: { move: { x: 0, z: 1 } }, run: { move: { x: 0, z: 1 }, dash: true }, charge: { charge: true }, guard: { guard: true }, dodge: { dodge: true, move: { x: 1, z: 0 } }, skill: { skill: true }, sp: { special: true }, step: { step: true } }[m] || {}; if (m === 'reload') { me.ammo = 0; me.doReload(); } if (m === 'stun') { me.state = 'stun'; me.st = 0; me.stunDur = .5; } T = T || (m === 'skill' ? [.08, .16, .22, .3, .38, .5, .65, .85] : m === 'sp' ? [.3, 1, 2, 2.7, 3.02, 3.15, 3.3, 3.7] : m === 'dodge' ? [.04, .1, .18, .28] : m === 'idle' ? [0, .5] : [.1, .3, .5, .7]); }
        let t = 0; const L = [];
        for (const x of T) { while (t < x - 1e-4) { D.step(1, inp); if (m === 'skill' || m === 'sp' || m === 'dodge' || m === 'step') inp = {}; if (dist) foe.update(1 / 60, nil); D.fx(1 / 60); D.camTick(1); t += 1 / 60; } L.push([x.toFixed(2), shot(v)]); }
        out.push([m + ' ' + v, L]);
      }
      return out;
    }, [w, list, S, process.env.DIST === undefined ? 2.2 : +process.env.DIST, +(process.env.CAM || 0), process.env.GEAR || '']);
    await p.close(); return r;
  };
  const L = M.flatMap(([m, t]) => V.map(v => [m, t, v])), n = Math.min(3, L.length), res = (await Promise.all(Array.from({ length: n }, (_, i) => run(L.filter((_, j) => j % n === i))))), all = L.map((_, i) => res[i % n][Math.floor(i / n)]);
  const cols = +(process.env.COLS || Math.max(...all.map(a => a[1].length))), q = await b.newPage({ viewport: { width: +(process.env.SW || Math.min(2000, cols * 330)), height: 400 } }), JP = fs.readFileSync('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf').toString('base64');
  await q.setContent(`<style>@font-face{font-family:J;src:url(data:font/ttf;base64,${JP})}body{margin:0;background:#fbf8f0;font:13px J}.r{display:grid;grid-template-columns:repeat(${cols},1fr);gap:3px;margin-bottom:5px}img{width:100%;display:block}</style>` + all.map(([n, L]) => `<div>${w} ${n}</div><div class="r">${L.map(([t, u]) => `<div>${t}<img src="${u}"></div>`).join('')}</div>`).join(''));
  await q.waitForTimeout(150); await q.screenshot({ path: __dirname + `/out/mseq-${out}.png`, fullPage: true }); console.log(errs.length ? [...new Set(errs)].slice(0, 6).join('\n') : 'NO ERRORS'); await b.close();
})();
