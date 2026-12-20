// 仕事4。床からの通し歩きはゲームの1/60秒ごとに入力する。撮影だけは場所を指定して開始。
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' || m.text().includes('[solo.js]')) errors.push(m.text()); });
    const ok = (pass, name, result = '') => {
      console.log(pass ? 'OK' : 'NG', name, JSON.stringify(result));
      if (!pass) process.exitCode = 1;
    };
    await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript',
      path: __dirname + '/.cache/three.min.js' }));
    await require('./font.js')(page);
    await page.goto('http://localhost:8765/index.html?mock');
    await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title');
    await page.click('#title'); await page.click('#h-solo');
    await page.evaluate(() => {
      const G = PenGame, start = G.solo.start;
      __dbg.freeze(true);
      window.__soloSeed = 3080;
      G.solo.start = run => {
        window.__run = run;
        run.spawn = __spawn;
        return start(run);
      };
      window.__step = (n, x = 0, z = 0, jump = false) => {
        __dbg.step(n, { move: { x, z }, jump });
        __run.update(n / 60, G);
      };
      window.__start = (x, z, y = 0, desk = false) => {
        if (G.solo.running) G.solo.end('quit');
        window.__spawn = { x, z, y, yaw: 0 };
        document.querySelector('#solo-go').click();
        if (!desk) {
          for (const e of G.enemy.list) e.damage(100);
          __step(121);
        }
        return G.player;
      };
      // 戦闘の待ち時間は含めない。経路上で新しく出る敵も除いて、移動だけ測る。
      window.__walk = (x, z, jump = false) => {
        const P = G.player, p = P.pos;
        for (let i = 0; i < 2400; i++) {
          const dx = x - p.x, dz = z - p.z, len = Math.hypot(dx, dz);
          if (len < .1 && !P.lad && !P.clb) return;
          const u = dx / len, v = dz / len;
          const up = jump && P.ground && G.col.groundAt(p.x + 2 * u, p.z + 2 * v, p.y + 1.2) > p.y + .4;
          __step(1, u, v, up);
          if (G.enemy.list.length) G.enemy.clear();
        }
        throw new Error('進めない ' + [x, z] + ' 現在 ' + p.toArray() + ' ' + G.solo.top);
      };
    });
    // 影の描画も含めて数える。部屋の全景では、同じ画角に入口・奥・本棚の敵を入れる。
    // step だけだと装備の火花の寿命が進まない。各視点で試合の時計を動かしてから測る。
    for (const [name, spawn, from, to] of [
      ['ghost-front', [-5.4, 10.83], [-4, 6.3, 28], [-4, 5.3, 10]],
      ['ghost-side', [20, -8], [31, 3.8, -8.6], [13, 4, -7.5]],
      ['ghost-chair', [29, -2], [35, 6, 15], [29, 6.8, -2]],
      ['ghost-rail', [16, 10, 12], [16.5, 15.4, 5], [16.5, 13.6, 13]],
      ['ghost-cup', [10, -4, 12], [9, 23, -2], [13, 17.5, -6.8]],
      ['view', [16, 9, 12, true], [13, 21, 8], [14, 6, 61]],
      ['desk', [-12, 36], [-6, 5, 41], [2, 11.6, 8]],
      ['bed', [66, 76], [64, 5.3, 66], [79, 7, 91]],
      ['shelf', [-21, 80], [6, 4.7, 78], [-32, 20, 63]],
      ['top', [-35, 42, 42.8], [-33, 49, 46], [7, 9, 47]],
      ['map', [-36, 84, 9.2]],
    ]) {
      const ghost = name.startsWith('ghost-');
      const t = await page.evaluate(({ spawn, ghost }) => {
        if (ghost) {
          // 家具の確認は戦闘や火花を出さず、時計を止めたまま撮る。
          __start(spawn[0], spawn[1], spawn[2], true);
          PenGame.enemy.clear();
          __step(1);
          __dbg.camTick(1); // ホームの霧を、今いる高さの霧に更新する。
          return;
        }
        __start(...spawn); __dbg.freeze(false);
        return __dbg.clock;
      }, { spawn, ghost });
      if (!ghost) await page.waitForFunction(t => {
        if (__dbg.clock - t < .8) return false;
        __dbg.freeze(true); return true;
      }, t, { timeout: 90000 });
      const view = await page.evaluate(({ name, from, to }) => {
        const G = PenGame, { THREE, scene, renderer } = G;
        const canvas = renderer.domElement, width = canvas.width, height = canvas.height;
        const map = name === 'map';
        const camera = map ? new THREE.OrthographicCamera(-70, 70, 59, -59, .1, 180) :
          new THREE.PerspectiveCamera(59, 2, .1, 220);
        const fog = scene.fog;
        if (map) {
          camera.position.set(22, 70, 43); camera.up.set(0, 0, -1); camera.lookAt(22, 0, 43);
          // 全体図では霧と区画の非表示を外し、遠くのおもちゃも含めた負荷を測る。
          scene.fog = null;
          for (const name of ['desk','floor','maze','shelf','bed','train','bridge','car','ball','blocks','rug']) {
            G.solo.root.getObjectByName(name).visible = true;
          }
        } else {
          camera.position.set(...from); camera.lookAt(...to);
        }
        renderer.setSize(1400, map ? 1180 : 700, false);
        const info = renderer.info;
        info.autoReset = false; info.reset(); renderer.render(scene, camera); info.autoReset = true;
        const { calls, triangles } = info.render;
        const visible = G.enemy.list.filter(e => e.mesh.visible &&
          e.pos.clone().project(camera).toArray().every(t => Math.abs(t) <= 1)).length;
        let image;
        if (map) {
          // 同じ地形の当たりから最上面を読み、低いおもちゃ、高架、机、本棚を色分けする。
          const sheet = document.createElement('canvas'), c = sheet.getContext('2d');
          sheet.width = 1400; sheet.height = 1260;
          c.drawImage(canvas, 0, 0);
          const bands = [[.4,'#65d7a8','段差'], [3,'#309dff','おもちゃ・高架'], [9,'#ac78ff','家具'],
            [20,'#f68a34','本棚・帰りの坂']];
          c.globalAlpha = .39;
          for (let x = 20; x < 1380; x += 4) for (let y = 20; y < 1160; y += 4) {
            const h = G.col.groundAt((x - 478) / 10, (y - 158) / 10);
            if (h < .4) continue;
            c.fillStyle = bands[h >= 20 ? 3 : h >= 9 ? 2 : h >= 3 ? 1 : 0][1];
            c.fillRect(x, y, 4, 4);
          }
          c.globalAlpha = 1;
          c.fillStyle = '#172942'; c.fillRect(0, 1180, 1400, 80);
          c.font = 'bold 24px "M PLUS Rounded 1c", sans-serif';
          for (const [i, [h, color, label]] of bands.entries()) {
            c.fillStyle = color; c.fillRect(i * 339 + 30, 1207, 25, 25);
            c.fillStyle = '#ffdaad'; c.fillText(label + ' ' + h + 'm〜', i * 339 + 69, 1230);
          }
          for (const [x,z,label] of [[-30,91,'本だなの入口'],[-32,40,'かぎ 42.8m'],[64.7,70,'門'],
            [-16.5,35,'坂の下'],[6,96,'高架 4.2m'],[36,40,'着地'],[0,0,'つくえ 12m']]) {
            const a = x * 10 + 480, b = z * 10 + 160;
            c.fillStyle = '#172942'; c.fillRect(a - 14, b - 19, c.measureText(label).width + 58, 38);
            c.fillStyle = '#ffe166'; c.beginPath(); c.arc(a, b, 8, 0, 2 * Math.PI); c.fill();
            c.fillText(label, a + 22, b + 9);
          }
          image = sheet.toDataURL();
        } else image = canvas.toDataURL();
        scene.fog = fog;
        renderer.setSize(width, height, false);
        return { name, calls, triangles, visible, image };
      }, { name, from, to });
      const file = ghost ? 'solo-' + name : 'solo-room-' + name;
      fs.writeFileSync(__dirname + '/out/' + file + '.png', Buffer.from(view.image.split(',')[1], 'base64'));
      delete view.image;
      if (name === 'map') ok(view.visible === 17, '17体が画角に入る', view.visible);
      ok(view.calls > 0 && view.calls <= 450 && view.triangles > 0 && view.triangles <= 150000, '描画の重さ', view);
    }
    const guards = await page.evaluate(() => {
      __start(-36, 84, 9.2);
      const list = PenGame.enemy.list.filter(e => e.pos.x < -30);
      return list.map(e => [e.name, +e.pos.y.toFixed(1), e.ground]);
    });
    ok(guards.length === 2 && guards.some(([n,y,g]) => g && n === 'ダンボール兵' && y === 9.2) &&
      guards.some(([n,y,g]) => g && n === 'けしごむ砲兵' && y === 14.6), '棚に兵と上の本から撃つ砲兵', guards);
    const edges = await page.evaluate(() => {
      const G = PenGame;
      return [
        [-24, 78, -1, 0, -29.5], [66, 90, 1, 0, 69.5], [5.5, 19, 0, -1, 12.68],
        [60, -8, 0, -1, -13.5], [85, 31, 1, 0, 88.5], [85, 60, 1, 0, 89.5],
        [16.5, 9, 0, 1, 11.5, 12], [3, 98.8, 0, 1, 99.5], [-39, 95, 0, 1, 99.5, 42.8],
      ].map(([x, z, dx, dz, boundary, y = 0]) => {
        const P = __start(x, z, y);
        G.enemy.clear();
        __step(120, dx, dz); __step(120, dx, dz, true);
        return [dx ? P.pos.x : P.pos.z, boundary, P.pos.y, y];
      });
    });
    ok(edges.every(([a, b, y, h]) => Math.abs(a - b) < .05 && Math.abs(y - h) < .05),
      '本棚・ベッド・引き出し・窓・ドア・見晴らし台の柵・壁3か所を跳び越せない', edges);
    // 仕事6a。右からいすの下を通り、机の脚の間に入って同じ道を戻る。
    const furniture = await page.evaluate(() => {
      const G = PenGame, P = __start(36, -2);
      G.enemy.clear();
      __walk(29, -2);
      const seat = G.col.ceilAt(P.pos.x, P.pos.z, P.pos.y);
      __step(120, -1);
      const inside = P.pos.toArray();
      __walk(36, -2);
      const outside = P.pos.toArray();
      const Q = __start(-26, 0, 6);
      __walk(-16, 0);
      const under = Q.pos.toArray();
      // 落ちたあとは奥の板の左端を回り込み、右の脚の間から外へ。
      __walk(-21.7, 0); __walk(-21.7, -8.2); __walk(25, -8.2);
      return { seat, back: G.col.ceilAt(33, -2, 7.2), inside, outside, under, exit: Q.pos.toArray() };
    });
    ok(furniture.seat === 5.7 && furniture.back === 10.2 && furniture.inside[0] === 19 &&
      furniture.inside[1] === 0 && furniture.outside[0] > 35.8 && furniture.outside[1] === 0,
      'いすの下をくぐり、右の脚の間から引き出しの横まで入って戻れる', furniture);
    ok(furniture.under[1] === 0 && furniture.exit[0] > 24.8 && furniture.exit[1] === 0,
      '左の収納箱から机の下へ降りても歩いて出られる');
    const toys = await page.evaluate(() => {
      // ドミノの列（z = 36 と 46）の間の平らな床からボールへ。
      const G = PenGame, P = __start(86, 42.4);
      G.enemy.clear();
      __step(120, -1);
      const roofs = [-19.7, -13.3].map(x => [1.45, 1, .5, 0].map(d => G.col.groundAt(x + d, 46 + d)));
      return { roofs, distance: Math.hypot(P.pos.x - 78, P.pos.z - 43), y: P.pos.y, top: G.col.groundAt(78, 43) };
    });
    ok(toys.roofs.every(row => row.join() === '3.6,4.1,4.6,5'), '塔の屋根の角では浮かず、中央ほど高い', toys.roofs);
    ok(toys.y === 0 && toys.distance > 2.5 && toys.distance < 3.5 && toys.top === 9,
      '床ではボールの近くまで寄れて、上には乗れる', toys);
    await page.setViewportSize({ width: 667, height: 375 });
    const route = await page.evaluate(() => {
      const G = PenGame, P = __start(-16.5, 35), start = __dbg.clock;
      G.enemy.clear();
      __walk(-17.5, 63); __walk(-23, 67); __walk(-24, 83);
      __walk(-28.6, 85); __walk(-28.6, 91); __walk(-35, 91);
      const base = __dbg.clock;
      const levels = [P.pos.y];
      for (let i = 0; i < 8; i++) {
        const dir = i % 2 ? 1 : -1;
        if (i) __walk(-36, 43 - dir * 45);
        __walk(-36, 43 + dir * 49, true);
        __walk(-38.1, 43 + dir * 49);
        levels.push(P.pos.y);
      }
      __walk(-38.3, 89); __walk(-32, 40);
      const key = __dbg.clock, top = G.solo.top;
      const icon = document.querySelector('#solo-key'), b = icon?.getBoundingClientRect();
      const badge = !!b && getComputedStyle(icon).visibility === 'visible' && b.width > 0 && b.left >= 0 &&
        b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight;
      for (let i = 0; i < 600 && !P.sld; i++) __step(1, 1);
      const slide = !!P.sld;
      for (let i = 0; i < 600 && P.sld; i++) __step(1);
      const floor = __dbg.clock, landing = P.pos.toArray();
      __walk(41, 40); __walk(44, 53); __walk(57, 55);
      __walk(66.3, 62); __walk(66.2, 68.4);
      const goal = G.solo.top, end = __dbg.clock;
      const door = G.solo.root.getObjectByName('rug-door');
      __step(30);
      const moving = door.visible && door.position.y < 0;
      __step(120);
      const waiting = !door.visible && !G.cine.active && G.solo.running;
      for (let i = 0; i < 120 && !G.cine.active; i++) __step(1, -1);
      const open = waiting && P.pos.x < 63 && !document.querySelector('#solo-key');
      return { levels, top, badge, slide, landing, goal, moving, open,
        intro: G.cine.active && G.solo.running, time: end - start,
        parts: [base - start, key - base, floor - key, end - floor] };
    });
    ok(route.levels.every((y, i) => Math.abs(y - (9.2 + 4.2 * i)) < .01) &&
      route.top === 'かぎ 1/1' && route.badge && route.slide && route.landing[1] < .1, '本棚から鍵と帰りの定規', route);
    ok(route.time >= 180, '坂の下→本棚→門の歩行秒（戦闘なし）', route.time);
    ok(route.goal === '星のラグへ' && route.moving && route.open && route.intro,
      '鍵で開錠、門の前で待っても終わらず、中に入ると紹介ムービー');
    await page.setViewportSize({ width: 844, height: 390 });
    const alternate = await page.evaluate(() => {
      const G = PenGame, P = __start(-28.5, 91);
      G.enemy.clear();
      __walk(-35, 91);
      const heights = [];
      for (let i = 0; i < 8; i++) {
        const dir = i % 2 ? 1 : -1;
        if (i) __walk(-38.3, 43 - dir * 45);
        __walk(-30.8, 43 - dir * 41);
        __walk(-30.8, 43 + dir * 54, true);
        __walk(-38.3, 43 + dir * 54);
        heights.push(P.pos.y);
      }
      // 上からもつかまれるので、はしごの幅の外に出て落ちてからやり直す。
      __walk(-38.3, 82); __walk(-28.5, 82);
      for (let i = 0; i < 180 && !P.ground; i++) __step(1);
      const floor = P.pos.y, t = __dbg.clock;
      __walk(-28.5, 84); __walk(-32, 84); __walk(-32, 40);
      return { heights, floor, retry: __dbg.clock - t, top: G.solo.top,
        badge: document.querySelector('#solo-key')?.checkVisibility({ visibilityProperty: true }) };
    });
    ok(alternate.heights.join() === route.levels.slice(1).join() && alternate.floor === 0 &&
      alternate.retry < 60 && alternate.badge && alternate.top === 'かぎ 1/1', '積み木と本の階段で登り、落ちても1分以内で戻れる', alternate);
    const descent = await page.evaluate(() => {
      const P = __start(-32, 91, 9.2);
      PenGame.enemy.clear();
      let turn = false, ladder = false;
      for (let i = 0; i < 280; i++) {
        __step(1, 1);
        if (P.clb?.rev) turn = true;
        if (P.lad) ladder = true;
        // 着地のあとも進み続けると、はしごの向かいの台に乗る。
        if (ladder && !P.lad && P.ground) break;
      }
      return { turn, ladder, landed: P.ground && !P.lad, y: P.pos.y };
    });
    ok(descent.turn && descent.ladder && descent.landed && descent.y === 0, '1段目から黄色いはしごをつかんで下りる', descent);
    const side = await page.evaluate(() => {
      const P = __start(-31.5, 0, 42.8);
      __walk(-28, 0);
      __step(150);
      const box = P.pos.y;
      __walk(-28, 18);
      return [box, P.pos.y];
    });
    ok(side[0] === 6 && side[1] === 0, '本棚から机の横へ落ちても収納箱から床へ抜けられる', side);
    const bridge = await page.evaluate(() => {
      const G = PenGame, P = __start(-15, 96);
      G.enemy.clear();
      const heights = new Set();
      for (let i = 0; i < 560; i++) {
        __step(1, 1);
        if (P.ground) heights.add(P.pos.y.toFixed(1));
      }
      return { heights: [...heights], p: P.pos.toArray() };
    });
    ok(bridge.heights.join() === '0.0,1.4,2.8,4.2' && bridge.p[0] > 26 && !bridge.p[1], '高架から床へ', bridge);
    ok(!errors.length, '最後までエラーなし', errors);
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
