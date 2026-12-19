// 1人用（ダンジョン）。本体とのやりとりは window.PenGame だけ（docs/solo.md）。
(function () {
  'use strict';
  const PI = Math.PI, TOP = 12, FOG = [32, 68], FAR = FOG[1] + 20;
  const SPAWN = { x: -15, z: 1, y: TOP, yaw: 1.64 };
  const RAMP = { x: -16.5, z: 13, end: 35, w: 3.2 };
  const FONT = '"M PLUS Rounded 1c", sans-serif';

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
    const maps = [];
    let left, clearAt, desk, floor, gate, marker, soldier, gear;
    let area = 'desk';
    function onDie(e, by, G) {
      if (--left) G.solo.top = 'のこり ' + left;
      else {
        G.solo.top = area === 'desk' ? 'つくえの上 クリア！' : 'ゆかの入口 クリア！';
        clearAt = G.clock;
      }
    }
    return {
      spawn: SPAWN, map: 24, sky: 0xe6cfa9, fog: FOG,
      build(G) {
        function tex(...args) {
          const t = G.util.canvasTex(...args);
          maps.push(t);
          return t;
        }
        ({ desk, gate, marker } = buildDesk(G, tex));
        floor = buildFloor(G, tex);
        soldier = makeDanboru(G, tex);
        gear = makeZenmai(G, tex);
        // 全員が消えても、回の終わりに共有の形・材質を本体が片づけられるよう原型を残す。
        soldier.visible = gear.visible = false;
        G.solo.root.add(soldier, gear);
        left = deskEnemies(G, soldier, random(seed), onDie);
        G.solo.top = 'のこり ' + left;
      },
      update(dt, G) {
        const p = G.player.pos;
        desk.visible = Math.hypot(Math.max(0, Math.abs(p.x) - 23), Math.max(0, Math.abs(p.z) - 13)) <= FAR;
        floor.visible = Math.hypot(Math.max(0, Math.abs(p.x + 10) - 20), Math.max(0, Math.abs(p.z - 37.5) - 24.5)) <= FAR;
        if (left || !G.player.alive) return;
        const elapsed = G.clock - clearAt;
        if (area === 'desk') {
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
          // 坂から途中で跳び出したときも、着地してから床の敵を出す。
          if (!G.player.ground || G.player.sld || p.y >= TOP || p.z < RAMP.z) return;
          area = 'floor';
          left = floorEnemies(G, soldier, gear, random(seed ^ 0x51f0), onDie);
          G.solo.top = 'のこり ' + left;
        } else if (area === 'floor' && elapsed >= 2) {
          G.solo.end('clear', 'ゆかの入口までクリア！');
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
    const desk = new T.Group();
    desk.position.y = TOP;
    G.solo.root.add(desk);
    function place(geo, mat, x, y, z, yaw = 0, shadow = true) {
      const m = add(new T.Mesh(geo, mat), x, y, z, desk);
      m.rotation.y = yaw; m.castShadow = shadow;
      return m;
    }
    function solid(x, z, w, h, d, yaw = 0, ledge = false) {
      return G.col.box({ x, z, w, d, h: TOP + h, y0: TOP, yaw, ledge });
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
    G.col.box({ x: 0, z: 0, w: 46, d: 26, y0: TOP - 1.2, h: TOP });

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
    const gate = { mesh: new T.Group(), col: solid(RAMP.x, 12.5, 13, 3.8, 1) };
    desk.add(gate.mesh); gate.mesh.position.set(RAMP.x, 0, 12.5);
    const upright = BX(13, 1.6, .28);
    for (const y of [1.4, 3]) add(new T.Mesh(upright, ruler), 0, y, 0, gate.mesh);
    const side = (13 - RAMP.w) / 2;
    for (const sign of [-1, 1]) {
      const x = RAMP.x + sign * (RAMP.w + side) / 2;
      box(x, .3, 12.5, side, .6, 1, 0x965235, 0, plain, true);
      solid(x, 12.5, side, .6, 1);
    }
    add(new T.Mesh(BX(RAMP.w, .6, 1), M(0x965235)), 0, .3, 0, gate.mesh);
    rim(-4.5, 12.5, 11, 0, 0x28456a);
    rim(5.5, 12.5, 9, 0, 0x347880);       // 机の下への降り口
    rim(16.5, 12.5, 13, 0);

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
    const cedar = M(0xe8c08a), graphite = M(0x282535), metal = M(0x9eacb9), pink = M(0xe18184);
    function pencil(x, y, z, tilt, yaw, color) {
      const p = new T.Group();
      desk.add(p); p.position.set(x, y, z); p.rotation.set(0, yaw, tilt, 'YXZ');
      add(new T.Mesh(shaft, M(color)), 0, 0, 0, p);
      for (const [geo, mat, at] of [[tip, cedar, 4.765], [lead, graphite, 5.415], [ferrule, metal, -4.55], [rubber, pink, -5.1]]) {
        add(new T.Mesh(geo, mat), 0, at, 0, p).castShadow = false;
      }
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
    const d = end - z, thick = .32;
    G.col.ramp({ x, z: z + d / 2, w, d, h: TOP, h1: 0, thick, slide: true });
    const board = G.util.BX(d, thick, w).rotateY(-PI / 2);
    const pos = board.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) - pos.getZ(i) * TOP / d);
    board.computeVertexNormals();
    G.util.add(new T.Mesh(board, ruler), x, -(TOP + thick) / 2, z + d / 2, desk);

    // どちらからでも見える、青緑の光の中の下向き矢印。
    const marker = new T.Group();
    marker.name = 'ramp-arrow'; marker.visible = false;
    marker.position.set(x, 2.8, z); desk.add(marker);
    const arrow = cut(T, [[-.36, 1], [.36, 1], [.36, .1], [.95, .1], [0, -1], [-.95, .1], [-.36, .1]], .38);
    marker.add(new T.Mesh(arrow, new T.MeshBasicMaterial({ color: 0x3af5d2 })));
    const halo = new T.Mesh(arrow, new T.MeshBasicMaterial({ color: 0x00bbde, transparent: true, opacity: .36, depthWrite: false }));
    halo.scale.setScalar(1.3); marker.add(halo);
    return marker;
  }

  // ----- 床の入口。机の手前から段ボールのお城まで -----
  function buildFloor(G, tex) {
    const T = G.THREE, { M, BX, add } = G.util;
    const floor = new T.Group();
    G.solo.root.add(floor);
    const { box, plain, finish } = boxes(G, floor);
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
    add(new T.Mesh(BX(120, .4, 114), wood), 30, -.2, 43, floor).castShadow = false;
    for (const [y, h, color] of [[8, 16, 0x7fb4bd], [16, .45, 0xba874e], [34.2, 36, 0xe6ca9b], [.5, 1, 0x724429]]) {
      const depth = h <= 1 ? 1.12 : 1;  // 腰板のふちは壁から少し出す
      for (const z of [-14.5, 100.5]) box(30, y, z, 122, h, depth, color);
      for (const x of [-30.5, 90.5]) box(x, y, 43, depth, h, 114, color);
    }
    G.col.box({ x: -30.5, z: 37.5, w: 1, d: 49, h: 52 });
    // 机の下は引き出しで閉じる。左の壁と机の間もふさぐ。
    G.col.box({ x: -6.5, z: 12.5, w: 33, d: 1, h: TOP });
    box(0, 5.4, 12.4, 46, 10.8, 1, 0x704124);
    for (const x of [-16.5, -5.5, 5.5, 16.5]) for (const y of [2.95, 8.05]) {
      box(x, y, 12.9, 10.8, 4.9, .2, 0xa8784a);
      box(x, y + 1, 13, 3.2, .4, .22, 0x74402a);
    }
    // 定規の台から横へ跳んでも、机の裏に回りこめない高さ。
    solid(-26.5, 12.5, 7, 1, 16, 0x825532);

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
    // 地形の箱はすべて見た目と当たりを対にして置く。
    function solid(x, z, w, d, h, color, mat = plain, y0 = 0, ledge = false) {
      box(x, (h + y0) / 2, z, w, h - y0, d, color, 0, mat, Math.max(w, d, h - y0) > 1);
      G.col.box({ x, z, w, d, h, y0, ledge });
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
    // 奥の中央と右側はまだ開けない。近くの足場からも跳びこせない高さ。
    for (let i = 0; i < 8; i++) {
      carton(-27.5 + i * 5, 60.75, 5, 2.5, 5.4 + i % 3 * .5);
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
      G.col.box({ x, z: 46, w: 3, d: 3, h: 5.1, y0: 3.6 });
    }
    solid(-16.5, 46, 3.4, 2.5, 3.2, colors[3], plain, 1.2);
    box(-16.5, 3.2, 46, 3.4, .14, 2.52, colors[2]);
    const sign = M(0xffffff, { map: tex(128, 64, c => {
      c.fillStyle = '#1d5865'; c.fillRect(0, 0, 128, 64);
      c.fillStyle = '#ffd362'; c.font = 'bold 26px ' + FONT; c.textAlign = 'center'; c.fillText('くぐる', 64, 32);
      c.beginPath(); c.moveTo(42, 40); c.lineTo(86, 40); c.lineTo(64, 58); c.fill();
    }) });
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

  function cut(T, points, depth) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
  }

  function part(T, parent, name, geo, mat, x, y, z, outline = false) {
    const m = new T.Mesh(geo, mat);
    m.name = name; m.position.set(x, y, z); parent.add(m);
    if (outline) addOutline(m);
    return m;
  }

  // ----- ダンボール兵。+z が正面。顔とテープは箱の面に直接描く -----
  function makeDanboru(G, tex) {
    const T = G.THREE, { BX, toonMat, addOutline } = G.util;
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
      const m = part(T, model, head ? 'head' : 'body', geo, toonMat(0xffffff, { map, shade }), 0, head ? 1.18 : .515, 0, true);
      m.castShadow = true;
      return m;
    }
    carton(.64, .69, .54, false);
    part(T, model, 'neck', BX(.28, .07, .25), dark, 0, .88, 0);
    const head = carton(.59, .55, .52, true);
    part(T, head, 'beak', new T.ConeGeometry(.115, .18, 4), dark, 0, -.108, .35).rotation.x = PI / 2;
    part(T, model, 'tail', new T.ConeGeometry(.12, .27, 4), kraft, 0, .31, -.38).rotation.x = -1.99;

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
    part(T, head, 'crest', crest, edge, 0, .275, 0).rotation.y = PI / 2;
    const wing = cut(T, [[-.1, .04], [.1, .04], [.1, -.32], [.047, -.46], [-.047, -.46], [-.1, -.32]], .08);
    for (const side of [-1, 1]) {
      part(T, model, 'foot' + side, foot, edge, side * .18, 0, .04).rotation.y = PI / 2;
      const arm = part(T, model, 'wing' + side, wing, kraft, side * .35, .78, .02);
      arm.rotation.set(-.45, PI / 2, side * .4, 'ZXY');
    }
    const stick = new T.LatheGeometry([new T.Vector2(0, -.46), new T.Vector2(.032, -.46),
      new T.Vector2(.032, .83), new T.Vector2(0, 1.1)], 6);
    part(T, model, 'spear', stick, toonMat(0xecca90, { shade }), -.52, .48, .24, true).rotation.x = .15;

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
    part(T, model, 'shield', shield, toonMat(0xffffff, { map: cross, shade }), .48, .57, .35, true).rotation.y = .48;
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
      const count = 2 + Math.floor(rand() * 2);
      for (let i = 0; i < count; i++) spots.push(group.splice(Math.floor(rand() * group.length), 1)[0]);
    }
    const squad = [];
    for (const [x, z] of spots) squad.push(addDanboru(G, model, x, z, rand, squad, onDie));
    return squad.length;
  }

  function addDanboru(G, model, x, z, rand, squad, onDie, y = TOP) {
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
    e.mesh.visible = dist <= FAR;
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
    part(T, body, 'tin', shell, toonMat(0xffffff, { map: metal, shade: 0x8e9fb4, gloss: .45 }), 0, 0, 0, true).castShadow = true;
    part(T, body, 'beak', new T.ConeGeometry(.094, .19, 4), brass, 0, .955, .34).rotation.x = PI / 2;
    part(T, body, 'tail', new T.ConeGeometry(.09, .22, 6), tin, 0, .27, -.45).rotation.x = -1.9;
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
    part(T, body, 'gear', gear, cog, 0, .51, .354).rotation.x = -.19;
    const wing = cut(T, [[-.11, 0], [-.07, .09], [.07, .09], [.11, 0], [.1, -.11],
      [.14, -.13], [.14, -.18], [.1, -.18], [.12, -.25], [.08, -.26], [.09, -.32],
      [.04, -.34], [0, -.42], [-.04, -.34], [-.09, -.32], [-.08, -.26], [-.12, -.25],
      [-.1, -.18], [-.14, -.18], [-.14, -.13], [-.1, -.11]], .068);
    bolt(wing, 5);
    const foot = cut(T, [[-.095, -.1], [.095, -.1], [.12, .16], [.05, .14], [0, .2], [-.05, .14], [-.12, .16]], .135);
    for (const side of [-1, 1]) {
      const arm = part(T, body, 'wing' + side, wing, cog, side * .347, .68, 0, true);
      arm.rotation.set(0, side * 1.38, side * .43, 'ZXY');
      part(T, body, 'foot' + side, foot, brass, side * .16, .07, .04).rotation.x = PI / 2;
    }
    // 真鍮の巻き鍵。左右の穴はくり抜き、軸を中心に回す。
    part(T, body, 'shaft', new T.CylinderGeometry(.048, .048, .34, 8), brass, 0, .68, -.45).rotation.x = PI / 2;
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
    part(T, body, 'key', handle, brass, 0, .68, -.65, true);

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
    const sparkle = part(T, model, 'stars', new T.ShapeGeometry(stars),
      new T.MeshBasicMaterial({ color: 0xffd331, side: T.DoubleSide }), 0, 1.55, .28);
    sparkle.rotation.x = -1; sparkle.visible = false;
    const strip = part(T, model, 'warning', new T.PlaneGeometry(1.2, 12),
      new T.MeshBasicMaterial({ color: 0xff1829, transparent: true, opacity: .62, depthWrite: false }), 0, .04, 6);
    strip.rotation.x = -PI / 2; strip.visible = false;
    return model;
  }

  // 坂の前・門の奥・坂の裏で候補を分ける。机で見回った時間には左右されない。
  function floorEnemies(G, soldier, gear, rand, onDie) {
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
    function deploy(groups, model, spawn) {
      const squad = [], count = 2 + Math.floor(rand() * 2);
      for (let i = 0; i < count; i++) {
        const spots = groups[i], [x, z] = spots[Math.floor(rand() * spots.length)];
        squad.push(spawn(G, model, x, z, rand, squad, onDie, 0));
      }
      return count;
    }
    return deploy(gears, gear, addZenmai) + deploy(soldiers, soldier, addDanboru);
  }

  function addZenmai(G, model, x, z, rand, squad, onDie) {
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
      onDie(e, by, G) {
        stopRush(e);
        data.stars.visible = false;
        onDie(e, by, G);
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
    e.mesh.visible = dist <= FAR;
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
