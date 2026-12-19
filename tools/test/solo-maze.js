// 仕事3。見晴らし・自由に回れる迷路・けしごむ砲兵。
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
    await require('./font.js')(p);
    // 作者が表の数字を1つ変える場合を、テスト側で配信するときだけ再現する。
    async function open(shift) {
      if (shift) {
        const src = fs.readFileSync(__dirname + '/../../js/solo.js', 'utf8');
        await p.route('**/js/solo.js*', r => r.fulfill({ contentType: 'application/javascript',
          body: src.replace('floor: { x: -10,', 'floor: { x: -8,') }));
      }
      await p.goto('http://localhost:8765/index.html?mock');
      await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title');
      await p.click('#title'); await p.click('#h-solo');
      await ev(() => {
        const G = PenGame, start = G.solo.start;
        __dbg.freeze(true);
        G.solo.start = run => {
          window.__run = run;
          if (window.__spawn) run.spawn = __spawn;
          return start(run);
        };
        window.__step = (n, x = 0, z = 0, jump = false) => {
          __dbg.step(n, { move: { x, z }, jump });
          __run.update(n / 60, G);
        };
        window.__start = (x, z, y = 0, seed = 3080) => {
          if (G.solo.running) G.solo.end('quit');
          window.__soloSeed = seed;
          window.__spawn = { x, y, z, yaw: .52 };
          document.querySelector('#solo-go').click();
          if (!y) {
            for (const e of G.enemy.list) e.damage(100);
            __step(121);
          }
        };
        window.__layout = () => G.enemy.list.map(e => [e.name, ...e.pos.toArray()]);
        window.__gun = e => e.name === 'けしごむ砲兵';
        window.__cost = camera => {
          const { renderer, scene, enemy } = G, info = renderer.info;
          info.autoReset = false; info.reset(); renderer.render(scene, camera); info.autoReset = true;
          const { calls, triangles } = info.render;
          const visible = enemy.list.filter(e => {
            const a = e.pos.clone().project(camera);
            return e.mesh.visible && Math.max(Math.abs(a.x), Math.abs(a.y), Math.abs(a.z)) < 1;
          }).length;
          return { calls, triangles, visible };
        };
      });
    }
    function measure() {
      return ev(() => {
        __start(-16.5, 36);
        const G = PenGame, floor = G.solo.root.getObjectByName('floor'), m = new G.THREE.Matrix4();
        floor.updateMatrixWorld();
        let mesh;
        floor.traverse(obj => {
          if (!obj.isInstancedMesh) return;
          for (let i = 0; i < obj.count; i++) {
            obj.getMatrixAt(i, m); m.premultiply(obj.matrixWorld);
            const a = m.elements;
            if (Math.abs(a[13] - 1.3) < .01 && a[14] === 44.5 && Math.abs(a[0] - 2.6) < .01) mesh = a[12];
          }
        });
        return [mesh, G.col.list.find(c => c.ledge && c.cz === 44.5).cx, ...G.enemy.list.map(e => e.pos.x)];
      });
    }
    await open(false);
    const original = await measure();
    const budget = c => c.calls > 0 && c.calls <= 450 && c.triangles > 0 && c.triangles <= 150000;
    const t = await ev(() => { __start(16, 9, 12, 17); __dbg.freeze(false); return __dbg.clock; });
    await p.waitForFunction(t => {
      if (__dbg.clock < t + .85) return false;
      __dbg.freeze(true); return true;
    }, t);
    const view = await ev(() => {
      const G = PenGame, { camera, scene, renderer } = G, king = G.solo.root.getObjectByName('toy-king');
      // 試合中のふつうのカメラで見る。
      const cost = __cost(camera), image = renderer.domElement.toDataURL();
      const pos = king.localToWorld(new G.THREE.Vector3(0, 5, 0));
      const distance = pos.distanceTo(camera.position), projected = pos.project(camera).toArray();
      let parts = 0, triangles = 0;
      king.traverse(m => {
        if (!m.isMesh) return;
        parts++; triangles += (m.geometry.index || m.geometry.attributes.position).count / 3;
      });
      return { image, cost, parts, triangles, distance, projected, visible: king.parent.visible, far: scene.fog.far };
    });
    save('solo-view', view.image); delete view.image;
    ok(view.visible && view.projected.every(n => Math.abs(n) < 1) && view.far === 96 && view.distance < view.far &&
      view.parts <= 6 && view.triangles <= 1000 && budget(view.cost), '机から霧の奥の影と重さ（影こみ）', view);
    const rail = await ev(() => {
      PenGame.enemy.clear();
      __step(90, 0, 1); __step(120, 0, 1, true);
      return PenGame.player.pos.toArray();
    });
    ok(rail[1] === 12 && rail[2] > 11 && rail[2] < 12, '見晴らし台から跳んでも落ちない', rail);
    const layouts = await ev(() => [3080, 3080, 17].map(seed => { __start(-17.5, 66, 0, seed); return __layout(); }));
    ok(JSON.stringify(layouts[0]) === JSON.stringify(layouts[1]) && JSON.stringify(layouts[0]) !== JSON.stringify(layouts[2]) &&
      layouts.every(list => {
        const deep = list.filter(e => e[3] > 62);
        return deep.length >= 6 && deep.length <= 9 && new Set(deep.map(e => e[0])).size === 3;
      }), '奥の3種6〜9体・種で配置を再現', layouts[0]);
    const arrival = await ev(() => {
      __start(-17.5, 66); __dbg.freeze(false); return __dbg.clock;
    });
    await p.waitForFunction(t => {
      if (__dbg.clock < t + .85) return false;
      __dbg.freeze(true); return true;
    }, arrival);
    const plan = await ev(() => {
      const G = PenGame, { THREE, renderer, scene } = G, canvas = renderer.domElement;
      const w = canvas.width, h = canvas.height;
      const map = new THREE.OrthographicCamera(-62, 62, 29, -29, .1, 120);
      map.position.set(30, 31, 73); map.up.set(0, 0, -1); map.lookAt(30, 0, 73);
      // 最大15体が画角に入るよう、入口から奥までを一度に描く。
      const all = new THREE.OrthographicCamera(-62, 62, 45, -45, .1, 120);
      all.position.set(30, 40, 56); all.up.set(0, 0, -1); all.lookAt(30, 0, 56);
      const cost = __cost(all);
      renderer.setSize(1736, 812, false); renderer.render(scene, map);
      const image = canvas.toDataURL();
      renderer.setSize(w, h, false);
      let parts = 0, outlines = 0, shadows = 0, triangles = 0;
      const e = G.enemy.list.find(__gun);
      e.mesh.traverse(m => {
        if (!m.isMesh) return;
        if (m.userData.ol) outlines++; else parts++;
        if (m.castShadow) shadows++;
        triangles += (m.geometry.index || m.geometry.attributes.position).count / 3;
      });
      return { cost, image, parts, outlines, shadows, triangles, fog: scene.fog.far, body: [e.r, e.h, e.max, e.weight], y: e.pos.y };
    });
    save('solo-maze-map', plan.image); delete plan.image;
    ok(plan.fog === 68 && plan.cost.visible === 15 && budget(plan.cost), '入口と奥の15体を映した重さ（影こみ）', plan.cost);
    ok(plan.parts <= 12 && plan.outlines <= 4 && plan.shadows <= 2 && plan.triangles <= 1500 &&
      plan.body.join() === '0.5,1.4,18,0.8' && plan.y === 2.8, '砲兵の部品・当たり・塔の高さ', plan);

    const roads = await ev(() => {
      const G = PenGame;
      function at(x, z) { __start(x, z); G.enemy.clear(); return G.player; }
      const forks = [];
      for (const [x, z] of [[-17.5, 66], [-12, 78], [15, 84]]) {
        const ways = [];
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const P = at(x, z);
          __step(45, dx, dz);
          ways.push(Math.hypot(P.pos.x - x, P.pos.z - z));
        }
        forks.push(ways);
      }
      const P = at(-17.5, 65);
      let crawl = false;
      for (let i = 0; i < 160; i++) { __step(1, 0, 1); if (P.crawl) crawl = true; }
      const exit = crawl && !P.crawl && P.pos.z > 77;
      const Q = at(-13, 73);
      let climbed = false;
      for (let i = 0; i < 170; i++) {
        __step(1, 1);
        if (Q.clb) climbed = true;
        if (Q.ground && Q.pos.y > 2.7) break;
      }
      const edges = [];
      for (const [x, z, dx, dz] of [[-22, 78, -1, 0], [66, 90, 1, 0], [31, 70, 1, 0],
        [50, 91, 0, -1], [-24, 66, -1, 0], [3, 96, 0, 1], [85, 60, 1, 0]]) {
        const player = at(x, z);
        __step(120, dx, dz); __step(120, dx, dz, true);
        edges.push(player.pos.toArray());
      }
      return { forks, exit, climb: climbed && Q.pos.y === 2.8, edges };
    });
    ok(roads.forks.every(ways => ways.filter(d => d > 3).length >= 3), '分かれ道3か所で3方向以上に歩ける', roads.forks);
    ok(roads.exit && roads.climb, '低い門をほふくで抜ける・2段よじ登って砲台へ', [roads.exit, roads.climb]);
    ok(roads.edges.every(([x, y, z], i) => y === 0 &&
      Math.abs([x + 25.5, x - 69.5, x - 34.1, z - 85.9, x + 29.5, z - 99.5, x - 89.5][i]) < .08),
      '本棚・ベッド・ラグ2面・部屋3面を跳びこせない', roads.edges);

    await ev(() => {
      const G = PenGame, E = G.enemy, tell = E.tell, shot = E.shot;
      window.__tells = []; window.__shots = [];
      E.tell = e => { if (__gun(e)) __tells.push(__dbg.clock); return tell(e); };
      E.shot = (e, o) => {
        const record = { time: __dbg.clock, speed: o.spd, kb: o.kb, dir: o.dir.toArray(), mesh: o.mesh.name };
        __shots.push(record);
        return shot(e, { ...o, onEnd(why, p) { record.end = why; record.at = p.toArray(); } });
      };
      window.__duel = (distance = 10, n = 1) => {
        __start(-22, 66);
        const guns = E.list.filter(__gun).slice(0, n);
        for (const e of E.list.slice()) if (!guns.includes(e)) e.remove();
        guns.forEach((e, i) => {
          e.pos.set(-22 + distance, 0, 66 + [0, 1.2, -1.2][i]); e.yaw = -Math.PI / 2;
        });
        __shots.length = __tells.length = 0;
        __dbg.step(1);
        return guns[0];
      };
    });
    // step では光の寿命が進まない。予告の輪が引いた後、発射前に止める。
    const windAt = await ev(() => { __duel(); __dbg.freeze(false); return __dbg.clock; });
    await p.waitForFunction(t => {
      if (__dbg.clock < t + .41) return false;
      __dbg.freeze(true); return true;
    }, windAt);
    const photo = await ev(() => {
      const { THREE, renderer } = PenGame, canvas = renderer.domElement;
      const width = canvas.width, height = canvas.height;
      renderer.setSize(1336, 752, false);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x16315a);
      const sheet = document.createElement('canvas'), c = sheet.getContext('2d');
      sheet.width = 1360; sheet.height = 416;
      c.fillStyle = '#162e51'; c.fillRect(0, 0, sheet.width, sheet.height);
      const e = PenGame.enemy.list.find(__gun);
      function panel(i, angle, label) {
        // 試合の姿勢を複製し、背景や他の敵に隠れないように平行投影で撮る。
        const pose = e.mesh.clone(), x = i * 340 + 3;
        const half = i === 3 ? 1.02 : .93, wide = half * canvas.width / canvas.height;
        const camera = new THREE.OrthographicCamera(-wide, wide, half, -half, .1, 10);
        camera.position.set(Math.sin(angle) * 4, 1.32, Math.cos(angle) * 4);
        camera.lookAt(0, .7, 0);
        camera.translateX([-.11, -.2, .05, -.235][i]);
        scene.add(pose);
        renderer.render(scene, camera);
        scene.remove(pose);
        const w = canvas.height * 334 / 376;
        c.drawImage(canvas, (canvas.width - w) / 2, 0, w, canvas.height, x, 3, 334, 376);
        c.fillStyle = '#ffcf62'; c.textAlign = 'center'; c.font = 'bold 19px "M PLUS Rounded 1c", sans-serif';
        c.fillText(label, x + 167, 405);
      }
      panel(3, .49, 'はっしゃの よこく');
      const light = e.data.flash.visible;
      __dbg.step(64);
      panel(0, .245, 'まえ'); panel(1, Math.PI / 2, 'よこ'); panel(2, Math.PI - .245, 'うしろ');
      renderer.setSize(width, height, false);
      return { image: sheet.toDataURL(), light };
    });
    save('solo-keshigomu', photo.image);
    ok(photo.light, '三面と砲身が光った瞬間を撮影');
    const aim = await ev(() => {
      const e = __duel(), start = e.yaw;
      __dbg.step(24, { move: { x: 0, z: 1 } });
      const last = e.yaw, dir = e.data.dir.toArray();
      let locked = true;
      for (let i = 0; i < 12; i++) {
        if (e.yaw !== last || !e.data.flash.visible || e.state !== 'attack') locked = false;
        __dbg.step(1, { move: { x: 0, z: -1 } });
      }
      const shot = __shots[0];
      return { locked, dir, turn: last - start, shot, elapsed: shot?.time - __tells[0], off: !e.data.flash.visible };
    });
    ok(Math.abs(aim.turn) > .1 && aim.locked && aim.off && Math.abs(aim.elapsed - .6) < .001 &&
      aim.shot.dir.join() === aim.dir.join() && aim.shot.speed === 14 && aim.shot.kb === 3 && aim.shot.mesh === 'pencil-shot',
      '0.6秒の予告・最後0.2秒の向きと弾道が固定・鉛筆の弾', aim);
    const outcomes = await ev(() => ['stand', 'side', 'wall'].map(mode => {
      const e = __duel(), P = PenGame.player, hp = P.hp;
      __dbg.step(36);
      if (mode === 'wall') PenGame.col.box({ x: -17, z: 66, w: .8, d: 4, h: 3 });
      __dbg.step(55, { move: { x: 0, z: mode === 'side' ? -1 : 0 } });
      const damage = hp - P.hp;
      __dbg.step(100);
      return { mode, damage, shot: __shots[0], next: __tells[1] - __shots[0].time };
    }));
    // 本体の線の当たりは壁面から0.1m、弾はその0.05m手前まで。
    ok(outcomes.map(o => o.damage).join() === '7,0,0' && outcomes[0].shot.end === 'hit' &&
      outcomes[2].shot.end === 'wall' && Math.abs(outcomes[2].shot.at[0] + 16.45) < .01, '命中・横へ回避・壁で止まる', outcomes);
    ok(outcomes[0].next >= 2.2 - 1e-6 && outcomes[0].next < 2.3, '次の予告まで2.2秒以上');
    const behavior = await ev(() => {
      const e = __duel(3), speed = e.vel.x;
      __dbg.step(95);
      const safe = !__tells.length && !__shots.length;
      const f = __duel();
      __dbg.step(12);
      __dbg.applyHit(f, 3, PenGame.player, PenGame.util.V3(1, 0, 0), null, 1);
      __dbg.step(1);
      const cancel = f.busy && f.state === 'idle' && !f.data.flash.visible;
      __dbg.step(30);
      const noShot = !__shots.length;
      __duel(10, 3);
      let max = 0;
      for (let i = 0; i < 180; i++) {
        __dbg.step(1);
        max = Math.max(max, PenGame.enemy.list.filter(g => g.state === 'attack' || g.data.shot?.alive).length);
      }
      return { speed, safe, cancel, noShot, max, shots: __shots.length };
    });
    ok(behavior.speed === 1.6 && behavior.safe && behavior.cancel && behavior.noShot, '接近時は後退・ひるみで取り消し', behavior);
    ok(behavior.max === 2 && behavior.shots >= 3, '予告と飛行中の弾を合わせて2体まで');
    // 床の入口から砲台を回ってラグへ。戦闘とは分け、歩行と地形のつながりだけ確かめる。
    const route = await ev(() => {
      __start(-17.5, 57);
      PenGame.enemy.clear();
      const P = PenGame.player, stops = [];
      for (const [x, z] of [[-17.5, 78], [1, 78], [1, 74], [15, 74], [15, 68], [21, 68], [21, 70], [31, 70]]) {
        for (let i = 0; i < 300; i++) {
          const dx = x - P.pos.x, dz = z - P.pos.z, dist = Math.hypot(dx, dz);
          if (dist < .15) break;
          __step(1, dx / dist, dz / dist);
        }
        stops.push(P.pos.toArray());
      }
      return stops;
    });
    ok(route.at(-1)[0] > 30.8, '入口からラグの前まで通しで歩ける', route);
    const gate = await ev(() => {
      const G = PenGame, camera = G.camera;
      camera.position.set(19, 4.5, 69); camera.lookAt(40, 2.5, 70);
      __cost(camera);
      const king = G.solo.root.getObjectByName('toy-king');
      const crown = king.localToWorld(new G.THREE.Vector3(0, 6, 0));
      const visible = king.parent.visible && G.enemy.sees(camera.position, crown);
      return { visible, image: G.renderer.domElement.toDataURL() };
    });
    save('solo-rug', gate.image);
    ok(gate.visible, '奥から囲いの向こうに王冠が見える');
    const goal = await ev(() => {
      __start(30, 70);
      const G = PenGame;
      __step(38, 1);
      __dbg.freeze(false);
      return { top: G.solo.top, clock: __dbg.clock, x: G.player.pos.x };
    });
    ok(goal.top === 'ここから先は まだ（大ボスはつぎ）', '門の手前で案内', goal);
    await p.waitForFunction(() => __dbg.gs === 'home', null, { timeout: 120000 });
    const end = await ev(t => ({ dt: __dbg.clock - t, msg: document.querySelector('#h-cb #msg')?.textContent,
      card: !!document.querySelector('#solo-go'), clean: !PenGame.solo.running && !PenGame.enemy.list.length }), goal.clock);
    ok(end.dt >= 2 && end.msg === 'ラグの前まで来た！' && end.card && end.clean, '2秒後にホームの「ひとりで」に戻る', end);
    await open(true);
    const shifted = await measure();
    ok(original[0] === 1 && original[1] === 1 && original.length === 8 && original.every((x, i) => shifted[i] === x + 2),
      '表の床の中心を+2mでサイコロの形・当たり・敵の配置が一緒に移る', [original, shifted]);
    ok(errors.length === 0, '最後までエラーなし', errors);
    console.log(ng.length ? 'NG ' + ng.length + '件' : 'ぜんぶOK');
    if (ng.length) process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
