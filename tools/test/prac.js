// れんしゅうのポーズの「そうび」と「相手が攻撃する」：付けかえて同じ場所から続く・保存・技の途中でも姿勢がこわれない・攻撃してくるのは1羽だけ
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
const S = +process.env.DPR || 1;   // 見せる画像は DPR=2 REALFONT=1
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let ng = 0; const errs = [], ok = (c, t) => { console.log(c ? 'OK' : 'NG', t); if (!c) ng++; };
  for (const [name, w, h, touch] of [['ph', 844, 390, true], ['se', 667, 375, true], ['pc', 1280, 720, false], ['pt', 1024, 768, true]].filter(d => !process.argv[2] || d[0] === process.argv[2])) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: S, hasTouch: touch, isMobile: touch });
    p.on('pageerror', e => errs.push(name + ' PAGEERR ' + e.message + (e.stack || '').split('\n').slice(1, 3).join(' '))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(name + ' ' + m.text().slice(0, 300)); });
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
    await require('./font.js')(p);
    const ev = (f, a) => p.evaluate(f, a), tap = s => touch ? p.tap(s) : p.click(s), shot = n => p.screenshot({ path: `${__dirname}/out/prac-${name}-${n}.png` });
    await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 30000 });
    await tap('#t-tap'); await p.waitForTimeout(300);
    await tap('#h-vs'); await tap('#t-prac'); await p.waitForTimeout(200); await shot('card'); await tap('#prac'); await p.waitForFunction(() => __dbg.gs === 'play'); await p.waitForTimeout(500);
    // 文字と窓：画面に入る・説明の文字がボタンにかからない・枠の名前がはみ出さない
    const fit = () => ev(() => {
      const out = [], q = document.querySelector('.pzp').getBoundingClientRect(); if (q.top < 0 || q.bottom > innerHeight || q.left < 0 || q.right > innerWidth) out.push('窓');
      const box = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      for (const e of document.querySelectorAll('#pause button')) if (e.offsetWidth && !e.closest('.grid') && box(e).width > e.getBoundingClientRect().width - 2) out.push('ボタンの文字 ' + e.textContent);
      const inf = document.querySelector('#pz-inf'); if (inf) {
        const r = inf.getBoundingClientRect(); for (const e of inf.querySelectorAll('h3,p')) { const t = box(e); if (t.right > r.right || t.bottom > r.bottom + 1) out.push('説明 ' + e.textContent.slice(0, 12)); for (const y of inf.querySelectorAll('.ybtn')) if (hit(t, y.getBoundingClientRect()) && [...e.childNodes].some(n => { const g = document.createRange(); g.selectNodeContents(n); return [...g.getClientRects()].some(c => hit(c, y.getBoundingClientRect())); })) out.push('ボタンにかかる ' + e.textContent.slice(0, 12)); }
        if (r.right > document.querySelector('#pz-go').getBoundingClientRect().left) out.push('つづける');
      }
      return out;
    });
    const go = async () => { const c = await ev(() => __dbg.clock); await tap('#pz-go'); await p.waitForFunction(q => __dbg.clock > q + .15, c); };
    const eq = () => ev(() => { const P = __dbg.player; return [P.head, P.body, ...P.weapons, P.weapon, P.pos.x.toFixed(2), P.pos.z.toFixed(2), Math.round(P.hp)].join(); });
    const saved = () => ev(() => { const e = JSON.parse(localStorage.getItem('penpen-save')).eq; return [e.head, e.body, e.weapon, e.sub].join(); });
    // 1) 窓と、付けかえ
    await ev(() => { const P = __dbg.player; P.pos.set(2.5, P.pos.y, 14); P.hp = 60; __dbg.fighters[1].hp = 44; });
    await tap('#pausebtn'); await p.waitForTimeout(250); await shot('menu'); let r = await fit(); ok(!r.length, `${name} ポーズの窓 ${r}`);
    await tap('#pz-eq'); await p.waitForTimeout(400); await shot('wpn'); r = await fit(); ok(!r.length, `${name} そうびの窓（武器） ${r}`);
    await tap('#pz-slots [data-k=head]'); await p.waitForTimeout(300); const was = await eq();
    await tap('#pz-pick [data-id=head_ninja_band]'); await p.waitForTimeout(250); await shot('head');
    ok(await ev(() => /スタミナの回復/.test(document.querySelector('#pz-inf').textContent)), `${name} 効果が読める`);
    await tap('#pz-slots [data-k=body]'); await ev(() => document.querySelector('#pz-pick [data-id=body_ninja_dogi]').click()); await tap('#pe-det'); await p.waitForTimeout(150); await shot('bdet'); ok(await ev(() => /丸太/.test(document.querySelector('#pz-pick .edet').textContent)), `${name} くわしくに使い方が出る`); await tap('#pe-list');
    ok(await saved() === 'head_ninja_band,body_ninja_dogi,burning_sword,none', `${name} 保存 ${await saved()}`);
    // 全部の説明が枠に入る・ボタンにかからない
    const bad = [];
    for (const k of ['head', 'body', 'weapon', 'sub']) {
      await tap(`#pz-slots [data-k=${k}]`); const ids = await p.$$eval('#pz-pick .cell:not(.wip)', a => a.map(e => e.dataset.id)), keep = await ev(q => __dbg.save.eq[q], k);
      for (const id of [...ids, keep]) { await ev(i => document.querySelector(`#pz-pick .cell[data-id=${i}]`).click(), id); const q = await fit(); if (q.length) bad.push(id + '：' + q); }
    }
    ok(!bad.length, `${name} 全部の説明が入る ${bad.slice(0, 4).join(' / ')}`);
    // もとの選び方にもどしてから つづける
    await ev(() => Object.assign(__dbg.save.eq, { head: 'head_ninja_band', body: 'body_ninja_dogi', weapon: 'heavy_blade', sub: 'blue_blaster' }));
    ok(await eq() === was, `${name} 止まっている間は着がえない`); await go(); r = await eq();
    ok(r === 'head_ninja_band,body_ninja_dogi,heavy_blade,blue_blaster,heavy_blade,2.50,14.00,60' && await ev(() => __dbg.fighters[1].hp) === 44, `${name} つづける：同じ場所・HP で着がえる ${r}`);
    await shot('play');
    // 一覧の位置をおぼえている（つづけて試すとき）・くわしく（「見る」は出さない）
    await tap('#pausebtn'); await tap('#pz-eq'); await tap('#pz-slots [data-k=head]'); await p.waitForTimeout(150);
    await ev(() => { document.querySelector('#pz-pick .grid').scrollTop = 120; }); await p.waitForTimeout(150); const top = await ev(() => document.querySelector('#pz-pick .grid').scrollTop);
    await go(); await tap('#pausebtn'); await tap('#pz-eq'); ok((top > 20 || name === 'pt') && await ev(() => document.querySelector('#pz-pick .grid').scrollTop) === top, `${name} 一覧の位置をおぼえている ${top}`);
    await tap('#pz-slots [data-k=weapon]'); await tap('#pe-det'); await p.waitForTimeout(150); await shot('det'); r = await fit(); ok(!r.length && !(await p.$('#pz-pick [data-show]')), `${name} くわしく ${r}`); await tap('#pe-list');
    // 2) 相手が攻撃する：ふだんは OFF・ON にすると1羽だけ・ロックした相手にかわる・OFF でもどる
    await tap('#pz-b'); ok(await ev(() => document.querySelector('#pz-atk').getAttribute('aria-pressed')) === 'false', `${name} ふだんは攻撃しない`);
    await tap('#pz-atk'); await shot('atk'); r = await fit(); ok(!r.length, `${name} ON の窓 ${r}`); await go(); ok(/1羽ずつ攻撃/.test(await p.textContent('#toast')), `${name} お知らせ`);
    if (name === 'ph') {
      const sim = sec => ev(async t => { const c = __dbg.clock, set = new Set(), F = __dbg.fighters; while (__dbg.clock < c + t) { for (const f of F.slice(1)) if (['attack', 'skill', 'special', 'charge', 'rush'].includes(f.state)) set.add(f.slot); __dbg.player.hp = 100; await new Promise(q => setTimeout(q, 25)); } return [...set]; }, sec);
      await ev(() => { __dbg.fighters.slice(1).forEach(f => { f.hp = 100; }); __dbg.player.pos.set(0, 0, 13); __hit = 0; const h = __dbg.player.hurt; __dbg.player.hurt = function (...a) { const q = h.apply(this, a); if (q) __hit++; return q; }; });
      let a = await sim(7); ok(a.length === 1 && await ev(() => __hit) > 0, `攻撃してくるのは1羽だけ・当たる ${a} 当たった数 ${await ev(() => __hit)}`);
      const o = a[0] === 3 ? 1 : 3; await ev(i => { const f = __dbg.fighters[i]; f.pos.set(__dbg.player.pos.x + 3, 0, __dbg.player.pos.z); f.hp = 100; __dbg.setLock(f); }, o); await p.waitForTimeout(400); a = await sim(6);
      ok(a.includes(o) && a.length <= 2, `ロックした相手にかわる ${a}`);
      a = await ev(() => { const [, a, b] = __dbg.fighters, h = b.hp; b.iT = 0; __dbg.applyHit(b, 10, a, new THREE.Vector3(0, 0, 1), null); return [h, b.hp, __dbg.fighters[2].weapon]; }); ok(a[2] === 'burning_sword', `炎の武器の相手がいる ${a}`);
      await tap('#pausebtn'); await tap('#pz-re'); await p.waitForTimeout(200); await tap('#pausebtn'); ok(await p.$('#pz-atk.on'), 'やりなおす：ON のまま'); await tap('#pz-atk'); await go(); await p.waitForTimeout(900); a = await sim(3); ok(!a.length, `OFF にすると攻撃しない ${a}`);
      // 3) 技の途中などで着がえても、ふつうに立っている姿勢にもどる（最初からその装備だった羽と比べる。0.07 までの違いは、立っている時の息〔js/motion.js〕の分）
      const st = await ev(() => {
        const D = __dbg, me = D.player, out = []; D.freeze = true; D.setLock(null);
        for (const f of D.fighters) if (f !== me) f.pos.set(50 + f.slot * 3, 0, 50);
        const E = (w, s = 'none') => ({ head: 'crown', body: 'cape', weapon: w, sub: s }), P = me.p, V3 = o => [o.x, o.y, o.z];
        const pose = () => { me.phase = 0; D.step(1); return [...V3(P.model.position), ...V3(P.model.rotation), ...V3(P.model.scale), ...V3(P.arm.rotation), ...V3(P.lf.rotation), ...V3(P.arm.scale), ...V3(P.lf.scale), P.lf.children[0].rotation.z, ...V3(P.arm.children[0].rotation), ...P.feet.flatMap(f => [...V3(f.position), ...V3(f.rotation)]), ...V3(P.wpn.position), ...V3(P.wpn.rotation), ...V3(P.wpn.scale), +P.wpn.visible, +!!P.off]; };
        const reset = w => { me.refit(E('none')); Object.assign(me, { hp: 100, sta: 100, gauge: 3, state: 'idle', st: 0, vy: 0, dodgeCd: 0, iT: 0, stunDur: 0, combo: 0 }); me.kb.set(0, 0, 0); me.pos.set(0, 0, 14); me.yaw = Math.PI; me.refit(E(w)); D.step(60); };
        const base = {}; for (const w of ['iron_sword', 'heavy_blade', 'twin_fang', 'blue_blaster', 'blue_sniper', 'iron_knuckle']) { reset(w); D.step(90); base[w] = pose(); }
        const CASE = [['攻撃', { attack: true }, 8], ['連続攻撃のあと', { attack: true }, 24], ['スキル', { skill: true }, 14], ['必殺技', { special: true }, 30], ['回避', { dodge: true, move: { x: 1, z: 0 } }, 6], ['ジャンプ', { jump: true }, 15], ['武器ボタン', { step: true, guard: true }, 8], ['ため', { charge: true }, 1]];
        let n = 0; for (const from of Object.keys(base)) for (const [t, inp, k] of CASE) for (const to of ['iron_sword', 'heavy_blade', 'blue_blaster', 'iron_knuckle']) {
          if (from === to) continue; reset(from); if (from === 'blue_blaster') me.ammo = 5; D.step(k, inp); const s = me.state, x = me.pos.x, z = me.pos.z; me.refit(E(to));
          if (Math.hypot(P.model.rotation.x, P.model.rotation.y, P.model.rotation.z) > .001 || D.projs.some(q => q.fist)) out.push(`${from} ${t}（${s}）：つづけた瞬間に まっすぐ立っていない`);
          if (me.pos.x !== x || me.pos.z !== z) out.push(`${from} ${t}：場所`); if (me.weapon !== to || me.state !== 'idle') out.push(`${from} ${t}：${me.state}`);
          D.step(150); const q = pose(), d = Math.max(...q.map((v, i) => Math.abs(v - base[to][i]))); n++; if (!(d < .07)) out.push(`${from} ${t}（${s}）→ ${to}：${d.toFixed(3)} @${q.findIndex((v, i) => Math.abs(v - base[to][i]) >= .07)}`);
        }
        // 弾は満タン・ロケランを持っている間でも、選んだ武器にかわり、ロケランは残る
        reset('blue_blaster'); me.ammo = 3; me.refit(E('iron_sword', 'blue_blaster')); D.step(5); me.swBuf = .3; D.step(30); const am = me.ammo; reset('iron_sword'); me.doRocket(); D.step(30); const rk = me.wt; me.refit(E('twin_fang')); D.step(10);
        out.push([am === 15 && rk === 'rocket' && me.weapon === 'twin_fang' && me.inv.rocket === 3 ? '' : `弾 ${am}・ロケラン ${rk} → ${me.weapon} ${me.inv.rocket}`].join(''));
        // 倒れている間に選んでも、復活したら新しい装備
        me.hurt(999, null); const dead = !me.alive; me.refit(Object.assign(E('heavy_blade'), { head: 'head_chef_hat' })); D.step(5); me.revive(); D.step(150); const q = pose(), d = Math.max(...q.map((v, i) => Math.abs(v - base.heavy_blade[i]))); if (!dead || me.head !== 'head_chef_hat' || me.weapon !== 'heavy_blade' || d > .07) out.push(`倒れている間：${dead} ${me.weapon} ${d.toFixed(3)}`);
        D.freeze = false; return [n, out.filter(Boolean)];
      });
      ok(!st[1].length, `技の途中で着がえても姿勢がこわれない（${st[0]}通り） ${st[1].slice(0, 12).join(' / ')}${st[1].length > 12 ? ` ほか${st[1].length}` : ''}`);
    }
    // 4) ホームのそうびにも残る・ほかのモードには出ない
    const last = await saved(); await tap('#pausebtn'); await tap('#pz-home'); await tap('#h-eq'); await p.waitForTimeout(400); await tap('#e-slots [data-k=head]'); await p.waitForTimeout(500);
    ok((await ev(() => { const P = __dbg.player; return [P.head, P.body].join(); })) === last.split(',').slice(0, 2).join(), `${name} ホームのそうびに残る ${last}`); if (process.env.SHEET) await p.waitForTimeout(700); await shot('home');
    await ev(() => document.querySelector('#e-pick [data-id=head_chef_hat]').click()); ok(await ev(() => __dbg.player.head) === 'head_chef_hat', `${name} ホームでも付けかえる`); await tap('#equip [data-back]');
    await tap('#h-vs'); await tap('#cpugo'); await p.waitForFunction(() => __dbg.gs === 'play'); await tap('#pausebtn'); ok(!(await p.$('#pz-eq')) && !(await p.$('#pz-atk')), `${name} CPUと対戦には出ない`);
    await p.close();
  }
  console.log(errs.join('\n') || 'NO ERRORS'); console.log(ng ? `NG ${ng}` : '全部合格'); await b.close();
})();
