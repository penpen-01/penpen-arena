// スナイパー（2026-12-17）：持ち方・スコープなしの1発とボルト・スコープ（自分でねらう・ロックを追わない・ぶれ・ズーム・ためで威力）・
// ジャンプ撃ち・うしろへ跳ぶダッシュ撃ち・リロード（5発）・しびれ罠・つらぬきの一撃（壁と相手をつらぬく）・CPUのねらいの線を練習モードで確かめる
const THREE_JS = __dirname + '/.cache/three.min.js';   // run.sh が cdnjs から1回だけ取ってくる
const { chromium } = require('playwright');
const fs = require('fs');
const SC = __dirname + '/out/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 20000 });
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(1200);
  await p.evaluate(() => { for (const f of __dbg.fighters) f.setGear('none', 'none'); });   // 頭の装備で数字（ダメージ・スタミナなど）が変わるので外す（武器の数字だけを見る）
  const E = (f, a) => p.evaluate(f, a);
  const W = async s => { const c0 = await E(() => __dbg.clock); await p.waitForFunction(c => __dbg.clock >= c, c0 + s / 1000, { timeout: 60000, polling: 16 }); };
  const ok = [], bad = [];
  const check = (name, c, info) => (c ? ok : bad).push(name + (info !== undefined ? ' ' + JSON.stringify(info) : ''));
  // 準備：自分はスナイパー。的（1羽目）は動かない（dummy を外して still で動かす）。ほかの2羽は遠くへ
  await E(() => {
    const me = __dbg.player; me.setWeapon('blue_sniper'); me.pos.set(0, 0, 10); me.yaw = Math.PI; me.ammo = 5;
    const [, a, b2, c] = __dbg.fighters; for (const o of [a, b2, c]) { o.dummy = false; o.cpu = false; }
    a.pos.set(0, 0, -2); b2.pos.set(22, 0, 22); c.pos.set(-22, 0, 22);
  });
  await W(300);
  // 1) 持ち方：両手持ち・弾5発・ボルトと弾の束の部品がある
  const hold = await E(() => { const me = __dbg.player, u = me.p.wpn.userData; return { two: me.p.two, ammo: me.ammo, bolt: !!u.bolt, clip: !!me.p.clip, hands: !!u.hands, wt: me.wt }; });
  check('hold two-handed, 5 rounds', hold.two && hold.ammo === 5 && hold.bolt && hold.clip && hold.hands && hold.wt === 'snipe', hold);
  // 2) スコープなしの1発：弾（s）が出て弾が減る。ボルトを引いている間（技の前半）に押しても出ない。終わりぎわに押した分は、ボルトのあとすぐ出る
  await p.keyboard.press('KeyJ'); await W(120);
  const hip = await E(() => { const me = __dbg.player; return { st: me.state, mv: me.mv, ammo: me.ammo, id: me.atkId, bul: __dbg.projs.filter(q => q.bk === 's').length }; });
  await p.waitForFunction(() => __dbg.player.st >= .4, null, { timeout: 30000, polling: 16 });
  const boltZ = await E(() => { const me = __dbg.player; me.buf = .3; return me.p.wpn.userData.bolt.position.z; });   // ボルトの途中で攻撃を押した
  await p.waitForFunction(() => __dbg.player.state !== 'attack' || __dbg.player.st >= .9, null, { timeout: 30000, polling: 16 });
  await W(200);
  const hip2 = await E(() => { const me = __dbg.player; return { st: me.state, ammo: me.ammo, id: me.atkId, bi: me.boltI }; });
  check('hip shot fires a fast bullet', hip.st === 'attack' && hip.mv === 'a1' && hip.ammo === 4 && hip.bul >= 1, hip);
  check('bolt pulls back during the cycle', boltZ < -.03, boltZ);
  check('no second shot during bolt', hip2.ammo === 4 && hip2.id === hip.id && hip2.bi === hip.id, [hip, hip2]);
  await W(300);
  await p.keyboard.press('KeyJ'); await p.waitForFunction(id => __dbg.player.atkId > id && __dbg.player.state === 'attack', hip2.id, { timeout: 30000, polling: 16 }).catch(() => {});   // 2発目が本当に出てから番号を覚える（重いとき、出る前に覚えると 2発目を3発目と見まちがえる）
  const id3 = await E(() => __dbg.player.atkId);
  await p.waitForFunction(() => __dbg.player.st >= .75, null, { timeout: 30000, polling: 16 });
  await E(() => { __dbg.player.buf = .3; });   // ボルトの終わりぎわに押した
  await p.waitForFunction(id => __dbg.player.atkId > id, id3, { timeout: 30000, polling: 16 }).catch(() => {});
  const hip3 = await E(() => { const me = __dbg.player; return { ammo: me.ammo, st: me.state }; });
  check('buffered shot fires after bolt', hip3.ammo === 2 && hip3.st === 'attack', hip3);
  await W(1100);
  // 3) スコープなしの弾はばらける（20発の向きがそろわない）
  const spr = await E(() => {
    const me = __dbg.player, M = __dbg.MOVES.snipe.a1, h = M.hits[0], ys = [];
    me.aimF = null; const n0 = __dbg.projs.length;
    for (let i = 0; i < 20; i++) { me.ammo = 5; me.fire(M, h); }
    const y0 = me.yaw; for (const q of __dbg.projs.slice(n0)) { let a = Math.atan2(q.vel.x, q.vel.z) - y0; a = Math.atan2(Math.sin(a), Math.cos(a)); ys.push(a); }   // 向きのちがい（-π〜π）
    const m = ys.reduce((a, b) => a + b, 0) / ys.length, sd = Math.sqrt(ys.reduce((a, b) => a + (b - m) ** 2, 0) / ys.length);
    me.ammo = 5; return { n: ys.length, sd };
  });
  check('hip shots spread', spr.n === 20 && spr.sd > .05 && spr.sd < .13, spr);   // ばらけ ±0.16 rad（2026-12-17 作者「スコープなしが正確すぎる」で広げた）
  await W(800);
  // 4) スコープ：長押しでのぞく。カメラが目の位置へ、画角がせまくなり、自分の体は隠れ、スコープの絵が出る。動けない
  await E(() => { const me = __dbg.player; me.pos.set(0, 0, 10); me.yaw = Math.PI; me.hp = me.max; const a = __dbg.fighters[1]; a.pos.set(0, 0, -2); a.hp = a.max; });
  await W(100);
  await p.keyboard.down('KeyJ'); await W(700);
  const sc1 = await E(() => { const me = __dbg.player; return { st: me.state, fov: __dbg.camera.fov, vis: me.p.root.visible, ov: document.body.hasAttribute('data-scope'), laser: !!(me.p.laser && me.p.laser.visible), x: me.pos.x }; });
  await p.keyboard.down('KeyD'); await W(400);
  const moved = await E(() => { const me = __dbg.player; return { x: me.pos.x, aimY: me.aimY }; });
  await p.keyboard.up('KeyD');
  await p.screenshot({ path: SC + 'snipe-scope.png' });
  check('scope view', sc1.st === 'charge' && sc1.fov < 30 && !sc1.vis && sc1.ov, sc1);
  check('cannot move while scoped, stick aims', Math.abs(moved.x - sc1.x) < .05 && Math.abs(moved.aimY - Math.PI) > .03, [sc1.x, moved]);
  // 5) ねらいを的に合わせて、ためきってから撃つ：大きなダメージ・ダウン・線が出る
  await E(() => { const me = __dbg.player, a = __dbg.fighters[1], o = me.eyePos(), d = a.pos.clone().add(new THREE.Vector3(0, .8, 0)).sub(o); me.aimY = Math.atan2(d.x, d.z); me.aimP = Math.atan2(d.y, Math.hypot(d.x, d.z)); window.__hp = a.hp; window.__fx = 0; });
  await W(1200);
  const full = await E(() => { const me = __dbg.player, s = me.swayAt(); return { cf: me.chargeFull, sway: Math.hypot(s[0], s[1]), hit: me.laserHit === __dbg.fighters[1] }; });
  await E(() => { const me = __dbg.player, a = __dbg.fighters[1], o = me.eyePos(), d = a.pos.clone().add(new THREE.Vector3(0, .8, 0)).sub(o); me.aimY = Math.atan2(d.x, d.z); me.aimP = Math.atan2(d.y, Math.hypot(d.x, d.z)); });
  await p.keyboard.up('KeyJ'); await W(100);
  const shot = await E(() => { const me = __dbg.player, a = __dbg.fighters[1]; return { st: me.state, mv: me.mv, lv: me.mvLv, ammo: me.ammo, dmg: window.__hp - a.hp, aSt: a.state }; });
  check('full scope charge steadies aim and laser hits target', full.cf && full.sway < .015 && full.hit, full);
  check('full scoped shot hits hard', shot.mv === 'cs' && shot.lv === 2 && shot.dmg >= 30 && shot.aSt === 'stun', shot);
  await W(1100);
  const back = await E(() => { const me = __dbg.player; return { vis: me.p.root.visible, ov: document.body.hasAttribute('data-scope'), st: me.state, fov: __dbg.camera.fov }; });
  check('scope view ends after shot', back.vis && !back.ov && back.fov > 40, back);
  // 6) ロックしても、のぞいている間は相手を追わない。ねらいを外して撃つと当たらない。短いのぞきは弱い
  await E(() => { const me = __dbg.player, a = __dbg.fighters[1]; a.hp = a.max; a.state = 'idle'; a.iT = 0; a.pos.set(0, 0, -2); me.ammo = 5; __dbg.setLock(a); window.__hp = a.hp; });
  await W(200);
  await p.keyboard.down('KeyJ'); await W(500);
  const y0 = await E(() => { const a = __dbg.fighters[1]; a.pos.set(4, 0, -2); return __dbg.player.aimY; });
  await W(400);
  const lk = await E(() => { const me = __dbg.player; return { aimY: me.aimY, yaw: me.yaw }; });
  await p.keyboard.up('KeyJ'); await W(100);
  const miss = await E(() => window.__hp - __dbg.fighters[1].hp);
  check('scope ignores lock target', Math.abs(lk.aimY - y0) < .01, [y0, lk]);
  check('missed scoped shot does no damage', miss === 0, miss);
  await W(1100);
  await E(() => { const me = __dbg.player, a = __dbg.fighters[1]; a.hp = a.max; a.state = 'idle'; a.pos.set(0, 0, -2); me.ammo = 5; __dbg.setLock(null); window.__hp = a.hp; });
  await p.keyboard.down('KeyJ'); await W(320);
  await E(() => { const me = __dbg.player, a = __dbg.fighters[1], o = me.eyePos(), d = a.pos.clone().add(new THREE.Vector3(0, .8, 0)).sub(o); me.aimY = Math.atan2(d.x, d.z); me.aimP = Math.atan2(d.y, Math.hypot(d.x, d.z)); me.swT = 0; me.swayAt = () => [0, 0]; });
  await p.keyboard.up('KeyJ'); await W(100);
  const weak = await E(() => { delete __dbg.player.swayAt; return { dmg: window.__hp - __dbg.fighters[1].hp, lv: __dbg.player.mvLv }; });
  check('short scope is weak', weak.dmg > 10 && weak.dmg < 20 && weak.lv === 1, weak);
  await W(1100);
  // 7) ジャンプ撃ち：空中で撃つと下へ撃って、少し上へはねる
  await E(() => { const me = __dbg.player; me.ammo = 5; me.state = 'idle'; });
  await p.keyboard.press('Space'); await W(250);
  await p.keyboard.press('KeyJ'); await W(120);
  const ja = await E(() => { const me = __dbg.player; return { mv: me.mv, st: me.state, vy: me.vy, ground: me.ground }; });
  check('jump shot', ja.mv === 'ja' && ja.st === 'attack' && !ja.ground, ja);
  await W(1200);
  // 8) ダッシュ撃ち：ダッシュ中に攻撃で、相手を向いたままうしろへ跳びながら1発
  await E(() => { const me = __dbg.player, a = __dbg.fighters[1]; me.pos.set(6, 0, -3); me.yaw = Math.PI; me.ammo = 5; me.sta = 100; a.pos.set(6, 0, -13); });
  await p.keyboard.down('KeyD'); await p.keyboard.down('ShiftLeft'); await W(220);
  const z0 = await E(() => __dbg.player.pos.z);
  await E(() => { window.__air = false; const me = __dbg.player; window.__ai = setInterval(() => { if (me.state === 'attack' && me.mv === 'ra' && !me.ground) window.__air = true; }, 5); });
  await p.keyboard.press('KeyJ'); await W(400);
  const ra = await E(() => { clearInterval(window.__ai); const me = __dbg.player; return { mv: me.mv, st: me.state, air: window.__air, z: me.pos.z, fwdZ: me.fwd().z }; });
  await p.keyboard.up('ShiftLeft'); await p.keyboard.up('KeyD');
  check('dash shot hops backward', ra.mv === 'ra' && ra.air && ra.fwdZ < -.5 && ra.z > z0 + 1.5, [z0, ra]);
  await W(1200);
  // 9) リロード：弾がなくなると自動。1.6秒で5発。途中で左手に弾の束が見える
  await E(() => { const me = __dbg.player; me.ammo = 0; me.state = 'idle'; });
  await W(700);
  const rl1 = await E(() => { const me = __dbg.player; return { st: me.state, clip: me.p.clip.visible }; });
  await W(1300);
  const rl2 = await E(() => __dbg.player.ammo);
  check('auto reload with clip', rl1.st === 'reload' && rl1.clip && rl2 === 5, [rl1, rl2]);
  await W(300);
  // 10) しびれ罠：スキルで足元に置く。動き出したあとに相手が近づくと、しびれて罠は消える
  await E(() => { const me = __dbg.player, a = __dbg.fighters[1]; me.gauge = 1.2; me.pos.set(0, 0, 4); me.state = 'idle'; a.pos.set(0, 0, -6); a.hp = a.max; a.state = 'idle'; window.__hp = a.hp; });
  await p.keyboard.press('KeyK'); await W(500);
  const tr1 = await E(() => { const t = __dbg.traps[0]; return t ? { n: __dbg.traps.length, y: t.pos.y, armed: t.arm <= 0 } : null; });
  await W(900);
  await E(() => { const t = __dbg.traps[0], a = __dbg.fighters[1]; a.pos.set(t.pos.x + .6, t.pos.y, t.pos.z); });
  await W(150);
  const tr2 = await E(() => { const a = __dbg.fighters[1]; return { n: __dbg.traps.length, shock: a.shockT > 0, st: a.state, dmg: window.__hp - a.hp }; });
  check('trap placed', !!tr1 && tr1.n === 1, tr1);
  check('trap shocks and disappears', tr2.n === 0 && tr2.shock && tr2.st === 'stun' && tr2.dmg > 0, tr2);
  await W(800);
  // 11) つらぬきの一撃：長い光の線でねらってから、線の上の相手を全部つらぬく（壁も）
  await E(() => {
    const me = __dbg.player, [, a, b2] = __dbg.fighters; me.gauge = 3; me.pos.set(0, 0, 8); me.yaw = Math.PI; me.state = 'idle';
    a.pos.set(0, 0, 2); b2.pos.set(0, 0, -6); for (const o of [a, b2]) { o.hp = o.max; o.state = 'idle'; o.iT = 0; o.alive = true; }
    window.__hp2 = [a.hp, b2.hp];
  });
  await p.keyboard.down('KeyK'); await W(520); await p.keyboard.up('KeyK');
  await W(500);
  const sp1 = await E(() => { const me = __dbg.player; return { st: me.state, kind: me.SP.kind, laser: !!(me.p.laser && me.p.laser.visible) }; });
  await p.screenshot({ path: SC + 'snipe-pierce.png' });
  await W(1100);
  const sp2 = await E(() => { const [, a, b2] = __dbg.fighters; return [window.__hp2[0] - a.hp, window.__hp2[1] - b2.hp]; });
  check('pierce aims with a long line', sp1.st === 'special' && sp1.kind === 'pierce' && sp1.laser, sp1);
  check('pierce hits everyone on the line', sp2[0] >= 30 && sp2[1] >= 30, sp2);
  await W(800);
  await W(900);
  // 11b) つらぬきの一撃は、撃つ少し前に線が止まる（fix）。止まってから線の外へ出ればよけられる（2026-12-17 作者「確定で当たる」）
  await E(() => {
    const me = __dbg.player, [, a, b2, c] = __dbg.fighters; me.gauge = 3; me.pos.set(0, 0, 8); me.yaw = Math.PI; me.state = 'idle';
    a.pos.set(0, 0, 2); a.hp = a.max; a.state = 'idle'; a.iT = 0; b2.pos.set(22, 0, 22); c.pos.set(-22, 0, 22); window.__hp = a.hp;
  });
  await p.keyboard.down('KeyK'); await W(520); await p.keyboard.up('KeyK');
  await p.waitForFunction(() => { const me = __dbg.player, S = me.SP; return me.state === 'special' && me.st >= S.t0 - S.fix + .08; }, null, { timeout: 30000, polling: 16 });
  const fx0 = await E(() => { const me = __dbg.player; __dbg.fighters[1].pos.set(1.7, 0, 2); return me.aimY; });   // 線が止まってから横へ1.7m出た
  await p.waitForFunction(() => __dbg.player.state !== 'special' || __dbg.player.hitI >= 1, null, { timeout: 30000, polling: 16 });
  const fx1 = await E(() => ({ aimY: __dbg.player.aimY, dmg: window.__hp - __dbg.fighters[1].hp }));
  check('pierce line stops before firing and can be dodged', Math.abs(fx1.aimY - fx0) < .005 && fx1.dmg === 0, [fx0, fx1]);
  await W(1200);
  // 11c) 銃の極太ビームは、ゆっくりしか向きを変えない（1秒に0.45 rad。横へ走ればぬけられる）
  await E(() => { const me = __dbg.player, a = __dbg.fighters[1]; me.setWeapon('blue_blaster'); me.gauge = 3; me.pos.set(0, 0, 8); me.yaw = Math.PI; me.state = 'idle'; a.pos.set(0, 0, 0); a.hp = a.max; a.state = 'idle'; __dbg.setLock(a); });   // ロック中は相手を追う
  await W(200);
  await p.keyboard.down('KeyK'); await W(520); await p.keyboard.up('KeyK');
  await p.waitForFunction(() => { const me = __dbg.player; return me.state === 'special' && me.st >= me.SP.t0 + .1; }, null, { timeout: 30000, polling: 16 });
  const by0 = await E(() => { __dbg.fighters[1].pos.set(8, 0, 0); return [__dbg.player.yaw, __dbg.clock]; });
  await W(400);
  const by1 = await E(() => [__dbg.player.yaw, __dbg.clock]);
  const bturn = Math.abs(Math.atan2(Math.sin(by1[0] - by0[0]), Math.cos(by1[0] - by0[0]))), brate = bturn / (by1[1] - by0[1]);
  check('blaster beam turns slowly', bturn > .03 && brate < .6, { bturn, brate });
  await p.waitForFunction(() => __dbg.player.state !== 'special', null, { timeout: 30000, polling: 30 });
  await E(() => { __dbg.setLock(null); __dbg.player.setWeapon('blue_sniper'); });
  await W(300);
  // 12) CPUのスナイパー：スコープでねらうと、ねらいの線が相手に向く（相手の画面で見える）
  const cpu = await E(() => {
    const me = __dbg.player, c = __dbg.fighters[2]; me.pos.set(0, 0, 8); me.hp = me.max; me.state = 'idle';
    c.setWeapon('blue_sniper'); c.cpu = true; c.skill = 1; c.pos.set(0, 0, -6); c.yaw = 0; c.ammo = 5; c.state = 'idle'; c.gauge = 0; c.hp = c.max;
    c.ai.target = me; c.ai.t = 9; return true;
  });
  await E(() => { window.__cs = []; const c = __dbg.fighters[2]; window.__ci = setInterval(() => { const k = c.state + ':' + c.mv; if (__cs[__cs.length - 1] !== k) __cs.push(k); }, 10); });
  await p.waitForFunction(() => __dbg.fighters[2].state === 'charge', null, { timeout: 60000, polling: 20 }).catch(() => {});
  await E(() => { __dbg.fighters[2].ai.chargeT = 2; window.__hp = __dbg.player.hp; });   // 2秒のぞかせる
  await W(1700);
  const cl = await E(() => { const c = __dbg.fighters[2]; return { st: c.state, hit: c.laserHit === __dbg.player, vis: !!(c.p.laser && c.p.laser.visible), k: +(c.st / 1.5).toFixed(2) }; });
  await W(700);
  const cdm = await E(() => { clearInterval(window.__ci); return window.__hp - __dbg.player.hp; });
  const cseq = await E(() => window.__cs.join(','));
  check('cpu sniper scopes and its line points at the target', cl.st === 'charge' && cl.vis && cl.hit, [cl, cseq]);
  check('cpu scoped shot hits', cdm >= 25, cdm);
  // 13) スマホ：攻撃ボタンを押したまま、指をすべらせてねらう（画面のどこでも）。はなすと撃つ
  await E(() => { const c = __dbg.fighters[2]; c.cpu = false; c.state = 'idle'; c.pos.set(-22, 0, 22); const me = __dbg.player, a = __dbg.fighters[1]; me.hp = me.max; me.state = 'idle'; me.ammo = 5; me.pos.set(0, 0, 10); me.yaw = Math.PI; a.pos.set(0, 0, -2); __dbg.setLock(null); });
  await W(300);
  const ptr = (type, dx) => E(([type, dx]) => { const b = document.querySelector('#b-atk'), r = b.getBoundingClientRect(); b.dispatchEvent(new PointerEvent(type, { pointerId: 77, pointerType: 'touch', isPrimary: true, clientX: r.left + r.width / 2 + dx, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); }, [type, dx]);
  await ptr('pointerdown', 0); await W(600);
  const ta0 = await E(() => { const me = __dbg.player; return { st: me.state, aimY: me.aimY, x: me.pos.x }; });
  for (let i = 1; i <= 6; i++) { await ptr('pointermove', -40 * i); await W(40); }   // 左へ240px（画面のどこへ出てもよい）
  const ta1 = await E(() => { const me = __dbg.player; return { st: me.state, aimY: me.aimY, x: me.pos.x }; });
  await ptr('pointerup', -240); await W(150);
  const ta2 = await E(() => { const me = __dbg.player; return { st: me.state, mv: me.mv }; });
  check('touch: drag with the attack finger aims, release fires', ta0.st === 'charge' && ta1.st === 'charge' && ta1.aimY - ta0.aimY > .1 && Math.abs(ta1.x - ta0.x) < .05 && ta2.st === 'attack' && ta2.mv === 'cs', [ta0, ta1, ta2]);
  // おわり
  if (errs.length) bad.push('ERRORS: ' + errs.slice(0, 5).join(' | '));
  console.log('OK: ' + ok.length); for (const o of ok) console.log('  ok ' + o);
  console.log('NG: ' + bad.length); for (const o of bad) console.log('  NG ' + o);
  await b.close();
})();
