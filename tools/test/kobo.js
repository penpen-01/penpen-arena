// 工房（admin.html）：画面が出るか・数字と色を変えると下書きに入るか・?draft でゲームに重なるか・元にもどせるか・通信の形（配列）でも読めるか
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
const SP = __dirname + '/out';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  // 公開：にせの GitHub（GET で今のファイル、PUT で書きこみを受け取る）
  let put = null;
  await ctx.route('https://api.github.com/**', r => {
    const q = r.request();
    if (!/Bearer github_pat_test/.test(q.headers().authorization || '')) return r.fulfill({ status: 401, body: '{}' });
    if (q.method() === 'PUT') { put = JSON.parse(q.postData()); return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); }
    const c = Buffer.from(JSON.stringify({ version: 0, data: {}, look: {}, news: [] })).toString('base64');
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: c, sha: 'sha0' }) });
  });
  const errs = [], ng = [];
  const watch = p => { p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_FAILED|fonts\.g/.test(m.text())) errs.push(m.text().slice(0, 300)); }); };
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); };
  const p = await ctx.newPage(); watch(p);
  await p.goto('http://localhost:8765/admin.html');
  await p.waitForSelector('#tabs button', { timeout: 60000 });
  for (const t of ['weapons', 'types', 'moves', 'skills', 'elem', 'bullets', 'system', 'cpus', 'look', 'news', 'publish']) {
    await p.click(`[data-tab=${t}]`);
    const n = await p.$$eval('#main [data-p], #main [data-look], #main [data-news-add], #main #pubGo', a => a.length);
    ok(n > 0, `タブ ${t}：入力 ${n}`);
  }
  // ベータの鍵：新しい合言葉を入れると、ハッシュ（'penpen:' + 合言葉 の SHA-256）になって下書きに入る（合言葉そのものは残さない）
  await p.click('[data-tab=system]');
  await p.fill('[data-pw]', 'test-pw'); await p.press('[data-pw]', 'Tab'); await p.waitForTimeout(300);
  const bk = await p.evaluate(async () => { const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('penpen:test-pw')))].map(x => x.toString(16).padStart(2, '0')).join(''); return { ok: D.data.beta && D.data.beta.key === h, plain: JSON.stringify(D).includes('test-pw') }; });
  ok(bk.ok && !bk.plain, 'ベータの合言葉はハッシュで下書きに入る ' + JSON.stringify(bk));
  await p.evaluate(() => { delete D.data.beta; saveDraft(); });
  // 大剣の1段目の威力を 30 に、アイアンソードのスキルを回転斬りに、ブルーブラスターの胴を赤に
  await p.click('[data-tab=moves]');
  const dm = `[data-p='${JSON.stringify(['moves', 'great', 'a1', 'hits', '0', 'dmg'])}']`;
  await p.fill(dm, '30'); await p.press(dm, 'Tab');
  ok(await p.$eval(dm, el => el.closest('.f').classList.contains('chg')), '変えた欄に色がつく');
  await p.click('[data-tab=weapons]');
  await p.selectOption(`[data-p='${JSON.stringify(['weapons', 'iron_sword', 'skill'])}']`, 'whirl');
  await p.click('[data-tab=look]'); await p.selectOption('#lookId', 'blue_blaster');
  await p.$eval('[data-look="gun.panel"]', el => { el.value = '#ff2050'; el.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForFunction(() => { try { const w = document.querySelector('#pvf').contentWindow; return w.PP && w.document.body.classList.contains('prev'); } catch (e) { return false; } }, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${SP}/kobo-look.png` });
  const dr = JSON.parse(await p.evaluate(() => localStorage.getItem('penpen-kobo-draft')));
  ok(dr.data.moves.great.a1.hits['0'].dmg === 30 && dr.data.weapons.iron_sword.skill === 'whirl' && dr.look.blue_blaster['gun.panel'] === '#ff2050', '下書きに違いだけが入る');
  ok(!dr.data.wt && !dr.data.elem, '変えていない表は下書きに入らない');
  await p.click('[data-tab=publish]');
  ok(await p.$$eval('.diff li', a => a.length) >= 3, '公開タブに変更の一覧が出る');
  ok(await p.$eval('#pubGo', el => el.disabled), '鍵がなければ公開ボタンは押せない');
  await p.fill('#pubTok', 'github_pat_test'); await p.click('#pubSave');
  await p.waitForSelector('#pubGo:not([disabled])', { timeout: 5000 }).catch(() => {});
  await p.fill('#pubNote', 'テストの公開'); await p.click('#pubGo');
  await p.waitForSelector('#pubMsg .msg.ok', { timeout: 10000 }).catch(() => {});
  const pd = put && JSON.parse(Buffer.from(put.content, 'base64').toString('utf8'));
  ok(put && put.sha === 'sha0' && put.branch === 'main' && /テストの公開（v1）/.test(put.message), `公開で PUT を送る ${put && put.message}`);
  ok(pd && pd.version === 1 && pd.data.moves.great.a1.hits['0'].dmg === 30 && pd.look.blue_blaster['gun.panel'] === '#ff2050', '公開するファイルの中身');
  ok(/公開中と同じ/.test(await p.textContent('#st')), '公開したら「公開中と同じ」になる');
  // ?draft：下書きがゲームに重なる（mock は ?gd がなければ game-data.json を読まない）
  const g = await ctx.newPage(); watch(g);
  await g.goto('http://localhost:8765/index.html?draft&mock');
  await g.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 60000 });
  const r = await g.evaluate(() => {
    const d = __dbg, a = [d.MOVES.great.a1.hits[0].dmg, d.WEAPONS.iron_sword.skill, PP.GD.info.draft];
    PP.GD.use({}); a.push(d.MOVES.great.a1.hits[0].dmg, d.WEAPONS.iron_sword.skill === undefined);   // コードの数字にもどす
    // 通信（Firebase）では { 番号: 値 } が配列になって届く。null は使わない
    PP.GD.use({ moves: { great: { a1: { hits: [{ dmg: 5 }] } } }, wt: { dual: { bars: [null, 1] } }, weapons: { nope: { name: 'x' } } });
    a.push(d.MOVES.great.a1.hits[0].dmg, JSON.stringify(PP.GD.base.wt.dual.bars), !d.WEAPONS.nope);
    PP.GD.use(); a.push(d.MOVES.great.a1.hits[0].dmg);
    return a;
  });
  ok(r[0] === 30 && r[1] === 'whirl' && r[2], `?draft で下書きが重なる ${r.slice(0, 3)}`);
  ok(r[5] === 5 && r[6] === '[2,5,2,2]' && r[7], `配列の形でも読める・新しい武器は足さない ${r.slice(5, 8)}`);
  ok(r[8] === 30, `自分の数字にもどる ${r[8]}`);
  const m = await ctx.newPage(); watch(m);
  await m.goto('http://localhost:8765/index.html?mock');
  await m.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 60000 });
  const code = await m.evaluate(() => __dbg.MOVES.great.a1.hits[0].dmg);   // 下書きなしの、コードの数字（ここに数字を書くと、バランスを直すたびに こわれる）
  ok(r[3] === code && code !== 30 && r[4], `元にもどせる ${r.slice(3, 5)}・コードは ${code}`);
  ok(code === await m.evaluate(() => PP.GD.base.moves.great.a1.hits[0].dmg), `?draft なしの mock はコードの数字 ${code}`);
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); console.log(ng.length ? `NG ${ng.length}` : 'ALL OK'); await b.close();
})();
