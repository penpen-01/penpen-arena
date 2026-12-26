// ボタンの配置（せってい → そうさ → ボタンの配置。2026-12-24）：指で動かす・重なるともどる・外へ出ない・やめる／決定／もとの位置・保存・試合で本当に押せる・ポーズからも・リセット。
// 引数：なし（844×390・左右47）／pt（たて持ち＝90°回した画面）。画像 out/lay-<端末>-*.png。約25秒
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let ng = 0; const errs = [], ok = (c, t) => { console.log(c ? 'OK' : 'NG', t); if (!c) ng++; };
  const pt = process.argv[2] === 'pt', n = pt ? 'pt' : 'ph', [width, height] = pt ? [390, 844] : [844, 390];
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: +process.env.DPR || 1, hasTouch: true, isMobile: true }); p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.addInitScript(() => { const f = () => { const s = document.createElement('style'); s.textContent = ':root:root,html.rot:root{--sl:47px;--sr:47px;--st:0px;--sb:21px}'; document.head.appendChild(s); window.dispatchEvent(new Event('resize')); }; document.addEventListener('DOMContentLoaded', f); });
  const ev = (f, a) => p.evaluate(f, a), tap = async (s, w = 200) => { await p.tap(s); await p.waitForTimeout(w); }, shot = k => p.screenshot({ path: `${__dirname}/out/lay-${n}-${k}.png` });
  const cdp = await p.context().newCDPSession(p);
  // ゲームの中の位置（たて持ちは 90°回っている）。at：まん中
  const at = s => ev(([s, pt]) => { const r = document.querySelector(s).getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return pt ? [y, innerWidth - x] : [x, y]; }, [s, pt]);
  const scr = ([x, y]) => pt ? { x: 390 - y, y: x } : { x, y };
  const drag = async (s, to, hold) => {
    const a = await at(s), T = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [scr(q)] : [] });
    await T('touchStart', a); for (let i = 1; i <= 6; i++) await T('touchMove', [a[0] + (to[0] - a[0]) * i / 6, a[1] + (to[1] - a[1]) * i / 6]); if (hold) await hold(); await T('touchEnd'); await p.waitForTimeout(120); return at(s);
  };
  const near = (a, b, d = 2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < d;
  const boot = async () => { await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 30000 }); await tap('#t-tap', 300); };
  const open = async () => { await tap('#h-set'); await tap('#st-ctl'); await tap('#lay-go'); };
  await p.goto('http://localhost:8765/index.html?mock'); await boot(); await tap('#h-set'); await tap('#st-ctl'); await shot('set'); await tap('#lay-go'); await shot('open');
  ok(await ev(() => ['#joy', '#b-atk', '#b-skl', '#b-dodge', '#b-run', '#b-jump', '#b-lock', '#b-wpn', '#slots'].every(s => document.querySelector(s).getBoundingClientRect().width > 20)), '全部のボタンが出る（ガードのない武器でも）');
  const a0 = await at('#b-atk'), j0 = await at('#b-jump');
  let q = await drag('#b-jump', [560, 90]); ok(near(q, [560, 90]), 'ジャンプが指についてくる ' + q);
  q = await drag('#b-jump', a0, async () => { ok(await ev(() => document.querySelector('#b-jump').classList.contains('ng')), '重なっている間は赤い'); await shot('ng'); }); ok(near(q, [560, 90]), '重なる所ではなすと、もどる ' + q);
  q = await drag('#b-lock', [842, 200]); ok(q[0] < 844 - 47 - 25 && q[0] > 740, '画面の外（内カメラの所）へは出ない ' + q);
  q = await drag('#joy', [150, 230]); ok(near(q, [150, 230]), 'スティック ' + q); { const r = await at('#b-run'); ok(Math.abs(r[0] - 150) < 3 && r[1] < 170, 'ダッシュはスティックについてくる ' + r); q = await drag('#b-run', [300, 200]); ok(near(q, [300, 200]), 'ダッシュだけ動かせる ' + q); } const s0 = await at('#slots'); q = await drag('#slots', [s0[0] - 60, s0[1]]); ok(near(q, [s0[0] - 60, s0[1]]), '下のマス ' + q);
  q = await drag('#b-skl', [422, 30]); ok(q[1] > 200, '上のまん中（時間と点数の所）には置けない ' + q);
  await shot('moved'); await tap('#led-x'); ok(await ev(() => !Object.keys(__dbg.save.lay).length && !document.querySelector('#sets').hidden && !document.body.hasAttribute('data-led')), 'やめる：保存しないで せってい へ');
  await tap('#lay-go'); ok(near(await at('#b-jump'), j0), 'やめたので元の位置'); await drag('#b-jump', [560, 90]); await drag('#joy', [150, 230]); await tap('#led-ok');
  await p.reload(); await boot(); ok((await ev(() => Object.keys(__dbg.save.lay).sort().join())) === 'joy,jump', '決定：読みなおしても覚えている');
  await tap('#h-vs'); await tap('#cpugo'); await p.waitForFunction(() => __dbg.gs === 'play'); await ev(() => { for (const f of __dbg.fighters) if (!f.isPlayer) f.dummy = true; }); await p.waitForTimeout(1500);
  ok(near(await at('#b-jump'), [560, 90]) && near(await at('#b-atk'), a0), '試合でも動かした位置（ほかはそのまま）'); await shot('play');
  await ev(() => { window.__up = 0; const t = () => { __up = Math.max(__up, __dbg.player.vy); requestAnimationFrame(t); }; t(); }); await tap('#b-jump', 500); ok(await ev(() => __up) > 2, '動かしたボタンで ジャンプできる');
  const z0 = await ev(() => __dbg.player.pos.toArray()), J = scr([150, 230]), J2 = scr([150, 190]); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [J] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [J2] }); await p.waitForTimeout(900); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  ok(await ev(z => Math.hypot(__dbg.player.pos.x - z[0], __dbg.player.pos.z - z[2]), z0) > .5, '動かしたスティックで歩ける');
  // 大きさを変えても、画面の中で、攻撃と重ならない。ポーズからも変えられる
  await tap('#pausebtn'); await tap('#pz-set'); await tap('#st-ctl'); await tap('[data-k=btn][data-v="2"]'); await tap('#lay-go'); await shot('pause');
  const st0 = await ev(() => __dbg.player.state); await drag('#b-atk', [700, 120]); ok(near(await at('#b-atk'), [700, 120]) && await ev(() => __dbg.player.state) === st0, 'ポーズから：動かしても攻撃は出ない');
  ok(await ev(() => [...document.querySelectorAll('.btn')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })), '大きさ「大」でも画面の中');
  await tap('#led-rs'); const w = await ev(() => document.querySelector('#b-atk').getBoundingClientRect().width); ok(Math.abs(w - 82 * 1.15) < 1.5, '大きさ「大」 ' + w); await tap('#led-ok'); ok(await ev(() => !Object.keys(__dbg.save.lay).length), 'もとの位置');
  await ev(() => { __dbg.save.lay = { atk: [-3000, 5] }; }); await tap('#pz-x'); await tap('#pausebtn'); await tap('#pz-set'); await tap('#st-ctl'); await tap('[data-k=btn][data-v="1"]'); ok(await ev(pt => { const r = document.querySelector('#b-atk').getBoundingClientRect(); return pt ? r.top >= 47 : r.left >= 47; }, pt), '変な数字でも画面の中へ寄せる');
  await tap('#pz-b'); await tap('#pz-home', 400); await tap('#h-set'); await tap('#set-rs'); ok(await ev(() => !Object.keys(__dbg.save.lay).length && !document.querySelector('#b-atk').style.translate), 'せってい のリセットで配置ももどる');
  console.log(errs.join('\n') || 'NO ERRORS'); console.log(ng ? 'NG ' + ng : '全部合格'); await b.close();
})();
