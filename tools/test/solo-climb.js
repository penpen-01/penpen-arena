// 仕事6c。敵との戦いだけを省き、1コマごとの移動入力で登る。通し歩きは solo-map.js と共用。
const room = require('./solo-room.js');
const fs = require('fs');

function paths() {
  window.__climb = () => {
    const G = PenGame, P = G.player, p = P.pos, start = G.clock;
    const levels = [], times = [], ladders = [], checkpoints = [], flights = [];
    let last = start, crawl = 0, ledges = 0, bounce = false, chest = false;
    function record(h) {
      if (!P.ground || Math.abs(p.y-h)>.01) throw Error('着地できない '+h+'m '+p.toArray());
      levels.push(+p.y.toFixed(2));
      times.push(+(G.clock-last).toFixed(2)); last = G.clock;
      checkpoints.push(G.solo.root.getObjectByName('shelf-retry').position.y);
    }
    function go(x,z,mode) {
      let air = false;
      for (let i = 0; i < 300; i++) {
        const dx = x-p.x, dz = z-p.z, d = Math.hypot(dx,dz);
        if (d<.1 && !P.lad && !P.clb && P.ground) return;
        const u = d<.1 ? 0 : dx/d, v = d<.1 ? 0 : dz/d;
        const jump = mode==='jump' && P.ground && !air;
        const prev = P.clb;
        __step(1,u,v,jump);
        if (G.enemy.list.length) G.enemy.clear();
        if (!P.ground) air = true;
        if (P.crawl) crawl++;
        if (P.lad && !ladders.includes(P.lad.c.h)) ladders.push(P.lad.c.h);
        if (P.clb && !prev && !P.clb.ld && !P.clb.rev) ledges++;
        if (P.vy>14) bounce = true;
      }
      throw Error('進めない '+[x,z,mode]+' 現在 '+p.toArray()+' 段 '+levels+' はしご '+ladders);
    }
    go(-35.4,76.1);
    go(-35.4,67.82); go(-35.4,65.6,'jump'); go(-35.4,61.8,'jump');
    record(7);
    go(-35.4,53.5); go(-36.1,53.5);
    chest = G.solo.top.includes('たからばこ') && G.solo.root.getObjectByName('shelf-lid').rotation.z>1;
    go(-34.5,50); go(-34.5,47,'jump'); go(-34.5,44,'jump'); go(-34.5,40,'jump');
    record(14.2);
    go(-30.5,40); go(-30.5,45.1); flights.push(p.y);
    go(-30.5,50.1,'jump'); flights.push(p.y);
    go(-30.5,53.6,'jump'); flights.push(p.y);
    go(-33.4,53.6,'jump');
    record(21.4);
    go(-35,50);
    for (let i = 0; i < 60 && !bounce; i++) {
      __step(1,0,-1);
      if (P.vy>14) bounce = true;
    }
    go(-28,47);
    record(26);
    go(-28,53.3);
    for (const z of [54.6,56,57.4]) go(-28,z,'jump');
    go(-29.8,59);
    record(30);
    go(-30,61.7,'jump'); go(-30,64.7,'jump'); go(-34,65,'jump');
    record(35.8);
    go(-39,65);
    // 鍵まで歩いているうちに伸びきるので、上の段に着いた直後の長さも記録する。
    const unfolding = G.solo.root.getObjectByName('shelf-retry').scale.y;
    go(-39,68);
    record(43);
    return { levels, times, checkpoints, unfolding, crawl, ledges, ladders, flights, bounce, chest, time:+(G.clock-start).toFixed(2) };
  };
}
module.exports = paths;

