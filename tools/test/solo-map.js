// 仕事6。床と高所の行き来は、本体の入力と時計を使う。撮影用の視点だけ別に用意。
const fs = require('fs');
const withRoom = require('./solo-room.js');

withRoom(async (page, ok) => {
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const paths = await ev(() => {
    const G = PenGame;
    window.__at = (...args) => {
      const p = __start(...args);
      G.enemy.clear();
      return p;
    };
    window.__path = (...points) => {
      const heights = [];
      for (const [x, z] of points) {
        __walk(x, z);
        heights.push(PenGame.player.pos.y);
      }
      return heights;
    };
    return [[-8, 16, -1], [54, 73, -1], [132, 72, 1]].map(([x, z, sign]) => {
      const p = __at(x, z), hidden = !G.solo.root.getObjectByName('secret').visible;
      __step(40, 0, sign);
      const crawl = p.crawl, ceiling = G.col.ceilAt(p.pos.x, p.pos.z, 0);
      __step(2, 0, sign, true);
      const low = p.crawl && !p.pos.y;
      __step(145, 0, sign);
      return { hidden, crawl, ceiling, low, end: p.pos.toArray(), stand:!p.crawl,
        inside: G.solo.root.getObjectByName('secret').visible };
    });
  });
  ok(paths.every(p => p.crawl && p.low && p.ceiling >= .8 && p.ceiling < 1.6) &&
    paths[0].stand && paths[2].hidden && paths[2].inside && paths[2].stand,
    '机・城・ベッドはほふく。外では秘密の部屋を描かない', paths);
  const maze = await ev(() => {
    const G = PenGame, p = __at(54, 72);
    __path([54, 65], [64, 65]);
    const box = G.solo.top;
    __path([54, 65], [47, 65], [47, 55], [61, 55], [61, 45], [54, 45], [54, 37]);
    return { box, exit: !p.crawl && p.pos.z < 40 };
  });
  ok(maze.exit && maze.box.includes('たからばこ'), '城の下で宝箱を開け、反対側に出る', maze);
  const heal = await ev(() => {
    const G = PenGame, p = __at(132, 72);
    __path([132, 82], [140, 82], [140, 89]);
    const normal = p.hp;
    function hurt() { G.enemy.area(p.pos, 2, { dmg: 40, kb: 0 }); __step(75); }
    hurt();
    const hit = p.hp;
    __walk(138, 92);
    const once = p.hp, msg = G.solo.top;
    __walk(138, 87); __step(120); __walk(138, 92);
    return { normal, hit, once, twice: p.hp, msg, again: G.solo.top };
  });
  ok(heal.hit < heal.normal && heal.once === heal.hit + 30 && heal.once === heal.twice &&
    heal.msg.includes('たからばこ') && heal.msg !== heal.again, '宝箱は初めの一度だけ30回復', heal);
  const tower = await ev(() => {
    __at(37, 72);
    const heights = __path([37, 45.7], [46, 45.7], [46, 40.3], [49, 40.3], [49, 48], [49, 61], [54, 61], [54, 55]);
    return heights;
  });
  ok(tower.includes(4) && tower.includes(8) && tower.at(-1) === 14,'城の階段・坂・縁・はしごで見晴らし台へ', tower);
  const wall = await ev(() => {
    const G = PenGame;
    __at(18, 7, 12);
    const path = __path([26, 7]);
    G.enemy.clear();
    path.push(...__wall());
    return path;
  });
  ok(wall.every(h => h >= 12) && wall.at(-1) === 18,'机から壁に沿い、踊り場を通って本棚へ', wall);
  const stairs = await ev(() => [29, 49].map(x => {
    const P = __at(x, 14);
    __walk(x, 8);
    return P.pos.y;
  }));
  ok(stairs.every(y => y === 12),'床の2か所から収納棚へ登れる', stairs);
  const saw = await ev(() => [[77, 65, -1, 0], [38, 19, 0, -1]].map(([x, z, u, v]) => {
    const p = __at(x, z);
    let max = 0;
    for (let i = 0; i < 180; i++) {
      __step(1, u, v);
      max = Math.max(max, p.pos.y);
      if (max > 4 && p.ground) break;
    }
    return [max, ...p.pos.toArray()];
  }));
  ok(saw[0][2] === 4 && saw[1][2] === 12,'シーソーで城と収納棚へ', saw);
  const bridge = await ev(() => {
    const G = PenGame, p = __start(43, 55, 8);
    for (const e of G.enemy.list.slice()) if (e.name) e.remove();
    const before = G.col.groundAt(31, 55, 8);
    __walk(41, 55);
    __dbg.step(35, {attack: true});
    __run.update(35 / 60, G);
    const first = G.col.groundAt(37, 55, 8), last = G.col.groundAt(13, 55, 8);
    __step(90);
    const after = G.col.groundAt(13, 55, 8);
    __step(315, -1, 0);
    return { before, first, last, after, end: p.pos.toArray() };
  });
  ok(!bridge.before && bridge.first === 8 && !bridge.last && bridge.after === 8 &&
    bridge.end[0] < 11 && bridge.end[1] === 8, '剣でドミノを順に倒して線路を渡る', bridge);
  const walls = await ev(() => [
    [-43, 40, -1, 0, -45.5], [155, 40, 1, 0, 157.5], [50, 107, 0, 1, 109.5], [40, -10, 0, -1, -13.5],
    [157, 3, -1, 0, 155.5], [133, 2, 1, 0, 134.5], [35, 60, 1, 0, 38.5], [72, 51, -1, 0, 69.5],
    [109, 88, 1, 0, 113.5], [137, 70, 0, 1, 74.5], [-9, 70, -1, 0, -12.1], [-28, 50, 0, 1, 54.1],
    [10, 19, 0, -1, 13.5], [11, 45, 1, 0, 16.95],
  ].map(([x, z, u, v, b]) => {
    const P = __at(x, z);
    __step(120, u, v);
    const walk = u ? P.pos.x : P.pos.z;
    __step(120, u, v, true);
    return [walk, u ? P.pos.x : P.pos.z, b];
  }));
  ok(walls.every(([walk, jump, b]) => Math.abs(walk - b) < .1 && Math.abs(jump - b) < .1),
    '部屋・棚・城・ベッド・闘技場・机・線路の壁を歩いても跳んでも抜けない', walls);
  const tracks = await ev(() => [[54, 15, 0, 1], [54, 95, 0, -1], [14, 55, 1, 0], [96, 55, -1, 0]].map(([x, z, u, v]) => {
    const p = __at(x, z);
    __step(132, u, v);
    return Math.hypot(p.pos.x - x, p.pos.z - z);
  }));
  ok(tracks.every(d => d > 13),'三方の踏切と東の高架下を通れる', tracks);

  // 影、敵、ペンペンを含めた1コマを記録。上空の全体図は全区画を描く。
  for (const [name, spawn, from, to] of [
    ['desk', [16, 9, 12, true], [17, 19, 6], [13, 7, 53]],
    ['shelf', [142, 19], [125, 4, 40], [141, 18, 0]],
    ['summit', [145, 4, 36], [149, 41, 1], [47, 4, 51]],
    ['castle', [60, 30], [29, 6, 26], [55, 7, 56]],
    ['tower', [55, 55, 14], [60, 19, 54], [17, 4, 56]],
    ['floor', [7, 32], [16, 8, 31], [-14, 1, 33]],
    ['bed', [132, 71], [121, 3, 56], [132, 5, 77]],
    ['bed-inside', [141, 89], [143, 2.5, 85], [135, 1.5, 94]],
    ['arena', [-7, 69], [4, 6, 58], [-31, 10, 70]],
    ['top', [42, 33]],
  ]) {
    const shot = await ev(({name, spawn, from, to}) => {
      const G = PenGame, { THREE, scene, renderer } = G;
      __start(...spawn);
      __dbg.camTick(2);
      __step(2);
      __dbg.fx(2);
      const canvas = renderer.domElement, width = canvas.width, height = canvas.height;
      const map = name === 'top', fog = scene.fog;
      const camera = map ? new THREE.OrthographicCamera(-106, 106, 66, -66, .1, 160) :
        new THREE.PerspectiveCamera(59, 2, .1, 220);
      if (map) {
        for (const e of G.enemy.list) e.mesh.visible = true;
        camera.position.set(56, 80, 48); camera.up.set(0, 0, -1); camera.lookAt(56, 0, 48);
        scene.fog = null;
        for (const id of ['desk','floor','desk-under','wall-path','midboss','shelf','castle','track','bed','domino','rug','car','ball']) {
          G.solo.root.getObjectByName(id).visible = true;
        }
      } else {
        camera.position.set(...from); camera.lookAt(...to);
      }
      renderer.setSize(map ? 1696 : 1280, map ? 1056 : 640, false);
      const info = renderer.info;
      info.autoReset = false; info.reset(); renderer.render(scene, camera); info.autoReset = true;
      const { calls, triangles } = info.render;
      const visible = G.enemy.list.filter(e => e.name && e.mesh.visible &&
        e.pos.clone().project(camera).toArray().every(t => Math.abs(t) <= 1)).length;
      let image;
      if (map) {
        const sheet = document.createElement('canvas'), c = sheet.getContext('2d');
        sheet.width = 1696; sheet.height = 1136;
        c.drawImage(canvas, 0, 0);
        const bands = [[.4,'#65d7a8','低い段'], [3,'#309dff','高架・城壁'], [9,'#ac78ff','家具・城'], [20,'#f68a34','本棚・扉']];
        c.globalAlpha = .35;
        for (let x = 16; x < 1648; x+=4) for (let y = 16; y < 1008; y+=4) {
          const h = G.col.groundAt((x + 2) / 8 - 50, (y + 2) / 8 - 18);
          if (h < .4) continue;
          c.fillStyle = bands[h >= 20 ? 3 : h >= 9 ? 2 : h >= 3 ? 1 : 0][1];
          c.fillRect(x, y, 4, 4);
        }
        c.globalAlpha = 1; c.fillStyle = '#172942'; c.fillRect(0, 1056, 1696, 80);
        c.font = 'bold 22px "M PLUS Rounded 1c", sans-serif';
        for (const [i, [h, color, label]] of bands.entries()) {
          c.fillStyle = color; c.fillRect(i * 410 + 35, 1080, 25, 25);
          c.fillStyle = '#ffdaad'; c.fillText(label+' '+h+'m〜', i * 410 + 76, 1101);
        }
        c.translate(400, 144);
        c.strokeStyle = '#ffda60'; c.lineWidth = 4; c.setLineDash([10, 6]);
        c.beginPath();
        for (const [x, z] of [[-16.5, 28], [-12, 16], [34, 14], [138, 11], [138, 5], [145, 5], [142, 14], [33, 14], [12, 20], [5, 47], [-12, 70]]) c.lineTo(8 * x, 8 * z);
        c.stroke();
        c.strokeStyle = '#6bf4e4'; c.beginPath();
        for (const [x, z] of [[-12, 16], [38, 19], [38, 7], [57, 7], [58, -10], [65, -10], [65, 8],
          [73, 8], [73, -8], [78, -8], [80, 8], [87, 8], [87, -10], [95, -10], [95, 7], [102, 7], [102, -10], [109, -10], [109, 7], [138, 5]]) c.lineTo(8 * x, 8 * z);
        c.stroke(); c.strokeStyle = '#ffda60';
        for (const [x, z, w, d] of [[128, 4, 14, 14], [108, 88, 8, 8]]) c.strokeRect(8 * x - w * 4, 8 * z - d * 4, w * 8, d * 8);
        c.beginPath(); c.arc(145 * 8, 23 * 8, 64, 0, 2 * Math.PI); c.stroke(); c.setLineDash([]);
        for (const [x, z, label, dx = 0, dy = 0] of [
          [-8, 13,'くぐる'], [-2, 0,'宝箱'], [-16.5, 28,'坂の下'], [29, 11,'壁ぞい', 0, -30],
          [128, 4,'中ボス', -100, -26], [145, 5,'鍵 36m', -48, -52], [145, 23,'スライダー', -142, 30],
          [54, 55,'宝箱 14m', -48, -35], [64, 65,'宝箱'], [54, 70,'くぐる', -120, 20], [54, 40,'くぐる'],
          [21, 55,'ドミノ', -60, -32], [87, 55,'高架'], [108, 88,'リフト', -88, 45],
          [132, 75,'くぐる', -60, -30], [138, 92,'宝箱'], [-28, 70,'闘技場', -55, 44], [-13, 70,'門'],
          [74, 65,'シーソー', 15, 32], [38, 17,'シーソー', -105, 49],
        ]) {
          const a = 8 * x, b = 8 * z;
          c.beginPath(); c.moveTo(a, b); c.lineTo(a + dx, b + dy); c.stroke();
          c.fillStyle = '#172942'; c.fillRect(a + dx + 9, b + dy - 17, c.measureText(label).width + 18, 34);
          c.fillStyle = '#ffe166'; c.beginPath(); c.arc(a, b, 7, 0, 2 * Math.PI); c.fill();
          c.fillText(label, a + dx + 18, b + dy + 8);
        }
        image = sheet.toDataURL();
      } else image = canvas.toDataURL();
      scene.fog = fog; renderer.setSize(width, height, false);
      return { name, calls, triangles, visible, image };
    }, {name, spawn, from, to});
    fs.writeFileSync(__dirname+'/out/solo-map-'+name+'.png', Buffer.from(shot.image.split(',')[1],'base64'));
    delete shot.image;
    ok(shot.calls > 0 && shot.calls <= 450 && shot.triangles > 0 && shot.triangles <= 150000,'描画の重さ', shot);
  }
}).catch(err => { console.error(err); process.exitCode = 1; });
