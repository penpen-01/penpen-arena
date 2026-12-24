// ベータの鍵（js/game.js の BETA・betaOk）：「ひとりで」のカードは合言葉を入れた端末だけ開く。
// ?mock&beta で鍵を効かせる（?mock だけなら開いている）。合言葉は工房で変える数字（GD）なので、テストでは GD.use でためしの合言葉にする。
// しまっている・ちがう合言葉・正しい合言葉で開く（ためしの部屋のボタンが出る）・合言葉が変わるとまたしまる・鍵を外すとだれでも開く・?mock だけなら開いている
// 画像：out/beta-lock.png（しまっているカード）
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
const SP = __dirname + '/out';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = [], ng = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|fonts\.g/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); };
  const ev = (f, a) => p.evaluate(f, a);
  const open = async q => {
    await p.goto('http://localhost:8765/index.html?mock' + q); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
    await p.click('#t-tap'); await p.waitForTimeout(300);
  };
  const card = async () => { await p.click('#h-solo'); await p.waitForTimeout(250); return ev(() => ({ lock: !!document.querySelector('#beta-in'), trial: !!document.querySelector('#trial-go') })); };
  await open('&beta'); await ev(() => localStorage.removeItem('penpen-beta'));
  let c = await card();
  ok(c.lock && !c.trial, 'しまっている：合言葉の欄が出て、ためしの部屋のボタンは出ない ' + JSON.stringify(c));
  await p.screenshot({ path: `${SP}/beta-lock.png` });
  await p.fill('#beta-in', 'ちがう'); await p.click('#beta-go'); await p.waitForTimeout(300);
  ok(await ev(() => document.querySelector('#beta-msg').textContent === '合言葉がちがいます' && !document.querySelector('#trial-go')), 'ちがう合言葉では開かない');
  // ためしの合言葉にする（工房で変えたのと同じ）
  await ev(async () => { const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('penpen:test-pw')))].map(x => x.toString(16).padStart(2, '0')).join(''); PP.GD.use({ beta: { solo: true, key: h } }); });
  await p.fill('#beta-in', ' test-pw '); await p.press('#beta-in', 'Enter'); await p.waitForTimeout(400);
  c = await ev(() => ({ cb: document.querySelector('#h-cb').innerText.slice(0, 80), k: document.querySelector('#h-ct').textContent, lock: !!document.querySelector('#beta-in'), trial: !!document.querySelector('#trial-go'), kept: (localStorage.getItem('penpen-beta') || '').length }));
  ok(!c.lock && c.trial && c.kept === 64, '正しい合言葉（前後の空白は気にしない）で開き、この端末に覚える ' + JSON.stringify(c));
  await ev(() => document.querySelector('#trial-go').click());
  ok(await p.waitForFunction(() => PenGame.mode === 'solo', null, { timeout: 10000 }).then(() => true, () => false), '開いたら、ためしの部屋に入れる');
  // 読みなおす（合言葉はコードの元のまま＝ためしの合言葉とちがう）→ またしまる
  await open('&beta'); c = await card();
  ok(c.lock && !c.trial, '合言葉が変わると、前に開けた端末もまたしまる ' + JSON.stringify(c));
  // 鍵を外す（工房でチェックを外して公開したのと同じ）→ だれでも開く
  await ev(() => { PP.GD.use({ beta: { solo: false } }); document.activeElement.blur(); }); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  c = await card();
  ok(!c.lock && c.trial, '鍵を外すと、だれでも開く ' + JSON.stringify(c));
  // ?mock だけ（ほかのテスト）では開いている
  await open(''); await ev(() => localStorage.removeItem('penpen-beta')); c = await card();
  ok(!c.lock && c.trial, '?mock だけなら開いている（ほかのテストのため） ' + JSON.stringify(c));
  if (errs.length) console.log(errs.join('\n'));
  ok(!errs.length, 'エラーなし');
  console.log(ng.length ? 'FAIL ' + ng.length : 'ALL OK');
  await b.close(); process.exit(ng.length ? 1 : 0);
})();
