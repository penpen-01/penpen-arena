// ためしの部屋（js/trial.js）：「ひとりで」のカードのボタン・部屋に入る・道を歩いて はしご → 滑り台（お腹で滑る）→ はね台 → よじ登り → ほふく → おわりで始めに戻る。
// 時計を止めて1コマずつ +z へ歩かせ、それぞれの動きが出たかを数える。画像 out/trial.png（部屋の入口）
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
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); };
  const ev = (f, a) => p.evaluate(f, a);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#t-tap'); await p.waitForTimeout(300);
  await p.click('#h-solo'); await p.waitForTimeout(200);
  await p.click('[data-st=trial]');
  const fit = await ev(() => { const r = document.querySelector('#trial-go').getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top >= 0 && r.width > 0; });
  const sc = await ev(() => { const c = document.querySelector('#h-card'); return c.scrollHeight > c.clientHeight + 2 ? 'スクロール' : 'おさまる'; });
  ok(!!(await p.$('#trial-go')), '「ひとりで」のカードに「ためしの部屋」のボタン（844×390：' + (fit ? '見える' : '下に隠れる') + '・カードは' + sc + '）');
  await p.click('#trial-go');
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${SP}/trial.png` });
  ok(await ev(() => document.querySelector('#top').textContent === 'ためしの部屋'), '部屋に入ると上の帯が「ためしの部屋」');
  // +z へ歩き続けて、出た動きを数える（はしごの上・坂の上・はね台・よじ登り・ほふく・始めに戻る）
  const r = await ev(() => {
    __dbg.freeze(true);
    const P = PenGame.player, seen = { lad: 0, slide: 0, bounce: 0, clb: 0, crawl: 0 }; let maxZ = 0;
    for (let i = 0; i < 60 * 40 && P.pos.z < 54; i++) {
      __dbg.step(1, { move: { x: 0, z: 1 } });
      if (P.lad) seen.lad++; if (P.slOn) seen.slide++; if (P.clb) seen.clb++; if (P.crawl) seen.crawl++;
      if (P.vy > 10) seen.bounce++;
      maxZ = Math.max(maxZ, P.pos.z);
      if (P.state !== 'idle' && !P.lad && !P.clb) return { stuck: P.state, z: P.pos.z };
    }
    return Object.assign(seen, { maxZ: +maxZ.toFixed(1), z: +P.pos.z.toFixed(1) });
  });
  console.log(JSON.stringify(r));
  ok(r.lad > 0 && r.slide > 0 && r.bounce > 0 && r.clb > 0 && r.crawl > 0, 'はしご・お腹で滑る・はね台・よじ登り・ほふくが全部出る');
  // 始めに戻るのは部屋の update（step では呼ばれない）なので、時計を動かして待つ
  await ev(() => __dbg.freeze(false));
  const back = await p.waitForFunction(() => PenGame.player.pos.z < 5, null, { timeout: 10000 }).then(() => true, () => false);
  ok(r.maxZ > 52 && back, 'おわりまで来ると始めに戻る');
  // ムービーの台（スタートの右わき）：乗るとムービー → ひとりで終わる
  await ev(() => { PenGame.player.pos.set(-1.8, 0, 2.4); });
  const cin = await p.waitForFunction(() => PenGame.cine.active, null, { timeout: 10000 }).then(() => true, () => false);
  const cend = cin && await p.waitForFunction(() => !PenGame.cine.active, null, { timeout: 60000 }).then(() => true, () => false);
  ok(cin && cend, 'ムービーの台に乗るとムービーが流れて、ひとりで終わる');
  // ボスの台（スタートの左わき）：乗るとためしのボスが出て、ムービーのあと画面の上に体力の棒
  await ev(() => { PenGame.player.pos.set(1.8, 0, 2.4); });
  const bin = await p.waitForFunction(() => PenGame.cine.active && PenGame.enemy.list.length === 1, null, { timeout: 10000 }).then(() => true, () => false);
  const bbar = bin && await p.waitForFunction(() => !PenGame.cine.active && PenGame.boss.enemy && document.body.hasAttribute('data-boss'), null, { timeout: 60000 }).then(() => true, () => false);
  ok(bin && bbar, 'ボスの台に乗るとためしのボスが出て、ムービーのあと体力の棒が出る');
  await ev(() => PenGame.solo.end('quit'));
  await p.waitForFunction(() => __dbg.gs === 'home', null, { timeout: 10000 });
  ok(true, 'やめるとホームへ');
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); console.log(ng.length ? 'NG ' + ng.length : 'ALL OK');
  await b.close();
})();
