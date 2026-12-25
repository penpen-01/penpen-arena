const THREE_JS = __dirname + '/.cache/three.min.js';   // run.sh が cdnjs から1回だけ取ってくる
const { chromium } = require('playwright');
const fs=require('fs');
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}); const ctx=await b.newContext({viewport:{width:640,height:360}});
 const errs=[];
 await ctx.route('https://cdnjs.cloudflare.com/**',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(THREE_JS,'utf8')}));
 await require('./font.js')(ctx);
 // 画面は撮らないので小さく描く（ソフトウェア描画は画面の大きさで重さが決まる）
 // GPU stall…：ソフトウェア描画のドライバが出す速さの注意（武器のサムネイルを作るとき）。ゲームのまちがいではないので数えない
 const mk=async(n)=>{const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(n+' PAGEERR '+e.message+'\n'+e.stack)); p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/Failed to load resource|GPU stall due to ReadPixels/.test(m.text()))errs.push(n+' CONSOLE '+m.text())}); await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(()=>window.__dbg&&__dbg.gs==='title',{timeout:20000}); await p.click('#t-tap'); await p.waitForTimeout(300); await p.click('#h-vs'); await p.waitForSelector('#cpu'); return p;};
 const h=await mk('H'), g=await mk('G');
 await h.waitForTimeout(3000);
 await h.click('#t-fri'); await h.click('#mk'); await h.waitForSelector('.code');
 const code=await h.textContent('.code');
 await g.evaluate(()=>{localStorage.setItem('penpen-name','ゲスト'); Object.assign(__dbg.save.eq,{head:'wizard',body:'pack',weapon:'great_ice'});}); await g.click('#t-fri'); await g.click('#tojoin'); for (const d of code.trim()) await g.click(`[data-n="${d}"]`); await g.click('#jn'); await g.waitForTimeout(600);
 // CPUなし（1対1）
 await h.click('#cpuf'); await h.waitForTimeout(300);
 console.log('H room:',(await h.innerText('#panel')).replace(/\n/g,' | ').slice(0,200));
 await h.click('#go'); await h.waitForTimeout(4000);
 const hud=p=>p.evaluate(()=>[document.querySelector('#top').textContent,document.querySelector('#hpbar').getAttribute('aria-label'),document.querySelector('#toast').textContent].join(' / '));
 console.log('play H',await hud(h),' G',await hud(g));
 const gear=p=>p.evaluate(()=>__dbg.fighters.map(f=>f.name+':'+[f.weapon,f.head,f.body].join('/')).join(' '));
 await h.waitForTimeout(500); console.log('gear seen by H:',await gear(h),' by G:',await gear(g));
 // ゲストをホストの方へ歩かせて攻撃（ロックオンして近づく）
 await g.bringToFront();
 await g.evaluate(()=>{const me=__dbg.player, o=__dbg.fighters.find(f=>f!==me); me.pos.set(o.pos.x+1.2,0,o.pos.z);}); await g.waitForTimeout(400);
 await g.keyboard.press('KeyL'); await g.waitForTimeout(200);
 for(let i=0;i<6;i++){await g.keyboard.press('KeyJ');await g.waitForTimeout(450);}
 await g.waitForTimeout(800);
 console.log('after G attacks: H',await hud(h),' G',await hud(g));
 // ホストが爆弾
 await h.bringToFront(); await h.keyboard.press('KeyL'); await h.keyboard.press('Digit3'); await h.waitForTimeout(1500);
 console.log('after H bomb: H',await hud(h),' G',await hud(g));
 // ホストがロケラン（宝箱の武器）：4つ目のマスで持ち替えて撃つ。ゲストの画面でも持ち替え（ポン）・ロケットが飛ぶ・残りの弾（ランプ）が届くか
 await g.evaluate(()=>{window.__rkSeen=0; const f=()=>{ if(__dbg.projs.some(x=>x.rk)) __rkSeen++; requestAnimationFrame(f);}; f();});
 await h.evaluate(()=>{__dbg.player.inv.rocket=3;}); await h.keyboard.press('Digit4'); await h.waitForTimeout(1200); await h.keyboard.press('KeyJ'); await h.waitForTimeout(1800);
 console.log('after H rocket: H',await h.evaluate(()=>__dbg.player.weapon+' ammo '+__dbg.player.ammo),' G sees',await g.evaluate(()=>{const o=__dbg.fighters.find(f=>!f.isPlayer); return o.weapon+' ammo '+o.ammo+' lamps '+(o.p.wpn.userData.lamps||[]).filter(l=>l.visible).length+' rocket '+(__rkSeen>0);}),' / H',await hud(h),' G',await hud(g));
 // 試合中にゲストが閉じる
 await g.goto('about:blank'); await h.waitForTimeout(1500);
 console.log('after G left: H',await hud(h)); console.log(await h.evaluate(()=>{const r=firebase.database().ref('rooms');return r.once('value').then(s=>JSON.stringify(s.val()).slice(0,600));}));
 await h.waitForFunction(()=>__dbg.gs==='end',null,{timeout:30000});
 console.log('H panel:',(await h.innerText('#panel')).replace(/\n/g,' | ').slice(0,120));
 await h.screenshot({path:__dirname+'/out/n-result.png'});
 await h.click('#again'); await h.waitForTimeout(500);
 console.log('H back:',(await h.innerText('#panel')).replace(/\n/g,' | ').slice(0,250));
 // 新しいゲストが入って2試合目
 const g2=await mk('G2'); await g2.waitForTimeout(2800); await g2.evaluate(()=>{localStorage.setItem('penpen-name','にばんめ'); Object.assign(__dbg.save.eq,{head:'none',body:'none',weapon:'none'});}); await g2.click('#t-fri'); await g2.click('#tojoin'); for (const d of code.trim()) await g2.click(`[data-n="${d}"]`); await g2.click('#jn'); await g2.waitForTimeout(600);
 await h.click('#go'); await h.waitForTimeout(4200);
 console.log('match2 H',await hud(h),' G2',await hud(g2)); console.log('gear2 seen by H:',await gear(h));
 await h.click('#again').catch(()=>{});
 console.log(errs.join('\n')||'NO ERRORS');
 await b.close();})();
