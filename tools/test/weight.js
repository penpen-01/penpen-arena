// 重さ：1羽ぶんの三角形の数と描く回数（見える形・輪郭線・影）を、体・武器・装備ごとに数える。argv：show（表を全部出す）
// 上限（LIM＝[合計, 描く回数, 見える形]）をこえたら NG（武器は 2026-12-27 に全部作り直して下げた。決まりは docs/weapons.md）。足した装備や武器が重すぎないかを見る（決まりは docs/gear.md「重さの決まり」）
const fs = require('fs'), { chromium } = require('playwright'), show = process.argv.includes('show');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 844, height: 390 } }), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 20000 });
  const r = await p.evaluate(() => {
    const D = __dbg, f = D.fighters[1], R = {}, nt = g => (g.index ? g.index.count : g.attributes.position.count) / 3; D.freeze(true);
    const cnt = roots => { const o = { t: 0, ol: 0, sh: 0, n: 0, L: [] }; for (const q of roots) if (q) q.traverse(m => { if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return; const t = nt(m.geometry); if (m.userData.sh) { o.sh += t; o.n++; return; } let vis = true; for (let k = m; k; k = k.parent) if (k !== f.p.root && !k.visible) vis = false; if (!vis) return; m.userData.ol ? o.ol += t : o.t += t; o.n++; if (m.castShadow) { o.sh += D.shLite ? nt(D.shLite(m.geometry)) : t; o.n++; } if (t > 900 && !m.userData.ol) o.L.push(Math.round(t)); }); o.all = o.t + o.ol + o.sh; return o; };
    f.setGear('none', 'none'); f.setWeapon('iron_sword', true); const W = [f.p.wpn, f.p.off].filter(Boolean); const w0 = cnt(W), a = cnt([f.p.root]); R['体（素）'] = { t: a.t - w0.t, ol: a.ol - w0.ol, sh: a.sh - w0.sh, n: a.n - w0.n, all: a.all - w0.all, L: a.L };
    for (const id of window.PP.WLIST) { f.setWeapon(id, true); R['武器 ' + id] = cnt([f.p.wpn, f.p.off]); }
    for (const [k, L] of [['頭', Object.keys(window.PP.HEADS)], ['体', Object.keys(window.PP.BODIES)]]) for (const id of L) { if (id === 'none') continue; k === '頭' ? f.setGear(id, 'none') : f.setGear('none', id); R[k + ' ' + id] = cnt(f.p.gear.flatMap(q => Object.values(q.parts))); }
    return R;
  });
  const LIM = { 体: [25000, 28], 武器: [12000, 15, 5000], 頭: [8000, 10], 装備: [18000, 18] }; let ng = 0; const rows = Object.entries(r).sort((a, b) => b[1].all - a[1].all);
  for (const [k, v] of rows) { const l = k.startsWith('体（') ? LIM.体 : k.startsWith('武器') ? LIM.武器 : k.startsWith('頭') ? LIM.頭 : LIM.装備, bad = v.all > l[0] || v.n > l[1] || v.t > (l[2] || 1e9); if (bad) ng++; if (show || bad) console.log((bad ? 'NG ' : '   ') + k.padEnd(28) + ` 合計 ${Math.round(v.all)}（見える ${Math.round(v.t)}・輪郭 ${Math.round(v.ol)}・影 ${Math.round(v.sh)}） ${v.n}回` + (show && v.L.length ? ' 大きい部品 ' + v.L.join(',') : '')); }
  console.log(ng ? `NG ${ng}件` : 'OK 重さは上限の中', errs.join('\n') || 'NO ERRORS'); await b.close();
})();
