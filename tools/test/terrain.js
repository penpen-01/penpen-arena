// 1人用の接続口（window.PenGame）と当たりの新しい形：坂・滑る坂・浮いた床（くぐる）・低い隙間（ほふく）・よじ登れる縁・はしご・跳ね台・回した箱・区画分け
// ためしのコースを PenGame で作り、試合の時計を止めて自分を1コマずつ動かして数字で確かめる。最後に当たりを色で見せた画像（out/terrain-view.png）
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
const SP = __dirname + '/out';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = [], ng = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|fonts\.g|わざと|地形を足せません/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); };
  const ev = (f, a) => p.evaluate(f, a);
  const wait = async t => { const c0 = await ev(() => __dbg.clock); await p.waitForFunction(c => __dbg.clock > c, c0 + t, { timeout: 120000 }); };
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#title'); await p.waitForTimeout(300);
  const arena = await ev(() => PenGame.col.list.length);
  ok(await ev(() => PenGame.v >= 1 && typeof PenGame.solo.start === 'function' && !PenGame.solo.running), '窓口がある（v1 から）');
  ok(await ev(() => PenGame.col.box({ x: 0, z: 0, w: 1, d: 1, h: 1 }) === null) && await ev(() => PenGame.col.list.length) === arena, '1人用の回の外では地形を足せない（試合の舞台はそのまま）');

  // 「ひとりで」のカード：登録していなければ準備中、登録すれば solo.js が作る
  await ev(() => PenGame.solo.register(null));   // solo.js が作ったカードを外して、登録がないときを見る（あとでテスト用のカードを登録する）
  await p.click('#h-solo'); await p.waitForTimeout(150);
  ok(/準備中/.test(await p.textContent('#h-cb')), '登録がなければ「準備中」');
  await ev(() => PenGame.solo.register({ card(el) { el.innerHTML = '<button id="go-solo" class="mb blue"><span>ためしのコース</span></button>'; el.querySelector('#go-solo').onclick = () => window.__go(); } }));
  ok(await p.$('#go-solo') !== null, '登録するとカードを solo.js が作る');

  // ためしのコース（レーンごとに x をずらす。自分は +z へ進む）
  await ev(() => {
    window.__log = [];
    window.__go = () => PenGame.solo.start({
      sky: 0xcfe6ff, map: 22, spawn: { x: 0, z: 0, yaw: 0 },
      build(G) {
        const C = G.col, U = G.util, m = U.M(0xd8c49a);
        const shape = o => { const s = new G.THREE.Mesh(U.BX(o.w, (o.h - (o.y0 || 0)) || .3, o.d), m); s.rotation.y = o.yaw || 0; U.add(s, o.x, ((o.h + (o.y0 || 0)) / 2), o.z, G.solo.root); };
        const box = o => { shape(o); return C.box(o); };
        box({ x: 0, z: 13, w: 3, d: 4, h: 2 }); C.ramp({ x: 0, z: 8, w: 3, d: 6, h: 0, h1: 2 });                       // 1 坂と上の床
        C.ramp({ x: 4, z: 8, w: 2, d: 1, h: 0, h1: 2 }); box({ x: 4, z: 10.5, w: 2, d: 4, h: 2 });                     // 1' 急すぎる坂
        box({ x: 8, z: 13, w: 3, d: 4, h: 3 }); C.ramp({ x: 8, z: 8, w: 2, d: 6, h: 0, h1: 3, thick: .3, slide: true });  // 2 滑る坂（定規の板）
        box({ x: 16, z: 8, w: 4, d: 4, y0: 2.4, h: 2.7 });                                                           // 3 浮いた床（立ったままくぐる）
        box({ x: 24, z: 8, w: 4, d: 4, y0: 1, h: 1.4 });                                                             // 4 低い隙間（ほふく）
        box({ x: 32, z: 8, w: 4, d: 4, y0: .6, h: 1.4 });                                                            // 4' 低すぎる隙間（通れない）
        box({ x: 40, z: 8, w: 4, d: 4, h: 2.6, ledge: true });                                                       // 5 よじ登れる縁
        box({ x: 48, z: 8, w: 4, d: 4, h: 2.6 });                                                                    // 5' しるしのない高い箱
        box({ x: 52, z: 8, w: 2, d: 4, h: 3.6, ledge: true });                                                       // 5" 高すぎる縁
        box({ x: 56, z: 9, w: 4, d: 2, h: 4 }); C.ladder({ x: 56, z: 7.9, w: 1, yaw: 0, h: 4 });                      // 6 はしご
        box({ x: 64, z: 8, w: 3, d: 5, h: .5, bounce: 15 });                                                         // 7 跳ね台
        box({ x: 72, z: 8, w: 1, d: 6, h: 2, yaw: .7 });                                                             // 8 回した箱
      },
      update() { window.__log.push('u'); if (window.__u) window.__u(); },
      onEnd(why) { window.__log.push('end:' + why); },
    });
  });
  await p.click('#go-solo');
  await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  let r = await ev(() => ({ n: PenGame.fighters.length, solo: document.body.hasAttribute('data-solo'), bg: '#' + PenGame.scene.background.getHexString(), cols: PenGame.col.list.length, root: PenGame.solo.root.children.length, top: document.querySelector('#top').textContent }));
  ok(r.n === 1 && r.solo && r.bg === '#cfe6ff' && r.cols === 16 && r.root > 10, '1人用の回が始まる（自分だけ・空の色・当たりは1人用の物だけ） ' + JSON.stringify(r));
  await p.waitForFunction(() => document.querySelector('#top').textContent === '', null, { timeout: 5000 }).catch(() => {});   // 前の試合の帯は次のコマで消える（遅い環境で先に読まないように）
  r.top = await p.textContent('#top');
  ok(r.top === '', '上の帯は solo.js が決める（はじめは空）');
  await ev(() => { PenGame.solo.top = 'ためしのコース'; }); await wait(.2);
  ok(await p.textContent('#top') === 'ためしのコース', '上の帯の文字');
  ok(await ev(() => __log.includes('u')), '毎フレーム update が呼ばれる');
  ok(await ev(() => [...__dbg.scene.children].filter(o => o.userData.base && o.visible).length === 0), '試合の舞台は隠れる');

  // ここから時計を止めて、自分を1コマずつ動かす
  await ev(() => {
    __dbg.freeze(true);
    const P = PenGame.player;
    window.__at = (x, y, z) => { P.pos.set(x, y, z); P.vy = 0; P.ground = true; P.vel.set(0, 0, 0); P.kb.set(0, 0, 0); Object.assign(P, { state: 'idle', st: 0, crawl: false, clb: null, lad: null, sld: null, sldT: 0, sldV: 0, gc: null, iT: 0, hp: 100, sta: 100 }); };
    // n コマ（1/60 秒）動かす。f(P, i) を毎コマ呼んで記録できる。jump は最初のコマだけ
    // stop(P) が true になったら止める
    window.__run = (n, mv, opt, f, stop) => { const out = []; for (let i = 0; i < n; i++) { P.update(1 / 60, Object.assign({ move: mv || { x: 0, z: 0 } }, i === 0 ? opt || {} : {})); if (f) out.push(f(P, i)); if (stop && stop(P)) break; } return out; };
  });
  const st = () => ev(() => { const P = PenGame.player; return { x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2), g: P.ground, cr: P.crawl, st: P.state }; });
  const fw = { x: 0, z: 1 }, bk = { x: 0, z: -1 };

  // 1 坂：歩いて登る・下りる（足が地面から離れない）
  await ev(() => __at(0, 0, 3));
  r = await ev(() => { const a = __run(150, { x: 0, z: 1 }, null, P => [P.pos.z, P.pos.y, P.ground], P => P.pos.z > 12.5); return { air: a.filter(([z, y, g]) => z > 5 && z < 11 && !g).length, maxDy: Math.max(...a.slice(1).map((v, i) => Math.abs(v[1] - a[i][1]))) }; });
  let s = await st();
  ok(s.y === 2 && s.z > 12 && s.g && r.air === 0, '坂を歩いて登り、上の床に立つ ' + JSON.stringify(s) + ' 坂で浮いたコマ ' + r.air);
  await ev(() => __at(0, 2, 12.5));
  r = await ev(() => __run(150, { x: 0, z: -1 }, null, P => [P.pos.z, P.ground], P => P.pos.z < 4).filter(([z, g]) => z > 5.5 && z < 10.5 && !g).length);
  s = await st();
  ok(s.y === 0 && s.z < 4 && r === 0, '坂を下りる（足もとについていく） ' + JSON.stringify(s) + ' 浮いたコマ ' + r);
  await ev(() => __at(4, 0, 5.5)); await ev(() => __run(120, { x: 0, z: 1 }));
  s = await st(); ok(s.y < .5 && s.z < 8, '急すぎる坂（63°）は壁 ' + JSON.stringify(s));

  // 2 滑る坂：上の床から坂へ出ると、お腹で滑って速くなり、下りても少し滑る。下からは登れない
  await ev(() => __at(8, 3, 13));
  r = await ev(() => { const a = __run(150, { x: 0, z: -1 }, null, P => [+Math.hypot(P.vel.x, P.vel.z).toFixed(1), !!P.sld, P.pos.y]); return { vmax: Math.max(...a.map(v => v[0])), sld: a.filter(v => v[1]).length }; });
  s = await st();
  ok(r.sld > 10 && r.vmax > 9 && s.y === 0 && s.z < 3, '滑る坂でお腹で滑る（歩くより速い 6.4 → ' + r.vmax + '） ' + JSON.stringify(s));
  await ev(() => __at(8, 0, 4)); await ev(() => __run(120, { x: 0, z: 1 }));
  s = await st(); ok(s.y < 1.2, '滑る坂は歩いて登れない ' + JSON.stringify(s));
  r = await ev(() => { __at(8, 0, 9); return PenGame.col.groundAt(8, 9, 0); });
  ok(r === 0, '板の坂（thick）の下は床 ' + r);

  // 3 浮いた床：立ったまま下をくぐる。下でジャンプすると頭がつかえる。カメラの線は床でさえぎる
  await ev(() => __at(16, 0, 3));
  r = await ev(() => __run(150, { x: 0, z: 1 }, null, P => P.crawl).filter(Boolean).length);
  s = await st(); ok(s.z > 11 && s.y === 0 && r === 0, '高い所の床（下まで 2.4）は立ったままくぐる ' + JSON.stringify(s));
  await ev(() => __at(16, 0, 8));
  r = await ev(() => Math.max(...__run(60, null, { jump: true }, P => P.pos.y)));
  ok(r > .5 && r <= .81, '床の下でジャンプすると頭がつかえる（足が 0.8 まで） ' + r.toFixed(2));
  r = await ev(() => PenGame.col.segHit(new THREE.Vector3(16, 1, 8), new THREE.Vector3(0, 1, 0), 10));
  ok(Math.abs(r - 1.3) < .01, 'カメラの線は浮いた床でさえぎる ' + r.toFixed(2));
  r = await ev(() => PenGame.col.groundAt(16, 8, 5));
  ok(r === 2.7, '浮いた床の上に立てる ' + r);

  // 4 低い隙間：自動でほふく（ゆっくり・攻撃は出ない）。低すぎる隙間は通れない
  await ev(() => __at(24, 0, 3));
  r = await ev(() => { const a = __run(260, { x: 0, z: 1 }, null, P => [P.crawl, Math.hypot(P.vel.x, P.vel.z)]); return { n: a.filter(v => v[0]).length, v: +Math.max(...a.filter((v, i) => v[0] && i && a[i - 1][0]).map(v => v[1])).toFixed(2) }; });
  s = await st(); ok(s.z > 11 && r.n > 30 && r.v < 3.2, '低い隙間（1.0）は自動でほふくして通る（速さ ' + r.v + '） ' + JSON.stringify(s));
  await ev(() => __at(24, 0, 8)); await ev(() => __run(2));
  r = await ev(() => { __run(20, null, { attack: true, jump: true, dodge: true }); return [PenGame.player.state, PenGame.player.pos.y]; });
  ok(r[0] === 'idle' && r[1] === 0, 'ほふく中は攻撃・ジャンプ・回避が出ない ' + r);
  await ev(() => __at(32, 0, 3)); await ev(() => __run(150, { x: 0, z: 1 }));
  s = await st(); ok(s.z < 5.6, '低すぎる隙間（0.6）は通れない ' + JSON.stringify(s));

  // 5 よじ登れる縁：ジャンプして押すと登る。しるしのない箱・高すぎる縁は登れない
  await ev(() => __at(40, 0, 4.5));
  r = await ev(() => __run(120, { x: 0, z: 1 }, { jump: true }, P => !!P.clb, P => P.pos.y > 2.5 && !P.clb).filter(Boolean).length);
  s = await st(); ok(s.y === 2.6 && s.z > 6.3 && s.z < 8 && s.g && r > 20, 'ジャンプして縁へ押すと、よじ登る（' + r + 'コマ） ' + JSON.stringify(s));
  await ev(() => __at(48, 0, 4.5)); await ev(() => __run(80, { x: 0, z: 1 }, { jump: true }));
  s = await st(); ok(s.y === 0, 'しるしのない高い箱（2.6）は登れない ' + JSON.stringify(s));
  await ev(() => __at(52, 0, 4.5)); await ev(() => __run(80, { x: 0, z: 1 }, { jump: true }));
  s = await st(); ok(s.y === 0, '高すぎる縁（3.6）は登れない ' + JSON.stringify(s));

  // 6 はしご：はしごへ進むと登り、上で上の床に乗る
  await ev(() => __at(56, 0, 6));
  r = await ev(() => __run(300, { x: 0, z: 1 }, null, P => !!P.lad, P => P.pos.y > 3.9 && !P.lad && !P.clb).filter(Boolean).length);
  s = await st(); ok(s.y === 4 && s.z > 8.3 && r > 30, 'はしごを登って上の床に乗る（' + r + 'コマ） ' + JSON.stringify(s));
  await ev(() => __at(56, 0, 6)); await ev(() => __run(40, { x: 0, z: 1 }));
  r = await ev(() => { const y = PenGame.player.pos.y; __run(1, null, { jump: true }); return [y, !!PenGame.player.lad]; });
  ok(r[0] > .3 && !r[1], 'はしごの途中でジャンプすると手をはなす ' + r);

  // 7 跳ね台：乗るとはね上がる
  await ev(() => __at(64, 0, 3.6));
  r = await ev(() => Math.max(...__run(120, { x: 0, z: 1 }, { jump: true }, P => P.pos.y)));
  ok(r > 4, '跳ね台に乗ると高くはねる ' + r.toFixed(2));

  // 8 回した箱：中に入らない
  await ev(() => __at(72, 0, 3));
  r = await ev(() => __run(150, { x: 0, z: 1 }, null, P => { const dx = P.pos.x - 72, dz = P.pos.z - 8, c = Math.cos(.7), s = Math.sin(.7), lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.hypot(lx - Math.max(-.5, Math.min(.5, lx)), lz - Math.max(-3, Math.min(3, lz))) < .5 - .02; }).filter(Boolean).length);
  ok(r === 0, '回した箱の中に体が入らない ' + r);

  // 区画分け：遠くに箱を5000こ足しても速い・線の当たりがすべて調べた時と同じ
  r = await ev(() => {
    const C = PenGame.col, R = [], rnd = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < 5000; i++) { const o = { x: rnd(200, 800), z: rnd(200, 800), w: rnd(.5, 6), d: rnd(.5, 6), h: rnd(.3, 4) }; C.box(o); R.push(o); }
    const t0 = performance.now(); let n = 0;
    for (let i = 0; i < 20000; i++) { const v = new THREE.Vector3(rnd(200, 800), 0, rnd(200, 800)); C.groundAt(v.x, v.z, 0); n++; }
    const t1 = performance.now();
    // 線：すべての箱を調べた答えとくらべる（高さ1より低い箱は見ない・幅は .1 広げる・下は -1）
    let bad = 0;
    for (let i = 0; i < 300; i++) {
      const o = new THREE.Vector3(rnd(250, 750), rnd(.2, 3), rnd(250, 750)), d = new THREE.Vector3(rnd(-1, 1), rnd(-.2, .2), rnd(-1, 1)).normalize(), L = rnd(2, 45);
      let best = L;
      for (const q of R) {
        if (q.h < 1) continue;
        const lo = [q.x - q.w / 2 - .1, -1, q.z - q.d / 2 - .1], hi = [q.x + q.w / 2 + .1, q.h + .1, q.z + q.d / 2 + .1], O = [o.x, o.y, o.z], D = [d.x, d.y, d.z];
        let t0 = 0, t1 = best, okk = true;
        for (let k = 0; k < 3; k++) { if (Math.abs(D[k]) < 1e-9) { if (O[k] < lo[k] || O[k] > hi[k]) { okk = false; break; } } else { let a = (lo[k] - O[k]) / D[k], b = (hi[k] - O[k]) / D[k]; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { okk = false; break; } } }
        if (okk && t0 > 0 && t0 < best) best = t0;
      }
      if (Math.abs(C.segHit(o, d, L) - best) > 1e-6) bad++;
    }
    return { us: +((t1 - t0) / n * 1000).toFixed(2), bad };
  });
  ok(r.us < 5 && r.bad === 0, '区画分け：5000この箱でも足もとを調べるのは ' + r.us + 'µs・線の当たりのちがい ' + r.bad + '/300');

  // 当たりを色で見せて撮る（作るときの確かめ用）
  await ev(() => {
    PenGame.col.view(true); __at(28, 0, 0); PenGame.player.yaw = 0; __run(1);
    __dbg.setCam(c => { c.clearViewOffset(); c.fov = 60; c.updateProjectionMatrix(); c.position.set(36, 34, -16); c.lookAt(36, 0, 8); });
    __dbg.freeze(false);
  });
  await wait(.3); await ev(() => __dbg.freeze(true));
  await p.screenshot({ path: SP + '/terrain-view.png' });
  await ev(() => { __dbg.setCam(null); __dbg.freeze(false); });

  // solo.js の update でエラーが出ても止まらない（その回はもう update を呼ばない）
  await ev(() => { __at(0, 0, 0); window.__bad = 0; window.__u = () => { window.__bad++; throw new Error('わざと'); }; });
  await wait(.5);
  r = await ev(() => [PenGame.gs, PenGame.solo.running, __bad]); await ev(() => { window.__u = null; });
  ok(r.join() === 'play,true,1', 'solo.js のエラーで止まらない（update は1回でやめる） ' + r);
  // 倒れたら（onDown がなければ）少ししてホームの「ひとりで」へ。片づけで試合の舞台の当たりが戻る
  await ev(() => { PenGame.player.hurt(999, null, true); });
  await wait(3);
  r = await ev(() => ({ gs: PenGame.gs, mode: PenGame.mode, run: PenGame.solo.running, cols: PenGame.col.list.length, log: __log.filter(v => v !== 'u'), card: !!document.querySelector('#go-solo'), msg: document.querySelector('#toast').textContent, sun: __dbg.scene.children.find(o => o.isDirectionalLight).position.toArray().join() }));
  ok(r.gs === 'home' && r.mode !== 'solo' && !r.run && r.cols === arena && r.log.join() === 'end:down' && r.card && r.msg === 'たおれてしまった…' && r.sun === '16,30,10', '倒れるとホームへ・片づけ（舞台の当たり・光が戻る） ' + JSON.stringify(r));
  ok(await ev(() => [...__dbg.scene.children].filter(o => o.name === 'solo' || o.name === 'colview').length === 0), '1人用の形が残らない');

  // やめる（2回押し）・update のエラーで止まらない
  await p.click('#go-solo'); await p.waitForFunction(() => __dbg.gs === 'play' && PenGame.mode === 'solo');
  await ev(() => { window.__log = []; });
  await p.click('#quit'); await wait(.2); await p.click('#quit'); await wait(.2);
  r = await ev(() => ({ gs: PenGame.gs, log: __log.filter(v => v !== 'u') }));
  ok(r.gs === 'home' && r.log.join() === 'end:quit', '「やめる」2回でホームへ ' + JSON.stringify(r));

  // 試合（CPU戦）はいつもどおり：舞台の当たりで立つ・ミニマップ
  await p.click('#h-close'); await p.click('#h-vs'); await p.waitForSelector('#cpu'); await p.click('#cpu'); await p.waitForSelector('#cpugo'); await p.click('#cpugo');
  await p.waitForFunction(() => __dbg.gs === 'play'); await wait(1);
  r = await ev(() => ({ mode: __dbg.mode, n: __dbg.fighters.length, base: [...__dbg.scene.children].filter(o => o.userData.base && o.visible).length > 3, top: document.querySelector('#top').textContent }));
  ok(r.mode === 'cpu' && r.n === 4 && r.base && /残り/.test(r.top), 'そのあとのCPU戦はいつもどおり ' + JSON.stringify(r));

  ok(errs.length === 0, 'エラーなし ' + errs.slice(0, 3).join(' | '));
  console.log(ng.length ? `NG ${ng.length}こ` : 'ALL OK');
  await b.close();
})();
