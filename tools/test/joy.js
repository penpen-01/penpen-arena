// 移動のスティックが倒れたまま残らないか（2026-12-31 作者「何も押していないのに、その方向へ入力されたままの時がある」）：
// 画面を離れた（blur・裏に回った）・つかみが切れた（lostpointercapture）・「はなした」の知らせが来ない（指が0本なのに残る）・ポーズ・ふつうにはなす。どれも、放したあとに歩かないこと。約15秒
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let ng = 0; const errs = [], ok = (c, t) => { console.log(c ? 'OK' : 'NG', t); if (!c) ng++; };
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  const ev = (f, a) => p.evaluate(f, a), tap = async (s, w = 200) => { await p.tap(s); await p.waitForTimeout(w); }, cdp = await p.context().newCDPSession(p);
  const wait = s => ev(s => new Promise(r => { const t = __dbg.clock + s, f = () => __dbg.clock >= t ? r() : requestAnimationFrame(f); f(); }), s);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 30000 }); await tap('#t-tap', 300);
  await tap('#h-vs'); await tap('#t-prac'); await tap('#prac'); await p.waitForFunction(() => __dbg.gs === 'play'); await wait(.5);
  const J = await ev(() => { const r = document.querySelector('#joy').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const S = () => ev(() => { const P = __dbg.player; return { x: P.pos.x, z: P.pos.z, k: document.querySelector('#knob').style.transform }; });
  // 倒す → 何かが起きる → 放したことになっているか（つまみがまん中・0.7秒で動かない）
  const down = async () => { await ev(() => { const P = __dbg.player; P.pos.set(0, 0, 14); P.vel.set(0, 0, 0); __dbg.setLock(null); }); await T('touchStart', [{ ...J, id: 1 }]); await T('touchMove', [{ x: J.x, y: J.y - 50, id: 1 }]); await wait(.3); const s = await S(); return Math.hypot(s.x, s.z - 14); };
  const check = async (name, f, up = true) => {
    const m = await down(); ok(m > .3, `${name}：倒すと歩く ${m.toFixed(2)}m`); await f(); await wait(.35); const a = await S(); await wait(.7); const c = await S(), d = Math.hypot(a.x - c.x, a.z - c.z);
    ok(d < .05 && !/translate\((?!0px, 0px)/.test(c.k), `${name}：放したあとに歩かない ${d.toFixed(2)}m`); if (up) await T('touchEnd', []); await wait(.15);
  };
  await check('ふつうにはなす', () => T('touchEnd', []), false);
  await check('画面を離れる（blur）', () => ev(() => window.dispatchEvent(new Event('blur'))));
  await check('つかみが切れる（lostpointercapture）', () => ev(() => { const j = document.querySelector('#joy'); for (let i = 0; i < 40; i++) if (j.hasPointerCapture(i)) j.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: i, pointerType: 'touch', bubbles: true })); }));
  // 「はなした」の知らせだけが消えた場合：pointerup・pointercancel・lostpointercapture を途中で止めて、touchend だけを届ける
  await ev(() => { window.__eat = true; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) window.addEventListener(t, e => { if (window.__eat) e.stopImmediatePropagation(); }, true); });
  await check('はなした知らせが来ない（指は0本）', () => T('touchEnd', []), false);
  // もう1本の指（攻撃ボタン）が残っていても、スティックの指がなければ放す
  // （CDP のタッチは1本だけはなせないので、のこりの指の一覧〔touches〕を作って知らせる）
  { const m = await down(); await ev(() => { const t = document.querySelector('#b-atk'), x = new Touch({ identifier: 9, target: t, clientX: 5, clientY: 5 }); t.dispatchEvent(new TouchEvent('touchend', { touches: [x], targetTouches: [x], bubbles: true })); }); const k = (await S()).k; ok(m > .3 && k === '', 'ほかのボタンの指が残っていても、スティックは放れる ' + JSON.stringify(k)); await T('touchEnd', []); }
  await ev(() => { window.__eat = false; }); await wait(1.5);
  await check('ポーズして つづける', async () => { await ev(() => document.querySelector('#pausebtn').click()); await p.waitForTimeout(200); await ev(() => document.querySelector('#pz-x').click()); });
  // 2回目からも、ふつうに使える
  { const m = await down(); ok(m > .3, `そのあとも、倒せば歩く ${m.toFixed(2)}m`); await T('touchEnd', []); }
  console.log(errs.join('\n') || 'NO ERRORS'); console.log(ng || errs.length ? 'NG ' + ng : '全部合格'); await b.close();
})();
