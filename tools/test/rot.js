// 縦持ちのスマホで、ゲームが90°回って横画面で表示され、タッチ操作の向きも合っているかを見る
const THREE_JS = __dirname + '/.cache/three.min.js';   // run.sh が cdnjs から1回だけ取ってくる
const { chromium } = require('playwright'); const fs = require('fs');
const D = __dirname + '/out/';
const out = process.argv[2] || 'rot';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [tag, vw, vh, touch] of [['pt', 390, 844, true], ['ph', 844, 390, true], ['pcp', 700, 900, false]]) {
    const ctx = await b.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
    await require('./font.js')(p);
    await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
    await p.waitForTimeout(800);
    const info = () => p.evaluate(() => ({ cls: document.documentElement.className, cw: document.getElementById('c').width, ch: document.getElementById('c').height, aspect: __dbg.camera.aspect.toFixed(2) }));
    console.log(tag, 'title', JSON.stringify(await info()));
    await p.screenshot({ path: `${D}${out}-${tag}-title.png` });
    await p.click('#title'); await p.waitForTimeout(1200);
    await p.screenshot({ path: `${D}${out}-${tag}-lobby.png` });
    console.log(tag, 'k', await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--k')));
    await p.click('#h-eq'); await p.waitForTimeout(900); await p.screenshot({ path: `${D}${out}-${tag}-equip.png` });
    await p.click('#equip [data-back]'); await p.waitForTimeout(300);
    await p.click('#h-vs'); await p.waitForTimeout(200);
    await p.click('#cpu'); await p.waitForSelector('#cpugo'); await p.click('#cpugo'); await p.waitForFunction(() => __dbg.gs === 'play', { timeout: 15000 }); await p.waitForTimeout(800);
    // スティックを「ゲーム画面の右」へ倒す（回しているときは、画面上では下向き）
    const jb = await p.locator('#joy').boundingBox(); const cx = jb.x + jb.width / 2, cy = jb.y + jb.height / 2;
    const rot = await p.evaluate(() => document.documentElement.classList.contains('rot'));
    await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(rot ? cx : cx + 30, rot ? cy + 30 : cy, { steps: 3 });
    console.log(tag, 'knob', await p.evaluate(() => document.getElementById('knob').style.transform));
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${D}${out}-${tag}-play.png` });
    await p.mouse.up();
    console.log(tag, errs.join(' | ') || 'NO ERRORS');
    await ctx.close();
  }
  await b.close();
})();
