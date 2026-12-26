// 仕事5。門の手前までだけ移動を省き、鍵、門、ムービー、戦いは本物の回で確かめる。
const { chromium } = require('playwright');
const fs = require('fs');
const out = __dirname + '/out/solo-boss-';

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' || m.text().includes('[solo.js]')) errors.push(m.text()); });
    const ok = (pass, label, value = '') => {
      console.log(pass ? 'OK' : 'NG', label, JSON.stringify(value));
      if (!pass) process.exitCode = 1;
    };
    const ev = (fn, arg) => page.evaluate(fn, arg);
    const wait = fn => page.waitForFunction(fn, null, { timeout: 180000 });
    const save = (file, url) => fs.writeFileSync(out + file + '.png', Buffer.from(url.split(',')[1], 'base64'));
    await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript',
      path: __dirname + '/.cache/three.min.js' }));
    await require('./font.js')(page);
    await page.addInitScript(() => localStorage.getItem('penpen-save') || localStorage.setItem('penpen-save', JSON.stringify({ eq: { head: 'none', body: 'none', weapon: 'burning_sword', sub: 'none' } })));   // 装備なしで測る（装備の効果と形の細かさが混ざらないように）
    await page.goto('http://localhost:8765/index.html?mock');
    await wait(() => window.__dbg && __dbg.gs === 'title');
    await page.click('#t-tap'); await page.click('#h-solo'); await page.waitForSelector('#solo-go');
    await ev(() => {
      const G = PenGame, start = G.solo.start, E = G.enemy;
      __dbg.freeze(true);
      window.__soloSeed = 3080;
      G.solo.start = run => {
        window.__run = run;
        run.spawn = { x: 50.4, y: 0, z: 86, yaw: Math.PI / 2 };
        return start(run);
      };
      window.__step = (n = 1, input) => {
        __dbg.step(n, input);
        __run.update(n / 60, G);
        __dbg.fx(n / 60);
      };
      window.__enter = () => {
        if (G.solo.running) G.solo.end('quit');
        document.querySelector('#solo-go').click();
        for (const e of E.list) e.damage(100);
        __step(121);
        G.player.pos.set(-39, 43.3, 68); // 鍵に上から触れる
        __step();
        if (!document.querySelector('#solo-key')) throw new Error('鍵が取れない');
        G.player.pos.set(50.4, 0, 86);
        __step(); __step(65);
        for (let i = 0; i < 200 && !G.cine.active; i++) __step(1, { move: { x: .95, z: -.3 } });
        if (!G.cine.active) throw new Error('門を通れない ' + G.player.pos.toArray() + G.solo.top);
        window.__t0 = __dbg.clock;
      };
      window.__object = name => G.solo.root.getObjectByName(name);
      window.__check = () => {
        const e = G.boss.enemy;
        return !!e && e === E.list[0] && E.list.length === 1 && e.name === 'おもちゃ箱キング' &&
          e.weight === 50 && e.armor && !e.bar && !e.pose && !e.tag && !G.cine.active &&
          __object('king-wall').visible && __object('rug-door').visible &&
          document.querySelector('#boss .bm')?.style.left === '50%' && document.body.hasAttribute('data-boss');
      };
      window.__fight = (distance = 4, half = false) => {
        __enter();
        document.querySelector('#cine-skip').click();
        const e = G.boss.enemy;
        window.__origin = e.pos.clone();
        G.player.pos.set(e.pos.x - distance, 0, e.pos.z);
        if (half) e.damage(e.max / 2 + 1, G.player);
        __tells.length = __hits.length = __shots.length = 0;
        return e;
      };
      window.__until = (fn, max = 600) => {
        for (let i = 0; i < max; i++) {
          if (fn()) return i;
          __step();
        }
        throw new Error('時間切れ ' + fn.toString() + ' ' + JSON.stringify(G.boss.enemy?.data));
      };
      // 予告と命中は実際に窓口が呼ばれた時刻を記録する。
      window.__tells = []; window.__hits = []; window.__shots = [];
      const { tell, area, strike, shot } = E;
      E.tell = (...args) => { __tells.push(__dbg.clock); return tell(...args); };
      E.area = (...args) => { const n = area(...args); __hits.push([__dbg.clock, n]); return n; };
      E.strike = (...args) => { const n = strike(...args); if (n) __hits.push([__dbg.clock, n]); return n; };
      E.shot = (...args) => { const s = shot(...args); __shots.push([__dbg.clock, s.grav, s.vel.y]); return s; };
      window.__picture = (x, y, z, tx, ty, tz, fov = 53) => {
        const { renderer, scene, THREE } = G, c = new THREE.PerspectiveCamera(fov, 1.8, .1, 200);
        // 構図はキングの登場位置からの相対座標。
        c.position.set(-x, y, -z).add(__origin); c.lookAt(__origin.x - tx, ty, __origin.z - tz);
        const { width, height } = renderer.domElement;
        renderer.setSize(1296, 720, false);
        const info = renderer.info;
        info.autoReset = false; info.reset(); renderer.render(scene, c); info.autoReset = true;
        const { calls, triangles } = info.render;
        const image = renderer.domElement.toDataURL();
        renderer.setSize(width, height, false);
        return { image, calls, triangles };
      };
    });
    const skip = await ev(() => {
      const e = __fight(10);
      __step(); __dbg.cam(.7);
      let meshes = 0, triangles = 0;
      e.mesh.traverse(m => {
        if (!m.isMesh) return;
        meshes++;
        triangles += (m.geometry.index || m.geometry.attributes.position).count / 3;
      });
      const { min, max } = new PenGame.THREE.Box3().setFromObject(e.mesh);
      const eye = e.mesh.getObjectByName('face').localToWorld(new PenGame.THREE.Vector3(.68, .09, 1.67)).y;
      return { ok: __check(), meshes, triangles, eye, height: max.y - min.y, hp: e.hp, r: e.r, h: e.h };
    });
    ok(skip.ok && skip.hp === 2700 && skip.r === 3 && Math.abs(skip.h - skip.height) < .3 && skip.eye >= 7.9 && skip.eye < 9 && skip.height >= 9.5 && skip.height < 11 &&
      skip.meshes <= 40 && skip.triangles <= 8000, 'スキップ・キングの大きさと部品（輪郭こみ）・棒・壁・門', skip);
    save('side', await ev(() => __picture(6.6, 5.3, -12, 3.7, 5, 0, 61).image));
    for (const [name, x, z] of [['front', 13, 0], ['back', -13, 0]]) {
      save(name, await ev(([x,z]) => __picture(x, 6, z, 0, 5, 0, 50).image, [x,z]));
    }
    const walls = await ev(() => {
      const e = PenGame.boss.enemy, p = PenGame.player.pos;
      e.stun = 120;
      const distances = [];
      // 門の中央と、36枚全部のつなぎ目。歩き、さらにジャンプして押し続ける。
      for (let i = -1; i < 36; i++) {
        const a = i < 0 ? 0 : (i + .5) * Math.PI / 18;
        const move = { x: Math.cos(a), z: Math.sin(a) };
        p.set(71 + 10 * move.x, 0, 80 + 10 * move.z);
        __step(55, { move }); __step(100, { move, jump: true });
        distances.push(Math.hypot(p.x - 71, p.z - 80));
      }
      return [Math.min(...distances), Math.max(...distances)];
    });
    ok(walls[0] >= 13.49 && walls[1] <= 13.57, '門と全36か所で光の壁を跳び越せない', walls);

    const slams = await ev(() => ['hit', 'guard', 'dodge', 'jump', 'side'].map(action => {
      const G = PenGame, e = __fight(), P = G.player;
      __until(() => e.data.phase === 'tell');
      const warn = __object('king-target').visible && e.data.move === 'slam';
      const x = e.mesh.getObjectByName('hammer').position.y;
      __step(30, { move: { x: 0, z: action === 'side' ? 1 : 0 } });
      const raised = e.mesh.getObjectByName('hammer').position.y > x + 1;
      for (let i = 1; i <= 30; i++) __step(1, { guard: action === 'guard', dodge: action === 'dodge' && i === 29,
        jump: action === 'jump' && i === 7, move: { x: 0, z: action === 'side' ? 1 : 0 } });
      const shock = __object('king-shock').visible && !__object('king-target').visible;
      const r = { action, warn, raised, shock, hp: P.hp, sta: P.sta, inv: P.iT, delay: __hits[0]?.[0] - __tells[0] };
      r.rest = __until(() => e.data.phase === 'walk') / 60;
      return r;
    }));
    // 直撃したときだけ本体が約0.1秒、当てた側も止める。
    ok(slams.every(a => a.warn && a.raised && a.shock && Math.abs(a.delay - 1) < .02 && Math.abs(a.rest - (a.action === 'hit' ? 1.6 : 1.5)) < .02) &&
      slams[0].hp === 85 && slams.slice(1).every(a => a.hp === 100) && slams[1].sta < 100 && slams[2].inv > 0,
      'ピコハンの予告、たたきつけ、すき。盾・回避の無敵・ジャンプ・横へ歩く', slams);

    const rush = await ev(() => ['hit', 'guard', 'side'].map(action => {
      const e = __fight(10), P = PenGame.player;
      __until(() => e.data.phase === 'tell');
      const warn = __object('king-line').visible && e.data.move === 'rush', angle = e.yaw;
      __step(60, { move: { x: 0, z: action === 'side' ? 1 : 0 } });
      const charge = e.data.phase === 'charge' && !__object('king-line').visible;
      let straight = true, wall = false, max = 0;
      for (let i = 0; i < 140 && e.data.phase === 'charge'; i++) {
        __step(1, { guard: action === 'guard' });
        if (e.yaw !== angle) straight = false;
        if (e.wall) wall = true;
        max = Math.max(max, Math.hypot(P.pos.x - 71, P.pos.z - 80));
      }
      return { warn, charge, straight, wall, max, rest: e.data.phase === 'rest', hp: P.hp, hits: __hits.length };
    }));
    ok(rush.every(r => r.warn && r.charge && r.straight && r.rest && r.max < 13.56) &&
      rush[2].wall && rush[0].hp === 86 && rush[0].hits === 1 && rush[1].hp === 100 && rush[2].hp === 100,
      '突進の予告と方向固定、命中、盾、横よけ、壁で止まる', rush);
    const toss = await ev(() => {
      const G = PenGame, e = __fight(), P = G.player;
      __until(() => e.data.phase === 'tell' && e.data.move === 'toss');
      const hp = P.hp, first = __tells.length;
      const targets = () => G.solo.root.children.flatMap(m => m.children.filter(t => t.name === 'toy-target' && t.visible));
      const marks = targets().length;
      __until(() => __dbg.foeShots.length > 0);
      __step(26);
      const view = __picture(11, 7, 8, 2, 5, 0, 56);
      let peak = 0, both = true;
      for (let i = 0; i < 300 && e.data.phase !== 'rest'; i++) {
        peak = Math.max(peak, __dbg.foeShots.length);
        both &&= targets().length >= __dbg.foeShots.length;
        __step();
      }
      return { ...view, hp: hp - P.hp, shots: __shots, marks, peak, both, left: targets().length,
        delay: __shots[0][0] - __tells[first - 1], tells: __tells.length - first + 1 };
    });
    save('toss', toss.image); delete toss.image;
    ok(toss.hp > 0 && toss.marks === 2 && toss.peak === 2 && toss.left === 0 && toss.both && toss.tells === 2 &&
      Math.abs(toss.delay - .8) < .02 && toss.shots.length === 4 && toss.shots.every(([,g,y]) => g > 0 && y > 0),
      'ばらまきの予告と赤い輪、山なり、命中、同時2個まで', toss);
    ok(toss.calls > 0 && toss.calls <= 450 && toss.triangles > 0 && toss.triangles <= 150000,
      'キング・壁・弾2個・影こみの描画', [toss.calls, toss.triangles]);

    const triple = await ev(() => {
      const G = PenGame, e = __fight(4, true), core = __object('king-core');
      const damage = () => { const hp = e.hp; e.damage(5, G.player); return hp - e.hp; };
      const before = damage();
      __until(() => core.visible);
      const during = damage(), at = e.pos.clone(), hammer = __object('hammer').position.y;
      __step(20);
      const view = __picture(11.1, 6.1, 8, 1.6, 4.1, 0, 63);
      const duration = (20 + __until(() => !core.visible)) / 60;
      return { image: view.image, before, during, after: damage(), duration, hammer, moved: at.distanceTo(e.pos),
        times: __hits.map(([t], i) => t - __tells[i]), tells: __tells.length, damage: 100 - G.player.hp };
    });
    save('core', triple.image); delete triple.image;
    ok(triple.tells === 3 && triple.times.length === 3 && triple.times.every(t => Math.abs(t - .8) < .02) &&
      triple.damage > 0 && triple.hammer < 1.8 && triple.moved < .01 && triple.before === 5 && triple.during === 10 &&
      triple.after === 5 && Math.abs(triple.duration - 4) < .02, '3連打は毎回予告、3回目だけ4秒止まりダメージ2倍', triple);

    // 片手剣の通常攻撃を絶えず入力したときの基準値。動かない相手、弱点なし。
    const sword = await ev(() => {
      const G = PenGame, e = __fight(3.7);
      G.player.setWeapon('iron_sword', true);
      e.stun = 300;
      const t = __dbg.clock;
      let hits = 0;
      for (let i = 0; i < 60 * 240 && e.alive; i++) {
        const hp = e.hp;
        __dbg.step(1, { attack: true, move: { x: 1, z: 0 } });
        if (e.hp < hp) hits++;
        if (i % 6 === 0) __dbg.fx(.1);
      }
      return { time: +(__dbg.clock - t).toFixed(2), hits, hp: e.hp };
    });
    ok(sword.hits > 0 && sword.hp === 0 && sword.time >= 120 && sword.time <= 180, '片手剣で足もとを叩き続けて倒す秒数（移動・反撃・弱点なし）', sword);

    // ムービー、HUD、倒した後の時間は本体の試合の時計で見る。
    const length = await ev(() => {
      __enter();
      __dbg.freeze(false);
      return PenGame.cine.left;
    });
    ok(length >= 4 && length <= 6, '紹介ムービーの長さ', length);
    await wait(() => {
      const title = document.querySelector('#cine-t');
      if (!PenGame.cine.active || PenGame.cine.left > 2.35 || !title.classList.contains('on')) return false;
      __dbg.freeze(true);
      for (const a of title.getAnimations()) { a.pause(); a.currentTime = 1000; }
      return true;
    });
    ok(await ev(() => document.querySelector('#cine-t b').textContent === 'おもちゃ箱キング' &&
      !PenGame.boss.enemy && !__object('king-wall').visible && !__object('rug-door').visible), '紹介の名前、棒と壁はまだない');
    await page.screenshot({ path: out + 'cine.png' });
    await ev(() => __dbg.freeze(false));
    await wait(() => {
      if (PenGame.cine.active || __dbg.clock < __t0 + 6.2) return false;
      __dbg.freeze(true); return true;
    });
    ok(await ev(() => __check()), '最後まで見ても同じキング、棒、光の壁');
    // 見上げるのはボスにロックしている間だけ（2026-12-19 作者。Claude がテストを合わせた）：ロックして、止めたままカメラだけ 1.6 秒進める
    await ev(() => { __dbg.setLock(PenGame.boss.enemy); __dbg.camTick(96); });
    const framing = await ev(() => {
      const G = PenGame, e = G.boss.enemy, c = G.camera;
      c.updateMatrixWorld();
      const eye = e.mesh.getObjectByName('face').localToWorld(new G.THREE.Vector3(.68, .09, 1.67)).project(c);
      const feet = G.player.pos.clone().project(c);
      return { eye: [eye.x, eye.y], feet: [feet.x, feet.y] };
    });
    ok(framing.eye[1] < .55 && framing.eye[1] > framing.feet[1] && framing.feet[1] > -.62 &&
      Math.abs(framing.eye[0]) < 1 && Math.abs(framing.feet[0]) < 1, 'ロックすると見上げるカメラにキングの顔とペンペンの足が入る', framing);
    await page.screenshot({ path: out + 'fight.png' });
    await ev(() => __dbg.setLock(null));
    const dead = await ev(() => {
      const G = PenGame, e = G.boss.enemy;
      e.damage(1e5, G.player);
      window.__dead = __dbg.clock;
      __dbg.freeze(false);
      return !e.alive && !!e.mesh.parent && __object('king-wall').visible;
    });
    ok(dead, '倒れ始めはまだ壁がある');
    await wait(() => {
      if (__dbg.clock - __dead < 1.8) return false;
      __dbg.freeze(true); return true;
    });
    const end = await ev(() => {
      const G = PenGame;
      const gone = !G.boss.enemy && !document.body.hasAttribute('data-boss') && !__object('king-wall').visible &&
        !__object('rug-door').visible && !G.enemy.list.length;
      for (let i = 0; i < 96; i++) __step(1, { move: { x: -.95, z: .3 }, dash: true });
      const x = G.player.pos.x;
      __dbg.freeze(false);
      return { gone, x, top: G.solo.top };
    });
    ok(end.gone && end.x < 50.5 && end.top === 'クリア！', '棒と壁が消えて門を出られる', end);
    await wait(() => __dbg.gs === 'sres');
    ok(await ev(() => !PenGame.solo.running && document.querySelector('#solo-go') &&
      document.querySelector('#msg')?.textContent === 'おもちゃ箱キングを たおした！'), 'ひとりでのカードにクリア結果');
    // 何もしないで戦い続けた場合も、壁の内側で次の攻撃に移り、倒れたら通常の結果へ。
    const lost = await ev(() => {
      __dbg.freeze(true);
      const G = PenGame, e = __fight(10), moves = [];
      let max = 0;
      for (let i = 0; i < 60 * 90 && G.player.alive; i++) {
        const prev = e.data.phase;
        __step();
        if (prev === 'walk' && e.data.phase === 'tell') moves.push(e.data.move);
        max = Math.max(max, Math.hypot(G.player.pos.x - 71, G.player.pos.z - 80));
      }
      __dbg.freeze(false);
      return { dead: !G.player.alive, max, moves };
    });
    ok(lost.dead && lost.max < 14 && lost.moves.length >= 3 && !lost.moves.includes('triple') &&
      !lost.moves.some((m, i, a) => i >= 2 && m === a[i-1] && m === a[i-2]), '壁ぎわの連戦、同じ技は2回まで', lost);
    if (lost.dead) {
      await wait(() => __dbg.gs === 'sres');
      ok(await ev(() => !PenGame.solo.running && !PenGame.boss.enemy && !PenGame.enemy.list.length &&
        document.querySelector('#solo-go') && document.querySelector('#msg')?.textContent === 'たおれてしまった…'),
        'ペンペンが倒れたら通常どおりひとりでへ');
    }
    ok(!errors.length, '最後までエラーなし', errors);
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
