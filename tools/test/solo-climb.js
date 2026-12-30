// 上への道のうち、西の壁ぞいの近道・高所リフト・スライダーと、鍵の数・矢印・重さ。塔そのものは solo-tower.js。
// paths：城・タンス・塔の鍵を取る道具（solo-map.js・solo-boss.js・solo-keep.js・lcam.js などと共用）。
const room = require('./solo-room.js');
const fs = require('fs');

function paths() {
  window.__tower = () => PenGame.solo.root.getObjectByName('tower').userData.tower;
  // 移動を省いて、塔の鍵だけ取る（番人は倒したことにする）
  window.__towerKey = () => {
    const G = PenGame, p = G.player.pos, step = n => { for (let i = 0; i < n; i++) __step(1); };
    p.set(-30, 30, 63); G.player.vy = 0; step(2); p.set(-36, 30, 70); step(20); G.enemy.clear(); step(120); p.set(-39, 30, 47); step(2);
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
    const G = PenGame, P = G.player, p = P.pos, rise = 26/6, deep = [5.6,4.1,4.7,4.7,4.4], pair = [[6.2,1/3],[2.4,2/3]], big = [[2.7,1/2]], log = [];
    const all = []; G.solo.root.traverse(o => { if (o.name==='dresser-drawer') all.push(o); });
    const go = (x,z,near = .15,n = 500) => { for (let i=0; i<n; i++) { const dx = x-p.x, dz = z-p.z, l = Math.hypot(dx,dz); if (l<near) return; step(dx/l*Math.min(1,l*2),dz/l*Math.min(1,l*2),false); } throw Error('引き出しの道で進めない '+[x,z]+' いま '+p.toArray()); };
    const hop = (x,z,y) => { let jump = true; for (let i=0; i<110; i++) { const dx = x-p.x, dz = z-p.z, l = Math.hypot(dx,dz), k = l>.12 ? 1 : 0; step(k*dx/(l||1),k*dz/(l||1),jump); jump = false; if (P.ground && !P.clb && Math.abs(p.y-y)<.03 && l<.6) return true; } return false; };
    // ② 回るハンガー（はたきを跳ぶ）→ ③ 波の引き出し
    const ride = () => {
      const H = []; G.solo.root.traverse(o => { if (o.name==='dresser-hanger') H.push(o); });
      for (let tries=1; tries<=6; tries++) {
        go(68.7,32.7); let h = null;
        for (let i=0; i<900 && !h; i++) { step(0,0,false); h = H.find(o => Math.abs(o.position.x-66.6)<.01 && o.position.z<33.5 && o.position.z>32.6 && Math.abs(o.position.y+.22-8.667)<.1); }
        let hit = false; for (let i=0; i<1200; i++) {
          const m = h.position, dx = m.x-p.x, dz = m.z-p.z, l = Math.hypot(dx,dz), outer = Math.abs(m.x-61)<.01, bar = outer && [33.9,38.1].some(b => b-m.z>1.15 && b-m.z<1.35);
          if (i>120 && Math.abs(m.x-66.6)<.05 && m.y>12.7 && m.z<41) break;
          step(l>.15 ? dx/l*Math.min(1,l*1.5) : 0,l>.15 ? dz/l*Math.min(1,l*1.5) : 0,bar && P.ground); if (p.y<m.y-2) { hit = true; break; }
        }
        if (!hit) { hop(69.6,41.6,13); if (Math.abs(p.y-13)<.1) return tries; }
        throw Error('ハンガーから落ちた '+p.toArray());
      }
    };
    const wave = () => {
      const W = [38.7,37.25,35.8,34.35,32.9].map(z => all.find(o => Math.abs(o.position.z-z)<.1 && o.position.y>11 && o.position.y<13));
      go(70.4,40.3); let was = 0; for (let i=0; i<700; i++) { const x = W[0].position.x; if (was>71.3 && x<was && x<71.4) break; was = x; step(0,0,false); }
      for (let i=0; i<200 && p.z>31; i++) step(p.x>70 ? -.12 : 0,-1,false);
      if (Math.abs(p.y-13)>.1) throw Error('波の引き出しから落ちた '+p.toArray());
    };
    [pair,pair,null,big,big,pair].forEach((list,i) => {
      if (!list) { const t0 = G.clock, n = ride(), t1 = G.clock; wave(); log.push([+(t1-t0).toFixed(1),n,+(G.clock-t1).toFixed(1)]); return; }
      const south = i%2===0, edge = south ? 36 : 30, dir = south ? 1 : -1, floor = i*rise, lane = i ? 72-deep[i-1]+.34+.7 : 68.4, t0 = G.clock;
      const steps = list.map(([u,up]) => { const z = edge+dir*u, y = floor+rise*up, m = all.find(o => Math.abs(o.position.z-z)<.1 && o.position.y<y && o.position.y>y-1.6); return { z, y, m }; });
      if (i && steps.some(s => !s.m)) throw Error('引き出しがない '+i);
      let tries = 0;
      for (;;) {
        if (++tries>12) throw Error((i+1)+'段目へ上がれない '+p.toArray());
        // 押す引き出しの前（柵がない）は、引っこんだすぐあとに通る
        for (const [z,w] of i===4 ? [[33.6,3.4]] : i===5 ? [[33.6,2.4],[30,2.4]] : []) {
          const d = Math.sign(steps[0].z-p.z), m = all.find(o => Math.abs(o.position.z-z)<.1 && Math.abs(o.position.y-floor)<.2); if ((z-p.z)*d<-w/2) continue;
          go(lane,z-d*(w/2+.75)); let out = false; for (let k=0; k<600; k++) { step(0,0,false); if (m.position.x<71) out = true; else if (out && m.position.x>71.7) break; }
          go(lane,z+d*(w/2+.65));
        }
        go(lane,i===1 ? 25.8 : steps[0].z);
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
}
module.exports = paths;

// argv：path（道・鍵・リフト・スライダー）・cost（重さと画像）。何も書かないと両方
const only = process.argv.slice(2).find(a => /^(path|cost)$/.test(a)), run = k => !only || only===k;
if (require.main === module) room(async (page,ok) => {
  await page.evaluate(paths);
  if (run('path')) await path(page,ok);
  if (run('cost')) await cost(page,ok);
}).catch(err => { console.error(err); process.exitCode = 1; });

async function path(page,ok) {
  const closed = await page.evaluate(() => {
    const G = PenGame, P = __start(-42,30,22), corner = G.solo.root.getObjectByName('west-corner');
    G.enemy.clear();
    const before = G.col.groundAt(-29,30);
    __walk(-43,30); __walk(-41,30); __walk(-43,30); __step(60); const rewards = __opened();
    const blocked = corner.rotation.x===Math.PI/2 && before<22;
    // 塔の区間2の出口（ガラスの中）と、区間3の北の口へ跳べないか。踏み切る場所・向き・回避のタイミングを変える。
    const reached = [];
    for (const [x,z] of [[-45,32],[-41,30],[-41,32.8],[-39,33]]) for (const [u,v] of [[0,1],[.7,.7],[1,0]]) for (const dash of [false,true]) {
      for (const dodge of [-1,2,14,26]) {
        P.pos.set(x,22,z);
        __step(40);
        for (let i=0; i<130; i++) {
          const turn = u && P.pos.x>-31.5;
          __dbg.step(1,{move:{x:turn?0:u,z:turn?1:v},dash,jump:i===15,dodge:dodge>=0 && i-15===dodge},true);
          if (P.pos.y<12) break;
          if (P.pos.z>34.3 && P.ground) { reached.push(P.pos.toArray()); break; }
        }
      }
    }
    return {blocked,reached,rewards,lid:G.solo.root.getObjectByName('west-lid').rotation.z};
  });
  ok(closed.blocked && !closed.reached.length &&
    closed.rewards.join()==='west' && closed.lid>1,'飾り棚Bの宝箱が開く。跳び・ダッシュ・回避でも先に進めない',closed);
  // ドールハウスをクリアするまで：塔の区間3から来ても板は立ったまま・床からの はしごも屋上への当たりもない
  const shut = await page.evaluate(() => {
    const G = PenGame, P = __start(-28,37,22), corner = G.solo.root.getObjectByName('west-corner'), hints = new Set();
    G.enemy.clear(); __step(30);
    for (const x of [-37,-34,-30,-27]) { P.pos.set(x===-37 || x===-34 ? -30 : x,22,36.5); P.vy = 0; for (let i=0; i<140; i++) { __step(1,x<-32 ? -.4 : 0,-1,i%45===0); hints.add(G.solo.top); } if (P.pos.z<33.5 && P.pos.y>21) return { through:P.pos.toArray() }; }
    const stand = corner.rotation.x===Math.PI/2; P.pos.set(-24,0,0); P.vy = 0;
    for (let i=0; i<200; i++) __step(1,-1,0,i%40===0);
    return { stand, ground:P.pos.y, hints:[...hints], ladder:G.col.list.length && !!P.lad };
  });
  ok(shut.stand && shut.ground===0 && !shut.ladder && shut.hints.includes('おにんぎょうの いえを クリアすると ひらく'),'クリアするまでは、塔の側からも床からも屋上へ行けない',shut);
  // クリアだけでは塔の区間3へは行けない（区間1と2を飛ばさせない）→ 区間3まで自分で登ると、帰り道として開く
  const west = await page.evaluate(() => {
    const G = PenGame, P = __start(-37,3,12), find = n => G.solo.root.getObjectByName(n), corner = find('west-corner'), board = find('doll-board'), at = o => G.col.groundAt(...o);
    G.enemy.clear(); __step(5); const before = [corner.rotation.x,board.rotation.x,at([-42,10,12.5]),at([-29,30,22.5])];
    find('west').userData.open(); __step(1); const film = G.cine.active, t0 = G.clock;
    for (let i=0; i<400 && (G.cine.active || G.clock-t0<3.2); i++) { __step(1); __dbg.cineTick(1/60); }
    const hint = G.solo.top, sec = +(G.clock-t0).toFixed(1), first = [corner.rotation.x>1.5,board.rotation.x,at([-42,10,12.5])], stages = [];
    for (const [x,z] of [[-42,3.5],[-42,14],[-42,30],[-39,30]]) { __walk(x,z,true); stages.push(P.pos.y); } __step(5); const tip = [G.solo.top];
    // 翼の三段ジャンプでも、板の向こうへは行けない
    P.setGear('none','wings'); __step(2); let over = 0;
    for (const [x,z] of [[-39,31],[-39,28],[-41,32.5]]) for (const [u,v] of [[1,0],[.7,.7],[.4,1]]) for (const gap of [12,20,30]) { P.pos.set(x,22,z); P.vy = 0; __step(3); for (let i=0; i<150; i++) { P.sta = 100; __dbg.step(1,{ move:{ x:P.pos.x>-31.5 ? 0 : u,z:P.pos.x>-31.5 ? 1 : v },dash:true,jump:i===8 || i===8+gap || i===8+gap*2,dodge:i===11+gap*2 },true); if (P.pos.y<15) break; if (P.pos.z>34.3 && P.ground) { over++; break; } } }
    P.setGear('none','none'); P.pos.set(-28,22,37); P.vy = 0; let moving = false, back = '';
    for (let i=0; i<150; i++) { __step(1); if (/かえりみち/.test(G.solo.top)) back = G.solo.top; moving = moving || (corner.rotation.x>0 && corner.rotation.x<Math.PI/2 && at([-29,30,22.5])<22); }
    const open = corner.rotation.x===0 && at([-29,30,22.5])===22, down = []; for (const [x,z] of [[-30,30],[-42,30]]) { __walk(x,z,true); down.push(P.pos.y); }
    return { before,film,sec,hint,first,stages,tip,over,moving,back,open,down };
  });
  ok(west.before[2]<12 && west.before[3]<22 && west.film && west.sec<5.5 && west.hint==='うえの みちが ひらいた！' && west.first.join()==='true,0,12' && west.stages.join()==='12,17,22,22','クリアすると屋上の板が倒れて、飾り棚の上（22m）まで行ける',west);
  ok(west.tip[0]==='とうの はぐるままで のぼると ひらく' && !west.over,'クリアだけでは、塔の区間3へは行けない（翼でも）',[west.tip,west.over]);
  ok(west.moving && west.open && west.back==='かえりみちが ひらいた！' && west.down.join()==='22,22','塔の区間3まで登ると、帰り道の板が倒れる',[west.moving,west.open,west.back,west.down]);

  for (const [width,height] of [[844,390],[667,375]]) {
    await page.setViewportSize({width,height});
    const hud = await page.evaluate(() => {
      const G = PenGame, P = __start(50.4,86), arrow = G.solo.root.getObjectByName('key-arrow');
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
      return {nearest,next,tower:points(-34.1,31),locked:G.solo.top==='かぎが たりない 2/3',count:badge.textContent,
        fits:b.width>0 && b.left>=0 && b.right<=innerWidth && b.top>=0 && b.bottom<=innerHeight,overlaps};
    });
    ok(hud.nearest && hud.next && hud.tower && hud.locked && hud.count==='2/3' && hud.fits && !hud.overlaps.length,
      width+'×'+height+' 鍵の数と門の矢印（近いタンス→城→残った塔）',hud);
  }
  await page.setViewportSize({width:844,height:390});

  const guards = await page.evaluate(() => {
    const G = PenGame, P = __start(-24,0);
    G.enemy.clear();
    G.solo.root.getObjectByName('west').userData.open(); __step(1); G.cine.end();
    for (let i=0; i<240; i++) __step(1);
    __walk(-29,0);
    const roof = P.pos.y;
    __walk(-25,0);
    return {roof,down:P.pos.y};
  });
  ok(guards.roof===12 && guards.down===0,'クリアしたあとは、下りてきた はしごで床と屋上を往復できる（落ちても もどれる）',guards);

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
      // 塔の区間3（x -20 まで）とは 1m 以上あける
      for (const c of obstacles) if (c.x1<=-19.8 && c.h>20 && floor.cx>-20) minGap = Math.min(minGap,Math.hypot(Math.max(0,c.x0-floor.x1,floor.x0-c.x1),Math.max(0,c.z0-floor.z1,floor.z0-c.z1)));
      for (const c of obstacles) if (c.x0<floor.x1 && c.x1>floor.x0 && c.z0<floor.z1 && c.z1>floor.z0 && c.h>floor.lo+.01 && c.lo<floor.h+1.6) touch++;
    }
    const row = {wait:+(depart-start).toFixed(2),travel:+(G.clock-depart).toFixed(2),top:floor.h,y:p.y,jumped,drift:+drift.toFixed(3),touch,gap:+minGap.toFixed(2)};
    __walk(13.8,51);
    return {...row,exit:p.y};
  });
  ok(ride.wait<1.2 && ride.travel>10 && ride.travel<20 && ride.top===6 && ride.y===6 && ride.exit===6 && ride.jumped && ride.drift<.6 && !ride.touch && ride.gap>=1,
    '高所リフト：テラスで乗ると城壁へ下りる。跳んでも置いていかれず、何にも当たらない',ride);

  const clear = await page.evaluate(() => {
    const G = PenGame, S = G.solo.root.getObjectByName('spiral').userData.slider, q = S.at(S.len), out = [];
    // 着いた先（進む向きに 4m・左右 1.2m）に、ぶつかる物がない
    for (let d=.8; d<=4; d+=.4) for (const u of [-1.2,0,1.2]) { const x = q.x+Math.sin(q.yaw)*d+Math.cos(q.yaw)*u, z = q.z+Math.cos(q.yaw)*d-Math.sin(q.yaw)*u; if (G.col.groundAt(x,z,3)>.4) out.push([+x.toFixed(1),+z.toFixed(1)]); }
    return out;
  });
  ok(!clear.length,'滑り台の出口の先 4m に物がない',clear);
  const entry = await page.evaluate(() => {
    const G = PenGame;
    return [[-27.4,67,0,1],[-26,67,0,1],[-24.6,67,0,1],[-29.4,66,0,1],[-25.5,66,1,0],[-26,70,1,0],[-26,70,-1,0]].map(([x,z,u,v]) => {
      const P = __start(x,z,30);
      G.enemy.clear();
      let air = 0;
      for (let i=0; i<210 && !P.sld; i++) { __step(1,u,v); if (!P.ground) air++; }
      return {x,slide:!!P.sld,air,at:P.pos.toArray()};
    });
  });
  ok(entry.every((a,i) => !a.air && a.slide===(i<3) && a.at[1]>=29.9),
    '3か所から歩いて滑り台へ。テラスの端と廊下の両わきは手すりで止まる',entry);
  for (const [name,x,z] of [['前',0,1],['そのまま',0,0],['左',-1,0],['右',1,0],['後ろ',0,-1]]) {
    const slide = await page.evaluate(([x,z]) => {
      const G = PenGame, P = __start(-25.4,65,30), p = P.pos;
      G.enemy.clear();
      __walk(-26,67); __walk(-26,72);
      for (let i=0; i<160 && !P.sld; i++) __step(1,0,1);
      const t = G.clock, entry = p.toArray();
      let slow = Infinity, far = 0;
      const S = G.solo.root.getObjectByName('spiral').userData.slider;
      for (let i=0; i<1300; i++) {
        const prevX = p.x, prevZ = p.z;
        __step(1,x,z);
        if (!P.rid) break;
        if (i>60) slow = Math.min(slow,Math.hypot(p.x-prevX,p.z-prevZ)*60);
        far = P.rid.d;
      }
      const time = G.clock-t; __step(35);
      return { entry, time:+time.toFixed(2), slow:+slow.toFixed(2), far:+far.toFixed(1), len:+S.len.toFixed(1), after:p.toArray() };
    },[x,z]);
    ok(slide.entry[1]>=29.9 && slide.time<18 && slide.far>slide.len-1.5 && slide.slow>6 && slide.after[1]<.25 && Math.hypot(slide.after[0]-22,slide.after[2]-60.5)<6,
      'テラスから終わりまで落ちず止まらず滑り、まん中の大通りに着く（'+name+'）',slide);
  }
}

async function cost(page,ok) {
  // 高所も床の敵・棚の敵を出してから影込みで測る。リフトの写真だけは実際に乗って撮る。
  for (const [name,at,from,to] of [
    ['west',[-42,12,7],[-33,30,1],[-37,19,21]],
    ['corner',[-29,22,37],[-20,33,22],[-31,22,33]],
    ['lift',null,null,[-28,26,66]],
    ['slider',[-26,30,66],[-14,38,60],[-24,21,84]],
    ['terrace',[-25,30,64],[-27,36,50],[-10,23,71]],
    ['landing',[-28,22,36],[-31,26,31],[0,15,63]],
    ['below',[-18,0,94],[-15,2,97],[-30,15,88]],
    ['entry',[-26,30,66],[-17,37,61],[-25,30,69]],
    ['dresser',[68.2,13,44],[46,25,31],[71,14,37]],
  ]) {
    const view = await page.evaluate(({name,at,from,to}) => {
      const G = PenGame, { renderer,scene,THREE } = G;
      if (at) {
        __start(at[0],at[2],at[1]);
        if (name==='terrace') for (let i=0; i<420; i++) __step(1);
        __step(2);
      } else {
        const P = __start(-22.2,63,30,true);
        G.enemy.clear();
        for (let i=0; i<400; i++) __step(1);
        from = [P.pos.x+4,P.pos.y+2.8,P.pos.z-1];
      }
      __dbg.fx(2); __dbg.camTick(60); __step(2); __dbg.camTick(1);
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
    ok(view.calls>0 && view.calls<=400 && view.triangles>0 && view.triangles<=150000,name+' 影込みの描画',view);
  }

  // 床・奥・高所の敵を倒さず往復したあと、部屋全体を真上から映した重さ。ゲームにはないカメラなので、上限はゲームのカメラ（400回・15万）より少しゆるい
  const TOP = ([c,t]) => c>0 && c<=430 && t>0 && t<=160000;
  const whole = await page.evaluate(() => {
    const G = PenGame, { renderer,scene,THREE } = G, P = __start(-26,63,30);
    const cam = new THREE.OrthographicCamera(-70,70,59,-59,.1,180);
    cam.position.set(22,70,43); cam.up.set(0,0,-1); cam.lookAt(22,0,43);
    const info = renderer.info;
    return [[-27,38,22],[0,44,0],[8,47,0],[12,55,20],[22,43,6]].map(([x,z,y]) => {
      P.pos.set(x,y,z);
      __step(1); __step(2); __dbg.fx(2); __dbg.camTick(60); __step(2); __dbg.camTick(1);
      info.autoReset = false; info.reset(); renderer.render(scene,cam); info.autoReset = true;
      return {x,z,calls:info.render.calls,triangles:info.render.triangles,
        visible:G.enemy.list.filter(e => e.mesh?.visible).length};
    });
  });
  ok(whole.every(v => TOP([v.calls,v.triangles])),'全地区と高所の敵が出た後の全景',whole);

  const views = await page.evaluate(() => {
    const G = PenGame, {renderer,scene,camera,THREE} = G, info = renderer.info;
    const above = new THREE.OrthographicCamera(-70,70,59,-59,.1,180);
    above.position.set(22,70,43); above.up.set(0,0,-1); above.lookAt(22,0,43);
    function cost(cam) {
      info.autoReset = false; info.reset(); renderer.render(scene,cam); info.autoReset = true;
      return [info.render.calls,info.render.triangles];
    }
    return [['区間3',-27,38,22],['テラス',-25,64,30],['屋上',-36,70,30],['区間2',-37,74,13.6],['区間1',-34.1,40,1.5],['タンス',80,44,26],
      ['床の中央',8,47,0],['部屋の中央',22,43,6]]
      .map(([name,x,z,y]) => {
        const P = __start(-26,63,30);
        P.pos.set(x,y,z);
        __step(1);
        __step(10);
        __dbg.fx(2);
        const directions = [];
        for (let i=0; i<8; i++) {
          __dbg.setCamYaw(i*Math.PI/4); __dbg.camTick(60); __step(1); __dbg.camTick(1);
          directions.push(cost(camera));
        }
        return {name,above:cost(above),directions};
      });
  });
  for (const v of views) ok(TOP(v.above) && v.directions.every(([c,t]) => c>0 && c<=400 && t>0 && t<=150000),
    v.name+' 真上とゲームのカメラ8方向（影込み）',v);
}
