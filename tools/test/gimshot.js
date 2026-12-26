// 監修用：装備の特殊能力（js/gimmick.js）の見た目を、試合の画面で1こまずつ撮って並べる。argv：名前（なければ全部） → tools/test/out/gim.png
const fs = require('fs'), { chromium } = require('playwright');
const SC = { propeller: ['ジェットパック：ホバリング', 'head_propeller_cap', 'jet'], wings: ['翼：3段目', 'none', 'wings'], scarf1: ['マフラー：消えはじめ（自分）', 'none', 'scarf'], scarf2: ['マフラー：消えた（自分の画面）', 'none', 'scarf'], scarf3: ['マフラー：消えはじめ（相手）', 'none', 'none'], scarf4: ['マフラー：消えた（相手の画面）', 'none', 'none'],
  box0: ['ダンボール：新しい箱', 'none', 'boxarmor'], box1: ['ダンボール：10ダメージ', 'none', 'boxarmor'], box2: ['ダンボール：20ダメージ', 'none', 'boxarmor'], box3: ['ダンボール：20ダメージ（うしろ・兜と）', 'box', 'boxarmor'], block: ['つみき：ひるまない', 'head_block_crown', 'body_block_armor'],
  tread: ['キャタピラ', 'none', 'tread'], march: ['兵隊：当てた', 'head_toy_soldier', 'body_toy_soldier'], bulb: ['電球：フラッシュ', 'head_bulb_helmet', 'none'], radar: ['レーダー', 'head_space_radar', 'none'], origami: ['おりがみ：紙ひこうき', 'head_origami_samurai', 'body_origami_samurai'],
  paint: ['芸術家：ペイント', 'head_artist_beret', 'body_artist_smock'], pirate: ['海賊：大砲ヒット', 'head_pirate_hat', 'body_pirate_vest'], ninja: ['忍者：けむりと身代わり', 'head_ninja_band', 'body_ninja_dogi'],
  chef: ['コックさん：回復薬', 'head_chef_hat', 'body_chef_apron'], diver: ['ダイバー：泡', 'head_diver_cap', 'body_marine_gear'], roller: ['ローラー：ドリフト', 'none', 'body_roller_dash'] };
