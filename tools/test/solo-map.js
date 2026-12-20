// 仕事6b。ゲームの当たりを使って空き地を測り、移動は毎コマ入力する。
const fs = require('fs');
const room = require('./solo-room.js');

room(async (page, ok) => {
  const survey = await page.evaluate(() => {
    __start(-16.5, 35);
    __dbg.camTick(1);
    const G = PenGame, root = G.solo.root;
    // 50cm方眼。棚の上の板や机の天板を、下の床を埋める物として数えない。
    const w = 272, d = 228, dist = new Float32Array((w + 1) * (d + 1)).fill(Infinity);
    for (const c of G.col.list) {
      if (c.k === 2 || c.lo > 1.6) continue;
      for (let i = Math.max(0, Math.ceil(2 * (c.x0 + 46))); i <= Math.min(w, 2 * (c.x1 + 46)); i++) {
        for (let j = Math.max(0, Math.ceil(2 * (c.z0 + 14))); j <= Math.min(d, 2 * (c.z1 + 14)); j++) {
          const x = i / 2 - 46 - c.cx, z = j / 2 - 14 - c.cz;
          const u = x*c.c - z*c.s, v = x*c.s + z*c.c;
          if (Math.abs(u) > c.hw || Math.abs(v) > c.hd) continue;
          const y = c.ba + (c.bb - c.ba) * (.5 + v / (2 * c.hd));
          if (y <= 1.6) dist[j * (w + 1) + i] = 0;
        }
      }
    }
    // 各行の最寄りの障害物までの距離を出し、縦方向の距離と合成して最大の内接円を探す。
    for (let j = 0; j <= d; j++) {
      const k = j * (w + 1);
      for (let i = 1; i <= w; i++) dist[k+i] = Math.min(dist[k+i], dist[k+i-1] + 1);
      for (let i = w - 1; i >= 0; i--) dist[k+i] = Math.min(dist[k+i], dist[k+i+1] + 1);
    }
    let diameter = 0, center, landing = Infinity;
    for (let i = 0; i <= w; i++) for (let j = 0; j <= d; j++) {
      const x = i / 2 - 46, z = j / 2 - 14, r = Math.hypot(x + 16.5, z - 35);
      if (x >= 51 && z >= 59) continue;
      if (r < 6) {
        if (dist[j * (w + 1) + i] === 0 && (z > 35 || Math.abs(x + 16.5) > 1.6)) landing = Math.min(landing, r);
        continue;
      }
      let min = dist[j * (w + 1) + i] ** 2;
      for (let k = 1; k*k < min && j >= k && j+k <= d; k++) {
        min = Math.min(min, k*k + Math.min(dist[(j-k)*(w+1)+i], dist[(j+k)*(w+1)+i]) ** 2);
      }
      // 半径（マス数）× 0.5m × 2
      if (min > diameter ** 2) { diameter = Math.sqrt(min); center = [x,z]; }
    }
    const gate = root.getObjectByName('rug-door').getWorldPosition(new G.THREE.Vector3());
    const ramp = G.col.list.find(c => c.slide);
    const distance = Math.hypot(gate.x - ramp.cx, gate.z - ramp.z1);
    const fog = G.scene.fog;
    const views = [['shelf',-31.8,35,34.5], ['castle',11.8,19.5,54], ['dresser',72,26,24]].map(([name,x,y,z]) => {
      const p = new G.THREE.Vector3(-16.5, 3, 35), to = new G.THREE.Vector3(x,y,z);
      return [name, root.getObjectByName(name).visible, p.distanceTo(to), G.enemy.sees(p, to)];
    });
    return { diameter, center, landing: landing >= 6, distance, views, far: fog.far,
      signs: ['gate-key','exit-crown'].every(name => root.getObjectByName(name).children[0].material.fog === false) };
  });
  ok(survey.diameter <= 15 && survey.landing, '空き地の最大直径15m以内・坂の下の半径6mは空ける', survey);
  ok(survey.distance >= 80 && survey.signs, '定規の下から門まで80m以上・鍵と王冠は霧の外', survey.distance);
  ok(survey.views.every(([,visible,d,seen]) => visible && d < survey.far && seen), '本棚・城・タンスが見える', survey.views);

  for (const [name, spawn, from, to] of [
    ['top', [22, 43, 6]],
    ['desk', [16, 9, 12, true], [13, 21, 8], [14, 6, 61]],
    ['floor', [-16.5, 35], [-16.5, 4.5, 28], [-8, 3.6, 54]],
    ['shelf', [-18, 36], [2, 6, 28], [-37, 21, 54]],
    ['arena', [49, 86], [31, 20, 95], [70, 4, 80]],
    ['castle', [13, 55, 20], [9, 25, 59], [28, 6, 37]],
    ['key', [-39, 65, 43], [-42, 48, 70], [9, 8, 45]],
  ]) {
    const result = await page.evaluate(({name,spawn,from,to}) => {
      const G = PenGame, { THREE, renderer, scene } = G;
      // 高い場所の負荷も、床に降りて敵が出た後の状態で測る。
      if (name === 'key' || name === 'castle') {
        const P = __start(-16.5,35);
        P.pos.set(spawn[0],spawn[2],spawn[1]);
      } else __start(...spawn);
      __step(1); __step(2); __dbg.camTick(2); __dbg.fx(2);
      const { width, height } = renderer.domElement, fog = scene.fog, top = name === 'top';
      const camera = top ? new THREE.OrthographicCamera(-70,70,59,-59,.1,180) :
        new THREE.PerspectiveCamera(59,2,.1,220);
      if (top) {
        camera.position.set(22, 70, 43); camera.up.set(0, 0, -1); camera.lookAt(22, 0, 43);
        scene.fog = null;
      } else {
        camera.position.set(...from); camera.lookAt(...to);
      }
      renderer.setSize(1400, top ? 1180 : 700, false);
      const info = renderer.info;
      info.autoReset = false; info.reset(); renderer.render(scene, camera); info.autoReset = true;
      const { calls, triangles } = info.render, image = renderer.domElement.toDataURL();
      renderer.setSize(width, height, false); scene.fog = fog;
      return { name, calls, triangles, image };
    }, {name, spawn, from, to});
    fs.writeFileSync(__dirname + '/out/solo-map-' + name + '.png', Buffer.from(result.image.split(',')[1], 'base64'));
    delete result.image;
    ok(result.calls > 0 && result.calls <= 450 && result.triangles > 0 && result.triangles <= 150000, '影込みの描画', result);
  }

  const walls = await page.evaluate(() => {
    const samples = [];
    for (const [x,z,dx,dz,y] of [[48,86,1,0,0],[48,63,1,0,0],[48,97,1,0,0],[62,57,0,1,0],
      [85,57,0,1,0],[78,52,0,1,26],[69,52,0,1,24]]) {
      const P = __start(x,z,y);
      PenGame.enemy.clear();
      __step(90,dx,dz); __step(100,dx,dz,true);
      samples.push([P.pos.x,P.pos.z,PenGame.solo.root.getObjectByName('rug-door').visible]);
    }
    return samples;
  });
  ok(walls.every(([x,z,locked]) => locked && (x < 51 || z < 59)), '外から門・壁・タンスを越えて扉に行けない', walls);
  const crossings = await page.evaluate(() => {
    const G = PenGame;
    return [[0,46,1,0],[46,46,-1,0],[23,71,0,-1]].map(([x,z,dx,dz]) => {
      const P = __start(x,z);
      G.enemy.clear();
      __step(80,dx,dz);
      return (P.pos.x-x)*dx + (P.pos.z-z)*dz;
    });
  });
  ok(crossings.every(d => d > 7), '西・東・南の踏切を歩いて渡れる', crossings);

  const climb = await page.evaluate(() => {
    const P = __start(9,38);
    PenGame.enemy.clear();
    __walk(28,38,true); const wall = P.pos.y;
    __walk(28,55,true); const keep = P.pos.y;
    __walk(13,55,true); const tower = P.pos.y;
    const Q = __start(69.5,21.5);
    PenGame.enemy.clear();
    __walk(69.5,54,true); __walk(76,54);
    return [wall,keep,tower,Q.pos.y];
  });
  ok(climb.join() === '6,12,20,26', '城壁→2段目→西塔、引き出し→天板', climb);

  await page.setViewportSize({ width: 667, height: 375 });
  const route = await page.evaluate(() => {
    const G = PenGame, P = __start(-16.5,35);
    G.enemy.clear();
    for (const [x,z] of [[-21,35],[-21,44],[-22.75,44],[-22.75,66],[-30,66],[-30,73]]) __walk(x,z);
    const start = __dbg.clock;
    __walk(-35,73);
    const levels = [P.pos.y];
    for (let i = 0; i < 5; i++) {
      const z = i % 2 ? 74 : 38;
      __walk(-35,z); __walk(-38.4,z);
      levels.push(P.pos.y);
      if (i < 4) {
        const next = i % 2 ? 69 : 43;
        __walk(-38.4,next); __walk(-35,next);
      }
    }
    __walk(-38.4,68); __walk(-39,68);
    const time = __dbg.clock - start, top = G.solo.top;
    const b = document.querySelector('#solo-key')?.getBoundingClientRect();
    const badge = !!b && b.width > 0 && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight;
    __walk(-39,69.4);
    let turn = false, ladder = false;
    for (let i = 0; i < 1150; i++) {
      __step(1,1);
      if (P.clb?.rev) turn = true;
      if (P.lad) ladder = true;
      if (ladder && !P.lad && P.ground) break;
    }
    const floor = P.pos.toArray();
    // 帰りのはしごから続けて歩く。門の前で待っても戦闘にはならない。
    for (const [x,z] of [[-30,66],[-14,66],[-14,62],[3,62],[3,70],[17,70],[17,76],[19,76],
      [19,84],[21,86],[31,86],[31,89],[42,89],[42,86],[50.4,86]]) __walk(x,z);
    const door = G.solo.root.getObjectByName('rug-door');
    __step(22);
    const moving = door.visible && door.position.y < 0;
    __step(80);
    const open = !door.visible && !G.cine.active && !document.querySelector('#solo-key');
    for (let i = 0; i < 200 && !G.cine.active; i++) __step(1,.95,-.3);
    const intro = G.cine.active;
    if (intro) document.querySelector('#cine-skip').click();
    return { levels,time,top,badge,turn,ladder,floor,moving,open,intro,boss:G.boss.enemy?.name };
  });
  ok(route.levels.every((h,i) => Math.abs(h - (7 + 7.2*i)) < .01) && route.badge &&
    route.top === 'かぎ 1/1' && route.turn && route.ladder && route.floor[1] === 0, '床から鍵までの秒数と帰りのはしご', route);
  ok(route.moving && route.open && route.intro && route.boss === 'おもちゃ箱キング',
    '鍵を持って門へ歩き、開錠して星のラグに入ると紹介ムービーからボス戦へ');
}).catch(err => { console.error(err); process.exitCode = 1; });
