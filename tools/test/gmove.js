// 監修用：装備の移動のモーションを、試合の画面でコマ送りにして並べる（列＝時間・行＝見る向き）
// argv：体 出力の頭 場面 武器 [コマの間（1/60秒いくつ分）]。場面＝run（走り続けた1周）・start（歩き出し）・dash・side（ロックして横へ）・turn（折り返し）・stop・brace（キャタピラの踏んばり）・reelR／reelL（ロックして右／左へ回避したあとの、ローラーのよろけ）・skid／skidB（全速から横／ななめうしろへ曲がって、ドリフトのまま止まったときのよろけ）
const fs = require('fs'), { chromium } = require('playwright');
const [body = 'body_roller_dash', pre = 'gm', scene = 'run', wpn = 'iron_sword', every = '8', views = 'back,side,front'] = process.argv.slice(2), N = 8;
const VW = { back: ['うしろ（試合のカメラ）', 0, 4.2, 2.1], side: ['横', Math.PI / 2, 3.8, 1.1], front: ['前', Math.PI, 3.9, 1.1], diag: ['ななめうしろ', .8, 4, 1.6] };
if (/^(reel|skid)/.test(scene)) for (const k in VW) VW[k][2] *= 1.32;   // 剣を上げるので少し引く
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [], W = 300, H = 300;
  const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 20000 });
  await p.setViewportSize({ width: 844, height: 390 }); await p.keyboard.press('Enter'); await p.waitForTimeout(300); await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForFunction(() => __dbg.gs === 'play', { timeout: 20000 });
  await p.setViewportSize({ width: W, height: H });
  await p.addStyleTag({ content: '#game > :not(canvas), #hud, .tag, .dmg, .lab, #rot { display: none !important }' });
  const info = await p.evaluate(([body, scene, wpn]) => {
    const D = __dbg, G = D.GIM, me = D.player, foe = D.fighters[1], LZ = 36; D.freeze(true); D.fighters.forEach(f => { if (f !== me) { f.pos.set(60 + f.slot * 4, 0, 60); f.sync(); f.update = () => {}; } });   // LZ：柵の外の何もない所
    me.setGear('none', body); me.setWeapon(wpn, true); me.pos.set(-20, 0, LZ); me.yaw = Math.PI / 2; me.iT = me.spawnT = 0; D.setLock(null);
    const go = window.__go = (n, i) => { for (let j = 0; j < n; j++) { D.step(1, i); D.fx(1 / 60); if (window.__wrap && me.pos.x > 14) me.pos.x -= 28; } };
    const E = { move: { x: 1, z: 0 } }; window.__in = E; go(20, {});
    window.__fix = scene === 'run' || scene === 'start' || scene === 'side'; if (scene === 'start') me.pos.set(.5, 0, 13);
    if (scene === 'run') { go(150, E); me.pos.set(.5, 0, 13); go(1, E); } else if (scene === 'dash') { go(100, E); window.__in = { ...E, dash: true }; go(40, window.__in); me.pos.set(-5.5, 0, 13); go(3, window.__in); }
    else if (scene === 'turn') { go(110, E); me.pos.set(-2, 0, 13); window.__in = { move: { x: -1, z: 0 } }; go(2, window.__in); } else if (scene === 'stop') { go(110, E); me.pos.set(-4, 0, 13); window.__in = {}; }
    else if (scene === 'side') { foe.pos.set(-1, 0, 4); foe.sync(); D.setLock(foe); go(60, E); me.pos.set(.5, 0, 13); go(4, E); me.pos.x = .5; me.sync(); }
    else if (scene === 'reelR' || scene === 'reelL') { const x = scene === 'reelR' ? 1 : -1; foe.pos.set(0, 0, 2); foe.sync(); D.setLock(foe); go(30, {}); me.pos.set(x > 0 ? -2 : 5, 0, 13); go(17, { move: { x, z: 0 }, dodge: true }); window.__in = {}; }
    else if (scene === 'skid' || scene === 'skidB') { go(170, E); me.pos.set(-8, 0, 15); go(scene === 'skid' ? 10 : 6, { move: scene === 'skid' ? { x: 0, z: -1 } : { x: -.7, z: -.7 } }); window.__in = {}; go(4, {}); }
    else if (scene === 'brace') { me.pos.set(.5, 0, 13); go(1, { jump: true, jumpH: true }); window.__in = { jumpH: true }; }
    return JSON.stringify([me.pos.toArray(), me.p.root.visible, me.p.sl.position.toArray(), me.gm.sk, me.gm.sp, me.iT, me.spawnT]);
  }, [body, scene, wpn]);
  console.log(info); const cells = [], names = views.split(',');
  for (let i = 0; i < N; i++) {
    for (const v of names) {
      const label = await p.evaluate(([[, a, far, h], v, i, ev]) => {
        const D = __dbg, me = D.player, A = (D.lockT ? me.yaw : Math.round(me.yaw / (Math.PI / 2)) * Math.PI / 2) + Math.PI + a; window.__A = window.__A || {}; const B = window.__A[v] === undefined ? (window.__A[v] = A) : window.__A[v];
        D.setCam(c => {}); const c = D.camera; c.fov = 34; c.updateProjectionMatrix(); c.position.set(me.pos.x + Math.sin(B) * far, me.pos.y + h, me.pos.z + Math.cos(B) * far); c.lookAt(me.pos.x, me.pos.y + .72, me.pos.z); c.updateMatrixWorld(true);
        return (i * ev / 60).toFixed(2) + '秒' + (v === 'back' ? '　' + Math.hypot(me.vel.x, me.vel.z).toFixed(1) + 'm/秒' : '');
      }, [VW[v], v, i, +every]);
      await p.waitForTimeout(i ? 90 : 700); cells.push([label, (await p.screenshot({ type: 'jpeg', quality: 90 })).toString('base64'), v]);
    }
    await p.evaluate(([n, br, i]) => { const q = br && i >= 4 ? {} : window.__in; window.__go(n, q); if (!br && window.__fix) { __dbg.player.pos.x = .5; __dbg.player.sync(); } }, [+every, scene === 'brace', i]);
  }
  const q = await b.newPage({ viewport: { width: N * 250 + 20, height: 400 } }), JP = fs.readFileSync('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf').toString('base64');
  await q.setContent(`<style>@font-face{font-family:J;src:url(data:font/ttf;base64,${JP})}body{margin:8px;background:#fbf8f0;font:16px J}.r{display:grid;grid-template-columns:repeat(${N},1fr);gap:4px}img{width:100%;display:block}h3{margin:6px 0 2px;font:20px J}</style>` + names.map(v => `<h3>${VW[v][0]}</h3><div class=r>${cells.filter(c => c[2] === v).map(c => `<div>${c[0]}<img src="data:image/jpeg;base64,${c[1]}"></div>`).join('')}</div>`).join(''));
  await q.waitForTimeout(200); await q.screenshot({ path: `${__dirname}/out/${pre}.png`, fullPage: true }); console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); await b.close();
})();
