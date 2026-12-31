// 仕事10。ベッドの上。移動のテストでも、光の壁を消すまで同じ流れを通す。
const room = require('./solo-room.js');
const fs = require('fs');

function bed() {
  const G = PenGame;
  window.__bedPart = name => G.solo.root.getObjectByName(name);
  window.__wave = () => G.enemy.list.filter(e => e.alive && e.data.bed);
  window.__bedWait = (until,max=400) => {
    for (let i=0; i<=max; i++) {
      if (until()) return i;
      __dbg.step(1,{},true);
    }
    throw Error('時間切れ '+until+' '+G.solo.top+' '+G.player.pos.toArray()+' '+JSON.stringify(G.boss.enemy?.data));
  };
  window.__clearBed = (stopAt=0) => {
    for (let wave=1; wave<=3; wave++) {
      __bedWait(() => __wave().length===3+wave*2);
      if (!G.solo.top.endsWith(wave+'/3')) throw Error('布団の敵 '+G.solo.top);
      if (stopAt===wave) return;
      for (const e of __wave()) e.damage(100,G.player);
    }
    __bedWait(() => G.cine.active || G.boss.enemy);
    if (stopAt==='intro') return;
    if (G.cine.active) document.querySelector('#cine-skip').click();
    const e = G.boss.enemy;
    if (stopAt===4) return e;
    e.data.mad = true; e.damage(1000,G.player);
    __bedWait(() => !__bedPart('bed-wall').visible);
  };
}
module.exports = bed;

