const THREE_JS = __dirname + '/.cache/three.min.js';   // run.sh が cdnjs から1回だけ取ってくる
const { chromium } = require('playwright');
const fs=require('fs');
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}); const ctx=await b.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2});
 const errs=[];
 await ctx.route('https://cdnjs.cloudflare.com/**',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(THREE_JS,'utf8')}));
 await require('./font.js')(ctx);
 const mk=async(n)=>{const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(n+' PAGEERR '+e.message)); await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(()=>window.__dbg&&__dbg.gs==='title',{timeout:20000}); await p.tap('#t-tap'); await p.waitForTimeout(300); await p.tap('#h-vs'); await p.waitForSelector('#cpu'); return p;};
 const h=await mk('H'); await h.waitForTimeout(3000);
 // stub は描画しないので背景を色付けしてパネルだけ確認
 await h.screenshot({path:__dirname+'/out/n-title.png'});
 await h.click('#t-fri'); await h.click('#mk'); await h.waitForSelector('.code'); await h.waitForTimeout(300);
 await h.screenshot({path:__dirname+'/out/n-room.png'});
 await h.click('#leave'); await h.waitForTimeout(300);
 await h.click('#cpu'); await h.waitForSelector('#cpugo'); await h.click('#cpugo'); await h.waitForTimeout(500);
 await h.waitForTimeout(25000);
 console.log(await h.evaluate(()=>[document.querySelector('#top').textContent,document.querySelector('#hpbar').getAttribute('aria-label'),getComputedStyle(document.querySelector('#ov')).display,document.querySelector('#panel').innerText.slice(0,40)].join(' / ')));
 console.log(errs.join('\n')||'NO ERRORS'); await b.close();})();
