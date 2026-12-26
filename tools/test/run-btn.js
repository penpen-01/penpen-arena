// ダッシュのボタン（切り替え式。2026-12-27）：指で押すと走り続ける・もう一度で切れる・止まると切れる・攻撃や回避では切れない・スタミナ切れ・ポーズ・PC の R キー・前に動かした配置と重ならない。画像 out/run-*.png。約25秒
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let ng = 0; const errs = [], ok = (c, t) => { console.log(c ? 'OK' : 'NG', t); if (!c) ng++; };
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: +process.env.DPR || 1, hasTouch: true, isMobile: true }); p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  const ev = (f, a) => p.evaluate(f, a), tap = async (s, w = 200) => { await p.tap(s); await p.waitForTimeout(w); }, cdp = await p.context().newCDPSession(p);
  const wait = s => ev(s => new Promise(r => { const t = __dbg.clock + s, f = () => __dbg.clock >= t ? r() : requestAnimationFrame(f); f(); }), s);   // ゲームの時計で待つ
  const mid = s => ev(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, s);
  const S = () => ev(() => { const e = document.querySelector('#b-run'), P = __dbg.player; return { on: e.classList.contains('on') && e.getAttribute('aria-pressed') === 'true', dash: P.dash, sta: P.sta, v: Math.hypot(P.vel.x, P.vel.z), st: P.state }; });
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 30000 }); await tap('#t-tap', 300);
  await tap('#h-vs'); await tap('#t-prac'); await tap('#prac'); await p.waitForFunction(() => __dbg.gs === 'play'); await wait(.5);
  // 広い所で円をかいて走る（柵に当たらないように、毎コマまん中へもどす）
  await ev(() => { const P = __dbg.player; P.setGear('none', 'none'); __dbg.setLock(null); const f = () => { if (P.pos.length() > 24 || P.pos.z > 20) P.pos.set(0, 0, 14); requestAnimationFrame(f); }; f(); });
  const J = await mid('#joy'), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }), up = { x: J.x, y: J.y - 50, id: 1 };
  const stick = async on => { if (on) { await T('touchStart', [{ ...J, id: 1 }]); await T('touchMove', [up]); } else await T('touchEnd', []); };
  // スティックを倒したまま、もう1本の指で押す（CDP のタッチは1本だけはなせないので、2本目はページの中で出す）
  const press = async (s, ms = 60) => { const E = t => ev(([s, t]) => document.querySelector(s).dispatchEvent(new PointerEvent(t, { pointerId: 99, pointerType: 'touch', bubbles: true, cancelable: true })), [s, t]); await E('pointerdown'); await p.waitForTimeout(ms); await E('pointerup'); };
  await stick(true); await wait(.4); const w = await S(); ok(!w.on && !w.dash && w.v > 3, `はじめは歩き ${w.v.toFixed(1)}m/秒`);
  await press('#b-run'); await wait(.5); let s = await S(); ok(s.on && s.dash && s.v > w.v * 1.4, `押すとダッシュ ${s.v.toFixed(1)}m/秒`); ok(s.st === 'idle', '回避は出ない ' + s.st); await p.screenshot({ path: __dirname + '/out/run-on.png' });
  const a = s.sta; await wait(.5); s = await S(); ok(s.dash && s.sta < a, `手をはなしても走り続ける・スタミナが減る ${a.toFixed(0)}→${s.sta.toFixed(0)}`);
  await press('#b-atk'); await wait(.1); ok((await S()).st === 'attack', '走りながら攻撃が出る'); await wait(1.3); s = await S(); ok(s.on && s.dash, '攻撃のあとも走る ' + s.st); await ev(() => { __dbg.player.sta = 100; }); await press('#b-dodge'); await wait(.1); ok((await S()).st === 'dodge', '走りながら回避が出る'); await wait(.7); s = await S(); ok(s.on && s.dash, `回避のあとも走る ${s.st} ${s.sta.toFixed(0)}`);
  await press('#b-run'); await wait(.3); s = await S(); ok(!s.on && !s.dash, `もう一度押すと歩きにもどる ${JSON.stringify(s)}`);
  await press('#b-run'); await wait(.2); await stick(false); await wait(.25); s = await S(); ok(s.on, '少し手をはなしただけでは切れない'); await wait(.6); s = await S(); ok(!s.on, '止まると切れる');
  await tap('#b-run', 50); await wait(1); s = await S(); ok(s.on, '立ったまま押すと、歩き出すまで待つ'); await stick(true); await wait(.3); s = await S(); ok(s.on && s.dash, '歩き出すと走る');
  await ev(() => { __dbg.player.sta = 1; }); await wait(.4); s = await S(); ok(!s.on && !s.dash, 'スタミナがなくなると切れる'); await stick(false); await wait(1.5); await ev(() => { __dbg.player.sta = 100; });
  await tap('#b-run', 50); await wait(.1); ok((await S()).on, 'もう一度つける'); await tap('#pausebtn', 300); await tap('#pz-x', 300); await wait(.2); ok(!(await S()).on, 'ポーズすると切れる');
  // PC：R キー。Shift の長押しも今までどおり
  await p.keyboard.down('KeyW'); await p.keyboard.press('KeyR'); await wait(.4); s = await S(); ok(s.on && s.dash, 'R キー'); await p.keyboard.press('KeyR'); await wait(.2); ok(!(await S()).dash, 'R キーでもどる');
  await p.keyboard.down('ShiftLeft'); await wait(.8); s = await S(); ok(s.dash && !s.on, 'Shift の長押しでもダッシュ'); await p.keyboard.up('ShiftLeft'); await p.keyboard.up('KeyW'); await wait(.2);
  // 前から配置を動かしていた人：ダッシュのボタンが ほかと重ならない所へよける
  const gap = () => ev(() => { const R = s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; }, a = R('#b-run'), q = document.querySelector('#hp .hpb').getBoundingClientRect(), h = Math.hypot(a[0] - Math.max(q.left, Math.min(a[0], q.right)), a[1] - Math.max(q.top, Math.min(a[1], q.bottom))) - a[2]; return Math.min(h, ...['#joy', '#b-atk', '#b-skl', '#b-dodge', '#b-jump', '#b-lock', '#b-wpn', '#pausebtn'].map(s => { const c = R(s); return c[2] ? Math.hypot(a[0] - c[0], a[1] - c[1]) - a[2] - c[2] : 99; })); });
  const g = []; for (const lay of [{}, { joy: [60, -40] }, { joy: [0, -100] }, { joy: [40, -200] }, { jump: [-640, -20] }, { jump: [-640, -20], lock: [-560, 0] }, { joy: [560, -20], atk: [-600, 0] }]) { await ev(l => { __dbg.save.lay = l; for (const s of ['#pausebtn', '#pz-set', '#st-ctl', '[data-k=btn][data-v="1"]', '#pz-x']) document.querySelector(s).click(); }, lay); await p.waitForTimeout(100); g.push(+(await gap()).toFixed(0)); }
  ok(g.every(v => v > -4), '前に動かした配置でも重ならない（すきま px）' + g); ok(await ev(() => !('dash' in __dbg.save.lay)), 'よけた位置は保存しない');
  await ev(() => { __dbg.save.lay = {}; for (const s of ['#pausebtn', '#pz-set', '#st-ctl', '[data-k=btn][data-v="1"]', '#pz-x']) document.querySelector(s).click(); }); await p.waitForTimeout(100); const [r0, j0] = [await mid('#b-run'), await mid('#joy')]; ok(Math.abs(r0.x - j0.x) < 2 && r0.y < j0.y - 70, `左のスティックの真上にある ${[r0, j0].map(q => [q.x | 0, q.y | 0])}`);
  console.log(errs.join('\n') || 'NO ERRORS'); console.log(ng ? 'NG ' + ng : '全部合格'); await b.close();
})();
