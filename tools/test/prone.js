// 監修用：お腹で滑る（SLD）と ほふく（CRW）の形のシート（2026-12-31）。ためしの部屋で本当に動かして、同じ瞬間を うしろ・横・ななめ前・前 から撮って並べる。argv：出す名前・装備（頭,体）。SET=始める前に動かす文（数字をためす。例 "__dbg.SLD.hd.p=.2"）
// 数字も出す：頭のてっぺん（ツノを除く／ツノの先まで）の高さ・目の縦横の比（立っている時と同じか）
const fs = require('fs'), { chromium } = require('playwright');
(async () => {
  const [out = 'a', gear = 'none,none'] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
  const open = async () => {
  const p = await b.newPage({ viewport: { width: 420, height: 320 } }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/403|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 400)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto(`http://localhost:${process.env.PORT || 8765}/index.html?mock`); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', null, { timeout: 20000 }); await p.click('#t-tap'); await p.waitForTimeout(300);
  return p; };
  const p = await open(), p2 = await open();
  await p.evaluate(() => { const d = document.createElement('div'); window.PenTrial.button(d, PenGame); d.querySelector('button').click(); }); await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  for (const q of [p, p2]) await q.evaluate(s => { window.__set = s; }, process.env.SET || '');
  const run = (gear, sl) => {
    const D = __dbg, P = PenGame.player; if (window.__set) (0, eval)(window.__set); const R = D.renderer, W = [420, 320], rows = []; D.freeze(true); R.setPixelRatio(1); R.setSize(W[0], W[1], false); P.setWeapon('iron_sword', true); P.setGear(...gear.split(','));
    const at = (x, y, z, yaw) => { P.pos.set(x, y, z); P.yaw = yaw; P.vy = 0; P.ground = true; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); Object.assign(P, { state: 'idle', st: 0, clb: null, lad: null, sld: null, sldT: 0, sldV: 0, gc: null, iT: 0, hp: P.max, flash: 0 }); };
    const go = (n, mv, stop) => { for (let i = 0; i < n; i++) { D.step(1, { move: mv || { x: 0, z: 0 } }); D.cam(1 / 60); D.fx(1 / 60); if (stop && stop()) return i + 1; } return n; };
    const v3 = new THREE.Vector3(), num = () => { P.p.root.updateMatrixWorld(true); let t = -9, h = -9; const horn = new Set(P.p.face.horn); P.p.root.traverseVisible(m => { if (!m.isMesh || m.userData.ol) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 2) { v3.fromBufferAttribute(a, i); if (m.isSkinnedMesh) m.boneTransform(i, v3); v3.applyMatrix4(m.matrixWorld); const y = v3.y - P.pos.y; if (horn.has(m)) h = Math.max(h, y); else t = Math.max(t, y); } }); return `頭 ${t.toFixed(2)} ツノ ${h.toFixed(2)}`; };
    const shot = (name, slope) => { const cells = [], sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
      for (const [r, u, f, k] of [[-.5, 1.7, -4, 0], [3.4, .5, .2, 1], [2.2, .7, 2.6, 1], [.15, .55, 3.3, 1]]) { const c = D.camera.clone(), q = new THREE.Vector3(P.pos.x, P.pos.y + .42, P.pos.z); c.clearViewOffset && c.clearViewOffset(); c.fov = 36; c.aspect = W[0] / W[1]; c.position.set(q.x + sy * f + cy * r, q.y + u + (slope ? f * -.5 + .2 : 0), q.z + cy * f - sy * r); c.lookAt(q); c.updateProjectionMatrix(); c.updateMatrixWorld();
        const hid = []; if (k && !slope) { const bx = new THREE.Box3(); D.scene.traverse(o => { if (!o.isMesh || !o.visible) return; let a = o; while (a && a !== P.p.root) a = a.parent; if (a) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); bx.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); if (bx.max.y > P.pos.y + .3 && bx.min.y < P.pos.y + 3 && Math.abs((bx.min.z + bx.max.z) / 2 - P.pos.z) < 6) { o.visible = false; hid.push(o); } }); }
        P.p.root.updateMatrixWorld(true); R.render(D.scene, c); cells.push(R.domElement.toDataURL('image/jpeg', .92)); for (const o of hid) o.visible = true; }
      rows.push([name + '　' + num(), cells]); };
    if (sl) { at(0, 6, 17, Math.PI); go(60); go(160, { x: 0, z: -1 }, () => P.slOn); go(5); shot('滑り始め 0.1秒', 1); go(14); shot('滑る', 1); go(9, { x: -1, z: 0 }); shot('曲がる', 1); go(400, null, () => P.slK < 1); go(5); shot('起き上がる', 0); return rows; }
    at(0, 0, 38, 0); go(60); shot('立っている'); go(200, { x: 0, z: 1 }, () => P.crawl); go(4, { x: 0, z: 1 }); shot('ほふくに入る 0.07秒'); go(200, { x: 0, z: 1 }, () => P.crK >= 1 && P.pos.z > 43.5); shot('ほふく 1'); go(8, { x: 0, z: 1 }); shot('ほふく 2'); go(8, { x: 0, z: 1 }); shot('ほふく 3'); go(8, { x: 0, z: 1 }); shot('ほふく 4'); go(40); shot('ほふくで止まる');
    return rows;
  };
  const R0 = await p.evaluate(`(${run})(${JSON.stringify(gear)}, 0)`);
  // 机の上（高さ 6）から 30° の定規の坂（tmotion.js と同じ）
  await p2.evaluate(() => { const T = Math.tan(Math.PI / 6), H = 6, L = H / T, z1 = 15, z0 = z1 - L; window.__C = { H, T, z0, z1 };
    PenGame.solo.start({
      sky: 0xf3e6cf, map: 22, spawn: { x: 0, z: 17, y: H, yaw: Math.PI },
      build(G) {
        const C = G.col, U = G.util, THREE = G.THREE, root = G.solo.root;
        U.add(new THREE.Mesh(U.BX(40, .1, 50), U.M(0xc99b6b)), 0, -.05, 5, root);                    // 床（見た目だけ）
        U.add(new THREE.Mesh(U.BX(6, H, 6), U.M(0xb98a5a)), 0, H / 2, 18, root); C.box({ x: 0, z: 18, w: 6, d: 6, h: H });   // 机
        const r = U.add(new THREE.Mesh(U.BX(3.2, .3, H * 2), U.M(0xf2c94c)), 0, H / 2 - .15 * Math.cos(Math.PI / 6), (z0 + z1) / 2 - .15 * Math.sin(Math.PI / 6), root);
        r.rotation.x = -Math.PI / 6;                                                                       // 定規（板。下をくぐれる）
        C.ramp({ x: 0, z: (z0 + z1) / 2, w: 3.2, d: L, h: 0, h1: H, thick: .3, slide: true });
      },
    });
  });
  await p2.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo'); const res = R0.concat(await p2.evaluate(`(${run})(${JSON.stringify(gear)}, 1)`));
  const q = await b.newPage({ viewport: { width: +(process.env.SW || 1500), height: 400 } }), JP = fs.readFileSync('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf').toString('base64');
  await q.setContent(`<style>@font-face{font-family:J;src:url(data:font/ttf;base64,${JP})}body{margin:0;background:#fbf8f0;font:17px J}.r{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;margin-bottom:6px}img{width:100%;display:block}</style>` + res.map(([n, L]) => `<div>${n}</div><div class=r>${L.map(u => `<img src="${u}">`).join('')}</div>`).join(''));
  await q.waitForTimeout(150); await q.screenshot({ path: __dirname + `/out/prone-${out}.png`, fullPage: true }); console.log(res.map(r => r[0]).join('\n')); console.log(errs.length ? [...new Set(errs)].slice(0, 6).join('\n') : 'NO ERRORS'); await b.close();
})();
