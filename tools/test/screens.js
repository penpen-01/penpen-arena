// 新しい画面（タイトル・ホーム・そうび・ずかん）を一通り操作して、エラーと画面を確認する
const THREE_JS = __dirname + '/.cache/three.min.js';   // run.sh が cdnjs から1回だけ取ってくる
const { chromium } = require('playwright'); const fs = require('fs');
const SP = __dirname + '/out';
const out = process.argv[2] || 'sc';
const only = process.argv[3];
const sizes = { pc: { width: 1280, height: 720 }, ph: { width: 844, height: 390, mobile: 1 }, pt: { width: 390, height: 844, mobile: 1 }, se: { width: 667, height: 375, mobile: 1 } };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  for (const [k, v] of Object.entries(sizes)) {
    if (only && only !== k) continue;
    const ctx = await b.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: 1, hasTouch: !!v.mobile, isMobile: !!v.mobile });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(k + ' PAGEERR ' + e.message + '\n' + e.stack)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(k + ' ' + m.text().slice(0, 300)); });
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
    await require('./font.js')(p);
    await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
    await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 20000 });
    await p.waitForTimeout(1500);
    const shot = async n => p.screenshot({ path: `${SP}/${out}-${k}-${n}.png` });
    const click = async sel => { if (v.mobile) await p.tap(sel); else await p.click(sel); };
    await shot('title');
    await click('#title'); await p.waitForTimeout(1200);
    console.log(k, 'gs', await p.evaluate(() => __dbg.gs + ' fighters ' + __dbg.fighters.length));
    await shot('home');
    for (const c of ['#h-vs', '#h-news', '#h-solo', '#h-set', '#h-help']) {
      await click(c); await p.waitForTimeout(250);
      if (c === '#h-vs' || (k === 'pc' && c !== '#h-help') || (k === 'ph' && c === '#h-help')) await shot('card' + c.slice(3));
      await click('#h-close'); await p.waitForTimeout(100);
    }
    // ペンペンをさわる
    const tapAt = await p.evaluate(() => { const f = __dbg.player, v = f.pos.clone(); v.y += 1; v.project(__dbg.camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; });
    console.log(k, 'penguin screen', tapAt.map(x => x.toFixed(2)).join(','));
    // そうび
    await click('#h-eq'); await p.waitForTimeout(900);
    await shot('equip');
    await click('#e-pick [data-id=blizzard_blade]'); await p.waitForTimeout(500);
    console.log(k, 'weapon', await p.evaluate(() => __dbg.player.weapon + ' save ' + JSON.stringify(__dbg.save.eq)));
    await click('#e-pick [data-f=great]'); await p.waitForTimeout(200);
    console.log(k, 'filter great', await p.evaluate(() => [...document.querySelectorAll('#e-pick .wgrid .cell span')].map(e => e.textContent).join(',')));
    await shot('equip2');
    await click('#e-slots [data-k=head]'); await p.waitForTimeout(200);
    await click('#e-pick [data-id=witch]'); await p.waitForTimeout(300);
    await click('#e-slots [data-k=body]'); await p.waitForTimeout(200);
    await click('#e-pick [data-id=pack]'); await p.waitForTimeout(600);
    await click('#e-acts [data-v=skl]'); await p.waitForTimeout(500);
    await shot('equip3');
    await click('#e-pick [data-id=none]'); await p.waitForTimeout(200);
    await click('#e-slots [data-k=head]'); await p.waitForTimeout(200);
    await click('#e-pick [data-id=none]'); await p.waitForTimeout(200);
    await click('#e-slots [data-k=weapon]'); await p.waitForTimeout(200);
    await click('#e-pick [data-f=all]'); await p.waitForTimeout(100);
    await click('#e-pick [data-id=none]'); await p.waitForTimeout(700);
    console.log(k, 'naked', await p.evaluate(() => JSON.stringify(__dbg.save.eq) + ' head children ' + __dbg.player.p.head.children.length));
    await shot('equip-naked');
    await click('#e-pick [data-id=burning_sword]'); await p.waitForTimeout(100);
    await click('#e-slots [data-k=head]'); await p.waitForTimeout(100);
    await click('#e-pick [data-id=crown]'); await p.waitForTimeout(100);
    await click('#e-slots [data-k=body]'); await p.waitForTimeout(100);
    await click('#e-pick [data-id=cape]'); await p.waitForTimeout(100);
    await click('#equip [data-back]'); await p.waitForTimeout(600);
    console.log(k, 'back', await p.evaluate(() => __dbg.gs + ' ' + document.querySelector('#h-chips').textContent));
    // ずかん
    await click('#h-zukan'); await p.waitForTimeout(1000);
    await shot('zukan');
    await click('#z-list [data-id=volcano_blade]'); await p.waitForTimeout(800);
    await shot('zukan-great');
    await click('#z-hold'); await p.waitForTimeout(800);
    await shot('zukan-hold');
    await click('#z-list [data-id=spear]'); await p.waitForTimeout(500);   // 準備中の種類（ロケランは試合に入れたので槍）
    await shot('zukan-wip');
    await click('#z-tabs [data-z=head]'); await p.waitForTimeout(600);
    await click('#z-list [data-id=helm]'); await p.waitForTimeout(600);
    await shot('zukan-head');
    await click('#z-tabs [data-z=body]'); await p.waitForTimeout(600);
    await click('#z-list [data-id=wings]'); await p.waitForTimeout(400);
    await shot('zukan-body');
    await click('#zukan [data-back]'); await p.waitForTimeout(600);
    console.log(k, 'after zukan', await p.evaluate(() => [__dbg.gs, __dbg.player.weapon, __dbg.player.head, __dbg.player.body, __dbg.player.hidden, __dbg.zk.turn].join(' ')));
    if (k === 'pc') {
      // れんしゅう → やめる、CPU戦
      await click('#h-set'); await p.waitForTimeout(200);
      await click('#st-data'); await click('#nm-edit'); await p.waitForTimeout(200); await p.fill('#nm', 'テスト'); await click('#nb-ok'); await p.waitForTimeout(200);
      console.log('name', await p.evaluate(() => document.querySelector('#h-name').textContent + ' / ' + __dbg.player.name));
      await click('#h-close'); await click('#h-vs'); await p.waitForTimeout(200); await shot('vs-cpu');
      await click('#t-fri'); await p.waitForTimeout(200); await shot('vs-fri');
      await click('#tojoin'); await p.waitForTimeout(200);
      for (const n of ['1', '2', '3', 'del', '9', '9', '9']) await click(`#h-cb [data-n="${n}"]`);
      await p.keyboard.press('Backspace'); await p.keyboard.press('Digit8');
      console.log('code', await p.evaluate(() => [...document.querySelectorAll('#codev span')].map(e => e.textContent).join('')));
      await shot('join');
      await click('#jn'); await p.waitForTimeout(800);
      console.log('join msg', await p.evaluate(() => document.querySelector('#msg').textContent));
      await click('#h-close'); await p.waitForTimeout(100);
      await click('#t-prac'); await p.waitForTimeout(200); await shot('vs-prac'); await click('#prac'); await p.waitForTimeout(1500);
      console.log('practice', await p.evaluate(() => [__dbg.gs, __dbg.mode, document.querySelector('#top').textContent, document.querySelector('.slot[data-slot="0"] span').textContent].join(' | ')));
      await shot('prac');
      await click('#pausebtn'); await click('#pz-home'); await p.waitForTimeout(600);
      console.log('after quit', await p.evaluate(() => __dbg.gs));
      await click('#h-vs'); await p.waitForTimeout(200);
      await click('#cpu'); await p.waitForTimeout(300); await shot('cpu-card'); await click('#cpugo'); await p.waitForTimeout(1000);
      await p.evaluate(() => { for (const f of __dbg.fighters) if (!f.isPlayer) f.hurt(500, __dbg.player); });
      await p.waitForFunction(() => __dbg.gs === 'end', null, { timeout: 60000 }); await p.waitForTimeout(500);
      console.log('result', await p.evaluate(() => __dbg.gs + ' wins ' + JSON.stringify(__dbg.save.wins)));
      await shot('result');
      await click('#totitle'); await p.waitForTimeout(800);
      console.log('home again', await p.evaluate(() => __dbg.gs + ' ' + document.querySelector('#h-wins').textContent));
    }
    await ctx.close();
  }
  console.log(errs.join('\n') || 'NO ERRORS'); await b.close();
})();
