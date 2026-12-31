// 倒れたとき（2026-12-31。中間地点と、めざましどけい）：えらぶ画面・もどる場所・ペソ3割・2回まで・その場で起きる・戦いが始めにもどる・終わりの計算。画像 out/down-*.png。約20秒
const room = require('./solo-room.js'), OUT = __dirname+'/out/down-';
room(async (page, ok) => {
  const ev = (f,a) => page.evaluate(f,a), near = (a,b,m = 1.5) => Math.hypot(a.x-b.x,a.z-b.z)<m && Math.abs(a.y-b.y)<m;
  await ev(() => {
    const G = PenGame, P = () => G.player;
    window.__go = (n = 1, k = 6) => { for (let i=0; i<n && !__dbg.SHOP.open && G.solo.running; i++) { __dbg.step(k); if (G.solo.running) __dbg.soloTick(k/60); __dbg.fx(k/60); if (G.cine.active) G.cine.end(); } };
    // えらぶ画面が出るまで（開いている間は時計が止まる）
    window.__fall = () => { for (let i=0; i<30 && P().alive; i++) { const p = P().pos; G.enemy.area({ x:p.x,y:p.y,z:p.z },2,{ dmg:9999,kb:0,ub:true }); __go(1,2); } __go(40); return { open:__dbg.SHOP.open, alive:P().alive, run:G.solo.running, tries:G.solo.tries }; };
    window.__at = () => { const p = P(); return { x:p.pos.x, y:p.pos.y, z:p.pos.z, hp:p.hp, max:p.max, alive:p.alive, top:G.solo.top, peso:__dbg.save.peso, tries:G.solo.tries, it:__dbg.SHOP.item.clock, at:G.solo.at }; };
    window.__free = () => { P().iT = P().spawnT = 0; for (const e of G.enemy.list) if (e.name!=='おもちゃ箱キング') e.data.asleep = true; };
    window.__keys = () => { const o = {}; G.solo.root.traverse(g => { if (g.name==='key' || /key/.test(g.name)) (o[g.name] = o[g.name] || []).push([g.position.x,g.position.y,g.position.z,g.visible]); }); return o; };
    __dbg.save.peso = 1000; __dbg.SHOP.item.clock = 1; __dbg.SHOP.item.potion = 5; __dbg.SHOP.item.bomb = 1;
  });
  await ev(() => { __start(-16.5,35); __go(3); });
  const inv = await ev(() => ({ p:PenGame.player.inv.potion, b:PenGame.player.inv.bomb, s:{ ...__dbg.SHOP.item }, at:PenGame.solo.at, tries:PenGame.solo.tries }));
  ok(inv.p===2 && inv.b===1 && inv.s.potion===3 && inv.s.bomb===0,'回復薬2つ・爆弾1つを もっていく（残りは店の袋に）',inv);
  ok(inv.at && inv.at.name && inv.tries===2,'始めから 中間地点があり、2回まで',inv.at);
  // 1回目：その場で起きる
  let q = await ev(() => { PenGame.loot.pay(200); PenGame.player.pos.set(-16.5,0,40); __go(2); __free(); const a = __at(); return { a, f:__fall() }; });
  ok(q.f.open && !q.f.alive && q.f.run,'倒れると えらぶ画面が出る',q.f); await page.screenshot({ path:OUT+'pick.png' });
  { const v = await ev(() => ['#toast','#top','#boss','#place','#notes'].filter(q => getComputedStyle(document.querySelector(q)).visibility!=='hidden')); ok(!v.length,'えらぶ画面の題に、うしろの文字が重ならない',v); }
  const T = await ev(() => [...document.querySelectorAll('#shop .dbt')].map(b => [b.id,b.disabled,b.textContent])); ok(T.length===3 && T.every(t => !t[1]),'3つとも えらべる',T);
  if (!T.length) return;
  await page.click('#d-clock'); let a = await ev(() => __at());
  ok(a.alive && near(a,q.a,3) && Math.abs(a.hp-a.max/2)<=1 && a.it===0 && a.peso===1200 && a.tries===2,'めざましどけい：その場で体力はんぶん・ペソと回数は へらない',a);
  // 冒険のとちゅうの保存は「いま やめた」のと同じ中身（ペソは半分・冷凍アイテムは1つ・回復薬と爆弾は のこりだけ）。箱から出して入れなおしても回復しない
  { const s = await ev(() => { const G = PenGame, D = __dbg, own0 = { ...D.save.ice.own }, o = {}; const A = ['dice','card','bear'].filter(id => !D.save.ice.own[id]); for (const id of A) D.COOL.gain(id,true); D.COOL.wait.length = 0; G.player.inv.potion = 1; dispatchEvent(new Event('pagehide')); const v = JSON.parse(localStorage.getItem('penpen-save')); o.peso = v.peso; o.n = Object.keys(v.ice.own).length-Object.keys(own0).length; o.live = Object.keys(D.save.ice.own).length-Object.keys(own0).length; o.item = [v.shop.item.potion,v.shop.item.bomb,v.shop.bag]; o.bag = !!D.save.shop.bag; o.now = D.save.peso; G.player.inv.potion = 2;
      for (const id of A) { delete D.save.ice.own[id]; } D.COOL.run.got.length = 0; D.save.ice.fresh = []; return { ...o, A:A.length }; });
    ok(s.A===3 && s.peso===1100 && s.now===1200 && s.n===1 && s.live===3 && s.item.join()==='4,1,' && s.bag,'冒険のとちゅうの保存は「いま やめた」のと同じ中身',s); }
  // 見つけた宝箱の数：開けた数／ぜんぶ（始めからある11＋たむろ3＋お人形の家1）
  { const c = await ev(() => { const t = __run.tally(), L = __loot().chests; L.slice(0,4).forEach(c => { c.opened = true; }); return [t,__run.tally(),L.length]; }); ok(c[0][0]===0 && c[1][0]===4 && c[1][1]===15 && c[2]===11,'宝箱の数：開けた 4／ぜんぶ 15',c); }
  // 2回目：中間地点（めざましは もう使えない）
  q = await ev(() => { __dbg.SHOP.item.clock = 1; PenGame.player.pos.set(20,0,20); __go(3); __free(); const f = __fall(); return { ...f, dis:document.querySelector('#d-clock').disabled }; }); ok(q.open && q.dis,'1回の冒険で 2つ目は使えない',q);
  await page.click('#d-point'); a = await ev(() => __at());
  ok(a.alive && near(a,a.at) && a.hp===a.max && a.peso===1140 && a.tries===1,'中間地点：記録した所・体力まんたん・ひろった200の3割 60を落とす',a);
  // 鍵を取ると、そこが記録になる
  await ev(() => { __dbg.SHOP.item.clock = 0;
    window.__key = (n,at) => { if (!__dbg.ran) { __dbg.ran = 1; PenGame.player.pos.set(20,0,56); __go(4); } const G = PenGame, P = G.player, was = G.solo.at.name, [x,y,z] = __keys()[n+'-key'][0]; for (let i=0; i<260 && G.solo.at.name===was; i++) { P.hp = P.max; if (i>60 && i%3===0) P.pos.set(x,y-.6,z); else P.pos.set(...at); P.kb.set(0,0,0); P.vy = 0; __go(1,10); for (const e of G.enemy.list) if (e.alive && Math.abs(e.pos.y-P.pos.y)<4 && Math.hypot(e.pos.x-P.pos.x,e.pos.z-P.pos.z)<22) e.damage(9999,P); } G.boss.hide(); const d = G.solo.at; return { name:d.name, d:+Math.hypot(d.x-x,d.z-z).toFixed(2), y:+(d.y-y).toFixed(2), top:G.solo.top, key:document.querySelector('#solo-key')?.textContent }; }; });
  const K = []; for (const [n,at] of [['castle',[21.3,11.4,48]],['dresser',[80,26.1,40]],['tower',[-31,30,64]]]) { const r = await ev(([n,at]) => __key(n,at),[n,at]); K.push(r); ok(/かぎ/.test(r.name) && r.d<1.6,`${n} の鍵を取ると、そこが記録になる`,r); }
  // もんの前 → 大ボスの戦い。倒れると もんの前から・体力も始めから
  q = await ev(() => { const G = PenGame, P = G.player; P.pos.set(50.5,0,86); __go(12); const at = G.solo.at.name; for (let i=0; i<90 && !G.boss.enemy; i++) { P.hp = P.max; if (P.pos.x<66) P.pos.x += .6; P.pos.z = 86-(P.pos.x-50.5)*.35; __go(1,6); } const e = G.boss.enemy; if (!e) return { at,no:true }; e.damage(700,P); __go(30); __free(); const hp = e.hp; return { at,hp,f:__fall() }; });
  ok(q.f && q.f.open && q.hp<1200,'大ボスと戦って倒れた',q); if (!q.f || !q.f.open) return; await page.screenshot({ path:OUT+'boss.png' });
  await page.click('#d-point'); a = await ev(() => { const r = __at(); __go(3); return { ...r, boss:!!PenGame.boss.enemy, foes:PenGame.enemy.list.length, bar:document.body.hasAttribute('data-boss') }; });
  ok(a.alive && near(a,a.at) && /もん/.test(a.at.name) && a.tries===0 && !a.boss && !a.foes,'もんの前から やりなおし（大ボスは いなくなる）',a);
  a = await ev(() => { const G = PenGame, P = G.player; for (let i=0; i<120 && !G.boss.enemy; i++) { P.hp = P.max; if (P.pos.x<66) P.pos.x += .6; P.pos.z = 86-(P.pos.x-50.5)*.35; __go(1,6); } const e = G.boss.enemy; __go(60); return { hp:e && e.hp, max:e && e.max, moved:e && +Math.hypot(e.pos.x-76.5,e.pos.z-80).toFixed(1), vis:e && e.mesh && e.mesh.visible, st:G.solo.top }; });
  ok(Math.abs(a.hp-a.max*.85)<1 && a.hp>1000,'大ボスは 体力が15%へって もう一度 始まる',a); await page.screenshot({ path:OUT+'again.png' });
  // 3回目：もう起きられない → 結果へ
  q = await ev(() => { __free(); const bomb = PenGame.player.inv.bomb; const f = __fall(); __go(40); return { f, bomb, gs:__dbg.gs, peso:__dbg.save.peso, item:{ ...__dbg.SHOP.item }, txt:document.querySelector('#s-res')?.textContent }; });
  ok(!q.f.open && !q.f.run && q.gs==='sres','2回つづけたあとは、結果の画面へ',q); ok(q.item.potion===5 && q.item.bomb===1,'使わなかった回復薬と爆弾は もどる',q.item); await page.screenshot({ path:OUT+'end.png' });
  { const c = await ev(() => { const a = document.querySelector('.rchip.bx').textContent, s = { ...__dbg.save.solo }; document.querySelector('#s-st').click(); return [a,s.box,s.of,document.querySelector('[data-st=room] .tg').textContent]; }); ok(c[0]==='4 / 15' && c[1]===4 && c[2]===15 && /宝箱 4\/15/.test(c[3]),'結果とカードに、見つけた宝箱の数',c); }
});
