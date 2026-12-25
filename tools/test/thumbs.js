// 小さな絵（そうび・ずかん・アイテム欄のアイコン）を img/gear/ に作る。ゲームの3Dの形をそのまま描いて webp にする（ゲームは、この絵を読むだけ）
//   thumbs.js        … 全部作り直す（頭・体・武器の形や色を変えたら必ず）
//   thumbs.js check  … 今の形と img/gear/ の絵をくらべる（作り直しわすれを見つける。書きかえない）
const fs = require('fs'), { chromium } = require('playwright'), DIR = __dirname + '/../../img/gear/', check = process.argv[2] === 'check';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } }), errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock&thumbs'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, null, { timeout: 30000 });
  const old = check ? Object.fromEntries(fs.readdirSync(DIR).filter(f => f.endsWith('.webp')).map(f => [f.slice(0, -5), 'data:image/webp;base64,' + fs.readFileSync(DIR + f).toString('base64')])) : {};
  const res = await p.evaluate(async old => {
    const L = __dbg.thumbs(), out = {}, px = async u => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 240; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [c, x.getImageData(0, 0, 240, 240).data]; };
    for (const [k, u] of Object.entries(L)) {
      if (!u) continue; const [c, a] = await px(u), o = { url: c.toDataURL('image/webp', .86) };
      if (old[k]) { const d = (await px(old[k]))[1]; let n = 0; for (let i = 0; i < a.length; i += 4) { const A = a[i + 3] / 255, D = d[i + 3] / 255; if (Math.abs(a[i] * A - d[i] * D) + Math.abs(a[i + 1] * A - d[i + 1] * D) + Math.abs(a[i + 2] * A - d[i + 2] * D) + 255 * Math.abs(A - D) > 110) n++; } o.diff = n / 576; }
      out[k] = o;
    }
    return out;
  }, old);
  let ng = 0; const ks = Object.keys(res);
  if (check) { for (const k of ks) if (!(res[k].diff < 1)) { ng++; console.log('NG', k, res[k].diff === undefined ? '絵がない' : `ちがう点 ${res[k].diff.toFixed(1)}%`); } for (const k of Object.keys(old)) if (!res[k]) { ng++; console.log('NG', k, 'もう使っていない絵'); } }
  else { fs.rmSync(DIR, { recursive: true, force: true }); fs.mkdirSync(DIR, { recursive: true }); let n = 0; for (const k of ks) { const q = Buffer.from(res[k].url.split(',')[1], 'base64'); n += q.length; fs.writeFileSync(DIR + k + '.webp', q); } console.log(`${ks.length}枚 ${Math.round(n / 1024)}KB`); }
  console.log(errs.join('\n') || 'NO ERRORS'); console.log(ng ? `NG ${ng}（thumbs.js で作り直す）` : '全部合格'); await b.close();
})();
