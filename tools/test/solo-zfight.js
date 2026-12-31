// 1人用の部屋で、描いた画面が ちらつく所を探す（2026-12-31）。奥行きの計算をほんの少し変えて（far を変えて）描き、色が変わる点のかたまりを数える。
// 面の計算だけの solo-flick.js では見つからない、遠くから見たときのちらつき・動く物・ガラスも見つかる。
// argv：floor（床の格子）・high（高い所）・loot（コインや回復が置いてある道すじ）・何番目・いくつに分けるか。例「solo-zfight.js floor 0 3」（1つ約40秒。4つ同時に動かす）。名前のあとに keep で、見つかった所の画像を out/zf-*.png に残す
const room=require('./solo-room.js'), OUT=__dirname+'/out/zf-';
const args=process.argv.slice(2), SET=args[0]||'high', part=+args[1]||0, parts=+args[2]||1, keep=args.includes('keep');
const P={ floor:[], high:[] };
for(let x=-30;x<=62;x+=11.5) for(let z=2;z<=92;z+=11) P.floor.push([x,z,0]);
P.high=[[-16,1,12.1],[-16.5,10,14],[-40,-2,12.1],[-40,20,17.5],[-39,45,30.1],[-34,64,30.1],[-38,73,30.1],[-41,56,13.7],[-39,40,13.7],[-28,46,22.1],[-24,40,22.1],[-22,62,30.1],[26,44,11.5],[21,48,11.5],[12,40,6.5],[70,30,13.1],[73,40,26.1],[73,24,20],[70,13,8],[72,4,9],[80,2,9],[-34.4,56,2],[-39,56,6],[-43.6,56,8.5],[50,85,0],[70,85,0],[75,92,0]];
room(async (page, ok) => {
  
  await page.evaluate(()=>{ window.__zf=(x,z,y)=>{ const G=PenGame,R=G.renderer,gl=R.getContext(),P=G.player,out=[]; P.hp=P.max; for(const e of [...G.enemy.list]) if(Math.hypot(e.pos.x-x,e.pos.z-z)<14) e.remove();
    P.pos.set(x,y,z); P.vy=0; P.vel&&P.vel.set(0,0,0); for(let i=0;i<14;i++){ __step(1); if(G.cine.active) G.cine.end(); } const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight, A=new Uint8Array(w*h*4),B=new Uint8Array(w*h*4);
    for(let k=0;k<4;k++){ __dbg.setCamYaw(k*Math.PI/2+.35); __dbg.camTick(40); __dbg.fx(.0001); const c=G.camera,n0=c.far; 
      const draw=(n,b)=>{ c.far=n; c.updateProjectionMatrix(); R.render(G.scene,c); gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b); };
      draw(n0,A); let cnt=0; const hit=new Uint8Array(w*h); for(const m of [1.13,1.31,1.57]) { draw(n0*m,B); for(let i=0;i<w*h;i++){ const d=Math.abs(A[i*4]-B[i*4])+Math.abs(A[i*4+1]-B[i*4+1])+Math.abs(A[i*4+2]-B[i*4+2]); if(d>36) hit[i]=1; } } c.far=n0; c.updateProjectionMatrix();
      // ふちの1点のちがいは数えない：3x3 に4つ以上ある所だけ
      let sx=0,sy=0; for(let yy=1;yy<h-1;yy++) for(let xx=1;xx<w-1;xx++) { const i=yy*w+xx; if(!hit[i]) continue; let q=0; for(let a=-1;a<2;a++) for(let b=-1;b<2;b++) q+=hit[i+a*w+b]; if(q>=4){ cnt++; sx+=xx; sy+=yy; } }
      if(cnt>12){ const u=(sx/cnt)/w*2-1,v=(sy/cnt)/h*2-1; let best=null; // いちばん多い所の世界の場所
        const cells={}; for(let i=0;i<w*h;i++) if(hit[i]){ const kx=(i%w)>>4, ky=(i/w|0)>>4, key=kx+','+ky; cells[key]=(cells[key]||0)+1; } const top=Object.entries(cells).sort((a,b)=>b[1]-a[1])[0][0].split(',').map(q=>(+q+.5)*16); const ray=new G.THREE.Raycaster(); ray.setFromCamera({x:top[0]/w*2-1,y:top[1]/h*2-1},c);
        const hs=ray.intersectObject(G.scene,true).filter(q=>{let o=q.object;while(o){if(!o.visible)return false;o=o.parent;}return true;}).slice(0,4).map(q=>{let n=q.object.name,o=q.object.parent;while(!n&&o){n=o.name;o=o.parent;}return n+'@'+q.distance.toFixed(3);}); const p0=ray.ray.at(hs.length?+hs[0].split('@').pop():5,new G.THREE.Vector3());
        out.push({x,z,y,k,cnt,top:top.map(Math.round),at:p0.toArray().map(q=>+q.toFixed(2)),hs}); } }
    return out; }; });
  await page.evaluate(()=>{ __start(-16.5,35); __loot().items.length=0; __step(4); while(PenGame.cine.active) PenGame.cine.end(); });
  if(SET==='loot') P.loot=await page.evaluate(()=>{ __start(-16.5,35); const L=[]; for(const i of __loot().items){ const p=i.p||i.pos||i; if(!p||p.x===undefined) continue; if(L.every(q=>Math.hypot(q[0]-p.x,q[1]-p.z,(q[2]-p.y)*2)>5.2)) L.push([+p.x.toFixed(1),+p.z.toFixed(1),+Math.max(0,p.y-.4).toFixed(2)]); } __loot().items.length=0; return L; });
  const list=P[SET].filter((_,i)=>i%parts===part); if(!list.length) console.log('NO POINTS');
  const all=[]; for(const [x,z,y] of list){ const r=await page.evaluate(a=>__zf(...a),[x,z,y]); for(const q of r) { all.push(q); if(keep) { await page.evaluate(([k])=>{ __dbg.setCamYaw(k*Math.PI/2+.35); __dbg.camTick(40); __dbg.fx(.0001); PenGame.renderer.render(PenGame.scene,PenGame.camera); },[q.k]); await page.screenshot({path:`${OUT}${SET}-${x}_${z}_${y}_${q.k}.png`}); } } }
  all.sort((a,b)=>b.cnt-a.cnt); ok(list.length>5 && !all.length,`${SET} ${part+1}/${parts}：${list.length}か所 × 4方向で、ちらつく所がない`,all.length); for(const q of all.slice(0,25)) console.log('   '+JSON.stringify(q)); });
