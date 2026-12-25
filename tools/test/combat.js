// 共通の仕組み（スタミナ・技ゲージのストック・連続攻撃・ため・ガード・必殺技・ダッシュ攻撃・属性・武器についている技・大剣のガードと衝撃波・
// 双剣の5段・当たりの数え方・ステップ・見切り・X字斬り・乱れ牙・雷と風の双剣・銃・ロックの長押し解除）を練習モードで確かめる
const THREE_JS = __dirname + '/.cache/three.min.js';   // run.sh が cdnjs から1回だけ取ってくる
const { chromium } = require('playwright');
const fs = require('fs');
const out = process.argv[2] || 'cb';
const SC = __dirname + '/out/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 20000 });
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(1200);
  await p.evaluate(() => { for (const f of __dbg.fighters) f.setGear('none', 'none'); });   // 頭の装備で数字（ダメージ・スタミナなど）が変わるので外す（武器の数字だけを見る）
  const E = f => p.evaluate(f);
  // ゲームの中の時間で待つ（ソフトウェア描画では実時間より遅く進むため）
  const W = async s => { const c0 = await E(() => __dbg.clock); await p.waitForFunction(c => __dbg.clock >= c, c0 + s / 1000, { timeout: 60000, polling: 16 }); };
  const ok = [], bad = [];
  const check = (name, c, info) => (c ? ok : bad).push(name + (info !== undefined ? ' ' + JSON.stringify(info) : ''));
  // 1) 連続攻撃：3回押すと a1→a2→a3
  await E(() => { const me = __dbg.player; me.setWeapon('iron_sword'); me.pos.set(0, 0, 14); me.yaw = Math.PI; });
  await W(200);
  await E(() => { window.__mv = []; const me = __dbg.player; window.__iv = setInterval(() => { const k = me.state + ':' + me.mv; if (window.__mv[window.__mv.length - 1] !== k) window.__mv.push(k); }, 10); });
  for (let i = 0; i < 3; i++) { await p.keyboard.press('KeyJ'); await W(170); }
  await W(800);
  const seq = await E(() => { clearInterval(window.__iv); return window.__mv; });
  check('combo a1-a2-a3', seq.join(',').includes('attack:a1,attack:a2,attack:a3'), seq);
  // 2) ため：1.2秒押してはなすと、ためきりの突き（cs, lv2）
  await W(300);
  await p.keyboard.down('KeyJ'); await W(600);
  const ch1 = await E(() => [__dbg.player.state, __dbg.player.chargeFull]);
  await W(600);
  const ch2 = await E(() => [__dbg.player.state, __dbg.player.chargeFull]);
  await p.screenshot({ path: SC + out + '-charge.png' });
  await p.keyboard.up('KeyJ'); await W(60);
  const ch3 = await E(() => [__dbg.player.state, __dbg.player.mv, __dbg.player.mvLv]);
  check('charge', ch1[0] === 'charge' && !ch1[1] && ch2[1] && ch3[0] === 'attack' && ch3[1] === 'cs' && ch3[2] === 2, [ch1, ch2, ch3]);
  await W(700);
  // 3) ガード：I を押している間ガード。前からの攻撃はダメージなしでスタミナが減る。後ろからは当たる
  await p.keyboard.down('KeyI'); await W(200);
  const g = await E(() => {
    const me = __dbg.player, o = __dbg.fighters[1], V = (x, z) => new THREE.Vector3(x, 0, z);
    const f = me.fwd(), hp0 = me.hp, st0 = me.sta;
    o.pos.set(me.pos.x + f.x * 2, me.pos.y, me.pos.z + f.z * 2);
    const r1 = __dbg.applyHit(me, 10, o, V(-f.x * 3, -f.z * 3), null);
    const front = [me.state, me.hp === hp0, me.sta < st0, r1];
    const hp1 = me.hp; o.pos.set(me.pos.x - f.x * 2, me.pos.y, me.pos.z - f.z * 2);
    const r2 = __dbg.applyHit(me, 10, o, V(f.x * 3, f.z * 3), null);
    return { front, back: [me.hp < hp1, r2, me.state] };
  });
  check('guard front blocks', g.front[0] === 'guard' && g.front[1] && g.front[2] && g.front[3] === false, g);
  check('guard back hits', g.back[0] && g.back[1] === true, g);
  await p.keyboard.up('KeyI'); await W(600);
  // 4) ガードブレイク：スタミナが尽きるまで前から受けると、しばらく動けない
  await E(() => { const me = __dbg.player; me.hp = me.max; me.state = 'idle'; me.iT = 0; });
  await p.keyboard.down('KeyI'); await W(150);
  const gb = await E(() => {
    const me = __dbg.player, o = __dbg.fighters[1], f = me.fwd(); o.pos.set(me.pos.x + f.x * 2, me.pos.y, me.pos.z + f.z * 2);
    let n = 0; while (me.state === 'guard' && n < 30) { __dbg.applyHit(me, 12, o, new THREE.Vector3(-f.x * 3, 0, -f.z * 3), null); n++; }
    return [me.state, me.stunDur, n, me.sta];
  });
  check('guard break', gb[0] === 'stun' && gb[1] > 1 && gb[2] > 1, gb);
  await p.keyboard.up('KeyI'); await W(1400);
  // 5) カウンター：ガード中に攻撃。ガードした直後ならジャストカウンター（lv3）
  await E(() => { const me = __dbg.player; me.sta = 100; me.hp = me.max; });
  await p.keyboard.down('KeyI'); await W(150);
  await E(() => { const me = __dbg.player, o = __dbg.fighters[1], f = me.fwd(); o.pos.set(me.pos.x + f.x * 2, me.pos.y, me.pos.z + f.z * 2); __dbg.applyHit(me, 5, o, new THREE.Vector3(-f.x * 3, 0, -f.z * 3), null); });
  await p.keyboard.press('KeyJ'); await W(40);
  const ct = await E(() => [__dbg.player.state, __dbg.player.mv, __dbg.player.mvLv]);
  check('just counter', ct[0] === 'attack' && ct[1] === 'ctr' && ct[2] === 3, ct);
  await p.keyboard.up('KeyI'); await W(900);
  // 6) スタミナ：回避を続けるとスタミナが減り、足りないと回避できない
  await E(() => { __dbg.player.sta = 30; __dbg.player.staT = 5; __dbg.player.dodgeCd = 0; });
  await p.keyboard.press('ShiftLeft'); await W(500);
  const d1 = await E(() => [__dbg.player.sta]);
  await E(() => { __dbg.player.dodgeCd = 0; __dbg.player.staT = 5; });
  await p.keyboard.press('ShiftLeft'); await W(40);
  const d2 = await E(() => [__dbg.player.state, __dbg.player.staFail > 0]);
  check('dodge uses stamina', d1[0] < 10 && d2[0] !== 'dodge' && d2[1], [d1, d2]);
  await E(() => { __dbg.player.staT = 0; });
  await W(500);
  // 7) スキル：ストックが1つもないと出ない。1つあれば出て、1つ減る
  await E(() => { __dbg.player.gauge = .5; });
  await p.keyboard.press('KeyK'); await W(40);
  const s1 = await E(() => [__dbg.player.state, __dbg.player.gFail > 0]);
  await E(() => { __dbg.player.gauge = 1.5; });
  await p.keyboard.press('KeyK'); await W(40);
  const s2 = await E(() => [__dbg.player.state, +__dbg.player.gauge.toFixed(2), __dbg.player.stocks]);
  check('skill uses 1 stock', s1[0] !== 'skill' && s1[1] && s2[0] === 'skill' && s2[1] > .45 && s2[1] < .6 && s2[2] === 0, [s1, s2]);
  await W(700);
  // ストックが2つ（3つ未満）では、長押ししても必殺技にならず、はなすとスキル
  await E(() => { __dbg.player.gauge = 2.5; });   // 練習モードは4倍の速さでたまるので、長押しの間に3つにならない量
  await p.keyboard.down('KeyK'); await W(600);
  const n1 = await E(() => __dbg.player.state);
  await p.keyboard.up('KeyK'); await W(40);
  const n2 = await E(() => [__dbg.player.state, +__dbg.player.gauge.toFixed(2)]);
  check('special needs 3 stocks', n1 !== 'special' && n2[0] === 'skill' && n2[1] < 2, [n1, n2]);
  await W(700);
  // ストックが3つで長押しすると必殺技（3つ使う）。HUD のペンペンマークは3つとも金色
  await E(() => { __dbg.player.gauge = 3; __dbg.player.hp = __dbg.player.max; });
  await W(60);
  const hud = await E(() => [document.querySelectorAll('#gau svg.on').length, document.querySelector('#gau').classList.contains('full'), document.querySelector('#b-skl').classList.contains('full')]);
  await p.keyboard.down('KeyK'); await W(600);
  const sp = await E(() => [__dbg.player.state, __dbg.player.gauge]);
  await W(300);
  await p.keyboard.up('KeyK'); await W(80);
  const sp2 = await E(() => __dbg.player.state);
  await p.screenshot({ path: SC + out + '-special.png' });   // 撮っている間もゲームは進むので、確かめてから撮る
  check('special', sp[0] === 'special' && sp[1] < .1 && sp2 === 'special' && hud[0] === 3 && hud[1] && hud[2], [sp, sp2, hud]);
  await W(1300);
  // ストックの表示：2.5 なら金色が2つ、3つ目は半分くらいまで青
  await E(() => { __dbg.player.gauge = 2.5; });
  await W(60);
  const pm = await E(() => [document.querySelectorAll('#gau svg.on').length, +document.querySelectorAll('#gau .pf')[2].getAttribute('height')]);
  check('stock marks', pm[0] === 2 && pm[1] > 12 && pm[1] < 20, pm);
  // 8) ロックオン中のダッシュ攻撃：相手が少し遠いと走って近づいてから攻撃
  await E(() => { const me = __dbg.player, o = __dbg.fighters[2]; me.state = 'idle'; me.sta = 100; me.pos.set(o.pos.x, o.pos.y, o.pos.z + 6); me.yaw = Math.PI; __dbg.setLock(o); });
  await W(200);
  await p.keyboard.press('KeyJ'); await W(40);
  const r1 = await E(() => [__dbg.player.state, Math.round(__dbg.player.sta), __dbg.fighters[2].alive]);
  await W(450);
  const r2 = await E(() => [__dbg.player.state, __dbg.player.mv, +__dbg.player.pos.distanceTo(__dbg.fighters[2].pos).toFixed(2)]);
  check('rush', r1[0] === 'rush' && r1[1] < 90 && r2[1] === 'ra' && r2[2] < 3, [r1, r2]);
  await W(700);
  // ダッシュ攻撃のスタミナは距離で決まる：遠いほど多く使う。足りなければダッシュせずにその場で攻撃（棒が赤く光る）
  const rc = [];
  for (const dz of [4, 9.5]) {
    await p.evaluate(dz => { const me = __dbg.player, o = __dbg.fighters[2]; if (!o.alive) o.revive(); o.hp = o.max; __dbg.setLock(o); me.state = 'idle'; me.sta = 100; me.staT = 5; me.pos.set(o.pos.x, o.pos.y, o.pos.z + dz); me.yaw = Math.PI; }, dz);
    await W(60); await p.keyboard.press('KeyJ'); await W(40);
    rc.push(await E(() => [__dbg.player.state, 100 - Math.round(__dbg.player.sta), __dbg.fighters[2].alive, !!__dbg.lockT]));
    await W(800);
  }
  await E(() => { const me = __dbg.player, o = __dbg.fighters[2]; if (!o.alive) o.revive(); o.hp = o.max; __dbg.setLock(o); me.state = 'idle'; me.sta = 12; me.staT = 5; me.pos.set(o.pos.x, o.pos.y, o.pos.z + 9.5); me.yaw = Math.PI; });
  await W(60); await p.keyboard.press('KeyJ'); await W(40);
  rc.push(await E(() => [__dbg.player.state, __dbg.player.mv, __dbg.player.staFail > 0]));
  check('rush stamina by distance', rc[0][0] === 'rush' && rc[1][0] === 'rush' && rc[0][1] >= 8 && rc[0][1] < 12 && rc[1][1] > 18 && rc[1][1] <= 22 && rc[2][0] === 'attack' && rc[2][1] === 'a1' && rc[2][2], rc);
  await E(() => { __dbg.player.staT = 0; __dbg.setLock(null); });
  await W(900);
  // 武器についている技：種類ごとの基本の技、1本だけ別の技に変えられる
  const wk = await E(() => {
    const me = __dbg.player, r = [];
    for (const id of ['none', 'iron_sword', 'heavy_blade']) { me.setWeapon(id); r.push(me.SK.name + '/' + me.SP.name); }
    __dbg.WEAPONS.frost_sword.skill = 'whirl'; __dbg.WEAPONS.frost_sword.sp = 'cyclone'; delete __dbg.WS.frost_sword;
    me.setWeapon('frost_sword'); r.push(me.SK.name + '/' + me.SP.name);
    delete __dbg.WEAPONS.frost_sword.skill; delete __dbg.WEAPONS.frost_sword.sp; delete __dbg.WS.frost_sword;
    me.setWeapon('frost_sword'); r.push(me.SK.name + '/' + me.SP.name);
    me.setWeapon('iron_sword'); return r;
  });
  check('weapon skills', wk.join() === '体当たり/ジャンプたたきつけ,飛ぶ斬撃/大ジャンプ斬り,回転斬り/大回転,回転斬り/大回転,飛ぶ斬撃/大ジャンプ斬り', wk);
  // 9) 属性：ふつうの攻撃では燃えない。必殺技は必ず燃える
  const el = await E(() => {
    const me = __dbg.player, o = __dbg.fighters[1]; me.setWeapon('burning_sword');
    let burnN = 0;
    for (let i = 0; i < 12; i++) { o.burnT = 0; o.iT = 0; o.state = 'idle'; o.hp = o.max; me.yaw = Math.atan2(o.pos.x - me.pos.x, o.pos.z - me.pos.z); me.pos.set(o.pos.x, o.pos.y, o.pos.z + 1.5); me.yaw = Math.PI; me.mvLv = 1; me.moveHit(me.mvD('a1'), me.mvD('a1').hits[0]); if (o.burnT > 0) burnN++; }
    o.burnT = 0; o.iT = 0; o.hp = o.max; me.swing(4, 360, 10, 5, 'always', false); const always = o.burnT > 0;
    let roll = 0; for (let i = 0; i < 400; i++) if (__dbg.rollElem('fire', 'roll')) roll++;
    return { burnN, always, roll };
  });
  check('element skill-only', el.burnN === 0 && el.always && el.roll > 150 && el.roll < 250, el);
  // 10) ダッシュ：回避を押したままで速く走り、スタミナが減る
  await E(() => { const me = __dbg.player; me.setWeapon('iron_sword'); me.sta = 100; me.state = 'idle'; me.pos.set(0, 0, 14); });
  await p.keyboard.down('KeyW'); await p.keyboard.down('ShiftLeft'); await W(900);
  const ds = await E(() => [__dbg.player.dash, Math.round(__dbg.player.sta)]);
  await p.keyboard.up('ShiftLeft'); await p.keyboard.up('KeyW');
  check('dash', ds[0] === true && ds[1] < 75, ds);
  // 11) 大剣のガード：前からの攻撃はダメージを減らして受ける（4割）。ひるまない。ガード中の攻撃はカウンターではなくふつうの攻撃
  await E(() => { const me = __dbg.player; me.setWeapon('heavy_blade'); me.sta = 100; me.hp = me.max; me.state = 'idle'; me.iT = 0; me.pos.set(0, 0, 14); me.yaw = Math.PI; });
  await p.keyboard.down('KeyI'); await W(200);
  const gg = await E(() => {
    const me = __dbg.player, o = __dbg.fighters[1], f = me.fwd(), hp0 = me.hp, st0 = me.sta;
    o.pos.set(me.pos.x + f.x * 2, me.pos.y, me.pos.z + f.z * 2);
    const r = __dbg.applyHit(me, 20, o, new THREE.Vector3(-f.x * 3, 0, -f.z * 3), null);
    return [me.state, Math.round((hp0 - me.hp) * 10) / 10, me.sta < st0, r];
  });
  await p.keyboard.press('KeyJ'); await W(40);
  const ga = await E(() => [__dbg.player.state, __dbg.player.mv]);
  check('great guard', gg[0] === 'guard' && gg[1] === 8 && gg[2] && gg[3] === false && ga[0] === 'attack' && ga[1] === 'a1', [gg, ga]);
  await p.keyboard.up('KeyI'); await W(1200);
  // 12) 大剣のためきり：地面の衝撃波が、剣の届かない横の相手にも当たる（剣が当たった相手には重ねて当たらない）。ためきりでなければ出ない
  const qk = await E(() => {
    const me = __dbg.player, a = __dbg.fighters[1], b = __dbg.fighters[2], r = [];
    for (const lv of [2, 1]) {
      for (const o of [a, b]) { o.alive = true; o.hp = o.max; o.iT = 0; o.state = 'idle'; o.vy = 0; o.kb.set(0, 0, 0); }
      me.state = 'idle'; me.pos.set(0, 0, 14); me.yaw = Math.PI; a.pos.set(0, 0, 12); b.pos.set(2.2, 0, 13.4);
      me.mv = 'cs'; me.mvLv = lv; me.moveHit(me.mvD('cs'), me.mvD('cs').hits[0]);
      r.push([Math.round(a.max - a.hp), Math.round(b.max - b.hp)]);
    }
    return r;
  });
  check('great quake', qk[0][0] === 40 && qk[0][1] === 12 && qk[1][1] === 0, qk);
  // 13) 双剣の連続攻撃：5回押すと a1→a5。武器ボタンの名前は「ステップ」
  await E(() => { const me = __dbg.player; me.setWeapon('twin_fang'); me.sta = 100; me.hp = me.max; me.state = 'idle'; me.iT = 0; me.pos.set(0, 0, 14); me.yaw = Math.PI; __dbg.setLock(null); });
  // 持ちかえて最初の1回は、斬撃の見た目を初めて作るので1コマが長くなり、押した順がずれることがある（前からの不安定さ。2026-12-19 に調べた）→ 1回空振りしてから
  await W(200); await p.keyboard.press('KeyJ'); await W(900);
  await E(() => { const me = __dbg.player; me.sta = 100; me.state = 'idle'; me.pos.set(0, 0, 14); me.yaw = Math.PI; });
  await W(200);
  // 時計を止めて1コマずつ進める（実時間でキーを押すと、描画が遅いときに最後の1回が消える。2026-12-24）
  await E(() => { __dbg.freeze(true); const me = __dbg.player, L = window.__mv = [];
    for (let i = 0; i < 150; i++) { __dbg.step(1, i < 90 && i % 12 === 0 ? { attack: true } : {}); const k = me.state + ':' + me.mv; if (L[L.length - 1] !== k) L.push(k); }
    __dbg.freeze(false); });
  await W(200);
  const dq = await E(() => { return [window.__mv, document.querySelector('#b-wpn').firstChild.textContent, document.querySelector('#b-wpn').hidden]; });
  check('dual combo a1-a5', dq[0].join(',').includes('attack:a1,attack:a2,attack:a3,attack:a4,attack:a5') && dq[1] === 'ステップ' && !dq[2], dq);
  // 双剣の当たりは少しずつ数える（cw）：4段目まで（6回）当ててもダウンせず全部入り、5段目でふっとばしてダウン
  const dd = await E(() => {
    const me = __dbg.player, o = __dbg.fighters[1], r = [];
    o.alive = true; o.hp = o.max; o.iT = 0; o.state = 'idle'; o.combo = 0; o.kb.set(0, 0, 0); o.pos.set(0, 0, 12.6); me.pos.set(0, 0, 14); me.yaw = Math.PI; me.mvLv = 1;
    for (const mv of ['a1', 'a2', 'a3', 'a4', 'a5']) { const M = me.mvD(mv); for (const h of M.hits) { o.pos.set(0, 0, 12.6); me.moveHit(M, h); r.push(o.state + (o.iT > 0 ? '!' : '')); } }
    return [r, Math.round(o.max - o.hp), o.stunDur];
  });
  check('dual hits chain', dd[0].length === 6 && dd[0].slice(0, 5).every(x => x === 'stun') && dd[0][5] === 'stun!' && dd[1] === 32 && dd[2] > .5, dd);
  await W(900);
  // 14) ステップ：武器ボタンで短く動く（スタミナ12）。攻撃の途中からも出せる
  await E(() => { const me = __dbg.player; me.state = 'idle'; me.sta = 100; me.staT = 5; me.dodgeCd = 0; me.pos.set(0, 0, 14); });
  await p.keyboard.press('KeyI'); await W(40);
  const st1 = await E(() => [__dbg.player.state, __dbg.player.stepK, Math.round(__dbg.player.sta)]);
  await W(400);
  await E(() => { __dbg.player.dodgeCd = 0; __dbg.player.sta = 100; });
  await p.keyboard.press('KeyJ'); await W(60); await p.keyboard.press('KeyI'); await W(40);
  const st2 = await E(() => [__dbg.player.state, __dbg.player.stepK]);
  check('dual step', st1[0] === 'dodge' && st1[1] && st1[2] === 88 && st2[0] === 'dodge' && st2[1], [st1, st2]);
  await W(400);
  // 15) 見切り：ステップの無敵の間に攻撃を受けるとダメージなしで見切り。すぐ攻撃すると、よけた相手へ走って斬り抜ける（強さ3）
  await E(() => { const me = __dbg.player, o = __dbg.fighters[1]; me.state = 'idle'; me.sta = 100; me.staT = 0; me.dodgeCd = 0; me.hp = me.max; me.mkT = 0; me.pos.set(0, 0, 14); me.yaw = Math.PI; o.alive = true; o.hp = o.max; o.state = 'idle'; o.pos.set(0, 0, 10.5); });
  await p.keyboard.press('KeyI'); await W(40);
  const mk = await E(() => { const me = __dbg.player, o = __dbg.fighters[1], hp0 = me.hp; const r = __dbg.applyHit(me, 10, o, new THREE.Vector3(0, 0, 3), null); return [r, me.hp === hp0, me.mkT > 0]; });
  await W(150); mk.push(await E(() => document.querySelector('#b-wpn').classList.contains('on')));   // 反撃できる間は武器ボタンが光る
  await p.keyboard.press('KeyJ'); await W(40);
  const mk2 = await E(() => [__dbg.player.state, __dbg.player.rushTo === __dbg.fighters[1], __dbg.player.rushLv]);
  await W(500);
  const mk3 = await E(() => [__dbg.player.mv, __dbg.player.mvLv]);
  check('dual mikiri', mk[0] === false && mk[1] && mk[2] && mk[3] && mk2[0] === 'rush' && mk2[1] && mk2[2] === 3 && mk3[0] === 'ra' && mk3[1] === 3, [mk, mk2, mk3]);
  await W(800);
  // 16) X字斬り：ストックを1つ使って、X字の斬撃を飛ばす（前の相手に当たる）
  await E(() => { const me = __dbg.player, o = __dbg.fighters[1]; me.state = 'idle'; me.gauge = 1.2; me.pos.set(0, 0, 14); me.yaw = Math.PI; o.alive = true; o.hp = o.max; o.iT = 0; o.state = 'idle'; o.pos.set(0, 0, 10.5); __dbg.setLock(o); });
  await W(60); await p.keyboard.press('KeyK'); await W(40);
  const xs1 = await E(() => __dbg.player.state);
  await W(600);
  const xs2 = await E(() => Math.round(__dbg.fighters[1].max - __dbg.fighters[1].hp));
  check('dual x-slash', xs1 === 'skill' && xs2 === 10, [xs1, xs2]);
  await W(500);
  // 17) 乱れ牙：相手のまわりを回りながら8回斬って、最後にたたきつける（回っている間は無敵）
  await E(() => { const me = __dbg.player, o = __dbg.fighters[2]; if (!o.alive) o.revive(); o.hp = o.max; o.iT = 0; o.state = 'idle'; o.combo = 0; me.state = 'idle'; me.gauge = 3; me.pos.set(o.pos.x, o.pos.y, o.pos.z + 3); me.yaw = Math.PI; __dbg.setLock(o); });
  await W(60); await p.keyboard.down('KeyK'); await W(600);
  const bz1 = await E(() => [__dbg.player.state, __dbg.player.iT > 0]);
  await p.keyboard.up('KeyK'); await W(250);
  await p.screenshot({ path: SC + out + '-blitz.png' });
  await W(1500);
  const bz2 = await E(() => [__dbg.player.state, Math.round(__dbg.fighters[2].max - __dbg.fighters[2].hp), __dbg.fighters[2].stunDur]);
  check('dual blitz', bz1[0] === 'special' && bz1[1] && bz2[0] === 'idle' && bz2[1] === 27 && bz2[2] > .5, [bz1, bz2]);
  // 18) 雷と風の双剣：雷の効果はしびれ（0.8秒動けない）。風のX字斬りは必ず大きくふっとばす（ダウン）
  await W(300);
  const th = await E(() => {
    const me = __dbg.player, o = __dbg.fighters[1]; if (!o.alive) o.revive();
    me.setWeapon('bolt_fang'); me.state = 'idle'; o.hp = o.max; o.iT = 0; o.state = 'idle'; o.combo = 0; o.shockT = 0; me.pos.set(o.pos.x, o.pos.y, o.pos.z + 1.5); me.yaw = Math.PI;
    me.swing(4, 360, 10, 5, 'always', false);
    return [me.el, o.state, o.stunDur, o.shockT > 0];
  });
  await E(() => { const me = __dbg.player, o = __dbg.fighters[1]; me.setWeapon('gale_fang'); me.state = 'idle'; me.gauge = 1.2; me.pos.set(0, 0, 14); me.yaw = Math.PI; o.hp = o.max; o.iT = 0; o.state = 'idle'; o.combo = 0; o.stunDur = 0; o.kb.set(0, 0, 0); o.shockT = 0; o.pos.set(0, 0, 10.5); __dbg.setLock(o); });
  await W(300);
  await E(() => { const o = __dbg.fighters[1]; o.state = 'idle'; o.iT = 0; o.combo = 0; o.stunDur = 0; o.pos.set(0, 0, 10.5); });
  await W(60); await p.keyboard.press('KeyK'); await W(40);
  const ws = await E(() => __dbg.player.state);
  await W(700);
  // ふつうのX字斬りなら少しひるむだけ（0.22秒）。大きくふっとばされたときだけダウン（0.6秒）になる
  const wd = await p.evaluate(ws => { const me = __dbg.player, o = __dbg.fighters[1]; return [me.el, ws, Math.round(o.max - o.hp), o.stunDur]; }, ws);
  check('dual thunder/wind', th[0] === 'thunder' && th[1] === 'stun' && th[2] >= .8 && th[3] && wd[0] === 'wind' && wd[1] === 'skill' && wd[2] > 0 && wd[3] === .6, [th, wd]);
  // 19) 銃：弾は15発。攻撃3回で3発撃つ（1発ごとに0.3秒あける。3発目は強い弾）。ふつうの弾は相手をひるませない。武器ボタンでリロード、弾が0なら攻撃で自動リロード。
  //     近い相手は銃で殴る。ためうちは爆発してダウン。スキルは散弾、必殺技は極太ビーム。ダッシュ中・回避のすぐあとの攻撃はスライディング撃ち
  await W(300);
  await E(() => { const o = __dbg.fighters[1]; o.__u = o.update; o.update = function (dt) { this.__u(dt, { move: { x: 0, z: 0 }, face: null }); }; });   // 的を止める
  const gr = (z, g) => p.evaluate(([z, g]) => {
    const me = __dbg.player, o = __dbg.fighters[1]; if (!o.alive) o.revive();
    me.setWeapon('blue_blaster'); me.sta = 100; me.hp = me.max; me.state = 'idle'; me.iT = 0; me.pos.set(0, 0, 14); me.yaw = Math.PI; me.gauge = g;
    o.hp = o.max; o.iT = 0; o.state = 'idle'; o.combo = 0; o.kb.set(0, 0, 0); o.stunDur = 0; o.pos.set(0, 0, 14 - z); __dbg.setLock(o);
    for (const c of __dbg.fighters.slice(2)) c.pos.set(c === __dbg.fighters[2] ? -14 : 14, 0, 0);   // 弾の通り道からどかす
  }, [z, g]);
  const lost = () => E(() => Math.round(__dbg.fighters[1].max - __dbg.fighters[1].hp));
  await gr(8, 0); await W(200);
  await E(() => { window.__mv = []; const me = __dbg.player; window.__mvT = {}; window.__iv = setInterval(() => { const k = me.state + ':' + me.mv; if (window.__mv[window.__mv.length - 1] !== k) { window.__mv.push(k); if (!(k in window.__mvT)) window.__mvT[k] = __dbg.clock; } }, 5); });
  // 重いときに待ち時間がずれないように、段が変わるのを見てから次を押す（押した入力は0.3秒おぼえているので、すぐ押せば次の段につながる）
  for (const mv of ['a1', 'a2', 'a3']) { await p.keyboard.press('KeyJ'); await p.waitForFunction(m => __dbg.player.state === 'attack' && __dbg.player.mv === m, mv, { timeout: 20000, polling: 16 }); }
  await W(150);
  const gc = await E(() => [__dbg.player.ammo, document.querySelector('#b-wpn').firstChild.textContent, document.querySelector('#b-wpn i').textContent]);
  await W(800);
  gc.push(await E(() => { clearInterval(window.__iv); return window.__mv; }), await lost(), await E(() => { const T = window.__mvT; return Math.round((T['attack:a2'] - T['attack:a1']) * 100) / 100; }));
  check('gun combo a1-a3 (3 shots)', gc[3].join(',').includes('attack:a1,attack:a2,attack:a3') && gc[0] === 12 && gc[1] === 'リロード' && gc[2] === '12/15' && gc[4] === 13 && gc[5] >= .28, gc);
  // ふつうの弾（nf）はダメージと数え方だけ。ひるまない
  const gn = await E(() => { const o = __dbg.fighters[1], me = __dbg.player; o.state = 'idle'; o.combo = 0; o.iT = 0; const hp0 = o.hp; o.hurt(3, me, false, new THREE.Vector3(0, 0, -1), null, .34, true); return [o.state, hp0 - o.hp, o.combo > 0]; });
  check('gun no-flinch shot', gn[0] === 'idle' && gn[1] === 3 && gn[2], gn);
  // リロード：武器ボタンで1秒。弾が0のときは攻撃ボタンでも自動でリロード
  await p.keyboard.press('KeyI'); await W(60);
  const rl1 = await E(() => [__dbg.player.state, __dbg.player.ammo, document.querySelector('#b-wpn').classList.contains('on')]);
  await W(1200);
  const rl2 = await E(() => [__dbg.player.state, __dbg.player.ammo]);
  await E(() => { __dbg.player.ammo = 0; }); await W(60);
  const rl3 = await E(() => document.querySelector('#b-wpn').classList.contains('empty'));
  await p.keyboard.press('KeyJ'); await W(60);
  const rl4 = await E(() => __dbg.player.state);
  check('gun reload', rl1[0] === 'reload' && rl1[1] === 12 && rl1[2] && rl2[0] === 'idle' && rl2[1] === 15 && rl3 && rl4 === 'reload', [rl1, rl2, rl3, rl4]);
  await W(1200);
  // 近い相手には銃で殴る（弾を使わない）
  await gr(1.5, 0); await W(100); await p.keyboard.press('KeyJ'); await W(60);
  const ml = await E(() => [__dbg.player.mv, __dbg.player.ammo]);
  await W(600);
  ml.push(await lost());
  check('gun melee', ml[0] === 'mel' && ml[1] === 15 && ml[2] > 0, ml);
  // ためうち：1.2秒ためると強さ2。弾を3発使う大きな弾が爆発して、ダウンさせる
  await gr(6, 0); await W(100);
  await p.keyboard.down('KeyJ'); await W(1200); await p.keyboard.up('KeyJ'); await W(60);
  const cs = await E(() => [__dbg.player.mv, __dbg.player.mvLv, __dbg.player.ammo]);
  await W(900);
  cs.push(await lost(), await E(() => __dbg.fighters[1].stunDur));
  check('gun charge blast', cs[0] === 'cs' && cs[1] === 2 && cs[2] === 12 && cs[3] === 18 && cs[4] > .5, cs);
  // スキル：散弾。近い相手に何発も当たって、うしろへ押す
  await gr(3, 1.2); await W(100); await p.keyboard.press('KeyK'); await W(60);
  const sg = [await E(() => __dbg.player.state)];
  await W(800);
  sg.push(await lost(), await E(() => __dbg.fighters[1].pos.z));
  check('gun spread', sg[0] === 'skill' && sg[1] >= 7 && sg[2] < 10.5, sg);
  // 必殺技：極太ビーム。少しためてから、太い光線で何回も当てて、最後にふっとばす
  await gr(6, 3); await W(100);
  await p.keyboard.down('KeyK'); await W(600); await p.keyboard.up('KeyK');
  const bm = [await E(() => [__dbg.player.state, __dbg.player.SP.kind])];
  await W(900); await p.screenshot({ path: SC + out + '-beam.png' });
  await W(2000);
  bm.push(await E(() => __dbg.player.state), await lost());
  check('gun beam', bm[0][0] === 'special' && bm[0][1] === 'beam' && bm[1] === 'idle' && bm[2] === 32, bm);
  // ダッシュ中に攻撃：スライディングしながら2発撃つ
  await gr(8, 0); await W(100);
  await p.keyboard.down('KeyA'); await p.keyboard.down('ShiftLeft'); await W(400); await p.keyboard.press('KeyJ'); await W(60);
  const ra = await E(() => [__dbg.player.state, __dbg.player.mv]); await p.keyboard.up('ShiftLeft'); await p.keyboard.up('KeyA');
  await W(700);
  // スマホではダッシュと攻撃を同時に押せないので、回避のすぐあとにスティックを倒したまま攻撃でもスライディング撃ち。スティックを倒していなければふつうに撃つ
  await gr(8, 0); await W(100);
  await p.keyboard.down('KeyA'); await p.keyboard.press('ShiftLeft'); await W(120); await p.keyboard.press('KeyJ');
  await p.waitForFunction(() => __dbg.player.state === 'attack', null, { timeout: 20000, polling: 16 });
  ra.push(await E(() => __dbg.player.mv)); await p.keyboard.up('KeyA');
  await W(900); await gr(8, 0); await W(100);
  await p.keyboard.press('ShiftLeft'); await W(120); await p.keyboard.press('KeyJ');
  await p.waitForFunction(() => __dbg.player.state === 'attack', null, { timeout: 20000, polling: 16 });
  ra.push(await E(() => __dbg.player.mv));
  check('gun slide shot', ra[0] === 'attack' && ra[1] === 'ra' && ra[2] === 'ra' && ra[3] === 'a1', ra);
  await W(700);
  // 20) ロック：長押し（0.4秒）でロックを外す。短く押すとロックする
  await gr(8, 0); await W(100);
  await p.keyboard.down('KeyL'); await W(600); const lk = [await E(() => !!__dbg.lockT)]; await p.keyboard.up('KeyL'); await W(100);
  await p.keyboard.press('KeyL'); await W(100); lk.push(await E(() => !!__dbg.lockT));
  check('lock hold to release', lk[0] === false && lk[1] === true, lk);
  await E(() => { const o = __dbg.fighters[1]; o.update = o.__u; delete o.__u; });
  await E(() => { __dbg.setLock(null); __dbg.player.setWeapon('iron_sword'); });
  await p.screenshot({ path: SC + out + '-hud.png' });
  console.log('OK:', ok.length, '\n  ' + ok.join('\n  '));
  console.log('NG:', bad.length, '\n  ' + bad.join('\n  '));
  console.log(errs.filter(e => !/GPU stall/.test(e)).join('\n') || 'NO ERRORS'); await b.close();
})();
