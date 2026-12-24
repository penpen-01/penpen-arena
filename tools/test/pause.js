// プレイ中の画面とポーズ（スーパーUI。2026-12-24）：止まる・つづける・せってい・あそびかた・やりなおす・ホームへ・通信対戦では出さない・HUD どうしが重ならない
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
const S = +process.env.DPR || 1;   // 見せる画像は DPR=2 REALFONT=1
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let ng = 0; const errs = [], ok = (c, t) => { console.log(c ? 'OK' : 'NG', t); if (!c) ng++; };
  for (const [name, w, h, touch] of [['ph', 844, 390, true], ['se', 667, 375, true], ['pc', 1280, 720, false], ['pt', 1024, 768, true]].filter(d => !process.argv[2] || d[0] === process.argv[2])) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: S, hasTouch: touch, isMobile: touch });
    p.on('pageerror', e => errs.push(name + ' PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(name + ' ' + m.text().slice(0, 300)); });
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
    await require('./font.js')(p);
    const ev = (f, a) => p.evaluate(f, a), tap = s => touch ? p.tap(s) : p.click(s), shot = n => p.screenshot({ path: `${__dirname}/out/pause-${name}-${n}.png` });
    await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 30000 });
    await tap('#title'); await p.waitForTimeout(300);
    // CPUに倒されないように、相手を止めて遠くに置く
    const start = async rule => { await tap('#h-vs'); await p.waitForSelector('#cpugo'); await tap(`[data-k="rule:${rule}"]`); await tap('#cpugo'); await p.waitForFunction(() => __dbg.gs === 'play'); };
    const calm = () => ev(() => { for (const f of __dbg.fighters) if (!f.isPlayer) f.dummy = true; });
    // 重なり：見えている HUD の四角（ボタンは円）どうし。画面の外に出ていないか
    const over = () => ev(() => {
      const ids = ['#face', '.hpb', '#top', '#score', '#pausebtn', '#tores', '#map', '#joy', '#b-atk', '#b-skl', '#b-dodge', '#b-jump', '#b-lock', '#b-wpn', '#slots'], out = [], L = [];
      for (const s of ids) { const e = document.querySelector(s), r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).display === 'none') continue; const c = e.matches('.btn,#pausebtn,#joy,#face'); L.push({ s, r, c, x: r.left + r.width / 2, y: r.top + r.height / 2, R: r.width / 2 }); if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.push(s + ' 画面の外'); }
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const a = L[i], b = L[j]; if (a.s === '#face' && b.s === '.hpb') continue;
        let d; if (a.c && b.c) d = Math.hypot(a.x - b.x, a.y - b.y) - a.R - b.R;
        else { const [c, q] = a.c ? [a, b.r] : [b, a.r]; if (c.c) d = Math.hypot(c.x - Math.max(q.left, Math.min(c.x, q.right)), c.y - Math.max(q.top, Math.min(c.y, q.bottom))) - c.R; else d = Math.max(a.r.left - b.r.right, b.r.left - a.r.right, a.r.top - b.r.bottom, b.r.top - a.r.bottom); }
        if (d < 0) out.push(`${a.s}×${b.s} ${d.toFixed(0)}`);
      }
      // ボタンの文字が円からはみ出さないか
      for (const e of document.querySelectorAll('.btn')) if (e.offsetWidth && e.scrollWidth > e.offsetWidth) out.push(e.id + ' 文字');
      return out;
    });
    await start('score'); await calm(); await p.waitForTimeout(2600);
    await ev(() => { const P = __dbg.player; P.hp = 85; P.gauge = 3; P.burnT = P.slowT = 9; });
    await p.waitForTimeout(250); await shot('hud');
    let r = await over(); ok(!r.length, `${name} 撃破数：HUD が重ならない ${r}`);
    // 止まる
    await tap('#pausebtn'); await p.waitForTimeout(250); await shot('menu');
    const st = () => ev(() => [__dbg.clock, document.querySelector('#top').textContent, __dbg.player.pos.x, __dbg.player.hp].join());
    let a = await st(); await p.waitForTimeout(1300); let c = await st();
    ok(a === c && await p.isVisible('#pause'), `${name} ポーズ中は止まる ${a}`);
    r = await ev(() => { const q = document.querySelector('.pzp').getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight && [...document.querySelectorAll('.pbt')].every(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect().width <= e.getBoundingClientRect().width - 8; }); });
    ok(r, `${name} 窓が画面に入る・ボタンの文字が入る`);
    await tap('#pz-set'); await p.waitForTimeout(200); await shot('set');
    await tap('#st-ctl'); const cs = await ev(() => __dbg.save.opt.camSpd); await tap(`#pause [data-k=camSpd][data-v="${cs === 4 ? 3 : 4}"]`);
    ok(await ev(() => __dbg.save.opt.camSpd) !== cs, `${name} ポーズの中で せってい を変えられる`);
    await tap('#pz-b'); await tap('#pz-help'); await p.waitForTimeout(200); await shot('help');
    ok(await ev(() => { const e = document.querySelector('#pause .cbody'); return e.scrollHeight > 200 && e.getBoundingClientRect().bottom <= innerHeight; }), `${name} あそびかた`);
    await tap('#pz-b'); await tap('#pz-go');
    await p.waitForFunction(q => __dbg.clock > q + .3, +a.split(',')[0]); ok(!(await p.isVisible('#pause')), `${name} つづける で動きだす`);
    // やりなおす
    await ev(() => { __dbg.player.hp = 40; __dbg.fighters[1].hp = 10; }); await tap('#pausebtn'); await tap('#pz-re'); await p.waitForTimeout(300);
    r = await ev(() => [__dbg.gs, __dbg.player.hp, __dbg.fighters.length, document.querySelector('#top').textContent]); ok(r[0] === 'play' && r[1] === 100 && r[2] === 4 && /2:5|3:00/.test(r[3]), `${name} やりなおす ${r}`);
    await tap('#pausebtn'); await tap('#pz-home'); ok(await ev(() => __dbg.gs) === 'home' && !(await p.isVisible('#pause')), `${name} ホームへ`);
    if (name === 'ph' || name === 'pc') {
      // 観戦中：結果へ とポーズが並ぶ
      await start('surv'); await calm(); await ev(() => __dbg.player.hurt(999, __dbg.fighters[1])); await p.waitForSelector('#tores', { state: 'visible' });
      await p.waitForTimeout(300); r = await over(); ok(!r.length, `${name} 観戦中 ${r}`); await shot('spect');
      await tap('#pausebtn'); ok(await p.isVisible('#pz-go'), `${name} 観戦中もポーズ`); await tap('#pz-home');
      // 武器ボタンのしるしと文字（武器ごと）
      await tap('#h-vs'); await tap('#t-prac'); await tap('#prac'); await p.waitForFunction(() => __dbg.gs === 'play'); await p.waitForTimeout(600);
      const W = [];
      for (const id of ['iron_sword', 'bolt_fang', 'blue_blaster', 'iron_knuckle']) { if (!await ev(i => !!__dbg.WEAPONS[i], id)) { W.push('なし:' + id); continue; } await ev(i => __dbg.player.setWeapon(i), id); await p.waitForTimeout(250); W.push(await ev(() => document.querySelector('#b-wpn').firstChild.textContent + document.querySelector('#b-wpn svg').innerHTML.length)); r = await over(); if (r.length) ok(false, `${name} ${id} ${r}`); await shot('w-' + id); }
      ok(new Set(W).size === W.length, `${name} 武器ボタン ${W}`);
      await tap('#pausebtn'); await tap('#pz-home');
      // 1人用（ためしの部屋）：やりなおす で最初の場所から
      await tap('#h-solo'); await p.waitForSelector('#trial-go'); await tap('#trial-go'); await p.waitForFunction(() => __dbg.gs === 'play' && __dbg.mode === 'solo'); await p.waitForTimeout(500);
      const p0 = await ev(() => { const q = __dbg.player.pos, o = q.z; q.z += 3; return o; });
      await tap('#pausebtn'); await p.waitForTimeout(200); await shot('solo'); ok(await p.textContent('.pzs span') === 'ためしの部屋', `${name} 1人用：場所の名前`);
      await tap('#pz-re'); await p.waitForTimeout(300); r = await ev(() => [__dbg.gs, __dbg.mode, __dbg.player.pos.z]); ok(r[0] === 'play' && r[1] === 'solo' && Math.abs(r[2] - p0) < .5, `${name} 1人用：やりなおす ${r}`);
      await tap('#pausebtn'); await tap('#pz-home'); ok(await ev(() => __dbg.gs) === 'home', `${name} 1人用：ホームへ`);
    }
    await p.close();
  }
  console.log(errs.join('\n') || 'NO ERRORS'); console.log(ng ? `NG ${ng}` : '全部合格'); await b.close();
})();
