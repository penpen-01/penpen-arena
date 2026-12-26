// 仕事1。実際のカードから開始。移動・戦闘は時計を止めて1コマずつ、クリア待ちは本体の時計で。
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
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', path: __dirname + '/.cache/three.min.js' }));
    await require('./font.js')(p);
    await p.addInitScript(() => localStorage.getItem('penpen-save') || localStorage.setItem('penpen-save', JSON.stringify({ eq: { head: 'none', body: 'none', weapon: 'burning_sword', sub: 'none' } })));   // 装備なしで測る（装備の効果と形の細かさが混ざらないように）
    await p.goto('http://localhost:8765/index.html?mock');
    await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title');
    await p.click('#t-tap');
    await p.click('#h-solo');
    for (const [width, height] of [[667, 375], [844, 390]]) {
      await p.setViewportSize({ width, height });
      await p.waitForSelector('#solo-go');
      const fits = await ev(() => {
        const body = document.querySelector('#h-cb'), button = body.querySelector('#solo-go');
        const b = button.getBoundingClientRect();
        return button.textContent.includes('しゅっぱつ子供部屋のダンジョン') && body.querySelector('#msg') &&
          b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight &&
          [...body.querySelectorAll('.stg')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= b.top; });
      });
      ok(fits, 'カードが画面におさまる ' + width + '×' + height);
    }

    // 最初の1コマより前に置き場所を読む。やめたあとは同じカードからもう一度遊ぶ。
    async function start(seed) {
      await ev(seed => { __dbg.freeze(true); window.__soloSeed = seed; }, seed);
      await p.click('#solo-go');
      await p.waitForFunction(() => PenGame.gs === 'play' && PenGame.mode === 'solo');
      return ev(() => PenGame.enemy.list.map(e => e.pos.toArray()));
    }
    const quit = () => ev(() => PenGame.solo.end('quit'));
    const first = await start(17);
    const initial = await ev(() => ({ p: PenGame.player.pos.toArray(), top: PenGame.solo.top,
      soldiers: PenGame.enemy.list.every(e => e.name === 'ダンボール兵' && e.r === .55 && e.h === 1.5 && e.hp === 30 && e.weight === 1 && e.grab) }));
    ok(initial.p[1] === 12 && initial.top === 'のこり ' + first.length && initial.soldiers, 'しゅっぱつで机の上に立つ・敵・残りの数', initial);
    await quit();
    const other = await start(1247);
    // 鉛筆の奥から出る兵。20m 以上追ったあとは障害物で足止めされずに戻れるか。
    const home = await ev(() => {
      const [e, ...rest] = PenGame.enemy.list;
      for (const o of rest) o.remove();
      const x = e.pos.x, z = e.pos.z;
      e.pos.set(20, 12, 9);
      let nearest = Infinity;
      for (let i = 0; i < 850; i++) {
        __dbg.step(1);
        nearest = Math.min(nearest, Math.hypot(e.pos.x - x, e.pos.z - z));
      }
      return { start: Math.hypot(20 - x, 9 - z), nearest };
    });
    ok(home.start > 20 && home.nearest < .4, '遠くまで追った兵が出た所へ戻る', home);
    await quit();
    const same = await start(17);
    ok(JSON.stringify(first) === JSON.stringify(same) && JSON.stringify(first) !== JSON.stringify(other), '種と置き場所', { first, other });
    ok([first, other].every(a => a.length >= 4 && a.length <= 6 && a.every(([x, y, z], i) =>
      y === 12 && Math.hypot(x - initial.p[0], z - initial.p[2]) > 10 &&
      a.every(([u, , v], j) => i === j || Math.hypot(x - u, z - v) >= 1.1))), '4〜6体・天板の上で開始地点から10mをこえ、重ならない');

    // step だけでは剣の火の粉の寿命が進まない。前の回の分が消え、ふだんの描画になってから測る。
    const t0 = await ev(() => { __dbg.freeze(false); return __dbg.clock; });
    await p.waitForFunction(t => __dbg.clock >= t + .8 && document.querySelector('#top').textContent === PenGame.solo.top, t0);
    await ev(() => __dbg.freeze(true));
    await p.screenshot({ path: out + 'solo-desk.png' });

    // 全員と机全体を上から画角に入れる。影の描画の直後の自動リセットを止めて合算する。
    const cost = await ev(() => {
      const { camera, renderer, scene, enemy } = PenGame;
      camera.position.set(0, 49, 6); camera.lookAt(0, 12, 0);
      const info = renderer.info;
      info.autoReset = false; info.reset(); renderer.render(scene, camera); info.autoReset = true;
      const { calls, triangles } = info.render;
      const visible = enemy.list.filter(e => {
        const a = e.pos.clone().project(camera);
        return e.mesh.visible && Math.max(Math.abs(a.x), Math.abs(a.y), Math.abs(a.z)) < 1;
      }).length;
      let parts = 0, outlines = 0, shadows = 0, tris = 0;
      enemy.list[0].mesh.traverse(m => {
        if (!m.isMesh) return;
        if (m.userData.ol) outlines++; else parts++;
        if (m.castShadow) shadows++;
        tris += (m.geometry.index || m.geometry.attributes.position).count / 3;
      });
      return { calls, triangles, visible, parts, outlines, shadows, tris };
    });
    ok(cost.visible === 6 && cost.calls > 0 && cost.calls <= 450 && cost.triangles > 0 && cost.triangles <= 150000, '全6体を映した重さ（影こみ）', cost);
    ok(cost.parts <= 12 && cost.outlines <= 4 && cost.shadows <= 2 && cost.tris <= 1500, '1体の部品・輪郭線・影・三角形');

    // 地形だけを見る。場所を直接変えず、歩いてノートと四辺へ。
    const terrain = await ev(() => {
      const G = PenGame, P = G.player, step = __dbg.step;
      G.enemy.clear();
      const walk = (n, x, z, jump = false) => step(n, { move: { x, z }, jump });
      const ledge = G.col.list.find(c => c.ledge);
      walk(56, 0, -1);
      let climbing = false;
      for (let i = 0; i < 100; i++) {
        walk(1, 1, 0);
        if (P.clb) climbing = true;
        if (climbing && P.ground && !P.clb) break;
      }
      const climb = { climbing, y: P.pos.y, top: ledge && ledge.h, ground: P.ground };
      walk(55, -1, 0); walk(56, 0, 1);
      const edges = [];
      for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (z && P.pos.x < -20) walk(60, 1, 0);
        walk(450, x, z);
        const before = P.pos.toArray();
        walk(120, x, z, true);
        edges.push([before, P.pos.toArray()]);
      }
      return { climb, edges };
    });
    ok(terrain.climb.climbing && terrain.climb.y === terrain.climb.top && terrain.climb.ground, '歩くだけで ledge のノートによじ登る', terrain.climb);
    terrain.edges.forEach((edge, i) => {
      const sign = i % 2 ? -1 : 1;
      ok(edge.every(([x, y, z]) => y === 12 && (i < 2 ? x * sign > 20 && Math.abs(x) < 23 : z * sign > 9 && Math.abs(z) < 13)),
        ['右', '左', '手前', '奥'][i] + 'のふちに歩き続けて跳んでも落ちない', edge);
    });
    await quit();

    // 同じ兵をカメラで4回撮る。4枚目は本体が予告の星と輪を描いたコマ。
    await start(17);
    await ev(() => {
      const G = PenGame, [e, ...others] = G.enemy.list;
      for (const o of others) o.remove();
      e.pos.set(-9, 12, 1); e.yaw = -Math.PI / 2;
      const E = G.enemy, tell = E.tell, strike = E.strike;
      window.__tells = []; window.__stabs = [];
      E.tell = (...args) => { __tells.push(__dbg.clock); return tell(...args); };
      E.strike = (...args) => { __stabs.push(__dbg.clock); return strike(...args); };
      window.__restore = () => { E.tell = tell; E.strike = strike; };
      const sheet = document.createElement('canvas'), c = sheet.getContext('2d');
      sheet.width = 1160; sheet.height = 416;
      c.fillStyle = '#162e51'; c.fillRect(0, 0, sheet.width, sheet.height);
      window.__panel = (i, angle, label) => {
        const { camera, scene, renderer } = G, canvas = renderer.domElement;
        const a = e.yaw + angle, dist = i === 3 ? 2.8 : 2.4, y = e.pos.y + (i === 3 ? 1.04 : .82);
        camera.position.set(e.pos.x + Math.sin(a) * dist, y + .63, e.pos.z + Math.cos(a) * dist);
        camera.lookAt(e.pos.x, y, e.pos.z);
        renderer.render(scene, camera);
        const w = canvas.height * 284 / 376;
        c.drawImage(canvas, (canvas.width - w) / 2, 0, w, canvas.height, i * 290 + 3, 3, 284, 376);
        c.fillStyle = '#ffcf62'; c.textAlign = 'center'; c.font = 'bold 19px "M PLUS Rounded 1c", sans-serif';
        c.fillText(label, i * 290 + 145, 405);
        if (i === 3) return sheet.toDataURL();
      };
      __dbg.step(1);
      __panel(0, 0, 'まえ'); __panel(1, -Math.PI / 2, 'よこ'); __panel(2, Math.PI, 'うしろ');
    });
    await ev(() => {
      const e = PenGame.enemy.list[0], p = PenGame.player.pos;
      // ペンペンの剣が手前に写りこまないよう、背後から来る兵を槍の側から撮る。
      e.pos.set(p.x - 1.85, p.y, p.z); e.yaw = Math.PI / 2;
      __dbg.freeze(false);
    });
    await p.waitForFunction(() => {
      if (__tells.length < 1 || __dbg.clock - __tells[0] < .13) return false;
      __dbg.freeze(true); return true;
    });
    const photo = await ev(() => __panel(3, -1, '突きのよこく'));
    fs.writeFileSync(out + 'solo-danboru.png', Buffer.from(photo.split(',')[1], 'base64'));
    const cancel = await ev(() => {
      const G = PenGame, e = G.enemy.list[0], hp = G.player.hp;
      const before = e.state;
      __dbg.applyHit(e, 3, G.player, G.util.V3(0, 0, 1), null, 1);
      __dbg.step(1);
      const stopped = e.busy && e.state !== 'attack';
      __dbg.step(25);
      return before === 'attack' && stopped && hp === G.player.hp && __stabs.length === 0;
    });
    ok(cancel, '予告中にひるむと取り消す');
    await quit();

    await start(17);
    await ev(() => {
      const [e, ...others] = PenGame.enemy.list;
      for (const o of others) o.remove();
      e.pos.set(-9, 12, 1); e.yaw = -Math.PI / 2;
      __tells.length = __stabs.length = 0;
    });
    const approach = await ev(() => {
      const G = PenGame, e = G.enemy.list[0], hp = G.player.hp;
      for (let n = 0; n < 150 && !__tells.length; n++) __dbg.step(1);
      const dist = G.player.pos.distanceTo(e.pos);
      __dbg.step(29);
      const before = G.player.hp, state = e.state;
      __dbg.step(1);
      return { dist, hp, before, state, after: G.player.hp, time: __stabs[0] - __tells[0] };
    });
    ok(approach.dist <= 1.9 && approach.state === 'attack' && approach.hp === approach.before &&
      approach.after === approach.hp - 8 && Math.abs(approach.time - .5) < .001, '近づいて予告から0.5秒で突く', approach);
    await ev(() => { __dbg.step(106); });
    ok(await ev(() => __tells.length === 1), '戻り0.4秒と待ち1.4秒は次の予告を出さない');
    await ev(() => __restore());
    await quit();

    await start(17);
    const crowd = await ev(() => {
      const G = PenGame, p = G.player.pos, group = G.enemy.list.slice(0, 3);
      group.forEach((e, i) => {
        const yaw = i * Math.PI * 2 / 3;
        e.pos.set(p.x - 1.5 * Math.sin(yaw), p.y, p.z - 1.5 * Math.cos(yaw)); e.yaw = yaw;
      });
      let max = 0;
      for (let n = 0; n < 180; n++) {
        __dbg.step(1);
        max = Math.max(max, G.enemy.list.filter(e => e.state === 'attack').length);
      }
      return max;
    });
    ok(crowd === 2, '3体で囲んでも同時攻撃は2体まで', crowd);
    await quit();

    await start(17);
    const shield = await ev(() => {
      const G = PenGame, [a, b, c, d, f] = G.enemy.list;
      function hit(e, kb, ub = false) {
        e.yaw = Math.PI;
        __dbg.applyHit(e, 5, G.player, G.util.V3(0, 0, kb), null, 1, false, { ub });
        return e.hp;
      }
      const hp = [hit(a, 1), hit(a, 1), hit(b, -1), hit(c, 6), hit(c, 1), hit(d, 1, true)];
      hit(f, 1); __dbg.step(149);
      hp.push(hit(f, 1)); __dbg.step(2); hp.push(hit(f, 1));
      return hp;
    });
    ok(shield.join() === '30,25,25,25,20,25,25,25', '盾の初回・2回目・背後・強打とその後・つかみ・2.5秒の前後', shield);

    const clear = await ev(() => {
      const G = PenGame, counts = [];
      for (const e of G.enemy.list) {
        e.damage(100);
        counts.push(G.solo.top);
      }
      const clock = __dbg.clock;
      __dbg.freeze(false);
      return { counts, clock };
    });
    ok(clear.counts.join() === 'のこり 5,のこり 4,のこり 3,のこり 2,のこり 1,つくえの上 クリア！', '倒れた瞬間に残りが減る', clear.counts);
    await p.waitForFunction(() => document.querySelector('#top').textContent === 'つくえの上 クリア！');
    await p.waitForFunction(() => document.querySelector('#top').textContent === 'じょうぎの坂へ', null, { timeout: 120000 });
    const open = await ev(t => {
      const G = PenGame;
      __dbg.freeze(true);
      const dt = __dbg.clock - t, arrow = G.solo.root.getObjectByName('ramp-arrow').visible;
      __dbg.step(125, { move: { x: 0, z: 1 } });
      return { dt, arrow, running: G.solo.running, enemies: G.enemy.list.length, slide: !!G.player.sld };
    }, clear.clock);
    ok(open.dt >= 2 && open.arrow && open.running && !open.enemies && open.slide, '2秒後に坂が開いて同じ回のまま滑り出す', open);
    await quit();
    ok(errors.length === 0, '最後までエラーなし', errors);
    console.log(ng.length ? 'NG ' + ng.length + '件' : 'ぜんぶOK');
    if (ng.length) process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
