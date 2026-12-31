// ゲームの中で音が鳴っているか（どの効果音が呼ばれたか・BGM の切り替え・せっていのボタン）を確かめる
const THREE_JS = __dirname + '/.cache/three.min.js';   // run.sh が cdnjs から1回だけ取ってくる
const { chromium } = require('playwright'); const fs = require('fs');
const SP = __dirname + '/out';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 20000 });
  // 呼ばれた効果音と BGM を記録する
  await p.evaluate(() => {
    window.__snd = []; window.__bgm = [];
    const pl = Snd.play.bind(Snd), bg = Snd.bgm.bind(Snd), jg = Snd.jingle.bind(Snd);
    Snd.play = (n, v, pan) => { __snd.push(n + (v < .99 ? '@' + v.toFixed(2) : '')); pl(n, v, pan); };
    Snd.bgm = (n, k) => { if (__bgm[__bgm.length - 1] !== n) __bgm.push(n); window.__pace = k; bg(n, k); };
    Snd.jingle = n => { __bgm.push('jingle:' + n); jg(n); };
  });
  console.log('before tap: on =', await p.evaluate(() => Snd.on));
  await p.tap('#t-tap'); await p.waitForTimeout(800);
  console.log('after tap: on =', await p.evaluate(() => Snd.on), 'gs', await p.evaluate(() => __dbg.gs));
  await p.tap('#h-set'); await p.waitForTimeout(300);
  console.log('sound rows:', await p.evaluate(() => [...document.querySelectorAll('#sets .snd')].map(r => r.textContent.replace(/\s+/g, '')).join(' / ')));
  await p.tap('#sets [data-k=bgm][data-v="1"]'); await p.tap('#sets [data-k=se][data-v="3"]'); await p.waitForTimeout(200);
  console.log('saved opt:', await p.evaluate(() => JSON.stringify(__dbg.save.opt)), 'pressed:', await p.evaluate(() => [...document.querySelectorAll('#sets button.on')].map(b => b.dataset.k + b.dataset.v).join(',')));
  await p.screenshot({ path: SP + '/snd-set.png' });
  await p.tap('#h-close');
  await p.tap('#h-eq'); await p.waitForTimeout(600);
  await p.tap('#e-pick [data-id=volcano_blade]'); await p.waitForTimeout(300);
  await p.tap('[data-back]'); await p.waitForTimeout(300);
  console.log('menu sounds:', await p.evaluate(() => __snd.join(' ')));
  await p.evaluate(() => { __snd.length = 0; });
  await p.tap('#h-vs'); await p.waitForTimeout(200); await p.tap('#cpu'); await p.waitForTimeout(200); await p.tap('#cpugo'); await p.waitForTimeout(500);
  // 攻撃・スキル・ジャンプ・回避・爆弾を出す
  for (const a of ['atk', 'atk', 'skl', 'jump', 'dodge']) { await p.evaluate(k => document.querySelector(`[data-act=${k}]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), a); await p.waitForTimeout(700); }
  await p.evaluate(() => { __dbg.player.inv.bomb = 1; }); await p.keyboard.press('Digit3'); await p.waitForTimeout(1600);
  // CPU を全員倒して勝つ
  await p.evaluate(() => { for (const f of __dbg.fighters) if (f !== __dbg.player) { f.iT = 0; f.hurt(999, __dbg.player, false); } });
  await p.waitForTimeout(2500);
  console.log('match sounds:', await p.evaluate(() => [...new Set(__snd.map(s => s.split('@')[0]))].join(' ')));
  console.log('bgm sequence:', await p.evaluate(() => __bgm.join(' > ')), 'gs', await p.evaluate(() => __dbg.gs));
  await p.tap('#totitle'); await p.waitForTimeout(400); console.log('after home:', await p.evaluate(() => __bgm.join(' > ')), await p.evaluate(() => __dbg.gs));
  // 1人用：探検の曲 → 番人・獣は対戦の曲 → 大ボスはボスの曲（段が上がると速く）→ 棒が消えると探検の曲 → やめるとホームの曲
  await p.evaluate(() => { __bgm.length = 0; }); await p.tap('#h-solo'); await p.waitForTimeout(300); await p.tap('#solo-go'); await p.waitForFunction(() => PenGame.solo.running, null, { timeout: 20000 });
  const solo = await p.evaluate(async () => { const G = PenGame, r = [], w = () => new Promise(f => setTimeout(f, 60)); if (G.cine.active) G.cine.end(); const e = G.enemy.add({ name: 'x', x: G.player.pos.x + 4, z: G.player.pos.z, y: 12, hp: 100 }); await w(); r.push(__bgm.join());
    G.boss.show(e); await w(); r.push(__bgm.join()); G.boss.show(e, { bgm: 'boss' }); G.fx.pace(1.12); await w(); r.push(__bgm.join(), __pace); G.boss.hide(); await w(); r.push(__bgm.join(), __pace); G.solo.end('quit'); await new Promise(f => setTimeout(f, 500)); r.push(__bgm.join()); return r; });
  const good = solo[0] === 'room' && solo[1] === 'room,battle' && solo[2] === 'room,battle,boss' && solo[3] === 1.12 && solo[4] === 'room,battle,boss,room' && solo[5] === 1 && /room,home$/.test(solo[6]); console.log(good ? 'OK' : 'NG', '1人用の曲の切りかえ', JSON.stringify(solo)); if (!good) process.exitCode = 1;
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'NO ERRORS');
  await b.close();
})();