if (require.main === module) room(async (page,ok) => {
  await page.evaluate(paths);
  const climb = await page.evaluate(() => {
    __start(-30,76.1);
    PenGame.enemy.clear();
    const heal = PenGame.heal, amounts = [];
    PenGame.heal = n => { amounts.push(n); return heal(n); };
    try {
      const result = __climb();
      return { ...result,amounts,key:PenGame.solo.top };
    } finally { PenGame.heal = heal; }
  });
  ok(climb.levels.join()==='7,14.2,21.4,26,30,35.8,43' && climb.crawl>60 && climb.chest && climb.ledges===2 &&
    climb.ladders.join()==='17,43' && climb.flights.map(h => +h.toFixed(2)).join()==='17,18.47,19.93' && climb.bounce && climb.key==='かぎ 1/1' &&
    climb.amounts.join()==='30', '本棚を床から鍵まで登る（各段と合計の秒数）',climb);
  ok(climb.checkpoints.every((h,i) => Math.abs(h-climb.levels[i])<.01), '到達した段まで戻りのはしごが延びる',climb.checkpoints);
  const retry = await page.evaluate(() => {
    const G = PenGame, P = G.player, rope = G.solo.root.getObjectByName('shelf-retry');
    __walk(-39,69.4);
    for (let i=0; i<1150 && P.pos.y>0; i++) __step(1,1);
    const ground = P.pos.y, t = G.clock;
    __walk(-39,69.4);
    return {ground,top:P.pos.y,time:+(G.clock-t).toFixed(2),length:rope.scale.y};
  });
  ok(retry.ground===0 && retry.top===43 && climb.unfolding>0 && climb.unfolding<43 && retry.length===43 && retry.time<climb.time,'戻りのはしごで登り直す方が速い',retry);

  const west = await page.evaluate(() => {
    const G = PenGame, P = __start(-15,1,12), t = G.clock;
    let low = Infinity;
    const step = __step;
    window.__step = (...args) => {
      step(...args);
      low = Math.min(low,P.pos.y);
    };
    try {
      const stages = [];
      for (const [x,z] of [[-15,3.5],[-42,3.5],[-42,14],[-42,30],[-28,30],[-28,41]]) {
        __walk(x,z,true);
        stages.push(P.pos.y);
      }
      return { stages, low, time:+(G.clock-t).toFixed(2) };
    } finally { window.__step = step; }
  });
  ok(west.stages.join()==='12,12,17,22,24,26' && west.low===12,'机から西の道で床に降りず踊り場へ',west);

  const guards = await page.evaluate(() => {
    const G = PenGame, P = __start(-24,0);
    G.enemy.clear();
    __walk(-29,0);
    const cubby = P.pos.y;
    __walk(-25,0);
    const down = P.pos.y;
    __start(-26,49,26);
    __step(1);
    const high = G.enemy.list.filter(e => e.pos.x<0 && e.pos.y>=7);
    const positions = high.map(e => [e.name,+e.pos.y.toFixed(1)]);
    const active = G.enemy.list.filter(e => !e.data.asleep).length;
    for (const e of high) e.damage(1000);
    __step(6,0,1);
    for (let i=0; i<180; i++) __step(1);
    return {cubby,down,positions,active,again:G.enemy.list.some(e => e.alive && e.pos.x<0 && e.pos.y>=7)};
  });
  ok(guards.cubby===12 && guards.down===0,'カラーボックスのはしごを床から往復',guards);
  ok(guards.positions.map(p => p[1]).sort((a,b)=>a-b).join()==='7,21.4,22,26,26,26' &&
    guards.active<=10 && !guards.again,'本棚・踊り場・飾り棚の6体は一度だけ出現、同時に動く敵は10体まで',guards);

  const aim = await page.evaluate(() => {
    const G = PenGame;
    __start(-30.5,54,20);
    const gun = G.enemy.list.find(e => e.name==='けしごむ砲兵' && e.pos.x<-32);
    for (let i=0; i<120; i++) {
      __step(1);
      if (gun?.data.wind>0) return true;
    }
    return false;
  });
  ok(aim,'3冊目の上にいると砲兵がねらう');

  const ride = await page.evaluate(() => {
    const G = PenGame, P = __start(13,54.5,20,true), p = P.pos;
    G.enemy.clear();
    const mesh = G.solo.root.getObjectByName('high-lift');
    const cols = G.col.list, moving = cols.filter(c => c.mv), floor = moving.find(c => c.hw===1.5 && c.hd===1.5);
    const obstacles = cols.filter(c => !c.mv && c.k!==2 && c.h>9 && c.x1>=-25 && c.x0<=13 && c.z1>=52 && c.z0<=66);
    const rows = [];
    let start = G.clock;
    for (const sign of [-1,1]) {
      const initial = sign<0 ? 10.2 : -22.2, dest = sign<0 ? -22.2 : 10.2;
      __walk(initial,mesh.position.z);
      let air = 0, drift = 0, touch = 0, minGap = Infinity, jumped = false, depart;
      for (let i=0; i<1100; i++) {
        const jump = i===330;
        __step(1,0,0,jump);
        if (!depart && Math.abs(floor.cx-initial)>.0001) depart = G.clock;
        if (!P.ground) air++;
        if (air>10 && P.ground) jumped = true;
        drift = Math.max(drift,Math.hypot(p.x-floor.cx,p.z-floor.cz));
        for (const c of obstacles) {
          const gap = Math.hypot(Math.max(0,c.x0-floor.x1,floor.x0-c.x1),Math.max(0,c.z0-floor.z1,floor.z0-c.z1));
          if (c.h===26 && c.z1===54) minGap = Math.min(minGap,gap);
          if (gap<.001 && c.h>floor.lo && c.lo<floor.h+1.6) touch++;
        }
        if (Math.abs(floor.cx-dest)<.0001) break;
      }
      const arrival = G.clock, top = floor.h, y = p.y;
      __walk(dest+sign*3,mesh.position.z);
      rows.push({wait:+(depart-start).toFixed(2),travel:+(arrival-depart).toFixed(2),top,y,exit:p.y,
        jump:jumped,drift:+drift.toFixed(3),touch,gap:+minGap.toFixed(2)});
      start = arrival;
    }
    return rows;
  });
  ok(ride.every((r,i) => r.top===(i ? 20 : 30) && Math.abs(r.y-r.top)<.01 && r.exit===r.top && r.jump &&
    r.drift<.2 && Math.abs(r.wait-2)<.04 && !r.touch && r.gap>=1 && Math.abs(r.travel-14)<.1),'リフトを往復し、跳んでも運ばれる。踊り場まで1m以上',ride);

  const clear = await page.evaluate(() => {
    const G = PenGame;
    const solids = G.col.list.filter(c => c.k!==2 && !c.sl && c.lo<1.6);
    return Math.min(...solids.map(c => {
      const x = -23.5-c.cx, z = 94-c.cz;
      return Math.hypot(Math.max(0,Math.abs(x*c.c-z*c.s)-c.hw),Math.max(0,Math.abs(x*c.s+z*c.c)-c.hd));
    }));
  });
  ok(clear>=6,'出口の先の半径6mに床の障害物がない',clear);
  for (const [name,x,z] of [['前',0,1],['そのまま',0,0],['左',-1,0],['右',1,0],['後ろ',0,-1]]) {
    const slide = await page.evaluate(([x,z]) => {
      const G = PenGame, P = __start(-25.4,65,30), p = P.pos;
      G.enemy.clear();
      __walk(-24.4,67); __walk(-24.4,70); __walk(-23.5,72);
      for (let i=0; i<160 && !P.sld; i++) __step(1,0,1);
      const t = G.clock, entry = p.toArray();
      let radius = 0, air = 0, slow = Infinity, turns = 0, angle = 0;
      for (let i=0; i<950; i++) {
        const prevX = p.x, prevZ = p.z;
        __step(1,x,z);
        if (!P.ground) air++;
        if (i>15) slow = Math.min(slow,Math.hypot(p.x-prevX,p.z-prevZ)*60);
        if (p.y<.02 && p.z>90.5) break;
        if (p.y<29.4 && p.y>.35) {
          const a = Math.atan2(p.z-88,p.x+30);
          turns += Math.atan2(Math.sin(a-angle),Math.cos(a-angle))/(2*Math.PI);
          angle = a;
          radius = Math.max(radius,Math.abs(Math.hypot(p.x+30,p.z-88)-6.5));
        }
      }
      const time = G.clock-t, exit = p.toArray();
      __step(35,0,1);
      return { entry, time:+time.toFixed(2), radius:+radius.toFixed(2), turns:+turns.toFixed(2),
        slow:+slow.toFixed(2), air, exit, after:p.toArray() };
    },[x,z]);
    ok(slide.entry[1]>=29.9 && slide.time<14 && slide.turns>2.9 && slide.radius<1.1 && slide.slow>2 &&
      slide.air<12 && slide.exit[1]<.02 && !slide.after[1] && slide.after[2]>93,'テラスから3周止まらず滑り、出口を通過（'+name+'）',slide);
  }
  // 高所も床の敵・棚の敵を出してから影込みで測る。リフトの写真だけは実際に乗って撮る。
  for (const [name,at,from,to] of [
    ['steps',[-30,0,76],[1,12,57],[-36,11.5,56]],
    ['west',[-42,12,7],[-33,30,1],[-37,19,21]],
    ['lift',null,null,[-28,26,66]],
    ['slider',[-25.5,30,66],[-17,38,60],[-27,21,84]],
    ['terrace',[-25,30,64],[-27,36,50],[-10,23,71]],
    ['landing',[-26,26,46],[-31,30,41],[0,15,63]],
    ['top',[-39,43,65],[-42,49,69],[10,10,47]],
    ['below',[-18,0,94],[-15,2,97],[-30,15,88]],
  ]) {
    const view = await page.evaluate(({name,at,from,to}) => {
      const G = PenGame, { renderer,scene,THREE } = G;
      if (at) {
        const P = __start(-26,63,30);
        if (name==='terrace') for (let i=0; i<420; i++) __step(1);
        P.pos.set(...at);
        __step(2);
      } else {
        const P = __start(13,54.5,20,true);
        G.enemy.clear(); __walk(10.2,54.5);
        for (let i=0; i<510; i++) __step(1);
        from = [P.pos.x+4,P.pos.y+2.8,P.pos.z-1];
      }
      __dbg.fx(2); __dbg.camTick(2);
      const canvas = renderer.domElement, { width,height } = canvas;
      const cam = new THREE.PerspectiveCamera(59,2,.1,220);
      cam.position.set(...from); cam.lookAt(...to);
      renderer.setSize(1400,700,false);
      const info = renderer.info;
      info.autoReset = false; info.reset(); renderer.render(scene,cam); info.autoReset = true;
      const { calls,triangles } = info.render, image = canvas.toDataURL();
      renderer.setSize(width,height,false);
      return { calls,triangles,image };
    },{name,at,from,to});
    fs.writeFileSync(__dirname+'/out/solo-climb-'+name+'.png',Buffer.from(view.image.split(',')[1],'base64'));
    delete view.image;
    ok(view.calls>0 && view.calls<=450 && view.triangles>0 && view.triangles<=150000,name+' 影込みの描画',view);
  }

  // 床・奥・高所の敵を倒さず往復した場合も、全景で予算内に収まるか。
  const whole = await page.evaluate(() => {
    const G = PenGame, { renderer,scene,THREE } = G, P = __start(-26,63,30);
    const cam = new THREE.OrthographicCamera(-70,70,59,-59,.1,180);
    cam.position.set(22,70,43); cam.up.set(0,0,-1); cam.lookAt(22,0,43);
    const info = renderer.info;
    return [[-26,46,26],[0,44,0],[8,47,0],[12,55,20],[22,43,6]].map(([x,z,y]) => {
      P.pos.set(x,y,z);
      __step(1); __step(2); __dbg.fx(2); __dbg.camTick(2);
      info.autoReset = false; info.reset(); renderer.render(scene,cam); info.autoReset = true;
      return {x,z,calls:info.render.calls,triangles:info.render.triangles,
        visible:G.enemy.list.filter(e => e.mesh.visible).length};
    });
  });
  ok(whole.every(v => v.calls>0 && v.calls<=450 && v.triangles>0 && v.triangles<=150000),'全地区と高所の敵が出た後の全景',whole);
}).catch(err => { console.error(err); process.exitCode = 1; });
