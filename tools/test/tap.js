// スマホで押したボタンが確実に反応するか（2026-12-16 作者「ボタンが押しにくい・何回押しても反応しづらい時がある」）。
// 押している間に指が少し動いても反応する・1回押したら1回だけ反応する、を確かめる（指の動きは CDP のタッチで作る）
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 20000 });
  const cdp = await p.context().newCDPSession(p);
  // 指で押して、d だけ動かしてからはなす
  const slide = async (sel, d) => {
    const r = await p.evaluate(s => { const q = document.querySelector(s).getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, sel);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] });
    for (let i = 1; i <= 4; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r.x + d * i / 4, y: r.y + d * i / 8 }] }); await p.waitForTimeout(30); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(400);
  };
  const ok = [], bad = [], check = (n, c, i) => (c ? ok : bad).push(n + ' ' + JSON.stringify(i));
  await p.evaluate(() => { window.__clk = 0; document.addEventListener('click', () => window.__clk++); });
  await p.tap('#title'); await p.waitForTimeout(400);
  await p.evaluate(() => window.__clk = 0); await p.tap('#h-vs'); await p.waitForTimeout(400);
  const a = await p.evaluate(() => [window.__clk, !document.querySelector('#h-card').hidden]);
  check('tap once', a[0] === 1 && a[1], a);
  await p.tap('#h-close'); await p.waitForTimeout(300);
  await slide('#h-vs', 10); await slide('#cpu', 8); await p.waitForTimeout(300); await slide('#cpugo', 8);
  await p.waitForFunction(() => document.body.dataset.gs === 'play', null, { timeout: 20000 }).catch(() => {});
  check('slide menu', await p.evaluate(() => document.body.dataset.gs) === 'play', await p.evaluate(() => document.body.dataset.gs));
  const c0 = await p.evaluate(() => document.querySelector('#camb').textContent);
  await slide('#camb', 14);
  const c1 = await p.evaluate(() => document.querySelector('#camb').textContent);
  await slide('#camb', 0);
  const c2 = await p.evaluate(() => document.querySelector('#camb').textContent);
  check('slide hud', c0 !== c1 && c2 === c0, [c0, c1, c2]);
  await slide('#quit', 12);
  check('slide quit', await p.evaluate(() => document.querySelector('#quit').classList.contains('arm')), 'arm');
  console.log('OK:', ok.length, '\n  ' + ok.join('\n  ') + '\nNG:', bad.length, '\n  ' + bad.join('\n  '));
  console.log(errs.join('\n') || 'NO ERRORS'); await b.close();
})();
