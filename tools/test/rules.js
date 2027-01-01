// CPU戦の試合のルール（生き残り・撃破数・1対1・チーム戦）：試合の前の画面・名簿・味方の攻撃・復活・点数・勝利画面・結果
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
const SP = __dirname + '/out';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const errs = [], ng = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|fonts\.g/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) ng.push(m); };
  const ev = (f, a) => p.evaluate(f, a);
  // ゲームの時計で t 秒待つ
  const wait = async t => { const c0 = await ev(() => __dbg.clock); await p.waitForFunction(c => __dbg.clock > c, c0 + t, { timeout: 120000 }); };
  // 確実に倒す（CPUがよけたり、ガードしたりしないように）
  const kill = (i, by) => ev(([i, by]) => { const F = __dbg.fighters, o = F[i]; Object.assign(o, { iT: 0, spawnT: 0, state: 'idle', hits: [] }); o.hurt(500, F[by]); }, [i, by]);
  const shot = n => p.screenshot({ path: `${SP}/rules-${n}.png` });
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.tap('#t-tap'); await p.waitForTimeout(300);
  // 試合の前の画面
  const open = async () => { await p.tap('#h-vs'); await p.waitForSelector('#cpu'); await p.tap('#cpu'); await p.waitForSelector('#cpugo'); };
  await open();
  ok(await p.$$eval('.rule', a => a.length) === 4 && await p.$eval('.rule.on', e => e.textContent.startsWith('生き残り')), '前の画面：ルール4つ・初めは生き残り');
  await p.tap('[data-k="rule:team"]'); await p.waitForTimeout(150);
  await p.tap('#cpusel'); await p.waitForTimeout(150);
  ok(await p.$$eval('.seat', a => a.map(e => e.querySelector('em').textContent).join()) === 'みかた,てき1,てき2', 'チーム戦の席：みかた・てき1・てき2');
  await p.tap('[data-k="seat:0"]'); await p.waitForTimeout(150);
  ok(await p.$$eval('.clv button', a => a.map(e => e.firstChild.textContent).join()) === '弱い,普通,強い,最強', '席ごとの強さ：4段階'); await p.tap('[data-k="lv:0:3"]'); await p.waitForTimeout(80); ok(await p.$eval('.seat .lv', e => e.textContent) === '最強' && await p.$$eval('.cpusel .lv', a => a.map(e => e.textContent).join()) === '最強,普通,普通', '席1を最強に → 席と帯に出る');
  ok(await p.$$eval('.cpick button', a => a.length) === 15, '席を押すと候補が15（おまかせ＋14羽）');
  await shot('card');
  await p.tap('[data-k="pick:0:3"]'); await p.waitForTimeout(150);
  ok(JSON.stringify(await ev(() => __dbg.save.cpu)) === '{"stg":0,"rule":"team","seats":[3,-1,-1],"lv":[3,1,1]}', '選んだルールと席を保存');
  const vis = await p.$eval('#cpugo', e => { const r = e.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top > 0; });
  ok(vis, 'はじめるボタンが画面の中に見える');
  // チーム戦
  await p.tap('#cpugo'); await p.waitForFunction(() => __dbg.gs === 'play');
  let r = await ev(() => ({ n: __dbg.fighters.length, team: __dbg.fighters.map(f => f.team).join(), ally: __dbg.fighters[1].name, names: new Set(__dbg.fighters.map(f => f.name)).size, top: document.querySelector('#top').textContent, sc: getComputedStyle(document.querySelector('#score')).display }));
  ok(r.n === 4 && r.team === '0,0,1,1' && r.ally === 'ゴウケン' && r.names === 4, 'チーム戦の名簿 ' + JSON.stringify(r));
  ok(r.top === 'のこり 3:00' && r.sc === 'flex', '時間3分・点数の帯 ' + r.top);
  r = await ev(() => { const F = __dbg.fighters, h = F[1].hp; return [__dbg.applyHit(F[1], 20, F[0], null), F[1].hp === h, __dbg.applyHit(F[2], 5, F[0], null)]; });
  ok(r.join() === 'false,true,true', '味方の攻撃は当たらない・てきには当たる ' + r);
  await wait(4);
  r = await ev(() => __dbg.fighters.filter(f => f.cpu && f.ai.target).map(f => f.team !== f.ai.target.team));
  ok(r.length && r.every(Boolean), 'CPUは味方をねらわない ' + r);
  // 撃破と復活
  // 復活した瞬間の様子をおぼえる
  await ev(() => { const f = __dbg.fighters[2], o = f.revive.bind(f); f.revive = () => { o(); window.__rv = [f.alive, f.hp, f.spawnT > 0, Math.hypot(f.pos.x - f.home.x, f.pos.z - f.home.z) < .01, f.gauge === __dbg.GAUGE.start, f.hurt(30, __dbg.fighters[0])]; f.revive = o; }; });
  await kill(2, 0);
  r = await ev(() => { const F = __dbg.fighters; return [F[0].kills, F[2].deaths, __dbg.gs, document.querySelector('#score').textContent]; });
  ok(r[0] === 1 && r[1] === 1 && r[2] === 'play' && /みかた 2.*てき -1/.test(r[3]), '倒しても試合は続く・チームの点数（とどめ2点・倒される－1点） ' + r);
  await wait(3.3);
  r = await ev(() => window.__rv || []);
  ok(r.join() === 'true,100,true,true,true,false', '3秒で復活（スタートの場所・HP満タン・ゲージは始めの量・無敵） ' + r);
  await kill(0, 3);
  await wait(.5);
  ok(/^復活まで/.test(await p.textContent('#top')), '自分が倒れたら復活までの秒 ' + await p.textContent('#top'));
  await shot('play-team');
  await wait(3);
  ok(await ev(() => __dbg.player.alive), '自分も復活');
  // CPUどうしも本当に戦うので、みかたが確実に勝つまで てきを倒す
  const tp = () => ev(() => [0, 1].map(t => __dbg.fighters.filter(f => f.team === t).reduce((a, f) => a + __dbg.score(f), 0)));
  await kill(3, 1); for (let i = 0; i < 6; i++) { const [a, c] = await tp(); if (a > c) break; await kill(2, 0); }
  const pts = await tp(); await ev(() => __dbg.setTime(.3));
  await p.waitForFunction(() => __dbg.cer && __dbg.cer.set, null, { timeout: 60000 });
  await wait(.6);
  r = await ev(() => __dbg.fighters.map(f => [f.winT, f.loseT, f.alive, f.pos.x.toFixed(1), f.pos.z.toFixed(1)].join('/')));
  ok(r[0].startsWith('1/0/true/-1.1/1.0') && r[1].startsWith('1/0/true/1.1/1.0') && r[2].startsWith('0/1/true') && r[3].startsWith('0/1/true'), '勝利画面：勝ったチームはものさしの上・負けはしょんぼり ' + r);
  r = await ev(() => __dbg.fighters.map(f => [f.cerA && f.cerA.k, f.p.wpn.visible, f.yaw.toFixed(2)]));
  ok(r[0][0] === r[1][0] && ['banzai', 'flap', 'pose'].includes(r[0][0]) && r[0][2] === '0.25' && r[1][2] === '-0.25' && r[2][0] !== r[3][0] && r.every(o => !o[1]),
    '勝利画面の演出：勝ったチームは同じ演出で内側を向く・負けた2羽は別の演出・武器はしまう ' + JSON.stringify(r));
  await shot('ceremony');
  await p.waitForFunction(() => __dbg.gs === 'end', null, { timeout: 60000 }); await p.waitForTimeout(800);
  r = await ev(() => [document.querySelector('.res').textContent, document.querySelectorAll('.rank tr').length, document.querySelector('#ov').classList.contains('side'), __dbg.save.wins.cpu, document.querySelector('.tsc').textContent]);
  ok(r[0] === '勝利！' && r[1] === 5 && r[2] && r[3] === 1 && r[4] === `みかた ${pts[0]} − てき ${pts[1]}`, '結果：勝利・順位の表・右に出す・勝った数 ' + r);
  await shot('result-team');
  // 1対1（「ルール・CPUを変える」からもどる）
  await p.tap('#torule'); await p.waitForSelector('#cpugo');
  ok(await ev(() => __dbg.gs) === 'home', 'ルールを変えるで、前の画面にもどる');
  await p.tap('[data-k="rule:duel"]'); await p.waitForTimeout(150);
  await p.tap('#cpusel'); await p.waitForTimeout(150);
  ok(await p.$$eval('.seat', a => a.length) === 1, '1対1の席は1つ');
  await p.tap('#cpugo'); await p.waitForFunction(() => __dbg.gs === 'play');
  // 始まった直後は、HUD がまだ前の試合の文字のことがある（次のコマで書きかわる）
  await p.waitForFunction(() => /^ラウンド/.test(document.querySelector('#top').textContent), null, { timeout: 5000 }).catch(() => {});
  r = await ev(() => [__dbg.fighters.length, __dbg.fighters[1].pos.z, document.querySelector('#top').textContent, document.querySelector('#score').textContent]);
  ok(r[0] === 2 && r[1] < -10 && r[2] === 'ラウンド1　1:30' && r[3].includes('○○'), '1対1：2羽・向かいの席・ラウンド1・1分30秒 ' + r);
  // ラウンド1：自分の勝ち → 次のラウンドで全部もどる
  await ev(() => { const F = __dbg.fighters; F[0].hp = 40; F[0].inv.potion = 3; });
  await kill(1, 0);
  await p.waitForFunction(() => __dbg.gs === 'play' && /ラウンド2/.test(document.querySelector('#top').textContent), null, { timeout: 60000 });
  r = await ev(() => { const F = __dbg.fighters; return [F[0].rw, F[1].rw, F[0].hp, F[1].alive, F[1].hp, F[0].inv.potion, Math.hypot(F[1].pos.x - F[1].home.x, F[1].pos.z - F[1].home.z) < 3, document.querySelector('#score .me b').textContent]; });
  ok(r.join() === '1,0,100,true,100,0,true,●○', 'ラウンド2：HP・アイテム・場所がもどる ' + r);
  await shot('duel-r2');
  // ラウンド2：時間切れでHPの多い相手の勝ち（1−1）→ ラウンド3：自分の勝ちで2本先取
  await ev(() => { __dbg.fighters[0].hp = 30; __dbg.setTime(.3); });
  await p.waitForFunction(() => __dbg.gs === 'play' && /ラウンド3/.test(document.querySelector('#top').textContent), null, { timeout: 60000 });
  ok(await ev(() => __dbg.fighters.map(f => f.rw).join()) === '1,1', '時間切れはHPの多いほうのラウンド（1−1）');
  await kill(1, 0);
  await p.waitForFunction(() => __dbg.gs === 'end', null, { timeout: 60000 });
  r = await ev(() => [document.querySelector('.res').textContent, document.querySelector('#panel h2').textContent, document.querySelector('#ov').classList.contains('side')]);
  ok(r[0] === '勝利！' && r[1].startsWith('2 − 1') && r[2], '1対1の結果（2本先取・表彰つき） ' + r);
  // 撃破数（4羽で全員が敵）。CPUどうしで倒して、時間切れでCPUの勝ち
  await p.tap('#torule'); await p.waitForSelector('#cpugo'); await p.tap('[data-k="rule:score"]'); await p.waitForTimeout(150);
  await p.tap('#cpugo'); await p.waitForFunction(() => __dbg.gs === 'play');
  r = await ev(() => [__dbg.fighters.length, __dbg.fighters.every(f => f.team === null), __dbg.fighters[1].name]);
  ok(r[0] === 4 && r[1] && r[2] === 'ゴウケン', '撃破数：4羽・チームなし・席1は選んだCPU ' + r);
  // CPUのねらい：自分と戦っている（ロック・ねらわれている）相手は後回しにして、空いている相手をねらう
  r = await ev(() => new Promise(res => {
    const F = __dbg.fighters, P = F[0];
    const at = [[0, 0], [0, 2], [3, 0], [6, 0]]; F.forEach((f, i) => { f.pos.set(at[i][0], 0, at[i][1]); f.vel.set(0, 0, 0); });
    F[1].ai.target = P; F[1].ai.t = 99; __dbg.setLock(F[1]); F[2].ai.t = 0; F[3].ai.t = 0; F[2].ai.target = F[3].ai.target = null;
    const c0 = __dbg.clock; const w = () => __dbg.clock > c0 + .03 ? res([F[2].ai.target && F[2].ai.target.name, F[3].ai.target && F[3].ai.target.name, F[3].name, F[2].name]) : requestAnimationFrame(w); w();
  }));
  ok(r[0] === r[2] && r[1] === r[3], 'CPUは戦っている相手を後回しにして、空いている相手どうしで戦う ' + r);
  // 画面の外の敵の矢印：カメラのうしろにいると下のふちに出る、映っていれば出ない
  const arrow = (side) => ev(s => new Promise(res => {
    const F = __dbg.fighters, P = F[0], cam = __dbg.camera, rt = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize(), fw = new THREE.Vector3(); cam.getWorldDirection(fw); fw.setY(0).normalize();
    F.slice(1).forEach((f, i) => f.pos.set(30 + i * 3, 0, 30));
    if (s) F[2].pos.copy(P.pos).addScaledVector(fw, -10.5); else F[2].pos.copy(P.pos).addScaledVector(fw, 4); F[2].state = 'idle';
    const c0 = __dbg.clock; const w = () => { if (__dbg.clock < c0 + .03) return requestAnimationFrame(w); const a = [...document.querySelectorAll('.oarr')].filter(e => getComputedStyle(e).display !== 'none'); res([a.length, a.length ? parseFloat(a[0].style.top) > innerHeight / 2 : null, +cam.position.distanceTo(P.pos).toFixed(1), +F[2].pos.distanceTo(P.pos).toFixed(1), F[2].alive]); }; w();
  }), side);
  r = [await arrow(true)]; await shot('arrow'); r.push(await arrow(false));
  ok(r[0][0] === 1 && r[0][1] === true && r[1][0] === 0, '画面の外の敵の矢印（カメラのうしろなら下・映っていればなし） ' + JSON.stringify(r));
  await ev(() => { __dbg.setLock(null); __dbg.fighters.forEach(f => f.pos.copy(f.home)); });
  await kill(1, 2); await kill(3, 2);
  await p.waitForTimeout(300);
  r = await ev(() => [document.querySelector('#score').textContent, document.querySelector('#score .me b').textContent]);
  ok(/^1.*4/.test(r[0]) && r[1] === '0', '点数の帯（1位が先頭）・自分の点数 ' + r);
  await shot('play-score');
  // アシスト：倒れる前の8秒以内に10ダメージ以上（合計）与えていたら1点。足りなければなし
  r = await ev(() => { const F = __dbg.fighters, o = F[2]; Object.assign(o, { iT: 0, spawnT: 0, state: 'idle', hits: [] }); const a1 = F[1].assists, a3 = F[3].assists, s0 = __dbg.score(F[0]);
    o.hurt(6, F[1]); o.iT = 0; o.state = 'idle'; o.hurt(6, F[1]); o.iT = 0; o.state = 'idle'; o.hurt(5, F[3]); o.iT = 0; o.state = 'idle'; o.hurt(500, F[0]);
    return [F[1].assists - a1, F[3].assists - a3, __dbg.score(F[0]) - s0, document.querySelector('#toast') ? document.querySelector('#toast').textContent : '']; });
  ok(r[0] === 1 && r[1] === 0 && r[2] === 2, 'アシスト（12ダメージは1点・5ダメージはなし）・とどめは2点 ' + r);
  await ev(() => __dbg.setTime(.3));
  await p.waitForFunction(() => __dbg.gs === 'end', null, { timeout: 60000 }); await p.waitForTimeout(800);
  r = await ev(() => [document.querySelector('.res').textContent, __dbg.fighters[2].winT, __dbg.player.loseT, __dbg.fighters[2].pos.x.toFixed(1), document.querySelector('.rank tr:nth-child(2) .nm').textContent === __dbg.fighters[2].name]);
  ok(r[0] === '敗北…' && r[1] === 1 && r[2] === 1 && r[3] === '0.0' && r[4], '撃破数の結果：いちばん点の多いCPUが真ん中・自分は負け ' + r);
  await shot('result-score');
  // 生き残り（今までのルール）
  await p.tap('#torule'); await p.waitForSelector('#cpugo'); await p.tap('[data-k="rule:surv"]'); await p.waitForTimeout(150);
  await p.tap('#cpugo'); await p.waitForFunction(() => __dbg.gs === 'play'); await wait(.1);   // 1コマ描いてから読む（描く前だと前の試合の文字のまま）
  r = await ev(() => [__dbg.fighters.length, document.querySelector('#top').textContent, getComputedStyle(document.querySelector('#score')).display]);
  ok(r[0] === 4 && r[1] === '残り 4人 / 2:30' && r[2] === 'none', '生き残り：今までどおり ' + r);
  await kill(0, 1); await wait(2);
  r = await ev(() => [__dbg.gs, document.querySelector('#top').textContent, document.querySelector('#tores').offsetWidth ? '結果へ' : '', __dbg.camera.position.distanceTo(__dbg.player.pos) > 1]);
  ok(r[0] === 'play' && /^観戦中/.test(r[1]) && r[2] === '結果へ', '生き残り：倒れても観戦できる ' + r);
  await shot('spect');
  await kill(2, 1); await wait(.3);
  ok(await ev(() => __dbg.gs) === 'play', '観戦中、残り2羽なら続く');
  await p.tap('#tores');
  await p.waitForFunction(() => __dbg.cer && __dbg.cer.set, null, { timeout: 60000 });
  r = await ev(() => __dbg.fighters.filter(f => f.winT).map(f => [f.place, f.pos.x.toFixed(1)].join('/')));
  ok(r.length === 1 && r[0] === '1/0.0', '「結果へ」で表彰：残りHPの多い羽が1位でものさしの上 ' + r);
  await p.waitForFunction(() => __dbg.gs === 'end', null, { timeout: 60000 }); await p.waitForTimeout(600);
  r = await ev(() => [document.querySelector('.res').textContent, document.querySelectorAll('.rank tr').length, document.querySelector('#ov').classList.contains('side'), [...document.querySelectorAll('.rank tr td:first-child')].map(e => e.textContent).join(), document.querySelector('.rank tr.me td').textContent]);
  ok(r[0] === '敗北…' && r[1] === 5 && r[2] && r[3] === '1,2,3,4' && r[4] === '4', '生き残りの結果：倒れた順の表 ' + r);
  await shot('result-surv');
  console.log('NG:', ng.length); console.log(errs.join('\n') || 'NO ERRORS'); await b.close();
})();
