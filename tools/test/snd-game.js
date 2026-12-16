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
    Snd.bgm = n => { if (__bgm[__bgm.length - 1] !== n) __bgm.push(n); bg(n); };
    Snd.jingle = n => { __bgm.push('jingle:' + n); jg(n); };
  });
  console.log('before tap: on =', await p.evaluate(() => Snd.on));
  await p.tap('#title'); await p.waitForTimeout(800);
  console.log('after tap: on =', await p.evaluate(() => Snd.on), 'gs', await p.evaluate(() => __dbg.gs));
  await p.tap('#h-set'); await p.waitForTimeout(300);
  console.log('sound rows:', await p.evaluate(() => [...document.querySelectorAll('#sndset .snd')].map(r => r.textContent.replace(/\s+/g, '')).join(' / ')));
  await p.tap('#sndset [data-k=bgm][data-v="1"]'); await p.tap('#sndset [data-k=se][data-v="3"]'); await p.waitForTimeout(200);
  console.log('saved opt:', await p.evaluate(() => JSON.stringify(__dbg.save.opt)), 'pressed:', await p.evaluate(() => [...document.querySelectorAll('#sndset button.on')].map(b => b.dataset.k + b.dataset.v).join(',')));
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
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'NO ERRORS');
  await b.close();
})();
