// 1人用の強さの倍率（PenGame.power。クーラーボックスの効果）：入れ方（set・add・clear・範囲・まちがった名前）・最大HP・スタミナ・
// 受けるダメージ・攻撃の威力（近い武器・遠い武器・スキル・必殺技・爆弾）・ふっとばし・速さ・スタミナの戻り・技ゲージ・回復薬・heal・回の途中で変える・
// 回が終わると消える（対戦には効かない）。時計を止めて __dbg.step で1コマずつ動かし、倍率なしとくらべる
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = [], ng = [], bad = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  p.on('console', m => {
    if (m.type() !== 'error') return; const t = m.text();
    if (/強さの倍率(に「|「|は \{)/.test(t)) bad.push(t);   // わざとまちがえた入れ方（下で数を確かめる）
    else if (!/Failed to load|fonts\.g|回の外では/.test(t)) errs.push(t.slice(0, 300));
  });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); };
  const ev = (f, a) => p.evaluate(f, a);
  const near = (a, b, e = .011) => Math.abs(a - b) <= e;
  await p.addInitScript(() => localStorage.getItem('penpen-save') || localStorage.setItem('penpen-save', JSON.stringify({ eq: { head: 'none', body: 'none', weapon: 'burning_sword', sub: 'none' } })));   // 装備なし：赤マントの攻撃力などが混ざらないように
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#t-tap'); await p.waitForTimeout(300);
  ok(await ev(() => PenGame.v >= 3 && typeof PenGame.power.set === 'function' && typeof PenGame.heal === 'function'), '窓口が v3 から（power・heal がある）');
  ok(await ev(() => PenGame.power.set({ atk: 1 }) === null && PenGame.power.get().atk === 0 && PenGame.heal(10) === null), '1人用の回の外では倍率を入れられない・回復できない');

  // 1 build の中で入れる：最大HP・スタミナが満タンで始まる。爆弾と回復薬を持たせる
  await ev(() => PenGame.solo.start({ spawn: { x: 0, z: 0 }, items: { potion: 3, bomb: 3 }, build(G) { G.power.set({ hp: 50, sta: 25 }); } }));
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  await p.waitForFunction(() => /150 \/ 150/.test(document.querySelector('#hpbar').getAttribute('aria-label')), null, { timeout: 5000 }).catch(() => {});   // 表示は次のコマで書きかわる（遅い環境で先に読まないように）
  let r = await ev(() => { const P = PenGame.player; return { max: P.max, hp: P.hp, sm: P.staMax, sta: P.sta, hud: document.querySelector('#hpbar').getAttribute('aria-label') }; });
  ok(r.max === 150 && r.hp === 150 && r.sm === 125 && r.sta === 125 && r.hud.includes('150 / 150'), 'build で入れた最大HP +50・スタミナ +25 が満タンで始まる ' + JSON.stringify(r));

  await ev(() => {
    __dbg.freeze(true);
    const G = PenGame, P = G.player, V = G.util.V3;
    window.__at = (x, z, yaw = 0) => { P.pos.set(x, 0, z); P.yaw = yaw; P.vy = 0; P.ground = true; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); Object.assign(P, { state: 'idle', st: 0, iT: 0, hp: P.max, sta: P.staMax, staT: 0, combo: 0, buf: 0, sBuf: 0, spBuf: 0, hs: 0, gauge: 3, ammo: P.ammo }); __dbg.setLock(null); };
    window.__log = [];
    // 動かない的（ひるまない・重い・HP たくさん）。当たった威力とふっとばしを onHit で記録
    window.__dummy = (x, z, o) => { G.enemy.clear(); const g = new G.THREE.Mesh(G.util.BX(1, 1.4, 1), G.util.M(0x8a6a3a)); g.position.y = .7;
      return G.enemy.add(Object.assign({ x, z, hp: 99999, armor: true, weight: 1000, mesh: g, onHit(h) { __log.push({ dmg: h.dmg, kb: h.kb }); } }, o || {})); };
    // 武器 w で、入力 inp を1回してから n コマ。的に入った威力の合計
    window.__hit = (w, inp, n, pw, fz = 2.4) => {
      G.power.set(pw || {}); P.setWeapon(w, true); P.ammo = 99; P.inv.rocket = 3; __at(0, 0, 0); const d = __dummy(0, fz); __log = [];
      __dbg.step(1, inp); __dbg.step(n); return +(99999 - d.hp).toFixed(4);
    };
  });

  // 2 入れ方：範囲で丸める・add は足し算（入れた量はおぼえていて、引けばもどる）・clear・まちがった名前と数でないものはコンソールに出して無視
  r = await ev(() => {
    const W = PenGame.power, o = {};
    o.cap = W.set({ speed: 5, guard: 9, hp: -999 }); o.g1 = W.get();
    W.set({ atk: .5 }); W.add({ atk: 2 }); o.capA = W.get().atk; W.add({ atk: -2 }); o.back = W.get().atk;
    W.add({ atk: .1, melee: .2 }); o.sum = [W.get().atk, W.get().melee];
    W.clear(); o.clr = Object.values(W.get()).every(v => v === 0);
    o.wrong = W.set({ atkk: 1, hp: 'たくさん', sta: 10, toString: 1 }); W.set(5);
    o.keys = Object.keys(W.KEYS).length; o.dmg = W.DMG;
    return o;
  });
  ok(r.cap.speed === .5 && r.cap.guard === .6 && r.cap.hp === -50 && r.capA === 2 && r.back === .5 && near(r.sum[0], .6, 1e-9) && near(r.sum[1], .2, 1e-9) && r.clr, '範囲で丸める・add は足し算（引けばもどる）・clear ' + JSON.stringify(r));
  ok(r.wrong && r.wrong.sta === 10 && r.wrong.hp === 0 && bad.length === 4 && r.keys === 13 && r.dmg[0] === .25 && r.dmg[1] === 3, 'まちがった名前・数でないもの・形がちがうものはコンソールに出して無視 ' + JSON.stringify({ wrong: r.wrong, bad }));

  // 3 近い武器の威力：剣の1段目。全部 +0.2・近い +0.22 で 1.42 倍。遠い武器・スキルの倍率は効かない
  r = await ev(() => {
    const base = __hit('iron_sword', { attack: true }, 30), up = __hit('iron_sword', { attack: true }, 30, { atk: .2, melee: .22, ranged: 1, skill: 1, special: 1 });
    return { base, up };
  });
  ok(r.base > 0 && near(r.up / r.base, 1.42), '近い武器：全部 +20%・近い +22% で 1.42 倍（遠い・スキル・必殺技は効かない） ' + JSON.stringify(r));

  // 4 スキル（剣の飛ぶ斬撃＝弾。出した時の種類をおぼえている）：スキル +0.5 で 1.5 倍
  r = await ev(() => ({ base: __hit('iron_sword', { skill: true }, 50, null, 5), up: __hit('iron_sword', { skill: true }, 50, { skill: .5, special: 1 }, 5) }));
  ok(r.base > 0 && near(r.up / r.base, 1.5), 'スキル（飛ぶ斬撃の弾）：+50% で 1.5 倍（必殺技の倍率は効かない） ' + JSON.stringify(r));

  // 5 必殺技（剣のビッグクラウン）：必殺技 +0.3・近い +0.2 で 1.5 倍
  r = await ev(() => ({ base: __hit('iron_sword', { special: true }, 260, null, 4), up: __hit('iron_sword', { special: true }, 260, { special: .3, melee: .2, skill: 1 }, 4) }));
  ok(r.base > 0 && near(r.up / r.base, 1.5), '必殺技：必殺技 +30%・近い +20% で 1.5 倍（スキルは効かない） ' + JSON.stringify(r));

  // 6 遠い武器：銃の弾・ロケット（爆風）。遠い +0.2 で 1.2 倍、近い武器の倍率は効かない
  r = await ev(() => ({
    gun: __hit('blue_blaster', { attack: true }, 70, null, 8), gunUp: __hit('blue_blaster', { attack: true }, 70, { ranged: .2, melee: 1 }, 8),
    rk: __hit('crown_bazooka', { attack: true }, 90, null, 8), rkUp: __hit('crown_bazooka', { attack: true }, 90, { ranged: .2, melee: 1 }, 8),
  }));
  ok(r.gun > 0 && r.rk > 0 && near(r.gunUp / r.gun, 1.2) && near(r.rkUp / r.rk, 1.2), '遠い武器（銃の弾・ロケットの爆風）：+20% で 1.2 倍 ' + JSON.stringify(r));

  // 6b ロケットパンチ（グローブのスキル。飛ぶ拳＝弾）：近い +0.2・スキル +0.3 で 1.5 倍。スナイパーのしびれ罠（遠い武器のスキル）：遠い +0.2・スキル +0.3 で 1.5 倍
  r = await ev(() => ({
    rp: __hit('iron_knuckle', { skill: true }, 80, null, 4), rpUp: __hit('iron_knuckle', { skill: true }, 80, { melee: .2, skill: .3, ranged: 1 }, 4),
    tr: __hit('blue_sniper', { skill: true }, 120, null, 1), trUp: __hit('blue_sniper', { skill: true }, 120, { ranged: .2, skill: .3, melee: 1 }, 1),
  }));
  ok(r.rp > 0 && r.tr > 0 && near(r.rpUp / r.rp, 1.5) && near(r.trUp / r.tr, 1.5), 'ロケットパンチ（近い＋スキル）・しびれ罠（遠い＋スキル）：1.5 倍 ' + JSON.stringify(r));

  // 7 爆弾（アイテム）：全部の攻撃の倍率だけ効く。威力の倍率は上 3 倍まで
  r = await ev(() => {
    const G = PenGame, P = G.player, V = G.util.V3, out = {};
    const bomb = pw => { G.power.set(pw || {}); P.setWeapon('iron_sword', true); __at(0, 0, 0); const d = __dummy(0, 5); P.inv.bomb = 3; P.useItem('bomb', d); __dbg.step(120); return +(99999 - d.hp).toFixed(4); };
    out.b = bomb(); out.bUp = bomb({ atk: .1, melee: 1, ranged: 1, skill: 1 });
    out.cap = __hit('iron_sword', { attack: true }, 30, { atk: 2, melee: 2 }) / __hit('iron_sword', { attack: true }, 30);
    return out;
  });
  ok(r.b > 0 && near(r.bUp / r.b, 1.1) && near(r.cap, 3), '爆弾は全部 +10% だけで 1.1 倍・威力の倍率は 3 倍まで ' + JSON.stringify(r));

  // 8 ふっとばし +0.5（1.5 倍）。ロケットパンチの引きよせは変えない。自分の爆風は増やさない
  r = await ev(() => {
    const G = PenGame, P = G.player, V = G.util.V3, out = {};
    G.power.set({ knock: .5, atk: 1 }); __at(0, 0, 0); __dummy(0, 2); __log = [];
    __dbg.applyHit(G.enemy.list[0], 2, P, V(0, 0, 4), null, 1); __dbg.applyHit(G.enemy.list[0], 2, P, V(0, 0, -4), null, 1, false, { pull: 1 });
    out.kb = __log.map(l => l.kb); out.dmg = __log.map(l => l.dmg);
    G.power.set({ atk: 1 }); const h0 = P.hp; __dbg.applyHit(P, 10, P, V(0, 0, 1), null, 1); out.self = +(h0 - P.hp).toFixed(3);
    return out;
  });
  ok(near(r.kb[0], 6) && near(r.kb[1], 4) && r.dmg[0] === 4 && r.self === 10, 'ふっとばし +50%・引きよせは変えない・自分の攻撃が自分に当たるときは増やさない ' + JSON.stringify(r));

  // 9 受けるダメージ：敵の近接 10 が guard 0.25 で 7.5・いちばん上 0.6 で 4。敵の攻撃は自分の攻撃の倍率で変わらない
  r = await ev(() => {
    const G = PenGame, P = G.player, out = {};
    const take = pw => { G.power.set(pw); __at(0, 0, 0); const e = __dummy(0, 1.4); e.yaw = Math.PI; const h0 = P.hp; G.enemy.strike(e, { r: 1.5, dmg: 10, kb: 1 }); return +(h0 - P.hp).toFixed(3); };
    out.a = take({ guard: .25, atk: 2 }); out.b = take({ guard: 9 }); out.c = take({});
    return out;
  });
  ok(r.a === 7.5 && r.b === 4 && r.c === 10, '受けるダメージ：-25% で 7.5・いちばん上（-60%）で 4・倍率なしで 10 ' + JSON.stringify(r));

  // 10 速さ +0.1・スタミナの戻り +0.15・技ゲージのたまり +0.1・回復薬 +0.3
  r = await ev(() => {
    const G = PenGame, P = G.player, out = {};
    G.enemy.clear(); P.setWeapon('iron_sword', true);
    const run = pw => { G.power.set(pw); __at(0, 0, 0); __dbg.step(30, { move: { x: 0, z: 1 } }); return P.pos.z; };
    out.walk = [run({}), run({ speed: .1 })];
    const regen = pw => { G.power.set(pw); __at(0, 0, 0); P.sta = 0; P.staT = 0; __dbg.step(30); return P.sta; };
    out.sta = [regen({}), regen({ staRegen: .15 })];
    const gauge = pw => { G.power.set(pw); __at(0, 0, 0); P.gauge = 0; __dbg.step(60); return P.gauge; };
    out.g = [gauge({}), gauge({ gauge: .1 })];
    G.power.set({ potion: .3 }); __at(0, 0, 0); P.hp = 10; P.inv.potion = 1; P.useItem('potion'); out.pot = P.hp;
    return out;
  });
  ok(r.walk[0] > 1 && near(r.walk[1] / r.walk[0], 1.1) && near(r.sta[1] / r.sta[0], 1.15) && near(r.g[1] / r.g[0], 1.1) && near(r.pot, 55.5, 1e-6), '速さ +10%・スタミナの戻り +15%・技ゲージ +10%・回復薬 +30%（35 → 45.5） ' + JSON.stringify(r));

  // 11 回の途中で変える：最大HP がふえたら今のHPにも足す・へったら最大まで。スタミナの最大も同じ。heal は最大まで・回復した量を返す
  r = await ev(() => {
    const G = PenGame, P = G.player, out = {};
    G.power.set({ hp: 50 }); P.hp = 80; G.power.set({}); out.a = [P.max, P.hp];
    G.power.add({ hp: 20 }); out.b = [P.max, P.hp];
    P.sta = 50; G.power.set({ sta: 30 }); out.s = [P.staMax, P.sta]; G.power.set({}); out.s2 = [P.staMax, P.sta];
    G.power.set({ hp: 20 }); P.hp = 110; out.h = [G.heal(30), P.hp, G.heal(-5), G.heal('x')];
    return out;
  });
  ok(r.a[0] === 100 && r.a[1] === 80 && r.b[0] === 120 && r.b[1] === 100 && r.s[0] === 130 && r.s[1] === 80 && r.s2[0] === 100 && r.s2[1] === 80 && r.h[0] === 10 && r.h[1] === 120 && r.h[2] === 0 && r.h[3] === 0,
    '回の途中で変える（ふえた分は足す・へったら最大まで）・heal ' + JSON.stringify(r));
  // クーラーボックスから出して入れなおしても回復しない（何度でも回復できた）。はじめて増えた分は回復する
  r = await ev(() => { const P = PenGame.player, C = __dbg.COOL, S = __dbg.save.ice, o = [], was = JSON.stringify(S), fit = L => { S.box[S.set] = L; C.show(); C.close(); o.push([P.hp, P.max]); }; PenGame.power.set({}); P.topHp = P.topSta = 0; P.hp = 60; S.size = 2; S.own = { bear: 1, tuna: 1 }; fit([['bear', 0, 0, 0]]); for (let i = 0; i < 3; i++) { fit([]); fit([['bear', 0, 0, 0]]); } fit([['bear', 0, 0, 0], ['tuna', 0, 2, 0]]); S.box[S.set] = []; C.show(); C.close(); Object.assign(S, JSON.parse(was)); return o.join('|'); });
  ok(r === '120,160' + '|100,100|100,160'.repeat(3) + '|150,210', 'クーラーボックスの出し入れでは回復しない・はじめて増えた分だけ回復する ' + r);

  // 12 回が終わると消える：ホームの羽・次の CPU 戦の羽には効かない
  r = await ev(() => {
    const G = PenGame; G.power.set({ hp: 50, atk: 1, speed: .5, sta: 50 }); __dbg.freeze(false); G.solo.end('quit');
    return { gs: G.gs, pw: !!G.player.pw, max: G.player.max, sm: G.player.staMax, get: Object.values(G.power.get()).every(v => v === 0) };
  });
  ok(r.gs === 'home' && !r.pw && r.max === 100 && r.sm === 100 && r.get, '回が終わると消える（ホームの羽は 100・倍率は 0） ' + JSON.stringify(r));

  ok(errs.length === 0, 'エラーなし ' + errs.slice(0, 3).join(' / '));
  console.log(ng.length ? `NG ${ng.length} こ` : 'ぜんぶ OK');
  await b.close();
})();
