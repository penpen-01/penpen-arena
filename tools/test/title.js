// タイトル（1枚絵。2026-12-24）：端末5つで絵・ボタン・右上の2つが画面に入る、？と歯車がカードを開く、押すとホームへ。画像 out/title-*.png。約20秒
const { chromium } = require('playwright'); const fs = require('fs');
const V = { ph: [844, 390], se: [667, 375], pc: [1280, 720], tab: [1024, 768], pt: [390, 844] };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let ng = 0; const errs = [], ok = (c, t) => { console.log(c ? 'OK' : 'NG', t); if (!c) ng++; };
  await Promise.all(Object.entries(V).map(async ([k, [width, height]]) => {
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: k === 'ph' ? 2 : 1, hasTouch: true, isMobile: k !== 'pc' });
    p.on('pageerror', e => errs.push(k + ' PAGEERR ' + e.message)); p.on('response', r => { if (/img\/ui/.test(r.url()) && !r.ok()) errs.push(k + ' ' + r.url()); });
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
    const boot = async () => { await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title' && __dbg.fighters.length === 4, null, { timeout: 40000 }); };
    await boot(); await p.waitForTimeout(600); await p.screenshot({ path: `${__dirname}/out/title-${k}.png` });
    const out = await p.evaluate(() => ['#t-tap', '#t-help', '#t-set', '.tver', '.tabout'].filter(q => { const r = document.querySelector(q).getBoundingClientRect(); return !r.width || r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight; }));
    ok(!out.length, `${k}：画面に入る ${out}`);
    if (k === 'ph') {
      for (const [q, t] of [['#t-help', 'あそびかた'], ['#t-set', 'せってい']]) { await p.tap(q); await p.waitForTimeout(400); ok(await p.evaluate(t => __dbg.gs === 'home' && document.querySelector('#h-ct').textContent === t && document.querySelector('#h-card').offsetHeight > 0, t), `${q} → ${t}`); await boot(); }
      await p.keyboard.press('Enter'); ok(await p.evaluate(() => __dbg.gs) === 'home', 'Enter → ホーム'); await boot();
    }
    await p.tap('#title'); ok(await p.evaluate(() => __dbg.gs) === 'home', `${k}：押すとホームへ`); await p.close();
  }));
  console.log(errs.join('\n') || 'NO ERRORS'); console.log(ng ? 'NG ' + ng : '全部合格'); await b.close();
})();
