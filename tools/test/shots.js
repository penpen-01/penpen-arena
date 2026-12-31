// 試合中の見た目：連続攻撃の軌跡・ガード・必殺技をゲームのカメラで撮る
const THREE_JS = __dirname + '/.cache/three.min.js';   // run.sh が cdnjs から1回だけ取ってくる
const { chromium } = require('playwright'); const fs = require('fs');
const SC = __dirname + '/out/'; const out = process.argv[2] || 'sh';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 20000 });
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(1200);
  const E = f => p.evaluate(f);
  const W = async s => { const c0 = await E(() => __dbg.clock); await p.waitForFunction(c => __dbg.clock >= c, c0 + s / 1000, { timeout: 60000, polling: 16 }); };
  // 練習相手の前に立つ
  await E(() => { const me = __dbg.player, o = __dbg.fighters[2]; me.pos.set(o.pos.x, o.pos.y, o.pos.z + 2.2); me.yaw = Math.PI; });
  await p.evaluate(w => __dbg.player.setWeapon(w), process.env.W || 'burning_sword');
  await W(300);
  // 条件になった瞬間に時間を止めて撮る
  const snapAt = async (cond, name) => { await p.waitForFunction(new Function('if (' + cond + ') { __dbg.freeze(true); return true; } return false;'), null, { timeout: 60000, polling: 'raf' }); await p.screenshot({ path: SC + out + '-' + name + '.png' }); await E(() => __dbg.freeze(false)); };
  const me = '__dbg.player';
  for (const [mv, t] of [['a1', .13], ['a2', .13], ['a3', .22]]) { await p.keyboard.press('KeyJ'); await snapAt(`${me}.state === 'attack' && ${me}.mv === '${mv}' && ${me}.st >= ${t}`, mv); }
  await W(500);
  await p.keyboard.down('KeyI'); await W(300); await p.screenshot({ path: SC + out + '-guard.png' });
  await E(() => { const me = __dbg.player, o = __dbg.fighters[2], f = me.fwd(); __dbg.applyHit(me, 8, o, new THREE.Vector3(-f.x * 3, 0, -f.z * 3), null); });
  await W(60); await p.screenshot({ path: SC + out + '-block.png' });
  await p.keyboard.press('KeyJ'); await snapAt(`${me}.state === 'attack' && ${me}.mv === 'ctr' && ${me}.st >= .36`, 'bash');
  await p.keyboard.up('KeyI'); await W(700);
  await E(() => { __dbg.player.gauge = 3; });
  await W(100); await p.screenshot({ path: SC + out + '-full.png' });
  await p.keyboard.down('KeyK');
  await snapAt(`${me}.state === 'special' && ${me}.st >= 2.7`, 'charge3'); await p.keyboard.up('KeyK');
  await snapAt(`${me}.state === 'special' && ${me}.st >= 3.3`, 'crown');
  await W(1400);
  await p.keyboard.down('KeyJ'); await snapAt(`${me}.state === 'charge' && ${me}.chargeFull`, 'charge'); await p.keyboard.up('KeyJ');
  await snapAt(`${me}.state === 'attack' && ${me}.mv === 'cs' && ${me}.st >= .14`, 'thrust');
  console.log(errs.filter(e => !/GPU stall/.test(e)).join('\n') || 'NO ERRORS'); await b.close();
})();
