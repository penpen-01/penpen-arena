// 仕事9。門の手前までだけ移動を省き、鍵、門、ムービー、戦いは本物の回で確かめる。
const { chromium } = require('playwright');
const fs = require('fs');
const out = __dirname + '/out/solo-boss-', run = n => !['move','story'].some(k => process.argv.includes(k)) || process.argv.includes(n);   // argv：move（形と技）・story（紹介から結果まで）・views（三面図だけ）

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' || m.text().includes('[solo.js]')) errors.push(m.text()); });
    const ok = (pass, label, value = '') => {
      console.log(pass ? 'OK' : 'NG', label, JSON.stringify(value));
      if (!pass) process.exitCode = 1;
    };
    const ev = (fn, arg) => page.evaluate(fn, arg);
    const wait = fn => page.waitForFunction(fn, null, { timeout: 180000 });
    const save = (file, url) => fs.writeFileSync(out + file + '.png', Buffer.from(url.split(',')[1], 'base64'));
    await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript',
      path: __dirname + '/.cache/three.min.js' }));
    await require('./solo-room.js').prepare(page);
    await page.goto('http://localhost:8765/index.html?mock');
    await wait(() => window.__dbg && __dbg.gs === 'title');
    await page.click('#t-tap'); await page.click('#h-solo'); await page.waitForSelector('#solo-go');
    await page.evaluate(require('./solo-climb.js'));
    await ev(() => {
      const G = PenGame, start = G.solo.start, E = G.enemy;
      __dbg.freeze(true);
      window.__soloSeed = 3080;
      G.solo.start = run => {
        window.__run = run;
        run.spawn = { x: 50.4, y: 0, z: 86, yaw: Math.PI / 2 };
        return start(run);
      };
      window.__step = (n = 1, input) => {
        __dbg.step(n, input);
        __run.update(n / 60, G);
        __dbg.fx(n / 60);
      };
      window.__enter = () => {
        if (G.solo.running) G.solo.end('quit');
        document.querySelector('#solo-go').click();
        for (const e of E.list) e.damage(100);
        __step(121);
        __dresserKey();
        __castleKey();
        __towerKey();
        __step();
        if (document.querySelector('#solo-key')?.textContent!=='3/3') throw new Error('鍵が取れない');
        G.player.pos.set(50.4, 0, 86);
        __step(); __step(65);
        for (let i = 0; i < 200 && !G.cine.active; i++) __step(1, { move: { x: .95, z: -.3 } });
        if (!G.cine.active) throw new Error('門を通れない ' + G.player.pos.toArray() + G.solo.top);
        window.__t0 = __dbg.clock;
      };
      window.__object = name => G.solo.root.getObjectByName(name);
      window.__check = () => {
        const e = G.boss.enemy;
        return !!e && e === E.list[0] && E.list.length === 1 && e.name === 'おもちゃ箱キング' &&
          e.weight === 50 && e.armor && !e.bar && !e.pose && !e.tag && !G.cine.active &&
          __object('king-wall').visible && __object('rug-door').visible &&
          [...document.querySelectorAll('#boss .bm')].map(m => Math.round(parseFloat(m.style.left))).join() === '67,33' && document.body.hasAttribute('data-boss');
      };
      window.__fight = (distance = 4, half = false, next = null) => {
        __enter();
        document.querySelector('#cine-skip').click();
        const e = G.boss.enemy;
        window.__origin = e.pos.clone();
        G.player.pos.set(e.pos.x - distance, 0, e.pos.z);
        if (half) e.data.stage = 1;   // 技がふえる段（ほえる・おもちゃの雨は solo-king.js）
        e.data.next = next;
        __tells.length = __hits.length = __shots.length = 0;
        return e;
      };
      window.__until = (fn, max = 600) => {
        for (let i = 0; i < max; i++) {
          if (fn()) return i;
          __step();
        }
        throw new Error('時間切れ ' + fn.toString() + ' ' + JSON.stringify(G.boss.enemy?.data));
      };
      // 予告と命中は実際に窓口が呼ばれた時刻を記録する。
      window.__tells = []; window.__hits = []; window.__shots = [];
      const { tell, area, strike, shot } = E;
      E.tell = (...args) => { __tells.push(__dbg.clock); return tell(...args); };
      E.area = (...args) => { const n = area(...args); __hits.push([__dbg.clock, n]); return n; };
      E.strike = (...args) => { const n = strike(...args); if (n) __hits.push([__dbg.clock, n]); return n; };
      E.shot = (...args) => { const s = shot(...args); __shots.push([__dbg.clock, s.grav, s.vel.y, s.pos.y]); return s; };
      window.__picture = (x, y, z, tx, ty, tz, fov = 53) => {
        const { renderer, scene, THREE } = G, c = new THREE.PerspectiveCamera(fov, 1.8, .1, 200);
        // 構図はキングの登場位置からの相対座標。
        c.position.set(-x, y, -z).add(__origin); c.lookAt(__origin.x - tx, ty, __origin.z - tz);
        const { width, height } = renderer.domElement;
        renderer.setSize(1296, 720, false);
        const info = renderer.info;
        info.autoReset = false; info.reset(); renderer.render(scene, c); info.autoReset = true;
        const { calls, triangles } = info.render;
        const image = renderer.domElement.toDataURL();
        renderer.setSize(width, height, false);
        return { image, calls, triangles };
      };
    });
    const skip = await ev(() => {
      const e = __fight(10);
      __dbg.cam(.7);
      let meshes = 0, triangles = 0;
      e.mesh.traverse(m => {
        if (!m.isMesh) return;
        meshes++;
        triangles += (m.geometry.index || m.geometry.attributes.position).count / 3;
      });
      const { min, max } = new PenGame.THREE.Box3().setFromObject(e.mesh);
      // 隠れている原型も含めた総数と、ボス戦で表示中の模様を区別する。
      const textures = new Set(), visible = new Set();
      PenGame.solo.root.traverse(m => {
        const t = m.material?.map || m.material?.uniforms?.tMap?.value;
        if (!t) return;
        textures.add(t);
        for (let o = m; o; o = o.parent) if (!o.visible) return;
        visible.add(t);
      });
      const eye = e.mesh.getObjectByName('face').localToWorld(new PenGame.THREE.Vector3(.67, .17, 1.51)).y;
      return { ok: __check(), meshes, triangles, eye, height: max.y - min.y, hp: e.hp, r: e.r, h: e.h,
        textures: textures.size, visibleTextures: visible.size };
    });
    ok(skip.ok && skip.hp === 1300 && skip.r === 2.4 && skip.h === 8 && Math.abs(skip.height - skip.h) < .02 &&
      skip.eye >= 5.4 && skip.eye < 5.8 && skip.meshes <= 40 && skip.triangles <= 8000,
      'スキップ・キングの大きさと部品（輪郭こみ）・棒・壁・門', skip);
    ok(skip.textures > 0 && skip.textures <= 19, '模様は非表示の原型を含めて全体で19枚まで', skip.textures);
    // 原画の3枠は王冠から接地面まで約302px。平行投影で同じ高さにそろえ、ゲーム内の形をそのまま撮る。
    const views = await ev(async () => {
      const { renderer, THREE: T, boss } = PenGame;
      const scene = new T.Scene(), model = boss.enemy.mesh.clone();
      scene.background = new T.Color(0x142a50);
      scene.add(model);
      const camera = new T.OrthographicCamera(-6,6,4.4,-4.4,.1,50);
      const size = renderer.getSize(new T.Vector2());
      const ref = new Image();
      ref.src = 'docs/solo-ref/boss-omochabako-king.jpg';
      await ref.decode();
      const sheet = document.createElement('canvas'), c = sheet.getContext('2d'), panels = {};
      sheet.width = 1800; sheet.height = 980;
      c.fillStyle = '#0c1d37'; c.fillRect(0,0,1800,980);
      c.textAlign = 'center'; c.font = 'bold 24px "M PLUS Rounded 1c", sans-serif';
      renderer.setSize(1200,880,false);
      function shoot(name, x, z) {
        camera.position.set(x,4,z); camera.lookAt(0,4,0);
        renderer.render(scene,camera);
        panels[name] = renderer.domElement.toDataURL();
      }
      // 原画の側面は手前の盾と腕、背面はふたを省いた図。通常装備の側面・背面も残す。
      shoot('equipped',16,0);
      shoot('rear',0,-16);
      const arm = model.getObjectByName('left'), shield = model.getObjectByName('shield');
      const columns = [['front','正面',312,0,16],['side','側面（手前の盾と腕を省略）',750,16,0],['back','背面（ふたを省略）',1151,0,-16]];
      columns.forEach(([name,label,center,x,z],i) => {
        arm.visible = shield.visible = name !== 'side';
        model.getObjectByName('lid').visible = name !== 'back';
        shoot(name,x,z);
        const left = i*600;
        c.fillStyle = '#142a50'; c.fillRect(left+4,47,592,440);
        const w = [418,352,379][i], sourceX = [94,559,962][i], k = 400/302;
        c.drawImage(ref,sourceX,216,w,313,left+300+(sourceX-center)*k,67-5*k,w*k,313*k);
        c.drawImage(renderer.domElement,left,533,600,440);
        c.fillStyle = '#ffda7d'; c.fillText('三面図　'+label,left+300,34);
        c.fillStyle = '#eff6ff'; c.fillText('ゲーム　'+label,left+300,519);
      });
      renderer.setSize(size.x,size.y,false);
      panels.compare = sheet.toDataURL();
      return panels;
    });
    for (const [name,url] of Object.entries(views)) save(name,url);
    if (process.argv.includes('views')) return;
    if (run('move')) {
    const walls = await ev(() => {
      const e = PenGame.boss.enemy, p = PenGame.player.pos;
      e.stun = 120;
      const distances = [];
      // 門の中央と、36枚全部のつなぎ目。歩き、さらにジャンプして押し続ける。
      for (let i = -1; i < 36; i++) {
        const a = i < 0 ? 0 : (i + .5) * Math.PI / 18;
        const move = { x: Math.cos(a), z: Math.sin(a) };
        p.set(71 + 10 * move.x, 0, 80 + 10 * move.z);
        __step(55, { move }); __step(100, { move, jump: true });
        distances.push(Math.hypot(p.x - 71, p.z - 80));
      }
      return [Math.min(...distances), Math.max(...distances)];
    });
    ok(walls[0] >= 13.49 && walls[1] <= 13.57, '門と全36か所で光の壁を跳び越せない', walls);

    const slams = await ev(() => ['hit', 'guard', 'dodge', 'jump', 'side'].map(action => {
      const G = PenGame, e = __fight(4, false, 'slam'), P = G.player;
      __until(() => e.data.phase === 'tell');
      const warn = __object('king-target').visible && e.data.move === 'slam';
      const x = e.mesh.getObjectByName('hammer').position.y;
      __step(30, { move: { x: 0, z: action === 'side' ? 1 : 0 } });
      const raised = e.mesh.getObjectByName('hammer').position.y > x + 1;
      for (let i = 1; i <= 30; i++) __step(1, { guard: action === 'guard', dodge: action === 'dodge' && i === 29,
        jump: action === 'jump' && i === 7, move: { x: 0, z: action === 'side' ? 1 : 0 } });
      const shock = __object('king-shock').visible && !__object('king-target').visible;
      const r = { action, warn, raised, shock, hp: P.hp, sta: P.sta, inv: P.iT, delay: __hits[0]?.[0] - __tells[0] };
      r.rest = __until(() => e.data.phase === 'walk') / 60;
      return r;
    }));
    // 直撃したときだけ本体が約0.1秒、当てた側も止める。
    ok(slams.every(a => a.warn && a.raised && a.shock && Math.abs(a.delay - 1) < .02 && Math.abs(a.rest - (a.action === 'hit' ? 1.6 : 1.5)) < .02) &&
      slams[0].hp === 86 && slams.slice(1).every(a => a.hp === 100) && slams[1].sta < 100 && slams[2].inv > 0,
      'ピコハンの予告、たたきつけ、すき。盾・回避の無敵・ジャンプ・横へ歩く', slams);

    const rush = await ev(() => ['hit', 'guard', 'side'].map(action => {
      const e = __fight(10, false, 'rush'), P = PenGame.player;
      __until(() => e.data.phase === 'tell');
      const warn = __object('king-line').visible && e.data.move === 'rush', angle = e.yaw;
      __step(60, { move: { x: 0, z: action === 'side' ? 1 : 0 } });
      const charge = e.data.phase === 'charge' && !__object('king-line').visible;
      let straight = true, wall = false, max = 0;
      for (let i = 0; i < 140 && e.data.phase === 'charge'; i++) {
        __step(1, { guard: action === 'guard' });
        if (e.yaw !== angle) straight = false;
        if (e.wall) wall = true;
        max = Math.max(max, Math.hypot(P.pos.x - 71, P.pos.z - 80));
      }
      return { warn, charge, straight, wall, max, rest: e.data.phase === (action === 'side' ? 'daze' : 'rest'), hp: P.hp, hits: __hits.length };
    }));
    ok(rush.every(r => r.warn && r.charge && r.straight && r.rest && r.max < 13.56) &&
      rush[2].wall && rush[0].hp === 88 && rush[0].hits === 1 && rush[1].hp === 100 && rush[2].hp === 100,
      '突進の予告と方向固定、命中、盾、横よけ、壁で止まる（よけられたら目を回す）', rush);
    const toss = await ev(() => {
      const G = PenGame, e = __fight(4, false, 'toss'), P = G.player;
      __until(() => e.data.phase === 'tell' && e.data.move === 'toss');
      const hp = P.hp, first = __tells.length;
      const targets = () => G.solo.root.children.flatMap(m => m.children.filter(t => t.name === 'toy-target' && t.visible));
      const marks = targets().length;
      __until(() => __dbg.foeShots.length > 0);
      __step(26);
      const view = __picture(11, 7, 8, 2, 5, 0, 56);
      let peak = 0, both = true;
      for (let i = 0; i < 300 && e.data.phase !== 'rest'; i++) {
        peak = Math.max(peak, __dbg.foeShots.length);
        both &&= targets().length >= __dbg.foeShots.length;
        __step();
      }
      return { ...view, hp: hp - P.hp, shots: __shots, marks, peak, both, left: targets().length,
        delay: __shots[0][0] - __tells[first - 1], tells: __tells.length - first + 1 };
    });
    save('toss', toss.image); delete toss.image;
    ok(toss.hp > 0 && toss.marks === 2 && toss.peak === 2 && toss.left === 0 && toss.both && toss.tells === 2 &&
      Math.abs(toss.delay - .8) < .02 && toss.shots.length === 4 && toss.shots.every(([,g,y,h]) => g > 0 && y > 0 && h > 3.8 && h < 4.5),
      'ばらまきの予告と赤い輪、山なり、命中、同時2個まで', toss);

    const jumps = await ev(() => ['hit','guard','dodge','jump','outside'].map(action => {
      const G = PenGame, e = __fight(5, false, 'jump'), P = G.player;
      // 光ったときにいた場所から横へ離れる。
      P.pos.set(e.pos.x-5,0,e.pos.z);
      __until(() => e.data.phase === 'tell');
      const ring = __object('king-target'), target = ring.position.clone(), start = __tells.at(-1);
      const warn = e.data.move === 'jump' && ring.visible && Math.hypot(target.x-P.pos.x,target.z-P.pos.z) < .01;
      const hp = P.hp, before = __hits.length;
      P.pos.x -= action === 'outside' ? 9 : 4;
      P.yaw = Math.PI/2;
      __step(36);
      const high = e.pos.y, spring = __object('king-spring').visible;
      const view = action === 'hit' ? __picture(17,7,13,4,6.7,0,54) : null;
      __until(() => e.data.phase === 'rest');
      const delay = __dbg.clock-start, wave = __object('king-shock');
      const fixed = Math.hypot(target.x-e.pos.x,target.z-e.pos.z) < .02 && e.pos.y < .01 &&
        !ring.visible && !__object('king-spring').visible && wave.visible && before === __hits.length;
      let y = 0, inv = 0, radius = 0;
      for (let i=0; i<24; i++) {
        __step(1,{guard:action==='guard',dodge:action==='dodge' && i===18,
          move:{x:action==='dodge' && i===18 ? 1 : 0,z:0}, jump:action==='jump' && i===1});
        if (i===9) radius = wave.scale.x;
        if (i===21) { y = P.pos.y; inv = P.iT; }
      }
      const sta = P.sta;
      const rest = (24+__until(() => e.data.phase === 'walk'))/60;
      return { action, warn, high, spring, delay, fixed, radius, y, inv, sta, rest, dmg:hp-P.hp,
        attempts:__hits.length-before, gone:!wave.visible, ...view };
    }));
    save('jump',jumps[0].image);
    for (const r of jumps) delete r.image;
    ok(jumps.every(r => r.warn && r.high > 4.9 && r.spring && Math.abs(r.delay-1)<.02 && r.fixed && r.gone &&
      Math.abs(r.radius-1.67)<.05 && Math.abs(r.rest-1.6)<.12 && r.attempts===(r.action==='outside'?0:1)) &&
      jumps[0].dmg===11 && jumps.slice(1).every(r=>!r.dmg) && jumps[1].sta<100 && jumps[2].inv>0 && jumps[3].y>1,
      'ばねジャンプは1秒予告、狙い固定。低い輪だけが命中、盾・回避・ジャンプ・範囲外、すき1.6秒',jumps);

    // 跳んでいる途中で倒しても、空中に残らず床まで落ちてくずれる（やけど・銃で起こる。Claude が足した）。
    const air = await ev(() => {
      const e = __fight(5, false, 'jump'), at = () => +e.mesh.getWorldPosition(new PenGame.THREE.Vector3()).y.toFixed(2);
      __until(() => { PenGame.player.hp = 100; return e.data.move === 'jump' && e.pos.y > 4.5; }, 1200);
      e.data.stage = 2; e.damage(1e5, PenGame.player);
      const from = at(), y = [];
      for (let i = 0; i < 3; i++) { __step(14); y.push(at()); }
      return { from, y, spring: __object('king-spring').visible };
    });
    ok(air.from > 4.5 && air.y[0] < air.from && Math.abs(air.y[2]) < .02 && !air.spring, 'ばねジャンプの途中で倒すと床まで落ちる', air);

    const spins = await ev(() => ['hit','guard','dodge','side','outside'].map(action => {
      const G = PenGame, e = __fight(), P = G.player;
      const yaw = e.yaw, a = yaw + (action==='side' ? -Math.PI/2 : Math.PI);
      P.pos.set(e.pos.x+3.5*Math.sin(a),0,e.pos.z+3.5*Math.cos(a));
      P.yaw = a-Math.PI;
      const wait = __until(() => e.data.phase === 'tell')/60;
      const ring = __object('king-target'), shield = e.mesh.getObjectByName('shield');
      const warn = e.data.move === 'spin' && ring.visible && ring.scale.x===4 && __tells.length===1;
      if (action==='outside') P.pos.set(e.pos.x+5*Math.sin(a),0,e.pos.z+5*Math.cos(a));
      const height = __object('king-head').position.y;
      __step(48);
      const delay = __dbg.clock-__tells[0], low = __object('king-head').position.y < height-.5 &&
        e.data.phase==='spin' && !ring.visible && !__hits.length;
      let angle = 0, inv = 0, far = 0, sta = P.sta;
      for (let i=0; i<60 && e.data.phase==='spin'; i++) {
        __step(1,{guard:action==='guard',dodge:action==='dodge' && i===4});
        angle = Math.max(angle,e.yaw-yaw);
        far = Math.max(far,shield.position.x);
        sta = Math.min(sta,P.sta);
        if (i===7) inv = P.iT;
      }
      const rest = __until(() => e.data.phase==='walk')/60;
      return { action, wait, warn, delay, low, angle, far, back:Math.abs(yaw-e.yaw)<.001, inv,
        attempts:__hits.length, sta, dmg:100-P.hp, rest };
    }));
    ok(spins.every(r=>r.wait===2 && r.warn && Math.abs(r.delay-.8)<.02 && r.low && r.angle>6 && r.angle<6.29 && r.back &&
      r.far>4.3 && r.attempts===(r.action==='outside'?0:1) && Math.abs(r.rest-1.2)<.02) &&
      spins[0].dmg===11 && spins[1].sta<100 && spins[2].inv>0 && spins[3].dmg===11 &&
      !spins[1].dmg && !spins[2].dmg && !spins[4].dmg,
      '盾でぐるぐるは横・後ろに2秒、0.8秒予告、1回転して1度だけ命中、盾・回避・範囲外、すき1.2秒',spins);

    // 同じ背中に何度も回り込んでも、3回目にはこちらへ向き直って別の技を出す。
    const counters = await ev(() => {
      const e = __fight(), p = PenGame.player.pos, moves = [];
      for (let i = 0; i < 3; i++) {
        p.set(e.pos.x - 3.5*Math.sin(e.yaw), 0, e.pos.z - 3.5*Math.cos(e.yaw));
        __until(() => e.data.phase === 'tell');
        moves.push(e.data.move);
        if (i < 2) __until(() => e.data.phase === 'walk');
      }
      return moves;
    });
    ok(counters[0] === 'spin' && counters[1] === 'spin' && counters[2] !== 'spin', '背後から誘っても盾の回転は連続2回まで', counters);

    const triple = await ev(() => {
      const G = PenGame, e = __fight(4, true, 'triple'), core = __object('king-core');
      const damage = () => { const hp = e.hp; e.damage(5, G.player); return hp - e.hp; };
      const before = damage();
      __until(() => core.visible);
      const p = G.player.pos, previous = p.clone();
      const hitFrom = a => {
        p.set(e.pos.x + 4*Math.sin(e.yaw+a),0,e.pos.z + 4*Math.cos(e.yaw+a));
        return damage();
      };
      const during = hitFrom(0), side = hitFrom(Math.PI/2), back = hitFrom(Math.PI);
      p.copy(previous);
      const face = !__object('face').visible && __object('sweat').visible && __object('closed').visible;
      const at = e.pos.clone(), hammer = __object('hammer').position.y;
      __step(20);
      const view = __picture(11.1, 6.1, 8, 1.6, 4.1, 0, 63);
      const duration = (20 + __until(() => !core.visible)) / 60;
      return { ...view, before, during, side, back, face, normal:__object('face').visible && !__object('sweat').visible, after: hitFrom(0), duration, hammer, moved: at.distanceTo(e.pos),
        times: __hits.map(([t], i) => t - __tells[i]), tells: __tells.length, damage: 100 - G.player.hp };
    });
    save('core', triple.image); delete triple.image;
    ok(triple.tells === 3 && triple.times.length === 3 && triple.times.every(t => Math.abs(t - .8*.92) < .02) &&
      triple.damage > 0 && triple.hammer < 1.8 && triple.moved < .01 && triple.before === 5 && triple.during === 10 &&
      triple.side === 5 && triple.back === 5 && triple.face && triple.normal && triple.after === 5 && Math.abs(triple.duration - 4) < .02, '3連打は毎回予告、3回目だけ4秒止まり正面だけ2倍、横と背中は等倍', triple);

    const draws = [toss, jumps[0], triple].map(v => [v.calls, v.triangles]);
    ok(draws.every(([n,t]) => n > 0 && n <= 450 && t > 0 && t <= 150000),
      'ばらまき中・ばねジャンプ中・弱点が出ている間の描画（壁・ペンペン・影こみ）', draws);

    // 片手剣の通常攻撃を絶えず入力したときの基準値。動かない相手、弱点なし。
    const sword = await ev(() => {
      const G = PenGame, e = __fight(3.7);
      G.player.setWeapon('iron_sword', true);
      e.stun = 300; e.data.stage = 2;
      const t = __dbg.clock;
      let hits = 0;
      for (let i = 0; i < 60 * 240 && e.alive; i++) {
        const hp = e.hp;
        __dbg.step(1, { attack: true, move: { x: 1, z: 0 } });
        if (e.hp < hp) hits++;
        if (i % 6 === 0) __dbg.fx(.1);
      }
      return { time: +(__dbg.clock - t).toFixed(2), hits, hp: e.hp };
    });
    ok(sword.hits > 0 && sword.hp === 0 && sword.time >= 57 && sword.time <= 67, '片手剣で足もとを叩き続けて倒す秒数（移動・反撃・弱点なし）', sword);

    }
    if (!run('story')) { ok(!errors.length, 'エラーなし', errors); return; }
    // ムービー、HUD、倒した後の時間は本体の試合の時計で見る。
    const length = await ev(() => {
      __enter();
      __dbg.freeze(false);
      return PenGame.cine.left;
    });
    ok(length >= 4 && length <= 6, '紹介ムービーの長さ', length);
    await wait(() => {
      const title = document.querySelector('#cine-t');
      if (!PenGame.cine.active || PenGame.cine.left > 2.35 || !title.classList.contains('on')) return false;
      __dbg.freeze(true);
      for (const a of title.getAnimations()) { a.pause(); a.currentTime = 1000; }
      return true;
    });
    ok(await ev(() => document.querySelector('#cine-t b').textContent === 'おもちゃ箱キング' &&
      !PenGame.boss.enemy && !__object('king-wall').visible && !__object('rug-door').visible), '紹介の名前、棒と壁はまだない');
    await page.screenshot({ path: out + 'cine.png' });
    await ev(() => __dbg.freeze(false));
    await wait(() => {
      if (PenGame.cine.active || __dbg.clock < __t0 + 6.2) return false;
      __dbg.freeze(true); return true;
    });
    ok(await ev(() => __check()), '最後まで見ても同じキング、棒、光の壁');
    // 見上げるのはボスにロックしている間だけ（2026-12-19 作者。Claude がテストを合わせた）：ロックして、止めたままカメラだけ 1.6 秒進める
    await ev(() => { __dbg.setLock(PenGame.boss.enemy); __dbg.camTick(96); });
    const framing = await ev(() => {
      const G = PenGame, e = G.boss.enemy, c = G.camera;
      c.updateMatrixWorld();
      const eye = e.mesh.getObjectByName('face').localToWorld(new G.THREE.Vector3(.67, .17, 1.51)).project(c);
      const feet = G.player.pos.clone().project(c);
      return { eye: [eye.x, eye.y], feet: [feet.x, feet.y] };
    });
    ok(framing.eye[1] < .55 && framing.eye[1] > framing.feet[1] && framing.feet[1] > -.62 &&
      Math.abs(framing.eye[0]) < 1 && Math.abs(framing.feet[0]) < 1, 'ロックすると見上げるカメラにキングの顔とペンペンの足が入る', framing);
    await page.screenshot({ path: out + 'fight.png' });
    await ev(() => __dbg.setLock(null));
    const dead = await ev(() => {
      const G = PenGame, e = G.boss.enemy;
      e.data.stage = 2; e.damage(1e5, G.player);
      window.__dead = __dbg.clock;
      __dbg.freeze(false);
      return !e.alive && !!e.mesh.parent && __object('king-wall').visible;
    });
    ok(dead, '倒れ始めはまだ壁がある');
    await wait(() => {
      if (__dbg.clock - __dead < 4.72) return false;   // たおした時のムービー（4.6秒）が終わってから
      __dbg.freeze(true); return true;
    });
    const end = await ev(() => {
      const G = PenGame;
      const gone = !G.boss.enemy && !document.body.hasAttribute('data-boss') && !__object('king-wall').visible &&
        !__object('rug-door').visible && !G.enemy.list.length;
      for (let i = 0; i < 96; i++) __step(1, { move: { x: -.95, z: .3 }, dash: true });
      const x = G.player.pos.x;
      __dbg.freeze(false);
      return { gone, x, top: G.solo.top };
    });
    ok(end.gone && end.x < 50.5 && end.top === 'クリア！', '棒と壁が消えて門を出られる', end);
    // ごほうび：レジェンドの冷凍アイテムと、箱が広がるカード（開いている間は時間が止まる）
    await wait(() => __dbg.COOL.open); const gift = await ev(() => { const C = __dbg.COOL, r = []; for (let i = 0; i < 4 && C.open; i++) { r.push(C.st.view); C.close(); } const S = __dbg.save.ice; return { r, size: S.size, legend: Object.keys(S.own).filter(id => C.ITEMS[id].r === 3).length }; });
    ok(gift.r.sort().join() === 'get,grow' && gift.size === 2 && gift.legend === 1, 'レジェンドが1つ出て、箱が5×5に広がる', gift);
    await wait(() => __dbg.gs === 'sres');
    ok(await ev(() => !PenGame.solo.running && document.querySelector('#solo-go') &&
      document.querySelector('#msg')?.textContent === 'おもちゃ箱キングを たおした！'), 'ひとりでのカードにクリア結果');
    // 何もしないで戦い続けた場合も、壁の内側で次の攻撃に移り、倒れたら通常の結果へ。
    const lost = await ev(() => {
      __dbg.freeze(true);
      const G = PenGame, e = __fight(10), moves = [];
      let max = 0;
      for (let i = 0; i < 60 * 90 && G.player.alive; i++) {
        const prev = e.data.phase;
        __step();
        if (prev === 'walk' && e.data.phase === 'tell') moves.push(e.data.move);
        max = Math.max(max, Math.hypot(G.player.pos.x - 71, G.player.pos.z - 80));
      }
      __dbg.freeze(false);
      return { dead: !G.player.alive, max, moves };
    });
    ok(lost.dead && lost.max < 14 && lost.moves.length >= 3 && !lost.moves.includes('triple') &&
      !lost.moves.some((m, i, a) => i >= 2 && m === a[i-1] && m === a[i-2]), '壁ぎわの連戦、同じ技は2回まで', lost);
    if (lost.dead) {
      await wait(() => __dbg.SHOP.open); await ev(() => document.querySelector('#d-end').click());   // 倒れたときの えらぶ画面（solo-down.js）
      await wait(() => __dbg.gs === 'sres');
      ok(await ev(() => !PenGame.solo.running && !PenGame.boss.enemy && !PenGame.enemy.list.length &&
        document.querySelector('#solo-go') && document.querySelector('#msg')?.textContent === 'たおれてしまった…'),
        'ペンペンが倒れて「ここで おわる」を選ぶと結果へ', await ev(() => [PenGame.solo.running, !!PenGame.boss.enemy, PenGame.enemy.list.length, !!document.querySelector('#solo-go'), document.querySelector('#msg')?.textContent]));
    }
    ok(!errors.length, '最後までエラーなし', errors);
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
