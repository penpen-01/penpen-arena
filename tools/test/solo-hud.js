// 1人用の画面の部品どうしの重なり（2026-12-31 作者「まだまだ表示が重なってるところがあった」）。端末5つ × 状態8つで、見えている部品の四角がぶつからないか・画面からはみ出さないかを数える。約20秒
// argv：端末の名前（13・15・se・lt・pc。なしなら全部）。out/shud-<端末>-<状態>.png（keep を付けると全部残す）
const D = { 13:[844,390,47,21], 15:[932,430,59,21], se:[667,375,0,0], lt:[740,360,0,0], pc:[1280,720,0,0] }, A = process.argv.slice(2), only = A.filter(k => D[k]), keep = A.includes('keep');
const room = require('./solo-room.js'), T1 = 'ぷにぷにで 半分しか きかない！ ビー玉を 打ち返そう', T2 = 'てきを ぜんぶ たおそう 2/3', T3 = 'おんがくが とまったら うごかないで！ 2かいへ のぼろう';
// 状態：top 上の帯・toast お知らせ・boss ボスの棒・meter 時間の棒・notes 順番のしるし・place 場所の名前・st 体力の下の札の数・peso けた
const S = { futsu:{ top:T2 }, nagai:{ top:T3, toast:T1, st:4, peso:1234 }, basho:{ top:T2, place:1, toast:T1, st:2 }, boss:{ top:'', boss:1, toast:T1, st:3 }, boss2:{ top:T3, boss:1, toast:T1, place:1, st:4, peso:99999 }, meter:{ top:T3, meter:1, toast:T1 }, taiko:{ top:'おなじ じゅんに たたこう！ 3/3', notes:6, toast:T1 }, zenbu:{ top:T3, meter:1, notes:5, toast:T1, place:1, st:5, peso:99999 } };
room(async (page, ok) => {
  await page.evaluate(() => { __start(-16.5,35); __step(3); __loot().items.length = 0; });
  for (const k of only.length ? only : Object.keys(D)) {
    const [width,height,sx,sb] = D[k]; await page.setViewportSize({ width,height });
    await page.evaluate(([sx,sb]) => { let s = document.getElementById('sarea'); if (!s) { s = document.createElement('style'); s.id = 'sarea'; document.head.append(s); } s.textContent = `:root:root,html.rot:root{--sl:${sx}px;--sr:${sx}px;--st:0px;--sb:${sb}px}`; window.dispatchEvent(new Event('resize')); },[sx,sb]); await page.waitForTimeout(120);
    // ムービーの題：いちばん長い名前でも、画面とスキップのボタンに重ならない
    const film = await page.evaluate(() => { const G = PenGame, out = []; for (const t of ['ホッチキスじゅうを たおした！','けしごむ砲兵長','クリア！']) { G.cine.start(); G.cine.shot({ t:3 }); G.cine.title(t,'ホッチキスじゅうは 文房具に もどった',3); for (const q of ['b','small']) { const a = document.querySelector('#cine-t '+q), g = document.createRange(); g.selectNodeContents(a); const r = g.getBoundingClientRect(), k = document.querySelector('#cine-skip').getBoundingClientRect(); if (r.left<0 || r.right>innerWidth || (r.right>k.left && r.bottom>k.top && r.top<k.bottom)) out.push([t,q,Math.round(r.left),Math.round(r.right),Math.round(k.left)]); } G.cine.end(); } return out; });
    ok(!film.length,`${k} ムービーの題`,film);
    // 弱点の札（「2ばい！」）が、ボスの名前・お知らせ・上の帯に重ならない（札は #boss の ::after）
    const chip = await page.evaluate(() => { const G = PenGame, $ = s => document.querySelector(s), out = []; for (const [name,sub,x,say] of [['おもちゃ箱キング','子供部屋の王さま','2ばい！','かべに ぶつかった！ いまだ！'],['巨大ホッチキスじゅう','ベッドの ぬし','2ばい！',''],['けしごむ砲兵長','ビー玉の とうの ばんにん','1.5ばい！',''],['みはりの たいちょう','おしろの ばんにん','1.5ばい！','']]) { const e = G.enemy.add({ name:'x', x:G.player.pos.x+3, z:G.player.pos.z, y:20, hp:100 }); G.boss.show(e,{ name,sub }); G.solo.top = 'まえの はぐるまを たたこう！'; G.boss.open(true,x); __dbg.toast(say); __dbg.updateHud(); __dbg.updateHud(); const b = $('#boss'), B = b.getBoundingClientRect(), c = getComputedStyle(b,'::after'), w = parseFloat(c.width)+parseFloat(c.paddingLeft)+parseFloat(c.paddingRight), L = B.right-parseFloat(c.right)-w, T = B.top+parseFloat(c.top), hit = (n,q) => { if (!q || getComputedStyle(q).visibility==='hidden') return; const g = document.createRange(); g.selectNodeContents(q); const r = g.getBoundingClientRect(); if (r.width && r.right>L && r.bottom>T+1 && r.top<T+16) out.push([name,n,Math.round(r.right),Math.round(L)]); }; hit('名前',b.querySelector('.bn small')); hit('お知らせ',say && b.querySelector('.bs')); hit('帯',$('#top')); G.boss.hide(); e.remove(); __dbg.toast(''); } return out; });
    ok(!chip.length,`${k} 弱点の札`,chip);
    for (const n in S) {
      const bad = await page.evaluate(([q,sx,sb]) => {
        const G = PenGame, P = G.player, $ = s => document.querySelector(s); G.notes(null); G.boss.hide(); G.meter.hide();  $('#place').innerHTML = ''; G.solo.top = q.top; __dbg.toast(q.toast || ''); if (!q.toast) $('#toast').style.opacity = 0;
        __dbg.SOLO.buffs.length = 0; P.burnT = P.slowT = P.shockT = 0; const st = q.st || 0; if (st>0) P.burnT = 9; if (st>1) P.slowT = 9; if (st>2) __dbg.SOLO.buffs.push({ t:14, label:'こうげき', o:{} }); if (st>3) __dbg.SOLO.buffs.push({ t:12, label:'スタミナ', o:{ staFree:true } }); if (st>4) P.shockT = 9;
        if (q.peso) { G.loot.peso = q.peso; document.querySelector('#solo-peso span').textContent = q.peso; }
        if (q.boss) { const e = G.enemy.list.find(e => e.alive); e.name = 'おもちゃ箱キング'; __dbg.bossShow(e,{ sub:'こわがりな おもちゃの 王さま', marks:[.5] }); } if (q.meter) G.meter.show({ name:"ぜんまい", get:() => .6, text:() => "あと 42びょう" });
        if (q.notes) G.notes(Array.from({ length:q.notes },(_,i) => ({ shape:i%4, color:['#e55','#5b5','#59f','#fc4'][i%4], state:i<2 ? 'on' : 'next' }))); if (q.place) G.fx.place('クレーンの はこ','タイミングよく とびのろう');
        __dbg.updateHud(); __dbg.updateHud();
        const vis = e => { if (!e || !e.checkVisibility()) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect(); return r.width>1 && r.height>1 && c.visibility!=='hidden' && (e.id==='toast' ? !!q.toast : true) ? r : null; };
        const L = []; const add = (n,e) => { const r = vis(e); if (r) L.push([n,r.left,r.top,r.right,r.bottom]); };
        add('体力',$('#hp .hpb')); add('帯',$('#top')); add('ボスの棒',$('#boss')); add('しるし',$('#notes')); add('お知らせ',$('#toast')); add('場所',$('#place b')); add('場所のひとこと',$('#place small') || $('#place span')); add('かぎ',$('#solo-key')); add('ペソ',$('#solo-peso')); add('地図',$('#map')); add('ポーズ',$('#pausebtn')); add('スティック',$('#joy'));
        document.querySelectorAll('#st span').forEach(e => add('札「'+e.textContent+'」',e)); document.querySelectorAll('#game>.btn,.btn.hud').forEach(e => add('ボタン'+e.id,e)); document.querySelectorAll('.slot').forEach((e,i) => add('マス'+i,e));
        const out = [], mid = /帯|ボスの棒|しるし|お知らせ|場所|札|かぎ|ペソ|地図|体力/; for (let i=0; i<L.length; i++) { const a = L[i]; if (mid.test(a[0]) && (a[1]<sx-2 || a[3]>innerWidth-sx+2 || a[2]<-1)) out.push(a[0]+' が 画面のはしから 出る'); for (let j=i+1; j<L.length; j++) { const c = L[j]; if (!mid.test(a[0]) && !mid.test(c[0])) continue; const w = Math.min(a[3],c[3])-Math.max(a[1],c[1]), h = Math.min(a[4],c[4])-Math.max(a[2],c[2]); if (w>1.5 && h>1.5) out.push(`${a[0]}×${c[0]} ${w.toFixed(0)}×${h.toFixed(0)}`); } }
        if (q.boss && q.toast) { const e = $('#boss .bs'); if (!e.checkVisibility() || e.textContent!==q.toast || e.scrollWidth>e.clientWidth+1) out.push('ボスの棒の中の お知らせ '+e.textContent+' '+e.scrollWidth+'/'+e.clientWidth); }
        return out;
      },[S[n],sx,sb]);
      ok(!bad.length,`${k} ${n}`,bad); if (bad.length || keep) await page.screenshot({ path:`${__dirname}/out/shud-${k}-${n}.png` });
    }
  }
});
