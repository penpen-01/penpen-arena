const THREE_JS = __dirname + '/.cache/three.min.js';   // run.sh が cdnjs から1回だけ取ってくる
const { chromium } = require('playwright');
const fs=require('fs');
const out=process.argv[2]||'p';
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,hasTouch:true,isMobile:true});
 const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); p.on('console',m=>{if(m.type()==='error'&&!/Failed to load/.test(m.text()))errs.push(m.text().slice(0,300))});
 await p.route('https://cdnjs.cloudflare.com/**',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(THREE_JS,'utf8')}));
 await require('./font.js')(p);
 await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(()=>window.__dbg&&__dbg.fighters.length===4,{timeout:20000});
 await p.waitForTimeout(500);
 await p.screenshot({path:`${__dirname}/out/${out}-title.png`});
 await p.tap('#title'); await p.waitForTimeout(300); await p.tap('#h-vs'); await p.waitForSelector('#cpu'); await p.tap('#cpu'); await p.waitForSelector('#cpugo'); await p.tap('#cpugo'); await p.waitForTimeout(2500);
 console.log('calls',await p.evaluate(()=>JSON.stringify(__dbg.renderer.info.render)), 'prog', await p.evaluate(()=>__dbg.renderer.info.programs.length));
 await p.screenshot({path:`${__dirname}/out/${out}-play1.png`});
 // 敵の近くへ移動してロックオン
 await p.evaluate(()=>{const me=__dbg.player,o=__dbg.fighters[1];me.pos.set(o.pos.x+3,0,o.pos.z+1);});
 await p.waitForTimeout(300);
 await p.keyboard.press('KeyL'); await p.waitForTimeout(900);
 await p.screenshot({path:`${__dirname}/out/${out}-play2.png`});
 await p.keyboard.press('KeyJ'); await p.waitForTimeout(120);
 await p.screenshot({path:`${__dirname}/out/${out}-play3.png`});
 console.log(errs.join('\n')||'NO ERRORS'); await b.close();})();
