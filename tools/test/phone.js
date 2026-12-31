// iPhone の横画面（内カメラ・下の線の分の余白つき。2026-12-24）：全部の画面で、押す物と文字が安全な範囲に入る・ボタンから文字がはみ出さない・一覧と「くわしく」が指でスライドできる・タイトルはボタンだけ反応。
// 画像 out/phone-<端末>-*.png。引数：13（844×390・左右47）・15（852×393・左右59）・pt（たて持ち）・lt（安全な余白なしの小さい端末）
const { chromium } = require('playwright'); const fs = require('fs');
const D = { 13: [844, 390, 47, 21], 15: [852, 393, 59, 21], lt: [740, 360, 0, 0], pt: [390, 844, 47, 21] }, S = +process.env.DPR || 1;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let ng = 0; const errs = [], ok = (c, t) => { console.log(c ? 'OK' : 'NG', t); if (!c) ng++; };
  const k = process.argv[2] || '13', [width, height, sx, sb] = D[k], pt = height > width;
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: S, hasTouch: true, isMobile: true });
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.addInitScript(([sx, sb]) => { const f = () => { const s = document.createElement('style'); s.textContent = `:root:root,html.rot:root{--sl:${sx}px;--sr:${sx}px;--st:0px;--sb:${sb}px}`; document.head.appendChild(s); window.dispatchEvent(new Event('resize')); }; document.addEventListener('DOMContentLoaded', f); }, [sx, sb]);
  const ev = (f, a) => p.evaluate(f, a), tap = async (s, w = 250) => { await p.tap(s); await p.waitForTimeout(w); };
  const cdp = await p.context().newCDPSession(p);
  // 見えている物の点検。たて持ち（90°回した画面）では安全な範囲も回す
  const look = async (n, pic = true) => {
    if (pic) await p.screenshot({ path: `${__dirname}/out/phone-${k}-${n}.png` });
    const bad = await ev(([sx, sb, pt]) => {
      const L = pt ? 0 : sx, T = pt ? sx : 0, R = innerWidth - (pt ? 0 : sx), B = innerHeight - (pt ? sx : sb), out = [], e1 = 2.5;
      const scr = e => { for (e = e.parentElement; e; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowY)) return e; return null; };
      for (const e of document.querySelectorAll('#game button,#game b,#game p,#game span,#game small,#game h3,#game li,#game i')) {
        const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (!r.width || c.visibility === 'hidden' || e.closest('#labels,.sr,#toast,#cine') || !e.checkVisibility()) continue;
        const sc = scr(e), q = sc && sc.getBoundingClientRect(), name = (e.id || e.className || e.tagName) + '「' + e.textContent.trim().slice(0, 12) + '」';
        if (!sc && (e.tagName === 'BUTTON' || e.textContent.trim()) && (r.left < L - e1 || r.right > R + e1 || r.top < T - e1 || r.bottom > (e.closest('.btn,.slot') ? innerHeight : B) + e1)) out.push('外 ' + name + [r.left - L, r.top - T, R - r.right, B - r.bottom].map(Math.round));
        const tn = [...e.childNodes].some(x => x.nodeType === 3 && x.textContent.trim()); if (!tn) continue;
        if (/hidden|clip/.test(c.overflowX) && e.scrollWidth > e.clientWidth + 1) out.push('切れる ' + name + (e.scrollWidth - e.clientWidth));
        const bt = e.closest('button,.einf,.edh,.eqi'); if (bt && !(c.fontSize === '0px')) { const g = document.createRange(); g.selectNodeContents(e); const a = g.getBoundingClientRect(), z = bt.getBoundingClientRect(); if (a.left < z.left - (pt ? 3 : 1) || a.right > z.right + (pt ? 3 : 1) || a.top < z.top - 3 || a.bottom > z.bottom + 3) out.push('はみ出し ' + name + [a.left - z.left, a.top - z.top, z.right - a.right, z.bottom - a.bottom].map(Math.round)); }
      }
      // 「くわしく」ボタンと文字の重なり
      for (const i of document.querySelectorAll('.einf,.eqi')) { if (!i.checkVisibility() || pt) continue; const m = i.querySelector('.ybtn'); if (m) for (const e of i.querySelectorAll('h3,p')) { const g = document.createRange(); g.selectNodeContents(e); const w = getComputedStyle(e).overflowX === 'hidden' ? e.getBoundingClientRect() : g.getBoundingClientRect(); const z = m.getBoundingClientRect(); if (w.right > z.left + 1 && w.top < z.bottom - 3 && w.bottom > z.top + 3) out.push('重なり ' + e.textContent.slice(0, 20)); } }
      return out;
    }, [sx, sb, pt]);
    ok(!bad.length, `${k} ${n} ${bad.slice(0, 8).join(' / ')}`);
  };
  // 本物の指のスライド
  const swipe = async (sel, d = 120) => {
    const r = await ev(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width * .5, r.top + r.height * .5]; }, sel), v = pt ? [d, 0] : [0, -d];
    const t = (type, i) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: r[0] + v[0] * i / 8 - v[0] / 2, y: r[1] + v[1] * i / 8 - v[1] / 2 }] });
    await t('touchStart', 0); for (let i = 1; i <= 8; i++) { await t('touchMove', i); await p.waitForTimeout(25); } await t('touchEnd'); await p.waitForTimeout(500);
    return ev(s => { const e = document.querySelector(s); return [Math.round(e.scrollTop), e.scrollHeight - e.clientHeight]; }, sel);
  };
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title' && __dbg.fighters.length === 4, null, { timeout: 40000 }); await p.waitForTimeout(500); await look('title');
  await p.touchscreen.tap(width * .3, height * .4); await p.waitForTimeout(200); ok(await ev(() => __dbg.gs) === 'title', 'タイトル：絵を押しても動かない');
  await tap('#t-tap', 500); ok(await ev(() => __dbg.gs) === 'home', 'スタートのボタンでホームへ'); await look('home');
  await tap('#h-vs'); for (const r of ['duel', 'surv', 'team', 'score']) { await tap(`[data-k="rule:${r}"]`); await look('vs-' + r, r === 'duel'); }
  const gl = await ev(pt => { const c = document.querySelector('.vc.on').getBoundingClientRect(), t = document.querySelector('.vtabs').getBoundingClientRect(), v = document.querySelector('.vbar').getBoundingClientRect(); return pt ? [t.left - c.right, c.left - v.right] : [c.top - t.bottom, v.top - c.bottom]; }, pt); ok(Math.min(...gl) > 8, `選んだカードと上のタブ・下の帯の間 ${gl.map(Math.round)}`);
  await tap('#t-fri'); await look('fri'); await tap('#t-prac'); await look('prac'); await tap('#h-close');
  await tap('#h-solo'); await look('solo'); ok(await ev(() => document.querySelector('[data-st=lock]').disabled && !document.querySelector('#solo-go').hidden && document.querySelector('#trial-go').hidden), 'ひとりで：鍵のステージは押せない・「しゅっぱつ」は選んだほうだけ');
  await tap('[data-st=trial]'); await look('solo-trial'); ok(await ev(() => document.querySelector('#solo-go').hidden && !document.querySelector('#trial-go').hidden), 'ためしの部屋を選ぶ'); await tap('[data-st=room]');
  await tap('#s-eq', 700); await tap('#equip [data-back]', 400); ok(await ev(() => !!document.querySelector('.stg')), 'そうびから もどると ひとりで の画面');
  for (const [win, kills] of [[1, 24], [0, 7], [1, 3]]) {   // 本物の回を始めて、すぐ終わらせる
    await tap('#solo-go', 300); await p.waitForFunction(() => __dbg.gs === 'play'); await ev(([w, k]) => { __dbg.player.kills = k; PenGame.solo.end(w ? 'clear' : 'down', 'x'); }, [win, kills]);
    await p.waitForFunction(() => __dbg.gs === 'sres'); await p.waitForTimeout(1500); await look('sres-' + (win ? kills : 'down')); const t = await ev(() => [document.querySelector('.res').textContent, [...document.querySelectorAll('.srw b')].map(e => e.textContent).join(), __dbg.save ? __dbg.save.solo.n : '']);
    ok(t[0] === (win ? 'クリア！' : 'ざんねん…') && t[1].split(',')[1] === String(kills) && /^\d+:\d\d$/.test(t[1].split(',')[0]), '1人用の結果 ' + t); await tap('#s-st', 300);
  }
  ok(await ev(() => /ベスト/.test(document.querySelector('[data-st=room]').textContent)), 'カードに クリアとベスト'); await look('solo-clear');
  await tap('#h-close');
  await tap('#h-set'); for (const t of ['snd', 'scr', 'ctl', 'data']) { await tap('#st-' + t); await look('set-' + t); } await tap('#h-close');
  await tap('#h-help'); for (const t of ['ctl', 'wpn', 'elem', 'sp', 'rule']) { await tap(`[data-ht=${t}]`); await look('help-' + t); } await tap('#h-close');
  await tap('#h-zukan', 900); await look('zk'); let s = await swipe('#z-list'); ok(s[1] <= 1 || s[0] > 40, `ずかんの一覧がスライドできる ${s}`);
  for (const t of ['head', 'body']) { await tap(`[data-z=${t}]`, 900); await look('zk-' + t); ok(await ev(() => !!__dbg.zk.turn && __dbg.player.hidden), `ずかん ${t}：品物だけ`); }
  await tap('#z-hold', 700); await look('zk-body-on'); ok(await ev(() => !__dbg.zk.turn && !__dbg.player.hidden), '着けてみる');
  await ev(() => { const L = [...document.querySelectorAll('#z-list .wip')]; L[0].click(); }); await p.waitForTimeout(600); await look('zk-wip');
  await tap('[data-z=weapon]', 700); await tap('#z-more'); await look('zk-det'); s = await swipe('#z-det'); ok(s[1] <= 1 || s[0] > 40, `ずかんの くわしく がスライドできる ${s}`); await tap('#z-more');
  for (const id of await ev(() => [...document.querySelectorAll('#z-list [data-id]')].map(e => e.dataset.id))) { await ev(i => document.querySelector(`#z-list [data-id="${i}"]`).click(), id); await look('zk ' + id, false); }
  await tap('#zukan [data-back]', 400);
  await tap('#h-eq', 900); await look('eq'); ok((await ev(() => [...document.querySelectorAll('#e-pick .cell')].slice(0, 4).map(e => e.dataset.id))).includes('none') && await ev(() => document.querySelector('#e-pick .grid').scrollTop) === 0, 'そうび：すべて は一番上から（素手が見える）');
  await tap('#e-slots [data-k=head]', 400); s = await swipe('#e-pick .grid'); ok(s[0] > 40, `そうびの一覧がスライドできる ${s}`);
  await tap('#e-slots [data-k=weapon]', 300); await tap('#e-det'); await look('eq-det'); const y0 = await ev(() => document.querySelector('#e-list').getBoundingClientRect().top); s = await swipe('#e-pick .edet'); ok(s[1] > 0 && s[0] > Math.min(40, s[1] - 2) && await ev(() => document.querySelector('#e-list').getBoundingClientRect().top) === y0, `そうびの くわしく がスライドできて「一覧へもどる」は動かない ${s}`); await look('eq-det2');
  await tap('#e-list'); for (const t of ['head', 'body', 'sub']) { await tap(`#e-slots [data-k=${t}]`, 500); await look('eq-' + t); }
  for (const t of ['head', 'body']) { await tap(`#e-slots [data-k=${t}]`, 300); for (const id of await ev(() => [...document.querySelectorAll('#e-pick .cell:not(.wip)')].map(e => e.dataset.id))) { await ev(i => document.querySelector(`#e-pick [data-id="${i}"]`).click(), id); await look('eq ' + id, false); } }
  // カードの名前は全部同じ大きさの字・3段見える・頭と体にも くわしく（一番長い説明がはみ出さない）
  for (const t of ['head', 'body', 'weapon']) { await tap(`#e-slots [data-k=${t}]`, 300); const q = await ev(() => [[...new Set([...document.querySelectorAll('#e-pick .cell > span')].map(e => getComputedStyle(e).fontSize))].join(), [...document.querySelectorAll('#e-pick .cell')].filter(c => { const g = c.parentElement; return c.offsetTop - g.offsetTop + c.offsetHeight <= g.clientHeight + 6; }).length]); ok(!q[0].includes(',') && q[1] >= 15, `カードの字の大きさ・最初に見える数 ${t} ${q}`); }
  for (const [t, id] of [['head', 'viking'], ['body', 'body_toy_soldier'], ['body', 'body_matsuri_happi']]) { await tap(`#e-slots [data-k=${t}]`, 300); await ev(i => document.querySelector(`#e-pick [data-id="${i}"]`).click(), id); await tap('#e-det', 300); ok(await ev(() => /%/.test(document.querySelector('#e-pick .edet').textContent)), 'くわしくに数字 ' + id); await look('eq-det-' + id); await tap('#e-list', 200); }
  await tap('#equip [data-back]', 400);
  // れんしゅうのポーズの「そうび」
  await tap('#h-vs'); await tap('#t-prac'); await tap('#prac'); await p.waitForFunction(() => __dbg.gs === 'play'); await p.waitForTimeout(300); await tap('#pausebtn'); await look('prac-pause'); await tap('#pz-eq', 500);
  for (const t of ['weapon', 'head', 'body', 'sub']) { await tap(`#pz-slots [data-k=${t}]`, 300); await look('prac-' + t); } await tap('#pz-slots [data-k=head]', 300); await ev(() => { document.querySelector('#pz-pick .grid').scrollTop = 0; });
  s = await swipe('#pz-pick .grid'); ok(s[1] <= 1 || s[0] > 40, `れんしゅうの そうびの一覧がスライドできる ${s}`); await tap('#pz-slots [data-k=weapon]', 300); await tap('#pe-det'); await look('prac-det'); s = await swipe('#pz-pick .edet'); ok(s[1] <= 1 || s[0] > Math.min(40, s[1] - 2), `れんしゅうの くわしく がスライドできる ${s}`);
  await tap('#pz-b'); await tap('#pz-home', 400);
  for (const lab of [1, 0]) {
    if (!lab) { await tap('#h-set'); await tap('#st-ctl'); await tap('[data-k=lab]'); await tap('#h-close'); }
    await tap('#h-vs'); await tap('[data-k="rule:score"]'); await tap('#cpugo'); await p.waitForFunction(() => __dbg.gs === 'play'); await ev(() => { for (const f of __dbg.fighters) if (!f.isPlayer) f.dummy = true; }); await p.waitForTimeout(2600); await ev(lab_ => { const P = __dbg.player; P.hp = lab_ ? 72 : 22; P.sta = 60; P.gauge = 1.6; }, lab); await p.waitForTimeout(200);
    await look(lab ? 'play' : 'play-nolab'); if (!lab) ok(await ev(() => [...document.querySelectorAll('.btn')].filter(e => e.offsetWidth).every(e => getComputedStyle(e).fontSize === '0px')), 'ボタンの文字 OFF：全部しるしだけ');
    const q = await ev(() => { const r = document.querySelector('#b-dodge').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: q[0], y: q[1] }] }); await p.waitForTimeout(120); if (lab) await p.screenshot({ path: `${__dirname}/out/phone-${k}-press.png` });
    ok(await ev(() => document.querySelector('#b-dodge').getBoundingClientRect().width) < q[2] - 2, '押している間は沈む'); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(250); ok(Math.abs(await ev(() => document.querySelector('#b-dodge').getBoundingClientRect().width) - q[2]) < .5, 'はなすと戻る');
    await tap('#pausebtn'); await look('pause', lab === 1); await tap('#pz-home', 400);
  }
  console.log(errs.join('\n') || 'NO ERRORS'); console.log(ng ? 'NG ' + ng : '全部合格'); await b.close();
})();
