// 仕事4・6。床からの通し歩きはゲームの1/60秒ごとに入力する。撮影だけは場所を指定して開始。
const { chromium } = require('playwright');


async function withRoom(test) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' || m.text().includes('[solo.js]')) errors.push(m.text()); });
    const ok = (pass, name, result = '') => {
      console.log(pass ? 'OK' : 'NG', name, JSON.stringify(result));
      if (!pass) process.exitCode = 1;
    };
    await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript',
      path: __dirname + '/.cache/three.min.js' }));
    await require('./font.js')(page);
    await page.goto('http://localhost:8765/index.html?mock');
    await page.waitForFunction(() => window.__dbg && __dbg.gs === 'title');
    await page.click('#title'); await page.click('#h-solo');
    await page.evaluate(() => {
      const G = PenGame, start = G.solo.start;
      __dbg.freeze(true);
      window.__soloSeed = 3080;
      G.solo.start = run => {
        window.__run = run;
        run.spawn = __spawn;
        return start(run);
      };
      window.__step = (n, x = 0, z = 0, jump = false) => {
        __dbg.step(n, { move: { x, z }, jump });
        __run.update(n / 60, G);
        __dbg.fx(n / 60);
      };
      window.__start = (x, z, y = 0, desk = false) => {
        if (G.solo.running) G.solo.end('quit');
        window.__spawn = { x, z, y, yaw: 0 };
        document.querySelector('#solo-go').click();
        if (!desk) {
          for (const e of G.enemy.list) e.damage(100);
          __step(121);
        }
        return G.player;
      };
      // 経路テストは各回の配置後に敵を除き、移動だけを測る。
      window.__walk = (x, z) => {
        const P = G.player, p = P.pos;
        for (let i = 0; i < 1200; i++) {
          const dx = x - p.x, dz = z - p.z, len = Math.hypot(dx, dz);
          if (len < .1 && !P.lad && !P.clb) return;
          const u = dx / len, v = dz / len;
          __step(1, u, v);
        }
        throw new Error('進めない ' + [x, z] + ' 現在 ' + p.toArray() + ' ' + G.solo.top);
      };
      window.__wall = () => {
        const heights = [];
        for (const [x, z] of [[56, 7], [58, -10], [65, -10], [65, 8], [73, 8], [73, -8], [78, -8],
          [80, 8], [87, 8], [87, -10], [95, -10], [95, 7], [100, 7], [102, -10], [109, -10], [109, 7], [128, 7], [138, 5]]) {
          __walk(x, z);
          heights.push(G.player.pos.y);
        }
        return heights;
      };
    });
    await test(page, ok);
    ok(!errors.length, '最後までエラーなし', errors);
  } finally {
    await browser.close();
  }
}
module.exports = withRoom;

if (require.main === module) withRoom(async (page, ok) => {
  await page.setViewportSize({ width: 667, height: 375 });
  const routes = await page.evaluate(() => [false, true].map(wall => {
    const G = PenGame, P = __start(-16.5, 28), start = __dbg.clock;
    G.enemy.clear();
    __walk(-12, 16);
    if (wall) {
      __walk(34, 19); __walk(38, 19);
      __step(96, 0, -1);
      __wall();
    } else {
      __walk(34, 14); __walk(44, 14); __walk(138, 11);
    }
    const base = __dbg.clock, levels = [];
    let outside = 0;
    function go(x, z) { __walk(145 + x, -2 + z); }
    for (let i = wall ? 4 : 0; i < 8; i++) {
      if (!(i % 2)) {
        if (i !== 2) { go(-7, 7); go(7, 7); go(7, 0); go(-7, 0); go(-7, -8); }
        if (i === 2) { go(-4, 0); go(4, -7); go(4, -9.6); go(7, -9.6); }
        go(7, -8);
      } else {
        go(7, -4.8);
        if (i === 5) go(4, 2);
        else { go(-7, -4.8); go(-7, 0); go(7, 0); go(7, 7); }
        go(-7, 7);
        go(-7, 13);
        for (let j = 0; j < 120 && !P.lad; j++) __step(1, 0, -1);
        if (P.lad && P.pos.z > 9) outside++;
        go(-7, 9);
      }
      levels.push(P.pos.y);
    }
    go(0, 7);
    const key = __dbg.clock, top = G.solo.top;
    const icon = document.querySelector('#solo-key'), b = icon?.getBoundingClientRect();
    const badge = !!b && getComputedStyle(icon).visibility === 'visible' && b.width > 0 && b.left >= 0 &&
      b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight;
    // 最短の帰りはふちから飛び降りる。はしごでの往復も別に確かめる。
    go(-1, 12);
    __walk(126, 14);
    const landing = P.pos.toArray();
    __walk(33, 14); __walk(12, 20); __walk(5, 47); __walk(-11.8, 70);
    const goal = G.solo.top, end = __dbg.clock;
    const door = G.solo.root.getObjectByName('rug-door');
    __step(30);
    const moving = door.visible && door.position.y < 0;
    __step(120);
    const waiting = !door.visible && !G.cine.active && G.solo.running;
    for (let i = 0; i < 120 && !G.cine.active; i++) __step(1, -1);
    return { levels, top, badge, outside, landing, goal, moving, waiting,
      intro: G.cine.active && !document.querySelector('#solo-key'), time: end - start, climb: key - base };
  }));
  const [route, high] = routes;
  ok(high.goal === '星のラグへ' && high.intro && high.levels.join() === '22.5,27,31.5,36',
    '坂の下からシーソーと壁の道を使った場合の秒', high);
  const fastest = Math.min(route.time, high.time);
  ok(route.levels.every((y, i) => y === 4.5 * (i + 1)) && route.top === 'かぎ 1/1' && route.badge &&
    route.outside === 4 && route.landing[1] === 0, '床から外はしごを通って鍵・降りて門へ', route);
  ok(route.climb >= 60 && route.climb <= 90 && fastest >= 120 && fastest <= 180,
    '本棚60〜90秒、最短の歩行120〜180秒（戦闘なし）', [route.climb, fastest]);
  ok(route.goal === '星のラグへ' && route.moving && route.waiting && route.intro,
    '鍵で開錠、門の前で待っても終わらず、中に入ると紹介ムービー');
  const retry = await page.evaluate(() => {
    const G = PenGame, P = __start(152, -9.5, 13.5);
    G.enemy.clear();
    __step(43, 1, 0, true);
    __step(100);
    const floor = P.pos.y;
    __walk(152, -9.5);
    return [floor, P.pos.y];
  });
  ok(retry.join() === '0,13.5', '右側へ落ちたら、登った段まで戻れる', retry);
  const rope = await page.evaluate(() => {
    const G = PenGame, P = __start(142, 5, 36);
    G.enemy.clear();
    let turn = false, ladder = false;
    for (let i = 0; i < 1100; i++) {
      __step(1, 0, 1);
      if (P.clb?.rev) turn = true;
      if (P.lad) ladder = true;
      if (ladder && P.ground && !P.lad) break;
    }
    const y = P.pos.y;
    __walk(142, 6); __walk(145, 5);
    return { turn, ladder, y, retry: P.pos.y, top: G.solo.top };
  });
  ok(rope.turn && rope.ladder && !rope.y && rope.retry === 36 && rope.top === 'かぎ 1/1',
    '仮の帰り道で床まで下り、もう一度登って鍵', rope);
}).catch(err => { console.error(err); process.exitCode = 1; });
