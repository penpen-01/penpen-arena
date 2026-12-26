// 監修用：頭と体の装備の動きを、試合の画面（れんしゅう）でそのまま録る。走る → 止まる → 横へ走る → 折り返して跳ぶ → 止まる → ダッシュ（約8秒）
// argv: 頭 体 出力の頭。out/<頭>-vid.mp4（ゲームの時計の速さに合わせる）と、途中のコマを並べた out/pose/<頭>-vid.png
const THREE_JS = __dirname + '/.cache/three.min.js', SP = __dirname + '/out';
const [head = 'crown', body = 'cape', pre = 'gear', kind = ''] = process.argv.slice(2);   // kind：run＝だんだん加速 → ダッシュ → 止まる → 手前へ（ローラー）・dash＝歩く → ダッシュ → 折り返し（ダイバー）
const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
(async () => {
  const W = 640, H = 360, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: `${SP}/vid-${pre}`, size: { width: W, height: H } } }), t0 = Date.now(), p = await c.newPage();
  p.on('pageerror', e => console.log('PAGEERR ' + e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#t-tap'); await p.waitForTimeout(300); await p.click('#h-vs'); await p.waitForSelector('#cpu'); await p.click('#t-prac'); await p.waitForSelector('#prac'); await p.click('#prac');
  await p.waitForFunction(() => __dbg.gs === 'play', { timeout: 30000 });
  // 相手を消して、まん中の広い所から始める
  await p.evaluate(([h, b, k]) => { const D = __dbg, f = D.player; f.setGear(h, b); f.setWeapon('iron_sword', true); D.fighters.forEach(o => { if (o !== f) { o.update = () => {}; o.pos.set(0, -50, 0); o.p.root.visible = false; o.sync(); } }); f.pos.x = f.pos.z = 0; if (k) f.pos.set(2, 0, 15); }, [head, body, kind]);
  const clk = () => p.evaluate(() => __dbg.clock), wait = async s => { const k = await clk(); await p.waitForFunction(v => __dbg.clock > v, k + s, { timeout: 60000, polling: 30 }); };
  await wait(.6); const a = Date.now(), k0 = await clk(), kd = k => p.keyboard.down(k), ku = k => p.keyboard.up(k);
  await wait(.4);
  if (kind === 'run') { await kd('KeyW'); await wait(2.1); await kd('ShiftLeft'); await wait(.45); await ku('ShiftLeft'); await ku('KeyW'); await wait(1.1); await kd('KeyS'); await wait(1.3); await ku('KeyS'); await wait(.8); }
  else if (kind === 'dash') { await kd('KeyW'); await wait(.5); await kd('ShiftLeft'); await wait(1.1); await ku('KeyW'); await kd('KeyS'); await wait(1.2); await ku('ShiftLeft'); await ku('KeyS'); await wait(.7); }
  else {
  await kd('KeyW'); await wait(.9); await ku('KeyW'); await wait(.6);                                                       // 走る → 止まる
  await kd('KeyD'); await wait(.8); await ku('KeyD'); await kd('KeyA'); await wait(.5); await p.keyboard.press('Space', { delay: 80 }); await wait(1); await ku('KeyA'); await wait(.6);   // 横へ走る → 折り返して跳ぶ
  await kd('KeyW'); await wait(.25); await kd('ShiftLeft'); await wait(.45); await ku('ShiftLeft'); await ku('KeyW'); await wait(.6);   // ダッシュ
  }
  await wait(.3);
  const z = Date.now(), k1 = await clk(); console.log('時計', (k1 - k0).toFixed(1), '本当の秒', ((z - a) / 1000).toFixed(1));
  const v = await p.video(); await c.close(); const f = await v.path(); await b.close();
  const sp = (k1 - k0) / ((z - a) / 1000), out = `${SP}/${pre}-vid.mp4`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String((a - t0) / 1000), '-t', String((z - a) / 1000), '-i', f, '-vf', `setpts=PTS*${sp.toFixed(4)},fps=30`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', out]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out, '-vf', 'fps=2,scale=400:-1,tile=5x5', '-frames:v', '1', `${SP}/pose/${pre}-vid.png`]);
  console.log('video', out, fs.statSync(out).size); fs.rmSync(`${SP}/vid-${pre}`, { recursive: true });
})();
