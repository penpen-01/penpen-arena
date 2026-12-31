// 仕事4。床からの通し歩きはゲームの1/60秒ごとに入力する。撮影だけは場所を指定して開始。
const { chromium } = require('playwright');
const fs = require('fs');

// 王冠・マントの細かさに左右されず、同じ装備でマップの重さを測る。
async function prepare(page) {
  await require('./font.js')(page);
  await page.addInitScript(() => localStorage.setItem('penpen-save', JSON.stringify({
    eq: { head: 'none', body: 'none', weapon: 'burning_sword', sub: 'none' },
  })));
}

async function room(checks, video) {   // video：録画を入れるフォルダー（あれば試合の画面を録る）
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const size = { width: 844, height: 390 }, page = await browser.newPage({ viewport: size, deviceScaleFactor: +process.env.DPR || 1, hasTouch: true, ...(video ? { recordVideo: { dir: video, size } } : {}) });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' || m.text().includes('[solo.js]')) errors.push(m.text()); });
    const ok = (pass, name, result = '') => {
      console.log(pass ? 'OK' : 'NG', name, JSON.stringify(result));
      if (!pass) process.exitCode = 1;
    };
    await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript',
      path: __dirname + '/.cache/three.min.js' }));
    await prepare(page);
    await page.goto('http://localhost:8765/index.html?mock');
    await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title');
    await page.click('#t-tap'); await page.click('#h-solo'); await page.waitForSelector('#solo-go');
    await page.evaluate(() => {
      const G = PenGame, start = G.solo.start;
      __dbg.freeze(true); Object.assign(PenLoot.DROP, { heal: 0, hurt: 0, sta: 0, atk: 0 });   // 回復のおとし物はくじなので、テストでは出さない（体力の数が変わるため）
      window.__soloSeed = 3080;
      G.solo.start = run => {
        window.__run = run;
        run.spawn = __spawn;
        return start(run);
      };
      window.__loot = () => G.solo.root.getObjectByName('loot').userData.loot;
      window.__opened = () => __loot().chests.filter(c => c.opened).map(c => c.o.name.replace('-chest', ''));   // 開けた宝箱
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
          __dbg.fx(2);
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
          const up = jump && P.ground && G.col.groundAt(p.x + 1.3 * u, p.z + 1.3 * v, p.y + 2) > p.y + .4;
          __step(1, u, v, up);
          if (G.enemy.list.length) G.enemy.clear();
        }
        throw new Error('進めない ' + [x, z] + ' 現在 ' + p.toArray() + ' ' + G.solo.top);
      };
    });
    await checks(page, ok);
    ok(!errors.length, '最後までエラーなし', errors);
  } finally {
    await browser.close();
  }
}
module.exports = room;
module.exports.prepare = prepare;