const run = n => !['base','orders'].some(k => process.argv.includes(k)) || process.argv.includes(n);   // argv：base（形・波・技）・orders（戦い方4通り×5つの種）・views（三面図だけ）。なしなら全部
if (require.main===module) room(async (page,ok) => {
  const save = (name,url) => fs.writeFileSync(__dirname+'/out/solo-bed-'+name+'.png',Buffer.from(url.split(',')[1],'base64'));
  await page.evaluate(bed);
  await page.evaluate(() => {
    const G = PenGame;
    window.__fightBed = (seed=3080,stop=4,z=9) => {
      window.__soloSeed = seed;
      __start(69,z,10);
      return __clearBed(stop);
    };
    window.__tickBed = (n=1,inp={}) => __dbg.step(n,inp,true);
    window.__place = (e,x,z,yaw,dist) => {
      e.pos.set(x,10,z); e.yaw = yaw;
      G.player.pos.set(x+Math.sin(yaw)*dist,10,z+Math.cos(yaw)*dist);
      G.player.yaw = yaw+Math.PI;
    };
  });
  const model = await page.evaluate(() => {
    const G = PenGame, e = __fightBed(), T = G.THREE;
    let parts=0, triangles=0;
    e.mesh.traverse(m => {
      if (!m.isMesh) return;
      parts++; triangles += (m.geometry.index || m.geometry.attributes.position).count/3;
    });
    e.mesh.updateWorldMatrix(true,true);
    const box = new T.Box3().setFromObject(e.mesh), textures = new Set();
    G.solo.root.traverse(m => {
      const t = m.material?.map || m.material?.uniforms?.tMap?.value;
      if (t) textures.add(t);
    });
    return { parts,triangles,textures:textures.size,height:box.max.y-e.pos.y,foot:box.min.y-e.pos.y,z:e.pos.z,
      stats:[e.hp,e.r,e.h,e.weight,e.armor,e.pose],wall:__bedPart('bed-wall').visible,sub:document.querySelector('#boss').textContent };
  });
  ok(model.parts<=40 && model.triangles<=8000 && model.textures<=20 && model.z===-6 && Math.abs(model.height-4)<.06 &&
    Math.abs(model.foot)<.01 && model.stats.join()==='700,1.3,4,20,true,false' && model.wall && model.sub.includes('ベッドの ぬし'),
    'スキップ直後の高さ・足・部品と三角形（輪郭こみ）・模様・能力・体力の棒',model);
  const compare = await page.evaluate(async () => {
    const {renderer,THREE:T,boss} = PenGame, ref = new Image();
    ref.src = 'docs/solo-ref/midboss-stapler.jpg';
    await ref.decode();
    const scene = new T.Scene(), e = boss.enemy, size = renderer.getSize(new T.Vector2());
    scene.background = new T.Color(0x182f58);
    // しっぽを上げた時と払う途中も、実際の動きから撮る。
    const poses = [e.mesh.clone()];
    PenGame.player.pos.set(69,10,-8.6);
    __bedWait(() => e.data.phase==='tell');
    __tickBed(35); poses.push(e.mesh.clone());
    __tickBed(19); poses.push(e.mesh.clone());
    const sheet = document.createElement('canvas'), c = sheet.getContext('2d');
    sheet.width = 1360; sheet.height = 1270;
    c.fillStyle = '#081933'; c.fillRect(0,0,sheet.width,sheet.height);
    renderer.setSize(880,1240,false);
    for (const [i,x] of [60,540,1022].entries()) {
      const left = 10+i*450, angle = [.105,1.02,Math.PI][i], model = poses[i];
      scene.add(model);
      c.drawImage(ref,x,340,440,620,left,10,440,620);
      const cam = new T.OrthographicCamera(-2,2,3,-3,.1,60);
      cam.position.set(16*Math.sin(angle),[5.3,6.4,1.65][i],16*Math.cos(angle));
      cam.lookAt(0,2,0);
      cam.updateMatrixWorld(); model.updateMatrixWorld();
      const bounds = new T.Box3(), point = new T.Vector3();
      model.traverseVisible(m => {
        if (!m.isMesh || m.userData.ol) return;
        const v = m.geometry.attributes.position;
        for (let j=0; j<v.count; j++) bounds.expandByPoint(point.fromBufferAttribute(v,j)
          .applyMatrix4(m.matrixWorld).applyMatrix4(cam.matrixWorldInverse));
      });
      const center = bounds.getCenter(point), span = bounds.getSize(new T.Vector3());
      const w = Math.max(span.x*.52,span.y*220/544);
      cam.left = center.x-w; cam.right = center.x+w;
      cam.top = center.y+w*620/440; cam.bottom = center.y-w*620/440;
      cam.updateProjectionMatrix();
      renderer.render(scene,cam);
      c.drawImage(renderer.domElement,left,640,440,620);
      scene.remove(model);
    }
    renderer.setSize(size.x,size.y,false);
    return sheet.toDataURL();
  });
  save('compare',compare);
  if (process.argv.includes('views')) return;
  if (run('base')) {
  // 1コマ送りでは映画の時計が進まないため、ここだけ本物の再生でカメラも確認する。
  const start = await page.evaluate(() => {
    __fightBed(3080,'intro',-5);
    __dbg.freeze(false);
    return PenGame.clock;
  });
  await page.waitForFunction(() => {
    if (PenGame.cine.left>.8) return false;
    __dbg.freeze(true);
    return true;
  },null,{timeout:120000});
  const intro = await page.evaluate(() => {
    const G = PenGame, projected = G.util.V3(69,12,12.5).project(G.camera);
    const title = document.querySelector('#cine-t.on b')?.textContent;
    __dbg.freeze(false);
    return {x:projected.x,y:projected.y,title,shown:G.cine.active && !G.boss.enemy};
  });
  await page.waitForFunction(() => {
    if (PenGame.cine.active) return false;
    __dbg.freeze(true);
    return true;
  },null,{timeout:90000});
  const end = await page.evaluate(t => ({duration:PenGame.clock-t,z:PenGame.boss.enemy?.pos.z}),start);
  ok(intro.shown && Math.hypot(intro.x,intro.y)<.3 && intro.title==='巨大ホッチキスじゅう' &&
    end.duration>=3.3 && end.duration<=3.5 && end.z===12.5,'南から登場する紹介を最後まで再生、画面の中央にぬしと名前',[intro,end]);
  const entries = await page.evaluate(() => [-11.5,3.5,18].map(z => {
    const G = PenGame, p = __start(60.5,z,11).pos;
    __tickBed(4);
    const sign = G.solo.top, line = __bedPart('bed-line'), wall = __bedPart('bed-wall'), seen = line.visible;
    p.set(63,10,z); __tickBed(55);
    const quiet = !wall.visible && !__wave().length;
    __tickBed(1,{jump:true}); __tickBed(12,{move:{x:1,z:0}});
    const air = p.x>63.5 && !wall.visible;
    __bedWait(() => wall.visible);
    const bumps = __bedPart('bed-bumps'), rings = __bedPart('bed-rings');
    const warned = bumps.visible && rings.visible && bumps.count===5 && !line.visible;
    const wait = __bedWait(() => __wave().length===5);
    return {z,sign,seen,quiet,air,warned,wait};
  }));
  ok(entries.every(v => v.sign==='この先 てきの すみか' && v.seen && v.quiet && v.air && v.warned && v.wait===48),
    '線の前・空中では始まらない。北・中央・南で着地→布団と白い輪が0.8秒',entries);

  const waves = await page.evaluate(() => {
    const G = PenGame, p = G.player.pos, list = [];
    for (let i=1; i<=3; i++) {
      const wait = __bedWait(() => __wave().length===3+2*i), foes = __wave();
      const types = ['ダンボール兵','ゼンマイ歯車ペンギン','けしごむ砲兵'];
      const good = foes.every(e => {
        const {x,z} = e.pos, r = Math.hypot(x-p.x,z-p.z);
        return x>=62.5 && x<=76 && z>=-10.5 && z<=17.1 && r>=5 && r<=11 && e.vy>0 &&
          e.max===[20,16,12][types.indexOf(e.name)] && foes.every(f => f===e || e.pos.distanceTo(f.pos)>=1.8);
      });
      const others = G.enemy.list.filter(e => e.alive && !e.data.bed);
      const asleep = others.length>0 && others.every(e => e.data.asleep);
      let safe = true;
      for (let k=0; k<35; k++) { __tickBed(); if (foes.some(e => e.state==='attack')) safe = false; }
      list.push({wait,good,asleep,safe,n:types.map(t => foes.filter(e => e.name===t).length)});
      if (i<3) {
        foes[0].pos.y = 7; __tickBed();
        if (foes[0].alive) throw Error('落ちた敵が残った');
        for (const e of foes.slice(1)) e.damage(100,G.player);
        __tickBed();
      }
    }
    const all = __wave(), three = [all[0],all[4],all[7]];
    for (const e of all) if (!three.includes(e)) e.damage(100,G.player);
    three.forEach((e,i) => {
      e.pos.set(65+i*4,10,-10); e.data.z = 17;
    });
    __tickBed(90);
    return {list,far:three.map(e => e.pos.z)};
  });
  ok(waves.list.every((v,i) => v.n.join()===['5,0,0','4,3,0','4,3,2'][i] && v.good && v.asleep && v.safe && (!i || v.wait===90)) &&
    waves.far.every(z => z>-9),'3回の人数・体力・間隔・配置・安全時間・場外の休止と遠い3種の追跡',waves);

  const retry = await page.evaluate(() => {
    const G = PenGame, p = __start(66,3,10).pos;
    const m = new G.THREE.Matrix4();
    __bedPart('bed-bumps').getMatrixAt(0,m);
    p.set(m.elements[12],10,m.elements[14]); __tickBed(48);
    const safe = __wave().every(e => p.distanceTo(e.pos)>=5) && __bedPart('bed-bumps').visible;
    __clearBed(2);
    __wave()[0].damage(100,G.player);
    function fall() {
      p.set(57,6,0); __tickBed();
      const reset = !__bedPart('bed-wall').visible && __bedPart('bed-line').visible && !__wave().length && !G.boss.enemy;
      p.set(65,10,3); G.player.vy = 0; G.player.ground = true; __tickBed();
      return reset;
    }
    const second = fall();
    __bedWait(() => __wave().length===7);
    const again = G.solo.top.endsWith('2/3') && __wave().every(e => e.hp===e.max);
    for (let i=0; i<2; i++) {
      if (i) __bedWait(() => __wave().length===9);
      for (const e of __wave()) e.damage(100,G.player);
    }
    __bedWait(() => G.cine.active);
    document.querySelector('#cine-skip').click();
    const first = G.boss.enemy;
    first.damage(100,G.player);
    const last = fall(), boss = G.boss.enemy;
    return {safe,second,again,last,full:boss && boss!==first && boss.hp===700 && !G.cine.active};
  });
  ok(Object.values(retry).every(Boolean),'ふくらみを踏んだら選び直す。2回目・中ボスの途中で落ちても同じ回の頭から',retry);

  const bounds = await page.evaluate(() => {
    const G = PenGame, P = G.player, p = P.pos, e = G.boss.enemy;
    const boxes = () => G.col.list.filter(c => c.lo===10 && c.h===22 && c.see).length;
    const before = boxes(), escapes = [];
    e.stun = 100;
    let trials = 0;
    for (const x of [-1,0,1]) for (const z of [-1,0,1]) if (x || z) {
      for (const action of ['walk','dash','dodge','jump']) {
        trials++;
        p.set(69.25+6.75*x,10,3.3+13.8*z); P.ground = true; P.vy = P.dodgeCd = 0;
        for (let i=0; i<45; i++) {
          __tickBed(1,{move:{x,z},dash:action==='dash',dodge:i===2 && action==='dodge',jump:i===1 && action==='jump'});
          if (p.x<61.49 || p.x>77.01 || p.z< -11.51 || p.z>18.11 || p.y>12) escapes.push([x,z,action,p.toArray()]);
        }
      }
    }
    e.data.mad = true; e.damage(1000,P); const shown = G.cine.active; __tickBed(20); G.cine.end(); __tickBed(157);
    const text = G.solo.top;
    p.set(76.5,10,3.5); P.vy = 0; P.ground = true;
    __tickBed(42,{move:{x:1,z:0}});
    const bounce = p.x>78.5 && p.y>11;
    p.set(66,10,3.5); __tickBed(150);
    return {shown,before,trials,escapes:escapes.slice(0,4),after:boxes(),text,bounce,
      done:!__bedPart('bed-wall').visible && !__bedPart('bed-line').visible && G.solo.top!==text};
  });
  ok(bounds.shown && bounds.before===4 && !bounds.escapes.length && !bounds.after && bounds.text==='ホッチキスじゅうを たおした！' &&
    bounds.bounce && bounds.done,'四辺・すみから出られない。倒した後は跳ね台に乗れて再戦なし',bounds);

  }
  await page.evaluate(() => {
    const G = PenGame, E = G.enemy, {tell,shot} = E;
    window.__tells = []; window.__shots = [];
    E.tell = (e,big) => {
      if (e===G.boss.enemy) __tells.push([G.clock,e.data.move,e.yaw,e.data.t,e.data.index]);
      return tell(e,big);
    };
    E.shot = (e,o) => {
      const s = shot(e,o);
      if (e===G.boss.enemy) __shots.push(s);
      return s;
    };
    // 予告から実際の命中までを測る。待ち時間を飛ばし、くじで別の技や跳びのきが出ないように、直前の2手をほかの技にする。
    window.__attack = (move,x=69,z=-3,yaw=0) => {
      const e = __fightBed(), d = e.data;
      __tells.length = __shots.length = 0;
      __place(e,x,z,yaw,move==='tail' ? -2.6 : move==='staple' ? 9 : 4.3);
      if (move==='triple') { d.mad = true; e.damage(350,G.player); }
      d.hopped = true; d.repeat = 2; d.last = move==='staple' ? 'rush' : 'staple';
      if (move==='tail') G.player.yaw = yaw;
      d.t = 0;
      const delay = __bedWait(() => d.phase==='tell');
      if (d.move!==move || (move==='tail' && Math.abs(delay-90)>1)) throw Error(move+'を出せない '+delay);
      return e;
    };
  });
  if (run('base')) {
  for (const [move,tell,dmg] of [['rush',48,18],['staple',42,7],['tail',36,10],['triple',48,18]]) {
    const result = await page.evaluate(({move,tell}) => ['hit','guard','dodge'].map(action => {
      const e = __attack(move), P = PenGame.player, d = e.data;
      const mark = __bedPart('stapler-marks'), shot = move==='staple', tail = move==='tail';
      const warning = mark.visible && (shot ? mark.children.filter(m => m.visible).length===3 &&
        e.mesh.getObjectByName('mouth-flash').visible : __bedPart(tail ? 'tail-fan' : 'bite-lane').visible);
      const end = tell+(shot ? 40 : tail ? 0 : 20);
      let inv = false, early = false;
      for (let i=1; i<=end; i++) {
        __tickBed(1,{guard:action==='guard',dodge:action==='dodge' && i===end-9,move:{x:action==='dodge' ? 1 : 0,z:0}});
        if (P.iT>0 && P.state==='dodge') inv = true;
        if (i<tell && (!mark.visible || P.hp<100 || d.phase!=='tell')) early = true;
      }
      return {action,warning,early,inv,hp:P.hp,sta:P.sta,delay:__tells[0][3],told:__tells[0][1],done:d.phase!=='tell' || d.index>0};
    }),{move,tell});
    ok(result.every(v => v.warning && !v.early && v.done && v.told===move && Math.abs(v.delay*60-tell)<.01) &&
      result[0].hp===100-dmg && result[1].hp===100 && result[1].sta<100 && result[2].hp===100 && result[2].inv,
      move+' 予告・命中・ガード・回避',result);
  }

  const angry = await page.evaluate(() => ['stand','away','jump'].map(action => {
    const G = PenGame, e = __fightBed(), P = G.player, d = e.data; __tells.length = __shots.length = 0; __place(e,69,-3,0,5);
    e.damage(1000,P); const o = { action, half:e.hp }; __tickBed(2); o.mad = d.phase; const h = e.hp; e.damage(50,P); o.guard = h-e.hp; __bedWait(() => d.phase==='walk');
    d.hopped = true; d.repeat = 2; d.last = 'rush'; let i = 0; for (; i<900 && !(d.move==='pounce' && d.phase==='tell'); i++) { P.hp = 100; P.iT = 1; if (d.phase==='walk') { d.last = 'rush'; d.repeat = 0; } __tickBed(1); }
    P.iT = 0; P.hp = 100; __shots.length = 0; o.ring = __bedPart('stapler-pounce').visible; const at = __bedPart('stapler-pounce').position; o.near = +Math.hypot(at.x-P.pos.x,at.z-P.pos.z).toFixed(1); let top = 0;
    for (i=0; i<200 && d.phase==='tell'; i++) { __tickBed(1,{ move:{ x:action==='away' ? 1 : 0,z:0 },jump:action==='jump' && i===46 }); top = Math.max(top,e.pos.y-10); }
    o.t = i; o.top = +top.toFixed(1); o.n = __shots.length; o.hp = P.hp; o.land = d.phase; o.y = +(e.pos.y-10).toFixed(2); return o; }));
  ok(angry.every(o => o.half===350 && o.mad==='mad' && !o.guard && o.ring && o.near<.6 && o.t===63 && o.top>3.4 && o.n===6 && o.land==='rest' && !o.y) && angry[0].hp===88 && angry[1].hp===100 && angry[2].hp===100,'半分で怒る（その間は効かない）・とびかかり：1秒の予告・12ダメージ・歩く・ジャンプでよけられる・芯が6本',angry);

  const wall = await page.evaluate(() => [[69,11,0],[69,-5,Math.PI],[70,3,Math.PI/2],[68,3,-Math.PI/2]].map(([x,z,a]) => {
    const e = __attack('rush',x,z,a), P = PenGame.player, d = e.data;
    const normal = e.hp; e.damage(1,P);
    const plain = normal-e.hp;
    P.pos.set(66,10,7); __bedWait(() => d.phase==='charge');
    const angle = e.yaw;
    __bedWait(() => d.phase==='stuck');
    const straight = e.yaw===angle;
    const light = e.mesh.getObjectByName('spring').material.emissive.r>0;
    const hits = [0,Math.PI/2,Math.PI].map(turn => {
      const hp = e.hp;
      P.pos.set(e.pos.x+.75*Math.sin(angle+turn),10,e.pos.z+.75*Math.cos(angle+turn));
      e.damage(1,P);
      return hp-e.hp;
    });
    const held = e.pos.clone();
    const wait = __bedWait(() => d.phase==='shake');
    const still = held.distanceTo(e.pos)<.01, shake = __bedWait(() => d.phase==='walk');
    return {plain,straight,light,hits,wait,still,shake};
  }));
  ok(wall.every(o => o.plain===1 && o.straight && o.light && o.hits.join()==='2,2,2' && o.wait===150 && o.still && o.shake===24),
    '四辺で2.5秒停止、金色のばね、どこからでも2倍、0.4秒首を振る',wall);

  const chain = await page.evaluate(() => {
    const G = PenGame, P = G.player, e = __attack('triple'), d = e.data;
    P.iT = 30;
    __bedWait(() => d.phase==='charge');
    P.pos.set(69,10,-5);
    __bedWait(() => __tells.length===2);
    P.pos.set(69,10,9);
    __bedWait(() => __tells.length===3);
    __bedWait(() => d.phase==='stuck' && d.buried);
    const wait = __bedWait(() => d.phase==='shake');
    return {wait,tells:__tells.slice()};
  });
  ok(chain.wait===180 && chain.tells.map(v => v[3]).join()==='0.8,0.5,0.5' && Math.cos(chain.tells[1][2])<-.99 &&
    Math.cos(chain.tells[2][2])>.99,'3連は毎回向き直し、壁がなくても3秒ささる',chain);

  const volley = await page.evaluate(() => {
    const e = __attack('staple'), P = PenGame.player;
    P.pos.set(69+Math.tan(8*Math.PI/180)*8,10,6);
    __tickBed(68);
    const first = __shots.map(s => [s.dmg,s.vel.length(),Math.atan2(s.vel.x,s.vel.z)*180/Math.PI,s.g.name]);
    P.pos.set(64,10,9); __tickBed(46);
    return {first,safe:P.hp===100,n:__shots.length,yaw:e.yaw,gap:__tells[1][0]-__tells[0][0],rest:e.data.phase};
  });
  ok(volley.safe && volley.first.length===3 && volley.first.every(([d,s,a,m],i) =>
    d===7 && Math.abs(s-13)<.01 && Math.abs(a-(i-1)*16)<.01 && m==='staple') && volley.n===6 &&
    volley.yaw<-.2 && Math.abs(volley.gap-1.2)<.01 && volley.rest==='rest','芯の間を抜ける・向き直して2射目',volley);

  }
  if (run('orders')) {
  // 戦い方を変えて40秒ずつ。はりついて追いかける人の前で何もしなくなる・同じ順番をくり返す、を見のがさない。
  const orders = await page.evaluate(() => {
    const G = PenGame, out = {};
    for (const [style,want] of [['stand',0],['close',1.9],['mid',4.5],['far',8]]) {
      const rows = [];
      let idle = 0, bad = 0, hops = 0;
      for (const seed of [17,53,82,143,253]) {
        const e = __fightBed(seed), d = e.data, p = G.player.pos;
        if (!want) __place(e,69,-3,0,8.5);
        __tells.length = 0;
        let last = G.clock, before;
        for (let i=0; i<2400; i++) {
          const dx = e.pos.x-p.x, dz = e.pos.z-p.z, len = Math.hypot(dx,dz) || 1;
          let k = !want ? 0 : len>want+.3 ? 1 : len<want-.5 && want>2 ? -1 : 0, x = k*dx/len, z = k*dz/len;
          if (want && d.phase==='tell' && d.move!=='tail' && d.t<.35) { x = Math.cos(e.yaw); z = -Math.sin(e.yaw); }
          G.player.hp = 100; if (!want) G.player.iT = 1;
          __tickBed(1,{move:{x,z}});
          if (i%120===0) __dbg.fx(2);
          if (d.phase==='tell' || d.phase==='stuck') last = G.clock;
          idle = Math.max(idle,G.clock-last);
          if (d.phase==='hop' && before!=='hop') hops++;
          before = d.phase;
          if (e.pos.x<62.2 || e.pos.x>76.3 || e.pos.z< -10.8 || e.pos.z>17.4 || (e.ground && Math.abs(e.pos.y-10)>.01)) bad++;
        }
        rows.push(__tells.filter(v => v[4]===0).map(v => v[1]));
      }
      out[style] = {idle:+idle.toFixed(1),bad,hops,least:Math.min(...rows.map(v => v.length)),
        kinds:new Set(rows.map(v => v.slice(0,8).join())).size,
        three:rows.some(v => v.some((m,i) => i>1 && m===v[i-1] && m===v[i-2])),rows:rows.map(v => v.map(m => m[0]).join(''))};
    }
    return out;
  });
  ok(Object.values(orders).every(o => o.idle<6 && !o.bad && o.least>=7 && o.kinds>=4 && !o.three) && orders.close.hops>0,
    '立つ・はりつく・中くらい・遠くの4通り×5つの種。攻撃が止まらない（6秒まで）・3回続けない・順番が固まらない・跳びのいても戦う場所の中',orders);

  }
  if (!run('base')) return;
  const deaths = await page.evaluate(() => ['skip','walk','hop','tell','charge','stuck','shot'].map(at => {
    const G = PenGame;
    const e = at==='skip' || at==='walk' || at==='hop' ? __fightBed() : __attack(at==='shot' ? 'staple' : at==='stuck' ? 'triple' : 'rush');
    const d = e.data, pieces = new Set();
    e.mesh.traverse(m => { if (m.isMesh && !m.userData.ol && m.name!=='mouth-flash') pieces.add(m); });
    if (at==='walk') __tickBed(40);
    if (at==='hop') {
      __place(e,69,3,0,1.9); d.repeat = 2; d.last = 'rush'; d.t = 0;
      __bedWait(() => d.phase==='hop'); __tickBed(12);
      if (e.pos.y<10.3) throw Error('跳んでいない '+e.pos.y);
    }
    if (at==='charge') { __bedWait(() => d.phase==='charge'); __tickBed(5); }
    if (at==='stuck') {
      G.player.iT = 30;
      __bedWait(() => d.phase==='stuck' && d.buried,700);
    }
    if (at==='shot') __bedWait(() => __dbg.foeShots.some(s => s.e===e));
    // 目は上あごに付いたまま。ばらけた各部品の頂点で、布団から浮く・埋まるの両方を測る。
    const vertex = new G.THREE.Vector3();
    e.data.mad = true; e.damage(1000,G.player);
    const clear = !__bedPart('stapler-marks').visible && !__dbg.foeShots.some(s => s.e===e);
    __tickBed(56);
    const fallen = [];
    for (const m of pieces) if (m.parent===G.solo.root) {
      const v = m.geometry.attributes.position;
      m.updateWorldMatrix(true,false);
      let y = Infinity;
      for (let j=0; j<v.count; j++) y = Math.min(y,vertex.fromBufferAttribute(v,j).applyMatrix4(m.matrixWorld).y);
      fallen.push(Math.abs(y-10));
    }
    G.cine.end(); __tickBed(112);
    let visible = 0;
    G.solo.root.traverseVisible(m => { if (pieces.has(m)) visible++; });
    return {at,clear,parts:fallen.length,error:Math.max(...fallen),
      gone:!visible && !G.enemy.list.includes(e) && !__bedPart('bed-wall').visible};
  }));
  ok(deaths.every(r => r.clear && r.gone && r.parts===19 && r.error<.01),'倒すと予告・芯が消え、文房具が布団に落ちて壁とともに消える',deaths);

  const restart = await page.evaluate(() => {
    const G = PenGame;
    const clean = () => {
      __start(60.5,3.5,11);
      return [G.col.list.length,__bedPart('bed-line').visible,__bedPart('bed-wall').visible,__wave().length,
        !!G.boss.enemy,__dbg.foeShots.length];
    };
    const a = clean();
    __attack('staple'); __tickBed(45);
    const shots = __dbg.foeShots.length, b = clean();
    G.player.pos.set(66,10,3); __bedWait(() => __wave().length>0);
    return {a,b,shots,again:__wave().length};
  });
  ok(restart.shots===3 && restart.a.join()===restart.b.join() && restart.again===5,'戦闘をやめて始め直すと元どおり',restart);

  const costs = await page.evaluate(() => [3,4].map(n => {
    const G = PenGame, {renderer,scene,camera} = G, info = renderer.info;
    __fightBed(3080,n,3.5);
    __tickBed(25); __dbg.fx(2);
    const views = [];
    for (let i=0; i<8; i++) {
      __dbg.setCamYaw(i*Math.PI/4); __dbg.camTick(90);
      info.autoReset = false; info.reset(); renderer.render(scene,camera); info.autoReset = true;
      views.push([info.render.calls,info.render.triangles]);
    }
    return views;
  }));
  for (const [i,views] of costs.entries()) ok(views.every(([c,t]) => c>0 && c<=400 && t>0 && t<=140000),
    (i ? 'ホッチキス獣' : '3回目の9体')+' ゲームのカメラ8方向（影込み）',views);

  for (const name of ['start','wave','bite','staple','stuck']) {
    const url = await page.evaluate(name => {
      const G = PenGame, {renderer,scene,THREE:T} = G;
      let from, look, fov=48;
      if (name==='start') {
        __start(60.5,12,11); __tickBed(3);
        from = [55.5,15.4,15.3]; look = [66,10,9];
      } else if (name==='wave') {
        __fightBed(3080,3,5); __tickBed(35);
        from = [54,23,13]; look = [69,10,4]; fov = 54;
      } else if (name==='stuck') {
        const e = __attack('rush',69,11,0);
        G.player.pos.set(65,10,15);
        __bedWait(() => e.data.phase==='stuck'); __tickBed(8);
        from = [71.4,12.05,23]; look = [69,11.93,17.4];
      } else {
        __attack(name==='bite' ? 'rush' : 'staple');
        __tickBed(name==='bite' ? 42 : 56);
        from = [75,14,3.6]; look = [69,11.4,-.7];
      }
      __dbg.fx(2); __dbg.camTick(1);
      const cam = new T.PerspectiveCamera(fov,1.8,.1,200), size = renderer.getSize(new T.Vector2());
      cam.position.set(...from); cam.lookAt(...look);
      renderer.setSize(1296,720,false); renderer.render(scene,cam);
      const url = renderer.domElement.toDataURL();
      renderer.setSize(size.x,size.y,false);
      return url;
    },name);
    save(name,url);
  }

  // 札は実際の描画時に更新される。実時間の固定待ちにせず、試合の時計で待つ。
  const taggedAt = await page.evaluate(() => {
    __fightBed(3080,1,0);
    const foes = __wave();
    for (const [i,e] of foes.entries()) {
      e.pos.set(69+2*(i-2),10,6); e.vy = 0;
    }
    foes[1].damage(1,PenGame.player);
    __dbg.setLock(foes[3]); __dbg.setCamYaw(0); __dbg.camTick(90);
    __dbg.freeze(false);
    return PenGame.clock;
  });
  await page.waitForFunction(t => {
    if (PenGame.clock-t<.35) return false;
    __dbg.freeze(true);
    return true;
  },taggedAt,{timeout:90000});
  const tags = await page.evaluate(() => __wave().map(e => e.tag.style.display!=='none'));
  ok(tags.join()==='false,true,false,true,false','ベッドの兵は当てた敵とロックした敵だけ札を出す',tags);
});
