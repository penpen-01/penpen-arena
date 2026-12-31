// 監修用：必殺技とスキル（js/specials.js）を、試合の画面で1こまずつ撮って並べる（2026-12-31）。
// argv：武器の id（, で区切る）、時刻（, で区切る。必殺技は秒。発動は 3。スキルは k から：k.2 のように書く）、向き（back・side・front・top。, で区切る。なければ back,side）、出す名前
// 例：tech.js iron_sword 1.5,2.9,3.1,3.25,3.5 back,side sword → tools/test/out/tech-sword.png
// skill を先頭に付けるとスキル：tech.js iron_sword k.2,k.3,k.5
const fs = require('fs'), { chromium } = require('playwright');
(async () => {
  const [ws = 'iron_sword', ts = '1.5,2.9,3.12,3.25,3.6', vs = 'back,side', out = 'a'] = process.argv.slice(2), W = ws.split(','), T = ts.split(','), V = vs.split(',');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [], shots = {};
  const page = async list => {
    const p = await b.newPage({ viewport: { width: +(process.env.VW || 640), height: +(process.env.VH || 400) } }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/403|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 600)); });
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
    await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 9000 }).catch(e => { console.log('NG', errs.slice(0, 3).join('\n')); process.exit(1); }); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(800); await p.addStyleTag({ content: '#game > :not(canvas):not(#labels), #hud, .tag, .lab { visibility: hidden !important }' + (process.env.NOLAB ? '#labels{visibility:hidden!important}' : '') });
    await p.evaluate(() => { __dbg.freeze(true); });
    for (const [w, v] of list) {
      await p.evaluate(([w, sk, dist]) => {
        const D = __dbg, me = D.player, foe = D.fighters[1];
        D.SPK.clear(); D.TF.clear(); for (const f of D.fighters) D.SPK.stop(f); D.fx(3); me.setGear('none', 'none'); foe.setGear('none', 'none');
        for (const f of [me, foe]) Object.assign(f, { state: 'idle', st: 0, hp: 100, sta: 100, iT: 0, vy: 0, combo: 0, dodgeCd: 0, hs: 0, gauge: 3, stunDur: 0, blindT: 0, slowT: 0, burnT: 0, shockT: 0, alive: true });
        for (const f of D.fighters) if (f !== me && f !== foe) f.pos.set(40 + f.slot * 3, 0, 40);
        me.setWeapon(w, true); me.pos.set(0, 0, 14); me.yaw = Math.PI; me.kb.set(0, 0, 0); foe.kb.set(0, 0, 0); foe.pos.set(0, 0, 14 - dist); foe.yaw = 0; D.setLock(foe); D.setCamYaw(Math.PI); D.setCamPitch(.35); for (const f of D.fighters) f.sync();
        D.step(20, {}); window.__T0 = D.clock; D.step(1, sk ? { skill: true } : { special: true }); D.fx(1 / 60); D.camTick(120);
      }, [w, T[0][0] === 'k', +(process.env.DIST || (T[0][0] === 'k' ? 2.2 : 5))]);
      for (const t of T) {
        await p.evaluate(([t, v]) => {
          const D = __dbg, me = D.player, foe = D.fighters[1]; while (D.clock - __T0 < t - 1e-4) { D.step(1, {}); foe.update(1 / 60, { move: { x: 0, z: 0 } }); D.fx(1 / 60); D.camTick(1); D.updateLabels(1 / 60); }
          if (v === 'back') { D.setCam(null); D.camTick(1); } else {
            const far = +(v.match(/\d+/) || [0])[0] || 9, q = me.pos, S = { side: [Math.PI / 2, 2.2], front: [.45, 2.2], top: [2.6, 9], near: [2.7, 1.6] }[v.replace(/\d+/, '')], a = Math.PI + S[0], z = v[0] === 'n' || v[0] === 'f' ? 0 : 3.5;
            D.camera.position.set(q.x + Math.sin(a) * far, S[1] + q.y, q.z - z + Math.cos(a) * far); D.camera.lookAt(q.x, q.y + 1, q.z - z); D.camera.fov = 45; D.camera.updateProjectionMatrix(); D.setCam(() => 0);
          }
          D.updateLabels(0);
        }, [t[0] === 'k' ? +t.slice(1) : +t, v]);
        await p.waitForTimeout(90); shots[w + v + t] = (await p.screenshot({ type: 'jpeg', quality: 88 })).toString('base64');
      }
    }
    await p.close();
  };
  const L = W.flatMap(w => V.map(v => [w, v])), n = Math.min(+(process.env.PAGES || 3), L.length); await Promise.all(Array.from({ length: n }, (_, i) => page(L.filter((_, j) => j % n === i))));
  const cols = Math.min(+(process.env.COLS || T.length), T.length), q = await b.newPage({ viewport: { width: +(process.env.SW || Math.min(2000, cols * 420)), height: 400 } }), JP = fs.readFileSync('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf').toString('base64');
  await q.setContent(`<style>@font-face{font-family:J;src:url(data:font/ttf;base64,${JP})}body{margin:0;background:#fbf8f0;font:14px J;display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px}img{width:100%;display:block}</style>` + L.flatMap(([w, v]) => T.map(t => `<div>${w} ${v} ${t}<img src="data:image/jpeg;base64,${shots[w + v + t]}"></div>`)).join(''));
  await q.waitForTimeout(200); await q.screenshot({ path: __dirname + `/out/tech-${out}.png`, fullPage: true }); console.log(errs.length ? [...new Set(errs)].slice(0, 6).join('\n') : 'NO ERRORS'); await b.close();
})();
