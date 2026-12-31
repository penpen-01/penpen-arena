// 仕事2。最初はカードから坂を滑って床まで。個別の戦闘では開始点だけ指定して同じ床を使う。
const { chromium } = require('playwright');
const fs = require('fs');
const out = __dirname + '/out/';

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
    const errors = [], ng = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error' || m.text().includes('[solo.js]')) errors.push(m.text().slice(0, 300)); });
    const ok = (pass, msg, value = '') => {
      console.log(pass ? 'OK' : 'NG', msg, JSON.stringify(value));
      if (!pass) ng.push(msg);
    };
    const ev = (f, arg) => p.evaluate(f, arg);
    const save = (file, url) => fs.writeFileSync(out + file + '.png', Buffer.from(url.split(',')[1], 'base64'));
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' }));
    await require('./solo-room.js').prepare(p);
    await p.goto('http://localhost:8765/index.html?mock');
    await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title');
    await p.click('#t-tap');
    await p.click('#h-solo');
    await ev(() => {
      const G = PenGame, start = G.solo.start;
      __dbg.freeze(true);
      window.__soloSeed = 1028;
      G.solo.start = run => {
        window.__run = run;
        if (window.__spawn) run.spawn = __spawn;
        return start(run);
      };
      // step は回の update を呼ばないので、止めている間だけ補う。
      window.__step = (n, x = 0, z = 0, jump = false) => {
        __dbg.step(n, { move: { x, z }, jump });
        __run.update(n / 60, G);
      };
      window.__layout = () => G.enemy.list.filter(e => e.pos.x > -30).map(e => [e.name, ...e.pos.toArray()]);
      window.__gear = e => e.name === 'ゼンマイ歯車ペンギン';
      window.__floor = (x, z, seed = 1028) => {
        if (G.solo.running) G.solo.end('quit');
        window.__soloSeed = seed;
        window.__spawn = { x, y: 0, z, yaw: 0 };
        document.querySelector('#solo-go').click();
        for (const e of G.enemy.list) e.damage(100);
        __step(121);
        return __layout();
      };
      window.__cost = camera => {
        const { renderer, scene, enemy } = G, info = renderer.info;
        info.autoReset = false; info.reset(); renderer.render(scene, camera); info.autoReset = true;
        const { calls, triangles } = info.render;
        const visible = enemy.list.filter(e => {
          const a = e.pos.clone().project(camera);
          return e.mesh?.visible && e.pos.x > -30 && Math.max(Math.abs(a.x), Math.abs(a.y), Math.abs(a.z)) < 1;
        }).length;
        return { calls, triangles, visible };
      };
    });
    await p.click('#solo-go');
    const gate = await ev(() => {
      const G = PenGame, player = G.player;
      __step(14, -1); __step(160, 0, 1); __step(100, 0, 1, true);
      const closed = player.pos.toArray(), ramp = G.col.list.find(c => c.slide);
      const enemies = G.enemy.list;
      for (const e of enemies.slice(1)) e.damage(100);
      __step(150, 0, 1, true);
      const last = G.solo.top === 'てきを たおそう　のこり 1' && player.pos.z < 12 && player.pos.y === 12;
      enemies[0].damage(100);
      __step(90, 0, 1);
      const during = player.pos.z < 12 && G.solo.top === 'つくえの上 クリア！';
      __step(31);
      return { closed, last, during, top: G.solo.top, arrow: G.solo.root.getObjectByName('ramp-arrow').visible,
        ramp: [ramp.cx, ramp.z0, ramp.z1, ramp.ta, ramp.tb, 2 * ramp.hw], empty: !G.enemy.list.length };
    });
    ok(gate.closed[1] === 12 && gate.closed[2] < 12 && gate.last && gate.during && gate.empty &&
      gate.top === 'じょうぎの坂へ' && gate.arrow && gate.ramp.join() === '-16.5,13,35,12,0,3.2', '最後の1体と倒れる途中も閉じている・坂が開く', gate);
    // 前の火花が消え、帯が変わったらふちのながめと重さを記録。
    const t0 = await ev(() => { __dbg.freeze(false); return __dbg.clock; });
    await p.waitForFunction(t => {
      if (__dbg.clock < t + .85 || document.querySelector('#top').textContent !== 'じょうぎの坂へ') return false;
      __dbg.freeze(true); return true;
    }, t0, { timeout: 90000 });
    const edge = await ev(() => {
      const { camera, renderer } = PenGame;
      camera.position.set(-14.5, 23, 6); camera.lookAt(-16.5, 5, 23);
      return { cost: __cost(camera), image: renderer.domElement.toDataURL() };
    });
    save('solo-ramp', edge.image);
    function budget(cost) { return cost.calls > 0 && cost.calls <= 450 && cost.triangles > 0 && cost.triangles <= 150000; }
    ok(budget(edge.cost), '机のふちから床を見下ろす（影こみ）', edge.cost);
    const ride = await ev(() => {
      const G = PenGame, P = G.player;
      for (let i = 0; i < 35 && !P.sld; i++) __step(1, 0, 1);
      const start = __dbg.clock, slide = !!P.sld, arrow = G.solo.root.getObjectByName('ramp-arrow').visible;
      let minSpeed = Infinity, early = false;
      for (let i = 0; i < 200 && P.sld; i++) {
        if (G.enemy.list.some(e => e.name !== 'けしごむ砲兵長')) early = true;   // 塔の屋上の番人は、下からも見えるように始めからいる
        const z = P.pos.z;
        __step(1);
        minSpeed = Math.min(minSpeed, (P.pos.z - z) * 60);
      }
      return { slide, arrow, minSpeed, time: __dbg.clock - start, end: P.pos.toArray(), early, top: G.solo.top, layout: __layout() };
    });
    ok(ride.slide && !ride.arrow && ride.minSpeed >= 3 && ride.time < 3 && ride.end[1] === 0 &&
      Math.abs(ride.end[0] + 16.5) < 1.6 && Math.abs(ride.end[2] - 35) < .3, '手をはなしても止まらずに床へ滑り下りる（秒）', ride);
    ok(!ride.early && ride.top === 'へやを たんけんしよう' && ride.layout.length === 11, '着地して初めて床の敵が出る（たむろ5組・11体）', ride.layout.length);
    const stats = await ev(() => {
      const G = PenGame, e = G.enemy.list.find(__gear);
      let parts = 0, outlines = 0, shadows = 0, triangles = 0;
      e.mesh.traverse(m => {
        if (!m.isMesh || m.name === 'far') return;   // far：遠くで代わりに描く1つの形
        if (m.userData.ol) outlines++; else parts++;
        if (m.castShadow) shadows++;
        triangles += (m.geometry.index || m.geometry.attributes.position).count / 3;
      });
      return { parts, outlines, shadows, triangles, size: [e.r, e.h, e.hp, e.weight] };
    });
    ok(stats.parts <= 12 && stats.outlines <= 4 && stats.shadows <= 2 && stats.triangles <= 1500 &&
      stats.size.join() === '0.5,1.35,24,1', 'ゼンマイ1体の部品・輪郭線・影・三角形と当たり', stats);
    // HUD と実際のペンペンを入れて床を撮る。真上からは奥まで見えるように平行投影。
    const t1 = await ev(() => { __dbg.freeze(false); return __dbg.clock; });
    await p.waitForFunction(t => {
      if (__dbg.clock < t + .6 || document.querySelector('#top').textContent !== 'へやを たんけんしよう') return false;
      __dbg.freeze(true); return true;
    }, t1, { timeout: 90000 });
    await ev(() => {
      const { camera, player } = PenGame;
      camera.position.set(-16.5, 3.8, player.pos.z - 6); camera.lookAt(-16.5, 1.2, player.pos.z + 3);
    });
    await p.screenshot({ path: out + 'solo-floor.png' });
    const plan = await ev(() => {
      const { THREE, renderer, camera } = PenGame;
      camera.position.set(-10, 48, 30); camera.lookAt(-10, 0, 34);
      const cost = __cost(camera);
      const canvas = renderer.domElement, w = canvas.width, h = canvas.height;
      renderer.setSize(880, 1040, false);
      const map = new THREE.OrthographicCamera(-22, 22, 26, -26, .1, 100);
      map.position.set(-10, 30, 37.5); map.up.set(0, 0, -1); map.lookAt(-10, 0, 37.5);
      __cost(map);
      const image = canvas.toDataURL();
      renderer.setSize(w, h, false);
      return { cost, image };
    });
    save('solo-floor-map', plan.image);
    ok(budget(plan.cost) && plan.cost.visible >= 8, '床の敵を映した重さ（影こみ）', plan.cost);

    const hill = await ev(() => {
      PenGame.enemy.clear();
      let maxY = 0;
      for (let i = 0; i < 210; i++) {
        __step(1, 0, -1);
        maxY = Math.max(maxY, PenGame.player.pos.y);
      }
      return { maxY, z: PenGame.player.pos.z };
    });
    ok(hill.maxY < 1 && hill.z > 34, '下から歩いて登れない', hill);
    const layouts = await ev(() => [__floor(-16.5, 36), __floor(-16.5, 36, 17)]);
    ok(JSON.stringify(layouts[0]) === JSON.stringify(ride.layout) && JSON.stringify(layouts[0]) !== JSON.stringify(layouts[1]), '同じ種なら同じ配置・別の種なら変わる', layouts);
    ok(layouts.every(list => ['ゼンマイ歯車ペンギン', 'ダンボール兵'].every(name => list.filter(e => e[0] === name).length >= 2) && list.filter(e => e[0] === 'おおきい ダンボール兵').length === 1 &&
      list.length === 11 && list.every(([, x, y, z]) => y === 0 && Math.hypot(x - ride.end[0], z - ride.end[2]) >= 8)), '2種が2体以上・大きい兵は1体・着地点から8m以上');

    const terrain = await ev(() => {
      const G = PenGame;
      function at(x, z) { __floor(x, z); G.enemy.clear(); return G.player; }
      const edges = [];
      for (const [x, z, dx, dz] of [[-26, 37, -1, 0], [-16.5, 41, -1, 0], [-5.4, 14, 0, -1], [-10, 54, 0, 1]]) {
        const P = at(x, z);
        __step(120, dx, dz);
        const before = P.pos.toArray();
        __step(120, dx, dz, true);
        edges.push([before, P.pos.toArray()]);
      }
      const D = at(-12, 39.2);
      __step(32, 1);
      const blocked = D.pos.x;
      __step(1, 1, 0, true);
      let high = 0;
      for (let i = 0; i < 44; i++) {
        __step(1, D.pos.x < -8 ? 1 : 0);
        if (D.ground) high = Math.max(high, D.pos.y);
      }
      __step(65, 1);
      return { edges, blocked, high, end: D.pos.toArray() };
    });
    ok(terrain.edges.every((edge, i) => edge.every(([x, y, z]) => y === 0 &&
      Math.abs([x + 36.2, x + 22.905, z - 10.825, z - 55.88][i]) < .05)), '塔の坂の柵・大木の幹・机の下の段ボール・柱は歩いて跳んでも越えない', terrain.edges);
    ok(terrain.blocked < -9 && terrain.high >= 1.6 && terrain.end[0] > -4 && terrain.end[1] === 0,
      '切り株を跳び越える', [terrain.blocked, terrain.high, terrain.end]);

    // z = 36 は走りきれ、z = 41 では積み木に正面から当たる。
    await ev(() => {
      const G = PenGame, E = G.enemy, tell = E.tell, strike = E.strike;
      window.__tells = []; window.__hits = [];
      E.tell = (...args) => { __tells.push(__dbg.clock); return tell(...args); };
      E.strike = (...args) => { __hits.push(__dbg.clock); return strike(...args); };
      window.__duel = (z = 36, distance = 6) => {
        __floor(-16.5, z);
        const e = E.list.find(__gear);
        for (const other of E.list.slice()) if (other !== e) other.remove();
        e.pos.set(-16.5 + distance, 0, z); e.yaw = -Math.PI / 2;
        e.data.x = e.pos.x; e.data.z = z; // 広場に帰ろうとしないよう、持ち場も合わせる。
        __tells.length = __hits.length = 0;
        __dbg.step(1);
        return e;
      };
    });

    // 三面と予告の帯。全身を正面から見て、最後だけ斜め上から進路を映す。
    const photo = await ev(() => {
      const G = PenGame, { camera, renderer, scene } = G, canvas = renderer.domElement;
      const e = __duel(36, 3.6);
      const sheet = document.createElement('canvas'), c = sheet.getContext('2d');
      sheet.width = 1360; sheet.height = 416;
      c.fillStyle = '#162e51'; c.fillRect(0, 0, sheet.width, sheet.height);
      function panel(i, angle, label) {
        const a = e.yaw + angle, x = i * 290 + 3, width = i === 3 ? 484 : 284;
        if (i === 3) {
          camera.position.set(-19, 10, 42); camera.lookAt(-16.5, 0, 36);
        } else {
          camera.position.set(e.pos.x + Math.sin(a) * 2.05, 1.1, e.pos.z + Math.cos(a) * 2.05);
          camera.lookAt(e.pos.x, .69, e.pos.z);
        }
        renderer.render(scene, camera);
        const w = canvas.height * width / 376;
        c.drawImage(canvas, (canvas.width - w) / 2, 0, w, canvas.height, x, 3, width, 376);
        c.fillStyle = '#ffcf62'; c.textAlign = 'center'; c.font = 'bold 19px "M PLUS Rounded 1c", sans-serif';
        c.fillText(label, x + width / 2, 405);
      }
      panel(0, 0, 'まえ'); panel(1, -Math.PI / 2, 'よこ'); panel(2, Math.PI, 'うしろ');
      __duel(); __dbg.step(24);
      panel(3, 0, 'とっしんの よこく');
      return sheet.toDataURL();
    });
    save('solo-zenmai', photo);

    const sight = await ev(() => {
      const e = __duel(36, -11.5);
      const approach = e.vel.x;
      e.pos.x = -19.5;
      __dbg.step(1);
      const retreat = e.vel.x;
      e.pos.x = -5;
      e.data.x = -5;
      __dbg.step(10);
      return { approach, retreat, hidden: !PenGame.enemy.sees(e, PenGame.player), tells: __tells.length };
    });
    ok(sight.approach === 2.4 && sight.retreat === -1.5 && sight.hidden && !sight.tells,
      '10mより遠いと近づき、4mより近いと下がる・壁ごしには始めない', sight);

    const aim = await ev(() => {
      const e = __duel(), yaw = e.yaw, key = e.data.key.rotation.z;
      let maxRate = 0, last = yaw, warning = true;
      for (let i = 0; i < 30; i++) {
        __dbg.step(1, { move: { x: 0, z: 1 } });
        maxRate = Math.max(maxRate, Math.abs(last - e.yaw) * 60);
        last = e.yaw;
        warning = warning && e.data.warning.visible;
      }
      const wound = e.data.key.rotation.z - key;
      let locked = true;
      for (let i = 0; i < 18; i++) {
        __dbg.step(1, { move: { x: 0, z: -1 } });
        locked = locked && last === e.yaw;
        if (i < 17) warning = warning && e.data.warning.visible && !e.armor;
      }
      const start = e.pos.clone();
      __dbg.applyHit(e, 4, PenGame.player, PenGame.util.V3(0, 0, 0), null, 1);
      __dbg.step(12);
      const delta = e.pos.clone().sub(start);
      return { warning, wound, maxRate, change: last - yaw, locked, time: __hits[0] - __tells[0], strikes: __hits.length,
        armor: e.armor && !e.busy && !e.data.warning.visible, hp: e.hp, straight: e.yaw === last &&
          Math.abs(delta.x * Math.cos(last) - delta.z * Math.sin(last)) < .001 && delta.length() > 1 };
    });
    ok(aim.warning && aim.wound > 6 && aim.change > .1 && aim.maxRate <= 2.001 && aim.locked &&
      Math.abs(aim.time - .8) < .001, '0.8秒の赤い帯と巻き上げ・最初の0.5秒だけ向きを追う', aim);
    ok(aim.strikes === 13 && aim.armor && aim.hp === 20 && aim.straight, '突進はまっすぐでひるまない・毎コマ攻撃する');

    const evade = await ev(() => ['stand', 'side', 'jump'].map(mode => {
      const e = __duel(), P = PenGame.player, hp = P.hp, start = e.pos.x;
      __dbg.step(30);
      if (mode === 'side') __dbg.step(18, { move: { x: 0, z: 1 } });
      else __dbg.step(18);
      __dbg.step(7); __dbg.step(1, { jump: mode === 'jump' });
      // 命中すると本体のヒットストップが入る。突進の終わりまで、毎コマ攻撃したか数える。
      let frames = 9;
      for (let i = 0; i < 72 && e.armor; i++) {
        __dbg.step(1);
        if (e.armor) frames++;
      }
      return { mode, damage: hp - P.hp, travel: start - e.pos.x, strikes: __hits.length, frames, stun: e.stun, armor: e.armor, speed: e.vel.length() };
    }));
    ok(evade.map(a => a.damage).join() === '12,0,0', '立つと12減る・横へよける・跳ぶ', evade);
    ok(evade.every(a => !a.armor && !a.stun && !a.speed && Math.abs(a.travel - 12.1) < .01 && a.strikes === a.frames && a.frames >= 66 && a.frames <= 72), '当たっても駆け抜け、壁がないとピヨらない');
    const miss = await ev(() => {
      const e = PenGame.enemy.list[0];
      __dbg.step(58);
      const rest = !e.vel.length() && e.state === 'idle';
      __dbg.step(61);
      const before = __tells.length;
      __dbg.step(5);
      return { rest, before, after: __tells.length };
    });
    ok(miss.rest && miss.before === 1 && miss.after === 2, '空振りの後は1秒休み、2秒たって次の予告', miss);

    const wall = await ev(() => {
      // 細くなった幹（x=-24）までの距離を突進の12.1m以内にする。
      const e = __duel(41, 5);
      __dbg.step(30); __dbg.step(22, { move: { x: 0, z: 1 } });
      for (let i = 0; i < 80 && !e.stun; i++) __dbg.step(1);
      const stun = e.stun, stars = e.data.stars.visible, stop = !e.armor && !e.vel.length();
      const hp = e.hp;
      e.damage(4);
      const weak = hp - e.hp;
      __dbg.step(89);
      const during = e.busy && e.data.stars.visible;
      __dbg.step(2);
      const after = !e.busy && !e.data.stars.visible;
      e.damage(4);
      return { stun, stars, stop, weak, during, after, normal: hp - weak - e.hp };
    });
    ok(wall.stun === 1.5 && wall.stars && wall.stop && wall.during && wall.after && wall.weak === 6 && wall.normal === 4,
      '積み木にぶつかると1.5秒だけピヨる・星とダメージ1.5倍', wall);
    const cancel = await ev(() => {
      const e = __duel();
      __dbg.step(15);
      const before = e.state === 'attack' && e.data.warning.visible;
      __dbg.applyHit(e, 3, PenGame.player, PenGame.util.V3(1, 0, 0), null, 1);
      __dbg.step(1);
      const stopped = e.busy && e.state === 'idle' && !e.data.warning.visible;
      __dbg.step(36);
      return before && stopped && !__hits.length;
    });
    ok(cancel, '予告中にひるむと中止して帯が消える');
    const crowd = await ev(() => {
      __floor(-16.5, 36);
      const G = PenGame, near = G.enemy.list.filter(e => e.pos.x > -30), list = [...near.filter(__gear).slice(0, 3), ...near.filter(e => e.name === 'ダンボール兵').slice(0, 3)];   // 塔の兵は数えない
      for (const e of near) if (!list.includes(e)) e.remove();
      list.forEach((e, i) => {
        const a = i % 3 * Math.PI * 2 / 3, dist = __gear(e) ? 5 : 1.6;
        const x = -16.5 - Math.sin(a) * dist, z = 36 - Math.cos(a) * dist;
        e.pos.set(x, 0, z); e.yaw = a;
        e.data.x = x; e.data.z = z;
      });
      let gears = 0, soldiers = 0, both = false;
      for (let i = 0; i < 240; i++) {
        __dbg.step(1);
        const attack = list.filter(e => e.state === 'attack'), n = attack.filter(__gear).length;
        gears = Math.max(gears, n); soldiers = Math.max(soldiers, attack.length - n);
        if (n === 1 && attack.length === 3) both = true;
      }
      return { gears, soldiers, both };
    });
    ok(crowd.gears === 1 && crowd.soldiers === 2 && crowd.both, '同時の予告・攻撃はゼンマイ1体と兵2体まで', crowd);

    const explore = await ev(() => {
      const G = PenGame;
      __floor(-13.5, 53);
      const first = G.enemy.list.filter(e => e.name !== 'ビー玉');   // 塔のビー玉（打ち返せる玉も敵の土台で作っている）は数えない
      for (let i = 0; i < 190; i++) __step(1, 0, 1);
      const z = G.player.pos.z, alive = first.every(e => e.alive);
      for (const e of G.enemy.list) e.damage(100);
      __step(150);
      return { z, alive, running: G.solo.running, top: G.solo.top };
    });
    ok(explore.z > 62 && explore.alive && explore.running && explore.top === 'へやを たんけんしよう',
      '入口の敵を残して奥へ歩ける・全滅させても終わらない', explore);
    ok(errors.length === 0, '最後までエラーなし', errors);
    console.log(ng.length ? 'NG ' + ng.length + '件' : 'ぜんぶOK');
    if (ng.length) process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
