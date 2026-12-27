// 仕事6d1。列車とリフトはゲームと同じく毎コマ、移動した後に回の update を呼ぶ。
const room = require('./solo-room.js');
const fs = require('fs');

room(async (page,ok) => {
  await page.evaluate(require('./solo-bed.js'));
  await page.evaluate(() => {
    const G = PenGame, heal = G.heal;
    window.__heals = [];
    G.heal = n => { __heals.push(n); return heal(n); };
    window.__part = name => G.solo.root.getObjectByName(name);
    window.__begin = (...args) => {
      const P = __start(...args);
      __heals.length = 0;
      G.enemy.clear();
      return P;
    };
    window.__tick = (n,x=0,z=0,jump=false) => __dbg.step(n,{move:{x,z},jump},true);
  });
  const train = await page.evaluate(() => {
    const G = PenGame, P = __begin(13,25.7), p = P.pos;
    const cars = G.col.list.filter(c => c.mv && c.ledge && c.h===3);
    const walls = G.col.list.filter(c => !c.mv && c.h>.36 && c.lo<3 && c.k!==2);
    // 投影した長さで重なりを調べ、角から向こうの辺までの最短距離を両方向から測る。
    function gap(a,b) {
      const dx = b.cx-a.cx, dz = b.cz-a.cz;
      const x = Math.abs(dx*a.c-dz*a.s), z = Math.abs(dx*a.s+dz*a.c);
      const c = Math.abs(a.c*b.c+a.s*b.s), s = Math.abs(a.s*b.c-a.c*b.s);
      return Math.max(x-a.hw-c*b.hw-s*b.hd,z-a.hd-s*b.hw-c*b.hd);
    }
    function corners(a,b) {
      let d = Infinity;
      for (const u of [-a.hw,a.hw]) for (const v of [-a.hd,a.hd]) {
        const x = a.cx+u*a.c+v*a.s-b.cx, z = a.cz-u*a.s+v*a.c-b.cz;
        d = Math.min(d,Math.hypot(Math.max(0,Math.abs(x*b.c-z*b.s)-b.hw),Math.max(0,Math.abs(x*b.s+z*b.c)-b.hd)));
      }
      return d;
    }
    let climbed = false;
    for (let i=0; i<90; i++) {
      __tick(1,0,1,!i);
      if (P.clb) climbed = true;
      if (climbed && !P.clb) break;
    }
    // よじ登りの次のコマで、足もとの当たりが屋根に切り替わる。
    __tick(1);
    const roof = P.gc;
    const start = p.toArray(), gates = [0,3,2].map(k => __part('barrier-'+k));
    const transitions = gates.map(() => []), mistimed = [];
    const crossings = [[42,46],[23,66],[4,46]];
    let min=Infinity, closest, lost=0, peak=0, distance=0;
    for (let i=0; i<2800; i++) {
      const a = cars[0], x = a.cx, z = a.cz;
      __tick(1,0,0,i===60);
      distance += Math.hypot(a.cx-x,a.cz-z);
      peak = Math.max(peak,p.y);
      if (p.y<2.99 || (P.ground && P.gc!==roof)) lost++;
      for (const b of walls) {
        if (b.x0>a.x1+2 || b.x1<a.x0-2 || b.z0>a.z1+2 || b.z1<a.z0-2) continue;
        const d = Math.max(gap(a,b),gap(b,a))<=0 ? 0 : Math.min(corners(a,b),corners(b,a));
        if (d<min) { min=d; closest=[a.cx,a.cz,b.cx,b.cz]; }
      }
      gates.forEach((arm,j) => {
        const angle = arm.rotation.x;
        const [cx,cz] = crossings[j];
        if (angle!==0 && cars.some(c => Math.hypot(cx-c.cx,cz-c.cz)<2.2)) mistimed.push([i,j]);
        const state = angle===0 ? '下' : angle< -1.57 ? '上' : '';
        if (state && transitions[j].at(-1)!==state) transitions[j].push(state);
      });
    }
    return { cars:cars.length, riding:cars.includes(roof), distance,min,closest,climbed,lost,peak,start,end:p.toArray(),mistimed,transitions };
  });
  ok(train.cars===3 && Math.abs(train.distance-140)<.1 && train.min>=1,'列車1周と地形の最小すき間',train);
  ok(train.climbed && train.riding && !train.lost && train.peak>4.5 && Math.hypot(...train.start.map((a,i)=>a-train.end[i]))<.1,
    '走る客車によじ登り、屋根で跳んでも1周落ちない',train);
  ok(!train.mistimed.length && train.transitions.every(t => t.join('')==='上下上'),
    '東・南・西で通過中は遮断機が下り、通過後に戻る',train.transitions);

  const crossings = await page.evaluate(() => {
    const P = __begin(25,28.9), hp = P.hp;
    __tick(490);
    const pushed = P.pos.toArray(), safe = P.hp===hp;
    const Q = __begin(46,46);
    __tick(570);
    const down = __part('barrier-0').rotation.x;
    __tick(22,-1);
    return { pushed,safe,down,cross:Q.pos.toArray() };
  });
  ok(crossings.safe && Math.abs(crossings.pushed[2]-28)>=1.69,'ぶつかっても傷を受けず線路から出る',crossings);
  ok(crossings.down===0 && crossings.cross[0]<44.5,'下りた遮断機を通り抜ける',crossings);

  const station = await page.evaluate(() => {
    const P = __begin(13,23.9,3.5);
    __tick(1,0,1,true); __tick(44,0,1); __tick(8);
    const ride = P.pos.toArray();
    for (let i=0; i<2800; i++) {
      if (P.pos.x<6 && P.pos.z<40 && P.pos.z>39) break;
      __tick(1);
    }
    const before = P.pos.toArray();
    __tick(1,-1,0,true); __tick(29,-1); __tick(35);
    const land = P.pos.toArray(), rewards = __heals.slice();
    const Q = __begin(2.4,38.5);
    __tick(1,-1,0,true); __tick(80,-1);
    return { ride,before,land,rewards,floor:Q.pos.toArray() };
  });
  ok(station.ride[1]===3 && station.before[1]===3 && station.land[1]===4.4 && station.rewards.join()==='30' &&
    station.floor[1]===0 && station.floor[0]>1.99,'留置車から列車、ホーム、宝箱へ。床からは届かない',station);

  const bed = await page.evaluate(() => {
    const G = PenGame, P = __begin(58.2,16);
    __tick(280);
    const top = P.pos.toArray();
    __tick(385);
    const low = P.pos.toArray();
    __tick(355); __tick(35,1);
    const side = P.pos.toArray(), enemy = G.enemy.list.map(e => e.name), hint = G.solo.top;
    const Q = __begin(76.7,3.5,10);
    __clearBed();
    __tick(1,1,0,true);
    let max=0;
    for (let i=0; i<115; i++) {
      __tick(1,+(Q.pos.x<87.5)); max=Math.max(max,Q.pos.y);
    }
    const shelf = Q.pos.toArray();
    if (Q.pos.y===14) __walk(87.5,1.7);
    const rewards = __heals.slice();
    const R = __begin(85,3.5,10.6);
    __tick(1,1,0,true); __tick(60,1);
    return { top,low,side,enemy,hint,shelf,rewards,max,normal:R.pos.toArray() };
  });
  ok(bed.top[1]===11 && bed.low[1]<.2 && bed.side[0]>60 && !bed.enemy.includes('ゼンマイ歯車ペンギン') &&
    bed.hint==='この先 てきの すみか','リフトで往復して側板を渡る。見はりの代わりに予告が出る',bed);
  ok(bed.max>14.5 && bed.shelf[1]===14 && bed.rewards.join()==='30' && bed.normal[1]<11,
    'トランポリンから棚と宝箱へ。枕から跳んでも届かない',bed);

  {
    const result = await page.evaluate(() => {
      const G = PenGame, z = 2, x = -10.5;
      const P = __begin(x-1.2,z), p = P.pos;
      __tick(2);
      const foes = G.enemy.list.map(e=>[e.name,e.pos.toArray()]);
      G.enemy.clear();
      const ceiling = G.col.ceilAt(x+.5,z,0);
      function through(dir) {
        let crawl=0, standing=0;
        for (let i=0;i<100;i++) {
          __tick(1,dir);
          if (P.crawl) crawl++;
          else if (p.x>x+.05 && p.x<x+.95) standing++;
          if (dir>0 ? p.x>x+1.65 : p.x<x-.8) break;
        }
        return { x:p.x,crawl,standing };
      }
      const enter = through(1), path = [[-7,2],[.5,2]];
      for (const q of path) __walk(...q);
      const top=G.solo.top;
      for (const q of path.reverse()) __walk(...q);
      __walk(x+1.7,z);
      const exit = through(-1);
      return { foes,ceiling,enter,exit,top,heals:__heals.slice() };
    });
    ok(result.foes.length===2 && result.ceiling===1.2 && [result.enter,result.exit].every(a => a.crawl && !a.standing) &&
      result.heals.join()==='30' && result.top.includes('たからばこ'),'机の下をほふくで往復・見はりと回復',result);
  }
  // ベッドの下（2026-12-27 作り直し）：南の面から立ったまま入る・宝箱は入口から見えない・うしろのすき間には入れない
  const under = await page.evaluate(() => {
    const G = PenGame, V = G.THREE.Vector3, P = __begin(67,24), p = P.pos;
    __tick(2);
    const foes = G.enemy.list.map(e=>e.name);
    G.enemy.clear();
    let crawl = 0, seen = 0;
    const chest = new V(72.6,.6,7.4);
    for (let x=62.6; x<71.4; x+=.4) for (const z of [20.6,22,24]) for (const y of [1.2,2.6]) {
      const o = new V(x,y,z), d = chest.clone().sub(o), L = d.length();
      if (G.col.segHit(o,d.divideScalar(L),L)>L-1.2) seen++;
    }
    const walk = (x,z) => { for (let i=0; i<300 && Math.hypot(x-p.x,z-p.z)>.2; i++) { const l = Math.hypot(x-p.x,z-p.z); __tick(1,(x-p.x)/l,(z-p.z)/l); if (P.crawl) crawl++; } };
    walk(66,17);
    const ceiling = G.col.ceilAt(p.x,p.z,0);
    walk(65,8.5); walk(71.2,8);
    const top = G.solo.top, in_ = p.toArray();
    walk(65,8.5); walk(66,17); walk(67,24);
    const out = p.toArray(), heals = __heals.slice();
    // すき間：北の壁との間・タンスとの間へ歩き続ける。上から落ちる所もない。
    const gaps = [[58.8,-13.5,1,0],[71.5,21.2,1,0]].map(([x,z,dx,dz]) => { __begin(x,z); for (let i=0; i<90; i++) __tick(1,dx,dz); return +G.player.pos.x.toFixed(1); });
    const holes = [];
    for (let x=61; x<90; x+=.5) for (const z of [-13.5,20.5,21.5]) if (x>72.7 || z<0) if (G.col.groundAt(x,z,30)<5.9) holes.push([x,z]);
    for (let z=-13.5; z<20; z+=.5) if (G.col.groundAt(89.5,z,30)<9.9) holes.push([89.5,z]);
    return { foes,ceiling,seen,crawl,top,in_,out,heals,max:P.max,gaps,holes };
  });
  ok(under.foes.length===2 && under.ceiling>5.5 && !under.seen && !under.crawl && under.heals.join()===String(under.max) && under.top.includes('ひみつ') && under.out[2]>23,
    'ベッドの下：表から立ったまま入って出る・入口から宝箱は見えない・見はりと全回復',under);
  ok(under.gaps[0]<60 && under.gaps[1]<72.3 && !under.holes.length,'ベッドのうしろとタンスの間のすき間には入れない',[under.gaps,under.holes]);
  const bypass = await page.evaluate(() => {
    const G = PenGame, reached = [];
    // 側板、足もと、枕、棚、跳ね台から南のタンスへ。階段の折り返しは高さ13m。
    for (const [x,z,y] of [[60.5,19,11],[68.2,19,10],[71,19,10],[83,19,10.35],[87.5,9,14],[88.5,19,14],[80,3.5,10.39]]) {
      const P = __begin(x,z,y);
      for (const dash of [false,true]) for (const dodge of [-1,4,20,36]) {
        P.pos.set(x,y,z); P.vy = 0; P.ground = true; P.dodgeCd = 0;
        G.enemy.clear();
        for (let i=0; i<130; i++) {
          const dx = 70.8-P.pos.x, dz = Math.max(0,43-P.pos.z), d = Math.hypot(dx,dz)||1;
          __dbg.step(1,{move:{x:dx/d,z:dz/d},jump:i===4 && y!==10.39,dash,dodge:i===dodge},true);
          if (!P.ground || P.pos.z<22) continue;
          if (P.pos.y>=13 || P.pos.z>=59) reached.push(P.pos.toArray());
          break;
        }
      }
    }
    return reached;
  });
  ok(!bypass.length,'ベッドから跳ねてもダッシュや回避でもタンスの上段・天板・闘技場に着地しない',bypass);

  const restart = await page.evaluate(() => {
    const G = PenGame;
    function state() {
      __start(-8,2); __tick(2);
      return [__part('train-0').position.toArray(),__part('bed-lift').position.y,
        ...['base','under','bed','track'].map(name => __part(name+'-lid').rotation.z),
        G.enemy.list.filter(e => e.data.room).length,G.col.list.length];
    }
    const before = state();
    G.enemy.clear(); __walk(.5,2);
    const open = __part('base-lid').rotation.z;
    return { before,open,after:state() };
  });
  ok(restart.open>1 && restart.before[6]===2 && JSON.stringify(restart.before)===JSON.stringify(restart.after),
    'やめて始め直すと列車・リフト・宝箱・見はり・当たりが元どおり',restart);

  await page.evaluate(require('./solo-climb.js'));
  const costs = await page.evaluate(() => {
    const G = PenGame, { renderer,scene,camera,THREE } = G, info = renderer.info;
    const above = new THREE.OrthographicCamera(-70,70,59,-59,.1,180);
    above.position.set(22,70,43); above.up.set(0,0,-1); above.lookAt(22,0,43);
    function cost(cam) {
      info.autoReset = false; info.reset(); renderer.render(scene,cam); info.autoReset = true;
      return [info.render.calls,info.render.triangles];
    }
    return [['南の踏切',23,70,0],['駅',.6,39.9,4.4],['枕元',87.5,5,14],
      ['本棚③',-39,65,43],['基地',-6,2,0],['ベッド下',65,9,0],['中央',8,47,0]].map(([name,x,z,y]) => {
      const P = __start(-26,63,30);
      P.pos.set(11,0,62); __tick(2);
      P.pos.set(x,y,z); __tick(3);
      if (y===43) __clearSummit(3);
      __tick(10); __dbg.fx(2);
      const views = [];
      for (let i=0; i<8; i++) {
        __dbg.setCamYaw(i*Math.PI/4); __dbg.camTick(90);
        views.push(cost(camera));
      }
      return {name,above:cost(above),views};
    });
  });
  for (const v of costs) ok(v.above[0]<=444 && [v.above,...v.views].every(([c,t]) => c>0 && c<=450 && t>0 && t<=150000),
    v.name+' 真上とゲームのカメラ8方向（影込み）',v);

  for (const [name,spawn,from,to,frames=3] of [
    ['train',[24.7,70],[20.5,2.05,73.8],[24,1.85,66],1476],
    ['station',[.6,40,4.4],[1.2,6.6,35.7],[4,2.6,40.5],2378],
    ['bed',[62,15,10],[46,24,23],[72,8,6],232],
    ['base',[-8,2],[-9,3,3],[-1,1.5,1]],
    ['under',[66,24],[65,2.6,31],[68,2.2,18]],
    ['map',[8,47]],
  ]) {
    const image = await page.evaluate(({spawn,from,to,frames}) => {
      const G = PenGame, {renderer,scene,THREE} = G;
      __start(...spawn);
      if (frames>10) G.enemy.clear();
      __tick(frames); __dbg.camTick(2); __dbg.fx(2);
      const canvas = renderer.domElement, {width,height} = canvas, fog = scene.fog;
      const cam = from ? new THREE.PerspectiveCamera(56,2,.08,220) :
        new THREE.OrthographicCamera(-70,70,59,-59,.1,180);
      if (from) {
        cam.position.set(...from); cam.lookAt(...to);
      } else {
        scene.fog = null;
        cam.position.set(22,70,43); cam.up.set(0,0,-1); cam.lookAt(22,0,43);
      }
      renderer.setSize(1400,from ? 700 : 1180,false);
      renderer.render(scene,cam);
      const url = canvas.toDataURL();
      renderer.setSize(width,height,false); scene.fog = fog;
      return url;
    },{spawn,from,to,frames});
    fs.writeFileSync(__dirname+'/out/solo-d1-'+name+'.png',Buffer.from(image.split(',')[1],'base64'));
  }
}).catch(err => { console.error(err); process.exitCode = 1; });
