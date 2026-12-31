// せってい（スーパーUI。2026-12-24）：タブ・保存・本当に効くか（画質・影・30コマ・ゆれ・数字・反転・ボタンの大きさ）・リセット・データの写しと消去。画像 out/set-*.png。約30秒
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let ng = 0; const errs = [];
  const ok = (c, t) => { console.log(c ? 'OK' : 'NG', t); if (!c) ng++; };
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  const ev = (f, a) => p.evaluate(f, a), opt = () => ev(() => ({ ...__dbg.save.opt })), set = (k, v) => p.tap(`[data-k=${k}][data-v="${v}"]`), shot = n => p.screenshot({ path: `${__dirname}/out/set-${n}.png` });
  const boot = async () => { await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 30000 }); await p.tap('#t-tap'); await p.waitForTimeout(300); };
  await p.goto('http://localhost:8765/index.html?mock'); await boot(); await p.tap('#h-set'); await p.waitForSelector('#sets');
  await set('bgm', 1); await set('mute', 1); await shot('snd');
  await p.tap('#st-scr'); await shot('scr'); await set('q', 0); await set('sh', 0); await set('shk', 0); await set('dmg', 0); await set('fps', 0);
  ok(await ev(() => __dbg.renderer.getPixelRatio()) === 1, '画質 低'); ok(await ev(() => !__dbg.scene.children.some(o => o.isDirectionalLight && o.castShadow)), '影 OFF');
  await p.tap('#st-ctl'); await shot('ctl'); await set('ix', 1); await set('btn', 2);
  await p.tap('#st-data'); await p.waitForTimeout(100); await shot('data');
  const inside = await ev(() => { const q = document.querySelector('.srows').getBoundingClientRect(); return [...document.querySelectorAll('.srows .snd,.srows .note')].every(e => e.getBoundingClientRect().bottom <= q.bottom && e.scrollWidth <= e.offsetWidth + 1); }); ok(inside, 'データ：枠に入る');
  const o = await opt(); ok(o.bgm === 1 && o.mute && !o.sh && !o.fps && o.ix && o.btn === 2, '保存 ' + JSON.stringify(o));
  await p.tap('#h-close'); await p.tap('#h-vs'); await p.waitForSelector('#cpugo'); await ev(() => { __dbg.RES.i = 2; }); await p.tap('#cpugo'); await p.waitForFunction(() => __dbg.gs === 'play'); ok(await ev(() => __dbg.RES.i === 0 && __dbg.RES.wait > 0), '前の試合で下げた細かさは、次の対戦の始めで元にもどる'); await p.waitForTimeout(600);
  await ev(() => __dbg.fighters[1].hurt(5, __dbg.player)); ok(await ev(() => !document.querySelector('.dmg')), 'ダメージの数字 OFF');
  const y0 = await ev(() => { const c = document.querySelector('#c'); const f = (t, x) => c.dispatchEvent(new PointerEvent(t, { pointerId: 9, clientX: x, clientY: 200 })); c.setPointerCapture = () => {}; const d = __dbg.camera.rotation.clone(); f('pointerdown', 400); f('pointermove', 440); return d.y; });
  await p.waitForTimeout(500); ok(Math.abs(await ev(() => __dbg.camera.rotation.y) - y0) > .05, 'なぞると回る'); await shot('big');
  const w = await ev(() => { const r = document.querySelector('#b-atk').getBoundingClientRect(); return [Math.round(r.width), r.right <= innerWidth && r.bottom <= innerHeight]; }); ok(w[0] > 88 && w[1], 'ボタン 大 ' + w);
  await p.tap('#pausebtn'); await p.tap('#pz-set'); await p.tap('#st-scr'); await p.waitForTimeout(250); await shot('pause'); ok(!(await p.$('#st-data')), 'ポーズでは データ を出さない');
  await p.tap('#pz-b'); await p.tap('#pz-home'); await p.tap('#h-set'); await p.waitForSelector('#sets'); await p.tap('#set-rs'); const r = await opt(); ok(r.bgm === 2 && !r.mute && r.sh && r.fps && r.btn === 1 && !r.ix, 'リセット');
  // 重いとき：遅いコマが続くと1段ずつ粗く → 下げても速くならなければ元にもどして、もう下げない。設定を OFF にすると すぐ元どおり。コマ数の表示
  // 始めの4秒は数えない・遅い 2.5秒が1回だけなら下げない・下げたあと次の試合を始めると元の細かさにもどる
  { const q = await ev(() => { const D = __dbg, R = D.RES, o = D.save.opt, feed = (ms, sec) => { for (let t = 0; t < sec * 1000; t += ms) D.resTick(ms); }, was = [o.auto, R.off]; o.auto = 1; R.off = false; D.resStart(); const out = [R.i]; feed(60, 3.9); out.push(R.i); feed(40, 2.6); out.push(R.i); feed(16, 5.2); out.push(R.i); feed(40, 2.6); out.push(R.i); feed(40, 2.6); out.push(R.i); D.resStart(); out.push(R.i, R.wait > 3); o.auto = was[0]; R.off = was[1]; R.wait = 0; return out; }); ok(q.join() === '0,0,0,0,0,1,0,true', '始めの4秒と1回だけの引っかかりでは粗くしない・次の試合は元の細かさから ' + q); }
  const res = await ev(() => { const D = __dbg, R = D.RES, o = D.save.opt, feed = (ms, n = 1) => { for (let k = 0; k < n; k++) { R.slow = 1; for (let t = 0; t <= 2500; t += ms) D.resTick(ms); } }, px = () => +(D.renderer.getPixelRatio()).toFixed(3), out = {}, base = px(); D.freeze(true); R.sum = R.n = 0;
    feed(30); out.mock = px() === base; R.off = false; feed(16); out.fast = px() === base; feed(30); out.one = +(px() / base).toFixed(2); feed(24); out.two = [R.i, R.was]; feed(20); out.three = [R.i]; feed(17); feed(17); out.keep = R.i;
    R.i = 0; R.was = 0; R.off = false; D.save.opt.auto = 1; feed(33); feed(33); out.eco = [R.i, R.off]; feed(33, 3); out.stay = R.i; R.off = false; R.was = 0; feed(33); out.down = R.i; o.fpsv = 1; feed(20); const e = document.querySelector('#fpsv'); out.text = e && e.textContent; o.fpsv = 0; R.i = 0; R.was = 0; R.off = true; D.freeze(false); return out; });
  ok(res.mock && res.fast && res.one === .85 && res.three[0] === 2 && res.keep === 2, '重いとき：続けて遅いと1段ずつ粗く、速ければそのまま ' + JSON.stringify(res)); ok(res.eco[0] === 0 && res.eco[1] && res.stay === 0, '下げても速くならなければ元にもどす'); ok(/^50コマ　描く \d+回・[\d.]+万　細かさ \d+%$/.test(res.text), 'コマ数の表示 ' + res.text);
  // 写す → 消す → 読みこむ
  await ev(() => { localStorage.setItem('penpen-name', 'テスト'); __dbg.save.wins.cpu = 7; navigator.clipboard.writeText = async t => { window.name = t; }; });
  await p.tap('#st-data'); await p.tap('#dt-out'); const code = await ev(() => window.name);
  await p.tap('#dt-del'); ok(await p.textContent('#dt-del') === '本当に消す', '消すは2回'); await Promise.all([p.waitForNavigation(), p.tap('#dt-del')]); await boot();
  ok(await ev(() => __dbg.save.wins.cpu === 0 && !localStorage.getItem('penpen-name')), '全部消す');
  let ans = 'まちがい'; p.on('dialog', d => d.accept(ans)); const load = async () => { await p.tap('#dt-in'); await p.waitForTimeout(100); await p.tap('#dt-in'); };
  await p.tap('#h-plate'); await p.waitForSelector('#dt-in'); await load(); await p.waitForTimeout(400); ok(await ev(() => __dbg.gs) === 'home', 'まちがった文字は読みこまない');
  ans = code; await Promise.all([p.waitForNavigation(), load()]); await boot(); ok(await ev(() => __dbg.save.wins.cpu === 7 && localStorage.getItem('penpen-name') === 'テスト'), '読みこむ');
  // ゲームの更新：取れないときは読みこみなおさない・取れたら読みこみなおして知らせる（データは消えない）
  await p.tap('#h-set'); await p.waitForSelector('#sets'); await p.tap('#st-data'); const bad = r => r.abort(); await p.route('**/js/gear.js', bad);
  await ev(() => { window.__same = 1; }); await p.tap('#up-go'); await p.waitForFunction(() => /更新できません/.test(document.querySelector('#toast').textContent)); await p.waitForTimeout(300);
  ok(await ev(() => window.__same === 1 && !document.querySelector('#up-go').disabled), '更新：取れないときは そのまま'); await p.unroute('**/js/gear.js', bad);
  await Promise.all([p.waitForNavigation(), p.tap('#up-go')]); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title'); await p.waitForTimeout(500); await shot('up');
  ok(await ev(() => !window.__same && /最新です/.test(document.querySelector('#toast').textContent) && __dbg.save.wins.cpu === 7), '更新：読みこみなおして知らせる');
  console.log(errs.join('\n') || 'NO ERRORS'); console.log(ng ? 'NG ' + ng : '全部合格'); await b.close();
})();
