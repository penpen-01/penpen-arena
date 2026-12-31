// 重さ：4羽がフル装備で、同時に必殺技を出したときの いちばん重いコマ（描く回数・三角形・1コマの作りの時間）。argv：武器4つ（, で区切る。いくつもの組を空白で）。約30秒
const fs = require('fs'), { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 844, height: 390 } }), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/403|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 400)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 30000 }); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(700);
  const sets = process.argv.slice(2).length ? process.argv.slice(2) : ['iron_sword,heavy_blade,twin_fang,iron_knuckle', 'blue_blaster,blue_sniper,none,volcano_blade', 'blue_blaster,flash_blaster,cyclone_blaster,blue_blaster', 'blue_sniper,blue_sniper,blizzard_blade,gale_fang'];
  for (const s of sets) {
    const r = await p.evaluate(ws => {
      const D = __dbg, F = D.fighters, nil = { move: { x: 0, z: 0 } }; D.freeze(true); D.SPK.clear(); D.TF.clear(); D.fx(3); const G = [['crown', 'armor'], ['pirate', 'wings'], ['robo', 'jet'], ['wizard', 'pack']], H = Object.keys(window.PP.HEADS), B = Object.keys(window.PP.BODIES);
      F.forEach((f, i) => { D.SPK.stop(f); f.setGear(H.includes(G[i][0]) ? G[i][0] : H[i + 1], B.includes(G[i][1]) ? G[i][1] : B[i + 1]); f.setWeapon(ws[i], true); Object.assign(f, { state: 'idle', st: 0, hp: 100, gauge: 3, iT: 0, vy: 0, combo: 0, stunDur: 0, alive: true }); f.pos.set((i % 2) * 5 - 2.5, 0, 14 - (i >> 1) * 6); f.yaw = i >> 1 ? 0 : Math.PI; f.kb.set(0, 0, 0); });
      D.setLock(F[2]); D.setCamYaw(Math.PI); const inf = D.renderer.info, base = {}, o = { calls: 0, tri: 0, js: 0 }; D.step(5, {}); D.camTick(60); D.renderer.render(D.scene, D.camera); base.calls = inf.render.calls; base.tri = inf.render.triangles;
      F.forEach((f, i) => { f.iT = 9; f.doSpecial(F[(i + 2) % 4]); }); let js = 0, n = 0;
      for (let i = 0; i < 330; i++) { const t = performance.now(); D.step(1, {}); for (const f of F) { f.iT = 9; if (f !== D.player) { f.update(1 / 60, nil); f.gearTick && f.gearTick(1 / 60); } } D.fx(1 / 60); D.camTick(1); js += performance.now() - t; n++; if (i % 6 === 0 || i > 175 && i < 260 && i % 2 === 0) { D.renderer.render(D.scene, D.camera); if (inf.render.calls > o.calls) { o.calls = inf.render.calls; o.at = +(i / 60).toFixed(2); } o.tri = Math.max(o.tri, inf.render.triangles); } }
      o.js = +(js / n).toFixed(2); return { base, o, prog: inf.programs.length, geo: inf.memory.geometries };
    }, s.split(','));
    console.log(s, 'ふだん', JSON.stringify(r.base), '必殺技', JSON.stringify(r.o), 'シェーダー', r.prog, '形', r.geo);
  }
  console.log(errs.length ? 'NG ' + [...new Set(errs)].slice(0, 5).join('\n') : 'NO ERRORS'); await b.close();
})();
