// 仕事6c・6c2。通し歩きは solo-map.js と、鍵の戦いは solo-boss.js と共用。
const room = require('./solo-room.js');
const fs = require('fs');

function paths() {
  // 移動とボスのテストでは攻撃入力だけを省く。青い印、敵の出現、かごが開くのを順に待つ。
  window.__clearSummit = (stopAt = 0) => {
    const G = PenGame;
    for (let wave=1; wave<=3; wave++) {
      const expected = wave===1 ? 4 : 5;
      let foes;
      for (let i=0; i<100; i++) {
        __step(1);
        foes = G.enemy.list.filter(e => e.alive && e.pos.y>41);
        if (foes.length===expected) break;
      }
      if (foes.length!==expected || !G.solo.top.endsWith(wave+'/3')) throw Error('てっぺんの敵 '+G.solo.top);
      if (wave===stopAt) return;
      for (const e of foes) e.damage(100,G.player);
    }
    for (let i=0; i<55; i++) __step(1);
    if (G.solo.root.getObjectByName('summit-cage').visible) throw Error('かごが開かない');
  };
  // 城：西の門の前 → 階段 → 見晴らし台（隊長たちは倒したことにして、塔の階段が出るのを待つ）→ 塔の鍵。登った高さを返す。
  window.__castle = () => {
    const P = PenGame.player, levels = [];
    const deck = () => { PenGame.enemy.clear(); __walk(21.3,48.4); for (let i=0; i<220; i++) __step(1); };
    for (const [x,z,h] of [[7.5,46],[17,46],[17.6,49.2],[20.3,48.6],[20.3,38.3,6],[31.7,38.3],[31.8,51.9],[21.3,51.9,11.4],
      deck,[31.3,39.6],[31.3,32.3],[37.6,32.3],[37.6,35.5],[34.5,35.5,19]].map(a => a.call ? [a] : a)) {
      if (x.call) { x(); continue; }
      __walk(x,z);
      if (h) { if (Math.abs(P.pos.y-h)>.05) throw Error('城を登れない '+P.pos.toArray()); levels.push(h); }
    }
    return levels;
  };
  // 移動を省いて、城の鍵だけ取る。
  window.__castleKey = () => {
    const G = PenGame, p = G.player.pos, step = n => { for (let i=0; i<n; i++) __step(1); };
    p.set(21.3,11.4,48.4); G.player.vy = 0; step(2); G.enemy.clear(); step(220);
    p.set(34.5,19,35.5); G.player.vy = 0; step(1);
  };
  // タンス：引き出しを登る → 天板（大将は倒したことにして、かごが開くのを待つ）→ 鍵
  window.__drawers = (step = (x,z,j) => __step(1,x,z,j)) => {
    const G = PenGame, P = G.player, p = P.pos, rise = 26/6, deep = [5.6,5.3,5,4.7,4.4], pair = [[6.2,1/3],[2.4,2/3]], big = [[2.7,1/2]], log = [];
    const all = []; G.solo.root.traverse(o => { if (o.name==='dresser-drawer') all.push(o); });
    const go = (x,z,near = .15,n = 500) => { for (let i=0; i<n; i++) { const dx = x-p.x, dz = z-p.z, l = Math.hypot(dx,dz); if (l<near) return; step(dx/l*Math.min(1,l*2),dz/l*Math.min(1,l*2),false); } throw Error('引き出しの道で進めない '+[x,z]+' いま '+p.toArray()); };
    const hop = (x,z,y) => { let jump = true; for (let i=0; i<110; i++) { const dx = x-p.x, dz = z-p.z, l = Math.hypot(dx,dz), k = l>.12 ? 1 : 0; step(k*dx/(l||1),k*dz/(l||1),jump); jump = false; if (P.ground && !P.clb && Math.abs(p.y-y)<.03 && l<.6) return true; } return false; };
    [pair,pair,big,pair,big,pair].forEach((list,i) => {
      const south = i%2===0, edge = south ? 36 : 30, dir = south ? 1 : -1, floor = i*rise, lane = i ? 72-deep[i-1]+.34+.7 : 68.4, t0 = G.clock;
      const steps = list.map(([u,up]) => { const z = edge+dir*u, y = floor+rise*up, m = all.find(o => Math.abs(o.position.z-z)<.1 && o.position.y<y && o.position.y>y-1.6); return { z, y, m }; });
      if (i && steps.some(s => !s.m)) throw Error('引き出しがない '+i);
      let tries = 0;
      for (;;) {
        if (++tries>12) throw Error((i+1)+'段目へ上がれない '+p.toArray());
        go(lane,steps[0].z);
        // 出きったばかりの引き出しをねらう
        const ready = m => { if (!m) return; let last = m.position.x, moved = false; for (let k=0; k<600; k++) { step(0,0,false); const x = m.position.x; if (x<last-1e-4) moved = true; else if (moved && x===last && x<71.2) return; else if (x>last) moved = false; last = x; } throw Error('引き出しが出てこない'); };
        let ok = true;
        for (const s of steps) { if (s.m && (s===steps[0] || s.m.position.x>71.2)) ready(s.m); if (p.y<floor-.1 || !(ok = hop(70.6,s.z,s.y))) { ok = false; break; } }
        if (ok) ok = i<5 ? hop(69.6,edge-dir*.9,floor+rise) : hop(73.4,steps[1].z,26);
        if (ok) break;
        for (let k=0; k<60; k++) step(0,0,false);
        if (p.y<floor-1) throw Error('下の段より下へ落ちた '+p.toArray());
      }
      log.push([+(G.clock-t0).toFixed(1),tries]);
    });
    return log;
  };
  window.__dresser = () => {
    __walk(68.4,42.2); __drawers();
    PenGame.enemy.clear(); for (let i=0; i<70; i++) __step(1);
    if (PenGame.solo.root.getObjectByName('dresser-cage').visible) throw Error('タンスのかごが開かない');
    __walk(81,51);
  };
  // 移動を省いて、タンスの鍵だけ取る。
  window.__dresserKey = () => {
    const G = PenGame, p = G.player.pos, step = n => { for (let i=0; i<n; i++) __step(1); };
    p.set(74,26,26); G.player.vy = 0; step(2); G.enemy.clear(); step(70);
    p.set(81,26,51.6); G.player.vy = 0; step(1);
  };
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
    go(-35.4,53); go(-36.5,53);
    chest = G.solo.top.includes('たからばこ') && G.solo.root.getObjectByName('shelf-lid').rotation.z>1;
    go(-34.5,53); go(-34.5,40);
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
    // てっぺんに到着したときの長さを記録。戦闘時間は登りの秒数から外す。
    const unfolding = G.solo.root.getObjectByName('shelf-retry').scale.y;
    record(43);
    const time = +(G.clock-start).toFixed(2);
    __clearSummit();
    go(-39,68);
    return { levels, times, checkpoints, unfolding, crawl, ledges, ladders, flights, bounce, chest, time };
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
  ok(climb.levels.join()==='7,14.2,21.4,26,30,35.8,43' && climb.crawl>60 && climb.chest && climb.ledges===0 &&
    climb.ladders.join()==='17,43' && climb.flights.map(h => +h.toFixed(2)).join()==='17,18.47,19.93' && climb.bounce && climb.key==='かぎ 1/3' &&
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

  const closed = await page.evaluate(() => {
    const G = PenGame, P = __start(-42,30,22), corner = G.solo.root.getObjectByName('west-corner');
    G.enemy.clear();
    const hint = G.solo.top, before = G.col.groundAt(-35,30);
    const heal = G.heal, rewards = [];
    G.heal = n => { rewards.push(n); return heal(n); };
    try { __walk(-43,30); __walk(-41,30); __walk(-43,30); } finally { G.heal = heal; }
    const blocked = corner.rotation.x===Math.PI/2 && before<22 && G.col.groundAt(-35,33.25)===29.5;
    // 東に跳んでから北へ曲がって外枠を回りこむ。踏み切る場所と回避のタイミングを変える。
    const reached = [];
    for (const z of [29,31,32.8]) for (const dash of [false,true]) {
      for (const jump of [false,true]) for (const dodge of [-1,2,14,26]) {
        P.pos.set(-41,22,z);
        __step(70);
        let takeoff;
        for (let i=0; i<110; i++) {
          if (P.pos.x>=-38.4) takeoff ??= i;
          const turn = P.pos.x>-31.5;
          __dbg.step(1,{move:{x:turn?0:1,z:turn?1:0},dash,jump:jump && i===takeoff,dodge:dodge>=0 && i-takeoff===dodge},true);
          if (P.pos.y<14) break;
          if (P.pos.z>35 && P.ground) { reached.push(P.pos.toArray()); break; }
        }
      }
    }
    return {blocked,reached,hint,rewards,lid:G.solo.root.getObjectByName('west-lid').rotation.z};
  });
  ok(closed.blocked && !closed.reached.length && closed.hint==='ちかみちは うえから ひらく' &&
    closed.rewards.join()==='30' && closed.lid>1,'飾り棚Bは宝箱で一度だけ回復。跳び・ダッシュ・回避でも先に進めない',closed);
  const west = await page.evaluate(() => {
    const G = PenGame, P = __start(-28,41,26), corner = G.solo.root.getObjectByName('west-corner');
    const hint = G.solo.top;
    G.enemy.clear();
    __step(30);
    const moving = corner.rotation.x>0 && corner.rotation.x<Math.PI/2 &&
      G.col.groundAt(-35,33.25)<22 && G.col.groundAt(-28,36)<22;
    __step(31);
    const open = corner.rotation.x===0 && G.col.groundAt(-35,30)===24 && G.col.groundAt(-28,36)===24;
    P.pos.set(-15,12,1);
    const t = G.clock;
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
      return { stages, low, hint, moving, open, time:+(G.clock-t).toFixed(2) };
    } finally { window.__step = step; }
  });
  ok(west.hint==='ちかみちが ひらいた！' && west.moving && west.open &&
    west.stages.join()==='12,12,17,22,24,26' && west.low===12,'踊り場で1秒かけて開いたあと、机から床に降りずに渡れる',west);

  const stairs = await page.evaluate(() => {
    const G = PenGame, heights = [], step = __step;
    let climbs = 0, jumps = 0;
    window.__step = (...args) => {
      step(...args);
      if (G.player.clb) climbs++;
      if (args[3]) jumps++;
    };
    try {
      __start(-34.5,53,7); G.enemy.clear();
      const walk = (x,z) => { __walk(x,z); __step(20); heights.push(+G.player.pos.y.toFixed(2)); };
      walk(-34.5,41); walk(-34.5,53);
      return {heights,climbs,jumps};
    } finally { window.__step = step; }
  });
  ok(!stairs.climbs && !stairs.jumps && stairs.heights.join()==='14.2,7',
    '本の階段を歩いて往復',stairs);

  const event = await page.evaluate(() => {
    const G = PenGame, approach = __start(-39,65,43);
    __step(24,0,1);
    const blocked = approach.pos.z<66.3 && G.solo.root.getObjectByName('shelf-key').visible;
    const P = __start(-39,65,43), root = G.solo.root;
    const cage = root.getObjectByName('summit-cage'), key = root.getObjectByName('shelf-key');
    const signs = () => root.children.filter(o => o.name==='summit-warning' && o.visible);
    const top = () => G.enemy.list.filter(e => e.pos.y>41);
    const results = [];
    let max = 0, moving = 0, locked = true, safe = true, asleep = true, restart = false;
    function tick(n) {
      for (let i=0; i<n; i++) {
        __step(1);
        max = Math.max(max,top().length);
        moving = Math.max(moving,G.enemy.list.filter(e => e.alive && !e.data.asleep).length);
        if (G.solo.top.startsWith('てきを')) {
          locked &&= key.visible && cage.visible;
          asleep &&= G.enemy.list.every(e => e.pos.y>41 || !e.alive || e.data.asleep);
        }
      }
    }
    for (const wave of [1,2,2,3]) {
      const marks = signs().map(m => m.position.clone());
      tick(35);
      const warning = !top().some(e => e.alive) && signs().length===marks.length;
      tick(1);
      const group = top();
      for (const {pos:p} of group) {
        const hole = Math.hypot(Math.max(0,-37-p.x),Math.max(0,Math.abs(p.z-65)-1.6));
        safe &&= Math.hypot(p.x-P.pos.x,p.z-P.pos.z)>=4 && Math.min(hole,p.x+46,-32-p.x,p.z-34,78-p.z)>=1.5 &&
          marks.some(m => Math.hypot(m.x-p.x,m.z-p.z)<.01);
      }
      const kinds = ['ダンボール兵','ゼンマイ歯車ペンギン','けしごむ砲兵'].map(name => group.filter(e => e.name===name).length);
      results.push({kinds,warning:warning && marks.length===group.length && !signs().length,
        title:G.solo.top==='てきを ぜんぶ たおそう '+wave+'/3'});
      if (wave===2 && !restart) {
        group[0].damage(100,G.player);
        P.pos.set(-39,35.8,65);
        tick(1);
        if (top().length || signs().length) throw Error('落ちたあと敵が残った');
        P.pos.set(-39,43,65);
        tick(1);
        restart = true;
        continue;
      }
      const kills = P.kills;
      for (const e of group.slice(1)) e.damage(100,G.player);
      group[0].pos.set(-31,40,53); // 最後の1体だけ落として次へ
      tick(1);
      if (P.kills!==kills+group.length) throw Error('落下が討伐数に入らない');
      if (wave<3) {
        tick(23);
        if (signs().length) throw Error('次の予告が早い');
        tick(1);
      }
    }
    tick(24);
    const raising = cage.position.y>43 && cage.visible && key.visible;
    tick(30);
    __walk(-39,68);
    const taken = !key.visible && !cage.visible && document.querySelector('#solo-key').textContent==='1/3';
    P.pos.set(-39,35.8,65); tick(1);
    P.pos.set(-39,43,65); tick(100);
    const done = !top().length && !signs().length;
    __start(-39,65,43);
    const reset = G.solo.root.getObjectByName('shelf-key').visible && G.solo.root.getObjectByName('summit-cage').visible &&
      document.querySelector('#solo-key').textContent==='0/3' && G.solo.top.endsWith('1/3');
    return {results,max,moving,blocked,locked,asleep,safe,raising,taken,done,reset};
  });
  ok(event.results.map(r => r.kinds.join('')).join()==='400,320,320,122' && event.results.every(r => r.warning && r.title) &&
    event.max===5 && event.moving<=10 && event.blocked && event.locked && event.asleep && event.safe && event.raising && event.taken &&
    event.done && event.reset,'青い予告から3回の戦い、敵の落下・第2回からの再開・解放とリセット',event);

  for (const [width,height] of [[844,390],[667,375]]) {
    await page.setViewportSize({width,height});
    const hud = await page.evaluate(() => {
      const G = PenGame, P = __start(50.4,86), arrow = G.solo.root.getObjectByName('shelf-arrow');
      const points = (x,z) => arrow.visible && Math.abs(arrow.rotation.y-Math.atan2(x-arrow.position.x,z-arrow.position.z))<.01;
      const back = () => { P.pos.set(50.4,0,86); P.vy = 0; __step(1); };
      const nearest = points(68.4,41);
      __dresserKey(); back();
      const next = points(7.5,46);
      __castleKey(); back();
      const badge = document.querySelector('#solo-key'), b = badge.getBoundingClientRect();
      const overlaps = [...document.querySelectorAll('.btn,#joy,#slots,#hp,#top,#pausebtn,#map')].filter(el => {
        const a = el.getBoundingClientRect();
        return a.width && a.height && a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
      }).map(el => el.id);
      return {nearest,next,shelf:points(-35.4,75.5),locked:G.solo.top==='かぎが たりない 2/3',count:badge.textContent,
        fits:b.width>0 && b.left>=0 && b.right<=innerWidth && b.top>=0 && b.bottom<=innerHeight,overlaps};
    });
    ok(hud.nearest && hud.next && hud.shelf && hud.locked && hud.count==='2/3' && hud.fits && !hud.overlaps.length,
      width+'×'+height+' 鍵の数と門の矢印（近いタンス→城→残った本棚）',hud);
  }
  await page.setViewportSize({width:844,height:390});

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

  // 一方通行（テラス → 城壁）。城から乗れないことは solo-castle.js。
  const ride = await page.evaluate(() => {
    const G = PenGame, P = __start(-26,63,30,true), p = P.pos;
    G.enemy.clear();
    const cols = G.col.list, floor = cols.filter(c => c.mv).find(c => c.hw===1.5 && c.hd===1.5);
    const obstacles = cols.filter(c => !c.mv && c.k!==2 && c.h>5 && c.x1>=-25 && c.x0<=13 && c.z1>=49 && c.z0<=66);
    __walk(-22.2,63);
    let start = G.clock, air = 0, drift = 0, touch = 0, minGap = Infinity, jumped = false, depart;
    for (let i=0; i<1400 && Math.abs(floor.cx-10.8)>.0001; i++) {
      __step(1,0,0,i===330);
      if (!depart && floor.cx>-22.19) depart = G.clock;
      if (!P.ground) air++; else if (air>10) jumped = true;
      drift = Math.max(drift,Math.hypot(p.x-floor.cx,p.z-floor.cz));
      // 本棚の踊り場（26m）とは 1m 以上あける
      for (const c of obstacles) if (c.h===26 && c.z1===54) minGap = Math.min(minGap,Math.hypot(Math.max(0,c.x0-floor.x1,floor.x0-c.x1),Math.max(0,c.z0-floor.z1,floor.z0-c.z1)));
      for (const c of obstacles) if (c.x0<floor.x1 && c.x1>floor.x0 && c.z0<floor.z1 && c.z1>floor.z0 && c.h>floor.lo+.01 && c.lo<floor.h+1.6) touch++;
    }
    const row = {wait:+(depart-start).toFixed(2),travel:+(G.clock-depart).toFixed(2),top:floor.h,y:p.y,jumped,drift:+drift.toFixed(3),touch,gap:+minGap.toFixed(2)};
    __walk(13.8,51);
    return {...row,exit:p.y};
  });
  ok(ride.wait<1.2 && ride.travel>10 && ride.travel<20 && ride.top===6 && ride.y===6 && ride.exit===6 && ride.jumped && ride.drift<.6 && !ride.touch && ride.gap>=1,
    '高所リフト：テラスで乗ると城壁へ下りる。跳んでも置いていかれず、何にも当たらない',ride);

  const clear = await page.evaluate(() => {
    const G = PenGame;
    const solids = G.col.list.filter(c => c.k!==2 && !c.sl && c.lo<1.6);
    return Math.min(...solids.map(c => {
      const x = -23.5-c.cx, z = 94-c.cz;
      return Math.hypot(Math.max(0,Math.abs(x*c.c-z*c.s)-c.hw),Math.max(0,Math.abs(x*c.s+z*c.c)-c.hd));
    }));
  });
  ok(clear>=6,'出口の先の半径6mに床の障害物がない',clear);
  const entry = await page.evaluate(() => {
    const G = PenGame;
    return [[-24.8,0,1],[-23.5,0,1],[-22.2,0,1],[-27,0,1],[-23,1,0],[-23,0,-1]].map(([x,u,v]) => {
      const P = __start(x,67,30);
      G.enemy.clear();
      let air = 0;
      for (let i=0; i<210 && !P.sld; i++) { __step(1,u,v); if (!P.ground) air++; }
      return {x,slide:!!P.sld,air,at:P.pos.toArray()};
    });
  });
  ok(entry.every((a,i) => !a.air && a.slide===(i<3) && a.at[1]>=29.9),
    '3か所から歩いて滑り台へ。テラス北と張り出しの東・南は手すりで止まる',entry);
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
    ['c2-entry',[-25.5,30,66],[-17,37,61],[-25,30,69]],
    ['c2-stairs',[-34.5,7,53],[-29,12,54],[-35,10.7,47]],
    ['c2-dresser',[68.2,13,44],[46,25,31],[71,14,37]],
    ['c2-cage',[-39,43,65],[-29,51,60],[-39,44,67]],
    ['c2-west',[-41,22,29],[-23,34,17],[-35,24,34]],
  ]) {
    const view = await page.evaluate(({name,at,from,to}) => {
      const G = PenGame, { renderer,scene,THREE } = G;
      if (at) {
        __start(at[0],at[2],at[1]);
        if (name==='terrace') for (let i=0; i<420; i++) __step(1);
        if (name==='c2-cage') {
          __clearSummit(3);
          if (!G.solo.root.getObjectByName('summit-cage').visible) throw Error('かごを開く前に撮る');
        }
        if (name==='c2-stairs') G.enemy.clear();
        __step(2);
      } else {
        const P = __start(-22.2,63,30,true);
        G.enemy.clear();
        for (let i=0; i<400; i++) __step(1);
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
    const file = name.startsWith('c2-') ? 'solo-'+name : 'solo-climb-'+name;
    fs.writeFileSync(__dirname+'/out/'+file+'.png',Buffer.from(view.image.split(',')[1],'base64'));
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

  const views = await page.evaluate(() => {
    const G = PenGame, {renderer,scene,camera,THREE} = G, info = renderer.info;
    const above = new THREE.OrthographicCamera(-70,70,59,-59,.1,180);
    above.position.set(22,70,43); above.up.set(0,0,-1); above.lookAt(22,0,43);
    function cost(cam) {
      info.autoReset = false; info.reset(); renderer.render(scene,cam); info.autoReset = true;
      return [info.render.calls,info.render.triangles];
    }
    return [['踊り場',-26,46,26],['テラス',-25,64,30],['てっぺん③',-39,65,43],['タンス',80,44,26],
      ['床の中央',8,47,0],['部屋の中央',22,43,6]]
      .map(([name,x,z,y]) => {
        const P = __start(-26,63,30);
        P.pos.set(x,y,z);
        __step(1);
        if (y===43) __clearSummit(3);
        __step(10);
        if (y===43 && G.enemy.list.filter(e => e.alive && e.pos.y>41).length!==5) throw Error('③の5体がそろっていない');
        __dbg.fx(2);
        const directions = [];
        for (let i=0; i<8; i++) {
          __dbg.setCamYaw(i*Math.PI/4); __dbg.camTick(90);
          directions.push(cost(camera));
        }
        return {name,above:cost(above),directions};
      });
  });
  for (const v of views) ok([v.above,...v.directions].every(([c,t]) => c>0 && c<=450 && t>0 && t<=150000),
    v.name+' 真上とゲームのカメラ8方向（影込み）',v);
}).catch(err => { console.error(err); process.exitCode = 1; });
