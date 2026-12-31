// ずかん と あそびかた（スーパーUI。2026-12-24）：全部の物を開いて文字がはみ出さないか・くわしく・持たせる・そうびする／あそびかたの4つのタブと武器の種類。画像 out/zk-*.png。約30秒
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let ng = 0; const errs = [], ok = (c, t) => { console.log(c ? 'OK' : 'NG', t); if (!c) ng++; };
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  const ev = (f, a) => p.evaluate(f, a), shot = n => p.screenshot({ path: `${__dirname}/out/zk-${n}.png` });
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 30000 }); await p.tap('#t-tap'); await p.waitForTimeout(300);
  await p.tap('#h-help'); await p.waitForSelector('#helps [data-ht]');
  for (const t of ['ctl', 'elem', 'sp', 'rule', 'wpn']) { await p.tap(`[data-ht=${t}]`); await shot('help-' + t); const o = await ev(() => { const e = document.querySelector('.hs'); return [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth]; }); ok(o[0] <= 1 && o[1] <= 1, `あそびかた ${t}：1画面に入る ${o}`); }
  for (const w of await ev(() => [...document.querySelectorAll('[data-hw]')].map(e => e.dataset.hw))) { await p.tap(`[data-hw=${w}]`); const o = await ev(() => { const e = document.querySelector('.hs'); return [e.scrollHeight - e.clientHeight, document.querySelectorAll('.hs .edet>div').length]; }); ok(o[0] <= 1 && o[1] === 4, `武器 ${w} ${o}`); }
  await p.tap('#h-close'); await p.tap('#h-zukan'); await p.waitForSelector('#z-list .cell'); await p.waitForTimeout(700); await shot('main');
  for (const t of ['head', 'body', 'weapon']) {
    await p.tap(`[data-z=${t}]`); const bad = await ev(() => { const bad = []; for (const id of [...document.querySelectorAll('#z-list [data-id]')].map(e => e.dataset.id)) { document.querySelector(`#z-list [data-id="${id}"]`).click(); const i = document.querySelector('#z-info'), h = i.querySelector('h3'), m = i.querySelector('.ybtn').getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(h); if (g.getBoundingClientRect().right > m.left) bad.push(id + ' 名前'); for (const q of [i.querySelectorAll('p')[1]]) if (q.scrollWidth > q.clientWidth + 1) bad.push(id + ' ' + q.textContent.slice(0, 30)); if (i.getBoundingClientRect().bottom > innerHeight) bad.push(id + ' 下'); } return bad; }); ok(!bad.length, `${t}：短い説明が入る ${bad}`);
    if (t !== 'weapon') { await p.waitForTimeout(400); await shot(t); }
  }
  await ev(() => document.querySelector('#z-list [data-id=blizzard_blade]').click()); await p.tap('#z-more'); await p.tap('#z-hold'); await p.waitForTimeout(500); await shot('det');
  ok(await ev(() => !document.querySelector('#z-det').hidden && document.querySelector('#z-list').offsetHeight === 0 && __dbg.player.weapon === 'blizzard_blade'), 'くわしく・持たせる');
  await p.tap('#z-eq'); ok(await ev(() => __dbg.save.eq.weapon === 'blizzard_blade' && document.querySelector('#z-eq').disabled), 'そうびする');
  await p.tap('#zukan [data-back]'); ok(await ev(() => __dbg.gs) === 'home', 'もどる');
  console.log(errs.join('\n') || 'NO ERRORS'); console.log(ng ? 'NG ' + ng : '全部合格'); await b.close();
})();