if (require.main === module) room(async (page, ok) => {
    // 影の描画も含めて数える。
    // step だけだと装備の火花の寿命が進まない。各視点で試合の時計を動かしてから測る。
    for (const [name, spawn, from, to] of [
      ['ghost-front', [-5.4, 10.83], [-4, 6.3, 28], [-4, 5.3, 10]],
      ['ghost-side', [20, -8], [31, 3.8, -8.6], [13, 4, -7.5]],
      ['ghost-chair', [29, -2], [35, 6, 15], [29, 6.8, -2]],
      ['ghost-rail', [16, 10, 12], [16.5, 15.4, 5], [16.5, 13.6, 13]],
      ['ghost-cup', [10, -4, 12], [9, 23, -2], [13, 17.5, -6.8]],
      ['view', [16, 9, 12, true], [13, 21, 8], [14, 6, 61]],
      ['desk', [-12, 36], [-6, 5, 41], [2, 11.6, 8]],
      ['bed', [57, 12], [43, 12, 21], [76, 7, 3]],
      ['tower', [-21, 80], [6, 4.7, 78], [-32, 17, 63]],
      ['top', [-35, 60, 30], [-33, 36, 46], [7, 9, 47]],
      ['map', [-36, 62, 7]],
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
          for (const name of ['desk','floor','tower','bed','castle','track','dresser','rug']) {
            G.solo.root.getObjectByName(name).visible = true;
          }
        } else {
          camera.position.set(...from); camera.lookAt(...to);
        }
        renderer.setSize(1400, map ? 1180 : 700, false);
        const info = renderer.info;
        info.autoReset = false; info.reset(); renderer.render(scene, camera); info.autoReset = true;
        const { calls, triangles } = info.render;
        const visible = G.enemy.list.filter(e => e.mesh?.visible &&
          e.pos.clone().project(camera).toArray().every(t => Math.abs(t) <= 1)).length;
        let image;
        if (map) {
          // 同じ地形の当たりから最上面を読み、低いおもちゃ、城、机、本棚を色分けする。
          const sheet = document.createElement('canvas'), c = sheet.getContext('2d');
          sheet.width = 1400; sheet.height = 1260;
          c.drawImage(canvas, 0, 0);
          const bands = [[.4,'#65d7a8','段差'], [3,'#309dff','おもちゃ'], [9,'#ac78ff','家具'],
            [20,'#f68a34','塔・タンス']];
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
          for (const [x,z,label] of [[-35.4,75.5,'本だなの入口'],[-39,68,'かぎ 43m'],[52,86,'門'],
            [-16.5,35,'坂の下'],[34.5,35.5,'城の塔 19m'],[70,39,'タンス'],[0,0,'つくえ 12m']]) {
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
      if (name === 'map') ok(view.visible >= 8, '入口・迷路・棚の敵が画角に入る', view.visible);
      ok(view.calls > 0 && view.calls <= 450 && view.triangles > 0 && view.triangles <= 150000, '描画の重さ', view);
    }
    const guards = await page.evaluate(() => {
      __start(-36, 62, 7);
      const list = PenGame.enemy.list.filter(e => e.pos.x < -30 && e.pos.z > 35);
      return list.map(e => [e.name, +e.pos.y.toFixed(1), e.ground]);
    });
    ok(guards.filter(([n]) => n === 'ダンボール兵').length === 2 && guards.filter(([n]) => n === 'ビー玉').length >= 3 &&
      guards.some(([n,y,g]) => g && n === 'けしごむ砲兵長' && y === 30), '塔の坂に兵2体と玉、屋上に番人', guards);
    const edges = await page.evaluate(() => {
      const G = PenGame;
      return [
        [-28, 95, -1, 0, -45.5], [57, 12, 1, 0, 59.5], [16, 14.5, 0, -1, 12.7],
        [29, -9, 0, -1, -13.5], [87, 17, 1, 0, 88.5],
        [16.5, 9, 0, 1, 11.5, 12], [-1, 98.8, 0, 1, 99.5], [-37, 95, 0, 1, 99.5],
      ].map(([x, z, dx, dz, boundary, y = 0]) => {
        const P = __start(x, z, y);
        G.enemy.clear();
        __step(120, dx, dz); __step(120, dx, dz, true);
        return [dx ? P.pos.x : P.pos.z, boundary, P.pos.y, y];
      });
    });
    ok(edges.every(([a, b, y, h]) => Math.abs(a - b) < .05 && Math.abs(y - h) < .05),
      '壁・ベッド・引き出し・窓・見晴らし台の柵・壁3か所を跳び越せない', edges);
    // 仕事6a。右からいすの下を通り、机の脚の間に入って同じ道を戻る。
    const furniture = await page.evaluate(() => {
      const G = PenGame, P = __start(36, -2);
      G.enemy.clear();
      __walk(29, -2);
      const seat = G.col.ceilAt(P.pos.x, P.pos.z, P.pos.y);
      __step(120, -1);
      // 線路の上は東の口からトンネルへ。まくら木の上を通って戻る。
      const tunnel = P.pos.toArray();
      __walk(36, -2);
      const track = P.pos.toArray();
      // 南に寄れば、以前と同じく右の脚の間から引き出しの側板まで歩ける。
      __walk(36, .8); __walk(29, .8);
      __step(120, -1);
      const inside = P.pos.toArray();
      __walk(36, .8);
      const outside = P.pos.toArray();
      const Q = __start(-26, 3.5);
      __walk(-16, 3.5);
      const under = Q.pos.toArray();
      // 落ちたあとは、机の前（南）から外へ。うしろの せまい通路は本でふさいだ（2026-12-31）
      __walk(-19.6, 4.6); __walk(-23.6, 8); __walk(-24, 13.4); __walk(-24, 15); __walk(-10, 15);
      return { seat, back: G.col.ceilAt(33, -2, 7.2), tunnel, track, inside, outside, under, exit: Q.pos.toArray() };
    });
    ok(furniture.tunnel[0] < 16.3 && furniture.tunnel[1] === .14 &&
      furniture.track[0] > 35.8 && furniture.track[1] === .14,
      'いすの下からまくら木の上を歩いてトンネルに入り、同じ道を戻れる', furniture);
    ok(furniture.seat === 5.7 && furniture.back === 10.2 && furniture.inside[0] === 19 &&
      furniture.inside[1] === 0 && furniture.outside[0] > 35.8 && furniture.outside[1] === 0,
      'いすの下をくぐり、右の脚の間から引き出しの横まで入って戻れる', furniture);
    ok(furniture.under[1] === 0 && furniture.exit[2] > 14.8 && furniture.exit[1] === 0,
      'ドールハウスの前から机の下へ入っても歩いて出られる');
    // 机からドールハウスの屋上へは行けない（橋はなくした）。西のふちぎわのあちこちから、向き・ダッシュ・回避・三段ジャンプ（翼）を変えて跳ぶ
    const leap = await page.evaluate(() => {
      const G = PenGame, over = [], tries = []; let P;
      for (const wings of [false, true]) {
        P = __start(-18, 3.5, 12); G.enemy.clear(); __step(5); G.enemy.clear();
        if (wings) { P.setGear('none', 'wings'); __step(2); }
        let top = 0, n = 0;
        for (const z of [-11, -6, 0, 3.5, 7, 11, 11.6]) for (const dodge of [-1, 8, 30]) {
          P.pos.set(-19.5, 12, z); P.vy = 0; P.vel.set(0, 0, 0); P.sta = 100; __step(3); n++;
          for (let i = 0; i < 150; i++) { P.sta = 100; __dbg.step(1, { move: { x: -1, z: 0 }, dash: true, jump: i === 12 || (wings && (i === 30 || i === 48)), dodge: i - 12 === dodge }, true); top = Math.max(top, P.pos.y); if (P.pos.x < -23.4) { over.push([wings, z, dodge, P.pos.toArray()]); break; } }
        }
        tries.push([wings, n, +top.toFixed(2)]);
      }
      return { tries, over };
    });
    // 敵がのこっている間に、ノートの上から三段ジャンプで北のふちを越えると、始めの所へもどす（外では何も始まらず、進めなくなるため）
    const out = await page.evaluate(() => { const G = PenGame, P = __start(-18, 3.5, 12, true); P.setGear('none', 'wings'); __step(2); const top = G.solo.top; P.pos.set(-9, 13.6, -6.5); P.vy = 0; let far = 0; for (let i = 0; i < 180; i++) { P.sta = 100; P.iT = 1; P.hp = 100; __dbg.step(1, i > 19 && i < 90 ? { move: { x: 0, z: -1 }, dash: true, jump: i === 26 || i === 44 || i === 62 } : {}, true); far = Math.min(far, P.pos.z); } return { top, far: +far.toFixed(1), p: P.pos.toArray().map(v => +v.toFixed(1)), after: G.solo.top }; });
    const fell = await page.evaluate(() => { const G = PenGame; __start(-18, 3.5, 12, true); __step(2); const L = G.enemy.list.slice(0, 2), a = G.solo.top; L[0].pos.set(-9, 11, -14.2); L[1].pos.set(-26, 11, 0); for (const e of L) { e.vy = 0; e.ground = false; } for (let i = 0; i < 20; i++) { G.player.hp = 100; G.player.iT = 1; __step(1); } return [a, G.solo.top, L.map(e => e.alive)]; });
    ok(/のこり 6/.test(fell[0]) && /のこり 4/.test(fell[1]) && !fell[2].some(Boolean), '机の外へ落ちた敵は、倒した数に入る', fell);
    ok(/のこり/.test(out.top) && out.far < -13 && out.p[1] === 12 && Math.abs(out.p[2]) < 13 && /のこり/.test(out.after), '敵がのこっている間に つばさで机の外へ出ると、始めの所へもどる', out);
    ok(!leap.over.length && leap.tries[1][2] > leap.tries[0][2] + .5, '机の西のふちを越えて ドールハウスの屋上へは跳べない（翼でも）[翼, 回数, いちばん高い所]', leap);
}).catch(err => { console.error(err); process.exitCode = 1; });