(async () => {
  const want = process.argv.slice(2), L = Object.keys(SC).filter(k => !want.length || want.includes(k)), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [], shots = {};
  const page = async list => {
    const p = await b.newPage({ viewport: { width: 640, height: 400 } }); p.on('pageerror', e => errs.push(e.message));
    await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
    await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 20000 }); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    await p.click('#h-vs'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac'); await p.waitForTimeout(800); await p.addStyleTag({ content: '#game > :not(canvas), #hud, .tag, .dmg, .lab { visibility: hidden !important }' });
    await p.evaluate(() => { __dbg.freeze(true); const me = __dbg.player, F = me.update.bind(me); window.__h = {}; me.update = (dt, i) => F(dt, Object.assign(i, window.__h)); });
    for (const k of list) {
      await p.evaluate(([k, h, bd]) => {
        const D = __dbg, G = D.GIM, me = D.player, foe = D.fighters[1], V = (x, y, z) => new THREE.Vector3(x, y, z), go = (n, i) => { for (let j = 0; j < n; j++) { D.step(1, j ? {} : i); foe.gearTick(1 / 60); D.fx(1 / 60); } }, H = o => { window.__h = o || {}; };
        G.clear(); D.fx(5); H(); me.setGear('none', 'none'); me.setGear(h, bd); G.reset(me); for (const f of [me, foe]) { Object.assign(f, { state: 'idle', st: 0, hp: 100, sta: 100, iT: 0, vy: 0, combo: 0, dodgeCd: 0, hs: 0, gauge: 3, stunDur: 0, blindT: 0, slowT: 0, flash: 0, dash: false, burnT: 0 }); f.kb.set(0, 0, 0); f.phase = 0; } G.reset(foe); D.setLock(null);
        for (const f of D.fighters) if (f !== me && f !== foe) f.pos.set(40 + f.slot * 3, 0, 40); me.setWeapon('iron_sword', true); me.pos.set(0, 0, 13); me.yaw = Math.PI; foe.pos.set(0, 0, 10.3); foe.yaw = 0; let dy = 0, ang = .55, far = 4.4;
        if (k === 'propeller') { foe.pos.x = 30; go(1, { jump: true }); H({ jumpH: true }); go(50); }
        else if (k === 'origami') { foe.pos.x = 30; me.pos.z = 16; go(1, { jump: true }); go(14); go(1, { jump: true }); go(34); ang = 1; }
        else if (k === 'march' || k === 'pirate') { go(1, { attack: true }); for (let i = 0; i < 40 && foe.hp === 100; i++) go(1); go(k === 'march' ? 2 : 6); ang = 1.1; }
        else if (k === 'bulb') { go(1, { skill: true }); go(5); far = 7; }
        else if (k === 'radar') { foe.pos.x = 30; go(90); }
        else if (k === 'block') { go(20); D.applyHit(me, 10, foe, V(0, 0, 9), null); go(3); ang = 2.4; }
        else if (k === 'paint') { foe.pos.x = 30; me.pos.set(-5, 0, 13); me.yaw = Math.PI / 2; H({ move: { x: 1, z: 0 }, dash: true }); go(40); far = 6; ang = 1.2; }
        else if (k === 'ninja') { go(1, { dodge: true }); __dbg.GIM.evade(me, foe); go(9); far = 6; ang = 1.2; }
        else if (k === 'wings') { foe.pos.x = 30; go(1, { jump: true }); go(16); go(1, { jump: true }); go(14); go(1, { jump: true }); go(9); far = 5.4; }
        else if (/^scarf/.test(k)) { const n = +k[5]; foe.setGear('none', n > 2 ? 'scarf' : 'none'); foe.pos.set(n > 2 ? 1.6 : 30, 0, 12); if (n < 3) { me.pos.set(-4, 0, 13); me.yaw = Math.PI / 2; H({ move: { x: 1, z: 0 }, dash: true }); go(n < 2 ? 14 : 45); } else for (let i = 0; i < (n < 4 ? 14 : 45); i++) { G.st(foe).hidOn = true; go(1); G.st(foe).hidOn = true; } ang = 1; }
        else if (/^box/.test(k)) { foe.pos.x = 30; const n = Math.min(2, +k[3]); go(5); for (let i = 0; i < n; i++) { me.iT = 0; D.applyHit(me, 10, foe, V(0, 0, 0), null); me.combo = 0; } go(50); ang = k === 'box3' ? .5 : 2.6; far = 3.4; }
        else if (k === 'tread') { foe.pos.x = 30; me.pos.x = -3; H({ move: { x: 1, z: 0 } }); go(40); ang = 1; }
        else if (k === 'chef') { me.hp = 30; me.inv.potion = 9; me.useItem('potion'); go(16); ang = 2.5; }
        else if (k === 'diver') { foe.pos.x = 30; me.pos.x = -4; H({ move: { x: 1, z: 0 } }); go(60); ang = 1; }
        else if (k === 'roller') { foe.pos.x = 30; me.pos.set(-13, 0, 11); H({ move: { x: 1, z: 0 } }); go(100); H({ move: { x: 0, z: 1 } }); go(8); ang = -.8; far = 5; }
        for (const f of D.fighters) if (f !== me) f.sync(); me.sync();
        const a = me.yaw + Math.PI + ang, q = me.pos.clone(); D.setCam(c => { c.position.set(q.x + Math.sin(a) * far, q.y + 1.9 + dy, q.z + Math.cos(a) * far); c.lookAt(q.x, q.y + .85, q.z); c.fov = 45; c.updateProjectionMatrix(); }); D.camera.position.set(q.x + Math.sin(a) * far, q.y + 1.9, q.z + Math.cos(a) * far); D.camera.lookAt(q.x, q.y + .85, q.z); D.camera.fov = 45; D.camera.clearViewOffset(); D.camera.updateProjectionMatrix(); D.camera.updateMatrixWorld(); D.fx(1e-4);
      }, [k, SC[k][1], SC[k][2]]);
      await p.waitForTimeout(120); shots[k] = (await p.screenshot({ type: 'jpeg', quality: 88 })).toString('base64');
    }
    await p.close();
  };
  const n = Math.min(3, L.length), part = Array.from({ length: n }, (_, i) => L.filter((_, j) => j % n === i)); await Promise.all(part.map(page));
  const q = await b.newPage({ viewport: { width: 1500, height: 400 } }), JP = fs.readFileSync('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf').toString('base64');
  await q.setContent(`<style>@font-face{font-family:J;src:url(data:font/ttf;base64,${JP})}body{margin:0;background:#fbf8f0;font:16px J;display:grid;grid-template-columns:repeat(${Math.min(4, L.length)},1fr);gap:6px}img{width:100%;display:block}div{padding:3px}</style>` + L.map(k => `<div>${SC[k][0]}<img src="data:image/jpeg;base64,${shots[k]}"></div>`).join(''));
  await q.waitForTimeout(200); await q.screenshot({ path: __dirname + '/out/gim.png', fullPage: true }); console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); await b.close();
})();
