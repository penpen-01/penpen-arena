// 片刃の武器（大剣）の刃の向き：技で振ったとき、刃の側から当たっているか（峰から当たっていないか）を数字で確かめる
// 使い方: node edge.js [武器 ... | all]   （なしなら片刃の武器を、種類と技の組み合わせごとに1本ずつ。all で全部）
// 刃の向きは武器の種類（ひな形）で決まり、測るのは武器の中の決まった点なので、同じ種類・同じ技の武器は同じ結果になる。だから1本だけ見る
// 当たるところ（当たりの時間の .03 前〜.05 後。回る技は回っている間）で刃の中ほどが速く動いているコマを見て、
// 「動く向き」と「刃の向き」がどれだけそろっているか（lead：+1 で刃が先、-1 で峰が先）を速さで重みをつけて平均する。
// 振りかぶり（峰が先に動くのが自然）は見ない。双剣は当たりごとの hand（R 右・L 左・B 両方）の剣を見る
const THREE_JS = __dirname + '/.cache/three.min.js';
const { chromium } = require('playwright'); const fs = require('fs');
const OK_LEAD = .3;   // これより小さいと NG（峰から当たって見える）
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 320, height: 240 } })).newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(THREE_JS, 'utf8') }));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await p.goto('http://localhost:8765/index.html?mock'); await p.waitForFunction(() => window.__dbg && __dbg.gs === 'title', { timeout: 20000 });
  await p.click('#title'); await p.waitForTimeout(300); await p.click('#h-eq'); await p.waitForTimeout(300);
  const arg = process.argv.slice(2);
  const ids = arg.length && arg[0] !== 'all' ? arg : await p.evaluate(all => { const seen = new Set();
    return Object.keys(__dbg.WEAPONS).filter(k => { if (!__dbg.buildWeapon(k).userData.edge) return false; if (all) return true;
      const w = __dbg.WEAPONS[k], key = [w.type, w.skill, w.sp].join('|'); if (seen.has(key)) return false; seen.add(key); return true; }); }, arg[0] === 'all');
  let ng = 0;
  for (const id of ids) {
    await p.evaluate(id => document.querySelector(`#e-pick [data-id=${id}]`).click(), id); await p.waitForTimeout(200);
    const rows = await p.evaluate(() => {
      const f = __dbg.player, P = f.p, T = THREE, E = P.wpn.userData.edge; f.update = function () {};
      if (!E) return null;
      // 測る点：刃の中ほど（大剣は根元から .9、短い剣は刃先までの 65%）
      const MZ = Math.min(.9, P.wpn.userData.tip.position.z * .65);
      const meas = hand => {
        P.root.updateMatrixWorld(true);
        const ri = new T.Matrix4().copy(P.root.matrixWorld).invert(), w = hand === 'L' ? P.off : P.wpn;
        const a = w.localToWorld(new T.Vector3(0, 0, MZ)), e = w.localToWorld(new T.Vector3(0, E, MZ));
        return { a: a.clone().applyMatrix4(ri), e: e.applyMatrix4(ri).sub(a.clone().applyMatrix4(ri)).normalize() };
      };
      const reset = () => { f.state = 'idle'; f.st = 0; f.chargeFull = false; for (let i = 0; i < 30; i++) f.anim(.05, 0); f.snap(); };
      // 構え：刃がどちらを向いているか（前・上。ペンペンの向きで）
      reset(); for (let i = 0; i < 30; i++) f.anim(.05, 0); const id0 = meas('R');
      const out = [{ name: '構え', info: `刃の向き 前 ${id0.e.z.toFixed(2)}・上 ${id0.e.y.toFixed(2)}` }];
      // win：見る時間 [[始め, 終わり, 手], ...]。手ごとに測って、それぞれ1行にする
      const sweep = (name, state, mv, dur, win) => {
        for (const hand of ['R', 'L']) {
          const W = win.filter(w => w[2] === hand); if (!W.length) continue;
          reset(); f.state = state; f.mv = mv; let prev = null, sw = 0, sl = 0, mn = 9, n = 0;
          const N = Math.ceil(dur / .008);
          for (let i = 0; i <= N; i++) {
            f.st = dur * i / N; f.anim(dur / N, 0); const m = meas(hand);
            if (prev && W.some(([a, b]) => f.st >= a && f.st <= b)) {
              const v = m.a.clone().sub(prev.a), sp = v.length() / (dur / N);
              if (sp > 6) { const l = v.normalize().dot(m.e); sw += sp; sl += sp * l; n++; if (sp > 20) mn = Math.min(mn, l); }
            }
            prev = m;
          }
          out.push({ name: name + (P.dual ? (hand === 'L' ? '・左' : '・右') : ''), lead: n ? sl / sw : null, min: mn < 9 ? mn : null, n });
        }
      };
      // 当たりごとの見る時間と手（B は右と左の両方）
      const hitWin = (D, spin) => {
        const hs = (D.hits || (D.t !== undefined ? [D] : [])).concat(D.fin ? [D.fin] : []);
        const hands = h => { const x = h.hand || (D.hand) || 'R'; return x === 'B' ? ['R', 'L'] : [x]; };
        if (!hs.length) return [[0, D.dur, 'R']];
        if (spin) return [[Math.min(...hs.map(h => h.t)), D.dur, 'R']];
        return [].concat(...hs.map(h => hands(h).map(x => [h.t - .03, h.t + .05, x])));   // 技のキーは「当たりの .03 前から .05 後まで」で振り抜く
      };
      const MV = __dbg.MOVES[f.wt] || {};
      for (const k in MV) sweep('技 ' + k + '（' + MV[k].anim + '）', 'attack', k, MV[k].dur, hitWin(MV[k]));
      const spin = k => k === 'whirl' || k === 'cyclone';
      sweep('スキル ' + f.SK.name, 'skill', 'a1', f.SK.dur, hitWin(f.SK, spin(f.SK.kind)));
      sweep('必殺技 ' + f.SP.name, 'special', 'a1', f.SP.dur, hitWin(f.SP, spin(f.SP.kind)));
      return out;
    });
    if (!rows) { console.log(id, '両刃なので見ない'); continue; }
    console.log('---', id);
    for (const r of rows) {
      if (r.info) { console.log('  ' + r.name.padEnd(14), r.info); continue; }
      if (r.lead === null) { console.log('  ' + r.name.padEnd(14), '速く振るところがない（見ない）'); continue; }
      const bad = r.lead < OK_LEAD; if (bad) ng++;
      console.log('  ' + r.name.padEnd(14), (bad ? 'NG ' : 'OK ') + '刃が先 ' + r.lead.toFixed(2) + (r.min !== null ? '（いちばん速いところの最小 ' + r.min.toFixed(2) + '）' : ''));
    }
  }
  console.log(ng ? `NG ${ng}（峰から当たっている技があります）` : 'ALL OK');
  console.log(errs.length ? errs.join('\n') : 'NO ERRORS'); await b.close();
})();
