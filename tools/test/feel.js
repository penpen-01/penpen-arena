// 当てた手ごたえ（game.js の FEEL・hitFx）：武器ごとに、当たった瞬間を試合のカメラで撮って並べるシート。argv：武器の id …（なければ全部の種類）。out/feel-<id>-<n>.png
// SG=1 おもちゃ箱で撮る。数字の表（止まる秒・のけぞり）も出す
const fs = require('fs'), { chromium } = require('playwright'), IDS = process.argv.slice(2).length ? process.argv.slice(2) : ['none', 'twin_fang', 'iron_sword', 'iron_spear', 'heavy_blade', 'heavy_hammer', 'iron_knuckle', 'blue_blaster', 'blue_sniper', 'blue_rod', 'horn_sling', 'gear_yoyo', 'burning_sword', 'blizzard_blade', 'bolt_fang'];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } }), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 30000 });
  await p.evaluate(sg => { const D = window.D = __dbg; D.save.cpu.stg = sg; D.startLocal('practice'); D.freeze(true); const s = document.createElement('style'); s.textContent = '#game > *:not(canvas):not(#labels),#map{display:none!important}'; document.head.appendChild(s); for (const f of D.fighters.slice(2)) { f.pos.set(20, 0, 20); } }, +(process.env.SG || 0));
  await p.waitForTimeout(500);
  for (const id of IDS) {
    const r = await p.evaluate(id => { const P = D.player; if (!D.WEAPONS[id] && id !== 'none') return null; const rest = () => { const o = D.fighters[1]; for (const f of [P, o]) { f.state = 'idle'; f.st = 0; f.kb.set(0, 0, 0); f.vy = 0; f.hs = 0; f.iT = 0; f.combo = 0; f.hp = f.max; } P.gauge = 3; const rg = D.WEAPONS[id] && /gun|snipe|staff|sling/.test(D.WEAPONS[id].type); P.pos.set(0, 0, 8); o.pos.set(0, 0, rg ? 3.2 : 6.6); P.yaw = Math.PI; P.p.root.rotation.y = P.yaw; o.yaw = 0; D.camS.yaw = Math.PI; D.camS.pitch = .3; }; P.setWeapon(id, true); D.restF = rest; rest(); D.step(4); return true; }, id); if (!r) { console.log('なし', id); continue; }
    let n = 0; for (const how of ['attack', 'charge']) {
      const q = await p.evaluate(async how => { const P = D.player, o = D.fighters[1]; D.restF(); for (let i = 0; i < 40; i++) { D.step(1); D.cam(1 / 60); D.fx(1 / 60); } D.restF(); const hp0 = o.hp; const upd = () => { o.update(1 / 60, { move: { x: 0, z: 0 }, face: null }); D.cam(1 / 60); D.fx(1 / 60); }; let hs = 0, hits = 0, last = o.hp; for (let i = 0; i < 260; i++) { D.step(1, how === 'attack' ? { attack: i % 14 === 0 } : { charge: i < 75 }); upd(); if (o.hp < last) { hits++; hs = Math.max(hs, o.hs); last = o.hp; const need = how === 'attack' ? 1 : 1; if (hits >= need) { for (let k = 0; k < 3; k++) { D.step(1, how === 'charge' ? {} : {}); upd(); } break; } } } return { how, dmg: +(hp0 - o.hp).toFixed(1), hs: +hs.toFixed(3), sqv: +o.sqv.toFixed(1) }; }, how);
      await p.waitForTimeout(160); await p.screenshot({ path: `${__dirname}/out/feel-${id}-${n++}.png` }); console.log(id, JSON.stringify(q));
    }
  }
  console.log(errs.length ? 'NG ' + [...new Set(errs)].join('\n') : 'NO ERRORS'); await b.close();
})();
