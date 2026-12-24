const THREE_JS = __dirname + '/.cache/three.min.js';   // run.sh が cdnjs から1回だけ取ってくる
const { chromium } = require('playwright'); const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.route('https://cdnjs.cloudflare.com/**',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(THREE_JS,'utf8')}));
 await require('./font.js')(p);
 await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(()=>window.__dbg&&__dbg.gs==='title',{timeout:20000});
 await p.keyboard.press('Enter'); await p.waitForTimeout(400); console.log('enter ->', await p.evaluate(()=>__dbg.gs));
 await p.tap('#h-set'); await p.waitForTimeout(200);
 await p.tap('#st-data'); await p.tap('#nm-edit'); await p.waitForTimeout(200); await p.fill('#nm','テスト'); await p.keyboard.press('KeyJ'); await p.tap('#nb-ok'); await p.waitForTimeout(300);
 console.log('name label', await p.textContent('#h-name'), '| J in input attacked?', await p.evaluate(()=>__dbg.fighters[0].state));
 await p.tap('#h-close'); await p.tap('#h-vs'); await p.tap('#cpu'); await p.waitForSelector('#cpugo'); await p.tap('#cpugo'); await p.waitForTimeout(600);
 console.log('player name in match', await p.evaluate(()=>__dbg.player.name));
 await p.evaluate(()=>{for (const f of __dbg.fighters) if (!f.isPlayer) f.hurt(500, __dbg.player);});
 await p.waitForFunction(()=>__dbg.gs==='end',null,{timeout:60000}); await p.waitForTimeout(300);
 console.log('after win', await p.evaluate(()=>__dbg.gs), (await p.innerText('#panel')).replace(/\n+/g,' | ').slice(0,80));
 await p.tap('#totitle'); await p.waitForTimeout(500);
 console.log('to lobby', await p.evaluate(()=>[__dbg.gs, document.body.dataset.gs, getComputedStyle(document.querySelector('#joy')).display, document.querySelector('#home').hidden, document.querySelector('#h-wins').textContent].join(' ')));
 console.log(errs.join('\n')||'NO ERRORS'); await b.close();})();
