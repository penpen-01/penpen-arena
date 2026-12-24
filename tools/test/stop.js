// 止まるときの体のゆれ（2026-12-24）：長く円を描いて歩いて（走って）から止まると、ふるえずに1回で まっすぐに立つ。武器の種類ごと。約15秒
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let ng = 0; const errs = [], ok = (c, t) => { console.log(c ? 'OK' : 'NG', t); if (!c) ng++; };
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 40000 });
  await p.click('#t-tap'); await p.waitForTimeout(300); await p.click('#h-vs'); await p.click('#t-prac'); await p.click('#prac'); await p.waitForFunction(() => __dbg.gs === 'play'); await p.waitForTimeout(500);
  for (const id of ['iron_sword', 'volcano_blade', 'bolt_fang', 'blue_blaster', 'iron_knuckle']) for (const sec of [1.03, 4.57, 12.2]) {
    const r = await p.evaluate(([id, sec]) => {
      const D = __dbg, P = D.player, m = P.p.model; D.freeze = true; P.setWeapon(id); P.swapT = 0; P.pos.copy(P.home);
      for (let i = 0; i < sec * 60; i++) D.step(1, { move: { x: Math.sin(i / 25), z: Math.cos(i / 25) } });
      const Z = [m.rotation.z], F = [P.p.feet[0].position.y]; for (let i = 0; i < 60; i++) { D.step(1, {}); Z.push(m.rotation.z); F.push(P.p.feet[0].position.y); }
      D.freeze = false; let turn = 0, jump = 0; for (let i = 1; i < Z.length; i++) { jump = Math.max(jump, Math.abs(Z[i] - Z[i - 1])); if (Z[i] * Z[i - 1] < 0 && Math.abs(Z[i] - Z[i - 1]) > 1e-4) turn++; }
      return { turn, jump: +jump.toFixed(4), end: +Math.abs(Z[60]).toFixed(5) };
    }, [id, sec]);
    ok(r.turn === 0 && r.jump < .03 && r.end < .002, `${id} ${sec}秒歩いて止まる：左右に行き来した回数 ${r.turn}・1コマの動き ${r.jump}・最後 ${r.end}`);
  }
  console.log(errs.join('\n') || 'NO ERRORS'); console.log(ng ? 'NG ' + ng : '全部合格'); await b.close();
})();
