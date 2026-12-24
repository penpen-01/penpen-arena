// 友だちとの部屋と結果（2026-12-24）：部屋の画面（ホスト・ゲスト・空き・CPU）、両方の端末で表彰と同じ順位の表になるか、部屋にもどって2回押しで閉じる。画像 out/n4-*.png。約40秒
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let ng = 0; const errs = [], ok = (c, t) => { console.log(c ? 'OK' : 'NG', t); if (!c) ng++; };
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(ctx);
  const mk = async n => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(n + ' PAGEERR ' + e.message + e.stack)); await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title' && __dbg.fighters.length === 4, null, { timeout: 30000 }); await p.evaluate(() => { document.querySelector('#title').click(); }); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('#h-vs').click()); await p.waitForSelector('#t-fri'); await p.evaluate(() => document.querySelector('#t-fri').click()); return p; };
  const h = await mk('H'), g = await mk('G'), clk = (p, q) => p.evaluate(q => document.querySelector(q).click(), q), shot = (p, n) => p.screenshot({ path: `${__dirname}/out/n4-${n}.png` });
  await clk(h, '#mk'); await h.waitForSelector('.code'); const code = (await h.textContent('.code')).trim();
  await g.evaluate(() => { localStorage.setItem('penpen-name', 'ゲスト'); }); await clk(g, '#tojoin'); for (const d of code) await clk(g, `[data-n="${d}"]`); await clk(g, '#jn'); await g.waitForSelector('.seats4');
  await h.waitForFunction(() => document.querySelectorAll('.seats4 .in').length === 2); await h.bringToFront(); await shot(h, 'host');
  const fit = p => p.evaluate(() => [...document.querySelectorAll('.rm .code, .seats4 li, .rmf>*, #leave')].filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight; }).map(e => e.className || e.id));
  ok(!(await fit(h)).length, 'ホストの部屋が画面に入る ' + await fit(h)); await clk(h, '#cpuf'); await h.waitForSelector('.seats4 .no'); await g.waitForSelector('.seats4 .no'); await g.bringToFront(); await shot(g, 'guest'); ok(!(await fit(g)).length && !(await g.$('#go')), 'ゲストの部屋 ' + await fit(g));
  await clk(h, '#cpuf'); await h.waitForSelector('.seats4 .cpu'); await clk(h, '#go');
  // 裏のタブは止まるので、2つを交互に前に出しながら待つ
  const both = async (f, t = 40000) => { const e = Date.now() + t; for (;;) { let n = 0; for (const p of [h, g]) { await p.bringToFront(); await p.waitForTimeout(250); if (await p.evaluate(f)) n++; } if (n === 2) return true; if (Date.now() > e) return false; } };
  ok(await both(() => __dbg.gs === 'play'), '試合が始まる');
  // ダメージを付けておいて、ホストの画面で CPU2羽とゲストを倒す → ホストの勝ち。ゲストが自分で倒れたことを知らせる
  await g.evaluate(() => { __dbg.player.dealt = 33; }); await h.evaluate(() => { __dbg.player.dealt = 77; });
  await h.evaluate(() => { for (const f of __dbg.fighters) if (f.cpu) f.hurt(500, __dbg.player); }); await both(() => true); await g.evaluate(() => { __dbg.player.iT = 0; __dbg.player.hurt(500, __dbg.fighters.find(f => !f.cpu && !f.isPlayer)); });
  ok(await both(() => __dbg.gs === 'end'), '両方で結果が出る');
  const tb = p => p.evaluate(() => [...document.querySelectorAll('.rank tr')].slice(1).map(r => [...r.children].map(c => c.textContent).join('/')).join(' ')), H = await tb(h), G = await tb(g);
  ok(H === G && H.split(' ').length === 4 && / ?2\/ゲスト\/\d+\/33/.test(H), `同じ順位の表\n  H ${H}\n  G ${G}`);
  ok(await h.evaluate(() => document.querySelector('.res').textContent === '勝利！' && __dbg.player.winT === 1 && __dbg.player.pos.x === 0) && await g.evaluate(() => document.querySelector('.res').textContent === '敗北…' && __dbg.player.loseT === 1 && __dbg.fighters.find(f => f.winT).pos.x === 0), '勝ち負けと表彰の場所（両方の端末）');
  await h.bringToFront(); await h.waitForTimeout(500); await shot(h, 'res-host'); await g.bringToFront(); await g.waitForTimeout(500); await shot(g, 'res-guest');
  await clk(h, '#again'); await clk(g, '#again'); await h.waitForSelector('.rm'); await g.waitForSelector('.rm');
  // 2試合目：ゲストの画面だけ時間切れが早く、しかも自分が勝ったように見えている → ホストの順位（ホストの勝ち）にそろうか
  await clk(h, '#go'); ok(await both(() => __dbg.gs === 'play'), '2試合目が始まる');
  await h.evaluate(() => { for (const f of __dbg.fighters) if (!f.isPlayer) f.hp = Math.min(f.hp, 40); });
  const early = await g.evaluate(() => { for (const f of __dbg.fighters) if (!f.isPlayer) f.hp = 5; __dbg.timeUp(); return [__dbg.gs, __dbg.won]; }); ok(early.join() === 'ending,true', 'ゲストは先に「自分の勝ち」で終わる ' + early);
  await h.evaluate(() => __dbg.timeUp()); ok(await both(() => __dbg.gs === 'end'), '両方で結果が出る');
  const H2 = await tb(h), G2 = await tb(g), nm = t => t.split(' ').map(r => r.split('/')[1]).join(); ok(nm(H2) === nm(G2) && await g.evaluate(() => !__dbg.won && __dbg.player.loseT === 1 && !__dbg.player.winT), `順位がホストにそろう\n  H ${H2}\n  G ${G2}`);
  await clk(h, '#again'); await clk(g, '#again'); await h.waitForSelector('.rm'); await clk(h, '#leave'); ok(await h.evaluate(() => __dbg.gs) === 'room', '友だちがいるときは1回では閉じない'); await clk(h, '#leave'); ok(await h.evaluate(() => __dbg.gs) === 'home', '2回目で閉じる');
  await g.waitForFunction(() => __dbg.gs === 'home', null, { timeout: 8000 }).catch(() => {}); ok(await g.evaluate(() => __dbg.gs) === 'home', 'ゲストもホームへ');
  console.log(errs.join('\n') || 'NO ERRORS'); console.log(ng ? 'NG ' + ng : '全部合格'); await b.close();
})().catch(e => { console.log('NG とちゅうで止まった', e.message); process.exit(1); });
