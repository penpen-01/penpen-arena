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
    // 1) ジェットパック：押している間は高さが下がらない・スタミナがなくなると落ちる
    wear(null, 'jet'); jump(); H({ jumpH: true }); top(); D.step(3); const hy = me.pos.y; D.step(60); ok('ジェットパック：1秒たっても高さが下がらない', Math.abs(me.pos.y - hy) < .02 && hy > 1.4, [r2(hy), r2(me.pos.y)]); ok('ジェットパック：1秒で25使う', Math.abs(me.sta - (100 - 25 * 63 / 60)) < 1.5, r2(me.sta)); const hn = fall(); H(); ok('ジェットパック：スタミナがなくなると落ちる（満タンで約4秒）', me.ground && hn > 150 && hn < 230, hn);
    wear(null, 'jet'); jump(); top(); ok('ジェットパック：押さなければ ふつう', Math.abs(fall() - base) <= 1);
    // 翼：3段・4段目は出ない・スタミナがないと出ない・着くと元にもどる
    { const go = (n, sta) => { wear(null, 'wings'); if (sta !== undefined) { me.sta = sta; me.staT = 9; } jump(); let mx = 0; for (let i = 1; i < n; i++) { top(); D.step(1, { jump: true }); } for (let i = 0; i < 300 && !me.ground; i++) { D.step(1); mx = Math.max(mx, me.pos.y); } D.step(2); return [r2(mx), me.gm.jn]; }; const a = go(1), b2 = go(2), c = go(3), d = go(4), e = go(3, 12); ok('翼：3段ジャンプ（高さ）', a[0] < 1.8 && b2[0] > 2.3 && c[0] > 3.2 && c[0] < 3.7 && Math.abs(d[0] - c[0]) < .35, [a, b2, c, d]); ok('翼：スタミナがないと跳べない', e[0] < c[0] - .5, e); ok('翼：着くと数がもどる', c[1] === 0); wear(); jump(); top(); D.step(1, { jump: true }); ok('翼：なければ2段目は出ない', me.vy <= 0); }
    // マフラー：ダッシュ中だけ消える・見えなくなる・攻撃や被弾で出る・材質が元にもどる
    { wear(null, 'scarf'); me.pos.set(-12, 0, 14); run(40); ok('マフラー：歩いても消えない', !G.unseen(me)); run(20, { dash: true }); ok('マフラー：0.33秒では まだ', !G.unseen(me) && me.gm.hid > .4, r2(me.gm.hid)); run(20, { dash: true }); ok('マフラー：ダッシュで消える・通信のしるし', G.unseen(me) && (G.flags(me) & 128)); foe.pos.copy(me.pos).x += 2; ok('マフラー：相手の自動のねらいから外れる', !foe.autoAim(6, null, 4)); D.applyHit(me, 1, foe, V(0, 0, 1), null); D.step(1); ok('マフラー：当たると すぐ見つかる', !G.unseen(me)); D.step(40); ok('マフラー：姿がもどる', me.gm.hid === 0); run(40, { dash: true }); D.step(1); const face = me.p.model; let ink = 0, left = 0; const cnt = () => { let n = 0; me.p.root.traverse(o => { if (o.material && (o.material.stencilWrite || o.material.visible === false)) n++; }); return n; }; const n0 = cnt(); G.draw(() => { ink = cnt(); }); left = cnt(); ok('マフラー：描く間だけ影の材質・すぐ元にもどる', ink > 10 && left === n0 && !!face, [n0, ink, left]); }
    { wear(null, 'scarf'); me.pos.set(-12, 0, 14); run(45, { dash: true }); const on = G.unseen(me); me.heldT = .5; G.pre(me, 1 / 60, {}); ok('マフラー：つかまれると見つかる（よじ登り・はしごも同じ所）', on && !G.unseen(me)); me.heldT = 0; }
    // キャタピラ：前後は速く、横はおそい・ジャンプ・回避・ふりむき・守り
    { const lat = (bd, o) => { wear(null, bd); me.pos.set(0, 0, 14); D.setLock(foe); foe.pos.set(0, 0, -200); const p0 = me.pos.clone(); H(o); D.step(30); H(); D.setLock(null); return r2(me.pos.distanceTo(p0)); }, L = { move: { x: 1, z: 0 } }, FW = { move: { x: 0, z: -1 } }; const a = [lat(null, FW), lat('tread', FW), lat(null, L), lat('tread', L)]; ok('キャタピラ：前 +20%・横 −35%', Math.abs(a[1] / a[0] - 1.2) < .02 && Math.abs(a[3] / a[2] - .65) < .03, a);
      const dg = (bd, x, z) => { wear(null, bd); me.pos.set(0, 0, 8); me.yaw = Math.PI; const p0 = me.pos.clone(); D.step(1, { dodge: true, move: { x, z } }); while (me.state === 'dodge') D.step(1); return r2(me.pos.distanceTo(p0)); }; const b2 = [dg(null, 0, -1), dg('tread', 0, -1), dg('tread', 1, 0), dg('armor', 0, -1), dg('body_block_armor', 0, -1)]; ok('回避：キャタピラは前に長く横に短い・鎧 −30%・つみき −80%', b2[1] > b2[0] * 1.35 && b2[2] < b2[0] * .65 && Math.abs(b2[3] / b2[0] - .7) < .03 && b2[4] < b2[0] * .25, b2);
      wear(null, 'tread'); jump(); let mx = 0; for (let i = 0; i < 100 && !me.ground; i++) { D.step(1); mx = Math.max(mx, me.pos.y); } ok('キャタピラ：ジャンプは約1m', mx > .9 && mx < 1.1, r2(mx)); wear(null, 'tread'); me.yaw = 0; run(20, { move: { x: 0, z: -1 } }); ok('キャタピラ：ふりむきが おそい', Math.abs(me.yaw) < 1.4, r2(me.yaw));
      // 踏んばり：押している間はしゃがみ、放すと跳ぶ。すぐ放すと低い・0.4秒ためると ふつうの高さ
      const br = (n, bd = 'tread') => { wear(null, bd); H({ jumpH: true }); D.step(1, { jump: true }); D.step(n - 1); const low = me.ground && me.gm && me.gm.brOn; H({ jumpH: false }); let m = 0; for (let i = 0; i < 120; i++) { D.step(1); m = Math.max(m, me.pos.y); } H(); return [low, r2(m)]; }, s1 = br(6), s2 = br(30);
      ok('キャタピラ：踏んばっている間は跳ばない', s1[0] && s2[0]); ok('キャタピラ：すぐ放すと低い・踏んばると ふつうの高さ', s1[1] > .9 && s1[1] < 1.1 && s2[1] > 1.5 && s2[1] < 1.8, [s1[1], s2[1]]);
      wear(null, 'tread'); H({ jumpH: true }); D.step(1, { jump: true }); D.step(10); D.applyHit(me, 2, foe, V(0, 0, 3), null); D.step(1); ok('キャタピラ：当てられると踏んばりがとける', !me.gm.brOn); H(); D.step(60); ok('キャタピラ：とけたあとに 勝手に跳ばない', me.pos.y === 0 && me.ground, me.pos.y); }
    // リュック・ダンボール
    ok('リュック：始めに1つずつ・ほかは0', G.bag('pack') === 1 && G.bag('cape') === 0);
    { wear(null, 'boxarmor'); const h = (d, silent) => { me.iT = 0; me.combo = 0; silent ? me.hurt(d, foe, true) : D.applyHit(me, d, foe, V(0, 0, 1), null); return [r2(me.hp), me.gm.bs]; }; const a = h(8), b2 = h(4), c = h(3, true), d = h(10), e = h(10); ok('ダンボール：最初の20だけ箱が受ける（やけども）', a[0] === 100 && b2[0] === 100 && c[0] === 100 && d[0] === 95 && e[0] === 85, [a, b2, c, d, e]); ok('ダンボール：半分・ぜんぶで見た目が変わる・通信のしるし', a[1] === 0 && b2[1] === 1 && d[1] === 2 && (G.flags(me) & 512)); me.home.copy(me.pos); me.revive(); me.iT = 0; ok('ダンボール：復活すると新しい箱', G.st(me).bx === 20 && !(G.flags(me) & 768)); }
    // 5) おりがみ
    wear('head_origami_samurai', 'body_origami_samurai'); jump(); D.step(1); const st1 = !!me.gm.glide; D.step(12); const z0 = me.pos.z; D.step(1, { jump: true }); const n = fall(), gl = Math.abs(me.pos.z - z0); ok('おりがみ：始めのジャンプでは滑空しない', !st1); ok('おりがみ：もう一度で前へ滑空', gl > 6, [r2(gl), n]); D.step(30); ok('おりがみ：下りたら終わる', !me.gm.glide && me.gm.fly < .1);
    // 3) 電球
    wear('head_bulb_helmet'); foe.pos.set(0, 0, 9); const h3 = foe.hp; D.step(1, { skill: true }); ok('電球：光るのは見た目だけ（ひるませない）', foe.hp === h3 && foe.state !== 'stun' && G.st(me).flash > 0, [foe.hp, foe.state]);
    // 4) レーダー
    wear('head_space_radar'); D.step(20); ok('レーダー：さがし物がある', !!me.gm.tgt, me.gm.tgt);
    // 6) つみき
    { const f6 = bd => { wear(null, bd); let arm = 0; for (let i = 0; i < 6; i++) { me.iT = 0; me.state = 'idle'; D.applyHit(me, 10, foe, V(0, 0, 9), null); if (me.state !== 'stun') arm++; } return [arm, r2(100 - me.hp)]; }, a = f6('body_block_armor'), b2 = f6(null); ok('つみき：何回受けても ひるまない・ダメージはふつう', a[0] === 6 && a[1] === 60 && b2[0] === 0, [a, b2]); wear(null, 'body_block_armor'); D.step(1, { dodge: true }); ok('つみき：回避の無敵が短い', me.iT < .07, r2(me.iT)); }
    { wear('head_block_crown', 'body_block_armor'); D.step(20); D.applyHit(me, 10, foe, V(0, 0, 9), null); let mv = 0; const c = me.p.gear[0].parts.head.children[0]; const y0 = c.position.y; for (let i = 0; i < 8; i++) { D.step(1); mv = Math.max(mv, Math.abs(c.position.x) + Math.abs(c.position.y - y0)); } D.step(60); ok('つみき：受けると カコンとゆれて、もどる', mv > .003 && Math.abs(c.position.x) < 1e-6, r2(mv * 100)); }
    // 7) 絵の具
    wear('head_artist_beret', 'body_artist_smock'); me.pos.set(-6, 0, 14); run(40, { dash: true }); ok('芸術家：ダッシュの跡が残る', G.paints.length >= 4, G.paints.length); foe.pos.copy(G.paints[1].m.position); D.step(2); ok('芸術家：ふんだ相手がおそくなる', foe.gm && foe.gm.pnt > 0 || G.st(foe).pnt > 0); ok('芸術家：自分は平気', !(me.gm.pnt > 0)); D.step(330); ok('芸術家：消える', G.paints.length === 0, G.paints.length);
    // 8) 海賊
    const k8 = (h, bd) => { wear(h, bd); me.state = 'attack'; foe.kb.set(0, 0, 0); D.applyHit(foe, 2, me, V(0, 0, -3), null); return r2(foe.kb.length()); }; const p1 = k8(), p2 = k8('head_pirate_hat', 'body_pirate_vest'), p3 = k8('head_cowboy_hat'); ok('海賊：ふっとばす力（頭は カウボーイハット ＋30%）', p2 > p1 * 1.5 && G.items === undefined && Math.abs(p3 / p1 - 1.3) < .02, [p1, p3, p2]);
    // 9) 忍者
    { const dg = () => { me.state = 'idle'; me.dodgeCd = 0; me.sta = 100; me.iT = 0; D.step(1, { dodge: true }); }, atk = src => D.applyHit(me, 10, src || foe, V(0, 0, 1), null), cnt = () => G.decoys.length, fresh = () => { G.clear(); G.reset(me); me.hp = 100; };
      wear(null, 'body_ninja_dogi'); fresh(); dg(); ok('忍者：回避しただけでは出ない', me.state === 'dodge' && cnt() === 0); D.step(40); atk(); ok('忍者：ふつうに当たったら出ない', cnt() === 0 && me.hp < 100, me.hp);
      fresh(); dg(); atk(me); ok('忍者：自分の爆弾では出ない', cnt() === 0); atk(); ok('忍者：ぎりぎりでよけると身代わり・ダメージなし', cnt() === 1 && me.hp === 100, [cnt(), me.hp]); ok('忍者：相手が引っかかる', G.lure(foe, me) === G.decoys[0]); ok('忍者：通信のしるし', G.flags(me) & 64);
      D.step(120); ok('忍者：消える', cnt() === 0 && !(G.flags(me) & 64)); dg(); atk(); ok('忍者：8秒たつまでは出ない', cnt() === 0); D.step(60 * 6 + 10); dg(); atk(); ok('忍者：8秒たつと また出る', cnt() === 1);
      fresh(); me.state = 'idle'; me.sta = 100; me.doStep({ x: 1, z: 0 }, 1); atk(); ok('忍者：双剣のステップでも出る', cnt() === 1); me.stepK = false;
      fresh(); wear(); dg(); atk(); ok('忍者：胴着がなければ出ない', cnt() === 0);
      // 自分が忍者をロックしているとき：丸太に移る → 消えると外れたまま
      wear(); foe.setGear('none', 'body_ninja_dogi'); G.reset(foe); D.setLock(foe); const own0 = foe.owned; foe.owned = false; foe.pos.set(0, 0, 10); G.net(foe, 64); const d = G.decoys[0]; ok('忍者：ロックが丸太に移る（ほかの端末の羽のしるしから）', d && D.lockT === d); G.net(foe, 64); ok('忍者：しるしが続いても1本だけ', G.decoys.length === 1); D.step(130); ok('忍者：丸太が消えると alive でなくなる（frame がロックを外す）', !d.alive); foe.owned = own0; D.setLock(null); }
    // 10) ふつうの強化（体の数字 N.body）
    { const near = (a, b) => Math.abs(a - b) < .012, dmg = bd => { wear(null, bd); D.applyHit(foe, 10, me, V(0, 0, 1), null); return 100 - foe.hp; }, got = bd => { wear(null, bd); D.applyHit(me, 10, foe, V(0, 0, 1), null); return 100 - me.hp; }, w = bd => { wear(null, bd); me.pos.set(-6, 0, 14); return run(30); }, w0 = w();
      ok('赤マント：攻撃力 +12%', near(dmg('cape'), 11.2), dmg('cape')); ok('鎧 −20%・キャタピラ −15%', near(got('armor'), 8) && near(got('tread'), 8.5)); ok('兵隊 +15%・レスキュー +10%', near(w('body_toy_soldier') / w0, 1.15) && near(w('body_rescue_vest') / w0, 1.1));
      wear(null, 'zenmai'); me.state = 'attack'; ok('ゼンマイ：攻撃の速さ +10%', near(G.rate(me), 1.1)); me.state = 'idle'; ok('ゼンマイ：攻撃していない時は ふつう', G.rate(me) === 1); wear(null, 'kcape'); me.gauge = 0; me.addG(1); ok('騎士のマント：技ゲージ +25%', near(me.gauge, 1.25));
      wear(null, 'body_matsuri_happi'); ok('おまつり：スタミナの回復 +40%', near(G.sta(me), 1.4)); wear('head_cowboy_hat', 'body_cowboy_vest'); ok('カウボーイ：ロック +40%・弾 +25%', near(G.lockR(me), 1.4) && near(G.shot(me), 1.25));
      wear(null, 'body_rescue_vest'); D.applyHit(me, 5, foe, V(0, 0, 1), 'burn'); ok('レスキュー：やけどしない', me.burnT === 0 && me.hp === 95, [me.burnT, me.hp]); wear(); D.applyHit(me, 5, foe, V(0, 0, 1), 'burn'); ok('レスキュー：なければ やけどする', me.burnT > 0); me.burnT = 0;
      wear(null, 'body_chef_apron'); me.hp = 50; D.step(60 * 9 + 5); ok('コック：3秒に1回復', me.hp === 53, me.hp); me.hp = 100; D.step(200); ok('コック：満タンより増えない', me.hp === 100); }
    // 13) ダイバー
    { // ダイバー：ダッシュ中は浮き輪で泳ぐ。その間はロックされない（すがたは見える）
      wear(null, 'body_marine_gear'); foe.pos.set(0, 0, 9); D.step(5); ok('ダイバー：歩き・立ちでは浮き輪にのらない', !G.afloat(me)); foe.setGear('none', 'body_marine_gear'); D.setLock(foe); H({ move: { x: 1, z: 0 }, dash: true }); D.step(8); const a0 = G.afloat(me); D.step(14); ok('ダイバー：ダッシュを始めて少しすると のる', !a0 && G.afloat(me) && !G.unseen(me));
      G.st(foe).flOn = true; G.st(foe).fl = 1; ok('ダイバー：泳いでいる相手は ロックの相手にできない', !D.aimOk(foe)); H(); D.step(20); ok('ダイバー：止まると おりて、体が元にもどる', !G.afloat(me) && me.gm.fl === 0 && Math.abs(me.p.sl.quaternion.w) > .9999 && Math.abs(me.p.root.position.y - me.pos.y) < .001, [me.gm.fl, r2(me.p.root.position.y)]);
      const fl = G.flags(foe); G.net(foe, fl); ok('ダイバー：通信のしるし', (fl & 1024) && foe.gm.flOn);
      { wear(null, 'body_marine_gear'); foe.pos.set(0, 0, 9); const keep = foe.ai; const face = on => { G.st(me).flOn = on; G.st(me).fl = on ? 1 : 0; foe.ai = Object.assign({}, keep, { target: me, t: 9 }); return D.aiInput(foe, 1 / 60).face; }; let a, b; try { a = face(false); b = face(true); } finally { foe.ai = keep; } ok('ダイバー：泳いでいる間は CPU のロックもはずれる', a === me && b === null, [!!a, b]); G.st(me).flOn = false; G.st(me).fl = 0; } wear(); }
    // 14) 柵：どこでも、ジャンプ・翼・ダッシュで外へ出られない
    { let far = 0; for (const bd of [null, 'wings']) for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (const o of [-9, 8]) { wear(null, bd); me.pos.set(dx ? dx * 18 : o, 0, dz ? dz * 18 : o); H({ move: { x: dx, z: dz }, dash: true }); for (let i = 0; i < 120; i++) { D.step(1, { jump: i % 12 === 0, move: { x: dx, z: dz } }); far = Math.max(far, Math.abs(me.pos.x), Math.abs(me.pos.z)); } H(); } ok('柵の外へ出られない', far < 21.51, r2(far)); }
    // 15) ローラー
    wear(null, 'body_roller_dash'); me.pos.set(-12, 0, 14); const r1 = run(60), v1 = me.gm.rv.length(); D.step(12); const coast = me.gm.rv.length(); ok('ローラー：はなしても すべる', coast > 1.5 && coast < v1, [r2(v1), r2(coast)]); D.step(200); ok('ローラー：止まる', me.gm.rv.length() < .05); me.pos.set(-14, 0, 14); G.reset(me); run(130); ok('ローラー：走り続けると速くなる', me.gm.rv.length() > 7.6, r2(me.gm.rv.length()));
    { const sp = []; wear(null, 'body_roller_dash'); me.pos.set(-14, 0, 14); H({ move: { x: 1, z: 0 } }); for (let i = 0; i < 4; i++) { D.step(i ? 40 : 12); sp.push(r2(me.gm.rv.length())); } ok('ローラー：歩き出しは おそく、だんだん速くなる', sp[0] < 3.6 && sp[0] < sp[1] && sp[1] < sp[2] && sp[2] < sp[3], sp);
      // すべるモーション：片足ずつ交互に上がる・すべっている足は床につく・止まると元にもどる
      let up = [0, 0], both = 0, low = 0, n = 0; me.pos.set(-14, 0, 14); const v = V(0, 0, 0), ft = i => { me.sync(); me.p.root.updateMatrixWorld(true); return me.p.feet[i].getWorldPosition(v).y - me.p.root.position.y; }; for (let i = 0; i < 100; i++) { D.step(1); const a = ft(0), b = ft(1); n++; if (a > .1) up[0]++; if (b > .1) up[1]++; if (a > .06 && b > .06) both++; low = Math.max(low, Math.abs(Math.min(a, b))); } ok('ローラー：片足ずつ交互に上げる', up[0] > 15 && up[1] > 15 && both === 0, [up, both]); ok('ローラー：すべっている足は床についている', low < .03, r2(low));
      const LK = (x, z) => { wear(null, 'body_roller_dash'); me.pos.set(x ? -6 : 2, 0, x ? 13 : 15); foe.pos.set(2, 0, -190); D.setLock(foe); H({ move: { x, z } }); D.step(90); const q = me.gm.rv.length(); H(); D.setLock(null); return r2(q); }, f1 = LK(0, -1), s3 = LK(1, 0); ok('ローラー：横の動きは おそい', s3 < f1 * .8, [f1, s3]);
      // 最大の速さ（2026-12-27 作者「もっともっと上げないと弱い」）：ふつうのダッシュ（10.2）の1.5倍より速い・止まるまで 7m より短い
      { const mx = d => { wear(null, 'body_roller_dash'); me.pos.set(-40, 0, 120); H({ move: { x: 1, z: 0 }, dash: d }); let v = 0, t = 0, x9 = 0; for (let i = 0; i < 180; i++) { D.step(1); const q = me.gm.rv.length(); if (q > v + .02) { v = q; t = i; } } H(); const x0 = me.pos.x; D.step(120); x9 = me.pos.x - x0; return [r2(v), r2(t / 60), r2(x9)]; }, w = mx(false), d = mx(true); ok('ローラー：最大の速さ（歩き・ダッシュ）[m/秒, 秒, 止まるまでm]', w[0] > 10 && d[0] > 15.3 && d[2] < 7, [w, d]); }
      wear(null, 'body_roller_dash'); me.pos.set(-12, 0, 14); run(60); D.step(200); const F0 = me.p.feet[0]; ok('ローラー：止まると足が元の所にもどる', me.gm.sk === 0 && Math.abs(F0.position.x + .26) < .001 && Math.abs(F0.position.z - .12) < .001 && Math.abs(F0.rotation.y + .5) < .001, F0.position.toArray().map(r2)); }
    // 15b) ローラーのよろけ：横へ回避したあと、少しの間 何もできない
    { const RT = G.N.roll.reel, set = (w = 'iron_sword') => { wear(null, 'body_roller_dash'); me.setWeapon(w, true); me.pos.set(0, 0, 14); foe.pos.set(0, 0, 9); foe.hp = 100; D.setLock(foe); H(); me.yaw = Math.PI; D.step(4); me.dodgeCd = 0; me.sta = 100; me.buf = 0; }, dg = (x, z) => { H({ move: { x, z } }); D.step(1, { dodge: true, move: { x, z } }); let n = 0; while (me.state === 'dodge' && n++ < 40) D.step(1); };
      const r = {}; for (const [k, x, z] of [['右', 1, 0], ['左', -1, 0], ['前', 0, -1], ['うしろ', 0, 1], ['ななめ前', .7, -.7]]) { set(); dg(x, z); r[k] = G.reeling(me); } ok('よろけ：横の回避だけで出る', r['右'] && r['左'] && !r['前'] && !r['うしろ'] && !r['ななめ前'], r);
      set(); dg(1, 0); const v = V(0, 0, 0), x0 = me.pos.x; let n = 0, moved = 0, low = 0, hi = 0, act = 0, tilt = [0, 0]; H({ move: { x: -1, z: 0 }, guard: true, charge: true });
      while (G.reeling(me) && n < 90) { D.step(1, n < 8 ? { attack: true, dodge: true, jump: true, skill: true, move: { x: -1, z: 0 }, guard: true } : undefined); n++; if (G.reeling(me)) { if (!me.ground || me.state !== 'stun') act++; me.sync(); me.p.root.updateMatrixWorld(true); const W = me.p.feet.map(F => Math.min(...[.115, -.075].map(z => F.localToWorld(v.set(0, -.122, z)).y)) - me.pos.y - .078); low = Math.min(low, ...W); hi = Math.max(hi, ...W); v.set(0, 1, 0).transformDirection(me.p.sl.matrixWorld); tilt = [Math.min(tilt[0], v.x), Math.max(tilt[1], v.x)]; } }
      ok('よろけ：長さは工房の数字どおり（秒）', Math.abs(n / 60 - RT) < .035, [r2(n / 60), RT]); ok('よろけ：その間は 攻撃・ジャンプ・回避・ガードができない', act === 0, act); ok('よろけ：回避した向きへ流れて止まる（m）', me.pos.x - x0 > .15 && me.pos.x - x0 < 1, r2(me.pos.x - x0));
      ok('よろけ：車輪はずっと床についている（m）', low > -.03 && hi < .03, [r2(low), r2(hi)]); ok('よろけ：反対へ倒れかけてから 振れもどる', tilt[0] < -.35 && tilt[1] > .2, tilt.map(r2));
      H(); D.step(30); ok('よろけ：終わると体と足が元にもどる', me.gm.rw === 0 && !me.gm.rl && Math.abs(me.p.sl.quaternion.w) > .9999 && Math.abs(me.p.feet[0].position.x + .26) < .001 && me.state === 'idle', [me.state, r2(me.gm.rw)]);
      set(); dg(1, 0); D.step(Math.round(RT * 60) - 8); D.step(1, { attack: true }); let k = 0; const atk = () => me.state === 'attack' || me.state === 'rush'; while (!atk() && k++ < 20) D.step(1); ok('よろけ：終わりぎわに押した攻撃は、終わったら出る', atk() && k > 3, [me.state, k]);   // rush：ロック中は走りよってから当てる D.step(90);
      set(); dg(1, 0); D.step(6); const h0 = me.hp; D.applyHit(me, 5, foe, V(0, 0, 2), null); D.step(1); ok('よろけ：攻撃は受ける・ひるんだら よろけは終わる', me.hp < h0 && !G.reeling(me) && me.state === 'stun', [me.hp, me.state]); D.step(60);
      set(); dg(1, 0); D.step(5); const fl = G.flags(me); foe.setGear('none', 'body_roller_dash'); foe.net = { vx: 3, vz: 0 }; foe.state = 'stun'; G.net(foe, fl); const a = G.reeling(foe); G.net(foe, 0); ok('よろけ：通信のしるし', (fl & 4096) && a && !G.reeling(foe)); foe.net = null; foe.state = 'idle'; foe.setGear('none', 'none'); D.step(60);
      wear(); me.pos.set(0, 0, 14); D.setLock(foe); H(); D.step(60); me.dodgeCd = 0; dg(1, 0); ok('よろけ：ローラーでなければ出ない', me.state === 'idle'); H(); D.setLock(null); D.step(30); me.setWeapon('iron_sword', true); }
    // 15c) ローラーのよろけの2つ目：ドリフトのまま手をはなしたとき（ゆっくり曲がった・45°曲がっただけ・まっすぐ止まった、では出ない）
    { const go = (n, i) => { for (let j = 0; j < n; j++) D.step(1, i); }, M = (x, z) => ({ move: { x, z } }), S = G.N.roll.skid; D.setLock(null); H();
      const run = (mv, n, w = 'iron_sword', body = 'body_roller_dash') => { wear(null, body); me.setWeapon(w, true); me.pos.set(-20, 0, 36); me.yaw = Math.PI / 2; go(40, {}); go(170, M(1, 0)); me.pos.set(-7, 0, 36); go(n, M(...mv)); let k = 0, at = 0, low = 0, hi = 0; const v = V(0, 0, 0), x0 = me.pos.clone();
        for (let i = 1; i < 75; i++) { D.step(1, {}); if (!G.reeling(me)) continue; k++; at = at || i; if (k < 6) continue; me.sync(); me.p.root.updateMatrixWorld(true); const W = me.p.feet.map(F => Math.min(...[.115, -.075].map(z => F.localToWorld(v.set(0, -.122, z)).y)) - me.pos.y - .078); low = Math.min(low, ...W); hi = Math.max(hi, ...W); } return { k, at, low: r2(low), hi: r2(hi), d: r2(x0.distanceTo(me.pos)), st: me.state, rl: me.gm && me.gm.rl }; };
      const a = run([0, -1], 10); ok('ドリフト止まり：よろける・長さは工房の数字どおり（秒）', Math.abs(a.k / 60 - S) < .035, [r2(a.k / 60), S]); ok('ドリフト止まり：流れてから止まる（m）', a.d > .6 && a.d < 3, a.d); ok('ドリフト止まり：車輪は床についている（m。始めの0.1秒は上げていた足を下ろす）', a.low > -.03 && a.hi < .03, [a.low, a.hi]); ok('ドリフト止まり：終わると元にもどる', a.st === 'idle' && !a.rl);
      const r = { 逆の横: run([0, 1], 10).k, ななめうしろ: run([-.7, -.7], 6).k, まっすぐ: run([1, 0], 10).k, '45°': Math.max(...[2, 3, 5, 8].map(n => run([.7, -.7], n).k)), 曲がりきった: run([0, -1], 40).k, 一瞬だけ: run([0, -1], 2).k, 装備なし: run([0, -1], 10, 'iron_sword', 'none').k }; ok('ドリフト止まり：大きく曲がってすべっている間だけ出る', r.逆の横 > 30 && r.ななめうしろ > 30 && !r.まっすぐ && !r['45°'] && !r.曲がりきった && !r.一瞬だけ && !r.装備なし, r);
      wear(null, 'body_roller_dash'); me.pos.set(-20, 0, 36); go(40, {}); go(170, M(1, 0)); me.pos.set(-7, 0, 36); go(10, M(0, -1)); go(2, {}); go(20, M(0, -1)); ok('ドリフト止まり：スティックがまん中を通るだけなら出ない', !G.reeling(me) && me.state === 'idle');
      me.pos.set(-20, 0, 36); go(170, M(1, 0)); me.pos.set(-7, 0, 36); go(10, M(0, -1)); go(8, {}); const fl = G.flags(me); ok('ドリフト止まり：通信のしるし', (fl & 4096) && (fl & 8192), fl); go(60, {}); H(); me.pos.set(0, 0, 14); wear(); }
    // 16) 頭の数字
    const near = (a, b) => Math.abs(a - b) < .011, hit = (h, d) => { wear(h); d === 'def' ? D.applyHit(me, 10, foe, V(0, 0, 1), null) : D.applyHit(foe, 10, me, V(0, 0, 1), null); return 100 - (d === 'def' ? me : foe).hp; };
    ok('頭：攻撃力 ＋10%・守り －8%（バイキング）', near(hit('viking'), 11) && near(hit('viking', 'def'), 10.8), [hit('viking'), hit('viking', 'def')]); ok('頭：守り ＋10%（ナイト）', near(hit('knight', 'def'), 9));
    { const w = h => { wear(h); me.pos.set(-6, 0, 14); return run(30); }, w0 = w(), a = w('box') / w0, b = w('knight') / w0; ok('頭：足の速さ ＋7%（ダンボール兜）・－6%（ナイト）', near(a, 1.07) && near(b, .94), [r2(w0), a, b]); }
    wear('head_matsuri_hachimaki'); D.step(2); ok('頭：スタミナの最大 125', me.staMax === 125, me.staMax); wear('head_bulb_helmet'); D.step(2); ok('頭：スタミナの最大 88（あふれた分は消える）', me.staMax === 88 && me.sta <= 88, [me.staMax, me.sta]);
    wear('wizard'); me.gauge = 0; me.addG(1); ok('頭：技ゲージ ＋20%', near(me.gauge, 1.2)); ok('頭：弾・ロック・回復薬・スタミナの回復', (wear('goggle'), near(G.shot(me), 1.25) && near(G.lockR(me), 1.4)) && (wear('explorer'), near(G.potion(me), 1.3)) && (wear('head_ninja_band'), near(G.sta(me), 1.3)));
    // 17) 全部の頭に効果がある・能力のある体に文字がある・そろいの頭と体で同じ効果がない（作者の決まり）・文字に数字の間ちがい（NaN など）がない
    { const S = __dbg.save, HD = Object.keys(D.thumbs()).filter(k => /^head-/.test(k)).map(k => k.slice(5)).filter(k => k !== 'none'), BD = Object.keys(D.thumbs()).filter(k => /^body-/.test(k)).map(k => k.slice(5)), bad = [], t = (k, id, f) => G.text(k, id, f);
      for (const h of HD) if (!t('head', h, true).length || t('head', h, true).length !== t('head', h).length) bad.push(h); for (const b of BD) { const a = t('body', b), f = t('body', b, true); if (!a.length !== !f.length) bad.push(b); }
      for (const [k, L] of [['head', HD], ['body', BD]]) for (const id of L) for (const f of [false, true]) for (const q of t(k, id, f)) if (/NaN|undefined|Infinity/.test(q[1]) || (f && q[1].length > 44) || !['up', 'down', 'sp'].includes(q[0])) bad.push(id + q[1]);
      ok(`文字：頭${HD.length}・能力のある体${BD.filter(b => t('body', b).length).length}`, !bad.length && HD.length === 24, bad);
      const no = BD.filter(b => !t('body', b).length); ok('どの体にも効果がある（ローブは 魔法を練る速さ）', !no.filter(b => b !== 'none' && b !== 'neck').length && t('body', 'robe').length > 0, no); ok('くわしく は多くて3行', !BD.some(b => t('body', b, true).length > 3)); }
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
