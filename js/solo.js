// 1人用（ダンジョン）。本体とのやりとりは window.PenGame だけ（docs/solo.md）。
(function () {
  'use strict';
  // 調整用。位置は中心 (x, z)、大きさは幅 w・奥行き d、単位 m。敵の数は [最小, 最大]。
  const MAP = {
    room: { x: 30, z: 43, w: 120, d: 114, sky: 0xe6cfa9, mini: 24 },
    desk: { x: 0, z: 0, scale: 1, top: 12, fog: [38, 96], soldiersPerGroup: [2, 3] }, // 46×26 を等倍で伸縮、兵は2組
    spawn: { x: -15, z: 1, yaw: 1.64 }, // 天板の図面上
    ramp: { x: -16.5, w: 3.2, length: 22, thick: .32 }, // 机の前端から。length は水平距離
    floor: { x: -10, z: 37.5, w: 40, d: 49, fog: [32, 68], gears: [2, 3], soldiers: [2, 3] }, // 床の入口
    maze: { x: 30, z: 81, w: 120, d: 38, gears: [2, 3], soldiers: [2, 3], gunners: [2, 3] }, // 奥（ラグの両脇まで）
    rug: { x: 50, z: 70, r: 14, goal: 2.5 }, // 西の門から goal 以内でおしまい
  };
  const PI = Math.PI, TOP = MAP.desk.top;
  const FONT = '"M PLUS Rounded 1c", sans-serif';

  // 仕事1・2の図面から部屋の座標へ。形・当たり・出現点で同じ変換を使う。
  function plan(area, cx, cz, w, d) {
    const sx = area.scale ?? area.w / w, sz = area.scale ?? area.d / d;
    const ox = area.x - cx * sx, oz = area.z - cz * sz;
    const X = x => ox + x * sx, Z = z => oz + z * sz;
    return {
      sx, sz, X, Z,
      group(G, name, y = 0) {
        const g = new G.THREE.Group();
        g.name = name;
        g.position.set(ox, y, oz); g.scale.set(sx, 1, sz);
        G.solo.root.add(g);
        return g;
      },
      box(G, o) {
        return G.col.box({ ...o, x: X(o.x), z: Z(o.z), w: o.w * sx, d: o.d * sz });
      },
      near(p, far) {
        return Math.hypot(Math.max(0, Math.abs(p.x - area.x) - w * sx / 2),
          Math.max(0, Math.abs(p.z - area.z) - d * sz / 2)) <= far;
      },
    };
  }
  const DESK = plan(MAP.desk, 0, 0, 46, 26), FLOOR = plan(MAP.floor, -10, 37.5, 40, 49);
  const MAZE = plan(MAP.maze, 30, 81, 120, 38);
  const SPAWN = { x: DESK.X(MAP.spawn.x), z: DESK.Z(MAP.spawn.z), y: TOP, yaw: MAP.spawn.yaw };
  const RAMP = { x: DESK.X(MAP.ramp.x), z: DESK.Z(13), end: DESK.Z(13) + MAP.ramp.length, w: MAP.ramp.w * DESK.sx };
  const GATE_X = MAP.rug.x - MAP.rug.r;

  function count(rand, [min, max]) {
    return min + Math.floor(rand() * (max - min + 1));
  }

  // 置き場所と見回りに使う乱数。模様や本体の乱数に左右されないようにする。
  function random(seed) {
    let n = seed >>> 0;
    return () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }

  function makeRun() {
    const seed = window.__soloSeed ?? Math.random() * 4294967296;
    const maps = [], fog = MAP.desk.fog.slice();
    const squads = { gears: [], soldiers: [], gunners: [] };
    let left, clearAt, desk, floor, maze, rug, gate, marker, soldier, gear, gunner;
    let area = 'desk', deployed = false;
    function onDie(e, by, G) {
      if (--left) G.solo.top = 'のこり ' + left;
      else {
        G.solo.top = 'つくえの上 クリア！';
        clearAt = G.clock;
      }
    }
    return {
      spawn: SPAWN, map: MAP.room.mini, sky: MAP.room.sky, fog,
      build(G) {
        function tex(...args) {
          const t = G.util.canvasTex(...args);
          maps.push(t);
          return t;
        }
        ({ desk, gate, marker } = buildDesk(G, tex));
        buildRoom(G, tex);
        const materials = floorMaterials(G, tex);
        floor = buildFloor(G, materials);
        maze = buildMaze(G, materials);
        rug = buildRug(G, materials);
        soldier = makeDanboru(G, tex);
        gear = makeZenmai(G, tex);
        gunner = makeKeshigomu(G, tex);
        // 全員が消えても、回の終わりに共有の形・材質を本体が片づけられるよう原型を残す。
        soldier.visible = gear.visible = gunner.visible = false;
        G.solo.root.add(soldier, gear, gunner);
        left = deskEnemies(G, soldier, random(seed), onDie);
        if (left) G.solo.top = 'のこり ' + left;
        else clearAt = G.clock;
      },
      update(dt, G) {
        const p = G.player.pos;
        // 坂を降りるにつれて霧を近づける。run.fog は本体のカメラも参照する。
        const high = area === 'floor' || area === 'goal' ? 0 : Math.min(1, p.y / TOP);
        for (let i = 0; i < 2; i++) fog[i] = MAP.floor.fog[i] + high * (MAP.desk.fog[i] - MAP.floor.fog[i]);
        const far = fog[1] + 20;
        desk.visible = DESK.near(p, far) || Math.hypot(p.x - RAMP.x, p.z - RAMP.end) <= far;
        floor.visible = FLOOR.near(p, far);
        maze.visible = MAZE.near(p, far + 12 * MAZE.sz);
        rug.visible = Math.hypot(p.x - MAP.rug.x, p.z - MAP.rug.z) <= far + MAP.rug.r + 1;
        if (left || !G.player.alive) return;
        if (area === 'desk') {
          const elapsed = G.clock - clearAt;
          if (elapsed < 1) return;
          // 足もとを軸に倒れ、ふちを離れて落ちきるまで通せんぼ。
          const t = Math.min(1, elapsed - 1);
          gate.mesh.rotation.x = t * t * PI;
          gate.mesh.position.z = 12.5 + 6 * t * t;
          gate.mesh.position.y = -TOP * Math.max(0, 2 * t - 1) ** 2;
          if (t < 1) return;
          gate.mesh.visible = false;
          G.col.remove(gate.col);
          area = 'ramp';
          marker.visible = true;
          G.solo.top = 'じょうぎの坂へ';
        }
        if (area === 'ramp') {
          marker.position.y = 2.8 + .24 * Math.sin(G.clock * 5);
          if (G.player.sld || p.y < TOP - .5) marker.visible = false;
          if (!G.player.ground || G.player.sld || p.y >= TOP || p.z < RAMP.z) return;
          area = 'floor';
          floorEnemies(G, soldier, gear, random(seed ^ 0x51f0), squads);
          G.solo.top = 'へやを たんけんしよう';
        }
        if (area === 'floor') {
          if (!deployed && p.z >= FLOOR.Z(54)) {
            deployed = true;
            mazeEnemies(G, soldier, gear, gunner, random(seed ^ 0x39ab), squads);
          }
          if (Math.hypot(p.x - GATE_X, p.z - MAP.rug.z) <= MAP.rug.goal) {
            G.enemy.clear(); // 到着後の2秒に飛んでくる弾で倒されないようにする。
            area = 'goal'; clearAt = G.clock;
            G.solo.top = 'ここから先は まだ（大ボスはつぎ）';
          }
        } else if (area === 'goal' && G.clock - clearAt >= 2) {
          G.solo.end('clear', 'ラグの前まで来た！');
        }
      },
      onEnd(why, G) {
        // disposeTree は形と材質を片づける。模様とインスタンス用のバッファはここで返す。
        for (const t of maps) t.dispose();
        G.solo.root.traverse(m => { if (m.isInstancedMesh) m.dispose(); });
      },
    };
  }

  // ----- 勉強机。上の面の中央を (0, 0) として、置物の高さは天板から測る -----
  function star(c, x, y, r, color) {
    c.fillStyle = color; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * PI / 5, s = i % 2 ? .45 * r : r;
      c.lineTo(x + Math.sin(a) * s, y - Math.cos(a) * s);
    }
    c.closePath(); c.fill();
  }

  // 同じ区画の箱を模様と影の有無ごとにまとめる。
  function boxes(G, parent) {
    const T = G.THREE, { M, BX } = G.util;
    const plain = M(0xffffff), cube = BX(1, 1, 1), batches = new Map();
    const stamp = new T.Object3D();
    function box(x, y, z, w, h, d, color, yaw = 0, mat = plain, shadow = false) {
      if (!batches.has(mat)) batches.set(mat, [[], []]);
      stamp.position.set(x, y, z); stamp.scale.set(w, h, d); stamp.rotation.y = yaw; stamp.updateMatrix();
      batches.get(mat)[+shadow].push([stamp.matrix.clone(), new T.Color(color)]);
    }
    function finish() {
      for (const [mat, sets] of batches) sets.forEach((items, shadow) => {
        if (!items.length) return;
        const m = new T.InstancedMesh(cube, mat, items.length);
        m.castShadow = !!shadow; m.receiveShadow = true;
        items.forEach(([matrix, color], i) => { m.setMatrixAt(i, matrix); m.setColorAt(i, color); });
        parent.add(m);
      });
    }
    return { box, plain, finish };
  }

  function buildDesk(G, tex) {
    const T = G.THREE, { M, BX, add } = G.util;
    const desk = DESK.group(G, 'desk', TOP);
    function place(geo, mat, x, y, z, yaw = 0, shadow = true) {
      const m = add(new T.Mesh(geo, mat), x, y, z, desk);
      m.rotation.y = yaw; m.castShadow = shadow;
      return m;
    }
    function solid(x, z, w, h, d, yaw = 0, ledge = false) {
      return DESK.box(G, { x, z, w, d, h: TOP + h, y0: TOP, yaw, ledge });
    }
    const { box, plain, finish } = boxes(G, desk);
    // 上を向いた面は日差しで明るくなるので、木目や紙の色を少し抑えて貼る。
    const wood = M(0x9a9faa, { roughness: .8, map: tex(256, 256, c => {
      const rnd = random(73);
      c.fillStyle = '#a8784a'; c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 96; i++) {
        const y = rnd() * 256;
        c.strokeStyle = i % 3 ? '#6035151c' : '#f7c18031'; c.lineWidth = .6 + rnd() * 2.5;
        c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(76, y + rnd() * 16 - 8, 180, y - rnd() * 13, 256, y); c.stroke();
      }
      c.fillStyle = '#60271418'; c.fillRect(0, 0, 256, 128);
      for (const y of [0, 128]) {
        c.fillStyle = '#6f4124'; c.fillRect(0, y, 256, 1);
        c.fillStyle = '#d19761'; c.fillRect(0, y + 1, 256, 1);
      }
    }, [4, 4]) });
    place(BX(46, 1.2, 26), wood, 0, -.6, 0);
    DESK.box(G, { x: 0, z: 0, w: 46, d: 26, y0: TOP - 1.2, h: TOP });

    // 机の下は引き出しで閉じる。左の壁と机のすき間もふさぐ。
    const base = TOP - 1.2;
    DESK.box(G, { x: 0, z: 12.5, w: 46, d: 1, h: base });
    box(0, base / 2 - TOP, 12.4, 46, base, 1, 0x704124);
    for (const x of [-16.5, -5.5, 5.5, 16.5]) for (const y of [.27, .75]) {
      box(x, y * base - TOP, 12.9, 10.8, .45 * base, .2, 0xa8784a);
      box(x, y * base + 1 - TOP, 13, 3.2, .4, .22, 0x74402a);
    }
    const gap = DESK.X(-23) - (MAP.room.x - MAP.room.w / 2);
    if (gap > 0) {
      const w = gap / DESK.sx;
      box(-23 - w / 2, 2 - TOP / 2, 12.5, w, TOP + 4, 1, 0x825532, 0, plain, true);
      DESK.box(G, { x: -23 - w / 2, z: 12.5, w, d: 1, h: TOP + 4 });
    }

    // 教科書。星と惑星の絵、背の金の帯、紙の重なり。
    const jacket = M(0xffffff, { map: tex(192, 256, c => {
      c.fillStyle = '#1b426d'; c.fillRect(0, 0, 192, 256);
      c.strokeStyle = '#dba657'; c.lineWidth = 3; c.strokeRect(10, 10, 172, 236);
      c.fillStyle = '#4ca597'; c.beginPath(); c.arc(96, 139, 38, 0, 2 * PI); c.fill();
      c.strokeStyle = '#fcd483'; c.lineWidth = 6;
      c.beginPath(); c.ellipse(96, 139, 64, 11, -.45, 0, 2 * PI); c.stroke();
      star(c, 43, 89, 13, '#fcd483'); star(c, 146, 185, 9, '#fcd483');
      c.fillStyle = '#f6d988'; c.font = 'bold 27px ' + FONT; c.textAlign = 'center'; c.fillText('り か', 96, 59);
    }) });
    function book(x, z, yaw, color, cover = false) {
      const s = Math.sin(yaw), c = Math.cos(yaw);
      solid(x, z, 9, 13, 2.2, yaw);
      box(x, 6.5, z, 8.8, 12.66, 1.94, 0xdcb886, yaw, plain, true);
      for (const a of [-1, 1]) {
        box(x + s * a, 6.5, z + c * a, 9, 13, .2, color, yaw, plain, true);
        if (cover) box(x + s * a * 1.11, 6.5, z + c * a * 1.11, 8.5, 12.7, .03, 0xffffff, yaw, jacket);
      }
      box(x - c * 4.36, 6.5, z + s * 4.36, .28, 13, 2.2, color, yaw);
      for (const y of [1, 1.45, 11.6]) box(x - c * 4.37, y, z + s * 4.37, .31, .15, 2.24, 0xe4ae59, yaw);
    }
    book(6, 5, .31, 0x1b2b55, true);
    book(-15.5, -11.88, 0, 0x2f6b3a);
    book(21.88, -7.5, -PI / 2, 0x8a2a1e);

    // ふち。低い所もノートの上からジャンプして届かない高さにする。
    const ruler = M(0xffffff, { map: tex(256, 64, c => {
      c.fillStyle = '#edb846'; c.fillRect(0, 0, 256, 64);
      c.fillStyle = '#674223'; c.font = 'bold 12px ' + FONT; c.textAlign = 'center';
      for (let i = 0; i <= 60; i++) {
        const x = 8 + i * 4;
        c.fillRect(x, 0, 1, i % 5 ? 9 : 21);
        if (!(i % 5)) c.fillText(i / 5, x, 36);
      }
      c.fillRect(0, 55, 256, 2);
    }) });
    function rim(x, z, w, yaw, color) {
      solid(x, z, w, 3.8, 1, yaw);
      if (!color) {
        box(x, .3, z, w, .6, 1, 0x965235, yaw, plain, true);
        for (const y of [1.4, 3]) box(x, y, z, w, 1.6, .28, 0xffffff, yaw, ruler, true);
      } else {
        box(x, 1.9, z, w, 3.8, 1, color, yaw, plain, true);
        box(x, 2.97, z, w, .24, 1.03, 0x273758, yaw);
        box(x + Math.cos(yaw) * w * .3, 2.74, z - Math.sin(yaw) * w * .3, .38, .7, 1.09, 0xdbae65, yaw);
      }
    }
    rim(-21.5, -12.5, 3, 0, 0x295474);
    rim(-4.5, -12.5, 13, 0);
    rim(7, -12.5, 10, 0, 0x347880);
    rim(17.5, -12.5, 11, 0, 0x28456a);
    rim(-22.5, -6, 12, PI / 2, 0x28456a);
    rim(-22.5, 6, 12, PI / 2);
    rim(22.5, 4.5, 15, PI / 2, 0x347880);
    // この定規だけは根元から倒せるよう、独立させる。両端の台は坂への案内に残す。
    const ramp = MAP.ramp;
    const gate = { mesh: new T.Group(), col: solid(-16.5, 12.5, 13, 3.8, 1) };
    desk.add(gate.mesh); gate.mesh.position.set(-16.5, 0, 12.5);
    const upright = BX(13, 1.6, .28);
    for (const y of [1.4, 3]) add(new T.Mesh(upright, ruler), 0, y, 0, gate.mesh);
    for (const sign of [-1, 1]) {
      const side = 6.5 - ramp.w / 2 - sign * (ramp.x + 16.5);
      const x = ramp.x + sign * (ramp.w + side) / 2;
      box(x, .3, 12.5, side, .6, 1, 0x965235, 0, plain, true);
      solid(x, 12.5, side, .6, 1);
    }
    add(new T.Mesh(BX(ramp.w, .6, 1), M(0x965235)), ramp.x + 16.5, .3, 0, gate.mesh);
    rim(-4.5, 12.5, 11, 0, 0x28456a);
    rim(5.5, 12.5, 9, 0, 0x347880);       // 机の下への降り口
    // 見晴らし台。低い柵の上もふちと同じ高さまで落下を防ぐ。
    solid(16.5, 12.5, 13, 3.8, 1);
    box(16.5, .98, 12.5, 13, .24, .54, 0xe1a642, 0, plain, true);
    box(16.5, .13, 12.5, 13, .26, .65, 0x26516c);
    for (let i = 0; i <= 10; i++) box(10.2 + i * 1.26, .56, 12.5, .24, .68, .34, 0x287c72);

    // 3冊のノートをまとめて1つの登れる段差にする。
    const label = M(0x949fb8, { map: tex(128, 64, c => {
      c.fillStyle = '#e8d8b0'; c.fillRect(0, 0, 128, 64);
      c.strokeStyle = '#4a7190'; c.strokeRect(4, 4, 120, 56);
      c.fillStyle = '#29415e'; c.font = 'bold 24px ' + FONT; c.fillText('NOTE', 30, 32);
      c.fillRect(14, 45, 100, 1);
    }) });
    solid(-9, -5, 5.6, 1.32, 6.6, 0, true);
    [0x2e63b8, 0xf2c230, 0xba4734].forEach((color, i) => {
      const y = .22 + i * .44;
      box(-9, y, -5, 5.6, .44, 6.6, color, 0, plain, true);
      box(-8.93, y, -5, 5.5, .3, 6.62, 0xe2bf88);
      box(-6.24, y, -5, .1, .3, 6.38, 0xe2bf88);
      box(-11.5, y + .22, -5, .29, .018, 6.6, 0x353858);
    });
    box(-9, 1.33, -6.3, 3, .02, 1.4, 0xffffff, 0, label);

    // 見開きのノート。青い罫線、星、紙ひこうきのらくがき。
    const paper = M(0x949fb8, { map: tex(256, 192, c => {
      c.fillStyle = '#e8d8b0'; c.fillRect(0, 0, 256, 192);
      c.fillStyle = '#8aa9ab';
      for (let y = 24; y < 184; y += 12) for (const x of [8, 138]) c.fillRect(x, y, 110, 1);
      c.fillStyle = '#ae865e'; c.fillRect(126, 0, 4, 192);
      c.strokeStyle = '#355f87'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(31, 62); c.lineTo(91, 43); c.lineTo(66, 93); c.lineTo(54, 73); c.closePath();
      c.lineTo(91, 43); c.stroke();
      c.setLineDash([4, 4]); c.beginPath(); c.moveTo(50, 77); c.bezierCurveTo(12, 169, 73, 112, 99, 151); c.stroke();
      for (const [x, y, r] of [[193, 76, 22], [162, 110, 9], [222, 49, 8]]) star(c, x, y, r, '#c39236');
    }) });
    solid(-4, 5.9, 9.2, .24, 6.5, .12);
    box(-4, .05, 5.9, 9.2, .1, 6.5, 0x287c72, .12);
    box(-4, .17, 5.9, 9, .14, 6.3, 0xffffff, .12, paper);

    solid(-11.8, 4.1, 2.4, 1, 1.3, -.38);
    box(-11.8, .5, 4.1, 2.4, 1, 1.28, 0x638cb0, -.38, plain, true);
    box(-11.61, .5, 4.17, 1.45, 1.02, 1.3, 0x2e63b8, -.38);
    box(-12.12, .5, 3.97, .13, 1.04, 1.32, 0x51b4ce, -.38);

    // 六角の軸と削った木、芯、金具、消しゴムを共用。寝かせた1本とペン立ての4本。
    const shaft = new T.CylinderGeometry(.45, .45, 8.6, 6);
    const tip = new T.CylinderGeometry(.13, .45, .93, 6), lead = new T.ConeGeometry(.13, .37, 6);
    const ferrule = new T.CylinderGeometry(.46, .46, .5, 12), rubber = new T.CylinderGeometry(.45, .45, .6, 12);
    const pencils = [];
    for (const [geo, color, offset] of [[shaft, 0xffffff, 0], [tip, 0xe8c08a, 4.765],
      [lead, 0x282535, 5.415], [ferrule, 0x9eacb9, -4.55], [rubber, 0xe18184, -5.1]]) {
      const mesh = new T.InstancedMesh(geo, M(color), 5);
      mesh.castShadow = geo === shaft; mesh.receiveShadow = true;
      desk.add(mesh);
      pencils.push({ mesh, offset });
    }
    const stamp = new T.Object3D();
    let pencilIndex = 0;
    function pencil(x, y, z, tilt, yaw, color) {
      stamp.rotation.set(0, yaw, tilt, 'YXZ');
      for (const { mesh, offset } of pencils) {
        stamp.position.set(x, y, z); stamp.translateY(offset); stamp.updateMatrix();
        mesh.setMatrixAt(pencilIndex, stamp.matrix);
        if (!offset) mesh.setColorAt(pencilIndex, new T.Color(color));
      }
      pencilIndex++;
    }
    pencil(2, .45, -4.25, PI / 2, -.26, 0x2f9a57);
    solid(2, -4.25, 11, .9, .9, -.26);
    const cup = M(0x287993, { side: T.DoubleSide, roughness: .45 }), band = M(0xf2b744);
    place(new T.CylinderGeometry(2.3, 2.1, 5.5, 12, 1, true), cup, 13, 2.75, -6.8);
    const hoop = new T.CylinderGeometry(2.37, 2.37, .24, 12, 1, true);
    for (const y of [4.88, 5.4]) place(hoop, band, 13, y, -6.8, 0, false);
    // 交差する4つの箱で円柱に近い当たりを作る。
    for (const yaw of [0, PI / 4, PI / 2, -PI / 4]) solid(13, -6.8, 4.2, 5.5, 2);
    [0xd33a2c, 0x2e63b8, 0xf2c230, 0x2f9a57].forEach((color, i) => {
      const a = i * PI / 2 + .3;
      pencil(13 + Math.cos(a) * 1.35, 5.4, -6.8 - Math.sin(a) * 1.35, -.12 - i * .02, a, color);
    });

    finish();
    const marker = buildRamp(G, desk, ruler);
    return { desk, gate, marker };
  }

  // ----- 机のふちから床へ。板の上面と当たりの端をぴったり合わせる -----
  function buildRamp(G, desk, ruler) {
    const T = G.THREE, { x, z, end, w } = RAMP;
    const d = end - z, thick = MAP.ramp.thick;
    G.col.ramp({ x, z: z + d / 2, w, d, h: TOP, h1: 0, thick, slide: true });
    const board = G.util.BX(d / DESK.sz, thick, MAP.ramp.w).rotateY(-PI / 2);
    const pos = board.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) - pos.getZ(i) * TOP * DESK.sz / d);
    board.computeVertexNormals();
    G.util.add(new T.Mesh(board, ruler), MAP.ramp.x, -(TOP + thick) / 2, 13 + d / (2 * DESK.sz), desk);

    // どちらからでも見える、青緑の光の中の下向き矢印。
    const marker = new T.Group();
    marker.name = 'ramp-arrow'; marker.visible = false;
    marker.position.set(MAP.ramp.x, 2.8, 13); desk.add(marker);
    const arrow = cut(T, [[-.36, 1], [.36, 1], [.36, .1], [.95, .1], [0, -1], [-.95, .1], [-.36, .1]], .38);
    marker.add(new T.Mesh(arrow, new T.MeshBasicMaterial({ color: 0x3af5d2 })));
    const halo = new T.Mesh(arrow, new T.MeshBasicMaterial({ color: 0x00bbde, transparent: true, opacity: .36, depthWrite: false }));
    halo.scale.setScalar(1.3); marker.add(halo);
    return marker;
  }

  // 床板と部屋の壁は全区画で共有する。
  function buildRoom(G, tex) {
    const T = G.THREE, { M, BX, add } = G.util;
    const room = new T.Group();
    G.solo.root.add(room);
    const { box, finish } = boxes(G, room);
    const wood = M(0xaba4a0, { map: tex(256, 256, c => {
      const rnd = random(41);
      for (let y = 0; y < 256; y += 64) {
        c.fillStyle = y % 128 ? '#7a5636' : '#845c3d'; c.fillRect(0, y, 256, 64);
        for (let i = 0; i < 24; i++) {
          const a = y + rnd() * 64;
          c.strokeStyle = i % 2 ? '#e5ac6430' : '#3b210f32'; c.lineWidth = rnd() * 2;
          c.beginPath(); c.moveTo(0, a); c.bezierCurveTo(100, a + rnd() * 14, 144, a - rnd() * 13, 256, a); c.stroke();
        }
        const x = (y * 1.5) % 256;
        c.fillStyle = '#492a1a'; c.fillRect(x, y, 2, 64); c.fillRect(0, y, 256, 2);
        c.fillStyle = '#c08851'; c.fillRect(x + 2, y, 1, 64); c.fillRect(0, y + 2, 256, 1);
      }
    }, [8, 12]) });
    const { x, z, w, d } = MAP.room;
    add(new T.Mesh(BX(w, .4, d), wood), x, -.2, z, room).castShadow = false;
    for (const side of [-1, 1]) {
      const wx = x + side * (w + 1) / 2, wz = z + side * (d + 1) / 2;
      G.col.box({ x, z: wz, w: w + 2, d: 1, h: 52 });
      G.col.box({ x: wx, z, w: 1, d, h: 52 });
      for (const [y, h, color] of [[8, 16, 0x7fb4bd], [16, .45, 0xba874e], [34.2, 36, 0xe6ca9b], [.5, 1, 0x724429]]) {
        const depth = h <= 1 ? 1.12 : 1;
        box(x, y, wz, w + 2, h, depth, color);
        box(wx, y, z, depth, h, d, color);
      }
    }
    finish();
  }

  function floorMaterials(G, tex) {
    const { M } = G.util;
    const colors = [0xd33a2c, 0x2e63b8, 0xf2c230, 0x2f9a57];
    const blocks = M(0xffffff, { map: tex(128, 128, c => {
      c.fillStyle = '#faf2e6'; c.fillRect(0, 0, 128, 128);
      c.strokeStyle = '#baaa9b'; c.lineWidth = 6; c.strokeRect(0, 0, 128, 128);
      c.strokeStyle = '#ffeac9'; c.lineWidth = 3; c.strokeRect(9, 9, 110, 110);
      star(c, 64, 64, 34, '#d4c2af');
    }) });
    const kraft = M(0xffffff, { map: tex(128, 128, c => {
      c.fillStyle = '#b98a52'; c.fillRect(0, 0, 128, 128);
      c.strokeStyle = '#784525'; c.lineWidth = 3; c.strokeRect(0, 0, 128, 128);
      c.fillStyle = '#d4a36c'; c.fillRect(2, 2, 124, 4);
      c.fillStyle = '#86512e'; c.fillRect(0, 116, 128, 2);
      for (let x = 6; x < 128; x += 6) c.fillRect(x, 119, 2, 6);
    }) });
    const sign = M(0xffffff, { map: tex(128, 64, c => {
      c.fillStyle = '#1d5865'; c.fillRect(0, 0, 128, 64);
      c.fillStyle = '#ffd362'; c.font = 'bold 26px ' + FONT; c.textAlign = 'center'; c.fillText('くぐる', 64, 32);
      c.beginPath(); c.moveTo(42, 40); c.lineTo(86, 40); c.lineTo(64, 58); c.fill();
    }) });
    return { colors, blocks, kraft, sign };
  }

  function terrain(G, group, plan, materials) {
    const { box, plain, finish } = boxes(G, group);
    const { colors, blocks, kraft } = materials;
    // 地形の箱はすべて見た目と当たりを対にして置く。
    function solid(x, z, w, d, h, color, mat = plain, y0 = 0, ledge = false) {
      box(x, (h + y0) / 2, z, w, h - y0, d, color, 0, mat, Math.max(w, d, h - y0) > 1);
      plan.box(G, { x, z, w, d, h, y0, ledge });
    }
    function stack(x, z, n, color, size = 1.4) {
      for (let i = 0; i < n; i++) solid(x, z, size, size, (i + 1) * size, colors[(color + i) % 4], blocks, i * size);
    }
    function carton(x, z, w, d, h) {
      solid(x, z, w, d, h, 0xffffff, kraft);
      box(x, h, z, .74, .035, d, 0xe0b778);
      for (const side of [-1, 1]) {
        box(x, h - .32, z + side * d / 2, .74, .65, .04, 0xe0b778);
        box(x, h * .58, z + side * d / 2, 1.08, .24, .035, 0x57371e);
      }
    }
    function wall(x, z, w, d, h = 2.5) {
      solid(x, z, w, d, h, 0xffffff, kraft);
      // 短い切りこみを残した城壁。上の歯にも当たりを付ける。
      const alongX = w > d, n = Math.round(Math.max(w, d) / 1.4);
      for (let i = 0; i < n; i++) {
        const a = (i + .5) / n - .5;
        solid(x + (alongX ? a * w : 0), z + (alongX ? 0 : a * d), alongX ? .8 : w,
          alongX ? d : .8, h + .38, 0xffffff, kraft, h);
      }
    }
    return { box, plain, finish, solid, carton, wall, stack };
  }

  // ----- 床の入口。机の手前から段ボールのお城まで -----
  function buildFloor(G, materials) {
    const T = G.THREE, { M } = G.util, { colors, sign } = materials;
    const floor = FLOOR.group(G, 'floor');
    const { box, plain, finish, solid, carton, wall, stack } = terrain(G, floor, FLOOR, materials);
    // 3つ目の箱だけ抜いて、迷路の奥へ続ける。
    for (let i = 0; i < 8; i++) {
      if (i !== 2) carton(-27.5 + i * 5, 60.75, 5, 2.5, 5.4 + i % 3 * .5);
      carton(8.75, 16 + i * 5.8, 2.5, 5.8, 5.8 + i % 2 * .6);
    }
    // 坂の左右。着地点の正面はあけ、曲がり角には突進を止める壁を置く。
    wall(-23, 24, .7, 11); carton(-26, 32, 4, 3, 2.6);
    stack(-22, 30, 2, 3); stack(-20.6, 30, 1, 2);
    wall(-9.75, 25, 8.5, .7); carton(-4, 25, 3, 3, 3.2);
    wall(-9, 33, .7, 8);
    stack(-9, 38, 2, 1); stack(-7.6, 38, 1, 2);
    wall(2, 33, 8, .7); stack(2, 25, 2, 0, 2);
    stack(-23, 39, 2, 0); stack(-23, 40.4, 1, 3);
    wall(-26.35, 51, 5.9, .7); stack(-22.7, 51, 2, 2);
    wall(-10, 54, .7, 7); carton(-3, 52, 5, 3, 2.5);
    stack(3, 55, 1, 1, 2); stack(-20, 55, 2, 1, 2);

    // 正面は低い門。両脇の塔を回っても奥へ行ける。
    const roof = new T.ConeGeometry(2.16, 1.5, 4).rotateY(PI / 4);
    const roofs = new T.InstancedMesh(roof, M(0xffffff), 2);
    roofs.castShadow = roofs.receiveShadow = true; floor.add(roofs);
    for (const [i, x] of [-19.7, -13.3].entries()) {
      carton(x, 46, 3, 3, 3.6);
      roofs.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 4.35, 46));
      roofs.setColorAt(i, new T.Color(colors[i]));
      FLOOR.box(G, { x, z: 46, w: 3, d: 3, h: 5.1, y0: 3.6 });
    }
    solid(-16.5, 46, 3.4, 2.5, 3.2, colors[3], plain, 1.2);
    box(-16.5, 3.2, 46, 3.4, .14, 2.52, colors[2]);
    box(-16.5, 2.2, 46, 2.8, 1.4, 2.54, 0xffffff, 0, sign);
    wall(-22.5, 46, 2.6, .7); wall(-9.75, 46, 4.1, .7);
    stack(-7, 46, 2, 3); stack(-7, 47.4, 1, 0);

    // 3枚のドミノを歩いて上がり、その先のサイコロによじ登る。
    const dots = [];
    function pips(x, y, z, n, size, angle, yaw = 0) {
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) {
        if (!((n % 2 && !u && !v) || (n >= 2 && u * v === 1) || (n >= 4 && u * v === -1) || (n === 6 && u && !v))) continue;
        const a = u * size * .28, b = v * size * .28;
        const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(angle, yaw, 0, 'YXZ'));
        const offset = new T.Vector3(a, 0, b).applyMatrix4(m);
        m.scale(new T.Vector3(size, 1, size));
        dots.push(m.setPosition(x + offset.x, y + offset.y, z + offset.z));
      }
    }
    for (let i = 1; i <= 3; i++) {
      const z = 39 + i * 1.2, h = i * .4;
      solid(1, z, 2.4, 1.2, h, 0x234668);
      box(1, h, z, .03, .015, 1.2, 0x87abb8);
      pips(.4, h, z, i, 1.2, 0); pips(1.6, h, z, i + 3, 1.2, 0);
    }
    solid(1, 44.5, 2.6, 2.6, 2.6, 0x287f89, plain, 0, true);
    pips(1, 2.6, 44.5, 5, 2.6, 0);
    pips(1, 1.3, 43.2, 3, 2.6, -PI / 2); pips(1, 1.3, 45.8, 4, 2.6, PI / 2);
    pips(-.3, 1.3, 44.5, 1, 2.6, PI / 2, -PI / 2); pips(2.3, 1.3, 44.5, 6, 2.6, PI / 2, PI / 2);
    const spots = new T.InstancedMesh(new T.CylinderGeometry(.095, .095, .026, 10), M(0xf4cd78), dots.length);
    dots.forEach((m, i) => spots.setMatrixAt(i, m)); floor.add(spots);
    finish();
    return floor;
  }

  // ----- 迷路の奥。入口から本棚、低いアーチ、右の城壁へ。中庭と奥の通りで合流する -----
  const TOWERS = [[-8, 73], [9, 78], [23, 65]];
  function buildMaze(G, materials) {
    const maze = MAZE.group(G, 'maze');
    const { box, plain, finish, solid, carton, wall, stack } = terrain(G, maze, MAZE, materials);
    const { colors, blocks, sign } = materials;
    // 入口側の右壁に接続。ラグの両側を通ってベッドへ回れる。
    for (let i = 0; i < 16; i++) carton(12.5 + i * 5, 51, 5, 2, 4.4 + i % 3 * .4);

    // 本棚の戸と本の背。正面の板で閉じ、行き止まりには空の星の台を残す。
    solid(-28, 78, 4, 16, 10, 0x724228);
    for (let i = 0; i < 8; i++) {
      const z = 71 + i * 2;
      box(-25.96, 4.7, z, .1, 9, 1.95, [0x1b2b55, 0x8a2a1e, 0x2f6b3a][i % 3]);
      for (const y of [1, 1.3, 8]) box(-25.88, y, z, .08, .15, 1.94, 0xe2b562);
    }
    box(-25.85, 2.4, 78, .2, 4.8, 5, 0x985736);
    box(-25.7, 2, 78, .2, .6, .6, 0xe2b562);
    box(-24.6, .01, 78, 2.8, .02, 5, 0x985736);
    wall(-21, 72, .8, 7); wall(-22, 87, 16, .8);
    wall(-14, 91, .8, 8);
    solid(-26, 91, 3, 3, .36, colors[2], blocks);

    // 一つ目の分かれ道の正面はほふく。脇の通りからも抜けられる。
    for (const x of [-19.7, -15.3]) stack(x, 74, 3, x < -17 ? 1 : 2);
    solid(-17.5, 74, 3, 2.4, 3.2, 0x277777, plain, 1.2);
    box(-17.5, 2.2, 74, 2.8, 1.4, 2.45, 0xffffff, 0, sign);
    wall(-14, 82, 10, .8); stack(-9, 82, 2, 0);
    wall(-1, 68, .8, 12); wall(-4, 87, .8, 12);
    carton(-9, 90, 4, 3, 2.6);
    wall(5, 71, 12, .8); stack(11, 71, 2, 1);
    wall(4, 83, .8, 10); wall(10, 88, 12, .8);
    stack(16, 88, 3, 3); stack(17.4, 88, 1, 0);
    carton(8, 95, 6, 3, 2.8); wall(18, 61, .8, 11);
    wall(19, 75, .8, 10); wall(24, 80, 10, .8);
    carton(25, 91, 4, 7, 3); stack(28, 89, 1, 1);
    // 塔の西側に押すだけで登れる低い段を付ける。
    for (const [i, [x, z]] of TOWERS.entries()) {
      solid(x - 3, z, 2, 3, 1.4, colors[(i + 2) % 4], blocks, 0, true);
      solid(x, z, 4, 4, 2.8, colors[i], blocks, 0, true);
      box(x, 2.66, z, 4.04, .16, 4.04, 0xe3ae56);
    }

    // 奥の通りからもラグを回れる。ベッドは足板としまのかけ布団で閉じておく。
    wall(39, 93, 12, .8); stack(45, 93, 2, 3);
    carton(58, 90, 5, 4, 2.6); wall(71, 64, 12, .8);
    stack(71, 72, 2, 1, 2); carton(82, 73, 5, 3, 3);
    solid(80, 90, 20, 20, 6, 0x74452e);
    for (let i = 0; i < 10; i++) {
      box(71 + i * 2, 5.28, 90, 2, 1.5, 20.06, i % 2 ? 0x48878c : 0x36577d);
    }
    box(69.98, 5.28, 90, .1, 1.5, 20, 0x36577d);
    box(69.94, 2.3, 90, .18, 4.6, 5, 0x285574);
    box(68.6, .01, 90, 2.8, .02, 5, 0x285574);
    for (const [x, z] of [[-24.6, 78], [68.6, 90]]) {
      for (const side of [-1, 1]) box(x, .025, z + 2.2 * side, 2.8, .02, .15, 0xe2b562);
    }
    for (const z of [87, 93]) box(69.9, 3, z, .3, 6, .6, 0xc68749);
    finish();
    return maze;
  }

  // 星のラグ。王冠と箱は霧の向こうの目印だけ。西の青い門も今は閉じておく。
  function buildRug(G, materials) {
    const T = G.THREE, { M, BX } = G.util, { x, z, r } = MAP.rug;
    const rug = new T.Group();
    rug.name = 'rug'; rug.position.set(x, 0, z); G.solo.root.add(rug);
    const { box, plain, finish } = boxes(G, rug);
    function mat(geo, color, y) {
      const mesh = new T.Mesh(geo, M(color));
      mesh.rotation.x = -PI / 2; mesh.position.y = y; mesh.receiveShadow = true; rug.add(mesh);
    }
    mat(new T.CircleGeometry(r, 48), 0x263f72, .02);
    mat(new T.RingGeometry(r * .93, r, 48), 0xe4a94e, .03);
    const stars = [];
    for (let i = 0; i < 12; i++) {
      const a = i * PI / 6, shape = new T.Shape();
      for (let j = 0; j < 10; j++) {
        const b = a + j * PI / 5, s = r * (j % 2 ? .041 : .094);
        const u = r * .76 * Math.sin(a) + s * Math.sin(b), v = r * .76 * Math.cos(a) + s * Math.cos(b);
        if (!j) shape.moveTo(u, v); else shape.lineTo(u, v);
      }
      stars.push(shape);
    }
    mat(new T.ShapeGeometry(stars), 0xefbb4a, .04);
    const n = 36, radius = r + .7, width = 2 * radius * Math.tan(PI / n);
    for (let i = 0; i < n; i++) {
      const a = 2 * PI * i / n, dx = -radius * Math.cos(a), dz = radius * Math.sin(a);
      const yaw = a - PI / 2, door = i === 0 || i === 1 || i === n - 1;
      const h = door ? 3.3 : 2.7;
      G.col.box({ x: x + dx, z: z + dz, w: width, d: 1.4, h, yaw });
      box(dx, h / 2, dz, width, h, 1.4, door ? 0x1b3864 : materials.colors[i % 4], yaw, materials.blocks, true);
      if (door) box(dx, h, dz, width, .12, 1.44, 0xe3ae56, yaw, plain);
    }
    // 床からも閉じた門を見分けられるよう、濃紺の敷物と金色の錠を置く。
    box(-radius - 2.25, .01, 0, 3.2, .02, 4.8, 0x1b3864);
    for (const side of [-1, 1]) {
      box(-radius - 2.25, .025, side * 2.15, 3.2, .02, .12, 0xe3ae56);
      box(-radius - .76, 1.95, side * .38, .13, .75, .15, 0xc99f68);
    }
    box(-radius - .76, 2.32, 0, .13, .15, .91, 0xc99f68);
    box(-radius - .78, 1.34, 0, .19, .85, 1.24, 0xe3ae56);
    box(-radius - .89, 1.34, 0, .05, .35, .19, 0x422c26);
    finish();
    // 箱・ふた・錠前・頭・王冠。西の門と机の両方へ向ける。
    const king = new T.Group();
    king.name = 'toy-king'; king.rotation.y = -2.14; rug.add(king);
    function piece(geo, color, y, z = 0) {
      const m = new T.Mesh(geo, M(color));
      m.position.set(0, y, z); king.add(m);
    }
    piece(BX(5.6, 2.8, 4.2), 0x693d29, 1.4);
    piece(BX(5.9, .54, 4.5), 0xc48830, 2.9);
    piece(BX(.9, 1.2, .25), 0xf2b646, 2.4, 2.2);
    piece(new T.SphereGeometry(1.65, 12, 8), 0x242a49, 3.75);
    piece(cut(T, [[-1.35, 0], [-1.9, 1.9], [-.8, .95], [0, 2.2], [.8, .95], [1.9, 1.9], [1.35, 0]], 1.6), 0xe3a72d, 4.8);
    return rug;
  }

  function cut(T, points, depth) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
  }

  function part(G, parent, name, geo, mat, x, y, z, outline = false) {
    const m = new G.THREE.Mesh(geo, mat);
    m.name = name; m.position.set(x, y, z); parent.add(m);
    if (outline) G.util.addOutline(m);
    return m;
  }

  // ----- ダンボール兵。+z が正面。顔とテープは箱の面に直接描く -----
  function makeDanboru(G, tex) {
    const T = G.THREE, { BX, toonMat } = G.util;
    const model = new T.Group();
    const shade = 0xc5b2aa, kraft = toonMat(0xc99f68, { shade }), dark = toonMat(0xb98a52, { shade });
    function tape(c, x, y, w, h) {
      c.fillStyle = '#debf91'; c.strokeStyle = '#885e39'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y);
      for (let i = 0; i <= 6; i++) c.lineTo(x + w - i * w / 6, y + h - (i % 2) * 4);
      c.closePath(); c.fill(); c.stroke();
    }
    // 左上が前、右上が後ろ、左下が側面、右下が上面。箱1つにつき描画1回。
    function carton(w, h, d, head) {
      const geo = BX(w, h, d), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const face = Math.floor(i / 4);
        uv.setXY(i, (uv.getX(i) * 126 + 1 + (face === 5 || face === 2 ? 128 : 0)) / 256,
          (uv.getY(i) * 126 + 1 + (face >= 4 ? 128 : 0)) / 256);
      }
      const map = tex(256, 256, c => {
        c.fillStyle = head ? '#d9ab72' : '#cc985f'; c.fillRect(0, 0, 256, 256);
        c.fillStyle = '#825633'; c.fillRect(191, 0, 2, 128);
        tape(c, 179, head ? 91 : -3, 26, 42);
        tape(c, 51, 125, 26, 43);
        if (head) {
          tape(c, 124, 178, 136, 28);
          for (const x of [31, 97]) {
            c.fillStyle = '#24191b'; c.beginPath(); c.ellipse(x, 62, 12, 17, 0, 0, 2 * PI); c.fill();
            c.fillStyle = '#fff5da'; c.beginPath(); c.arc(x - 3, 56, 4, 0, 2 * PI); c.fill();
            c.strokeStyle = '#35211b'; c.lineWidth = 5; c.lineCap = 'round';
            c.beginPath(); c.moveTo(x - 10, x < 64 ? 29 : 39); c.lineTo(x + 10, x < 64 ? 39 : 29); c.stroke();
          }
        } else {
          c.fillStyle = '#ebc28b'; c.strokeStyle = '#996a40';
          c.save(); c.beginPath(); c.rect(0, 0, 128, 128); c.clip();
          c.beginPath(); c.ellipse(64, 94, 45, 74, 0, 0, 2 * PI); c.fill(); c.stroke(); c.restore();
          tape(c, 14, -5, 21, 33); tape(c, 93, -5, 21, 33);
          tape(c, -4, 80, 136, 23); tape(c, -4, 208, 136, 23);
        }
      });
      const m = part(G, model, head ? 'head' : 'body', geo, toonMat(0xffffff, { map, shade }), 0, head ? 1.18 : .515, 0, true);
      m.castShadow = true;
      return m;
    }
    carton(.64, .69, .54, false);
    part(G, model, 'neck', BX(.28, .07, .25), dark, 0, .88, 0);
    const head = carton(.59, .55, .52, true);
    part(G, head, 'beak', new T.ConeGeometry(.115, .18, 4), dark, 0, -.108, .35).rotation.x = PI / 2;
    part(G, model, 'tail', new T.ConeGeometry(.12, .27, 4), kraft, 0, .31, -.38).rotation.x = -1.99;

    // 前から見える切り口だけに、段ボールの波を描く。
    const edge = toonMat(0xffffff, { shade, map: tex(96, 32, c => {
      c.fillStyle = '#d5a56c'; c.fillRect(0, 0, 96, 32);
      c.strokeStyle = '#926039'; c.lineWidth = 4; c.beginPath();
      for (let i = 0; i <= 8; i++) c.lineTo(i * 12, i % 2 ? 27 : 5);
      c.stroke(); c.strokeRect(0, 0, 96, 32);
    }) });
    const crest = cut(T, [[-.14, 0], [-.08, .13], [0, .16], [0, .1], [.12, .14], [.12, 0]], .064);
    const foot = cut(T, [[-.28, 0], [.12, 0], [.12, .19], [-.05, .19], [-.05, .08], [-.28, .08]], .2);
    for (const geo of [crest, foot]) {
      const { position, normal, uv } = geo.attributes;
      for (let i = 0; i < uv.count; i++) {
        const y = position.getY(i), z = position.getZ(i);
        if (normal.getX(i) > -.8) uv.setXY(i, .12, .7);
        else if (geo === crest) uv.setXY(i, y / .13, .5 + z / .064);
        else uv.setXY(i, .5 + z / .2, y / .08);
      }
    }
    part(G, head, 'crest', crest, edge, 0, .275, 0).rotation.y = PI / 2;
    const wing = cut(T, [[-.1, .04], [.1, .04], [.1, -.32], [.047, -.46], [-.047, -.46], [-.1, -.32]], .08);
    for (const side of [-1, 1]) {
      part(G, model, 'foot' + side, foot, edge, side * .18, 0, .04).rotation.y = PI / 2;
      const arm = part(G, model, 'wing' + side, wing, kraft, side * .35, .78, .02);
      arm.rotation.set(-.45, PI / 2, side * .4, 'ZXY');
    }
    const stick = new T.LatheGeometry([new T.Vector2(0, -.46), new T.Vector2(.032, -.46),
      new T.Vector2(.032, .83), new T.Vector2(0, 1.1)], 6);
    part(G, model, 'spear', stick, toonMat(0xecca90, { shade }), -.52, .48, .24, true).rotation.x = .15;

    const shield = cut(T, [[-.24, .33], [.24, .33], [.24, -.18], [0, -.33], [-.24, -.18]], .08);
    const { position, uv } = shield.attributes;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, position.getZ(i) > 0 ? .5 + position.getX(i) / .49 : 0, .5 + position.getY(i) / .67);
    }
    const cross = tex(128, 160, c => {
      c.fillStyle = '#a67340'; c.fillRect(0, 0, 128, 160);
      c.fillStyle = '#d2a56e'; c.beginPath(); c.moveTo(9, 9); c.lineTo(119, 9); c.lineTo(119, 116);
      c.lineTo(64, 151); c.lineTo(9, 116); c.fill();
      for (const a of [-.65, .65]) {
        c.save(); c.translate(64, 71); c.rotate(a); tape(c, -12, -54, 24, 108); c.restore();
      }
    });
    part(G, model, 'shield', shield, toonMat(0xffffff, { map: cross, shade }), .48, .57, .35, true).rotation.y = .48;
    return model;
  }

  // 入口側と奥で1組ずつ。各組は4か所のうち2〜3か所に出す。
  function deskEnemies(G, model, rand, onDie) {
    const groups = [
      [[-2, -.8], [-1, 1.6], [1, .2], [1, 2.7]],
      [[-3, -8], [-.5, -9.2], [.5, -6.8], [2.5, -8.4]],
      [[10, -.3], [12.5, -2], [13, 1], [15, -.4]],
      [[13, 6], [15, 8.5], [16, 5], [18, 7.5]],
    ];
    const spots = [];
    for (const offset of [0, 2]) {
      const group = groups[offset + Math.floor(rand() * 2)];
      const n = Math.min(group.length, count(rand, MAP.desk.soldiersPerGroup));
      for (let i = 0; i < n; i++) spots.push(group.splice(Math.floor(rand() * group.length), 1)[0]);
    }
    const squad = [];
    for (const [x, z] of spots) squad.push(addDanboru(G, model, DESK.X(x), DESK.Z(z), rand, squad, onDie, TOP));
    return squad.length;
  }

  function addDanboru(G, model, x, z, rand, squad, onDie, y = 0) {
    const mesh = model.clone();
    mesh.visible = true;
    const data = { x, z, rand, squad, step: 0, wait: .4 + rand(), tx: x, tz: z, returning: false, detour: 0,
      shieldAt: 0, swing: 0, cool: 0, look: 0 };
    for (const name of ['head', 'foot1', 'foot-1', 'wing1', 'wing-1', 'spear', 'shield']) data[name] = mesh.getObjectByName(name);
    return G.enemy.add({
      name: 'ダンボール兵', x, z, y, yaw: y === TOP ? Math.atan2(SPAWN.x - x, SPAWN.z - z) : Math.atan2(RAMP.x - x, RAMP.end - z),
      r: .55, h: 1.5, hp: 30, weight: 1, mesh, data, onDie, update: updateDanboru,
      onHit(h, e, G) {
        if (h.silent) return;
        // つかまれている間は本体が update を止めるので、ここで予告を消す。
        if (h.ub) { e.state = 'idle'; data.swing = 0; }
        if (!h.front && !h.ub) return;
        const strong = h.ub || h.kb >= 6;
        if (!strong && G.clock < data.shieldAt) return;
        data.shieldAt = G.clock + 2.5;
        return strong;
      },
    });
  }

  const THRUST = { r: 1.9, arc: 50, dmg: 8, kb: 4 };
  function updateDanboru(dt, e, G) {
    const p = G.player, d = e.data;
    const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
    e.vel.set(0, 0, 0);
    e.mesh.visible = dist <= G.scene.fog.far + 20;
    d.cool = Math.max(0, d.cool - dt);
    d.look = 0;
    if (e.busy || !p.alive || !e.mesh.visible) {
      d.swing = 0; e.state = 'idle';
      if (!e.mesh.visible) return;
    } else if (d.swing > 0) {
      // 予告中は向きを固定。突いた後の戻りまで、ほかの兵に順番を渡さない。
      d.swing = Math.max(0, d.swing - dt);
      if (e.state === 'attack' && d.swing <= .4 + 1e-6) {
        if (G.enemy.sees(e, p)) G.enemy.strike(e, THRUST);
        e.state = 'idle'; d.cool = .4 + 1.4;
      }
    } else {
      if (!returnHome(e, dt, 3.2)) {
        if (dist <= 12 && G.enemy.sees(e, p)) {
          let active = 0;
          for (const other of d.squad) if (other.alive && other.data.swing > 0) active++;
          const angle = e.face(p.pos.x, p.pos.z, 6, dt);
          if (active >= 2 || d.cool > 0) {
            if (dist > 3.6) e.vel.set(dx * 3.2 / dist, 0, dz * 3.2 / dist);
            else if (dist < 2.8 && dist > .01) e.vel.set(-dx * 1.2 / dist, 0, -dz * 1.2 / dist);
          } else if (dist > THRUST.r) {
            e.vel.set(dx * 3.2 / dist, 0, dz * 3.2 / dist);
          } else if (angle < .1) {
            d.swing = .5 + .4; e.state = 'attack'; G.enemy.tell(e);
          }
        } else patrol(e, dt, 1.2);
      }

      avoidWall(e, G);
    }
    poseDanboru(e, dt, d.shieldAt - G.clock);
  }

  function patrol(e, dt, speed) {
    const d = e.data;
    if (d.wait > 0) {
      d.wait -= dt; d.look = Math.sin(d.wait * 6) * .53;
      if (d.wait <= 0) {
        const a = d.rand() * 2 * PI, r = 1 + 2 * d.rand();
        d.tx = d.x + Math.cos(a) * r; d.tz = d.z + Math.sin(a) * r;
      }
    } else if (e.wall || Math.hypot(d.tx - e.pos.x, d.tz - e.pos.z) < .12) {
      d.wait = .7 + d.rand();
    } else walk(e, d.tx, d.tz, speed, dt);
  }

  function returnHome(e, dt, speed) {
    const d = e.data;
    const home = Math.hypot(e.pos.x - d.x, e.pos.z - d.z);
    if (home > 20) d.returning = true;
    if (home < .4) { d.returning = false; d.detour = 0; }
    if (d.returning) {
      if (d.detour > 0) {
        d.detour -= dt;
        walk(e, e.pos.x + d.alongX, e.pos.z + d.alongZ, speed, dt);
      } else walk(e, d.x, d.z, speed, dt);
    }
    return d.returning;
  }

  function avoidWall(e, G) {
    const d = e.data;
    // 目は鉛筆の上を通るが、足は引っかかる。低い段差なら跳び、帰り道の本はふちに沿って回る。
    const w = e.wall;
    if (w && e.ground && e.vel.x * w.x + e.vel.z * w.z < -.01) {
      const y = G.col.groundAt(e.pos.x - w.x * .8, e.pos.z - w.z * .8, e.pos.y + 1);
      if (y > e.pos.y + .4) e.vy = 8;
      else if (d.returning && d.detour <= 0) {
        const side = e.vel.z * w.x > e.vel.x * w.z ? 1 : -1;
        d.alongX = -w.z * side; d.alongZ = w.x * side;
        d.detour = .6;
      }
    }
  }

  function walk(e, x, z, speed, dt) {
    e.face(x, z, 4, dt);
    e.vel.set(x - e.pos.x, 0, z - e.pos.z).setLength(speed);
  }

  function poseDanboru(e, dt, shieldTime) {
    const d = e.data, speed = e.vel.length();
    d.step += dt * speed * 5;
    const step = speed ? Math.sin(d.step) : 0;
    const pull = e.state === 'attack' ? Math.min(1, (.9 - d.swing) * 5) : 0;
    const stab = e.state === 'attack' ? 0 : Math.min(1, d.swing / .27);
    const open = Math.max(0, Math.min(1, shieldTime * 5, (2.5 - shieldTime) * 10));
    d.head.rotation.y = d.look;
    e.mesh.position.y = .032 * Math.abs(step);
    e.mesh.rotation.x = .17 * stab - .1 * pull;
    for (let side = -1; side <= 1; side += 2) {
      const foot = d['foot' + side];
      foot.position.y = Math.max(0, side * step) * .06;
      foot.position.z = .04 + side * step * .15;
    }
    d['wing-1'].rotation.x = -.45 - step * .18 + .9 * pull - 1.05 * stab;
    d['wing1'].rotation.x = -.45 + step * .18 + open * .82;
    d.spear.rotation.x = .15 + .1 * step + 1.22 * pull + 1.53 * stab;
    d.spear.position.set(-.52 + .08 * stab, .48 + .13 * pull + .32 * stab, .24 - .42 * pull + .11 * step + .47 * stab);
    d.shield.rotation.y = .48 + 1.08 * open;
    d.shield.rotation.z = -.38 * open;
    d.shield.position.set(.48 + .21 * open, .57 - .13 * open + .06 * pull, .35 - .58 * open - step * .08);
  }

  // ----- ゼンマイ歯車ペンギン。ブリキの胴と丸い頭は同じ回転体 -----
  function makeZenmai(G, tex) {
    const T = G.THREE, { toonMat } = G.util;
    const model = new T.Group(), body = new T.Group();
    model.add(body); body.name = 'spin';
    const brass = toonMat(0xf0b447, { shade: 0xb48a65, gloss: .55, spec: 0xffe58c });
    const tin = toonMat(0x829bb0, { shade: 0x8796ae });
    // 背を継ぎ目にして、高さに合わせて模様を貼る。首輪・鋲・眉もここに描く。
    const profile = [[0, .13], [.29, .14], [.39, .23], [.4, .28], [.294, .79], [.304, .85],
      [.273, .89], [.25, 1.1], [.2, 1.2], [.097, 1.28], [.07, 1.34], [0, 1.34]];
    const shell = new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), 12, PI);
    const { uv, position } = shell.attributes;
    for (let i = 0; i < uv.count; i++) uv.setY(i, position.getY(i) / 1.35);
    const metal = tex(256, 256, c => {
      c.fillStyle = '#829ab1'; c.fillRect(0, 0, 256, 256);
      c.fillStyle = '#51667c'; c.fillRect(0, 200, 256, 56);
      c.fillStyle = '#acc1cc'; c.fillRect(0, 203, 256, 6);
      c.fillStyle = '#46586a';
      for (const x of [0, 82, 174, 255]) {
        c.fillRect(x, 0, 2, 199);
        for (let y = 35; y < 196; y += 27) for (const dx of [-4, 6]) {
          c.beginPath(); c.arc(x + dx, y, 2, 0, PI * 2); c.fill();
        }
      }
      c.fillStyle = '#493020'; c.fillRect(0, 91, 256, 18);
      c.fillStyle = '#efb549'; c.fillRect(0, 94, 256, 11); c.fillRect(0, 0, 256, 15);
      for (const side of [-1, 1]) {
        const x = 128 + side * 21;
        c.fillStyle = '#121928'; c.beginPath(); c.ellipse(x, 60, 9, 11, 0, 0, 2 * PI); c.fill();
        c.fillStyle = '#faedcc'; c.beginPath(); c.arc(x - 2, 56, 2.6, 0, 2 * PI); c.fill();
        c.save(); c.translate(x, 42); c.rotate(-side * .33);
        c.fillStyle = '#3b2d22'; c.fillRect(-13, -5, 26, 10);
        c.fillStyle = '#edb148'; c.fillRect(-11, -3, 22, 6); c.restore();
      }
    });
    part(G, body, 'tin', shell, toonMat(0xffffff, { map: metal, shade: 0x8e9fb4, gloss: .45 }), 0, 0, 0, true).castShadow = true;
    part(G, body, 'beak', new T.ConeGeometry(.094, .19, 4), brass, 0, .955, .34).rotation.x = PI / 2;
    part(G, body, 'tail', new T.ConeGeometry(.09, .22, 6), tin, 0, .27, -.45).rotation.x = -1.9;
    const teeth = [];
    for (let i = 0; i < 32; i++) {
      const a = (i - .5) * PI / 16, r = i % 4 < 2 ? .193 : .15;
      teeth.push([Math.sin(a) * r, Math.cos(a) * r]);
    }
    const gear = cut(T, teeth, .056);
    function bolt(geo, scale) {
      const { uv, position } = geo.attributes;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, .5 + position.getX(i) * scale, .5 + position.getY(i) * scale);
    }
    bolt(gear, 2.5);
    const hub = tex(64, 64, c => {
      c.fillStyle = '#f2b848'; c.fillRect(0, 0, 64, 64);
      for (const r of [19, 10]) {
        c.strokeStyle = '#74401a'; c.lineWidth = 3; c.beginPath(); c.arc(32, 32, r, 0, PI * 2); c.stroke();
      }
    });
    const cog = toonMat(0xffffff, { map: hub, shade: 0xb48a65, gloss: .55, spec: 0xffe58c });
    part(G, body, 'gear', gear, cog, 0, .51, .354).rotation.x = -.19;
    const wing = cut(T, [[-.11, 0], [-.07, .09], [.07, .09], [.11, 0], [.1, -.11],
      [.14, -.13], [.14, -.18], [.1, -.18], [.12, -.25], [.08, -.26], [.09, -.32],
      [.04, -.34], [0, -.42], [-.04, -.34], [-.09, -.32], [-.08, -.26], [-.12, -.25],
      [-.1, -.18], [-.14, -.18], [-.14, -.13], [-.1, -.11]], .068);
    bolt(wing, 5);
    const foot = cut(T, [[-.095, -.1], [.095, -.1], [.12, .16], [.05, .14], [0, .2], [-.05, .14], [-.12, .16]], .135);
    for (const side of [-1, 1]) {
      const arm = part(G, body, 'wing' + side, wing, cog, side * .347, .68, 0, true);
      arm.rotation.set(0, side * 1.38, side * .43, 'ZXY');
      part(G, body, 'foot' + side, foot, brass, side * .16, .07, .04).rotation.x = PI / 2;
    }
    // 真鍮の巻き鍵。左右の穴はくり抜き、軸を中心に回す。
    part(G, body, 'shaft', new T.CylinderGeometry(.048, .048, .34, 8), brass, 0, .68, -.45).rotation.x = PI / 2;
    const key = new T.Shape();
    key.moveTo(0, -.062);
    for (const side of [1, -1]) {
      for (let i = -4; i <= 4; i++) {
        const a = i * PI / 6;
        key.lineTo(side * (.147 + .113 * Math.cos(a)), side * .113 * Math.sin(a));
      }
      key.lineTo(0, side * .062);
      const hole = new T.Path(); hole.absarc(side * .147, 0, .056, 0, 2 * PI);
      key.holes.push(hole);
    }
    const handle = new T.ExtrudeGeometry(key, { depth: .056, curveSegments: 4, bevelEnabled: false });
    part(G, body, 'key', handle, brass, 0, .68, -.65, true);

    const stars = [];
    for (let i = 0; i < 3; i++) {
      const a = i * PI * 2 / 3, shape = new T.Shape();
      shape.moveTo(.4 * Math.cos(a), .4 * Math.sin(a) + .13);
      for (let j = 1; j < 10; j++) {
        const b = j * PI / 5, r = j % 2 ? .052 : .13;
        shape.lineTo(.4 * Math.cos(a) + r * Math.sin(b), .4 * Math.sin(a) + r * Math.cos(b));
      }
      stars.push(shape);
    }
    const sparkle = part(G, model, 'stars', new T.ShapeGeometry(stars),
      new T.MeshBasicMaterial({ color: 0xffd331, side: T.DoubleSide }), 0, 1.55, .28);
    sparkle.rotation.x = -1; sparkle.visible = false;
    const strip = part(G, model, 'warning', new T.PlaneGeometry(1.2, 12),
      new T.MeshBasicMaterial({ color: 0xff1829, transparent: true, opacity: .62, depthWrite: false }), 0, .04, 6);
    strip.rotation.x = -PI / 2; strip.visible = false;
    return model;
  }

  // 同じ候補は2回選ばない。入口は仕事2の順番、奥は方面もくじ引き。
  function deployment(G, layout, area, rand, squads) {
    return function deploy(groups, model, spawn, key) {
      const squad = squads[key], n = count(rand, area[key]);
      let pool = [];
      for (let i = 0; i < n; i++) {
        if (!pool.length) pool = groups.filter(g => g.length);
        if (!pool.length) break;
        const index = layout === FLOOR ? 0 : Math.floor(rand() * pool.length);
        const spots = pool.splice(index, 1)[0];
        const [x, z] = spots.splice(Math.floor(rand() * spots.length), 1)[0];
        squad.push(spawn(G, model, layout.X(x), layout.Z(z), rand, squad));
      }
    };
  }

  // 坂の前・門の奥・坂の裏で候補を分ける。机で見回った時間には左右されない。
  function floorEnemies(G, soldier, gear, rand, squads) {
    const gears = [
      [[-26.5, 41], [-5, 40], [-26, 43]],
      [[-14, 54], [-5, 56], [3, 49]],
      [[-26, 26], [-7, 21], [3, 29]],
    ];
    const soldiers = [
      [[-26, 47], [-2, 37], [-6, 31]],
      [[-25, 55], [-15, 50], [-3, 48]],
      [[-12, 20], [2, 18], [-21, 24]],
    ];
    const deploy = deployment(G, FLOOR, MAP.floor, rand, squads);
    deploy(gears, gear, addZenmai, 'gears');
    deploy(soldiers, soldier, addDanboru, 'soldiers');
  }

  // 3方面から各種1体ずつまで。入口と同じ隊に入れ、同時攻撃の枠を共有する。
  function mazeEnemies(G, soldier, gear, gunner, rand, squads) {
    const deploy = deployment(G, MAZE, MAP.maze, rand, squads);
    deploy([
      [[-24, 76], [-12, 68], [-21, 84]],
      [[1, 78], [14, 67], [13, 82]],
      [[30, 86], [18, 94], [45, 89]],
    ], soldier, addDanboru, 'soldiers');
    deploy([
      [[-24, 66], [-17, 79], [-11, 86]],
      [[-5, 67], [6, 74], [15, 77]],
      [[22, 85], [31, 95], [29, 69]],
    ], gear, addZenmai, 'gears');
    deploy([
      [TOWERS[0], [-16, 91]],
      [TOWERS[1], [7, 85]],
      [TOWERS[2], [26, 76]],
    ], gunner, addKeshigomu, 'gunners');
  }

  function addZenmai(G, model, x, z, rand, squad) {
    const mesh = model.clone();
    mesh.visible = true;
    const data = { x, z, rand, squad, step: 0, wait: .4 + rand(), tx: x, tz: z, returning: false, detour: 0,
      wind: 0, rush: 0, dizzy: 0, rest: 0, cool: 0 };
    for (const name of ['spin', 'gear', 'key', 'foot1', 'foot-1', 'wing1', 'wing-1', 'warning', 'stars']) {
      data[name] = mesh.getObjectByName(name);
    }
    return G.enemy.add({
      name: 'ゼンマイ歯車ペンギン', x, z, yaw: Math.atan2(RAMP.x - x, RAMP.end - z),
      r: .5, h: 1.35, hp: 24, weight: 1, mesh, data, update: updateZenmai,
      onHit(h, e) {
        if (data.dizzy > 0) h.dmg *= 1.5;
        if (h.ub && data.wind > 0) stopRush(e);  // つかまれている間は本体が update を止める
      },
      onDie(e) {
        stopRush(e);
        data.stars.visible = false;
      },
    });
  }

  function stopRush(e) {
    const d = e.data;
    d.warning.visible = e.armor = false;
    e.solid = true;
    d.wind = d.rush = d.spin.rotation.y = 0;
    if (e.alive) e.state = 'idle';
  }

  const CHARGE = { r: .5 + .7, arc: 140, dmg: 12, kb: 6.5, cd: .6 };
  function updateZenmai(dt, e, G) {
    const d = e.data, p = G.player;
    const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
    e.vel.set(0, 0, 0);
    e.mesh.visible = dist <= G.scene.fog.far + 20;
    if (!e.mesh.visible) { stopRush(e); return; }
    d.rest = Math.max(0, d.rest - dt);
    d.cool = Math.max(0, d.cool - dt);
    d.dizzy = Math.max(0, d.dizzy - dt);
    if (e.busy || !p.alive || d.dizzy > 0) {
      stopRush(e);
    } else if (e.armor) {
      // wall は前のコマに進んだ結果。最後の一歩の衝突も時間切れより先に見る。
      if (e.wall && e.wall.x * d.fx + e.wall.z * d.fz < -.5) {
        stopRush(e);
        d.dizzy = e.stun = 1.5;
        G.fx.shake(.09);
      } else if (d.rush <= 1e-6) {
        stopRush(e);
        d.rest = 1; d.cool = 2;
      }
    } else if (d.wind > 0) {
      if (d.wind > .3 + 1e-6) e.face(p.pos.x, p.pos.z, 2, Math.min(dt, d.wind - .3));
      d.wind -= dt;
      if (d.wind <= 1e-6) {
        d.wind = 0; d.warning.visible = false;
        d.fx = Math.sin(e.yaw); d.fz = Math.cos(e.yaw);
        // 押し合いで相手を運んだり、進路をそらされたりしないようにする。
        e.armor = true; e.solid = false;
        d.rush = 1.1;
      }
    } else if (!d.rest) {
      if (!returnHome(e, dt, 2.4)) {
        if (dist <= 14 && G.enemy.sees(e, p)) {
          const angle = e.face(p.pos.x, p.pos.z, 6, dt);
          if (dist > 10) e.vel.set(dx * 2.4 / dist, 0, dz * 2.4 / dist);
          else if (dist < 4) e.vel.set(-dx, 0, -dz).setLength(1.5);
          else if (!d.cool && angle < .1 && e.ground && !d.squad.some(o => o.alive && o.state === 'attack')) {
            e.state = 'attack'; d.wind = .8; d.warning.visible = true;
            G.enemy.tell(e);
          }
        } else patrol(e, dt, 1.5);
      }
      avoidWall(e, G);
    }
    if (e.armor) {
      const speed = 11 * Math.min(1, d.rush / dt);
      e.vel.set(d.fx * speed, 0, d.fz * speed);
      G.enemy.strike(e, CHARGE);
      d.rush -= dt;
    }
    poseZenmai(e, dt);
  }

  function poseZenmai(e, dt) {
    const d = e.data, speed = e.vel.length();
    d.key.rotation.z += dt * (d.wind ? 24 : e.armor ? 12 : 1.4);
    d.gear.rotation.z -= dt * (2 + speed);
    d.stars.visible = d.dizzy > 0;
    d.stars.rotation.z += dt * 6;
    if (e.armor) d.spin.rotation.y += dt * 25;
    d.spin.rotation.x = d.wind ? -.16 * (1 - d.wind / .8) : 0;
    d.step += dt * speed * 6;
    const step = speed && !e.armor ? Math.sin(d.step) : 0;
    d.spin.rotation.z = step * .09 + d.rest * .23 * Math.sin(d.rest * 14);
    for (let side = -1; side <= 1; side += 2) {
      d['foot' + side].position.set(side * .16, .07 + Math.max(0, step * side) * .07, .04 + step * side * .1);
      d['wing' + side].rotation.z = side * (e.armor ? 1.55 : d.wind ? 1.55 - d.wind * 1.4 : .43 + step * .12);
    }
  }

  // ----- けしごむ砲兵。動きが同じ小さい部品は頂点の色で塗り分けて1回で描く -----
  function makeKeshigomu(G, tex) {
    const T = G.THREE, { BX, toonMat } = G.util, model = new T.Group();
    const ink = toonMat(0xffffff, { vcol: true, shade: 0xa9aaca });
    function painted(parts) {
      const geo = new T.BufferGeometry(), points = [], normals = [], colors = [];
      for (const [shape, color, x, y, z] of parts) {
        const { position, normal } = (shape.index ? shape.toNonIndexed() : shape).attributes;
        const c = new T.Color(color);
        for (let i = 0; i < position.count; i++) {
          points.push(x + position.getX(i), y + position.getY(i), z + position.getZ(i));
          normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
          colors.push(c.r, c.g, c.b);
        }
      }
      geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      geo.setAttribute('tcol', new T.Float32BufferAttribute(colors, 3));
      return geo;
    }
    // 作者の指定でこの敵は参考絵の白い消しゴムと、左右のチューリップにする。
    // 上半分に顔、下半分に紙のケースの前と後ろを描き、1枚に収める。
    const white = 0xf9f8f2, blue = 0x397fbd, gold = 0xffcf60;
    const map = tex(256, 256, c => {
      c.fillStyle = '#f9f8f2'; c.fillRect(0, 0, 256, 256);
      c.lineJoin = c.lineCap = 'round';
      for (const side of [-1, 1]) {
        c.save(); c.translate(76, 2); c.scale(side, 1);
        // 丸い白目と少し内寄りの瞳、先の細い眉。
        c.strokeStyle = '#1b1821'; c.lineWidth = 2.3;
        c.fillStyle = '#fff';
        c.beginPath(); c.ellipse(33, 74, 12, 12.7, 0, 0, 2 * PI); c.fill(); c.stroke();
        c.fillStyle = '#17151b';
        c.beginPath(); c.arc(32, 74, 7, 0, 2 * PI); c.fill();
        c.fillStyle = '#ffce61'; c.beginPath();
        c.moveTo(17, 53); c.lineTo(47, 39); c.lineTo(51, 50); c.lineTo(19, 59); c.closePath();
        c.fill(); c.stroke();
        c.strokeStyle = '#e98e96'; c.lineWidth = 2.1;
        c.shadowColor = '#ff95a6'; c.shadowBlur = 6;
        c.beginPath(); c.moveTo(40, 98); c.lineTo(46, 91); c.lineTo(47, 98);
        c.lineTo(54, 91); c.lineTo(55, 98); c.lineTo(61, 92); c.stroke();
        c.restore();
      }
      c.fillStyle = '#397fbd'; c.fillRect(0, 148, 256, 108);
      for (const x of [64, 192]) {
        c.fillStyle = '#f9f8f2'; c.fillRect(x - 20, 148, 40, 108);
      }
      c.strokeStyle = '#f4faff'; c.lineWidth = 2.2;
      for (const side of [-1, 1]) {
        c.save(); c.translate(64 + side * 40, 197); c.scale(side, 1);
        c.beginPath(); c.moveTo(-10, -6); c.lineTo(-5, 0); c.lineTo(-1, -5);
        c.lineTo(2, 2); c.lineTo(10, -3); c.bezierCurveTo(12, 25, -16, 20, -10, -6);
        c.moveTo(0, 16); c.quadraticCurveTo(-4, 23, -6, 38);
        c.quadraticCurveTo(-14, 30, -12, 21); c.quadraticCurveTo(-5, 26, -6, 38);
        c.quadraticCurveTo(4, 34, 10, 24); c.quadraticCurveTo(0, 25, -6, 38);
        c.stroke(); c.restore();
      }
    });
    const print = toonMat(0xffffff, { map, shade: 0xb6c5dd });
    // 四隅を丸める。顔と花は前面だけに貼り、ケースの白い帯は背にも回す。
    function eraser(w, h, d, radius, sleeve) {
      const geo = new T.BoxGeometry(w, h, d, 3, 3, 3);
      const { position, normal, uv } = geo.attributes;
      const p = new T.Vector3(), core = new T.Vector3(), n = new T.Vector3();
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i);
        core.set(Math.sign(p.x) * (w / 2 - radius), Math.sign(p.y) * (h / 2 - radius),
          Math.sign(p.z) * (d / 2 - radius));
        // 外側の頂点だけを角の円弧に沿わせる。
        n.set(Math.abs(p.x) > w * .4 ? Math.sign(p.x) : 0, Math.abs(p.y) > h * .4 ? Math.sign(p.y) : 0,
          Math.abs(p.z) > d * .4 ? Math.sign(p.z) : 0).normalize();
        p.copy(core).addScaledVector(n, radius);
        position.setXYZ(i, p.x, p.y, p.z);
        const front = normal.getZ(i) > 0, back = normal.getZ(i) < 0;
        normal.setXYZ(i, n.x, n.y, n.z);
        if (sleeve) {
          const u = front ? 64 + 120 * p.x / w : back ? 192 + 120 * p.x / w : 10;
          uv.setXY(i, u / 256, (62 + p.y / h * 110) / 256);
        } else if (front) uv.setXY(i, (76 + p.x / w * 146) / 256, (188 + p.y / h * 130) / 256);
        else uv.setXY(i, .8, .8);
      }
      return geo;
    }
    part(G, model, 'head', eraser(.59, .54, .42, .07, false), print, 0, 1.135, 0, true).castShadow = true;
    part(G, model, 'sleeve', eraser(.62, .66, .446, .013, true), print, 0, .53, 0, true).castShadow = true;
    // 消しゴムの下端と、くちばし・しっぽ・肩の台を一緒に縁取る。台は弾には付けない。
    const tail = new T.LatheGeometry([[0, 0], [.105, .055], [.086, .136], [0, .227]]
      .map(([x, y]) => new T.Vector2(x, y)), 8).rotateX(-1.23);
    const body = painted([
      [eraser(.59, .18, .42, .046, false), white, 0, .204, 0],
      [new T.CylinderGeometry(.009, .091, .132, 4).rotateX(PI / 2).scale(1, .76, 1), gold, 0, 1.022, .274],
      [tail, white, 0, .197, -.165],
      [BX(.085, .25, .102).rotateZ(.74), 0xc5965c, -.369, .868, .024],
    ]);
    part(G, model, 'body', body, ink, 0, 0, 0, true);
    const wing = painted([
      [BX(.104, .35, .197), 0x265d92, 0, -.148, 0],
      [BX(.109, .324, .192), blue, 0, -.143, .009],
      [BX(.088, .083, .18), white, 0, -.363, 0],
    ]);
    const foot = painted([
      [cut(T, [[-.085, -.085], [.085, -.085], [.115, .13], [.056, .105], [0, .17], [-.056, .105], [-.115, .13]], .044).rotateX(PI / 2), gold, 0, -.038, .025],
      [new T.CylinderGeometry(.046, .046, .128, 8), 0xecad47, 0, .024, 0],
    ]);
    for (const side of [-1, 1]) {
      part(G, model, 'wing' + side, wing, ink, side * .342, .74, 0).rotation.z = side * .46;
      part(G, model, 'foot' + side, foot, ink, side * .155, .06, .05);
    }
    // 六角の緑の軸、削り出した木と芯、真鍮の金具。弾にも同じ鉛筆を縮めて使う。
    const pencil = painted([
      [new T.CylinderGeometry(.098, .098, .92, 6).rotateX(PI / 2), 0x548e57, 0, 0, .17],
      [new T.CylinderGeometry(.039, .098, .16, 6).rotateX(PI / 2), 0xeebf8d, 0, 0, .71],
      [new T.CylinderGeometry(.01, .039, .07, 6).rotateX(PI / 2), 0x302c34, 0, 0, .825],
      [new T.CylinderGeometry(.119, .119, .095, 8).rotateX(PI / 2), 0xd4a463, 0, 0, .028],
      [new T.CylinderGeometry(.11, .11, .07, 6).rotateX(PI / 2), 0xe6bd80, 0, 0, -.29],
      [new T.CylinderGeometry(.054, .054, .02, 6).rotateX(PI / 2), 0x41372f, 0, 0, -.33],
    ]);
    const barrel = part(G, model, 'barrel', pencil, ink, -.455, .99, 0, true);
    const flash = part(G, barrel, 'flash', new T.SphereGeometry(.114, 8, 6),
      new T.MeshBasicMaterial({ color: 0xffed67 }), 0, 0, .86);
    part(G, flash, 'halo', new T.SphereGeometry(.19, 8, 6),
      new T.MeshBasicMaterial({ color: 0xffa121, transparent: true, opacity: .46, depthWrite: false }), 0, 0, 0);
    flash.visible = false;
    return model;
  }

  function addKeshigomu(G, model, x, z, rand, squad) {
    const mesh = model.clone(), barrel = mesh.getObjectByName('barrel');
    mesh.visible = true;
    const bullet = barrel.clone(false);
    bullet.name = 'pencil-shot'; bullet.scale.set(.77, .77, .52);
    const data = { squad, barrel, flash: mesh.getObjectByName('flash'), wind: 0, cool: 0, step: 0,
      from: new G.THREE.Vector3(), dir: new G.THREE.Vector3(), bullet };
    for (const name of ['wing1', 'wing-1', 'foot1', 'foot-1']) data[name] = mesh.getObjectByName(name);
    return G.enemy.add({
      name: 'けしごむ砲兵', x, z, y: G.col.groundAt(x, z), yaw: -PI / 2,
      r: .5, h: 1.4, hp: 18, weight: .8, mesh, data, update: updateKeshigomu,
      onHit(h, e) { if (h.ub) cancelAim(e); },
      onDie: cancelAim,
    });
  }

  function cancelAim(e) {
    const d = e.data;
    d.wind = 0; d.flash.visible = false;
    if (e.alive) e.state = 'idle';
  }

  // 肩の位置から照準を合わせる。銃口の位置も、弾の向きもここで固定する。
  function aim(e, target) {
    const d = e.data;
    const b = d.barrel.position;
    d.from.set(b.x * Math.cos(e.yaw), b.y, -b.x * Math.sin(e.yaw)).add(e.pos);
    d.dir.copy(target).sub(d.from); d.dir.y += .85;
    d.dir.normalize();
    d.barrel.rotation.set(-Math.asin(d.dir.y), Math.atan2(d.dir.x, d.dir.z) - e.yaw, 0, 'YXZ');
    d.from.addScaledVector(d.dir, .86);
  }

  function updateKeshigomu(dt, e, G) {
    const d = e.data, p = G.player;
    const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
    e.vel.set(0, 0, 0);
    e.mesh.visible = dist <= G.scene.fog.far + 20;
    if (!e.mesh.visible || e.busy || !p.alive) { cancelAim(e); return; }
    d.cool = Math.max(0, d.cool - dt);
    if (dist < 6) {
      cancelAim(e);
      e.face(p.pos.x, p.pos.z, 6, dt);
      e.vel.set(-dx, 0, -dz).setLength(1.6);
    } else if (d.wind > 0) {
      if (d.wind > .2 + 1e-6) {
        e.face(p.pos.x, p.pos.z, 6, dt);
        aim(e, p.pos);
      }
      d.wind -= dt;
      d.flash.scale.setScalar(1.4 - d.wind * 1.5);
      if (d.wind <= 1e-6) {
        cancelAim(e);
        d.shot = G.enemy.shot(e, { from: d.from, dir: d.dir, mesh: d.bullet, spd: 14, dmg: 7, kb: 3, life: 2 });
        d.cool = 2.2;
      }
    } else if (dist <= 18 && G.enemy.sees(e, p)) {
      const angle = e.face(p.pos.x, p.pos.z, 6, dt);
      if (dist > 14 || dist < 8) {
        e.vel.set(dx, 0, dz).setLength(dist > 14 ? 1.6 : -1.6);
        // 自分から塔を降りるのは、6mより近くまで追いつめられたとき。
        if (G.col.groundAt(e.pos.x + e.vel.x * .4, e.pos.z + e.vel.z * .4, e.pos.y) < e.pos.y - .4) e.vel.set(0, 0, 0);
      }
      if (!e.vel.lengthSq() && !d.cool && angle < .1 && e.ground && dist <= 14) {
        let active = 0;
        for (const other of d.squad) if (other.data.wind || other.data.shot?.alive) active++;
        if (active < 2) {
          aim(e, p.pos);
          d.wind = .6; d.flash.visible = true; d.flash.scale.setScalar(.5);
          e.state = 'attack'; G.enemy.tell(e);
        }
      }
    }
    if (e.vel.lengthSq()) d.step += dt * 10;
    const step = e.vel.lengthSq() ? Math.sin(d.step) : 0;
    d.barrel.position.z = -.18 * Math.max(0, (d.cool - 2) * 5);
    for (let side = -1; side <= 1; side += 2) {
      d['foot' + side].position.set(side * .155, .06 + Math.max(0, step * side) * .07, .05 + step * side * .1);
      d['wing' + side].rotation.x = d.wind && side < 0 ? -1.38 : step * side * .48;
    }
  }

  function init(G) {
    G.solo.register({
      card(el) {
        el.innerHTML = '<p>つくえの上の ダンボール兵を ぜんぶたおそう！</p>' +
          '<button class="mb blue" id="solo-go"><span>しゅっぱつ<small>子供部屋のダンジョン</small></span></button>' +
          '<p id="msg" role="status"></p>';
        el.querySelector('#solo-go').onclick = () => G.solo.start(makeRun());
      },
    });
  }
  if (window.PenGame) init(window.PenGame);
  else addEventListener('penpen-ready', function () { init(window.PenGame); }, { once: true });
})();
