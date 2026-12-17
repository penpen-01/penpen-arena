// 技の姿勢の確認：そうび画面のペンペンを止めて、技の途中の姿勢を撮る。argv: 武器 出力の頭 フレーム(JSON) 視点(JSON)。EDGE=1 で刃（片刃）を赤く
const THREE_JS = __dirname + '/.cache/three.min.js';   // run.sh が cdnjs から1回だけ取ってくる
const { chromium } = require('playwright'); const fs = require('fs');
const SP = __dirname + '/out';
const id = process.argv[2] || 'iron_sword', pre = process.argv[3] || 'ps';
const frames = JSON.parse(process.argv[4] || '[["idle","idle","a1",0,1]]');
const views = JSON.parse(process.argv[5] || '[["g",3.14,1.3,3.6],["f",-0.6,0.4,3.2]]');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 400, height: 400 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message + '\n' + e.stack)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#title'); await p.waitForTimeout(400);
  await p.click('#h-eq'); await p.waitForTimeout(500);
  await p.addStyleTag({ content: '#equip,#toast,#labels{visibility:hidden!important}' });
  await p.evaluate(id => document.querySelector(`#e-pick [data-id=${id}]`).click(), id); await p.waitForTimeout(600);
  // EDGE=1：片刃の刃の帯を赤くする（刃と峰のどちらから当たって見えるかを、うしろ（試合のカメラ）と前から見る）
  if (process.env.EDGE) await p.evaluate(() => { const P = __dbg.player.p, red = new THREE.MeshBasicMaterial({ color: 0xff2020 });
    for (const w of [P.wpn, P.off]) if (w) w.traverse(m => { if (m.userData.tag === 'edge') m.material = red; }); });
  // SETUP='JS'：撮る前にページの中で動かす（姿勢の数字をためしに変えるとき。例 SETUP='__dbg.RL.push.lx = -.8'）
  if (process.env.SETUP) await p.evaluate(process.env.SETUP);
  // 動きを止める：update は姿勢を作るだけにする
  // コマの状態が 'cer' なら勝利画面の演出（技の名前のところに演出の名前、時間はそのまま。武器はしまう）。FX=1 で光・砂煙も出す
  await p.evaluate(fx => { const f = __dbg.player; f.update = function (dt) {
    if (this.__fix && this.__fix[0] === 'cer') this.cerA = { k: this.__fix[1], t: this.__fix[2] - dt, nofx: !fx };
    else if (this.__fix) { this.state = this.__fix[0]; this.mv = this.__fix[1]; this.st = this.__fix[2]; this.mvLv = this.__fix[3]; this.chargeFull = true; }
    this.anim(dt, 0); this.sync(); }; f.yaw = f.homeYaw; }, !!process.env.FX);
  for (const [name, state, mv, st, lv] of frames) {
    await p.evaluate(([state, mv, st, lv]) => {
      const f = __dbg.player; f.__fix = null; f.state = 'idle'; f.st = 0;
      if (state === 'cer') { if (!f.cerA) f.stow(); f.__fix = [state, mv, st, lv]; for (let i = 0; i < 40; i++) f.update(.05); return; }
      for (let i = 0; i < 30; i++) f.anim(.05, 0);   // いったん元の姿勢に戻す
      f.snap(); f.__fix = [state, mv, st, lv];
      for (let i = 0; i < 40; i++) f.anim(.05, 0);
    }, [state, mv, st, lv]);
    for (const [n, a, h, d] of views) {
      await p.evaluate(([a, h, d]) => {
        __dbg.setCam(cam => {
          const f = __dbg.player, c = f.pos.clone(); c.y += .8; const y = f.p.root.rotation.y + a;
          cam.clearViewOffset(); cam.fov = 40; cam.aspect = 1; cam.updateProjectionMatrix();
          cam.position.set(c.x + Math.sin(y) * d, c.y + h, c.z + Math.cos(y) * d); cam.lookAt(c);
        });
      }, [a, h, d]);
      await p.waitForTimeout(250);
      await p.screenshot({ path: `${SP}/pose/${pre}-${name}-${n}.png` });
    }
  }
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); await b.close();
})();
