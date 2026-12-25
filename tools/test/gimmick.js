// 装備の特殊能力（js/gimmick.js。docs/gear.md「装備の効果」）を練習モードで1つずつ確かめる。時計を止めて __dbg.step で進めるので速い
// 見るもの：体の能力が効く・頭の数字が効く・そろいの頭と体で同じ効果にならない・くわしくの文字・外すと元どおり（ふつうの羽の動きが変わっていない）・エラーなし
const fs = require('fs'), { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }), errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + (e.stack || '').split('\n').slice(1, 3).join(' '))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') }));
  await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 20000 });
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(1200);
  const res = await p.evaluate(() => {
    const D = __dbg, G = D.GIM, N = G.N, me = D.player, foe = D.fighters[1], out = [], V = (x, y, z) => new THREE.Vector3(x, y, z); D.freeze = true;
    const ok = (n, c, i) => out.push([!!c, n, i === undefined ? '' : JSON.stringify(i)]), r2 = v => Math.round(v * 100) / 100;
    for (const f of D.fighters) if (f !== me && f !== foe) f.pos.set(60 + f.slot * 3, 0, 60);
    const wear = (h, bd) => { me.setGear('none', 'none'); foe.setGear('none', 'none'); me.setGear(h || 'none', bd || 'none'); G.clear(); G.reset(me); G.reset(foe); for (const f of [me, foe]) { Object.assign(f, { alive: true, state: 'idle', st: 0, hp: f.max, sta: 100, staT: 0, iT: 0, vy: 0, combo: 0, comboT: 0, burnT: 0, slowT: 0, blindT: 0, hs: 0, dodgeCd: 0, dash: false, buf: 0, sBuf: 0, spBuf: 0, spawnT: 0, gauge: 3, stunDur: 0, ground: true }); f.kb.set(0, 0, 0); } me.setWeapon('iron_sword', true); me.pos.set(0, 0, 12); foe.pos.set(0, 0, 9); me.yaw = Math.PI; foe.yaw = 0; me.home.copy(me.pos); D.setLock && D.setLock(null); };
    const S = (n, i) => { for (let k = 0; k < n; k++) { D.step(1, i && (k === 0 ? i : { move: i.move, jumpH: i.jumpH, dash: i.dash, charge: i.charge })); if (i && k) { } } };
    // step は最初のコマだけ入力を渡す → 押したままの物は毎コマ渡す
    const F = me.update.bind(me), hold = {}; me.update = (dt, inp) => F(dt, Object.assign(inp, hold)); const H = o => { for (const k in hold) delete hold[k]; Object.assign(hold, o || {}); };
    const jump = () => { D.step(1, { jump: true }); }, top = () => { let n = 0; while (me.vy > 0 && n++ < 60) D.step(1); };
    const fall = () => { let n = 0; while (!me.ground && n++ < 600) D.step(1); return n; };
    const run = (n, o) => { H(Object.assign({ move: { x: 1, z: 0 } }, o)); const x = me.pos.x; D.step(n); const d = me.pos.x - x; H(); return d; };
    // 0) なしの基準
    wear(); jump(); top(); const base = fall(); wear(); me.pos.x = -6; const walk = run(30); wear(); me.pos.x = -6; const dash0 = run(30, { dash: true });
    ok('基準：歩く 0.5秒', Math.abs(walk - 3.2) < .1, r2(walk));
    // 1) ジェットパック（前はプロペラの帽子の能力）
    wear(null, 'jet'); jump(); H({ jumpH: true }); top(); const slow = fall(); H(); ok('ジェットパック：押したままだと ゆっくり落ちる', slow > base * 2, [base, slow]); ok('ジェットパック：スタミナを使う', me.sta < 95, r2(me.sta));
    wear(null, 'jet'); jump(); top(); ok('ジェットパック：押さなければ ふつう', Math.abs(fall() - base) <= 1);
    // 5) おりがみ
    wear('head_origami_samurai', 'body_origami_samurai'); jump(); D.step(1); const st1 = !!me.gm.glide; D.step(12); const z0 = me.pos.z; D.step(1, { jump: true }); const n = fall(), gl = Math.abs(me.pos.z - z0); ok('おりがみ：始めのジャンプでは滑空しない', !st1); ok('おりがみ：もう一度で前へ滑空', gl > 6, [r2(gl), n]); D.step(30); ok('おりがみ：下りたら終わる', !me.gm.glide && me.gm.fly < .1);
    // 2) 兵隊
    wear('head_toy_soldier', 'body_toy_soldier'); for (let i = 0; i < 6; i++) { me.state = 'attack'; foe.iT = 0; foe.hp = 100; D.applyHit(foe, N.march.per, me, V(0, 0, -1), null); } me.state = 'idle'; ok('兵隊：段は5まで', me.gm.com === 5, me.gm.com); me.hs = 0; me.pos.set(-6, 0, 14); const w2 = run(30); ok('兵隊：足が速くなる', w2 > walk * 1.15, r2(w2)); D.step(180); ok('兵隊：時間がたつと 0 にもどる', me.gm.com === 0);
    // 当てた回数ではなく、当てたダメージでたまる（双剣とグローブだけが強くならないように）
    { const per = (d, n) => { wear(null, 'body_toy_soldier'); for (let i = 0; i < n; i++) { foe.iT = 0; foe.hp = 100; D.applyHit(foe, d, me, V(0, 0, -1), null); } return me.gm.com; }; ok('兵隊：手数が多くても ダメージが同じなら同じ段', per(4, 6) === per(24, 1) && per(4, 6) === Math.floor(24 / N.march.per), [per(4, 6), per(24, 1)]); }
    // 3) 電球
    wear('head_bulb_helmet'); foe.pos.set(0, 0, 9); const h3 = foe.hp; D.step(1, { skill: true }); ok('電球：光るのは見た目だけ（ひるませない）', foe.hp === h3 && foe.state !== 'stun' && G.st(me).flash > 0, [foe.hp, foe.state]);
    // 4) レーダー
    wear('head_space_radar'); D.step(20); ok('レーダー：さがし物がある', !!me.gm.tgt, me.gm.tgt);
    // 6) つみき
    const kb6 = (h, bd, n) => { wear(h, bd); D.step(20); let arm = 0; for (let i = 0; i < n; i++) { me.iT = 0; me.state = 'idle'; D.applyHit(me, 10, foe, V(0, 0, 9), null); if (me.state !== 'stun') arm++; } return [arm, r2(100 - me.hp)]; };
    const a6 = kb6('head_block_crown', 'body_block_armor', 1), b6 = kb6(null, null, 1), c6 = kb6('head_block_crown', 'body_block_armor', 5); ok('つみき：立っていれば ふんばって 2割へる', a6[0] === 1 && a6[1] === 8 && b6[0] === 0 && b6[1] === 10, [a6, b6]); ok('つみき：4回まで', c6[0] === 4, c6);
    { wear('head_block_crown', 'body_block_armor'); D.step(20); D.applyHit(me, 10, foe, V(0, 0, 9), null); let mv = 0; const c = me.p.gear[0].parts.head.children[0]; const y0 = c.position.y; for (let i = 0; i < 8; i++) { D.step(1); mv = Math.max(mv, Math.abs(c.position.x) + Math.abs(c.position.y - y0)); } D.step(60); ok('つみき：受けると カコンとゆれて、もどる', mv > .003 && Math.abs(c.position.x) < 1e-6, r2(mv * 100)); }
    // 7) 絵の具
    wear('head_artist_beret', 'body_artist_smock'); me.pos.set(-6, 0, 14); run(40, { dash: true }); ok('芸術家：ダッシュの跡が残る', G.paints.length >= 4, G.paints.length); foe.pos.copy(G.paints[1].m.position); D.step(2); ok('芸術家：ふんだ相手がおそくなる', foe.gm && foe.gm.pnt > 0 || G.st(foe).pnt > 0); ok('芸術家：自分は平気', !(me.gm.pnt > 0)); D.step(330); ok('芸術家：消える', G.paints.length === 0, G.paints.length);
    // 8) 海賊
    const k8 = (h, bd) => { wear(h, bd); me.state = 'attack'; foe.kb.set(0, 0, 0); D.applyHit(foe, 2, me, V(0, 0, -3), null); return r2(foe.kb.length()); }; const p1 = k8(), p2 = k8('head_pirate_hat', 'body_pirate_vest'), p3 = k8('head_cowboy_hat'); ok('海賊：ふっとばす力（頭は カウボーイハット ＋30%）', p2 > p1 * 1.5 && Math.abs(p3 / p1 - 1.3) < .02, [p1, p3, p2]);
    // 9) 忍者
    { const dg = () => { me.state = 'idle'; me.dodgeCd = 0; me.sta = 100; me.iT = 0; D.step(1, { dodge: true }); }, atk = src => D.applyHit(me, 10, src || foe, V(0, 0, 1), null), cnt = () => G.decoys.length, fresh = () => { G.clear(); G.reset(me); me.hp = 100; };
      wear(null, 'body_ninja_dogi'); fresh(); dg(); ok('忍者：回避しただけでは出ない', me.state === 'dodge' && cnt() === 0); D.step(40); atk(); ok('忍者：ふつうに当たったら出ない', cnt() === 0 && me.hp < 100, me.hp);
      fresh(); dg(); atk(me); ok('忍者：自分の爆弾では出ない', cnt() === 0); atk(); ok('忍者：ぎりぎりでよけると身代わり・ダメージなし', cnt() === 1 && me.hp === 100, [cnt(), me.hp]); ok('忍者：相手が引っかかる', G.lure(foe, me) === G.decoys[0]); ok('忍者：通信のしるし', G.flags(me) & 64);
      D.step(120); ok('忍者：消える', cnt() === 0 && !(G.flags(me) & 64)); dg(); atk(); ok('忍者：8秒たつまでは出ない', cnt() === 0); D.step(60 * 6 + 10); dg(); atk(); ok('忍者：8秒たつと また出る', cnt() === 1);
      fresh(); me.state = 'idle'; me.sta = 100; me.doStep({ x: 1, z: 0 }, 1); atk(); ok('忍者：双剣のステップでも出る', cnt() === 1); me.stepK = false;
      fresh(); wear(); dg(); atk(); ok('忍者：胴着がなければ出ない', cnt() === 0);
      // 自分が忍者をロックしているとき：丸太に移る → 消えると外れたまま
      wear(); foe.setGear('none', 'body_ninja_dogi'); G.reset(foe); D.setLock(foe); const own0 = foe.owned; foe.owned = false; foe.pos.set(0, 0, 10); G.net(foe, 64); const d = G.decoys[0]; ok('忍者：ロックが丸太に移る（ほかの端末の羽のしるしから）', d && D.lockT === d); G.net(foe, 64); ok('忍者：しるしが続いても1本だけ', G.decoys.length === 1); D.step(130); ok('忍者：丸太が消えると alive でなくなる（frame がロックを外す）', !d.alive); foe.owned = own0; D.setLock(null); }
    // 10) レスキュー
    wear(null, 'body_rescue_vest'); foe.pos.set(0, 0, 9.6); me.yaw = Math.PI; D.step(1, { dodge: true }); ok('レスキュー：泡で押す', foe.kb.length() > 4 && foe.hp < 100, r2(foe.kb.length())); me.iT = 0; me.hp = 100; me.hurt(10, foe, true); ok('レスキュー：炎を7割へらす', Math.abs(me.hp - 97) < .01, me.hp);
    // 11) カウボーイ
    wear('head_cowboy_hat', 'body_cowboy_vest'); ok('カウボーイ：ロックの距離', G.lockR(me) > 1.39 && G.lockR(foe) === 1); me.state = 'attack'; me.mv = 'a1'; ok('カウボーイ：最初の一撃が速い', G.rate(me) === 1.25); me.mv = 'a2'; ok('カウボーイ：2段目はふつう', G.rate(me) === 1); me.state = 'idle';
    // 12) コック
    wear(null, 'body_chef_apron'); me.hp = 30; me.inv.potion = 5; me.useItem('potion'); ok('コック：回復薬 1.4倍', me.hp === 79, me.hp); D.step(300); ok('コック：少しずつ回復', me.hp > 79.4 && me.hp < 83, r2(me.hp));
    // 13) ダイバー
    const k13 = (h, bd) => { wear(h, bd); D.applyHit(me, 2, foe, V(0, 0, 5), null); return r2(me.kb.length()); }; const d1 = k13(), d2 = k13(null, 'body_marine_gear'); ok('ダイバー：ふっとびにくい', d2 < d1 * .65, [d1, d2]); const dn = (h, bd) => { wear(h, bd); for (let i = 0; i < 3; i++) { me.iT = 0; me.kb.set(0, 0, 0); D.applyHit(me, 2, foe, V(0, 0, 2), null); } return r2(me.kb.length()); }, e1 = dn(), e2 = dn('head_diver_cap', 'body_marine_gear'); ok('ダイバー：3回続けて受けたダウンでも ふっとびにくい', e1 === 9 && Math.abs(e2 - 5.4) < .01, [e1, e2]); ok('ダイバー：ほふく 1.8倍', G.crawl(me) === 1.8);
    // 14) おまつり
    wear('head_matsuri_hachimaki', 'body_matsuri_happi'); me.state = 'attack'; for (let i = 0; i < 10; i++) { foe.iT = 0; foe.hp = 100; D.applyHit(foe, N.fes.need / 10 + .01, me, V(0, 0, -1), null); } me.state = 'idle'; me.hs = 0; ok('おまつり：決まったダメージでフィーバー', me.gm.fev > 7, r2(me.gm.fev)); me.pos.set(-6, 0, 14); const w14 = run(30); ok('おまつり：足が速くなる', w14 > walk * 1.1, r2(w14)); D.step(600); ok('おまつり：終わる', me.gm.fev === 0);
    // 15) ローラー
    wear(null, 'body_roller_dash'); me.pos.set(-12, 0, 14); const r1 = run(60), v1 = me.gm.rv.length(); D.step(12); const coast = me.gm.rv.length(); ok('ローラー：はなしても すべる', coast > 1.5 && coast < v1, [r2(v1), r2(coast)]); D.step(200); ok('ローラー：止まる', me.gm.rv.length() < .05); me.pos.set(-14, 0, 14); G.reset(me); run(130); ok('ローラー：走り続けると速くなる', me.gm.rv.length() > 7.6, r2(me.gm.rv.length()));
    // 16) 頭の数字
    const near = (a, b) => Math.abs(a - b) < .011, hit = (h, d) => { wear(h); d === 'def' ? D.applyHit(me, 10, foe, V(0, 0, 1), null) : D.applyHit(foe, 10, me, V(0, 0, 1), null); return 100 - (d === 'def' ? me : foe).hp; };
    ok('頭：攻撃力 ＋10%・守り －8%（バイキング）', near(hit('viking'), 11) && near(hit('viking', 'def'), 10.8), [hit('viking'), hit('viking', 'def')]); ok('頭：守り ＋10%（ナイト）', near(hit('knight', 'def'), 9));
    { const w = h => { wear(h); me.pos.set(-6, 0, 14); return run(30); }, w0 = w(), a = w('box') / w0, b = w('knight') / w0; ok('頭：足の速さ ＋7%（ダンボール兜）・－6%（ナイト）', near(a, 1.07) && near(b, .94), [r2(w0), a, b]); }
    wear('head_matsuri_hachimaki'); D.step(2); ok('頭：スタミナの最大 125', me.staMax === 125, me.staMax); wear('head_bulb_helmet'); D.step(2); ok('頭：スタミナの最大 88（あふれた分は消える）', me.staMax === 88 && me.sta <= 88, [me.staMax, me.sta]);
    wear('wizard'); me.gauge = 0; me.addG(1); ok('頭：技ゲージ ＋20%', near(me.gauge, 1.2)); ok('頭：弾・ロック・回復薬・スタミナの回復', (wear('goggle'), near(G.shot(me), 1.25) && near(G.lockR(me), 1.4)) && (wear('explorer'), near(G.potion(me), 1.3)) && (wear('head_ninja_band'), near(G.sta(me), 1.3)));
    // 17) 全部の頭に効果がある・能力のある体に文字がある・そろいの頭と体で同じ効果がない（作者の決まり）・文字に数字の間ちがい（NaN など）がない
    { const S = __dbg.save, HD = Object.keys(D.thumbs()).filter(k => /^head-/.test(k)).map(k => k.slice(5)).filter(k => k !== 'none'), BD = Object.keys(D.thumbs()).filter(k => /^body-/.test(k)).map(k => k.slice(5)), bad = [], t = (k, id, f) => G.text(k, id, f);
      for (const h of HD) if (!t('head', h, true).length || t('head', h, true).length !== t('head', h).length) bad.push(h); for (const b of BD) { const a = t('body', b), f = t('body', b, true); if (!a.length !== !f.length) bad.push(b); }
      for (const [k, L] of [['head', HD], ['body', BD]]) for (const id of L) for (const f of [false, true]) for (const q of t(k, id, f)) if (/NaN|undefined|Infinity/.test(q[1]) || !['up', 'down', 'sp'].includes(q[0])) bad.push(id + q[1]);
      ok(`文字：頭${HD.length}・能力のある体${BD.filter(b => t('body', b).length).length}`, !bad.length && HD.length === 24, bad);
      const same = [['soldier', 'march', ['spd', 'rate']], ['block', 'block', ['def', 'kb']], ['pirate_hat', 'pirate', ['push']], ['rescue', 'resc', []], ['cowboy', 'cow', ['lock', 'shot', 'rate']], ['chef', 'chef', ['potion', 'sta']], ['diver', 'diver', ['kb']], ['matsuri', 'fes', ['spd', 'rate', 'atk']]].filter(([h, , ks]) => ks.some(k => (N.head[HD.find(x => x.includes(h))] || {})[k] > 0)); ok('そろいの頭と体で 同じ効果がない', !same.length, same); }
    // 外すと元どおり
    wear(); me.pos.x = -6; ok('外すと 元の速さ', Math.abs(run(30) - walk) < .02); wear(); me.pos.x = -6; ok('外すと 元のダッシュ', Math.abs(run(30, { dash: true }) - dash0) < .02);
    // ホームの明かりなどが残らない
    G.clear(); ok('片づけ', !G.paints.length && !G.decoys.length); me.update = F; delete me.update; D.freeze = false; return out;
  });
  // 1人用：床から N.solo より高い所では飛べない（塔の上から大ボスの囲いに入れてしまうため）。ためしの部屋（fly: true）は飛べる
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 20000 });
  res.push(...await p.evaluate(() => {
    const D = __dbg, G = PenGame, out = []; D.freeze = true;
    for (const fly of [false, true]) for (const [n, h, b, i] of [['ジェットパック', 'none', 'jet', { jumpH: true }], ['おりがみ', 'head_origami_samurai', 'body_origami_samurai', { jump: true }]]) {
      G.solo.start({ fly, spawn: { x: 0, z: 0, y: 0, yaw: 0 }, build(q) { q.col.box({ x: 0, z: 0, w: 80, d: 80, h: 0 }); }, update() {} });
      const me = D.player; me.setGear(h, b);
      const at = y => { me.pos.set(0, y, 0); me.vy = 0; me.ground = false; me.sta = 100; if (me.gm) Object.assign(me.gm, { glide: null, out: false }); D.step(2); D.step(1, i); return !!me.gm.flying; }, hi = at(16), lo = at(5);
      out.push([hi === fly && lo, `1人用${fly ? '（ためしの部屋）' : ''}：${n}は 高い所で${fly ? 'も飛べる' : 'は飛べない・低い所では飛べる'}`, JSON.stringify([hi, lo])]); G.solo.end('quit');
    }
    D.freeze = false; return out;
  }));
  let ng = 0; for (const [c, n, i] of res) { if (!c) ng++; console.log((c ? 'ok  ' : 'NG  ') + n + ' ' + i); }
  await p.waitForTimeout(500);
  console.log(ng || errs.length ? `NG ${ng}件` : 'ALL OK'); console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); await b.close();
})();
