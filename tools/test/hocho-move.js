// 塔の番人「けしごむ砲兵長」の戦い（js/solo.js の addHocho・js/trial.js の台「砲兵長」）。
// argv：num（数字で確かめる）・bot（ロボットが戦う。はまらないことを見るだけで、難しさの証拠ではない）・cam（カメラと描く回数）・strip（コマ送りのシート out/hmove-strip.png）・vid（試合の画面の動画 out/hmove.mp4）。何も書かないと num と bot と cam
const { chromium } = require('playwright'), fs = require('fs'), { execFileSync } = require('child_process'), out = __dirname + '/out/hmove';
const only = process.argv.slice(2).find(a => /^(num|bot|cam|strip|vid)$/.test(a)), run = k => only ? only === k : /num|bot|cam/.test(k);
let ng = 0; const ok = (p, l, v = '') => { console.log(p ? 'OK' : 'NG', l, v === '' ? '' : JSON.stringify(v).slice(0, 1200)); if (!p) ng++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), W = 844, H = 390;
  const c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, ...(only === 'vid' ? { recordVideo: { dir: out + '-vid', size: { width: W, height: H } } } : {}) }), born = Date.now(), page = await c.newPage(), errs = [], ev = (f, a) => page.evaluate(f, a);
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (/\[solo\.js\]|\[1人用\]/.test(m.text()) || (m.type() === 'error' && !/Failed to load|fonts/.test(m.text()))) errs.push(m.text()); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' })); await require('./font.js')(page);
  await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 180000 });
  await ev(() => { const G = PenGame, start = G.solo.start; G.solo.start = run => { window.__run = run; return start(run); }; const m = PenGuard.hocho; PenGuard.hocho = (...a) => window.__h = m(...a); });
  await page.click('#t-tap'); await page.waitForTimeout(300); await page.click('#h-solo'); await page.waitForTimeout(200); await page.click('[data-st=trial]'); await page.click('#trial-go');
  await page.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo', null, { timeout: 60000 });
  await ev(() => {
    const D = __dbg, G = PenGame, P = G.player; D.freeze(true);
    window.__tick = (inp, n = 1) => { for (let i = 0; i < n; i++) { D.step(1, inp || {}); __run.update(1 / 60, G); D.fx(1 / 60); } };
    window.__in = () => { P.pos.set(0, 0, 0); P.vy = 0; __tick({}, 2); P.pos.set(12.2, 0, 2.4); __tick({}, 2); P.hp = 100; return window.__e = G.enemy.list.find(e => e.name === 'けしごむ砲兵長' && e.alive); };
    window.__until = (f, n = 900, inp) => { let i = 0; for (; i < n && !f(); i++) __tick(inp && inp()); return i; };
    window.__put = (d, a = Math.PI, y = .04) => { const e = window.__e; P.pos.set(e.pos.x + Math.sin(a) * d, y, e.pos.z + Math.cos(a) * d); P.vy = 0; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); P.yaw = a + Math.PI; P.hp = P.sta = 100; };
    window.__hit = (d = 10) => { const e = window.__e, h = e.hp; e.hurt(d, P, false, new G.THREE.Vector3(0, 0, -1), null, 1, false, null); return +(h - e.hp).toFixed(1); };
    // ロボット：青い玉は打ち返す・黒い玉は横へ回避・近づきすぎない・目を回したら なぐる。mash はずっと近くで なぐるだけ
    window.__brain = mode => { const e = window.__e, d = e.data, dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, L = Math.hypot(dx, dz), to = { x: dx / L, z: dz / L }; let bt = window.__bt = (window.__bt || 0) + 1;
      const press = on => on ? (bt % 14 === 0 ? { attack: true } : bt % 14 === 2 ? { attackUp: true } : {}) : {}, near = d.balls.filter(m => !m.by && m.t > .1).map(m => { const x = P.pos.x - m.pos.x, z = P.pos.z - m.pos.z; return { m, s: x * m.fx + z * m.fz, o: Math.abs(x * m.fz - z * m.fx) }; }).filter(q => q.s > -.3 && q.o < 1.3).sort((a, b) => a.s - b.s)[0];
      if (mode !== 'mash') { if (near && near.s < (near.m.iron ? 3 : 3.6)) return near.m.iron ? (P.state === 'idle' || P.state === 'move' ? { dodge: true, move: { x: -near.m.fz, z: near.m.fx } } : { move: { x: -near.m.fz, z: near.m.fx } }) : P.state === 'attack' ? {} : (P.yaw = Math.atan2(-near.m.fx, -near.m.fz), window.__sw = !window.__sw) ? { attack: true } : { attackUp: true };
        if (/squat|air/.test(d.act) && L < 5) return { move: { x: -to.x, z: -to.z }, dash: true }; if (d.act !== 'daze') return L < 6 ? { move: { x: -to.x, z: -to.z } } : L > 9 ? { move: to } : {}; }
      return L > 2 ? { move: to, dash: true } : press(true); };
  });
  if (run('num')) {
    const r = await ev(() => {
      const G = PenGame, P = G.player, R = {}, e = __in(), D = e.data, act = a => __until(() => { if (window.__hold !== undefined) __put(__hold); return D.act === a; }), next = (k, d = 7) => { window.__hold = d; D.clear(); if (k !== 'spill') e.hp = e.max; D.go('walk', .05); D.next = k; }; let c0;
      R.top = G.solo.top; R.at = [+(e.pos.z - P.pos.z).toFixed(1), P.pos.y];
      // うつ：予告の長さ・よけないと当たる・横へ動けば当たらない・うしろの柵で割れる
      act('walk'); R.soft = __hit(); next('shot'); act('load'); c0 = G.clock; act('fire'); R.tell = +(G.clock - c0).toFixed(2); const m0 = D.balls[0], lane = () => { const x = P.pos.x - m0.pos.x, z = P.pos.z - m0.pos.z; return Math.abs(x * m0.fz - z * m0.fx); }; R.line = +lane().toFixed(2);
      window.__hold = undefined; __until(() => !D.balls.length); R.hurt = +(100 - P.hp).toFixed(0);
      next('shot'); act('aim'); act('fire'); window.__hold = undefined; { const m = D.balls[0], x = P.pos.x, z = P.pos.z; P.hp = 100; __until(() => { P.pos.x = x + m.fz * 1.7; P.pos.z = z - m.fx * 1.7; return !D.balls.length; }); R.miss = 100 - P.hp; }
      // 跳びこえる：玉が近づいたら1回
      R.jump = [3, 3.6, 4.2].map(d => { next('shot', 8); act('fire'); window.__hold = undefined; const m = D.balls[0]; P.hp = 100; let j = 0; __until(() => { return !D.balls.length; }, 300, () => m.pos.distanceTo(P.pos) < d && !j ? (j = 1, { jump: true }) : {}); return 100 - P.hp; });
      // 打ち返す：武器の種類ごとに、玉との距離を変えて1回ふる
      const kit = w => ({ weapon: w, sub: null, head: null, body: null });
      for (const L of [0, 1]) { __dbg.setLock(L ? e : null); R[L ? 'lockArms' : 'arms'] = ['iron_sword', 'heavy_blade', 'twin_fang', 'blue_blaster', 'blue_sniper', 'iron_knuckle'].map(w => { P.refit(kit(w)); return [w, [2.4, 3, 3.6, 4.2, 5, 6, 7, 8].map(d => { next('shot', 10); D.run.back = D.run.hit = 0; act('fire'); window.__hold = undefined; const m = D.balls[0]; __until(() => m.dead || m.pos.distanceTo(P.pos) < d); if (!L) P.yaw = Math.atan2(-m.fx, -m.fz); __tick({ attack: true }); __tick({ attackUp: true }); __until(() => !D.balls.length, 240); return D.run.back && !D.run.hit ? 1 : 0; }).join('')]; }); } __dbg.setLock(null); P.refit(kit('iron_sword'));
      // 打ち返した玉が当たる → 目を回す
      e.hp = e.max; next('shot', 8); act('fire'); { const m = D.balls[0]; __until(() => m.pos.distanceTo(P.pos) < 3.2); const h = e.hp; m.foe.hurt(5, P, false, new G.THREE.Vector3(0, 0, -1), null, 1, false, null); R.by = !!m.by; act('daze'); R.bonk = +(h - e.hp).toFixed(0); __tick({}, 10); R.dazeHit = __hit(); c0 = G.clock; act('walk'); R.daze = +(G.clock - c0).toFixed(1); }
      // 鉄の玉：たたいても もどらない・回避でぬける
      const iron = f => { e.hp = e.max; next('shot', 8); act('fire'); window.__hold = undefined; D.clear(); D.run.back = 0; P.hp = 100; const m = D.throwBall(3, e.pos.x, .7, e.pos.z - 2, Math.PI, 11); P.pos.x = m.pos.x; f(m); return [D.run.back, +(100 - P.hp).toFixed(0)]; };
      R.iron = iron(m => { __until(() => m.pos.distanceTo(P.pos) < 3.6); m.foe.hurt(5, P, false, new G.THREE.Vector3(0, 0, -1), null, 1, false, null); __until(() => !D.balls.length); });
      R.ironDodge = iron(m => { __until(() => m.pos.distanceTo(P.pos) < 3); __tick({ dodge: true, move: { x: 1, z: 0 } }); __until(() => !D.balls.length); }); R.ironGuard = iron(m => { __until(() => m.pos.distanceTo(P.pos) < 6); __until(() => !D.balls.length, 300, () => ({ guard: true })); });
      // 打ち返した玉は、鉄の玉に当たると 自分だけ割れる
      D.clear(); D.go('daze', 9); { const a = D.throwBall(3, e.pos.x, .7, e.pos.z - 3, Math.PI, 1), c = D.throwBall(0, e.pos.x, .7, e.pos.z - 9, 0, 12); c.by = P; __put(5, 0); __until(() => c.dead); R.clash = [c.dead, a.dead || 'のこる', D.run.iron]; } D.clear();
      // どすん：くっつくと来る・止まっていると当たる・離れるか跳べば当たらない
      const press = f => { D.clear(); D.go('walk', 3); e.hp = e.max; window.__hold = undefined; const n = __until(() => { __put(2); return D.act === 'squat'; }); P.hp = 100; D.run.hit = 0; __until(() => { f(); return D.act === 'land'; }, 200); __tick({}, 2); return [n, D.run.hit]; };
      R.press = press(() => { if (!D.run.hit) __put(2); }); R.pressFar = press(() => __put(4.4)); let hop = 0; R.pressJump = press(() => { __put(2, Math.PI, D.act === 'air' ? 1.5 : .04); }); R.pressRun = (() => { D.clear(); D.go('walk', 3); __until(() => { __put(1.8); return D.act === 'squat'; }); D.run.hit = 0; __until(() => D.act === 'land', 200, () => ({ move: { x: 0, z: -1 } })); __tick({}, 2); return D.run.hit; })();
      // 半分から：ばらまく（5つ・まん中は鉄・柵で1回はねる・やがて消える）→ 2発つづける・鉄がまざる
      e.hp = e.max * .5 - 1; D.go('walk', .1); __put(7); window.__hold = 7; act('dump'); c0 = G.clock; act('pour'); R.spillTell = +(G.clock - c0).toFixed(2); act('walk'); R.spill = [D.balls.length, D.balls.filter(m => m.iron).length]; window.__hold = undefined; c0 = G.clock; __until(() => { __put(4.6, 0); return !D.balls.length; }, 600); R.spillEnd = +(G.clock - c0).toFixed(1);
      const seq = [], kinds = []; let last = ''; for (let i = 0; i < 60 * 45; i++) { __put(8, Math.PI + .4 * Math.sin(i / 200)); __tick(); if (D.act !== last) { last = D.act; seq.push(last); if (last === 'aim') kinds.push(D.kind); } if (!isFinite(e.pos.x + e.pos.y)) { R.nan = true; break; } } R.seq = seq.join(' '); R.kinds = kinds.join(''); R.stay = [+(e.pos.x - 26).toFixed(1), +(e.pos.z + 15).toFixed(1), +e.pos.y.toFixed(2)];
      R.list = G.enemy.list.length; D.throwBall(0, 26, 2, -16, 0, 6); e.damage(999, P); __tick({}, 3); R.dead = [!e.alive, D.balls.length, G.enemy.list.filter(q => q.alive).length]; __tick({}, 90); P.pos.set(0, 0, 0); __tick({}, 5); R.gone = [G.enemy.list.length, G.solo.root.children.filter(q => /marble|warning|hocho-mark/.test(q.name) && q.visible && q.parent === G.solo.root).filter(q => q.name !== 'marble-run').map(q => q.name)]; return R;
    });
    console.log(JSON.stringify(r));
    ok(/ビー玉/.test(r.top) && r.at[0] > 9, '台に乗ると番人の前へ', [r.top, r.at]); ok(r.soft === 5, 'ふだんは半分しか効かない', r.soft); ok(r.tell > 1.4 && r.tell < 1.8, '予告（つめる＋ねらう）', r.tell); ok(r.line < .5, '玉の道が自分を通る', r.line);
    ok(r.hurt > 0 && !r.miss, 'よけないと当たる・横へよけると当たらない', [r.hurt, r.miss]); ok(r.jump.some(v => !v), '跳びこえられる', r.jump); ok(r.arms.every(a => /1/.test(a[1])), 'どの武器でも打ち返せる', r.arms); ok(r.lockArms.every(a => /1/.test(a[1])), 'ロックしていても打ち返せる', r.lockArms);
    ok(r.by && r.bonk === 24 && r.dazeHit === 15 && r.daze > 2.5, '打ち返した玉が当たると目を回す・その間は1.5倍', [r.bonk, r.dazeHit, r.daze]); ok(!r.iron[0] && r.iron[1] > 0, '鉄の玉は打ち返せない', r.iron); ok(!r.ironDodge[1], '鉄の玉は回避でぬけられる', r.ironDodge); ok(r.clash[0] === 'smash' && r.clash[1] === 'のこる', '鉄の玉に当たると 打ち返した玉だけ割れる', r.clash);
    ok(r.press[1] === 1 && !r.pressFar[1] && !r.pressJump[1] && !r.pressRun, 'どすん：くっつくと来る・離れるか跳べば当たらない・見てから歩いて逃げられる', [r.press, r.pressFar, r.pressJump, r.pressRun]);
    ok(r.spill[0] === 5 && r.spill[1] === 1 && r.spillTell > .8 && r.spillEnd < 5, 'ばらまく：5つ・鉄は1つ・やがて消える', [r.spill, r.spillTell, r.spillEnd]); ok(/fire load aim fire walk/.test(r.seq) && /3/.test(r.kinds) && /[012]/.test(r.kinds) && !r.nan, '半分からは2発つづけて・鉄がまざる', [r.kinds, r.seq.slice(0, 260)]); ok(Math.abs(r.stay[0]) < 3 && Math.abs(r.stay[1]) < 4 && Math.abs(r.stay[2]) < .1, 'まん中から大きく離れない', r.stay);
    ok(r.dead[0] && !r.dead[1] && !r.dead[2] && !r.gone[0] && !r.gone[1].length, 'たおすと玉も消える・離れると片づく', [r.dead, r.gone]);
  }
  if (run('bot')) for (const mode of ['good', 'mash']) {
    const r = await ev(mode => { const G = PenGame, P = G.player, e = __in(), D = e.data, c0 = G.clock; window.__bt = 0; let lost = 0, dmg = 0, last = 100, half = 0; const n = __until(() => { if (P.hp < last) { lost += last - P.hp; } if (P.hp < 40) P.hp = 100; last = P.hp; if (!half && e.hp < e.max / 2) half = +(G.clock - c0).toFixed(1); return !e.alive; }, 60 * 150, () => __brain(mode)); const o = { mode, dead: !e.alive, time: +(G.clock - c0).toFixed(1), half, lost: +lost.toFixed(0), run: { ...D.run } }; P.pos.set(0, 0, 0); P.hp = 100; __tick({}, 5); return o; }, mode);
    console.log('  ', JSON.stringify(r)); ok(r.dead, 'ロボットがたおせる（' + mode + '）', r.time);
  }
  if (run('cam')) {
    const r = await ev(() => { const G = PenGame, P = G.player, e = __in(), D = e.data, c = G.camera, T = G.THREE, v = new T.Vector3(); let n = 0, off = 0, jump = 0, calls = 0, tri = 0, prev = null, near = 9; window.__bt = 0; const seenBall = [0, 0];
      __dbg.setCamYaw(0); __dbg.setLock(e); for (let i = 0; i < 60 * 40 && e.alive; i++) { __tick(__brain('good')); P.hp = 100; if (i === 900) e.hp = Math.min(e.hp, 95); __dbg.camTick(1); n++; const y = Math.atan2(c.matrixWorld.elements[8], c.matrixWorld.elements[10]); if (prev !== null && Math.abs(Math.atan2(Math.sin(y - prev), Math.cos(y - prev))) > .16) { jump++; (window.__jl = window.__jl || []).push([i, D.act, +e.pos.distanceTo(P.pos).toFixed(1), P.state, +(y - prev).toFixed(2)]); } prev = y; v.copy(e.pos).setY(e.pos.y + 1.6).project(c); if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || v.z > 1) off++; near = Math.min(near, c.position.distanceTo(P.pos));
        for (const m of D.balls) if (!m.by && m.pos.distanceTo(P.pos) < 8) { v.copy(m.pos).project(c); seenBall[Math.abs(v.x) < 1 && Math.abs(v.y) < 1 ? 0 : 1]++; } if (i % 40 === 0) { const R = G.renderer; R.info.autoReset = false; R.info.reset(); R.render(G.scene, c); R.info.autoReset = true; calls = Math.max(calls, R.info.render.calls); tri = Math.max(tri, R.info.render.triangles); } }
      P.pos.set(0, 0, 0); __tick({}, 5); return { jl: window.__jl, n, off: +(off / n * 100).toFixed(1), jump, near: +near.toFixed(2), calls, tri, seenBall }; });
    console.log('  ', JSON.stringify(r)); ok(r.off < 8, 'ロック中、番人が画面に入っている', r.off + '% 外'); ok(r.jump === 0, 'カメラが急に回らない', r.jump); ok(r.calls < 450 && r.tri < 150000, '描く回数・三角形', [r.calls, r.tri]);
  }
  if (only === 'strip') {
    await ev(() => { const G = PenGame; window.__shot = (n, a, high, up, out = 0) => { const r = G.renderer, T = G.THREE, e = window.__e, s = r.getSize(new T.Vector2()), pr = r.getPixelRatio(), cam = new T.PerspectiveCamera(30, 1, .1, 90), d = high / 2 / Math.tan(15 * Math.PI / 180), fog = G.scene.fog, x = e.pos.x + out * Math.sin(e.yaw), z = e.pos.z + out * Math.cos(e.yaw); cam.position.set(x + d * Math.sin(a), up + d * .2, z + d * Math.cos(a)); cam.lookAt(x, up, z); G.scene.fog = null; r.setPixelRatio(1); r.setSize(n, n, false); r.render(G.scene, cam); const u = r.domElement.toDataURL(); G.scene.fog = fog; r.setPixelRatio(pr); r.setSize(s.x, s.y, false); return u; }; });
    const rows = [['shot', 7, 'load', 16, .13, 5.6], ['press', 2, 'squat', 14, .11, 6], ['spill', 7, 'dump', 14, .13, 7], ['daze', 8, 'daze', 12, .13, 5.6]];
    for (const [k, d, act, n, gap, high] of rows) {
      await ev(([k, d, act]) => { const e = __in(), D = e.data; __until(() => D.act === 'walk'); D.go('walk', .05); if (k === 'daze') { __put(d); __tick({}, 2); const m = D.throwBall(0, e.pos.x, .7, e.pos.z - 5, 0, 17); m.by = PenGame.player; m.fx = 0; m.fz = 1; } else D.next = k; __until(() => { __put(d); return D.act === act; }); window.__va = e.yaw - .75; }, [k, d, act]);
      for (let i = 0; i < n; i++) { const u = await ev(([d, gap, high]) => { const u = __shot(300, __va, high, 1.7, .8); for (let j = 0; j < Math.round(gap * 60); j++) { __put(d); __tick(); } return u; }, [d, gap, high]); fs.writeFileSync(`${out}-${k}-${String(i).padStart(2, '0')}.png`, Buffer.from(u.split(',')[1], 'base64')); }
    }
    execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw, ImageFont
F=ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf',26); R=${JSON.stringify(rows.map(r => [r[0], r[3]]))}; L={'shot':'うつ','press':'どすん','spill':'ばらまく','daze':'目を回す'}; h=sum(40+300*((n+7)//8) for _,n in R); s=Image.new('RGB',(2400,h),(244,239,226)); d=ImageDraw.Draw(s); y=0
for k,n in R:
    d.text((8,y+6),L[k],fill=(40,34,52),font=F); y+=40
    for i in range(n): s.paste(Image.open('${out}-%s-%02d.png'%(k,i)).convert('RGB'),((i%8)*300,y+(i//8)*300))
    y+=300*((n+7)//8)
s.resize((1600,h*2//3)).save('${out}-strip.png')`]);
  }
  if (only === 'vid') {
    await page.addStyleTag({ content: '#toast{z-index:5}' }); await ev(() => { const e = __in(); __dbg.setCamYaw(0); __dbg.setLock(e); __dbg.camTick(90); window.__bt = 0; PenGame.renderer.render(PenGame.scene, PenGame.camera); }); await page.waitForTimeout(300); const t0 = (Date.now() - born) / 1000;
    const r = await ev(() => new Promise(done => { const e = window.__e, P = PenGame.player, c0 = PenGame.clock; let last = performance.now(), acc = 0, end = 0, cut = 0, tt = 0; const te = document.querySelector('#toast'); new MutationObserver(() => { tt = PenGame.clock; }).observe(te, { childList: true, characterData: true, subtree: true }); const step = now => { acc += Math.min(.1, (now - last) / 1000); last = now; while (acc > 1 / 60) { acc -= 1 / 60; __tick(end ? {} : __brain('good')); P.hp = Math.max(P.hp, 50); __dbg.camTick(1); if (!cut && PenGame.clock - c0 > 11) { cut = 1; e.hp = Math.min(e.hp, e.max * .49); } if (!e.alive && !end) end = PenGame.clock; } if (PenGame.clock - tt > 2.2) te.style.opacity = 0; PenGame.renderer.render(PenGame.scene, PenGame.camera); (end && PenGame.clock - end > 1.5) || PenGame.clock - c0 > 34 ? done([+(PenGame.clock - c0).toFixed(1), { ...e.data.run }]) : requestAnimationFrame(step); }; requestAnimationFrame(step); }));
    const t1 = (Date.now() - born) / 1000; console.log('  時計', r[0], '本当の秒', +(t1 - t0).toFixed(1), JSON.stringify(r[1])); await c.close(); const f = fs.readdirSync(out + '-vid').map(n => out + '-vid/' + n).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t0), '-i', f, '-t', String(t1 - t0), '-vf', `setpts=PTS*${(r[0] / (t1 - t0)).toFixed(3)}`, '-r', '30', '-pix_fmt', 'yuv420p', '-crf', '24', out + '.mp4']);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out + '.mp4', '-vf', 'fps=1,scale=320:-1,tile=6x6', '-frames:v', '1', out + '-frames.png']);
  }
  console.log(errs.length ? errs.slice(0, 5).join('\n') : 'NO ERRORS', ng || errs.length ? 'NG ' + (ng + errs.length) : '全部合格'); if (ng || errs.length) process.exitCode = 1; await b.close();
})().catch(e => { console.error(e); process.exit(1); });
