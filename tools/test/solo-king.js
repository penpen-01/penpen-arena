// おもちゃ箱キングの新しい戦い（2026-12-31）。argv：move（技ごと）・bot（ロボットが9回あそぶ。上手さ3つ）・shot（画像 out/king-*.png）。なしなら move と bot。
const { chromium } = require('playwright'), fs = require('fs'), out = __dirname+'/out/king-', run = n => process.argv.length<3 || process.argv.includes(n);
(async () => {
  const b = await chromium.launch({ args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] }); let ng = 0; const errs = [], ok = (c,t,v = '') => { console.log(c ? 'OK' : 'NG',t,JSON.stringify(v)); if (!c) ng++; };
  const page = await b.newPage({ viewport:{ width:844,height:390 }, hasTouch:true, deviceScaleFactor:+process.env.DPR || 1 }); page.on('pageerror',e => errs.push(e.message)); page.on('console',m => { if ((m.type()==='error' && !/Failed to load/.test(m.text())) || m.text().includes('[solo.js]')) errs.push(m.text().slice(0,300)); });
  await page.route('https://cdnjs.cloudflare.com/**',r => r.fulfill({ contentType:'application/javascript', path:__dirname+'/.cache/three.min.js' })); await require('./font.js')(page); await require('./solo-room.js').prepare(page);
  const ev = (f,a) => page.evaluate(f,a);
  try {
    await page.goto('http://localhost:8765/index.html?mock'); await page.waitForFunction(() => window.__dbg && __dbg.gs==='title',null,{ timeout:60000 }); await page.click('#t-tap'); await page.click('#h-solo'); await page.waitForSelector('#solo-go'); await page.evaluate(require('./solo-climb.js'));
    await ev(() => {
      const G = PenGame, E = G.enemy, start = G.solo.start, R = { x:71,z:80,r:14 }; __dbg.freeze(true); window.__soloSeed = 3080;
      G.solo.start = run => { window.__run = run; run.spawn = { x:50.4,y:0,z:86,yaw:Math.PI/2 }; return start(run); };
      window.__step = (n = 1, input) => { for (let i=0; i<n; i++) { __dbg.step(1,input); if (G.solo.running) __run.update(1/60,G); if (++__n%6===0) __dbg.fx(.1); } }; window.__n = 0; window.__reach = 4.2;
      window.__obj = n => G.solo.root.getObjectByName(n);
      window.__fight = (dist = 5, stage = 0) => { if (G.solo.running) G.solo.end('quit'); document.querySelector('#solo-go').click(); for (const e of E.list) e.damage(100); __step(121); __dresserKey(); __castleKey(); __towerKey(); __step(); G.player.pos.set(50.4,0,86); __step(); __step(65); for (let i=0; i<200 && !G.cine.active; i++) __step(1,{ move:{ x:.95,z:-.3 } }); G.cine.end(); __step(2);
        const e = window.__e = G.boss.enemy; for (let s=0; s<stage; s++) { e.damage(1e5,G.player); for (let i=0; i<900 && !(e.data.stage===s+1 && e.data.phase==='walk'); i++) { G.player.hp = 100; __step(); } } e.pos.set(R.x+5.5,0,R.z); G.player.pos.set(e.pos.x-dist,0,e.pos.z); e.yaw = -Math.PI/2; G.player.hp = 100; return e; };
      window.__until = (f,max = 900,input) => { for (let i=0; i<max; i++) { if (f(__e.data,__e)) return i/60; __step(1,typeof input==='function' ? input(i) : input); } throw new Error('時間切れ '+f+JSON.stringify(__e.data)); };
      window.__force = (m,phase = 'tell') => { __e.data.next = m; return __until(d => d.move===m && d.phase===phase); };
      window.__balls = () => ['king-ball','king-iron'].map(__obj).filter(m => m.visible);
      window.__hit = (n = 5) => { const h = __e.hp; __e.damage(n,G.player); return +(h-__e.hp).toFixed(2); };
    });
    if (run('move')) {
      let r = await ev(() => { const G = PenGame, e = __fight(9), P = G.player; __force('rush'); const bar = +__obj('king-line').scale.z.toFixed(1); P.pos.z += 5; __until(d => d.phase==='daze'); __step(40); const t = __e.data.time, open = document.querySelector('#boss').classList.contains('open'), core = __obj('king-core').visible, a = e.yaw; P.pos.set(e.pos.x+4.4*Math.sin(a),0,e.pos.z+4.4*Math.cos(a)); const front = __hit(); P.pos.set(e.pos.x-4.4*Math.sin(a),0,e.pos.z-4.4*Math.cos(a)); const back = __hit(); const rest = __until(d => d.phase!=='daze'); return { bar,open,core,front,back,rest:+(t+rest).toFixed(2),shut:!document.querySelector('#boss').classList.contains('open'),top:G.solo.top }; });
      ok(r.open && r.core && r.front===10 && r.back===5 && Math.abs(r.rest-3.4)<.05 && r.shut && !r.top,'突進をよけると 壁にぶつかって目を回す・正面だけ2倍',r);
      r = await ev(() => { __fight(9); const P = PenGame.player; __force('rush'); __until(d => d.phase==='rest'); return { hp:P.hp,phase:__e.data.phase,open:document.querySelector('#boss').classList.contains('open') }; }); ok(r.hp===88 && !r.open,'突進が当たったときは、弱点は出ない',r);
      r = await ev(() => { __fight(10); const P = PenGame.player, o = {}; __force('ball'); __until(() => __balls().length>0); __step(8); o.road = !!__obj('king-ball').visible; const m = PenGame.enemy.list.find(e => e.name==='ゴムまり'); o.bat = m.bat; const hp = __e.hp; P.yaw = Math.PI/2; __until(d => d.phase==='daze',200,i => { const m = __obj('king-ball'); return { move:{ x:0,z:0 },attack:m.visible && m.position.x-P.pos.x<__reach && i%9===0 }; }); o.dmg = hp-__e.hp; o.bats = __e.data.bats; o.left = __balls().length; o.foes = PenGame.enemy.list.length; return o; }); ok(r.bat && r.dmg===60 && r.bats===1 && !r.left && r.foes===1,'ゴムまりを打ち返すと 60ダメージ・目を回す',r);
      r = await ev(() => { __fight(10); let P = PenGame.player; const o = {}; __force('ball'); __until(() => __balls().length>0); const hp = P.hp; __until(() => !__balls().length); o.dmg = hp-P.hp; __fight(3.6); P = PenGame.player; __e.data.next = 'ball'; __until(d => d.phase==='hop'); __until(d => d.phase==='tell'); o.gap = +Math.hypot(P.pos.x-__e.pos.x,P.pos.z-__e.pos.z).toFixed(1); return o; }); ok(r.dmg===10 && r.gap>7.5,'玉に当たると10・近いときは 跳びのいてから',r);
      r = await ev(() => { const o = {}, e = __fight(6), P = PenGame.player; P.hp = 100; e.damage(1e5,P); o.hp = e.hp; __step(2); o.phase = e.data.phase; o.guard = __hit(50); __until(d => d.phase==='rain'); o.rain = e.data.stage; let n = 0, gap = 99, hurt = P.hp; __until(d => d.phase==='rest',900,() => { const m = __obj('rain-area'); n = Math.max(n,m.count); return {}; }); o.n = n; o.hurt = hurt-P.hp; return o; });
      ok(Math.abs(r.hp-1600*2/3)<1 && r.phase==='roar' && r.guard===0 && r.rain===1 && r.n>=7 && r.hurt>0 && r.hurt<=24,'2/3 で ほえて（その間は効かない）おもちゃの雨。立ち止まると当たる・1発で段をとばせない',r);
      r = await ev(() => { const o = {}; __fight(8,2); const P = PenGame.player; o.hp = __e.hp; __force('rush'); let runs = 0, was = ''; __until(d => { if (d.phase==='charge' && was!=='charge') runs++; was = d.phase; return d.phase==='daze' || d.phase==='rest'; },900,() => { P.hp = 100; const d = __e.data; if (d.phase==='tell') { const a = __e.yaw; P.pos.set(71-6*Math.cos(a),0,80+6*Math.sin(a)); } return {}; }); o.runs = runs; o.end = __e.data.phase;
        __until(d => d.phase==='walk',900); __force('jump'); let jumps = 0; was = ''; __until(d => { if (d.phase==='tell' && was!=='tell') jumps++; was = d.phase; P.hp = 100; return d.phase==='rest'; }); o.jumps = jumps; __until(d => d.phase==='walk'); __force('ball'); const kinds = []; __until(d => { P.hp = 100; for (const m of __balls()) if (!kinds.includes(m.name)) kinds.push(m.name); return d.phase==='rest'; }); o.kinds = kinds; return o; });
      ok(Math.abs(r.hp-1600/3)<1 && r.runs===3 && r.end==='daze' && r.jumps===3 && r.kinds.join()==='king-iron,king-ball','1/3 から：突進3回・ジャンプ3回・鉄の玉とゴムまり',r);
      r = await ev(() => { __fight(5,1); const e = __e, P = PenGame.player; __force('triple'); __until(d => { P.hp = 100; return d.phase==='stuck'; }); const o = { phase:e.data.phase }; e.damage(1e5,P); __step(2); o.next = e.data.phase; o.hp = e.hp; __until(d => d.phase==='walk',900); e.damage(1e5,P); __step(5); o.alive = e.alive; o.slow = 1; return o; }); ok(r.next==='roar' && Math.abs(r.hp-1600/3)<1 && !r.alive,'ささっている間に段が上がってもよい・さいごは倒れる',r);
    }
    if (run('move')) {   // 壁にぶつかったあと、本当に前へ回れるか（2倍は前だけなので）。8つの向き
      const r = await ev(() => { const G = PenGame, R = []; for (let k=0; k<8; k++) { const e = __fight(9), P = G.player, a = k*Math.PI/4; e.pos.set(71-6*Math.sin(a),0,80-6*Math.cos(a)); P.pos.set(71+3*Math.sin(a),0,80+3*Math.cos(a)); __e.data.next = 'rush'; __until(d => d.move==='rush' && d.phase==='tell',900,() => { P.pos.set(71+3*Math.sin(a),0,80+3*Math.cos(a)); P.hp = 100; return {}; }); __step(40); P.pos.set(71-9*Math.sin(a+.7),0,80-9*Math.cos(a+.7)); __until(d => d.phase==='daze' || d.phase==='rest'); __step(30); if (e.data.phase!=='daze') { R.push([k,e.data.phase]); continue; }
        let free = 0, two = 0; for (let q=-60; q<=60; q+=15) { const t = e.yaw+q*Math.PI/180, x = e.pos.x+4.2*Math.sin(t), z = e.pos.z+4.2*Math.cos(t); P.pos.set(x,0,z); P.vy = 0; P.hp = 100; __step(3); if (Math.hypot(P.pos.x-x,P.pos.z-z)<.7) { free++; if (__hit()===10) two++; } } R.push([k,'daze',free,two]); } return R; });
      ok(r.every(v => v[1]==='daze' && v[2]>=5 && v[3]>=5),'壁にぶつかったキングの前へ、8つの向きどれでも回れる',r);
    }
    if (run('bot')) {
      const games = await ev(() => { const G = PenGame, R = []; let rnd = 7; const rr = () => (rnd = rnd*16807%2147483647)/2147483647;
        for (const [name,skill] of [['うまい',.92],['ふつう',.65],['へた',.35]]) for (let k=0; k<3; k++) {
          window.__soloSeed = 100+k*37; rnd = 7+k*991; const e = __fight(7), P = G.player, p = P.pos, seen = {}, open = { daze:0,stuck:0 }, log = { hurt:{} }; P.setWeapon?.('iron_sword',true); e.pos.set(76.5,0,80); let t = 0, was = '', dec = '', go = false, hp = P.hp, atk = 0, side = 1, swings = 0;
          for (; t<60*300 && e.alive && P.alive; t++) {
            const d = e.data, x = p.x-e.pos.x, z = p.z-e.pos.z, l = Math.hypot(x,z) || 1, id = d.move+d.phase+d.count+Math.round(d.time*0); if (d.phase!==was) { if (d.phase==='tell' && d.count===1 || d.phase==='rain') seen[d.move] = (seen[d.move] || 0)+1; if (open[d.phase]!==undefined) open[d.phase]++; was = d.phase; }
            const inp = { move:{ x:0,z:0 } }, u = Math.sin(e.yaw), v = Math.cos(e.yaw); if (dec!==id) { dec = id; go = rr()<skill; side = x*v-z*u>=0 ? 1 : -1; if (Math.hypot(p.x+side*v*4-71,p.z-side*u*4-80)>12) side = -side; }
            const ball = G.enemy.list.find(q => (q.name==='ゴムまり' || q.name==='てつの玉') && q.alive), bx = ball ? p.x-ball.pos.x : 0, bz = ball ? p.z-ball.pos.z : 0, bl = Math.hypot(bx,bz) || 1; let done = false;
            if (ball && !go) {} else if (ball && ball.bat && bl<9) { P.yaw = Math.atan2(-bx,-bz); if (bl<4.2 && t-swings>18) { inp.attack = true; swings = t; } else inp.move = { x:0,z:0 }; done = true; } else if (ball && ball.name==='てつの玉' && bl<9) { const w = ball.vel ? 1 : 1; inp.move = { x:bz/bl*side,z:-bx/bl*side }; done = true; }
            else if (go && d.move==='rush' && (d.phase==='tell' || d.phase==='charge')) { inp.move = { x:v*side,z:-u*side }; done = Math.abs(x*v-z*u)<4.5; }
            else if (go && (d.move==='slam' || d.move==='triple') && d.phase==='tell') { inp.move = { x:v*side,z:-u*side }; done = true; }
            else if (go && d.move==='spin' && (d.phase==='tell' || d.phase==='spin')) { inp.move = { x:x/l,z:z/l }; done = l<6; }
            else if (go && d.move==='jump') { const m = __obj('king-target').position; if (d.phase==='tell') { const a = p.x-m.x,b = p.z-m.z,c = Math.hypot(a,b) || 1; if (c<4) { inp.move = { x:a/c,z:b/c }; done = true; } } else { const w = __obj('king-shock'); if (w.visible && l>w.scale.x && l-w.scale.x<2.2) inp.jump = true; } }
            else if (go && __obj('rain-area').count) { const M = new G.THREE.Matrix4(), V = new G.THREE.Vector3(), A = __obj('rain-area'); let near = null, nd = 99; for (let i=0; i<A.count; i++) { A.getMatrixAt(i,M); V.setFromMatrixPosition(M); const q = Math.hypot(p.x-V.x,p.z-V.z); if (q<nd) { nd = q; near = V.clone(); } } if (nd<2.2) { inp.move = { x:(p.x-near.x)/nd || 1,z:(p.z-near.z)/nd }; done = true; } }
            if (go && d.move==='ball' && /hop|tell|gap/.test(d.phase)) { const m = Math.min(1,8/l); if (l<8) inp.move = { x:x/l,z:z/l }; done = true; }
            if (!done) { const want = /daze|stuck|walk|rest/.test(d.phase) ? { x:e.pos.x+u*3.6,z:e.pos.z+v*3.6 } : { x:e.pos.x+x/l*3.4,z:e.pos.z+z/l*3.4 }, a = want.x-p.x, b = want.z-p.z, c = Math.hypot(a,b); if (c>.5) inp.move = { x:a/c,z:b/c }; else { inp.move = { x:-x/l*.1,z:-z/l*.1 }; if (++atk%16===0) inp.attack = true; } }
            if (Math.hypot(p.x-71,p.z-80)>12.6 && !done) { inp.move.x -= (p.x-71)*.05; inp.move.z -= (p.z-80)*.05; }
            __step(1,inp); if (P.hp<hp) { const m = d.move; log.hurt[m] = (log.hurt[m] || 0)+Math.round(hp-P.hp); } hp = P.hp; if (P.alive && P.hp<100*0) P.hp = 100;
          }
          R.push({ name,win:!e.alive && P.alive,t:Math.round(t/60),hp:Math.round(P.hp),left:Math.round(e.hp),stage:e.data.stage,open,bats:e.data.bats,seen,hurt:log.hurt }); }
        return R; });
      for (const g of games) console.log('  ',JSON.stringify(g)); const w = n => games.filter(g => g.name===n && g.win).length; const cut = n => Math.round(games.filter(g => g.name===n).reduce((s,g) => s+1600-g.left,0)/3); ok(cut('うまい')>=950 && cut('うまい')>cut('ふつう') && games.filter(g => g.name==='うまい').every(g => g.stage>0 && g.open.daze+g.open.stuck>1),'1羽ぶんで けずった体力（よけるだけ・スキルとガードなし・強化なし・アイアンソード。前のキングでは 720・520・390）と、弱点が出た回数',{ うまい:cut('うまい'),ふつう:cut('ふつう'),へた:cut('へた'),win:[w('うまい'),w('ふつう'),w('へた')] });
    }
    if (run('shot')) {
      const pic = async (n,f) => { await ev(f); await page.waitForTimeout(120); await page.screenshot({ path:out+n+'.png' }); };
      const cam = () => { PenGame.player.hp = 100; __dbg.setLock(__e); __dbg.camTick(70); __dbg.fx(.02); };
      await ev(() => { window.__cam = () => { PenGame.player.hp = 100; __dbg.setLock(__e); __dbg.camTick(70); __dbg.fx(.02); }; __fight(8); });
      await pic('rush',() => { __force('rush'); __step(38); __cam(); }); await pic('daze',() => { PenGame.player.pos.z += 5; __until(d => d.phase==='daze'); __step(50); const a = __e.yaw; PenGame.player.pos.set(__e.pos.x+5*Math.sin(a+.3),0,__e.pos.z+5*Math.cos(a+.3)); __cam(); });
      await pic('road',() => { __fight(10); __force('ball'); __step(44); __cam(); }); await pic('ball',() => { __until(() => __balls().length>0); __step(22); __cam(); }); await pic('roar',() => { __e.damage(1e5,PenGame.player); __until(d => d.phase==='roar'); __step(50); __cam(); });
      await pic('rain',() => { __until(d => d.phase==='rain' && d.count>=2); __step(24); __cam(); }); await pic('iron',() => { __fight(9,2); __force('ball'); __until(() => __balls().some(m => m.name==='king-iron')); __step(12); __cam(); });
      await pic('slam',() => { __until(d => d.phase==='walk'); PenGame.player.pos.set(__e.pos.x-5,0,__e.pos.z); __force('slam'); __step(24); __cam(); }); await pic('hit',() => { __until(d => d.phase==='rest'); __step(3); __cam(); });
    }
    ok(!errs.length,'エラーなし',errs);
  } catch (e) { console.log('NG 止まった',e.message.slice(0,600),errs.slice(0,3)); ng++; }
  await b.close(); console.log(ng ? 'NG '+ng : 'ALL OK'); process.exit(ng ? 1 : 0);
})();
