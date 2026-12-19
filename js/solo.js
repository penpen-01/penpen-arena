// 1人用（ダンジョン）。本体とのやりとりは window.PenGame だけ（docs/solo.md）。
(function () {
  'use strict';
  // 調整用。位置は中心 (x, z)、大きさは幅 w・奥行き d、単位 m。敵の数は [最小, 最大]。
  const MAP = {
    future: { x: 102, h: 37, w: 19 }, // 窓の横の飾り棚
    room: { x: 56, z: 48, w: 204, d: 124, sky: 0xe6cfa9, mini: 24, maxEnemies: 10 },
    desk: { x: 0, z: 0, scale: 1, top: 12, fog: [42, 102], soldiersPerGroup: [2, 3] },
    spawn: { x: -15, z: 1, yaw: 1.64 },
    ramp: { x: -16.5, w: 3.2, length: 15, thick: .32 }, // 水平距離。斜辺は約19m
    deskUnder: { x: -8, z: 4, w: 22, d: 18, gap: 1.2 }, // 机の図面上
    floor: { x: -10, z: 37.5, w: 40, d: 49, fog: [32, 68], gears: [2, 3], soldiers: [2, 3] },
    wall: { x: 72, z: -1, w: 98, d: 24, soldiers: [1, 1] },
    shelf: { x: 145, z: -2, w: 20, d: 22, rise: 4.5, fog: [105, 220], gunners: [1, 1] },
    midboss: { x: 128, z: 4, w: 14, d: 14, level: 4 },
    slider: { x: 145, z: 23, diameter: 16 },
    castle: { x: 54, z: 55, scale: 1, gap: 1.2, gunners: [2, 2] },
    track: { x: 54, z: 55, w: 66, d: 64, radius: 9, width: 4, high: 5.2, crossing: 6 },
    domino: { x: -15, z: 0, n: 7, step: 4, width: 3, delay: .14 }, // 城の図面上、西向き
    seesaw: [{ x: 74, z: 65, speed: 19, yaw: -Math.PI / 2 }, { x: 38, z: 17, speed: 27, yaw: Math.PI }],
    bedRoom: { x: 132, z: 88, w: 36, d: 26, h: 10, ceiling: 4, gap: 1.15 },
    lift: { x: 108, z: 88, w: 8, d: 8 },
    toys: { car: { x: 102, z: 38, scale: 1 }, ball: { x: 9, z: 93, scale: 1 } },
    // 各図面での [x,z,高さ]。宝箱は近づくと一度だけ開く。
    chests: { under: [6, -4, 0], tower: [1, 0, 14], maze: [10, 10, 0], bed: [6, 4, 0], heal: 30 },
    keys: { need: 1, shelf: { x: 0, z: 7, radius: 1.5 } },
    arena: { x: -28, z: 70, r: 14, goal: 2.5, angle: 180 }, // 西を0度、+z 側が90度
    door: { x: -17.5, z: 0, w: 24, h: 36 }, // 闘技場からのずれ
    boss: {
      x: -5.5, z: 0, scale: 1, hp: 2700, wall: 12, enter: 7.2, // ラグ中心からのずれ・倍率・体力・壁の高さ・ふちから入る距離
      intro: 5, walk: 2, turn: 2.1, wait: .85,
      slam: { tell: 1, rest: 1.5, reach: 3.2, radius: 3, dmg: 15 },
      rush: { tell: 1, rest: 1.7, speed: 12, dmg: 14 },
      toss: { tell: .8, rest: 1.3, flight: 1.2, dmg: 8 },
      triple: { tell: .8, gap: .25, stuck: 4, rest: .42, dmg: 10 },
    },
  };
  const PI = Math.PI, TOP = MAP.desk.top;
  const FONT = '"M PLUS Rounded 1c", sans-serif';

  // 各区画の図面から部屋の座標へ。形・当たり・出現点で同じ変換を使う。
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
  const UNDER = plan({ x: DESK.X(MAP.deskUnder.x), z: DESK.Z(MAP.deskUnder.z),
    w: MAP.deskUnder.w * DESK.sx, d: MAP.deskUnder.d * DESK.sz }, 0, 0, 22, 18);
  const CASTLE = plan(MAP.castle, 0, 0, 40, 40), BED = plan(MAP.bedRoom, 0, 0, 36, 26);
  const WALL = plan(MAP.wall, 72, -1, 98, 24), MID = plan(MAP.midboss, 0, 0, 14, 14);
  const TRACK = plan(MAP.track, MAP.track.x, MAP.track.z, MAP.track.w, MAP.track.d);
  const SPAWN = { x: DESK.X(MAP.spawn.x), z: DESK.Z(MAP.spawn.z), y: TOP, yaw: MAP.spawn.yaw };
  const RAMP = { x: DESK.X(MAP.ramp.x), z: DESK.Z(13), end: DESK.Z(13) + MAP.ramp.length, w: MAP.ramp.w * DESK.sx };
  const SHELF = plan(MAP.shelf, 0, 0, 20, 22);
  const PEAK = MAP.shelf.rise * 8, LANDING = MAP.shelf.rise * MAP.midboss.level;
  const KEY = { x: SHELF.X(MAP.keys.shelf.x), z: SHELF.Z(MAP.keys.shelf.z) };
  const ANGLE = MAP.arena.angle * PI / 180;
  const GATE = { x: MAP.arena.x - Math.cos(ANGLE) * (MAP.arena.r + .7),
    z: MAP.arena.z + Math.sin(ANGLE) * (MAP.arena.r + .7) };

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
    let left, clearAt, desk, side, rug, boss, gate, marker, soldier, gear, gunner;
    let area = 'desk', keys = 0, badge, shelf, bed, domino, treasure, seesaws;
    const sections = [];
    function section(layout, group) { sections.push({ layout, group }); }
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
        const built = buildDesk(G, tex);
        ({ desk, gate, marker } = built);
        const materials = floorMaterials(G, tex);
        materials.drawing = buildRoom(G, tex);
        section(FLOOR, buildFloor(G, materials));
        side = built.side;
        section(UNDER, buildUnder(G, materials));
        section(WALL, buildWall(G, materials));
        section(MID, buildLanding(G, materials));
        shelf = buildShelf(G, materials);
        section(SHELF, shelf.group);
        section(CASTLE, buildCastle(G, materials));
        section(TRACK, buildTrack(G, materials));
        bed = buildBed(G, materials);
        section(BED, bed.group);
        sections.push(...buildToys(G, materials));
        seesaws = MAP.seesaw.map(o => buildSeesaw(G, o));
        treasure = buildChests(G, bed.inside);
        domino = buildDomino(G);
        rug = buildRug(G, materials);
        boss = buildBoss(G, rug, buildDoor(G));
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
        const high = Math.min(1, p.y / TOP), summit = G.util.clamp((p.y - TOP) / (PEAK - TOP), 0, 1);
        for (let i = 0; i < 2; i++) {
          fog[i] = MAP.floor.fog[i] + high * (MAP.desk.fog[i] - MAP.floor.fog[i])
            + summit * (MAP.shelf.fog[i] - MAP.desk.fog[i]);
        }
        const far = fog[1] + 20;
        desk.visible = DESK.near(p, far) || Math.hypot(p.x - RAMP.x, p.z - RAMP.end) <= far;
        for (const s of sections) s.group.visible = s.layout.near(p, far);
        rug.group.visible = Math.hypot(p.x - MAP.arena.x, p.z - MAP.arena.z) <= far + MAP.arena.r + 1;
        bed.inside.visible = BED.near(p, 0) && p.y < MAP.bedRoom.ceiling;
        domino.update(p, far);
        for (const saw of seesaws) saw.update(p, far);
        shelf.key.rotation.y = G.clock * 1.6;
        shelf.key.position.y = PEAK + 1.25 + .12 * Math.sin(G.clock * 3);
        shelf.glint.scale.setScalar((1.3 + Math.sin(5 * G.clock)) * Math.max(.3, (PEAK - p.y) / 24));
        if (!G.player.alive) return;
        treasure.update(p, far);
        if (left) return;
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
          G.col.remove(side.col); side.mesh.visible = false;
          area = 'ramp';
          marker.visible = true;
          G.solo.top = 'じょうぎの坂へ';
        }
        if (area === 'ramp') {
          marker.position.y = 2.8 + .24 * Math.sin(G.clock * 5);
          if (G.player.sld || p.y < TOP - .5) marker.visible = false;
          // 天板と定規の継ぎ目ではまだ滑り始めていない。横の棚か床に着いたら配置。
          if (!G.player.ground || G.player.sld || (p.y >= TOP && DESK.near(p, .5))) return;
          marker.visible = false;
          area = 'floor';
          floorEnemies(G, soldier, gear, gunner, random(seed ^ 0x51f0), squads);
          domino.arm();
        }
        if (area === 'floor') {
          const onShelf = SHELF.near(p, 0);
          if (onShelf && G.player.ground) shelf.checkpoint(p);
          if (shelf.key.visible && Math.abs(p.y - PEAK) < 1.2 &&
              Math.hypot(p.x - KEY.x, p.z - KEY.z) <= MAP.keys.shelf.radius) {
            keys++;
            shelf.key.visible = false;
            G.fx.sfx('equip', G.player);
            G.fx.sparks(shelf.key.position, 0xffce42, 12, 4);
            badge = keyBadge(G);
          }
          const atGate = p.y < 2 && Math.hypot(p.x - GATE.x, p.z - GATE.z) <= MAP.arena.goal;
          rug.arrow.visible = atGate && keys < MAP.keys.need;
          rug.arrow.position.y = 2.9 + .22 * Math.sin(G.clock * 4);
          rug.beacon.visible = keys >= MAP.keys.need && !atGate;
          if (atGate && keys >= MAP.keys.need) {
            G.enemy.clear();
            area = 'gate'; clearAt = G.clock;
            badge?.remove();
            G.fx.sfx('equip', G.player);
            G.solo.top = '星のラグへ';
          } else if (atGate) G.solo.top = 'かぎが かかっている';
          else if (keys) G.solo.top = 'かぎ ' + keys + '/' + MAP.keys.need;
          else if (onShelf) G.solo.top = shelf.hint(p);
          else if (Math.hypot(p.x - SHELF.X(-7), p.z - SHELF.Z(11)) < 12) G.solo.top = '本だなを のぼろう';
          else G.solo.top = 'へやを たんけんしよう';
          if (treasure.showing()) G.solo.top = 'ひみつの たからばこ！';
        } else if (area === 'gate') {
          const elapsed = G.clock - clearAt;
          rug.open(elapsed);
          if (elapsed >= .9 && Math.hypot(p.x - MAP.arena.x, p.z - MAP.arena.z) < MAP.arena.r - MAP.boss.enter) {
            area = 'boss';
            boss.intro();
          }
        } else if (area === 'boss') boss.update();
      },
      onEnd(why, G) {
        // disposeTree は形と材質を片づける。模様とインスタンス用のバッファはここで返す。
        badge?.remove();
        boss?.retire();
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
    function box(x, y, z, w, h, d, color, yaw = 0, mat = plain, shadow = false, pitch = 0) {
      if (!batches.has(mat)) batches.set(mat, [[], []]);
      stamp.position.set(x, y, z); stamp.scale.set(w, h, d); stamp.rotation.set(pitch, yaw, 0, 'YXZ'); stamp.updateMatrix();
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

    // 天板を少し張り出し、引き出しの左に脚の間の暗い奥行きを残す。
    const base = TOP - 1.2;
    box(0, -1.2, 0, 46.4, .32, 26.4, 0x764125);
    for (const x of [-20.8, 20.8]) for (const z of [-10.8, 10.8]) {
      box(x, base / 2 - TOP, z, 2.1, base, 2.1, 0xa6693e, 0, plain, true);
      box(x, .45 - TOP, z, 2.18, .9, 2.18, 0x683821);
    }
    box(0, -2.2, 10.8, 41, 1.8, 1.4, 0x93532d);
    box(0, base / 2 - TOP, -6, 41, base, 1, 0x4d3026);
    box(11, base / 2 - TOP, 3.2, 15, base, 17, 0x563126);
    for (let i = 0; i < 3; i++) {
      const y = (i + .5) * base / 3 - TOP;
      box(11, y, 11.9, 14.6, base / 3 - .22, .56, 0xb37540);
      box(11, y, 12.24, 4, .56, .32, 0x74402a);
      box(11, y + .15, 12.45, 3.7, .44, .25, 0xd29853);
    }
    // 引き出しと裏板。左の空間は机下の部屋に使う。
    DESK.box(G, { x: 13, z: 0, w: 20, d: 26, h: base });
    DESK.box(G, { x: -8, z: -9, w: 22, d: 8, h: base });
    DESK.box(G, { x: -21, z: 0, w: 4, d: 26, h: base });
    // いすは右横に。座面と背もたれを色分けし、脚と横棒は同じ木。
    for (const x of [25, 33]) for (const z of [-6, 2]) {
      box(x, 3.15 - TOP, z, 1, 6.3, 1, 0x80502f, 0, plain, true);
    }
    for (const z of [-6, 2]) box(33, 10 - TOP, z, .95, 8, .95, 0x8f5b36);
    box(29, 6.2 - TOP, -2, 10, 1, 10, 0xb57c45, 0, plain, true);
    box(29, 6.95 - TOP, -2, 9.8, .5, 9.8, 0x347f91);
    box(33, 12.3 - TOP, -2, 1, 4.2, 10, 0x287993, 0, plain, true);
    box(33, 14.3 - TOP, -2, 1.08, .36, 10, 0xe2aa48);
    DESK.box(G, { x: 29, z: -2, w: 10, d: 10, h: 7.2 });
    DESK.box(G, { x: 33, z: -2, w: 1, d: 10, h: 14.5 });
    // 机の裏へはまだ回れない。
    box(0, base / 2 - TOP, -12, 46, base, 2, 0x80502f);
    DESK.box(G, { x: 0, z: -13.5, w: 46, d: 1, h: base });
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
    rim(22.5, .5, 7, PI / 2, 0x347880);
    rim(22.5, 11, 2, PI / 2, 0x347880);
    // 右の本止めも、定規が倒れきった時に外れる。
    const side = { mesh: place(BX(1, 3.8, 6), M(0x347880), 22.5, 1.9, 7),
      col: solid(22.5, 7, 1, 3.8, 6) };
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
    solid(-9, -5, 5.6, 1.32, 6.6, 0, true);
    [0x2e63b8, 0xf2c230, 0xba4734].forEach((color, i) => {
      const y = .22 + i * .44;
      box(-9, y, -5, 5.6, .44, 6.6, color, 0, plain, true);
      box(-8.93, y, -5, 5.5, .3, 6.62, 0xe2bf88);
      box(-6.24, y, -5, .1, .3, 6.38, 0xe2bf88);
      box(-11.5, y + .22, -5, .29, .018, 6.6, 0x353858);
    });
    box(-9, 1.33, -6.3, 3, .02, 1.4, 0xd9ba86);
    for (const z of [-6.5, -6.1]) box(-9, 1.35, z, 2.45, .01, .06, 0x29415e);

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
    // ふちの外に留めた読書灯。電球は明るい色だけで光源は足さない。
    box(-7, 6, 12.6, .5, 12, .55, 0x185365);
    box(-5, 11.8, 12.6, 4.5, .5, .55, 0x185365);
    place(new T.CylinderGeometry(.85, 2.4, 2.5, 10), cup, -3, 10.4, 12.6);
    place(new T.CylinderGeometry(2.4, 2.4, .3, 10), band, -3, 9.15, 12.6);
    solid(-7, 12.6, .5, 12, .55);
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
    return { desk, gate, marker, side };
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
    const back = z - d / 2;
    // うしろの出窓。ガラスを空色にして、両側にひだとタッセル。
    for (const cx of [-6, 54]) {
      box(cx, 27, back + .25, 32, 21, .6, 0x855334);
      box(cx, 27, back + .6, 30, 19, .2, 0x7ac3e2);
      box(cx, 27, back + .9, .7, 20, .5, 0xd3a862);
      for (const y of [17, 27, 37]) box(cx, y, back + .9, 31, .68, .5, 0xd3a862);
      box(cx, 38.5, back + 1, 39, .6, .6, 0x674329);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          box(cx + side * (11 + i * 1.5), 26.5, back + 1.5 + .5 * (i % 2),
            1.7, 23 - i % 2, 1, i % 2 ? 0x387780 : 0x52a79b);
        }
        box(cx + side * 14, 23, back + 2.25, 7.9, 1.1, .6, 0xe4a446);
      }
    }
    // 今は届かない飾り棚。遠くからも金の星と背表紙が見える。
    const future = MAP.future;
    box(future.x, future.h, back + 3, future.w, 1, 6, 0x895231);
    for (let i = 0; i < 4; i++) box(future.x - 6 + i * 1.4, future.h + 3, back + 3, 1.3, 5, 4, [0x265a8a,0x39815e,0xcf763b,0x8556a2][i]);
    const medal = new T.Mesh(new T.OctahedronGeometry(2.2), new T.MeshBasicMaterial({ color: 0xffcc39 }));
    medal.position.set(future.x + 5, future.h + 3, back + 3); room.add(medal);
    // 時計とクレヨンの絵を1枚の模様に収め、窓の横とベッドの上に飾る。
    const drawing = M(0xffffff, { map: tex(256, 256, c => {
      c.fillStyle = '#ecd096'; c.fillRect(0, 0, 256, 256);
      c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = '#354963';
      c.beginPath(); c.arc(128, 68, 57, 0, PI * 2); c.stroke();
      for (let i = 0; i < 12; i++) {
        const a = PI * i / 6;
        c.fillStyle = '#354963'; c.fillRect(125 + Math.cos(a) * 46, 65 + Math.sin(a) * 46, 6, 6);
      }
      c.beginPath(); c.moveTo(103, 51); c.lineTo(128, 68); c.lineTo(153, 41); c.stroke();
      star(c, 47, 83, 25, '#da9039'); star(c, 209, 47, 25, '#da9039');
      for (const [color, points] of [['#297448', [5,233,61,221,171,231,248,215]],
        ['#4873ba', [91,223,94,175,165,176,168,226,141,225,140,204,121,205,122,224]],
        ['#ba5136', [79,176,128,136,180,178,79,176]], ['#26734f', [47,222,49,163,27,197,68,201,49,163]]]) {
        c.strokeStyle = color; c.beginPath();
        for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
        c.stroke();
      }
      star(c, 213, 155, 23, '#dc8835');
    }) });
    for (const [cx, cz, yaw] of [[24, back + .8, 0], [61, z + d / 2 - .7, PI]]) {
      box(cx, 24, cz, 16, 16, .2, 0xffffff, yaw, drawing);
      for (const side of [-1, 1]) box(cx + side * 6, 32, cz, 2, 1.5, .3, 0xcc9354);
    }
    finish();
    return drawing;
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
    const sign = M(0xffffff, { map: tex(128, 64, c => {
      c.fillStyle = '#1d5865'; c.fillRect(0, 0, 128, 64);
      c.fillStyle = '#ffd362'; c.font = 'bold 26px ' + FONT; c.textAlign = 'center'; c.fillText('くぐる', 64, 32);
      c.beginPath(); c.moveTo(42, 40); c.lineTo(86, 40); c.lineTo(64, 58); c.fill();
    }) });
    return { colors, blocks, sign };
  }

  function terrain(G, group, plan, materials) {
    const { box, plain, finish } = boxes(G, group);
    const { colors, blocks } = materials;
    // 地形の箱はすべて見た目と当たりを対にして置く。
    function solid(x, z, w, d, h, color, mat = plain, y0 = 0, ledge = false) {
      box(x, (h + y0) / 2, z, w, h - y0, d, color, 0, mat, Math.max(w, d, h - y0) > 1);
      plan.box(G, { x, z, w, d, h, y0, ledge });
    }
    function stack(x, z, n, color, size = 1.4) {
      for (let i = 0; i < n; i++) solid(x, z, size, size, (i + 1) * size, colors[(color + i) % 4], blocks, i * size);
    }
    // はしごの面を上の足場の端から少しだけ出す。+z 側からつかむ。
    function ladder(x, z, y0, h, width = 2.4) {
      G.col.ladder({ x: plan.X(x), z: plan.Z(z) + .1, w: width * plan.sx, yaw: PI, y0, h });
      for (const a of [-1, 1]) box(x + a * width / 2, (y0 + h) / 2, z + .14, .16, h - y0, .16, 0xd28a31);
      for (let y = y0 + .35; y < h; y += .58) box(x, y, z + .14, width, .12, .16, 0xffc762);
    }
    // 本や積み木を傾ける。板の下は通れる。
    function slope(x, z, w, d, h, h1, color, east = false) {
      const yaw = east ? PI / 2 : 0;
      G.col.ramp({ x: plan.X(x), z: plan.Z(z), w: w * (east ? plan.sz : plan.sx),
        d: d * (east ? plan.sx : plan.sz), h, h1, yaw, thick: .36 });
      const geo = G.util.BX(w, .36, d), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + p.getZ(i) * (h1 - h) / d);
      geo.computeVertexNormals();
      G.util.add(new G.THREE.Mesh(geo, G.util.M(color)), x, (h + h1 - .36) / 2, z, group).rotation.y = yaw;
    }
    return { box, plain, finish, solid, stack, ladder, slope };
  }

  function buildFloor(G, materials) {
    const T = G.THREE, { M } = G.util;
    const floor = FLOOR.group(G, 'floor');
    const { box, plain, finish, solid, stack } = terrain(G, floor, FLOOR, materials);
    for (const [x,z,n,i] of [[-9,36,2,1],[-9,38,2,1],[-7.6,38,1,2],[-23,39,2,0],
      [-23,40.4,1,3],[3,55,1,1],[-4,24,2,2],[5,24,1,3]]) stack(x, z, n, i);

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

  function buildToys(G, materials) {
    const T = G.THREE, toys = [];
    function toy(name, w, d) {
      const layout = plan(MAP.toys[name], 0, 0, w, d), group = layout.group(G, name);
      toys.push({ layout, group });
      return { ...terrain(G, group, layout, materials), group, layout };
    }
    function wheels(t, points) {
      const mesh = new T.InstancedMesh(new T.CylinderGeometry(1, 1, .6, 10), G.util.M(0x26344b), points.length * 2);
      const matrix = new T.Matrix4().makeRotationZ(PI / 2);
      let i = 0;
      for (const z of points) for (const side of [-1, 1]) {
        mesh.setMatrixAt(i++, matrix.setPosition(side * 2.5, 1, z));
        t.box(side * 2.82, 1, z, .15, .7, .7, 0xe4a743);
      }
      t.group.add(mesh);
    }
    const car = toy('car', 6, 12);
    car.solid(0, 0, 5, 12, 2.8, 0xc64c2a);
    car.solid(0, -1, 4.6, 6, 5.2, 0x357592);
    car.box(0, 5.18, -1, 4.8, .42, 6.2, 0xc64c2a);
    car.box(0, 4, -.8, 4.7, 2.2, .4, 0x983724);
    for (const x of [-1.55, 1.55]) car.box(x, 2.12, 6, .92, .72, .15, 0xffcd58);
    wheels(car, [-3.7, 3.7]); car.finish();
    const ball = toy('ball', 9, 9);
    const sphere = new T.SphereGeometry(4.5, 12, 8);
    const paint = [];
    for (let i = 0; i < sphere.attributes.position.count; i++) {
      const color = new T.Color(materials.colors[Math.floor(i % 13 / 2) % 4]);
      paint.push(color.r, color.g, color.b);
    }
    sphere.setAttribute('color', new T.Float32BufferAttribute(paint, 3));
    part(G, ball.group, 'ball', sphere, G.util.M(0xffffff, { vertexColors: true }), 0, 4.5, 0).rotation.z = .55;
    for (let i = 0; i < 4; i++) ball.layout.box(G, { x: 0, z: 0, w: 8, d: 3.3, h: 8, yaw: i * PI / 4 });
    return toys;
  }

  function buildUnder(G, materials) {
    const group = UNDER.group(G, 'desk-under'), { solid, box, finish, plain } = terrain(G, group, UNDER, materials);
    // 三方は引き出しと裏板。正面に積んだ辞典の間にだけ低い入口。
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const y = i * (TOP - 1.2) / 4;
        solid(6.5 * side, 7, 9, 4, y + (TOP - 1.2) / 4, [0x223d67, 0x933f28, 0x296359, 0x583e65][i], plain, y);
        box(6.5 * side, y + 1.2, 9, 5, .45, .06, 0xd3a655);
      }
    }
    solid(0, 7, 4, 4, TOP - 1.2, 0x784126, plain, MAP.deskUnder.gap);
    box(0, 2.25, 9.04, 3.2, 1.6, .08, 0xffffff, 0, materials.sign);
    box(0, .02, -2, 20, .04, 13, 0x354663);
    for (let i = 0; i < 3; i++) solid(-8 + i * 2, -5, 2, 4, 3 - i * .8, materials.colors[i], materials.blocks);
    finish();
    return group;
  }

  function buildWall(G, materials) {
    const group = WALL.group(G, 'wall-path');
    const { solid, box, ladder, finish, plain } = terrain(G, group, WALL, materials);
    // 右のいすの前を通り、収納棚の天板から壁付けの棚へ。
    const rise = (LANDING - TOP) / 3;
    for (let i = 0; i < 4; i++) {
      const a = [23, 55, 77, 99][i], b = [55, 77, 99, 121][i], bottom = i > 1 ? TOP - 1 : 0;
      const h = TOP + rise * i, z = i ? -1 : 7, d = i ? 24 : 8;
      solid((a + b) / 2, z, b - a, d, h, 0x77412b, plain, bottom, true);
      box((a + b) / 2, h - .3, z, b - a, .6, d + .24, 0xc58447);
      for (let j = 0; j < 4; j++) {
        const x = a + (j + .5) * (b - a) / 4;
        if (i < 2) {
          for (const y of [3, 9]) {
            box(x, y, 11, (b - a) / 4 - .5, 5.35, .2, 0x472a24);
            box(x, y - .5, 11.12, (b - a) / 4 - .8, 4.1, .2, [0xb25334, 0x327f88, 0xc48b38, 0x476696][(i + j) % 4]);
            box(x, y + .55, 11.25, 2, .55, .17, 0x3e2f32);
          }
        } else {
          solid(x, -12, 1, 2, bottom, 0x744127);
          box(x, bottom + 1, 11, 1, 1, .4, 0xdbad60, 0, materials.blocks);
        }
      }
      if (!i) continue;
      // 交互に出っ張った本の間を通る。両端には登る向きが分かる色の段。
      solid(a - 1, i === 2 ? -8 : 7, 2, 6, h - rise / 2, 0x28787a, plain, h - rise, true);

      const dir = i % 2 ? 1 : -1;
      for (let j = 0; j < 2; j++) {
        const x = a + 6 + j * 9, front = (j ? -dir : dir);
        solid(x, -1 + front * 3, 3, 18, h + 4, 0x244566, plain, h);
        for (let k = 0; k < 6; k++) {
          box(x, h + 2, -1 + front * 3 + (k - 2.5) * 3, 3.06, 4, 2.92, materials.colors[(k + i) % 4]);
        }
      }
    }
    for (const [x, z, level] of [[26, 7, 0], [39, 7, 0], [53, 7, 0], [58, -9, 1], [65, 8, 1], [75, -8, 1],
      [80, 8, 2], [87, -9, 2], [97, 7, 2], [102, -9, 3], [109, 7, 3], [119, 7, 3]]) {
      box(x, TOP + rise * level + .03, z, 1.8, .06, 1.8, 0xe7b03f, 0, materials.blocks);
    }
    ladder(29, 11, 0, TOP);
    ladder(49, 11, 0, TOP);
    finish();
    return group;
  }

  function buildLanding(G, materials) {
    const group = MID.group(G, 'midboss');
    const { solid, box, finish, plain } = terrain(G, group, MID, materials);
    solid(0, 0, 14, 14, LANDING, 0x9c6338, plain, LANDING - .7);
    box(0, LANDING + .01, 0, 13.6, .02, 13.6, 0x396478);
    for (const s of [-1, 1]) {
      solid(0, s * 6.8, 14, .4, LANDING + .6, 0xd59842, plain, LANDING);
      for (const x of [-6, 6]) solid(x, s * 6, 1, 1, LANDING - .7, 0x764328);
    }
    finish();
    return group;
  }

  // 本棚。手前・中央・奥を本の列で分け、通り抜ける側を段ごとに入れ替える。
  function buildShelf(G, materials) {
    const group = SHELF.group(G, 'shelf'), { rise } = MAP.shelf;
    const { box, solid, ladder, slope, finish, plain } = terrain(G, group, SHELF, materials);
    const binding = [0x873f38, 0x24476c, 0x246654, 0xb47532, 0x694776], gold = 0xe3ac53, timber = 0x95592f;
    const ink = new G.THREE.MeshBasicMaterial({ color: 0xffffff });
    function arrow(x, y, z, yaw) {
      for (const s of [-1, 1]) box(x + .31 * s * Math.cos(yaw), y + .03, z - .31 * s * Math.sin(yaw),
        .22, .05, 1.02, 0x54efd0, yaw - s * .7, ink);
    }
    solid(0, -10.65, 20, .7, PEAK, 0x5b3123);
    for (let i = 0; i < 8; i++) {
      const y = rise * i, h = y + rise, dir = i % 2 ? -1 : 1;
      // 中段の側板は踊り場から入れる。正面の金色の帯は板の上端。
      for (const s of [-1, 1]) {
        if (s < 0 && i === MAP.midboss.level) solid(-9.6, -3, .8, 16, h, timber, plain, y);
        else if (s > 0 && i % 2) {
          // 奇数段のやり直し用。右側板の奥にだけ開口を設ける。
          solid(9.6, 3, .8, 16, h, timber, plain, y);
        } else solid(s * 9.6, 0, .8, 22, h, timber, plain, y);
      }
      if (dir > 0) {
        // 奥の切り欠き。上の段で穴に戻らないよう、横に通れる板を残す。
        solid(0, 2.5, 20, 17, h, timber, plain, h - .4);
        solid(-7, -8.5, 6, 5, h, timber, plain, h - .4);
        solid(8, -8.5, 4, 5, h, timber, plain, h - .4);
        if (i === 4) slope(1, -8, 3.9, 10, y, h, 0x386d74, true);
        else if (i === 2) {
          ladder(4, -8, y, h);
          solid(4, -9.15, 3, 2.3, h, timber, plain, h - .4);
        } else {
          const n = i ? 4 : 12;
          for (let j = 0; j < n; j++) {
            const x = -4 + (j + .5) * 10 / n, top = y + rise * (j + 1) / n;
            solid(x, -8, 10 / n, 4, top, binding[j % 5], plain, y, true);
            box(x, top - .18, -5.98, 10 / n - .05, .18, .04, 0xe8bd78);
          }
        }
      } else {
        solid(0, 0, 20, 22, h, timber, plain, h - .4);
        // いったん外へ出て、下の景色が見える足場から登る。
        solid(-7, 12.5, 5, 3, y, 0x346374, plain, y - .4);
        ladder(-7, 11, y, h);
        arrow(-7, y, 9.4, 0);
      }
      box(0, h - .2, 11, 20, .15, .1, gold);
      // 3段目と6段目は中央に低い本だけを残し、斜めに横切れる読書台にする。
      for (const s of [-1, 1]) {
        if (i === 2 || i === 5) continue;
        const z = 2.65 * s, x = -2 * s;
        SHELF.box(G, { x, z, w: 15, d: 1.8, y0: y, h: h - .4 });
        for (let j = 0; j < 9; j++) {
          const bx = x + (j - 4) * 1.62, bh = rise - .52 - (j + 2 * i) % 4 * .23;
          box(bx, y + bh / 2, z, 1.57, bh, 1.8, binding[(j + i) % 5]);
          box(bx, y + bh * .77, z, 1.58, .14, 1.86, gold);
        }
        box(x + s * 7.4, y + 1.4, z, .18, 2.8, 2.1, 0x28354a);
        box(x + s * 6.9, y + .09, z, 1.2, .18, 2.1, 0x28354a);
      }
      // 前列の背表紙としおり。真ん中には低い本、または伏せた絵本のトンネル。
      for (let j = 0; j < 5; j++) {
        const x = j * 1.8, bh = rise - .55 - (j + i) % 3 * .36;
        solid(x, 10, 1.76, 2, y + bh, binding[(j + i * 2) % 5], plain, y);
        box(x, y + bh * .7, 11, 1.78, .28, .06, gold);
        box(x, y + bh * .32, 11, .6, .7, .06, gold, 0, materials.blocks);
      }
      if (i === 1 || i === 6) {
        solid(0, 0, 9, 3.5, h - .4, binding[i % 5], plain, y + 1.3);
        box(0, y + 2.4, 0, 9.04, 1.5, 3, 0xffffff, 0, materials.sign);
      } else if (i !== 4) {
        solid(0, 0, 3, 3.5, y + 1.25, binding[i % 5], plain, y, true);
        box(0, y + .6, 0, 3.02, .8, 3.3, 0xd6ad76);
      }
      if (i === 2 || i === 5) {
        arrow(-4 * dir, y, 4 * dir, dir > 0 ? 3 * PI / 4 : -PI / 4);
        arrow(4 * dir, y, -4 * dir, dir > 0 ? 3 * PI / 4 : -PI / 4);
        continue;
      }
      arrow(-3, y, 6, dir * PI / 2);
      arrow(7, y, 3, dir > 0 ? PI : 0);
      arrow(4 * dir, y, 0, -dir * PI / 2);
      arrow(-7, y, -3, dir > 0 ? PI : 0);
      arrow(-5, y, -4.8, dir * PI / 2);
    }
    box(MAP.keys.shelf.x, PEAK + .015, MAP.keys.shelf.z, 4, .03, 4, 0x326680, 0, materials.blocks);
    finish();
    // 降りた段の始点に戻れるよう、奇数段は右奥、偶数段は正面に垂らす。
    const rope = new G.THREE.Group(), rails = boxes(G, rope);
    group.add(rope); rope.visible = false;
    for (const x of [-1.2, 1.2]) rails.box(x, .5, .15, .16, 1, .16, 0x2ac6ae);
    for (let i = 0; i < 48; i++) rails.box(0, (i + .5) / 48, .15, 2.4, .004, .16, 0x56dcc7);
    rails.finish();
    let reached = 0, retry;
    function checkpoint(p) {
      const level = Math.min(8, Math.floor((p.y + .01) / rise));
      if (level <= reached) return;
      reached = level;
      if (retry) G.col.remove(retry);
      const h = level * rise, side = level % 2;
      const x = side ? 10 : -3, z = side ? -7.5 : 11;
      retry = G.col.ladder({ x: SHELF.X(x) + (side ? .1 : 0), z: SHELF.Z(z) + (side ? 0 : .1),
        w: 2.4 * (side ? SHELF.sz : SHELF.sx), yaw: side ? -PI / 2 : PI, y0: 0, h });
      rope.position.set(x, 0, z);
      rope.rotation.y = side ? PI / 2 : 0;
      rope.scale.y = h; rope.visible = true;
      G.fx.toast('もどりの はしごを おろした！');
    }
    function hint(p) {
      return p.y >= PEAK ? 'てっぺん！' : '本だな ' + (1 + Math.floor(p.y / rise)) + 'だんめ';
    }
    return { group, checkpoint, hint, ...buildKey(G) };
  }

  function buildCastle(G, materials) {
    const group = CASTLE.group(G, 'castle');
    const { solid, box, ladder, slope, finish, plain } = terrain(G, group, CASTLE, materials);
    const { colors, blocks, sign } = materials, gap = MAP.castle.gap;
    // 二つの入口と左右に折れる通路。上にいるときも下から通れる一枚の天井。
    solid(0, 0, 30, 30, 4, 0xb3743f, plain, gap);
    for (const s of [-1, 1]) {
      solid(14 * s, 0, 2, 30, gap, 0x593624);
      for (const t of [-1, 1]) solid(8 * s, t * 14, 12, 2, gap, 0x593624);
      box(0, 2.35, s * 15, 3, 1.5, .1, 0xffffff, 0, sign);
      for (const t of [-1, 1]) box(t * 2.5, 2, s * 15, 1, 4, .3, 0x344b85);
      box(0, 3.65, s * 15, 6.4, .7, .34, 0x344b85);
      solid(4 * s, 5 * s, 18, 2, gap, 0x305075);
      solid(-9 * s, 9 * s, 2, 8, gap, 0x7d402e);
      for (let i = -4; i <= 4; i++) {
        const c = colors[(i + 4) % 4];
        if (Math.abs(i) > 1) box(i * 3, 2.5, s * 15, 2.98, 2.94, .14, c, 0, blocks);
        box(15 * s, 2.5, i * 3, .14, 2.94, 2.98, c, 0, blocks);
      }
    }
    // 西の階段、北の坂、中央の縁と最後のはしご。
    for (let i = 0; i < 12; i++) solid(-17, 1.6 - i, 4, 1, (i + 1) / 3, i % 2 ? 0xbe783e : 0xe5ae5b);
    solid(4, 0, 22, 16, 8, 0x286099, blocks, 4);
    solid(-11, 0, 8, 16, 8, 0xac532e, blocks, 4);
    slope(-5, -11.5, 4, 7, 4, 8, 0xe9a839);
    solid(0, 6.5, 5, 3, 9.35, colors[3], blocks, 8, true);
    solid(0, 3.5, 5, 3, 10.7, colors[2], blocks, 8, true);
    solid(0, -1, 7, 6, 14, 0xb74c2d, blocks, 8);
    ladder(0, 2, 10.7, 14);
    // 四隅の塔。とんがり屋根と旗で遠くからも城の向きが分かる。
    const T = G.THREE, roofs = new T.InstancedMesh(new T.ConeGeometry(2.95, 3.5, 6), G.util.M(0xb63222), 4);
    let n = 0;
    for (const x of [-12, 12]) for (const z of [-12.7, 12.7]) {
      solid(x, z, 4, 4, 11, 0xe39945, blocks, 4);
      solid(x, z, 4.6, 4.6, 12, colors[1], blocks, 11);
      CASTLE.box(G, { x, z, w: 3, d: 3, y0: 12, h: 15.5 });
      roofs.setMatrixAt(n++, new T.Matrix4().makeTranslation(x, 13.75, z));
      const side = Math.sign(x);
      box(x, 8.6, z + Math.sign(z) * 2, .75, 2.5, .1, 0x372642);
      box(x + side * 2, 8.6, z, .1, 2.5, .75, 0x372642);
      box(x, 7.1, z, 4.1, .28, 4.1, 0xb66030);
      box(x, 10.8, z, 4.4, .4, 4.4, 0x9c3926);
    }
    group.add(roofs);
    for (const s of [-1, 1]) {
      for (let j = -3; j <= 3; j++) {
        if (s < 0 && j < 0) continue;
        solid(j * 2.6, s * 14.3, 1.4, 1.4, 5.4, colors[(j + 3) % 4], blocks, 4, true);
      }
      for (const x of [-12, -9, 9, 12]) solid(x, 7.3 * s, 1.3, 1.3, 9.3, 0xefad3b, blocks, 8, true);
      box(3 * s, 16, -3.5, .17, 4, .17, 0x5b3829);
      box(3 * s + 1, 17.35, -3.5, 2, 1.3, .13, 0x279966, 0, blocks);
    }
    finish();
    return group;
  }

  // 北辺の左端から時計回り。各直線は中央の踏切（東だけ高架下）を空ける。
  // 仕事7でも同じ始点・接線・円弧・高さを使えるように、中心線の区間を一周順に作る。
  function trackPath(o) {
    const rx = o.w / 2 - o.radius, rz = o.d / 2 - o.radius, path = [];
    for (let i = 0; i < 4; i++) {
      const a = (i - 1) * PI / 2, length = i % 2 ? rz : rx;
      const cx = o.x + Math.cos(a) * o.w / 2, cz = o.z + Math.sin(a) * o.d / 2;
      const bridge = i === 1, span = bridge ? o.crossing : o.crossing / 2;
      const cuts = bridge ? [-length, -span - 14, -span, span, span + 14, length] : [-length, -span, span, length];
      for (let j = 1; j < cuts.length; j++) {
        const u = cuts[j - 1], v = cuts[j], m = (u + v) / 2;
        path.push({ x: cx - m * Math.sin(a), z: cz + m * Math.cos(a), length: v - u, yaw: -a,
          h: bridge && Math.abs(u) <= span ? o.high : .2, h1: bridge && Math.abs(v) <= span ? o.high : .2,
          open: !m, bridge });
      }
      const x = o.x + (i < 2 ? rx : -rx), z = o.z + (i === 1 || i === 2 ? rz : -rz);
      path.push({ x, z, radius: o.radius, start: a, length: PI * o.radius / 2 });
    }
    return path;
  }

  function buildTrack(G, materials) {
    const o = MAP.track, group = TRACK.group(G, 'track');
    const { box, finish, plain } = boxes(G, group), w = o.width;
    // 板とレールは水平部も斜面も同じ箱にまとめる。
    function piece(x, z, len, yaw, h, h1, open, curve = false) {
      const c = Math.cos(yaw), s = Math.sin(yaw), pitch = -Math.atan2(h1 - h, len);
      const d = Math.hypot(h1 - h, len), y = (h + h1) / 2;
      const shape = {x, z, w, d: len, h, h1, yaw};
      if (h !== h1) G.col.ramp({ ...shape, thick: .2 });
      else G.col.box({ ...shape, y0: h - .2 });
      box(x, y - .1, z, w, .2, d + (curve ? .45 : .02), 0x2463ba, yaw, plain, false, pitch);
      for (const k of [-1, 1]) box(x + c * k, y + .04, z - s * k, .22, .09, d + .21, 0x64bee2, yaw, plain, false, pitch);
      const joints = Math.ceil(len / 3);
      for (let j = 0; j < joints; j++) {
        const t = j / joints;
        box(x + s * len * (t - .5), h + (h1 - h) * t + .02, z + c * len * (t - .5), w, .04, .09, 0x163a80, yaw);
      }
      const offset = w / 2 + .85, bx = x + c * offset, bz = z - s * offset;
      if (open) {
        for (const k of [-1, 1]) {
          const px = bx + s * k * (len / 2 + .45), pz = bz + c * k * (len / 2 + .45);
          box(px, 2.5, pz, .4, 5, .4, 0x253654, yaw);
          for (let l = 0; l < 5; l++) box(px + s * (l - 2) * .55, 4.7, pz + c * (l - 2) * .55, .55, .6, .56,
            l % 2 ? 0x222844 : 0xf7bc31, yaw);
        }
        return;
      }
      // 外側の柵。曲線では外周まで届く長さにし、継ぎ目を少し重ねる。
      const width = len + (curve ? 1 : .04);
      G.col.box({ x: bx, z: bz, w: 1.3, d: width, yaw, h: 3.2 });
      const n = Math.ceil(width / 3.3);
      for (let i = 0; i < n; i++) {
        const offset = width * ((i + .5) / n - .5);
        box(bx + s * offset, 1.6, bz + c * offset, 1.3, 3.2, width / n, materials.colors[i % 4], yaw, materials.blocks);
      }
    }
    for (const part of trackPath(o)) {
      const { x, z, length, yaw, h, h1, open, radius, start } = part;
      if (radius) {
        for (let j = 0; j < 8; j++) {
          const a = start + (j + .5) * PI / 16;
          piece(x + radius * Math.cos(a), z + radius * Math.sin(a), 2 * radius * Math.tan(PI / 32), -a, .2, .2, false, true);
        }
      } else {
        piece(x, z, length, yaw, h, h1, open);
        if (part.bridge && open) for (const sign of [-1, 1]) {
          const pz = z + sign * (length / 2 - .7);
          G.col.box({ x, z: pz, w, d: 1.4, h: h - .2 });
          box(x, (h - .2) / 2, pz, w, h - .2, 1.4, 0x34507a, 0, materials.blocks);
        }
      }
    }
    finish();
    return group;
  }

  function buildDomino(G) {
    const { x, z, n, step, width, delay } = MAP.domino, T = G.THREE;
    const group = CASTLE.group(G, 'domino');
    const { solid, ladder, box, finish } = terrain(G, group, CASTLE, {});
    const end = x - n * step;
    solid(end - 3, z, 6, 7, 8, 0x80512c);
    ladder(end - 3, z + 3.5, 0, 8);
    // 二本の糸に軸を通したドミノ。倒れるまでは足場なし。
    for (const s of [-1, 1]) box((x + end) / 2, 7.82, z + s * width / 2, n * step, .08, .08, 0xd8a953);
    finish();
    const tiles = new T.InstancedMesh(G.util.BX(.34, step, width), G.util.M(0xffffff), n);
    const marks = new T.InstancedMesh(G.util.BX(.36, .34, .34), G.util.M(0xf4cd78), n * 5);
    const stamp = new T.Object3D();
    group.add(tiles, marks);
    let start, down = 0;
    function pose(i, a) {
      const c = Math.cos(a), s = Math.sin(a), pivot = x - i * step;
      stamp.rotation.z = a;
      stamp.position.set(pivot - s * step / 2, 7.83 + c * step / 2, z);
      stamp.updateMatrix(); tiles.setMatrixAt(i, stamp.matrix);
      for (let j = 0; j < 5; j++) {
        const t = step * (j === 4 ? .5 : j < 2 ? .22 : .78);
        stamp.position.set(pivot - s * t, 7.83 + c * t, z + (j === 4 ? 0 : j % 2 ? .8 : -.8));
        stamp.updateMatrix(); marks.setMatrixAt(5 * i + j, stamp.matrix);
      }
    }
    for (let i = 0; i < n; i++) {
      tiles.setColorAt(i, new T.Color([0x275187, 0x298252, 0x933c36][i % 3]));
      pose(i, 0);
    }
    function arm() {
      G.enemy.add({ x: CASTLE.X(x + .35), z: CASTLE.Z(z), y: 8, r: .7, h: step, hp: 1,
        mesh: new T.Group(), solid: true, lock: false, map: false, bar: false, weight: 50,
        onDie() { start = G.clock; } });
    }
    function update(p, far) {
      group.visible = CASTLE.near(p, far + n * step * CASTLE.sx);
      if (start === undefined || down === n) return;
      for (let i = down; i < n; i++) {
        const t = Math.min(1, (G.clock - start - i * delay) / .35);
        if (t < 0) break;
        pose(i, t * t * PI / 2);
        if (t === 1) {
          CASTLE.box(G, { x: x - (i + .5) * step, z, w: step, d: width, h: 8, y0: 7.66 });
          down++;
        }
      }
      tiles.instanceMatrix.needsUpdate = marks.instanceMatrix.needsUpdate = true;
    }
    return { arm, update };
  }

  function buildSeesaw(G, o) {
    const T = G.THREE, group = new T.Group(), board = new T.Group();
    group.position.set(o.x, 0, o.z); group.rotation.y = o.yaw;
    group.add(board); G.solo.root.add(group);
    const { box, finish } = boxes(G, board);
    box(0, 0, -1.5, 3, .2, 6, 0x25768c);
    for (const z of [-3.7, .6]) box(0, .11, z, 3, .05, 1.55, 0xe0a23a);
    for (const s of [-1, 1]) box(.32 * s, .15, 0, .22, .06, 1.35, 0x26476a, -s * .65);
    finish();
    board.position.y = .24;
    const axle = new T.Mesh(new T.CylinderGeometry(.48, .48, 3.4, 8), G.util.M(0x963927));
    axle.rotation.z = PI / 2; axle.position.set(0, .46, -1.6); group.add(axle);
    const pad = G.col.box({ x: o.x, z: o.z, w: 3, d: 3, h: .36, bounce: o.speed, yaw: o.yaw });
    let at = -1;
    return { update(p, far) {
      group.visible = Math.hypot(p.x - o.x, p.z - o.z) < far;
      if (G.player.gc === pad) at = G.clock;
      board.rotation.x = .07 - .14 * Math.max(0, 1 - (G.clock - at) * 2.5);
    } };
  }

  function buildBed(G, materials) {
    const group = BED.group(G,'bed'), inside = new G.THREE.Group();
    inside.name = 'secret'; inside.visible = false; group.add(inside);
    const { box, solid, finish, plain } = terrain(G, group, BED, materials);
    const { ceiling, gap, h } = MAP.bedRoom;
    solid(0, 0, 36, 26, h, 0x438894, plain, ceiling);
    box(0, ceiling + .5, 0, 36.4, 1, 26.4, 0x814833);
    const pillow = new G.THREE.Mesh(new G.THREE.SphereGeometry(1, 12, 8), G.util.M(0x87b3be));
    pillow.scale.set(13, 1.85, 4);
    pillow.position.set(0, h, 7);
    group.add(pillow);
    // 布団を折り返した縁と、木のベッドの柱。
    box(0, h - 1.2, -13, 35.4, 2.4, 1.2, 0x659fc0);
    box(0, h - 2.25, -13, 35.4, .25, 1.3, 0xe9b25f);
    for (let i = -4; i <= 4; i++) box(i * 3.7, h - 1.1, -13.61, 1.55, 1.55, .1, 0xe8b548, 0, materials.blocks);
    for (const side of [-1, 1]) {
      box(17.4 * side, h / 2, -13, 1.4, h, 1.4, 0x88492c);
      box(17.4 * side, h, -13, 1.7, .5, 1.7, 0xcb8239);
      box(17.4 * side, h + 1.1, 12, 1.6, 5.4, 1.6, 0xa86239);
    }
    box(0, h + .1, 1, 36, .2, 3, 0xe6bb70);
    solid(0, 12, 36, 2, h + 3, 0x7e4628);
    for (const s of [-1, 1]) {
      solid(s * 17, 0, 2, 26, ceiling, 0x643729);
      solid(s * 10, -12, 16, 2, ceiling, 0x593125);
    }
    solid(0, -10, 4, 6, ceiling, 0x392544, plain, gap);
    solid(0, -5, 11, 1, ceiling, 0x36243b);
    // すそのひだ。入口だけ持ち上げ、通路の先のついたてで視線を止める。
    for (let i = -17; i <= 17; i++) {
      const y = Math.abs(i) < 3 ? gap : .24 + .25 * (1 + Math.cos(i * 1.5));
      box(i, (h + y) / 2, -13.1, 1.04, h - y, i % 2 ? .38 : .66, i % 2 ? 0x39778b : 0x549fa1);
      box(i, y + .24, -13.1, 1.05, .28, i % 2 ? .41 : .69, 0xd69b51);
      box(i, y + .58, -13.1, 1.05, .13, i % 2 ? .41 : .69, 0x9ac4bd);
    }
    finish();
    const props = boxes(G, inside), light = new G.THREE.MeshBasicMaterial({ color: 0xffffff });
    props.box(0, .02, 1, 28, .04, 17, 0x693732);
    for (const s of [-1, 1]) {
      props.box(0, .05, 1 + s * 7, 26, .05, .2, 0xdfa84c);
      const x = s * 10;
      props.box(x, 1, 5, 1.2, 1.6, 1.2, 0xffbf52, 0, light);
      for (const y of [.18, 1.85]) props.box(x, y, 5, 1.5, .32, 1.5, 0x482827);
      for (const u of [-.6, .6]) props.box(x + u, 1, 4.4, .1, 1.8, .1, 0x83432a);
      for (let i = 0; i < 4; i++) props.box(x + i - 2, .57, 8, 1.1, 1.1, 1.1, materials.colors[i], i * .3, materials.blocks);
    }
    // 蜜色の紙にクレヨンの家と星。
    props.box(1, 2, 10.9, 7, 3.8, .06, 0xffffff, 0, materials.drawing);
    props.finish();
    return { group, inside };
  }

  function buildChests(G, inside) {
    const c = MAP.chests, chests = [];
    function chest(layout, [x, z, y], heal, secret = false) {
      const group = new G.THREE.Group(), lid = new G.THREE.Group();
      group.name = 'chest'; group.position.set(x, y, z); group.visible = false;
      const parent = secret ? inside : layout.group(G,'treasure');
      parent.add(group); group.add(lid); lid.position.set(0, .65, .56);
      const base = boxes(G, group), top = boxes(G, lid), gold = 0xf1b439;
      base.box(0, .35, 0, 1.85, .7, 1.2, 0x813817);
      top.box(0, .22, -.56, 1.87, .44, 1.22, 0xa54a1d);
      for (const s of [-1, 1]) {
        base.box(s * .68, .35, 0, .16, .72, 1.24, gold);
        top.box(s * .68, .22, -.56, .16, .48, 1.26, gold);
        base.box(0, .42, s * .62, .36, .4, .12, gold);
        base.box(0, .43, s * .69, .09, .18, .06, 0x43302a);
      }
      base.finish(); top.finish();
      chests.push({ x: layout.X(x), z: layout.Z(z), y, lid, group, heal, secret });
    }
    chest(UNDER, c.under, c.heal);
    chest(CASTLE, c.tower, c.heal);
    chest(CASTLE, c.maze, c.heal);
    chest(BED, c.bed, c.heal, true);
    let until = 0;
    return { showing: () => G.clock < until, update(p, far) {
      for (const item of chests) {
        const dist = Math.hypot(p.x - item.x, p.z - item.z, p.y - item.y);
        item.group.visible = dist < far;
        if (dist > 1.55 || item.open || (item.secret && !inside.visible)) continue;
        item.open = true; item.lid.rotation.x = 1.55;
        G.heal(item.heal); G.fx.sfx('equip', G.player);
        until = G.clock + 2;
      }
    } };
  }

  function buildDoor(G) {
    const T = G.THREE, { x, z, w, h } = MAP.door, frame = new T.Group(), leaf = new T.Group();
    frame.position.set(MAP.arena.x + x, 0, MAP.arena.z + z);
    leaf.name = 'exit-door'; leaf.position.z = -w / 2;
    frame.add(leaf); G.solo.root.add(frame);
    const boards = boxes(G, leaf), trim = boxes(G, frame);
    trim.box(0, h / 2, 0, .4, h + 1, w + 2, 0x683922);
    const glow = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: 0xffdc74}));
    glow.rotation.y = PI / 2; glow.position.set(.25, h / 2, 0); frame.add(glow);
    boards.box(.56, h / 2, w / 2, .6, h, w, 0x985838);
    for (const s of [.25, .75]) for (const v of [.25, .75]) {
      boards.box(.92, h * v, w * s, .2, h * .42, w * .4, 0x713820);
      boards.box(1.03, h * v, w * s, .16, h * .38, w * .35, 0xbd7842);
    }
    boards.box(1.2, h * .42, w * .88, .8, 3, 1.4, 0x402934);
    boards.box(1.8, h * .43, w * .83, .6, .7, 3.6, 0xe7ac39);
    boards.finish(); trim.finish();
    G.col.box({x: frame.position.x + .45, z: frame.position.z, w: 1.3, d: w, h});
    return { open(t) { leaf.rotation.y = .32 * G.util.ease(Math.min(1, t / 1.4)); } };
  }

  function buildKey(G) {
    const T = G.THREE, key = new T.Group(), gold = G.util.toonMat(0xfac13a, { shade: 0xd48a37 });
    key.name = 'shelf-key'; key.position.set(KEY.x, PEAK + 1.25, KEY.z); G.solo.root.add(key);
    part(G, key, 'ring', new T.TorusGeometry(.38, .13, 6, 12), gold, 0, .48, 0, true);
    part(G, key, 'teeth', cut(T, [[-.11,.1],[.11,.1],[.11,-.4],[.44,-.4],[.44,-.6],
      [.11,-.6],[.11,-.76],[.48,-.76],[.48,-.98],[-.11,-.98]], .2), gold, 0, 0, 0, true);
    const glint = part(G, key, 'glint', cut(T, [[0,1],[.16,.16],[.8,0],[.16,-.16],[0,-1],[-.16,-.16],
      [-.8,0],[-.16,.16]], .08), new T.MeshBasicMaterial({ color: 0xffec68, fog: false }), .48, 1.08, 0);
    return { key, glint };
  }

  function keyBadge(G) {
    const badge = document.createElement('div');
    badge.id = 'solo-key'; badge.setAttribute('aria-label', 'かぎ');
    badge.style.cssText = 'position:absolute;left:calc(12px + var(--sl));top:53%;width:30px;height:30px;' +
      'background:#152b50dd;border-radius:50%;pointer-events:none;z-index:3';
    badge.innerHTML = '<svg viewBox="0 0 32 32" fill="none" stroke="#ffcc48" stroke-width="3">' +
      '<circle cx="21" cy="11" r="5"/><path d="M18 14L7 25M9 23l3 3M12 20l3 3"/></svg>';
    G.renderer.domElement.parentElement.appendChild(badge);
    return badge;
  }

  // 星のラグ。門・敷物・当たりをラグの中心のまわりにまとめて回す。
  function buildRug(G, materials) {
    const T = G.THREE, { M, BX } = G.util, { x, z, r } = MAP.arena;
    const rug = new T.Group();
    rug.name = 'rug'; rug.position.set(x, 0, z); G.solo.root.add(rug);
    rug.rotation.y = ANGLE;
    const { box, finish } = boxes(G, rug);
    const fence = new T.Group(), blocks = boxes(G, fence), sides = [];
    rug.add(fence);
    const door = new T.Group(), panels = boxes(G, door), closed = [];
    door.name = 'rug-door'; rug.add(door);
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
      const yaw = a - PI / 2, panel = i === 0 || i === 1 || i === n - 1;
      const h = panel ? 3.8 : 3.3;
      const col = G.col.box({ x: x - radius * Math.cos(a + ANGLE), z: z + radius * Math.sin(a + ANGLE),
        w: width, d: 1.4, h, yaw: yaw + ANGLE });
      if (panel) {
        closed.push(col);
        panels.box(dx, h / 2, dz, width, h, 1.4, 0x1b3864, yaw, materials.blocks);
        panels.box(dx, h, dz, width, .12, 1.44, 0xe3ae56, yaw);
      } else {
        sides.push(col);
        blocks.box(dx, h / 2, dz, width, h, 1.4, materials.colors[i % 4], yaw, materials.blocks, true);
      }
    }
    blocks.finish();
    // 床からも閉じた門を見分けられるよう、濃紺の敷物と金色の錠を置く。
    box(-radius - 2.25, .01, 0, 3.2, .02, 4.8, 0x1b3864);
    const lock = new T.Group(), bolt = boxes(G, lock);
    door.add(lock);
    for (const side of [-1, 1]) {
      box(-radius - 2.25, .025, side * 2.15, 3.2, .02, .12, 0xe3ae56);
      bolt.box(-radius - .76, 1.95, side * .38, .13, .75, .15, 0xc99f68);
    }
    bolt.box(-radius - .76, 2.32, 0, .13, .15, .91, 0xc99f68);
    bolt.box(-radius - .78, 1.34, 0, .19, .85, 1.24, 0xe3ae56);
    bolt.box(-radius - .89, 1.34, 0, .05, .35, .19, 0x422c26);
    finish();
    panels.finish(); bolt.finish();
    // 閉じた門の前で、光る矢印が本棚の入口を指す。
    const arrow = new T.Group();
    arrow.name = 'shelf-arrow'; arrow.visible = false;
    arrow.position.set(GATE.x - 2 * Math.cos(ANGLE), 3, GATE.z + 2 * Math.sin(ANGLE));
    arrow.rotation.y = Math.atan2(SHELF.X(-7) - arrow.position.x, SHELF.Z(11) - arrow.position.z);
    const pointer = cut(T, [[-.24,-1],[.24,-1],[.24,0],[.72,0],[0,1.2],[-.72,0],[-.24,0]], .25);
    part(G, arrow, 'point', pointer, new T.MeshBasicMaterial({ color: 0x54efd0 }), 0, 0, 0).rotation.x = PI / 2;
    G.solo.root.add(arrow);
    const beacon = arrow.clone();
    beacon.name = 'gate-arrow';
    beacon.rotation.set(PI / 2, 0, 0);
    beacon.position.set(GATE.x, 5.5, GATE.z);
    G.solo.root.add(beacon);
    function open(t) {
      lock.position.y = Math.min(t * 3, .55);
      if (t < .2) return;
      door.position.y = -4.1 * G.util.ease(Math.min(1, (t - .2) / .7));
      if (t >= .9 && closed.length) {
        for (const col of closed) G.col.remove(col);
        closed.length = 0;
        door.visible = false;
      }
    }
    // 机からは影だけ。ラグに入ったら同じ位置の本物に切り替える。
    const king = new T.Group();
    king.name = 'toy-king'; king.rotation.y = -2.14 - ANGLE;
    king.scale.setScalar(MAP.boss.scale);
    king.position.set(MAP.boss.x, 0, MAP.boss.z).applyAxisAngle(new T.Vector3(0, 1, 0), -ANGLE);
    rug.add(king);
    function piece(geo, color, y, z = 0) {
      const m = new T.Mesh(geo, M(color));
      m.position.set(0, y, z); king.add(m);
    }
    piece(BX(5.4, 4.9, 4.3), 0x79442c, 2.6);
    piece(BX(5.6, .45, 4.5), 0xc48830, 5.1);
    piece(BX(.9, 1.2, .25), 0xf2b646, 4.5, 2.2);
    piece(new T.SphereGeometry(1.9, 12, 8), 0x242a49, 7.15);
    piece(cut(T, [[-1.35, 0], [-1.9, 1.6], [-.8, .65], [0, 1.8], [.8, .65], [1.9, 1.6], [1.35, 0]], 1.6), 0xe3a72d, 8.45);

    // 戦う間は外が見えるよう周りの積み木を下げ、門も含めて同じ円周に光の壁を立てる。
    const wall = new T.Group(), colliders = [];
    wall.name = 'king-wall'; wall.visible = false; rug.add(wall);
    const glow = new T.CylinderGeometry(r, r, MAP.boss.wall, n, 1, true).translate(0, MAP.boss.wall / 2, 0);
    const colors = [];
    for (let i = 0; i < glow.attributes.position.count; i++) {
      const k = glow.attributes.position.getY(i) > 1 ? 0 : 1;
      colors.push(.12 * k, .65 * k, k);
    }
    glow.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const shine = { side: T.DoubleSide, fog: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending };
    part(G, wall, 'veil', glow, new T.MeshBasicMaterial({ ...shine, vertexColors: true, opacity: .47 }), 0, 0, 0);
    const line = new T.CylinderGeometry(r, r, .09, n, 1, true);
    const rim = new T.MeshBasicMaterial({ ...shine, color: 0x52efff });
    part(G, wall, 'rim', line, rim, 0, .22, 0);
    const wave = part(G, wall, 'wave', line, rim.clone(), 0, 0, 0);
    const gleams = new T.InstancedMesh(new T.OctahedronGeometry(1), rim, n * 2);
    const stamp = new T.Object3D();
    for (let i = 0; i < gleams.count; i++) {
      const a = 2 * PI * i / gleams.count;
      stamp.position.set((r - .05) * Math.sin(a), i % 2 ? .8 : 1.5, (r - .05) * Math.cos(a));
      stamp.scale.set(.12, i % 2 ? .21 : .5, .12);
      stamp.updateMatrix(); gleams.setMatrixAt(i, stamp.matrix);
    }
    wall.add(gleams);
    function seal() {
      for (const c of sides) G.col.remove(c);
      fence.visible = lock.visible = false;
      door.position.y = 0; door.visible = wall.visible = true;
      for (let i = 0; i < n; i++) {
        const a = 2 * PI * i / n + ANGLE;
        colliders.push(G.col.box({ x: x - radius * Math.cos(a), z: z + radius * Math.sin(a),
          w: width + .12, d: 1.4, h: MAP.boss.wall, yaw: a - PI / 2 }));
      }
    }
    function pulse() {
      const t = G.clock * .45 % 1;
      wave.position.y = .28 + 4 * t; wave.material.opacity = .85 * (1 - t);
      gleams.position.y = .22 * Math.sin(G.clock * 3); gleams.rotation.y = G.clock * .06;
    }
    function release() {
      for (const c of colliders) G.col.remove(c);
      wall.visible = door.visible = false;
    }
    return { group: rug, arrow, beacon, open, king, seal, pulse, release };
  }

  function cut(T, points, depth) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
  }

  // 同時に動く色ちがいの部品を、頂点色でひとつの形にまとめる。
  function painted(T, parts) {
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

  function part(G, parent, name, geo, mat, x, y, z, outline = false) {
    const m = new G.THREE.Mesh(geo, mat);
    m.name = name; m.position.set(x, y, z); parent.add(m);
    if (outline) G.util.addOutline(m);
    return m;
  }

  // ----- おもちゃ箱キング。足もとが原点、+z が正面。箱と顔は別々に動く -----
  function makeKing(G) {
    const T = G.THREE, { BX, toonMat, V3 } = G.util;
    const mesh = new T.Group(), body = new T.Group();
    mesh.name = 'king'; mesh.add(body); mesh.scale.setScalar(MAP.boss.scale);
    const ink = toonMat(0xffffff, { vcol: true, shade: 0xa8a4c8 });
    const gold = 0xffc448, brass = 0xbf732e, trim = 0xffe182, wood = 0x99512d, oak = 0xbf7942;
    const dark = 0x482838, blue = 0x273253, navy = 0x161932, cream = 0xfff5dc, red = 0xd63438;
    const ball = (x, y, z) => new T.SphereGeometry(1, 10, 6).scale(x, y, z);
    const drum = (r, d) => new T.CylinderGeometry(r, r, d, 10).rotateX(PI / 2);
    const jewel = (w, h, d) => new T.OctahedronGeometry(1).scale(w, h, d);
    const paint = (parent, name, shapes, x = 0, y = 0, z = 0, outline = false) =>
      part(G, parent, name, painted(T, shapes), ink, x, y, z, outline);
    const emblem = cut(T, [[-.8,.48],[-.38,.1],[0,.68],[.38,.1],[.8,.48],[.61,-.33],[-.61,-.33]], .12);
    const sides = [-1, 1];
    // 木箱の前板と補強金具。前の小ぶたが下に開くと、中の歯車が見える。
    const boards = [[BX(5.1, 3.82, 4.12), dark, 0, 3.15, 0]];
    for (let i = 0; i < 5; i++) boards.push([BX(5.2, .67, 4.22), i % 2 ? wood : oak, 0, 1.76 + .7 * i, 0]);
    for (const y of [1.35, 5]) boards.push([BX(5.5, .44, 4.5), gold, 0, y, 0]);
    for (const s of sides) {
      boards.push([BX(.32, 3.4, 4.4), gold, s * 2.51, 3.2, 0],
        [BX(.24, 3.4, 4.36), 0x55516a, s * 1.57, 3.2, 0],
        [BX(.69, .69, 4.58), brass, s * 2.43, 4.9, 0]);
      // 側面の木目とロープの取っ手。
      for (let i = 0; i < 5; i++) boards.push([BX(.08, .67, 3.48), i % 2 ? wood : oak, s * 2.67, 1.76 + .7 * i, 0]);
      for (const z of [-.82, .82]) boards.push([drum(.25, .16).rotateY(PI / 2), brass, s * 2.74, 3.58, z]);
      boards.push([new T.TorusGeometry(.82, .11, 5, 9, PI).rotateZ(PI).rotateY(PI / 2), trim, s * 2.81, 3.58, 0]);
      for (const y of [1.91, 3.1, 4.36]) boards.push([drum(.083, .09), trim, s * 1.57, y, 2.18]);
      for (const y of [1.35, 4.91]) boards.push([drum(.135, .1), trim, s * 2.45, y, 2.29]);
    }
    paint(body, 'chest', boards, 0, 0, 0, true).castShadow = true;
    const hatch = paint(body, 'hatch', [
      [BX(2.64, 2.93, .2), dark, 0, 1.46, 0], [BX(2.47, 2.8, .23), oak, 0, 1.46, 0],
      [emblem, gold, 0, 1.32, .16], [BX(1.19, .12, .1), gold, 0, .8, .16],
      [BX(1.05, .98, .32), brass, 0, 3.1, .08], [BX(.87, .82, .34), gold, 0, 3.1, .11],
      [drum(.155, .08), navy, 0, 3.22, .28], [BX(.16, .31, .1), navy, 0, 3.02, .28],
    ], 0, 1.78, 2.25);
    const core = new T.Group();
    core.name = 'king-core'; core.position.set(0, 3.15, 2.18); core.visible = false; body.add(core);
    const teeth = [[drum(1.14, .16), navy, 0, 0, 0], [drum(.88, .22), gold, 0, 0, .08]];
    for (let i = 0; i < 10; i++) {
      const a = i * PI / 5;
      teeth.push([BX(.33, .38, .19).rotateZ(-a), gold, .92 * Math.sin(a), .92 * Math.cos(a), .08]);
    }
    paint(core, 'cog', teeth);
    part(G, core, 'light', drum(.7, .25), new T.MeshBasicMaterial({ color: 0x25eaff }), 0, 0, .16);
    const spark = part(G, core, 'spark', jewel(.52, .65, .26), new T.MeshBasicMaterial({ color: 0xfffc98 }), 0, 0, .36);
    part(G, core, 'halo', drum(1.26, .08), new T.MeshBasicMaterial({ color: 0x31efff, transparent: true,
      opacity: .3, depthWrite: false, blending: T.AdditiveBlending }), 0, 0, .33);

    // 短い足の外側に車輪、背中にマントと巻きかぎ。
    const boots = [];
    for (const s of sides) {
      const foot = [[BX(1.74, 1.24, 3.51), blue, 0, .78, 0], [BX(1.8, .45, 3.68), brass, 0, .34, 0],
        [BX(1.57, .44, 1.49), gold, 0, .57, 1.4]];
      for (const z of [-1.27, 1.27]) {
        foot.push([drum(.71, .62).rotateY(PI / 2), navy, s, .71, z],
          [drum(.53, .64).rotateY(PI / 2), oak, s * 1.04, .71, z],
          [drum(.21, .69).rotateY(PI / 2), gold, s * 1.07, .71, z]);
      }
      boots.push(paint(mesh, 'boot', foot, s * 1.54));
    }
    const cape = paint(body, 'cape', [
      [cut(T, [[-2.37,0],[2.37,0],[3.18,-4.32],[1.5,-4.67],[0,-4.45],[-1.5,-4.67],[-3.18,-4.32]], .18), 0x982647, 0, 0, 0],
      [BX(6.27, .15, .22), gold, 0, -4.12, 0],
    ], 0, 5.39, -2.23);
    const key = paint(body, 'wind-key', [[drum(.18, 1.3), brass, 0, 0, .51], [drum(.26, .4), gold, 0, 0, 0],
      [new T.TorusGeometry(.5, .16, 5, 10), gold, 0, .56, 0],
      [new T.TorusGeometry(.5, .16, 5, 10), gold, 0, -.56, 0]], 0, 3.2, -3.65);
    const lid = paint(body, 'lid', [
      [BX(5.14, .42, 4.12), wood, 0, 0, 2.06], [BX(5.42, .46, .32), gold, 0, 0, 4.04],
      [BX(.3, .46, 4.1), gold, 2.54, 0, 2.05], [BX(.3, .46, 4.1), gold, -2.54, 0, 2.05],
      [BX(4.48, .46, 3.31), oak, 0, 0, 2.07],
    ], 0, 5.19, -2.12, true);
    const toys = paint(body, 'toys', [
      [BX(.83, .84, .85).rotateZ(.43), 0x4783ed, -2, 5.47, 1.37],
      [ball(.58,.58,.58), gold, -1, 5.44, 1.43],
      [BX(.8, .86, .86).rotateZ(-.5), 0x38b678, .08, 5.37, 1.57],
      [ball(.58,.58,.58), red, 1.1, 5.56, 1.42],
      [BX(.7, 1.12, .68).rotateZ(-.41), 0x5f70df, 2.01, 5.52, 1.28],
    ]);

    // 紺の頭に白いほお、黒い目と金のまゆ。王冠は横や後ろからも見えるように一周させる。
    const head = paint(body, 'king-head', [
      [ball(1.94, 1.82, 1.63), blue, 0, 0, 0], [ball(1.68, 2.08, 1.42), blue, 0, -1.87, 0],
      [ball(1.4, 2.11, .9), cream, 0, -1.51, .7],
    ], 0, 8.22, 0, true);
    head.scale.y = .84;
    head.castShadow = true;
    const face = [], jewels = [[new T.CylinderGeometry(1.52, 1.38, .64, 12), gold, 0, .32, 0],
      [new T.CylinderGeometry(1.42, 1.45, .12, 12), brass, 0, .04, 0]];
    for (const s of sides) {
      const brow = cut(T, [[.19,.05],[.76,.34],[1.86,.9],[1.71,.59],[2.15,.77],[1.68,.31],[.76,.15],[.19,-.08]], .16);
      if (s < 0) brow.rotateY(PI);
      face.push([ball(.91, .97, .63), cream, .68 * s, .06, 1.06],
        [ball(.23, .325, .122), navy, .68 * s, .09, 1.67],
        [ball(.072, .09, .056), 0xffffff, .68 * s - .04, .2, 1.77],
        [brow, gold, 0, .34, 1.73]);
    }
    face.push([new T.CylinderGeometry(.01, .58, .72, 4).rotateX(PI / 2).scale(1,.61,1), gold, 0, -.27, 1.8]);
    paint(head, 'face', face);
    const beak = paint(head, 'beak', [[new T.CylinderGeometry(.02,.49,.65,4).rotateX(PI / 2).scale(1,.51,1),
      0xe9892e, 0, 0, .31]], 0, -.43, 1.48);
    for (let i = 0; i < 6; i++) {
      const a = i * PI / 3, x = Math.sin(a), z = Math.cos(a);
      jewels.push([cut(T, [[-.78,0],[0,1.03],[.78,0]], .15).rotateX(.28).rotateY(a), gold, x * 1.28, .54, z * 1.28],
        [jewel(.24,.28,.16).rotateY(a), i % 2 ? 0x3099df : 0xe22554, x * 1.47, .41, z * 1.47],
        [jewel(.16,.16,.16), trim, x * 1.56, 1.52, z * 1.56]);
    }
    const crown = paint(head, 'crown', jewels, 0, 1.28, 0, true);
    crown.scale.y = .87;
    const shield = paint(body, 'shield', [
      [cut(T, [[0,1.99],[1.5,1.49],[1.31,-.92],[0,-2.04],[-1.31,-.92],[-1.5,1.49]], .38), gold, 0, 0, 0],
      [cut(T, [[0,1.72],[1.23,1.28],[1.1,-.79],[0,-1.73],[-1.1,-.79],[-1.23,1.28]], .2), wood, 0, 0, .16],
      [BX(.09, 2.93, .12), dark, 0, 0, .22], [emblem, gold, 0, .12, .32], [BX(1.18,.13,.12), gold, 0, -.48, .32],
      [drum(.12, .18), brass, 1.25, 1.31, .16], [drum(.12, .18), brass, -1.25, 1.31, .16],
    ], 0, 0, 0, true);

    // 赤い蛇腹のピコハン。頭を軸に回し、柄を握る場所にヒレをつなぐ。
    const mallet = [[BX(.36, 4.88, .36), oak, 0, -2.44, 0], [BX(.53,.25,.53), brass, 0,-4.8,0],
      [drum(1, 2.02), gold, 0, 0, 0], [drum(1.02, 1.53), 0xffad25, 0, 0, 0]];
    const points = Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 ? .38 : .78;
      return [r * Math.sin(i * PI / 5), r * Math.cos(i * PI / 5)];
    });
    for (const s of sides) {
      mallet.push([drum(1.04, .81), 0x922845, 0, 0, s * 1.32], [cut(T, points, .08), trim, 0, 0, s * 1.78]);
      for (let i = 0; i < 3; i++) mallet.push([drum(1.15, .18), red, 0, 0, s * (1.09 + i * .28)]);
    }
    // 側面の鋲と星。赤い部分は光らない塗装。
    for (const s of sides) {
      mallet.push([drum(1.04, .08), brass, 0, 0, s * .81]);
      for (let i = -1; i <= 1; i++) mallet.push([jewel(.08,.08,.08), trim, .98 * Math.cos(i * .6), .98 * Math.sin(i * .6), s * .84]);
    }
    mallet.push([cut(T, points, .12).rotateY(PI / 2), trim, 1.01, 0, 0]);
    const hammer = paint(body, 'hammer', mallet, 0, 0, 0, true);
    hammer.castShadow = true;
    const arm = painted(T, [[ball(.53,.62,.56), blue, 0, .46, 0],
      [new T.CylinderGeometry(.58,.58,.09,10), gold, 0, .7, 0],
      [ball(.65,.29,.68), brass, 0, .06, 0]]);
    const right = part(G, body, 'right', arm, ink, -2.39, 5.1, .15);
    const left = part(G, body, 'left', arm, ink, 2.39, 5.1, .15);
    const dir = V3(), up = V3(0, 1, 0);
    function reach(wing, target, offset) {
      dir.set(0, offset, 0).applyQuaternion(target.quaternion).add(target.position).sub(wing.position);
      wing.scale.y = dir.length();
      wing.quaternion.setFromUnitVectors(up, dir.normalize());
    }
    function pose(t, step, raise, hit, run, throwUp, stuck, wobble, roar) {
      body.position.y = .11 * Math.abs(step) + .06 * Math.sin(t * 3) - .46 * run - .28 * hit;
      body.rotation.z = .028 * step + .18 * wobble;
      boots[0].position.set(-1.54, .34 * Math.max(0, step), .53 * step);
      boots[1].position.set(1.54, .34 * Math.max(0, -step), -.53 * step);
      head.position.y = 8.22 - run * .85 - throwUp * 1.86;
      head.rotation.x = .18 + .28 * hit - .26 * roar;
      beak.rotation.x = .14 + .72 * roar + .21 * raise;
      cape.rotation.x = .24 + .21 * run + .06 * Math.sin(4 * t);
      key.rotation.z = 1.5 * t + 2 * step;
      lid.rotation.x = -1.38 - throwUp * .69 - .42 * stuck + .05 * Math.sin(t * 4);
      toys.position.y = .54 * throwUp;
      // 前板は箱の二重底へ引き込む。開いた上ぶたやハンマーとは重ねない。
      hatch.scale.y = 1 - .94 * stuck;
      hatch.position.y = 1.78 - .5 * stuck;
      core.visible = !!stuck;
      core.rotation.z = t * 2.7;
      spark.scale.setScalar(1 + .23 * Math.sin(t * 9));
      shield.position.set(4.04 - 2.4 * run, 4.35 + run * .42 - .55 * hit, 1.36 + 1.35 * run);
      shield.rotation.set(.05, .52 * (1 - run), -.09 + .06 * step);
      hammer.position.set((-4.94 + .49 * raise) * (1 - hit) - .48 * hit, 6.92 + .24 * step + 2.86 * raise - 4.72 * hit - .6 * stuck,
        1.25 + .41 * raise + (MAP.boss.slam.reach - .4) * hit);
      hammer.rotation.set(.12 - .4 * raise + 1.94 * hit, -.73 + 1.81 * hit, .32 * (1 - hit), 'YXZ');
      reach(right, hammer, -3.68); reach(left, shield, 0);
    }
    pose(0, 0, 0, 0, 0, 0, 0, 0, 0);
    return { mesh, pose, body, hammer, shield, toys, lid, crown, core };
  }

  // 紹介の間は人形だけ。スキップでも最後まで見ても onEnd から同じ状態で戦い始める。
  function buildBoss(G, rug, exit) {
    const b = MAP.boss, scale = b.scale, x = MAP.arena.x + b.x, z = MAP.arena.z + b.z;
    const name = 'おもちゃ箱キング', sub = '子供部屋の王さま';
    const yaw = Math.atan2(GATE.x - x, GATE.z - z), model = makeKing(G);
    const stage = new G.THREE.Group();
    stage.position.set(x, 0, z); stage.rotation.y = yaw; stage.visible = false;
    stage.add(model.mesh); G.solo.root.add(stage);
    const attack = kingAttacks(G, model);
    let king, titled = false, downAt;
    function start() {
      if (!G.player.alive) return;
      stage.visible = false;
      rug.seal();
      model.pose(0, 0, 0, 0, 0, 0, 0, 0, 0);
      king = G.enemy.add({
        name, x, z, yaw, mesh: model.mesh, hp: b.hp, r: 3 * scale, h: 10.8 * scale, // 見上げるカメラの基準は王冠の先
        weight: 50, armor: true, bar: false, pose: false,
        data: attack.data, update: attack.update,
        onHit(h) { if (h.player && model.core.visible) h.dmg *= 2; },
        onDie() {
          downAt = G.clock;
          attack.cancel();
          G.fx.shake(.26);
          return false;
        },
      });
      G.boss.show(king, { sub, marks: [.5] });
      G.fx.sfx('go');
    }
    function intro() {
      rug.king.visible = false;
      stage.visible = true;
      G.solo.top = '';
      G.cine.start({ face: { x, z }, onEnd: start });
      // 門を動かしても正面に回りこむ。最初は足もとから、次に王冠まで見上げる。
      const point = (u, h, v) => ({ x: x + scale * (u * Math.cos(yaw) + v * Math.sin(yaw)), y: h * scale,
        z: z + scale * (v * Math.cos(yaw) - u * Math.sin(yaw)) });
      G.cine.shot({ from: point(8, .7, 7), to: point(4, 1.5, 9), look: point(0, 2, 0),
        lookTo: point(0, 7.1, 0), fov: 45, fovTo: 52, t: b.intro * .37 });
      G.cine.shot({ from: point(-2.3, 2.45, 12.2), to: point(1.6, 3.1, 10), look: point(-.55, 7, 0),
        lookTo: point(0, 7.2, 0), fov: 63, fovTo: 61, t: b.intro * .63 });
    }
    function retire() {
      // 本体が敵を消した後も、回の片づけで形と材質が見つかるよう原型の置き場に戻す。
      stage.visible = false; stage.add(model.mesh);
    }
    function update() {
      if (G.cine.active) {
        const t = 1 - G.cine.left / b.intro;
        if (!titled && t >= .37) {
          titled = true;
          G.cine.title(name, sub, b.intro * .6);
          G.fx.sfx('special');
        }
        const roar = G.util.ease(G.util.clamp(Math.min((t - .27) * 5, (1 - t) * 4), 0, 1));
        model.pose(G.clock, 0, roar, 0, 0, 0, 0, roar * Math.sin(t * 27) * .28, roar);
        return;
      }
      if (!king) return;
      rug.pulse();
      if (king.alive) return;
      // 最後の一撃でふたが飛び、王冠と積み木が山なりに飛び出す。
      const t = G.clock - downAt;
      if (t < 1.5) {
        const m = model;
        m.lid.rotation.x = -1.5 - t * 3;
        m.body.rotation.x = -t * .66;
        m.crown.position.y = 1.28 + 9 * t - 5 * t * t;
        m.crown.rotation.z = t * 4;
        m.toys.position.y = 11 * t - 10 * t * t;
        m.toys.position.z = t * 7;
        m.toys.rotation.y = t * 3;
        m.hammer.rotation.z = 2.8 * t;
        m.shield.position.x = 4 + 3 * t;
        m.mesh.scale.setScalar(scale * (1 - G.util.ease(Math.max(0, t - .5))));
      } else if (model.mesh.parent !== stage) {
        retire(); king.remove(); rug.release();
        G.fx.sfx('equip');
        G.solo.top = 'クリア！';
      }
      if (t >= 1.5) exit.open(t - 1.5);
      if (t >= 3.6) G.solo.end('clear', 'おもちゃ箱キングを たおした！');
    }
    return { intro, update, retire };
  }

  // 赤は予告だけ。どの攻撃も、光った瞬間にねらいを固定してから出す。
  function kingAttacks(G, model) {
    const T = G.THREE, { V3, clamp, ease, toonMat, BX } = G.util;
    const b = MAP.boss, { scale, slam, rush, toss, triple } = b, rug = MAP.arena;
    const fx = new T.Group(); G.solo.root.add(fx);
    const warn = new T.MeshBasicMaterial({ color: 0xff362d, transparent: true, depthWrite: false });
    const circle = new T.RingGeometry(.91, 1, 36).rotateX(-PI / 2);
    const ring = part(G, fx, 'king-target', circle, warn, 0, 0, 0);
    const stripe = part(G, fx, 'king-line', BX(1, .02, 1), warn, 0, 0, 0);
    const wave = part(G, fx, 'king-shock', circle, new T.MeshBasicMaterial({
      color: 0xffd954, transparent: true, depthWrite: false }), 0, 0, 0);
    const toys = [new T.SphereGeometry(.5, 10, 6), BX(.84, .84, .84)].map((geo, i) => {
      const target = part(G, fx, 'toy-target', circle, warn, 0, 0, 0);
      target.scale.setScalar(.95 * scale);
      const mesh = part(G, fx, 'toy-shot', geo, toonMat(i ? 0x53e2a7 : 0xffb22c), 0, 0, 0, true);
      mesh.scale.setScalar(scale);
      mesh.visible = target.visible = false;
      return { target, mesh, shot: null, onEnd() { target.visible = mesh.visible = false; fx.add(mesh); } };
    });
    ring.visible = stripe.visible = wave.visible = false;
    const d = { phase: 'walk', move: '', time: 0, count: 0 };
    const point = V3(), from = V3(), velocity = V3();
    const strike = { r: 3.35 * scale, arc: 160, dmg: rush.dmg, kb: 6, cd: 5 };
    let waveTime = 0, stride = 0, sinceTriple = 0;
    function cancel() {
      for (const a of toys) {
        if (a.shot?.alive) a.shot.end();
        a.target.visible = false;
      }
      stripe.visible = ring.visible = wave.visible = model.core.visible = false;
      G.solo.top = '';
    }
    function phase(e, next) {
      d.phase = next; d.time = 0;
      e.state = next === 'tell' || next === 'charge' ? 'attack' : 'idle';
      e.vel.set(0, 0, 0);
    }
    function warnMove(e) {
      phase(e, 'tell');
      d.count++;
      const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw);
      point.copy(e.pos); point.y = .09;
      if (d.move === 'rush') {
        // 半直線と円の交点まで帯を伸ばす。
        const x = point.x - rug.x, z = point.z - rug.z, dot = x * dx + z * dz;
        const length = Math.sqrt(dot * dot + rug.r ** 2 - x * x - z * z) - dot;
        stripe.position.set(point.x + dx * length / 2, .08, point.z + dz * length / 2);
        stripe.scale.set(strike.r * 2, 1, length);
        stripe.rotation.y = e.yaw; stripe.visible = true;
        point.x += dx * e.r; point.z += dz * e.r;
      } else if (d.move === 'toss') {
        const p = G.player.pos, offset = (d.count % 2 ? 3 : -3) * scale;
        for (let i = 0; i < toys.length; i++) {
          const target = toys[i].target;
          const x = p.x - rug.x + dz * offset * i, z = p.z - rug.z - dx * offset * i;
          const k = Math.min(1, (rug.r - .6) / (Math.hypot(x, z) || 1));
          target.position.set(rug.x + x * k, .09, rug.z + z * k);
          target.visible = true;
        }
        point.copy(toys[0].target.position);
      } else {
        point.x += dx * slam.reach * scale; point.z += dz * slam.reach * scale;
        ring.position.copy(point); ring.scale.setScalar(slam.radius * scale);
        ring.visible = true;
      }
      // 頭が画面から切れていても、足もとの予告は見える高さにする。
      point.y = 1;
      G.enemy.tell(point, true);
      G.fx.sfx('charge', e, .6);
    }
    function throwToys(e) {
      // 着地点から初速を逆算。弾が消えるまで次を出さず、同時に2個まで。
      const grav = 20 * scale, t = toss.flight;
      from.set(e.pos.x + Math.sin(e.yaw) * 1.5 * scale, 6 * scale, e.pos.z + Math.cos(e.yaw) * 1.5 * scale);
      for (const a of toys) {
        velocity.copy(a.target.position).sub(from).divideScalar(t);
        velocity.y += grav * t / 2;
        a.mesh.visible = true;
        a.shot = G.enemy.shot(e, { from, dir: velocity, spd: velocity.length(), grav, spin: 7,
          r: .5 * scale, dmg: toss.dmg, kb: 3, mesh: a.mesh, life: t + .25, onEnd: a.onEnd });
      }
      G.fx.sfx('swing', e);
      phase(e, 'flight');
    }
    function smash(e) {
      const multi = d.move === 'triple';
      ring.visible = false;
      wave.position.copy(ring.position); wave.visible = true; waveTime = .43;
      G.enemy.area(ring.position, slam.radius * scale, { from: e, dmg: multi ? triple.dmg : slam.dmg, kb: 5.5 });
      G.fx.shake(.19); G.fx.sfx('slam', e);
      G.fx.sparks(ring.position, 0xffc948, 12, 6);
      if (!multi) phase(e, 'rest');
      else if (d.count < 3) phase(e, 'gap');
      else {
        phase(e, 'stuck');
        G.solo.top = 'いまだ！ ダメージ 2ばい';
        G.fx.sfx('chargeFull', e);
      }
    }
    function update(dt, e) {
      const p = G.player.pos, x = p.x - e.pos.x, z = p.z - e.pos.z, dist = Math.hypot(x, z);
      e.vel.set(0, 0, 0);
      if (!G.player.alive || e.busy) { cancel(); phase(e, 'walk'); return; }
      d.time += dt;
      if (wave.visible) {
        waveTime -= dt;
        wave.visible = waveTime > 0;
        wave.material.opacity = Math.max(0, waveTime / .43);
        wave.scale.setScalar(scale * (.7 + 3.3 * (1 - wave.material.opacity)));
      }
      let step = 0, raise = 0, hit = 0, run = 0, throwUp = 0, stuck = 0, wobble = 0;
      const t = d.time, move = d.move;
      if (d.phase === 'walk') {
        const angle = e.face(p.x, p.z, b.turn, dt);
        if (dist > 4.4 * scale && angle < .55) {
          e.vel.set(x, 0, z).setLength(b.walk * scale);
          const before = Math.floor(stride / PI);
          stride += dt * 5;
          step = Math.sin(stride);
          if (Math.floor(stride / PI) !== before) { G.fx.shake(.05); G.fx.sfx('slam', e, .28); }
        }
        if (t + 1e-6 >= b.wait && angle < .14) {
          const close = dist <= (slam.reach + slam.radius * .84) * scale;
          if (e.hp <= e.max / 2 && move !== 'triple' && (close || sinceTriple >= 2)) d.move = 'triple';
          else if (close && move !== 'slam' && move !== 'triple') d.move = 'slam';
          else if (move === 'rush' || move === 'slam') d.move = 'toss';
          else d.move = 'rush';
          sinceTriple = d.move === 'triple' ? 0 : sinceTriple + 1;
          d.count = 0;
          warnMove(e);
        }
      } else if (d.phase === 'tell') {
        const k = Math.min(1, (t + 1e-6) / b[move].tell);
        warn.opacity = .62 + .28 * Math.sin(k * 16);
        if (move === 'rush') {
          run = ease(k);
          if (k === 1) { stripe.visible = false; phase(e, 'charge'); G.fx.sfx('go', e); }
        } else if (move === 'toss') {
          throwUp = ease(k);
          wobble = Math.sin(t * 30) * .26;
          if (k === 1) throwToys(e);
        } else {
          const swing = ease(clamp((k - .72) / .28, 0, 1));
          raise = ease(Math.min(1, k * 1.8)) * (1 - swing);
          hit = swing + (move === 'triple' && d.count > 1 ? 1 - ease(Math.min(1, k * 2)) : 0);
          if (k === 1) { smash(e); stuck = +(d.phase === 'stuck'); }
        }
      } else if (d.phase === 'charge') {
        const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw);
        run = 1; step = Math.sin(t * 17);
        G.enemy.strike(e, strike);
        // 本体の押し合いは地形の判定より後。壁との間にいるペンペンを押し出さない。
        const speed = rush.speed * scale, nx = e.pos.x - rug.x + dx * speed * dt, nz = e.pos.z - rug.z + dz * speed * dt;
        const pinned = dist < e.r + 1.5 && x * dx + z * dz > 0 && nx * dx + nz * dz > 0 &&
          Math.hypot(nx, nz) + e.r + 1 > rug.r;
        if (pinned || (e.wall && e.wall.x * dx + e.wall.z * dz < 0)) {
          phase(e, 'rest');
          G.fx.shake(.24); G.fx.sfx('bash', e);
          G.fx.puff(e.pos, 0x77ddff, 10);
        } else e.vel.set(dx, 0, dz).multiplyScalar(speed);
      } else if (d.phase === 'flight') {
        throwUp = 1 - ease(Math.min(1, t / toss.flight));
        if (!toys[0].shot.alive && !toys[1].shot.alive) {
          if (d.count < 2) warnMove(e);
          else phase(e, 'rest');
        }
      } else if (d.phase === 'gap') {
        hit = 1;
        e.face(p.x, p.z, 4, dt);
        if (t + 1e-6 >= triple.gap) warnMove(e);
      } else if (d.phase === 'stuck') {
        hit = stuck = 1;
        if (t + 1e-6 >= triple.stuck) {
          G.solo.top = ''; stuck = 0;
          phase(e, 'rest');
        }
      } else if (d.phase === 'rest') {
        const k = Math.min(1, (t + 1e-6) / b[move].rest);
        if (move === 'rush') {
          run = 1 - ease(Math.min(1, k * 2));
          wobble = Math.sin(t * 11) * (1 - k);
          if (k < .42) e.vel.set(-Math.sin(e.yaw), 0, -Math.cos(e.yaw)).multiplyScalar(2.2);
        } else if (move !== 'toss') hit = 1 - ease(k);
        if (k === 1) phase(e, 'walk');
      }
      model.pose(G.clock, step, raise, hit, run, throwUp, stuck, wobble, 0);
    }
    return { data: d, update, cancel };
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

  // 小さく映る敵は輪郭と影を省く。攻撃の予告と本体の形は残す。
  function enemyMesh(model) {
    const mesh = model.clone();
    mesh.visible = true;
    mesh.outlines = []; mesh.shadows = [];
    mesh.traverse(m => {
      if (m.userData.ol) mesh.outlines.push(m);
      if (m.castShadow) mesh.shadows.push(m);
    });
    return mesh;
  }

  function showEnemy(e, dist, G) {
    const m = e.mesh, range = Math.hypot(dist, e.pos.y - G.player.pos.y);
    m.visible = range <= G.scene.fog.far + 20;
    const close = range < 24;
    if (m.close === close) return;
    m.close = close;
    for (const outline of m.outlines) outline.visible = close;
    for (const part of m.shadows) part.castShadow = close;
  }

  function addDanboru(G, model, x, z, rand, squad, onDie, y = 0) {
    const mesh = enemyMesh(model);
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
    showEnemy(e, dist, G);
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
  // 机の戦いの後に一度だけ配置。各区画の候補から重複なしで選ぶ。
  function floorEnemies(G, soldier, gear, gunner, rand, squads) {
    let remaining = MAP.room.maxEnemies;
    function deploy(layout, key, range, spots) {
      const squad = squads[key], n = Math.min(count(rand, range), spots.length, remaining);
      remaining -= n;
      for (let i = 0; i < n; i++) {
        const [u, v, y] = spots.splice(Math.floor(rand() * spots.length), 1)[0];
        const x = layout.X(u), z = layout.Z(v);
        if (key === 'gears') squad.push(addZenmai(G, gear, x, z, rand, squad));
        else if (key === 'soldiers') squad.push(addDanboru(G, soldier, x, z, rand, squad, undefined, y));
        else squad.push(addKeshigomu(G, gunner, x, z, rand, squad, y));
      }
    }
    deploy(FLOOR, 'gears', MAP.floor.gears, [[-26.5, 41], [-5, 40], [3, 49], [-7, 21]]);
    deploy(FLOOR, 'soldiers', MAP.floor.soldiers, [[-26, 47], [-2, 37], [-6, 31], [2, 18]]);
    deploy(WALL, 'soldiers', MAP.wall.soldiers, [[46, 6, TOP], [52, 5, TOP]]);
    deploy(CASTLE, 'gunners', MAP.castle.gunners, [[-10, 4, 8], [5, 5, 8], [0, -6, 8]]);
    deploy(SHELF, 'gunners', MAP.shelf.gunners, [[0, 8, MAP.shelf.rise * 2], [2, 8, MAP.shelf.rise * 4]]);
  }

  function addZenmai(G, model, x, z, rand, squad) {
    const mesh = enemyMesh(model);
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
    showEnemy(e, dist, G);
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
    const body = painted(T, [
      [eraser(.59, .18, .42, .046, false), white, 0, .204, 0],
      [new T.CylinderGeometry(.009, .091, .132, 4).rotateX(PI / 2).scale(1, .76, 1), gold, 0, 1.022, .274],
      [tail, white, 0, .197, -.165],
      [BX(.085, .25, .102).rotateZ(.74), 0xc5965c, -.369, .868, .024],
    ]);
    part(G, model, 'body', body, ink, 0, 0, 0, true);
    const wing = painted(T, [
      [BX(.104, .35, .197), 0x265d92, 0, -.148, 0],
      [BX(.109, .324, .192), blue, 0, -.143, .009],
      [BX(.088, .083, .18), white, 0, -.363, 0],
    ]);
    const foot = painted(T, [
      [cut(T, [[-.085, -.085], [.085, -.085], [.115, .13], [.056, .105], [0, .17], [-.056, .105], [-.115, .13]], .044).rotateX(PI / 2), gold, 0, -.038, .025],
      [new T.CylinderGeometry(.046, .046, .128, 8), 0xecad47, 0, .024, 0],
    ]);
    for (const side of [-1, 1]) {
      part(G, model, 'wing' + side, wing, ink, side * .342, .74, 0).rotation.z = side * .46;
      part(G, model, 'foot' + side, foot, ink, side * .155, .06, .05);
    }
    // 六角の緑の軸、削り出した木と芯、真鍮の金具。弾にも同じ鉛筆を縮めて使う。
    const pencil = painted(T, [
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

  function addKeshigomu(G, model, x, z, rand, squad, y = G.col.groundAt(x, z)) {
    const mesh = enemyMesh(model), barrel = mesh.getObjectByName('barrel');
    const bullet = barrel.clone(false);
    bullet.name = 'pencil-shot'; bullet.scale.set(.77, .77, .52);
    const data = { squad, barrel, flash: mesh.getObjectByName('flash'), wind: 0, cool: 0, step: 0,
      from: new G.THREE.Vector3(), dir: new G.THREE.Vector3(), bullet };
    for (const name of ['wing1', 'wing-1', 'foot1', 'foot-1']) data[name] = mesh.getObjectByName(name);
    return G.enemy.add({
      name: 'けしごむ砲兵', x, z, y, yaw: -PI / 2,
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
    showEnemy(e, dist, G);
    if (!e.mesh.visible || e.busy || !p.alive) { cancelAim(e); return; }
    d.cool = Math.max(0, d.cool - dt);
    if (Math.abs(p.pos.y - e.pos.y) > 3 && (dist > 18 || !G.enemy.sees(e, p))) { cancelAim(e); return; }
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
