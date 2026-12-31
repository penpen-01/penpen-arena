// 部屋のでたらめな所に置いて走り回らせ、25秒たっても 5m 動けない所・落ちる所（はまり）を探す（2026-12-31）。argv：種（ふだんは 1）・秒（ふだんは 60）。
// たいこの部屋のように、もともと せまい部屋は出ることがある（場所を見て判断する）
const room=require('./solo-room.js');
room(async (page,ok) => { const [seed,sec]=[+process.argv[2]||1,+process.argv[3]||60];
  await page.evaluate(() => { __start(-16.5,35); __step(3); window.__pk = []; window.__n = 0; });
  const t0=Date.now(); let s=seed*7919+13;
  while (Date.now()-t0<sec*1000) { s=(s*16807)%2147483647; await page.evaluate(s => { const G=PenGame,P=G.player,R=()=>(s=(s*16807)%2147483647)/2147483647; if (!G.solo.running) { __start(-16.5,35); return; }
    const q=n=>{ for (let i=0;i<n;i++) { if (__dbg.SHOP.open||__dbg.COOL.open) { __dbg.COOL.close(); } } };
    let x,z,y,ok=false; for (let t=0;t<60&&!ok;t++) { x=-46+R()*136; z=-13+R()*113; y=G.col.groundAt(x,z,[1,1,1,5,9,14,28][R()*7|0]); ok = y>=0 && [[.5,0],[-.5,0],[0,.5],[0,-.5]].every(([a,b])=>Math.abs(G.col.groundAt(x+a,z+b,y+1)-y)<.05); } if (!ok) return;
    if (P.lad||P.clb||P.hng||P.sld||!P.alive) { window.__re=(window.__re||0)+1; __start(-16.5,35); __step(3); return; } P.pos.set(x,y+.02,z); P.vy=0; P.kb.set(0,0,0); P.vel.set(0,0,0); for (let i=0;i<4;i++) __dbg.step(1,{}); const x0=P.pos.x,y0=P.pos.y,z0=P.pos.z; let far=0,mx=1,mz=0,run=false,left=0,bad=null,top=0;
    for (let i=0;i<1500 && far<5;i++) { if (left--<=0) { const a=R()*6.283; mx=Math.sin(a); mz=Math.cos(a); left=10+R()*70|0; run=R()<.4; } P.hp=P.max; P.iT=1; P.sta=100; const j=R()<.03, d=R()<.012; __dbg.step(1,{ move:{x:mx,z:mz}, jump:j, dash:run, dodge:d }); if (i%4===0) { __run.update(4/60,G); if (G.cine.active) G.cine.end(); for (const e of G.enemy.list) if (e.name!=='x' && e.alive) e.data.asleep = true; } q(1); if (!G.solo.running) return;
      if (!isFinite(P.pos.x+P.pos.y+P.pos.z)||P.pos.y<-1) { bad='落ちた '+P.pos.toArray().map(v=>+v.toFixed(1)); break; } far=Math.max(far,Math.hypot(P.pos.x-x0,P.pos.z-z0)); top=Math.max(top,P.pos.y-y0); }
    __n++; if (bad || far<5) __pk.push([x0,y0,z0].map(v=>+v.toFixed(1)).join(',')+' far '+far.toFixed(1)+' top '+top.toFixed(1)+(bad?' '+bad:'')+' いま '+P.pos.toArray().map(v=>+v.toFixed(1)).join(',')+' '+G.solo.top+(P.lad?' はしご':'')+(P.clb?' よじ':'')+(P.sld?' 滑':'')); },s); }
  const n=await page.evaluate(()=>__n), L=(await page.evaluate(()=>__pk)).filter(q=>!/たたこう|おてほん|たいこ/.test(q)); ok(n>50 && L.length<=1,`${n}か所から走って、出られない所がない（1つまでは ぐうぜん）`,L); });
