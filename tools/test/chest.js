// 宝箱（2027-01-01 作者「全部確定湧きじゃなくて、最初は一部だけ・時間でランダムに」）：始めは2つ・いちどに3つまで・あいている場所へランダムに・場所は床の上・取ると中身が出る・CPU戦とれんしゅう・2つの舞台。約8秒
const fs = require('fs'), { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = []; let ng = 0; const ok = (v, t, q) => { if (!v) ng++; console.log((v ? 'OK ' : 'NG ') + t, q === undefined ? '' : JSON.stringify(q)); };
  const p = await b.newPage({ viewport: { width: 480, height: 300 } }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/403|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(__dirname + '/.cache/three.min.js', 'utf8') })); await require('./font.js')(p);
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.fighters.length === 4, { timeout: 30000 }); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  for (const st of [0, 1, 2]) {
    const r = await p.evaluate(st => {
      const D = __dbg, out = { first: [], max: 0, used: [], floor: [], t: [] }; D.save.cpu.stg = st; D.save.cpu.rule = 'score';
      for (let k = 0; k < 8; k++) { D.startLocal('cpu'); out.first.push(D.chests.map((c, i) => c.active ? i : -1).filter(i => i >= 0).join()); out.vis = D.chests.filter(c => c.g.visible).length; }
      D.freeze(true); out.n = D.chests.length; for (const c of D.chests) { let m = 0; for (const [a, d] of [[0, 0], [.7, 0], [-.7, 0], [0, .6], [0, -.6]]) m = Math.max(m, Math.abs(D.groundAt(c.x + a, c.z + d, (c.y || 0) + .5) - (c.y || 0))); if (m > .05 || Math.hypot(c.x, c.z) > 28) out.floor.push([c.x, c.z, m]); }
      // 羽は動かさず、宝箱だけ 200秒 進める。出たら少しして開ける
      for (const f of D.fighters) { f.pos.set(0, 0, 0); f.alive = true; } const used = new Set(), on = new Map(); let t = 0, n = 0; D.fighters.forEach(f => { f.pos.y = 50; });
      for (; t < 200; t += .1) { D.chestTick(.1); D.fx(.1); const a = D.chests.filter(c => c.active || c.fall > 0); out.max = Math.max(out.max, a.length); D.chests.forEach((c, i) => { if (c.active && !on.has(i)) { on.set(i, t); used.add(i); n++; out.y = Math.max(out.y || 0, c.g.position.y - (c.y || 0)); } if (on.has(i) && t - on.get(i) > 16) { on.delete(i); D.openChest(c); } }); }
      out.used = used.size; out.n2 = n; out.end = D.chests.filter(c => c.g.visible).length;
      // 取る
      const c = D.chests.find(c => c.active) || (D.dropChest(D.chests.findIndex(c => !c.active)), D.chestTick(.4), D.chestTick(.4), D.chests.find(c => c.active)), me = D.player, k0 = me.inv.potion + me.inv.bomb + me.inv.rocket; me.pos.set(c.x, c.y || 0, c.z + .5); D.chestTick(.02); out.got = me.inv.potion + me.inv.bomb + me.inv.rocket - k0; out.gone = !c.active; D.freeze(false); return out;
    }, st);
    ok(r.first.every(x => x.split(',').length === 2) && r.vis === 2 && new Set(r.first).size > 2, `舞台${st}：始めは2つだけ（全部で${r.n}か所）・毎回ちがう場所`, r.first); ok(r.max <= 3 && r.n2 > 12 && r.used >= r.n * .6, `舞台${st}：いちどに3つまで・時間でいろいろな場所に出る`, [r.max, r.n2, r.used]);
    ok(!r.floor.length, `舞台${st}：場所は全部 床の上`, r.floor); ok((r.got === 1 || r.got === 3) && r.gone && r.y === 0, `舞台${st}：取ると中身が出て消える`, [r.got, r.gone, r.y]);
  }
  console.log(errs.length ? 'NG ' + errs.slice(0, 4).join('\n') : 'NO ERRORS'); console.log(ng ? 'NG が ' + ng : 'ぜんぶ OK'); await b.close();
})();
