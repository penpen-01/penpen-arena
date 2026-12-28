// 仕事11。列車に触れる間は毎コマ、移動した後に回の update を呼ぶ。
const room = require('./solo-room.js');
const fs = require('fs');

room(async (page,ok) => {
  await page.evaluate(() => {
    const G = PenGame, D = __dbg, path = G.col.path, heal = G.heal, add = G.radar.add, sound = G.fx.sfx;
    G.col.path = (pts,o) => {
      const p = path(pts,o);
      if (o?.loop) window.__rail = p;
      return p;
    };
    G.heal = n => { __heals.push(n); return heal(n); };
    G.radar.add = o => { __targets.push(o); return add(o); };
    G.fx.sfx = (name,o,v) => {
      if (name==='go' || name==='tick') __sounds.push([name,G.clock,o.pos.x,o.pos.z]);
      return sound(name,o,v);
    };
    window.__part = name => G.solo.root.getObjectByName(name);
    window.__tick = (n,x=0,z=0,jump=false) => D.step(n,{move:{x,z},jump},true);
    window.__begin = () => {
      window.__heals=[]; window.__targets=[]; window.__sounds=[];
      window.__t0=G.clock;
      const P = __start(8,47);
      G.enemy.clear();
      window.__cars=G.col.list.filter(c => c.mv && c.ledge && c.h===3);
      return P;
    };
    // 待ち時間だけまとめて進める。乗る前の2コマは必ず通常の速さ。
    window.__seek = d => {
      const P=G.player;
      P.pos.set(8,0,47);
      const lap = __rail.len, now=(G.clock-__t0)*5;
      const frames=Math.round(((d-now%lap+lap)%lap)*12);
      if (frames>2) __step(frames-2);
      __tick(Math.min(frames,2));
    };
    window.__at = (x,z) => {
      let d=Infinity, at;
      for (let k=0;k<__rail.len;k+=.05) {
        const p=__rail.at(k), l=Math.hypot(p.x-x,p.z-z);
        if (l<d) { at=k; d=l; }
      }
      return at;
    };
    window.__place = (x,z,y=0) => {
      const P=G.player;
      P.pos.set(x,y,z); P.vy=0; P.ground=true;
      __tick(2);
    };
    window.__bars = () => G.col.list.filter(c => c.h===2.4 && c.hw===3.1 && c.hd===.15);
    window.__inside = (p,walls) => walls.some(c => {
      if (c.lo>=p.y+1.59 || c.h<=p.y+.01 || p.x<c.x0 || p.x>c.x1 || p.z<c.z0 || p.z>c.z1) return false;
      const x=p.x-c.cx,z=p.z-c.cz;
      return Math.abs(x*c.c-z*c.s)<c.hw && Math.abs(x*c.s+z*c.c)<c.hd;
    });
  });
  const train = await page.evaluate(() => {
    const G=PenGame,P=__begin(),p=P.pos,cars=__cars;
    const walls=G.col.list.filter(c => !c.mv && c.h>.36 && c.lo<3 && c.k!==2);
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
    const climbs=[];
    for (const s of [-1,1]) {
      __seek(9);
      __place(42+s*2.65,36);
      let climbed=false;
      for (let i=0; i<90; i++) {
        __tick(1,-s,0,!i);
        if (P.clb) climbed=true;
        if (climbed && !P.clb) break;
      }
      __tick(1);
      climbs.push([climbed,cars.includes(P.gc),p.toArray()]);
      __place(8,47);
    }
    __seek(0);
    const engine=[cars[0].cx,cars[0].cz];
    __place(42,25,3);
    const start=p.toArray(),roof=P.gc, hp=P.hp;
    let min=Infinity, closest, lost=0, peak=0, distance=0;
    const frames=Math.round(__rail.len*12), time=G.clock;
    for (let i=0;i<frames;i++) {
      const a=cars[0],x=a.cx,z=a.cz;
      __tick(1,0,0,i===40);
      distance+=Math.hypot(a.cx-x,a.cz-z);
      peak=Math.max(peak,p.y);
      if (p.y<2.99 || (P.ground && P.gc!==roof)) lost++;
      for (const b of walls) {
        if (b.x0>a.x1+2 || b.x1<a.x0-2 || b.z0>a.z1+2 || b.z1<a.z0-2) continue;
        const d = Math.max(gap(a,b),gap(b,a))<=0 ? 0 : Math.min(corners(a,b),corners(b,a));
        if (d<min) { min=d; closest=[a.cx,a.cz,b.cx,b.cz]; }
      }
    }
    return { engine,cars:cars.length,climbs,riding:cars.includes(roof),distance,seconds:G.clock-time,
      min,closest,lost,peak,start,end:p.toArray(),damage:hp-P.hp };
  });
  ok(train.cars===3 && Math.hypot(train.engine[0]-42,train.engine[1]-30)<.05 && Math.abs(train.distance-197)<1 &&
    Math.abs(train.seconds-40)<1 && train.min>=.98,'列車1周と地形の最小すき間',train);
  ok(train.climbs.every(([up,ride])=>up&&ride) && train.riding && !train.lost && !train.damage &&
    train.peak>4.5 && Math.hypot(...train.start.map((a,i)=>a-train.end[i]))<.1,
    '両側からよじ登れる。屋根で跳んでも1周落ちない',train);

  const jumps = await page.evaluate(() => {
    const P=__begin(),p=P.pos;
    __seek(__at(5.5,24.5)+2);
    __place(9.9,24.5,3.5);
    __tick(36,-1,0,true); __tick(18);
    const parked=[__cars.includes(P.gc),p.toArray()];
    // 屋根の中央（座面が低い横木の前では北へ0.4m寄る）から跳び、連続で成功した区間を測る。
    const times=[];
    for (const [name,x,z] of [['駅',4,38.6],['横木',29,-2],['横穴',9,.05]]) {
      const mid=__at(x,z);
      let begin, width=0, streak=0;
      const hits=[];
      for (let i=-22;i<=22;i++) {
        __seek(mid+5+i*.5);
        const c=__cars[1];
        __place(c.cx,c.cz-(name==='横木'?.4:0),3);
        let hit=false;
        for (let j=0;j<85;j++) {
          const u=name==='駅'?.5-p.x:name==='横穴'?13-p.x:0;
          const v=name==='横木'?-5.55-p.z:name==='横穴'?5.8-p.z:0;
          const len=Math.max(.2,Math.hypot(u,v));
          __tick(1,u/len,v/len,!j);
          if (name==='横穴' ? p.y<3.8 && p.x>9.75 && p.z>.8 && Math.hypot(p.x-14,p.z-5)<4.1 :
            P.ground && (name==='駅' ? p.y===4.4 :
              p.z<-4.9 && p.x>=25.5 && p.x<=32.5 && (p.y===3.9 || Math.abs(p.y-4.46)<.01))) { hit=true; break; }
        }
        hits.push(hit?'+':'-');
        streak=hit?streak+1:0;
        if (streak>width) { width=streak; begin=i-streak+1; }
      }
      times.push({name,seconds:(width-1)/10,begin:begin/10,hits:hits.join('')});
    }
    return {parked,times,rewards:__heals};
  });
  ok(jumps.parked[0],'留置車から走る列車へ跳び乗る',jumps.parked);
  ok(jumps.times.every(({seconds},i)=>seconds>=[1.5,1.2,2][i]) && jumps.rewards.filter(n=>n===30).length>=2,
    '屋根から跳び移れる秒数（0.1秒刻み）と駅・横木の回復',jumps);

  const floor = await page.evaluate(() => {
    const G=PenGame,P=__begin(),p=P.pos, failures=[];
    let high=0;
    for (const wings of [false,true]) for (const dash of [false,true]) {
      P.setGear('none',wings?'wings':'none');
      // 横木の真下で頭をぶつけず、レールの上で高さを稼いでから横へ移動する場合も試す。
      const trials=[[3.18,38,-1,0,4.4],[29,-2.82,0,-1,3.9],
        [7.82,5,1,0,3.8],[9.63,.63,.707,.707,3.8],[14,-1.18,0,1,3.8]];
      if (wings) for (const delay of [15,25,35,45]) for (const z of [-2.82,-1.18]) trials.push([29,z,0,-1,3.9,delay]);
      for (const [x,z,dx,dz,limit,delay=0] of trials) {
        __seek(5);
        __place(x,z,.3);
        let jumps=0,peak=0;
        for (let i=0;i<100;i++) {
          const jump=!i || (wings && jumps<3 && P.vy<=0 && !P.ground);
          if (jump) jumps++;
          __dbg.step(1,{move:{x:dx,z:i<delay?0:dz},jump,dash},true);
          peak=Math.max(peak,p.y);
        }
        if (peak>=limit) failures.push({wings,dash,x,z,delay,peak});
        high=Math.max(high,peak);
      }
    }
    P.setGear('none','none');
    for (const [x,z,y] of [[29,-6.8,7.2],[24.2,-5,7.2],[26,5.2,4.5],[36.8,-7,4.8],[30.8,14,2.9],[23,20,2.7]]) {
      __seek(5);
      __place(x,z,y);
      for (let i=0;i<135;i++) {
        const dx=29-p.x,dz=-5.7-p.z,l=Math.max(.1,Math.hypot(dx,dz));
        __dbg.step(1,{move:{x:dx/l,z:dz/l},jump:i===2,dash:true},true);
        if (P.ground && p.y===3.9) failures.push([x,z]);
      }
    }
    return { failures,high };
  });
  ok(!floor.failures.length && floor.high>3.5,'レールから普通・翼の三段・ダッシュでも届かない。横木へは座面・家・バスからも届かない',floor);

  const impact = await page.evaluate(() => {
    const G=PenGame,P=__begin(),p=P.pos,results=[];
    const walls=G.col.list.filter(c=>!c.mv && c.k===0 && c.h>.36);
    for (const [x,z,side=0] of [[42,35],[40,64],[4,38],[42,46],[42,9],[7,8],[7,8,-1.45],[7,8,1.45],
        [9,.05],[9,.05,-.85],[9,.05,1.4],[15,-2]]) {
      const d=__at(x,z), q=__rail.at(d);
      __seek(d-6);
      G.heal(P.max);
      const hp=P.hp;
      __place(q.x+side*Math.cos(q.yaw),q.z-side*Math.sin(q.yaw));
      let stuck=false,hits=0,last=hp,down=false;
      for (let i=0;i<360;i++) {
        __tick(1);
        if (P.hp<last) hits++;
        if (P.state==='stun' && P.iT>0 && P.vy>0) down=true;
        last=P.hp;
        if (__inside(p,walls)) stuck=true;
      }
      const idle=P.state==='idle', at=p.clone();
      for (const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        __tick(10,u,v);
        if (at.distanceTo(p)>.5) break;
      }
      results.push({x,z,side,hits,damage:hp-last,stuck,down,moved:idle && at.distanceTo(p)>.5});
    }
    return results;
  });
  ok(impact.every(a=>a.hits===1 && a.damage===15 && !a.stuck && a.down && a.moved),
    '直線・カーブ・駅・踏切・引き出しで1回だけダウン。壁に入らず6秒後に動ける',impact);

  const avoid = await page.evaluate(() => {
    const P=__begin(),out=[];
    for (const how of ['横','客車','ガード','回避']) {
      __seek(6);
      const hp=P.hp,sta=P.sta;
      __place(how==='横'?43.8:how==='客車'?40.2:42.25,how==='横'?36:how==='客車'?31:40);
      P.yaw=-2.1;
      for (let i=0;i<80;i++) __dbg.step(1,{move:{x:i<8?(how==='横'?-1:how==='客車'?1:0):0,z:0},
        guard:how==='ガード',dodge:how==='回避' && i===5},true);
      out.push([how,hp-P.hp,sta-P.sta,P.pos.toArray()]);
    }
    return out;
  });
  ok(avoid.every(a=>!a[1]) && avoid[2][2]>0 && avoid[3][2]>0,'横・客車は押されるだけ。正面でも盾と回避が効く',avoid);

  const gates = await page.evaluate(() => {
    const G=PenGame,P=__begin(),p=P.pos, failures=[], speeds=[];
    const mesh=__part('barriers'), m=new G.THREE.Matrix4();
    for (const [k,x,z] of [[0,42,46],[1,23,66],[2,4,46],[3,42,9]]) {
      const at=__at(x,z), south=k===1, u=+!south,v=+south;
      const place = a => __place(x+a*u,z+a*v);
      const pos = () => (p.x-x)*u+(p.z-z)*v;
      const bars = () => __bars().filter(c=>Math.hypot(c.cx-x,c.cz-z)<3.1).length;
      __seek(at-21); place(4);
      let closed=0,opening=false,wrong=0;
      __sounds.length=0;
      for (let i=0;i<460;i++) {
        __tick(1);
        mesh.getMatrixAt(2*k,m);
        const horizontal=m.elements[6]===0;
        if (horizontal!==(bars()===2)) wrong++;
        if (bars()===2) closed++;
        else if (closed) opening=true;
        if (opening && bars()) wrong++;
      }
      const bells=__sounds.filter(a=>a[0]==='tick' && a[2]===x && a[3]===z);
      speeds.push([k,closed/60,bells.length,wrong]);
      if (!opening || bars()) failures.push([k,'開かない']);
      __tick(75,-u,-v);
      if (pos()>-3.5) failures.push([k,'開いても通れない',pos()]);
      for (const s of [-1,1]) {
        for (const action of ['walk','jump','dash','dodge']) {
          __seek(at-14);
          place(s*4.1);
          for (let j=0;j<55;j++) __dbg.step(1,{move:{x:-s*u,z:-s*v},[action]:action==='dash'||!j},true);
          if (pos()*s<3.6) failures.push([k,s,action,pos()]);
        }
        __seek(at-15);
        place(0);
        if (bars()) failures.push([k,'閉じこめ',s]);
        __tick(42,s*u,s*v);
        if (pos()*s<4 || bars()!==2) failures.push([k,'出られない',s,pos(),bars()]);
        for (const offset of [0,.2,.4]) {
          __seek(at-17);
          place(s*(3+offset));
          __tick(16);
          if (bars()!==(offset<.3?1:2)) failures.push([k,s,offset,bars()]);
          __tick(15,s*u,s*v);
          if (pos()*s<4 || bars()!==2) failures.push([k,'真下',s,offset,pos()]);
        }
      }
    }
    __seek(0);
    __sounds.length=0;
    __place(42,49);
    let flashes=0,last=false;
    for (let i=0;i<185;i++) {
      __tick(1);
      const lit=__part('headlight').visible;
      if (lit && !last) flashes++;
      last=lit;
    }
    return { failures,speeds,flashes,horns:__sounds.filter(a=>a[0]==='go') };
  });
  ok(!gates.failures.length && gates.speeds.every(([,t,n,w])=>Math.abs(t-6.18)<.04 && n>=15 && !w),
    '4踏切の開閉とベル、両方向の通行・脱出、腕の下と0.2m・0.4m',gates);
  ok(gates.flashes>=7 && gates.horns.length===3 && Math.abs(gates.horns[0][3]-31.8)<.1,
    '線路の上で3秒前から前照灯と警笛',gates.horns);

  const drawer = await page.evaluate(() => {
    const G=PenGame,P=__begin(),p=P.pos;
    function state() {
      return [__cars[0].cz,__bars().length,G.col.list.length,__part('drawer-exit').rotation.x,
        ...['drawer','chair','track'].map(n=>__part(n+'-lid').rotation.z)];
    }
    const before=state(), radar=()=>__targets.some(t=>t.x===12.4 && t.z===9.4);
    __place(16,14);
    __tick(65,0,-1);
    const shut=p.z>12.6 && !__part('drawer-exit').rotation.x;
    __seek(__at(9,.05)+3);
    const c=__cars[1];
    __place(c.cx,c.cz,3);
    const secret=!radar();
    let hint;
    for (let j=0;j<100;j++) {
      const u=13-p.x,v=5.8-p.z,l=Math.max(.2,Math.hypot(u,v));
      __tick(1,u/l,v/l,!j);
      if (G.solo.top==='ひみつの ひきだし！') hint=G.solo.top;
    }
    const landed=p.toArray(), seen=radar();
    __walk(12.4,8.2);
    const opened=__part('drawer-lid').rotation.z, heals=__heals.slice();
    __walk(16,8.2); __walk(16,10.9);
    __tick(40);
    const angle=__part('drawer-exit').rotation.x;
    __tick(42,0,1);
    const out=p.toArray();
    __tick(50,0,-1);
    const back=p.toArray();
    __begin();
    return { before,after:state(),shut,secret,seen,hint,landed,opened,heals,angle,out,back };
  });
  ok(drawer.shut && drawer.secret && drawer.seen && drawer.hint && !drawer.landed[1] && drawer.opened>1 &&
    drawer.heals.join()==='30' && drawer.angle===Math.PI/2 && drawer.out[2]>14 && drawer.back[2]<11,
    '外から開かず、横穴の中で初めてレーダーと帯に出る。回復して倒れた引き出しを往復',drawer);
  ok(JSON.stringify(drawer.before)===JSON.stringify(drawer.after),'列車・腕・引き出し・宝箱・当たりを初期化',drawer.after);

  const foes = await page.evaluate(() => {
    const G=PenGame,results=[];
    for (const where of ['広場','真下','線路']) {
      window.__t0=G.clock;
      // 街の兵を残し、同じ高さの道を挟んで向かい合う。
      const P=__start(48,10), soldier=G.enemy.list.find(e=>e.name==='ダンボール兵' && e.data.z===9.5);
      if (!soldier) throw Error('街の兵がいない');
      const starts=G.enemy.list.filter(e=>e.pos.y<3).map(e=>[e.pos.x,e.pos.z]);
      for (const e of G.enemy.list) if (e!==soldier) e.damage(10000);
      const d=__at(42,9), hp=soldier.hp;
      P.pos.set(8,0,47);
      __seek(d-(where==='線路'?5:17));
      const x=where==='広場'?soldier.data.x:where==='真下'?45:42;
      soldier.pos.set(x,0,9.5);
      __place(38,9.5);
      let min=x, blocked=false;
      for (let i=0;i<960;i++) {
        __tick(1);
        min=Math.min(min,soldier.pos.x);
        if (__inside(soldier.pos,__bars())) blocked=true;
      }
      results.push({where,x,min,blocked,damage:hp-soldier.hp,near:starts.filter(([u,v])=>{
        const q=__rail.at(__at(u,v));
        return Math.hypot(q.x-u,q.z-v)<=3;
      })});
    }
    return results;
  });
  ok(foes.every(v=>v.min<40.8 && !v.blocked && !v.damage && !v.near.length),
    '持ち場は線路から3mより遠い。街の兵は踏切と列車に引っかからず渡る',foes);

  // 3種類の敵を、いちばん長い直線・トンネル・いすの前の線路に置く。列車の前から自分で抜けて、運ばれ続けない。
  const carried = await page.evaluate(() => {
    const G=PenGame,out=[];
    for (const name of ['ダンボール兵','ゼンマイ歯車ペンギン','けしごむ砲兵']) for (const [x,z] of [[42,18],[7,8],[15,-2]]) {
      window.__t0=G.clock;
      const P=__start(8,47), e=G.enemy.list.find(e=>e.name===name && e.pos.y<3);
      window.__cars=G.col.list.filter(c => c.mv && c.ledge && c.h===3);
      for (const o of [...G.enemy.list]) if (o!==e) o.damage(10000);
      __seek(__at(x,z)-6);
      e.pos.set(x,0,z); P.pos.set(23,0,30);
      let front=0,stuck=false;
      const walls=G.col.list.filter(c=>!c.mv && c.k===0 && c.h>.5);
      for (let i=0;i<600;i++) {
        __tick(1);
        const c=__cars[0], q=__rail.at((G.clock-__t0)*5), s=Math.sin(q.yaw), k=Math.cos(q.yaw), u=e.pos.x-c.cx, v=e.pos.z-c.cz;
        if (u*s+v*k>1 && u*s+v*k<3.4 && Math.abs(u*k-v*s)<1.9) front++;
        if (__inside(e.pos,walls)) stuck=true;
      }
      out.push([name,x,z,+(front/60).toFixed(2),stuck,e.pos.toArray().map(v=>+v.toFixed(1))]);
    }
    return out;
  });
  ok(carried.every(([,,,t,stuck])=>t<3 && !stuck),'敵3種が列車の前に出ても、3秒かからずに横へ抜ける',carried);

  for (const [name,from,to] of [
    ['map'],['mouth',[9.8,4,30],[7,3.5,12]],['ride',[7,5.15,7.2],[9.5,4.35,1.4]],
    ['room',[10.25,4.4,4.8],[13.8,1.35,8.6]],['chair',[28,5.45,1.7],[29,4,-4.8]],
    ['cross',[51,3.6,11.8],[42,2,9]],['exit',[14.3,5.1,15.8],[15.9,1.55,12.5]],
  ]) {
    const url=await page.evaluate(({name,from,to})=>{
      const G=PenGame,{renderer,scene,THREE:T}=G;
      __begin();
      if (name==='mouth') __seek(__at(7,9));
      if (name==='ride') { __seek(__at(7,5)+5); __place(7,5,3); G.player.yaw=Math.PI; __tick(1); }
      if (name==='room') __place(14.3,7.5);
      if (name==='exit') { __place(16,10.9); __tick(40); __place(16,14,.28); }
      if (name==='chair') { __seek(__at(22,-2)); __place(27,1.9); }
      if (name==='cross') { __seek(__at(42,8)); __place(46,9); }
      __dbg.fx(2); __dbg.camTick(2);
      const canvas=renderer.domElement,{width,height}=canvas,fog=scene.fog;
      const cam=from ? new T.PerspectiveCamera(62,2,.05,220) : new T.OrthographicCamera(-34,34,43,-43,.1,180);
      if (from) { cam.position.set(...from); cam.lookAt(...to); }
      else {
        scene.fog=null; cam.position.set(23,70,32); cam.up.set(0,0,-1); cam.lookAt(23,0,32);
      }
      renderer.setSize(1360,from?680:1720,false); renderer.render(scene,cam);
      const url=canvas.toDataURL();
      renderer.setSize(width,height,false); scene.fog=fog;
      return url;
    },{name,from,to});
    fs.writeFileSync(__dirname+'/out/solo-train-'+name+'.png',Buffer.from(url.split(',')[1],'base64'));
  }
}).catch(err => { console.error(err); process.exitCode = 1; });
