// 1人用（ダンジョン）。本体とのやりとりは window.PenGame だけ（docs/solo.md）。
(function () {
  'use strict';
  const PI = Math.PI, TOP = 12, FOG = [32, 68], FAR = FOG[1] + 20;
  const SPAWN = { x: -15, z: 1, y: TOP, yaw: 1.64 };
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
    const rand = random(window.__soloSeed ?? Math.random() * 4294967296);
    let left, clearAt, desk;
    const maps = [];
    function onDie(e, by, G) {
      if (--left) G.solo.top = 'のこり ' + left;
      else {
        G.solo.top = 'つくえの上 クリア！';
        clearAt = G.clock + 2;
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
        desk = buildDesk(G, tex);
        const model = makeDanboru(G, tex);
        // 全員が消えても、回の終わりに共有の形・材質を本体が片づけられるよう原型を残す。
        model.visible = false;
        G.solo.root.add(model);
        left = deskEnemies(G, model, rand, onDie);
        G.solo.top = 'のこり ' + left;
      },
      update(dt, G) {
        const p = G.player.pos;
        desk.visible = Math.hypot(Math.max(0, Math.abs(p.x) - 23), Math.max(0, Math.abs(p.z) - 13)) <= FAR;
        if (!left && G.player.alive && G.clock >= clearAt) G.solo.end('clear', 'つくえの上をクリア！');
      },
      onEnd() {
        // disposeTree は形と材質を片づける。模様とインスタンス用のバッファはここで返す。
        for (const t of maps) t.dispose();
        if (desk) desk.traverse(m => { if (m.isInstancedMesh) m.dispose(); });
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
      G.col.box({ x, z, w, d, h: TOP + h, y0: TOP, yaw, ledge });
    }
    // 本の表紙・小口・ふでばこの帯など、同じ形は模様と影の有無ごとにまとめる。
    const plain = M(0xffffff), cube = BX(1, 1, 1), batches = new Map();
    const stamp = new T.Object3D();
    function box(x, y, z, w, h, d, color, yaw = 0, mat = plain, shadow = false) {
      if (!batches.has(mat)) batches.set(mat, [[], []]);
      stamp.position.set(x, y, z); stamp.scale.set(w, h, d); stamp.rotation.y = yaw; stamp.updateMatrix();
      batches.get(mat)[+shadow].push([stamp.matrix.clone(), new T.Color(color)]);
    }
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

    // まだ降りられない部屋の床と、角でつながる腰板つきの壁。
    place(BX(140, .4, 140), wood, -45, -TOP - .2, 55, 0, false);
    for (const [y, h, color] of [[-4, 16, 0x7fb4bd], [4, .45, 0xba874e], [22.2, 36, 0xe6ca9b]]) {
      box(-45, y, -15, 140, h, 1, color);
      box(25, y, 55, 1, h, 140, color);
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
    rim(-16.5, 12.5, 13, 0);              // 後でここを開けて定規の坂へ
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

    for (const [mat, sets] of batches) sets.forEach((items, shadow) => {
      if (!items.length) return;
      const m = new T.InstancedMesh(cube, mat, items.length);
      m.castShadow = !!shadow; m.receiveShadow = true;
      items.forEach(([matrix, color], i) => { m.setMatrixAt(i, matrix); m.setColorAt(i, color); });
      desk.add(m);
    });
    return desk;
  }

  // ----- ダンボール兵。+z が正面。顔とテープは箱の面に直接描く -----
  function makeDanboru(G, tex) {
    const T = G.THREE, { BX, toonMat, addOutline } = G.util;
    const model = new T.Group();
    function part(parent, name, geo, mat, x, y, z, outline = false) {
      const m = new T.Mesh(geo, mat);
      m.name = name; m.position.set(x, y, z); parent.add(m);
      if (outline) addOutline(m);
      return m;
    }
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
      const m = part(model, head ? 'head' : 'body', geo, toonMat(0xffffff, { map, shade }), 0, head ? 1.18 : .515, 0, true);
      m.castShadow = true;
      return m;
    }
    carton(.64, .69, .54, false);
    part(model, 'neck', BX(.28, .07, .25), dark, 0, .88, 0);
    const head = carton(.59, .55, .52, true);
    part(head, 'beak', new T.ConeGeometry(.115, .18, 4), dark, 0, -.108, .35).rotation.x = PI / 2;
    part(model, 'tail', new T.ConeGeometry(.12, .27, 4), kraft, 0, .31, -.38).rotation.x = -1.99;

    function cut(points, depth) {
      const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
      return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
    }
    // 前から見える切り口だけに、段ボールの波を描く。
    const edge = toonMat(0xffffff, { shade, map: tex(96, 32, c => {
      c.fillStyle = '#d5a56c'; c.fillRect(0, 0, 96, 32);
      c.strokeStyle = '#926039'; c.lineWidth = 4; c.beginPath();
      for (let i = 0; i <= 8; i++) c.lineTo(i * 12, i % 2 ? 27 : 5);
      c.stroke(); c.strokeRect(0, 0, 96, 32);
    }) });
    const crest = cut([[-.14, 0], [-.08, .13], [0, .16], [0, .1], [.12, .14], [.12, 0]], .064);
    const foot = cut([[-.28, 0], [.12, 0], [.12, .19], [-.05, .19], [-.05, .08], [-.28, .08]], .2);
    for (const geo of [crest, foot]) {
      const { position, normal, uv } = geo.attributes;
      for (let i = 0; i < uv.count; i++) {
        const y = position.getY(i), z = position.getZ(i);
        if (normal.getX(i) > -.8) uv.setXY(i, .12, .7);
        else if (geo === crest) uv.setXY(i, y / .13, .5 + z / .064);
        else uv.setXY(i, .5 + z / .2, y / .08);
      }
    }
    part(head, 'crest', crest, edge, 0, .275, 0).rotation.y = PI / 2;
    const wing = cut([[-.1, .04], [.1, .04], [.1, -.32], [.047, -.46], [-.047, -.46], [-.1, -.32]], .08);
    for (const side of [-1, 1]) {
      part(model, 'foot' + side, foot, edge, side * .18, 0, .04).rotation.y = PI / 2;
      const arm = part(model, 'wing' + side, wing, kraft, side * .35, .78, .02);
      arm.rotation.set(-.45, PI / 2, side * .4, 'ZXY');
    }
    const stick = new T.LatheGeometry([new T.Vector2(0, -.46), new T.Vector2(.032, -.46),
      new T.Vector2(.032, .83), new T.Vector2(0, 1.1)], 6);
    part(model, 'spear', stick, toonMat(0xecca90, { shade }), -.52, .48, .24, true).rotation.x = .15;

    const shield = cut([[-.24, .33], [.24, .33], [.24, -.18], [0, -.33], [-.24, -.18]], .08);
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
    part(model, 'shield', shield, toonMat(0xffffff, { map: cross, shade }), .48, .57, .35, true).rotation.y = .48;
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

  function addDanboru(G, model, x, z, rand, squad, onDie) {
    const mesh = model.clone();
    mesh.visible = true;
    const data = { x, z, rand, squad, step: 0, wait: .4 + rand(), tx: x, tz: z, returning: false, detour: 0,
      shieldAt: 0, swing: 0, cool: 0, look: 0 };
    for (const name of ['head', 'foot1', 'foot-1', 'wing1', 'wing-1', 'spear', 'shield']) data[name] = mesh.getObjectByName(name);
    return G.enemy.add({
      name: 'ダンボール兵', x, z, y: TOP, yaw: Math.atan2(SPAWN.x - x, SPAWN.z - z),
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
      const home = Math.hypot(e.pos.x - d.x, e.pos.z - d.z);
      if (home > 20) d.returning = true;
      if (home < .4) { d.returning = false; d.detour = 0; }
      if (d.returning) {
        if (d.detour > 0) {
          d.detour -= dt;
          walk(e, e.pos.x + d.alongX, e.pos.z + d.alongZ, 3.2, dt);
        } else walk(e, d.x, d.z, 3.2, dt);
      } else if (dist <= 12 && G.enemy.sees(e, p)) {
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
      } else if (d.wait > 0) {
        d.wait -= dt; d.look = Math.sin(d.wait * 6) * .53;
        if (d.wait <= 0) {
          const a = d.rand() * 2 * PI, r = 1 + 2 * d.rand();
          d.tx = d.x + Math.cos(a) * r; d.tz = d.z + Math.sin(a) * r;
        }
      } else if (e.wall || Math.hypot(d.tx - e.pos.x, d.tz - e.pos.z) < .12) {
        d.wait = .7 + d.rand();
      } else walk(e, d.tx, d.tz, 1.2, dt);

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
    poseDanboru(e, dt, d.shieldAt - G.clock);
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
