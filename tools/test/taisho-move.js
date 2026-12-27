// ダンボール大将の戦い（js/solo.js の addTaisho・js/trial.js の台「大将」）。argv：num（数字で確かめる。既定）・long（早回しで16分 戦わせる）・strip（コマ送りのシート out/tmove-strip.png）・vid（試合の画面の動画 out/tmove.mp4）。strip と vid は、うしろに more で あおぎ・箱プレス・かくれんぼ（なければ突進）
const { chromium } = require('playwright'), fs = require('fs'), { execFileSync } = require('child_process'), out = __dirname + '/out/tmove', mode = process.argv[2] || 'num';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), W = 844, H = 390;
  const c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, ...(mode === 'vid' ? { recordVideo: { dir: out + '-vid', size: { width: W, height: H } } } : {}) }), t0 = Date.now(), page = await c.newPage(), errs = []; let ng = 0;
  const ok = (p, l, v = '') => { console.log(p ? 'OK' : 'NG', l, v === '' ? '' : JSON.stringify(v)); if (!p) ng++; };
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (/\[solo\.js\]|\[1人用\]/.test(m.text()) || (m.type() === 'error' && !/Failed to load|fonts/.test(m.text()))) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' })); await require('./font.js')(page);
  await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 180000 });
  await page.evaluate(() => { const G = PenGame, start = G.solo.start; G.solo.start = run => { window.__run = run; return start(run); }; });
  await page.click('#t-tap'); await page.waitForTimeout(300); await page.click('#h-solo'); await page.waitForTimeout(200); await page.click('[data-st=trial]'); await page.click('#trial-go');
  await page.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo', null, { timeout: 60000 });
  await page.evaluate(() => {
    if (true) __dbg.freeze(true);
    window.__tick = (n = 1, input) => { for (let i = 0; i < n; i++) { __dbg.step(1, input); __run.update(1 / 60, PenGame); __dbg.fx(1 / 60); } };
    window.__in = () => { PenGame.player.pos.set(0, 0, 0); __tick(2); PenGame.player.pos.set(-4.4, 0, 2.4); __tick(2); return window.__foe = PenGame.enemy.list[0]; };
    window.__until = (f, n = 900, input) => { let i = 0; for (; i < n && !f(); i++) __tick(1, input && input()); return i; };
    window.__act = a => { if (a === 'raise') __foe.data.next = 'rush'; const y = __foe.data.act === a; if (y) __foe.data.next = null; return y; };
  });
  const ev = (f, a) => page.evaluate(f, a);
  if (mode === 'num') {
    const r = await ev(() => {
      const G = PenGame, P = G.player, R = {}, hit = (a, d = 10) => { const s = { pos: { x: __foe.pos.x + Math.sin(a) * 3, y: 0, z: __foe.pos.z + Math.cos(a) * 3 }, alive: true }; const V = G.THREE.Vector3, h = __foe.hp; __foe.hurt(d, Object.assign(s, { pos: new V(s.pos.x, 0, s.pos.z) }), false, new V(-Math.sin(a) * 3, 0, -Math.cos(a) * 3), null, 1, false, null); return h - __foe.hp; };
      const e = __in(); R.in = !!e && P.pos.z < -4; R.top = G.solo.top;
      __until(() => __act('walk')); __tick(5); R.front = hit(e.yaw); R.back = hit(e.yaw + Math.PI); R.side = hit(e.yaw + Math.PI / 2);
      // 1. よけない：当たる
      __until(() => __act('raise')); const c0 = G.clock, hp = P.hp; __until(() => __act('rush')); R.tell = +(G.clock - c0).toFixed(2); __until(() => __act('stick')); R.hurt = hp - P.hp;
      // 2. よける：横へ動けば当たらない・背中があく
      __until(() => __act('raise')); P.hp = 100; P.pos.set(e.pos.x + Math.sin(e.yaw) * 7, 0, e.pos.z + Math.cos(e.yaw) * 7); __until(() => __act('point') && __foe.data.act === 'point'); __until(() => __act('rush')); P.pos.x += 3.2 * Math.cos(e.yaw); P.pos.z -= 3.2 * Math.sin(e.yaw); const x0 = e.pos.clone();
      __until(() => __act('stick')); R.miss = 100 - P.hp; R.len = +x0.distanceTo(e.pos).toFixed(1); R.sFront = hit(e.yaw); R.sBack = hit(e.yaw + Math.PI); const c1 = G.clock; __until(() => __act('pull')); R.open = +(G.clock - c1).toFixed(2);
      // 3. 壁：奥の壁へ突進させると、ぶつかってはね返る
      __until(() => __act('walk')); e.pos.set(-14, 0, -20); P.hp = 100; P.pos.set(-14, 0, -26.5); __until(() => __act('raise')); __until(() => __act('rush')); P.pos.set(-8, 0, -24); __until(() => __act('stick')); const c2 = G.clock; R.wall = +e.pos.z.toFixed(1); __until(() => __act('pull')); R.wallOpen = +(G.clock - c2).toFixed(2);
      // 5. ぐるぐるあおぎ：くっつくと始まる・離れるか跳べば当たらない
      const nextTo = (d, y = 0) => { P.hp = 100; P.pos.set(e.pos.x + Math.sin(e.yaw + 2.4) * d, y, e.pos.z + Math.cos(e.yaw + 2.4) * d); P.vy = 0; };
      e.pos.set(-14, 0, -16); e.hp = e.max; __until(() => __act('walk')); for (let i = 0; i < 120 && !__act('wind'); i++) { nextTo(2.2); __tick(); } R.sweep = __act('wind'); __until(() => __act('tired')); R.sweepHit = 100 - P.hp;
      __until(() => __act('walk')); for (let i = 0; i < 120 && !__act('wind'); i++) { nextTo(2.2); __tick(); } __until(() => { nextTo(4.6); return __act('tired'); }); R.sweepFar = 100 - P.hp;
      __until(() => __act('walk')); for (let i = 0; i < 120 && !__act('wind'); i++) { nextTo(2.2); __tick(); } __until(() => { nextTo(2.4, 1.4); return __act('tired'); }); R.sweepJump = 100 - P.hp;
      // 6. 箱プレス：止まっていると当たる・落ちる所が決まってから離れると当たらない・落ちたあと背中があく
      const far = () => { P.hp = 100; P.pos.set(-14, 0, -9); P.vy = 0; }, press = f => { __until(() => __act('walk')); e.pos.set(-14, 0, -17); e.data.next = 'press'; __until(() => { far(); return __act('air'); }); let top = 0; __until(() => { f(e); top = Math.max(top, e.pos.y); return __act('land'); }); return top; };
      R.pressTop = +press(() => { if (P.hp === 100) far(); }).toFixed(1); R.pressHit = 100 - P.hp; R.pressAt = [+e.pos.x.toFixed(1), +e.pos.y.toFixed(2), +e.pos.z.toFixed(1)]; __until(() => __act('daze')); R.pressBack = hit(e.yaw + Math.PI);
      let n = 0; press(() => { if (e.pos.y > 5 && ++n > 45) P.pos.set(-9, 0, -6); else if (!n || n < 45) far(); }); R.pressMiss = 100 - P.hp;
      // 7. 箱かくれんぼ：3つの箱・ロックが外れる・はずれは兵・当たりは目を回す
      const box = i => e.data.boxes().find(b => b.data.real === i), tap = b => b.hurt(10, P, false, new G.THREE.Vector3(1, 0, 0), null, 1, false, null);
      __until(() => __act('walk')); far(); e.hp = e.max * .5 - 1; __until(() => __act('hide')); R.boxes = e.data.boxes().length; const c3 = G.clock, r0 = box(true).pos.clone(); R.early = tap(box(false));
      __until(() => { far(); return box(true).iT <= 0 && !box(true).data.hit && G.clock - c3 > 1; }); R.shuffle = +(G.clock - c3).toFixed(1); R.moved = +r0.distanceTo(box(true).pos).toFixed(1); R.slots = [r0.toArray().map(Math.round), ...e.data.boxes().home.map(p => p.toArray().map(v => +v.toFixed(1))), box(true).pos.toArray().map(v => +v.toFixed(1))]; R.gapOk = e.data.boxes().every((b, i, L) => L.every(c => c === b || c.pos.distanceTo(b.pos) > 3));
      const w = box(false); tap(w); __tick(3); R.wrong = [e.data.boxes().length, e.data.mobs.length]; const hp0 = e.hp, at = box(true).pos.clone(); tap(box(true)); __tick(2); R.right = [e.data.act, +(hp0 - e.hp).toFixed(0), +at.distanceTo(e.pos).toFixed(1), e.data.boxes().length];
      // 8. そのあとは2回続く
      __until(() => __act('walk')); far(); e.hp = 100; e.pos.set(-14, 0, -17); e.data.mobs.forEach(m => m.remove()); e.data.mobs.length = 0; const seq = []; __until(() => { P.hp = 100; if (seq[seq.length - 1] !== e.data.act) seq.push(e.data.act); return seq.includes('pull'); }, 1500); R.seq = seq.join(' ');
      // 4. 1分ほうっておいても、体が床や壁にもぐらない
      let low = 0; for (let i = 0; i < 1800; i++) { P.hp = 100; if (i % 240 === 0 || Math.abs(P.pos.x + 14) > 11 || Math.abs(P.pos.z + 16) > 12) { P.pos.set(-14 + 6 * Math.sin(i), 0, -16 + 8 * Math.cos(i * 1.7)); P.vy = 0; } __tick(); if (e.pos.y < -.01 || e.pos.z < -28.1) low++; } R.low = low;
      R.live = e.alive; __until(() => { P.hp = 100; P.pos.set(-14, 0, -9); return __act('walk'); }); for (let i = 0; i < 90; i++) { P.hp = 100; P.pos.set(-14, 0, -9); if (!i) e.damage(999, P); __tick(); } R.dead = !e.alive; R.topEnd = G.solo.top; P.pos.set(0, 0, 0); __tick(3); return R;
    });
    console.log(JSON.stringify(r));
    ok(r.in, '台に乗ると大将の前へワープする', r.top); ok(r.front === 0 && r.back === 10 && r.side === 10, '前からは効かない・うしろと横は当たる', [r.front, r.back, r.side]);
    ok(r.tell > 1 && r.tell < 1.3, '予告は約1.1秒', r.tell); ok(r.hurt > 0, 'よけないと当たる', r.hurt); ok(r.miss === 0, '横へよけると当たらない', r.miss); ok(r.len > 11 && r.len < 16, '走る長さ', r.len);
    ok(r.sFront === 0 && r.sBack === 15 && r.open > 2.2, '盾が刺さっている間は背中が1.5倍（前は効かないまま）', [r.sFront, r.sBack, r.open]); ok(r.wallOpen > 2.9, '壁にぶつかると長くあく', [r.wall, r.wallOpen]);
    ok(r.sweep && r.sweepHit > 0 && r.sweepFar === 0 && r.sweepJump === 0, 'ぐるぐるあおぎ：くっつくと来る・離れるか跳ぶと当たらない', [r.sweepHit, r.sweepFar, r.sweepJump]);
    ok(r.pressTop > 5 && r.pressHit > 0 && r.pressMiss === 0 && r.pressBack === 15, '箱プレス：止まっていると当たる・離れると当たらない・あとで背中があく', [r.pressTop, r.pressHit, r.pressMiss, r.pressBack, r.pressAt]);
    ok(r.boxes === 3 && !r.early && r.gapOk && r.shuffle > 3 && r.shuffle < 6, '箱かくれんぼ：3つの箱が入れかわる', [r.boxes, r.early, r.shuffle, r.moved, r.slots]); ok(r.wrong[0] === 2 && r.wrong[1] === 1, 'はずれ：箱がやぶれて兵が1人', r.wrong); ok(r.right[0] === 'daze' && r.right[1] === 30 && r.right[2] < .5 && !r.right[3], '当たり：30ダメージで目を回す', r.right);
    ok(/rush skid squat air land daze|squat air land point rush/.test(r.seq), '半分からは2回続く', r.seq);
    ok(!r.low && r.live && r.dead && /たおした/.test(r.topEnd), '30秒ほうっておいてもはまらない・倒せる', r.topEnd);
  }
  if (mode === 'long') {
    // 早回しで長く戦わせる（ペンペンは でたらめに歩き、ときどき当てる）：同じ動きのまま止まらない・はまらない
    const r = await ev(() => { const G = PenGame, P = G.player, cnt = {}, bad = [], V = G.THREE.Vector3; let e = __in(), act = '', since = 0, gx = -14, gz = -10, wins = 0;
      for (let i = 0; i < 60 * 60 * 16; i++) {
        if (i % 50 === 0) { const near = Math.random() < .5; gx = near ? e.pos.x + 4 * (Math.random() - .5) : -14 + 15 * (Math.random() - .5); gz = near && e.pos.y < 20 ? e.pos.z + 4 * (Math.random() - .5) : -16 + 20 * (Math.random() - .5); }
        P.hp = 100; const dx = gx - P.pos.x, dz = gz - P.pos.z, L = Math.hypot(dx, dz); if (L > .2) { P.pos.x += dx / L * .09; P.pos.z += dz / L * .09; }
        const T = e.data.act === 'hide' && e.data.boxes().length ? e.data.boxes()[Math.floor(Math.random() * e.data.boxes().length)] : e;
        if (i % 40 === 0 && Math.random() < .4) T.hurt(6, P, false, new V(T.pos.x - P.pos.x, 0, T.pos.z - P.pos.z).setLength(3), null, 1, false, null);
        __tick(); const a = e.data.act; if (a !== act) { cnt[a] = (cnt[a] || 0) + 1; act = a; since = i; } else if (i - since > 60 * 14) { bad.push([a, e.pos.toArray().map(v => +v.toFixed(1)), P.pos.toArray().map(v => +v.toFixed(1)), P.alive, e.hp | 0]); since = i; }
        if (Math.abs(e.pos.x) > 60 || (a !== 'hide' && (e.pos.y < -.1 || e.pos.y > 7))) bad.push(['外', a, e.pos.toArray()]);
        if (!e.alive) { wins++; __tick(90); e = __in(); act = ''; since = i; gx = -14; gz = -10; if (!e) { bad.push(['出ない']); break; } }
      } return { cnt, bad: bad.slice(0, 8), n: bad.length, wins, left: G.enemy.list.length }; });
    console.log(JSON.stringify(r)); ok(!r.n && r.wins > 1, '16分たたかわせても止まらない・外へ出ない', [r.n, r.wins]); ok(['wind', 'rush', 'air', 'hide', 'daze', 'stick'].every(a => r.cnt[a] > 1), '全部の技を使う');
  }
  if (mode === 'strip') {
    const shots = await ev(more => {
      const G = PenGame, T = G.THREE, P = G.player, e = __in(), R = G.renderer, list = [], s0 = R.getSize(new T.Vector2()), pr = R.getPixelRatio(); document.body.setAttribute('data-x', 1);
      const wide = more ? 1.75 : 1; const snap = (name, at0, k = 1) => { const w = 480, h = 420, o = [], Q = at0 || e.pos, D = wide * k; for (const [a, d, y, fov] of [[.62, 8.6, 2.6, 34], [Math.PI / 2, 8.6, 1.7, 34], [Math.PI, 7.4, 3.6, 46]]) { const cam = new T.PerspectiveCamera(fov, w / h, .1, 200), A = e.yaw + a; cam.position.set(Q.x + Math.sin(A) * d * D, y * (more ? 1.7 : 1), Q.z + Math.cos(A) * d * D); cam.lookAt(Q.x, more ? 2 + Q.y * .5 : 1.75, Q.z); R.setPixelRatio(1); R.setSize(w, h, false); R.render(G.scene, cam); o.push(R.domElement.toDataURL('image/jpeg', .9)); } R.setPixelRatio(pr); R.setSize(s0.x, s0.y, false); list.push([name, o]); };
      const at = (act, t, name) => { __until(() => __act(act)); __tick(Math.round(t * 60)); snap(name); };
      if (more) {
        const next = (n, d) => { __until(() => __act('walk')); P.hp = 100; P.pos.set(e.pos.x + Math.sin(e.yaw) * d, 0, e.pos.z + Math.cos(e.yaw) * d); if (n !== 'sweep') e.data.next = n; }, wait = (act, t, name, k) => { __until(() => { if (act === 'wind') P.pos.set(e.pos.x + Math.sin(e.yaw) * 2.6, 0, e.pos.z + Math.cos(e.yaw) * 2.6); P.hp = 100; return e.data.act === act; }); __tick(Math.round(t * 60)); snap(name, 0, k); };
        next('sweep', 2.4); wait('wind', .15, 'あおぎ：引く 0.15秒'); wait('wind', .4, 'あおぎ：ためきる'); wait('spin', .08, '回る 1'); wait('spin', .08, '回る 2'); wait('spin', .1, '回る 3'); wait('tired', .2, 'ふらつく');
        e.pos.set(-14, 0, -20); next('press', 8); wait('squat', .4, '箱プレス：縮む'); wait('air', .2, '飛ぶ'); wait('air', .45, '上で止まる'); wait('air', .5, '落ちる'); wait('land', .05, '着地'); wait('daze', .1, 'ふたが開く'); wait('daze', .9, '前が見えない');
        e.pos.set(-14, 0, -18); __until(() => __act('walk')); P.pos.set(-14, 0, -9); e.hp = e.max * .5 - 1; wait('hideIn', .1, 'かくれんぼ：閉める', 1.5); const c = { x: e.pos.x, y: 0, z: e.pos.z }; __tick(30); snap('左右に箱', c, 1.5); __until(() => __act('hide')); __tick(42); snap('入れかえ', c, 1.5); __until(() => { P.pos.set(-14, 0, -9); return e.data.boxes().every(b => b.iT <= 0); }); __tick(5); snap('えらぶ', c, 1.5);
        const w = e.data.boxes().find(b => !b.data.real); w.hurt(10, P, false, new T.Vector3(1, 0, 0), null, 1, false, null); __tick(14); snap('はずれ：兵', c, 1.5); __tick(20); const q = e.data.boxes().find(b => b.data.real); q.hurt(10, P, false, new T.Vector3(1, 0, 0), null, 1, false, null); __tick(20); snap('当たり：目を回す'); return list;
      }
      at('walk', .5, '歩く'); at('raise', .2, 'ふり上げる 0.2秒'); at('raise', .27, 'ふり上げきる'); at('point', .1, 'ふり下ろす 0.1秒'); at('point', .22, '指す・かがむ'); at('point', .24, '足で床をかく');
      __until(() => __act('rush')); P.pos.x += 5 * Math.cos(e.yaw); P.pos.z -= 5 * Math.sin(e.yaw); __tick(5); snap('走りだし 0.1秒'); __tick(20); snap('突進'); at('skid', .16, '止まりきれない'); at('stick', .06, '盾が刺さる'); at('stick', .5, '背中があく'); at('stick', .2, '引っぱる 1'); at('stick', .55, '引っぱる 2'); at('pull', .14, '引きぬく'); at('pull', .28, 'かぶとを上げる'); at('walk', .4, '構えなおす');
      return list; }, process.argv[3] === 'more');
    shots.forEach(([n, o], i) => o.forEach((u, j) => fs.writeFileSync(`${out}-${i}-${j}.jpg`, Buffer.from(u.split(',')[1], 'base64')))); fs.writeFileSync(out + '.txt', shots.map(s => s[0]).join('\n'));
    execFileSync('python3', [__dirname + '/taisho.py', 'strip']);
  }
  if (mode === 'vid') {
    // ロックして、突進を横へ回避 → うしろから3回切る。キーで動かし、画面をそのまま録る
    await ev(() => { __dbg.freeze(false); PenGame.player.pos.set(-4.4, 0, 2.4); });
    await page.waitForFunction(() => PenGame.enemy.list.length && (window.__foe = PenGame.enemy.list[0])); await page.addStyleTag({ content: '#toast{opacity:1}' });
    await page.waitForFunction(() => Math.hypot(PenGame.player.pos.x - __foe.pos.x, PenGame.player.pos.z - __foe.pos.z) < 14.5, null, { timeout: 60000 }); await page.keyboard.press('KeyL', { delay: 80 });
    const clk = () => ev(() => __dbg.clock), a = Date.now(), k0 = await clk(), act = n => page.waitForFunction(n => __foe.data.act === n, n, { timeout: 15000, polling: 16 }), wait = async s => { const k = await clk(); await page.waitForFunction(v => __dbg.clock > v, k + s, { timeout: 15000, polling: 16 }); };
    if (process.argv[3] === 'more') {
      // 新しい技：あおぎ → 箱プレス → かくれんぼ（はずれ → 当たり）→ 2回続き。goal へキーで歩く
      await ev(() => { const held = new Set(), G = PenGame, P = G.player, key = (c, on) => { if (held.has(c) === on) return; on ? held.add(c) : held.delete(c); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true })); };
        setInterval(() => { const g = window.__goal && __goal(), d = g && { x: g.x - P.pos.x, z: g.z - P.pos.z }, L = d ? Math.hypot(d.x, d.z) : 0; let f = 0, s = 0; if (L > .3) { const v = G.camera.getWorldDirection(new G.THREE.Vector3()), n = Math.hypot(v.x, v.z) || 1; f = (d.x * v.x + d.z * v.z) / n / L; s = (d.z * v.x - d.x * v.z) / n / L; } key('KeyW', f > .38); key('KeyS', f < -.38); key('KeyD', s > .38); key('KeyA', s < -.38); }, 16);
        window.__by = (o, r, a) => () => ({ x: o.pos.x + Math.sin(a == null ? Math.atan2(P.pos.x - o.pos.x, P.pos.z - o.pos.z) : o.yaw + a) * r, z: o.pos.z + Math.cos(a == null ? Math.atan2(P.pos.x - o.pos.x, P.pos.z - o.pos.z) : o.yaw + a) * r }); });
      const roll = () => page.keyboard.press('ShiftLeft', { delay: 60 }), cut = async n => { for (let j = 0; j < n; j++) { await page.keyboard.press('KeyJ', { delay: 50 }); await wait(.3); } };
      const near = (k, d) => page.waitForFunction(([k, d]) => { const o = k ? __foe.data.boxes().find(b => b.data.real === (k === 'real')) : __foe; return !o || Math.hypot(PenGame.player.pos.x - o.pos.x, PenGame.player.pos.z - o.pos.z) < d; }, [k, d], { timeout: 60000, polling: 16 });
      await ev(() => { const P = PenGame.player, e = __foe; P.pos.set(e.pos.x, 0, e.pos.z + 3); __goal = __by(e, 2.2); }); await ev(() => { window.__L = []; setInterval(() => { const a = __foe.data.act, l = __L[__L.length - 1]; if (!l || l[0] !== a) __L.push([a, +__dbg.clock.toFixed(1), +Math.hypot(PenGame.player.pos.x - __foe.pos.x, PenGame.player.pos.z - __foe.pos.z).toFixed(1), PenGame.player.hp | 0, __dbg.gs]); }, 10); }); await act('wind'); await wait(.25); await ev(() => { __goal = __by(__foe, 6); }); await wait(.1); await roll(); await act('tired'); await ev(() => { __goal = __by(__foe, 5); __foe.data.next = 'press'; });
      await act('air'); await wait(.86); await ev(() => { const P = PenGame.player, x = P.pos.x, z = P.pos.z; __goal = () => ({ x: x + 5, z: z + 1 }); }); await roll(); await act('daze').catch(async () => console.log(JSON.stringify(await ev(() => [__L.slice(-14), __foe.alive, PenGame.enemy.list.length, PenGame.player.pos.toArray()])))); await ev(() => { __goal = __by(__foe, 1.9, Math.PI); }); await near(null, 2.5); await cut(3); await ev(() => { __goal = null; __foe.hp = Math.min(__foe.hp, 128); });
      await act('hide'); await page.waitForFunction(() => __foe.data.boxes().every(b => b.iT <= 0), null, { timeout: 60000, polling: 16 }); await ev(() => { __goal = __by(__foe.data.boxes().find(b => !b.data.real), 1.6); }); await near('fake', 2.1); await cut(1); await wait(.4);
      await ev(() => { __goal = __by(__foe.data.boxes().find(b => b.data.real), 1.6); }); await near('real', 2.1); await cut(1); await ev(() => { __goal = __by(__foe, 1.9); }); await cut(4); await ev(() => { __goal = null; });
      await ev(() => { __foe.data.mobs.forEach(m => m.alive && m.damage(99, PenGame.player)); __goal = __by(__foe, 6.5); }); await act('walk'); await page.keyboard.press('KeyL', { delay: 80 }); await page.waitForFunction(() => /point|squat/.test(__foe.data.act), null, { timeout: 60000, polling: 16 });
      await page.waitForFunction(() => /rush|air/.test(__foe.data.act), null, { timeout: 60000, polling: 16 }); await ev(() => { const P = PenGame.player, e = __foe, x = P.pos.x + 5 * Math.cos(e.yaw), z = P.pos.z - 5 * Math.sin(e.yaw); __goal = () => ({ x, z }); }); await roll(); await page.waitForFunction(() => /daze|stick/.test(__foe.data.act), null, { timeout: 60000, polling: 16 }); await wait(.6);
    } else for (let i = 0; i < 2; i++) {
      await act('point'); await wait(.45); await page.keyboard.down('KeyD'); await page.keyboard.press('ShiftLeft', { delay: 60 }); await wait(.35); await page.keyboard.up('KeyD'); await act('stick');
      await page.keyboard.down('KeyW'); await page.waitForFunction(() => Math.hypot(PenGame.player.pos.x - __foe.pos.x, PenGame.player.pos.z - __foe.pos.z) < 2.6 || __foe.data.act !== 'stick', null, { timeout: 60000, polling: 16 }); await page.keyboard.up('KeyW');
      for (let j = 0; j < 4; j++) { await page.keyboard.press('KeyJ', { delay: 50 }); await wait(.3); }
      await act('walk');
    }
    await wait(.6); const z = Date.now(), k1 = await clk(); console.log('時計', (k1 - k0).toFixed(1), '本当の秒', ((z - a) / 1000).toFixed(1), 'のこりHP', await ev(() => [__foe.hp, PenGame.player.hp]));
    const v = await page.video(); await c.close(); const f = await v.path(), sp = (k1 - k0) / ((z - a) / 1000);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String((a - t0) / 1000), '-t', String((z - a) / 1000), '-i', f, '-vf', `setpts=PTS*${sp.toFixed(4)},fps=30`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', out + '.mp4']); fs.rmSync(out + '-vid', { recursive: true });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out + '.mp4', '-vf', 'fps=2,scale=300:-1,tile=8x8', '-frames:v', '1', out + '-frames.png']);
  }
  console.log(errs.join('\n') || 'NO ERRORS', ng ? `NG ${ng}件` : ''); if (ng || errs.length) process.exitCode = 1; await b.close();
})().catch(e => { console.error(e); process.exit(1); });
