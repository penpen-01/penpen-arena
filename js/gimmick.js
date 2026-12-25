// 装備の効果（2026-12-25 作者と決めた）。形は js/gear.js・js/gear2.js、しくみはここ、呼ぶ所は js/game.js の `GIM.`。決めた数字と理由は docs/gear.md「装備の効果」
// ・体：動きが変わる特殊能力（1着に1つ。表 BK）。頭：数字の強化だけ（表 N.head。上がる物も下がる物もある）。頭と体が同じ効果にはしない。そろえると強くなる しくみはない
// ・通信対戦：速さ・受けるダメージ・自分の攻撃は、その羽を動かしている端末が決める（今までの知らせ hit だけを使うので、古い端末ともつながる）。
//   ほかの端末の羽の見た目は、届いた状態（回避・スキル・飛んでいるか）から同じ物を出す。絵の具で滑るかどうかは、ふんだ羽の端末が決める
window.GimKit = T => {
  const { THREE, SHARED, IMP, fx, particle, fxBill, sparks, puff, dmgText, toast, sfx, V3, rnd, pick, clamp, angDiff, hitList, ally, xr, applyHit, groundAt, E } = T;
  const TAU = Math.PI * 2;

  // ===== 数字（工房の「スタミナ・ゲージ」タブで変えられる） =====
  const N = {
    solo: 7,                                                                                             // 1人用だけ：足もとの床から この高さより上では、ジェットパックと紙ひこうきが使えない（塔やタンスの上から、鍵なしで大ボスの囲い〔高さ 10m〕に入れてしまい、出られなくなるため）
    prop: { fall: 1.5, sta: 14, move: .55 },                                                              // ジェットパック（前はプロペラの帽子）：落ちる速さ・1秒に使うスタミナ・横に動ける速さの割合
    march: { per: 8, max: 5, keep: 2.5, speed: .04, rate: .035 },                                         // 兵隊：1段たまるダメージ（当てた回数で数えると、手数の多い双剣とグローブだけが強いため）・段の数・続く秒・1段ごとの移動と攻撃の速さ
    radar: { far: 32 },                                                                                   // レーダー：この距離から点滅が速くなり始める
    ori: { spd: 10, fall: 1.4, sta0: 10, sta: 9, turn: .6, max: 3 },                                            // おりがみ：進む速さ・落ちる速さ・始めと1秒のスタミナ・曲がる速さ・飛べる秒（高い所から遠くへ飛びすぎないように）
    block: { cut: .2, hits: 4, win: 1.8, slow: .06 },                                                     // つみき：減らすダメージ・何回まで ふんばれるか・数える秒・足がおそくなる割合
    paint: { life: 4.5, r: .8, slow: .4, gap: .75, max: 14 },                                             // 芸術家：絵の具の残る秒・半径・おそくなる割合・置く間かく・1羽の数
    pirate: { kb: .6, item: 1 },                                                                          // 海賊：ふっとばす力・宝箱でおまけにもらえる数
    ninja: { life: 1.8, cd: 8, lure: 11 },                                                                // 忍者（攻撃をぎりぎりで よけたら身代わり。evade）：身代わりの残る秒・次に出せるまでの秒・CPUなどを引きつける距離
    resc: { fire: .7, r: 3.4, push: 8, cd: 3, dmg: 1 },                                                   // レスキュー：炎を減らす割合・泡の届く距離・押す強さ・もう一度出せるまでの秒・ダメージ
    cow: { lock: .4, shot: .25, first: .25, dmg: .12, far: 6 },                                           // カウボーイ：ロックの距離・弾の速さ・最初の一撃の速さ・遠くの相手へのダメージ・遠いとみなす距離
    chef: { potion: .4, hp: .5, wait: 4, sta: .2 },                                                       // コック：回復薬・1秒の回復・攻撃を受けてから何秒待つか・スタミナの回復
    diver: { crawl: .8, slide: .25, kb: .4, wind: .4 },                                                   // ダイバー：ほふく・お腹すべりの速さ・ふっとびにくさ・爆風（風の効果）にはさらに
    fes: { need: 90, ko: .5, dur: 8, speed: .15, rate: .12, atk: .1 },                                     // おまつり：フィーバーまでに当てるダメージ・倒すとたまる割合（1でフィーバー）・秒・速さ・攻撃の速さ・攻撃力
    roll: { up: .3, dash: .12, sec: 2, grip: 5, stop: 3.2, drift: .55 },                                  // ローラー：走り続けると速くなる割合（歩き・ダッシュ）・そこまでの秒・曲がり・止まりのすべりにくさ・ドリフトの角度
    // 頭：数字の強化（.1 で 10%。マイナスは下がる）。小さく上がるだけの物と、大きく上がって何かが下がる物の2種類。同じ名前のそろいの体と同じ効果にはしない
    head: {
      crown: { gauge: .08 }, valkyrie: { sta: .15 }, silk: { gauge: .08 }, explorer: { potion: .3 }, robo: { def: .04 }, head_propeller_cap: { spd: .04 }, head_toy_soldier: { kb: .15 }, head_space_radar: { lock: .5 },
      head_artist_beret: { push: .15 }, head_pirate_hat: { atk: .05 }, head_rescue_helmet: { def: .04 }, head_chef_hat: { smax: .12 }, head_diver_cap: { sta: .15 },
      wizard: { gauge: .2, def: -.08 }, viking: { atk: .1, def: -.08 }, goggle: { shot: .25, lock: .4, spd: -.04 }, knight: { def: .1, spd: -.06 }, box: { spd: .07, def: -.08 }, head_bulb_helmet: { gauge: .18, smax: -.12 },
      head_origami_samurai: { spd: .07, kb: -.25 }, head_block_crown: { atk: .1, spd: -.06 }, head_ninja_band: { sta: .3, atk: -.05 }, head_cowboy_hat: { push: .3, kb: -.2 }, head_matsuri_hachimaki: { smax: .25, def: -.06 },
    },
  };
  // 体 → 能力
  const BK = { jet: 'prop', body_toy_soldier: 'march', body_origami_samurai: 'ori', body_block_armor: 'block', body_artist_smock: 'paint', body_pirate_vest: 'pirate', body_ninja_dogi: 'ninja', body_rescue_vest: 'resc', body_cowboy_vest: 'cow',
    body_chef_apron: 'chef', body_marine_gear: 'diver', body_matsuri_happi: 'fes', body_roller_dash: 'roll' };
  const lv = (f, k) => f && !f.foe && BK[f.body] === k ? 1 : 0;                      // 体の能力が効いているか（0 か 1）
  const hs = (f, k) => { const h = f && !f.foe && N.head[f.head]; return h && h[k] || 0; };   // 頭の数字
  // 頭の数字の名前：[上がるとき, 下がるとき, くわしくの文字, 逆に書く（受けるダメージなど、へるほど良い物）]
  const HST = { atk: ['攻撃力', '攻撃力', '当てるダメージ'], def: ['守り', '守り', '受けるダメージ', 1], spd: ['足の速さ', '足の速さ', '足の速さ'], sta: ['スタミナの回復', 'スタミナの回復', 'スタミナの回復'], smax: ['スタミナの量', 'スタミナの量', 'スタミナの最大'],
    gauge: ['技ゲージのたまり', '技ゲージのたまり', '技ゲージのたまる速さ'], push: ['ふっとばす力', 'ふっとばす力', 'ふっとばす力'], kb: ['ふっとびにくい', 'ふっとびやすい', 'ふっとぶ距離', 1], potion: ['回復薬', '回復薬', '回復薬の回復量'],
    lock: ['ロックの距離', 'ロックの距離', 'ロックできる距離'], shot: ['弾の速さ', '弾の速さ', '弾の速さ'] };
  // 羽ごとの様子。wasG 前のコマで床にいたか・rv ローラーの速さ・run 走り続けた割合・tn おまつりのたまり・fev フィーバーの残り・com 兵隊の段・cd 次の段までにためたダメージ・dec 身代わりが出ている残り（通信のしるし）・bn つみきで受けた数
  const st = f => f.gm || (f.gm = { wasG: true, fly: 0, flying: false, out: false, glide: null, com: 0, comT: 0, beat: 0, flash: 0, still: 0, bn: 0, bT: 0, hit: 0, hurtAt: -9, decCd: 0, foamCd: 0, siren: 0, lock: 0, tn: 0, tT: 0, fev: 0, cd: 0, dec: 0,
    rv: V3(0, 0, 0), run: 0, dr: 0, px: null, pz: 0, pdt: 0, pnt: 0, ps: V3(0, 0, 0), pOn: false, aim: null, near: 0, rT: 0, eT: 0, e2: 0, e3: 0, e4: 0, e5: 0, n3: 0, ld: 0, nf: 0 });

  // ===== 見た目の道具 =====
  const flatRing = new THREE.RingGeometry(.84, 1, 28); flatRing.rotateX(-Math.PI / 2); SHARED.add(flatRing);
  const heart = (() => { const s = new THREE.Shape(); s.moveTo(0, -.9); s.bezierCurveTo(-1.5, .1, -.9, 1.15, 0, .45); s.bezierCurveTo(.9, 1.15, 1.5, .1, 0, -.9); const g = new THREE.ShapeGeometry(s, 6); SHARED.add(g); return g; })();
  const paper = new THREE.PlaneGeometry(1, .6); SHARED.add(paper);
  const put = (geo, pos, color, life, size, o = {}) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide })); m.position.copy(pos); m.scale.setScalar(size); E.scene.add(m);
    const q = { m, vel: o.vel || V3(0, 0, 0), life, max: life, size, grav: o.grav || 0, grow: !!o.grow }; if (o.bill) q.bill = o.turn || 0; fx.push(q);
  };
  const ring = (f, color, size, life, y = .05) => put(flatRing, V3(f.pos.x, f.pos.y + y, f.pos.z), color, life, size, { grow: true });
  const at = (f, x, y, z) => { const s = Math.sin(f.yaw), c = Math.cos(f.yaw); return V3(f.pos.x + x * c + z * s, f.pos.y + y, f.pos.z - x * s + z * c); };
  const smoke = (p, n, col = 0xffffff, r = .5) => { for (let i = 0; i < n; i++) particle(V3(p.x + rnd(-r, r), p.y + rnd(.1, 1.3), p.z + rnd(-r, r)), i % 3 ? col : 0xb9c4dc, V3(rnd(-1.4, 1.4), rnd(.2, 1.2), rnd(-1.4, 1.4)), rnd(.6, 1), rnd(.3, .55), 0); };
  const hidden = f => f.hidden || !f.alive;
  // 足もとを照らす明かり（電球の帽子。見た目だけ。羽1つに1つ。使わなくなったら消す）
  const lights = new Map(), glowTex = () => { if (glowTex.t) return glowTex.t; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), I = x.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const d = Math.min(1, Math.hypot(i % 64 - 31.5, (i >> 6) - 31.5) / 32), k = i * 4; I.data[k] = 255; I.data[k + 1] = 230; I.data[k + 2] = 130; I.data[k + 3] = 255 * Math.pow(1 - d * d, 2.4); } x.putImageData(I, 0, 0); return glowTex.t = new THREE.CanvasTexture(c); };
  function lamp(f, k) {
    let L = lights.get(f);
    if (!L) { const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-Math.PI / 2); L = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xffc23a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); L.renderOrder = 1; E.scene.add(L); lights.set(f, L); }
    const fl = f.gfl === undefined ? f.pos.y : f.gfl; L.position.set(f.pos.x, fl + .04, f.pos.z); L.scale.setScalar(3 + 2.2 * k); L.material.opacity = .34 + .66 * k; L.userData.seen = E.clock; L.visible = true;
  }

  const drop1 = (M, f) => { const o = M.get(f); E.scene.remove(o); o.traverse(m => { if (m.isMesh) { if (!SHARED.has(m.geometry)) m.geometry.dispose(); m.material.dispose(); } }); M.delete(f); };

  // ===== 絵の具（芸術家） =====
  const paints = [], COLS = [0xe8483f, 0x3f86e0, 0xf5c52e, 0x46b45a];
  const blot = (() => { const L = [0, 1, 2].map(k => { const s = new THREE.Shape(); for (let i = 0; i <= 22; i++) { const a = i / 22 * TAU, r = .86 + .13 * Math.sin(a * 3 + k * 2) + .09 * Math.sin(a * 5 + k); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); SHARED.add(g); return g; }); return () => pick(L); })();
  let pn = 0;
  function dropPaint(f, k) {
    const y = groundAt(f.pos.x, f.pos.z, f.pos.y); if (f.pos.y - y > .5) return;
    const m = new THREE.Mesh(blot(), new THREE.MeshBasicMaterial({ color: COLS[pn++ % 4], transparent: true, opacity: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.position.set(f.pos.x, y + .025 + (pn % 8) * .002, f.pos.z); m.rotation.y = rnd(0, TAU); m.renderOrder = 1; E.scene.add(m); const r = N.paint.r * (.75 + .25 * k);
    paints.push({ m, f, r, t: 0, life: N.paint.life * k });
    let n = 0; for (let i = paints.length - 1; i >= 0; i--) if (paints[i].f === f && ++n > N.paint.max) { unpaint(i); break; }
  }
  const unpaint = i => { const p = paints[i]; E.scene.remove(p.m); p.m.material.dispose(); paints.splice(i, 1); };

  // ===== 身代わり（忍者）：つみきの丸太。相手のロックと、CPU・ロックしていない相手の自動のねらいを引きつける =====
  const decoys = []; let own = false;   // own：泡の当たりを出しているところ（兵隊の段やおまつりのたまりには数えない）
  const mvD = () => ({ hits: [{ t: 9 }] });
  function decoy(f, k) {
    const g = new THREE.Group(), add = (geo, c, y, s) => { const m = new THREE.Mesh(geo, T.toonMat(c)); m.position.y = y; g.add(m); if (s) T.addOutline(m); return m; };
    add(new THREE.CylinderGeometry(.33, .36, .95, 12), 0xb07a45, .48, .02); add(new THREE.CylinderGeometry(.27, .27, .02, 12), 0xeed3a0, .965); add(new THREE.TorusGeometry(.35, .045, 6, 14).rotateX(Math.PI / 2), 0xc93a35, .66);
    const b = add(new THREE.CylinderGeometry(.07, .08, .3, 7), 0x9c6a3a, .72, .015); b.position.x = .4; b.rotation.z = -1;
    const y = groundAt(f.pos.x, f.pos.z, f.pos.y); g.position.set(f.pos.x, y, f.pos.z); g.rotation.y = f.yaw; E.scene.add(g);
    decoys.push({ decoy: true, alive: true, g, f, owner: f, pos: g.position.clone(), yaw: f.yaw, state: 'idle', st: 0, atkId: -1, hitI: 0, mvD, t: 0, life: N.ninja.life * k, team: f.team });
  }
  // 身代わりが出た：けむりと丸太。この端末の人がその羽をロックしていたら、ロックは丸太に移る（丸太が消えると alive でなくなり、ロックは外れたまま。2026-12-25 作者）
  function swap(f) {
    const g = st(f); g.decCd = N.ninja.cd; g.dec = N.ninja.life; if (!f.hidden) smoke(f.pos, 12); decoy(f, 1);
    if (f.isPlayer) dmgText(f, '身代わり！', '#c8a8ff'); else if (E.lockT === f) { E.setLock(decoys[decoys.length - 1]); toast('身代わりだ！'); }
  }
  const undecoy = i => { const d = decoys[i]; d.alive = false; E.scene.remove(d.g); T.disposeTree(d.g); decoys.splice(i, 1); };
  // f がねらっている相手 o の身代わりが近くにあれば、それを返す
  const lure = (f, o) => { if (!decoys.length || !o) return null; for (const d of decoys) if (d.f === o && d.alive && f.pos.distanceTo(d.pos) < N.ninja.lure) return d; return null; };

  // ===== 泡（レスキュー） =====
  function foam(f, k) {
    const g = st(f); if (g.foamCd > 0) return; g.foamCd = N.resc.cd; g.siren = 1.3; const d = f.fwd(), R = N.resc.r * (.8 + .2 * k);
    if (!f.hidden) { for (let i = 0; i < 30; i++) { const a = f.yaw + rnd(-.5, .5), v = rnd(3, 9.5); particle(at(f, rnd(-.15, .15), rnd(.45, .85), .5), i % 3 ? 0xffffff : 0xa9dcff, V3(Math.sin(a) * v, rnd(.2, 1.8), Math.cos(a) * v), rnd(.45, .75), rnd(.18, .38), 1.5); } sfx('dodge', f, .6); }
    if (!f.owned || E.isMenu()) return;
    for (const o of hitList()) {
      if (o === f || !o.alive || ally(o, f)) continue; const v = o.pos.clone().sub(f.pos), dy = Math.abs(v.y); v.y = 0; const L = v.length();
      if (L - xr(o) > R || dy > 1.6 || (L > .4 && v.dot(d) / L < .55)) continue;
      own = true; applyHit(o, N.resc.dmg, f, (L > .05 ? v.normalize() : d.clone()).multiplyScalar(N.resc.push * k), null, .01, false, { pull: 1, nod: 1, stg: .2 }); own = false;
    }
  }
  // 電球の帽子：スキル・必殺技で光る（見た目だけ。2026-12-25 作者「特殊能力は体のほうに」）
  function flash(f) {
    const g = st(f); if (g.flash > 0) return; g.flash = .45; if (f.hidden) return;
    const c = at(f, 0, 1.75, 0); particle(c, 0xffd21f, V3(0, 0, 0), .38, 1.1, 0, true); fxBill(IMP.star, c, 0xfffbe0, .28, 1.3, false);
  }
  function fever(f) { const g = st(f); g.tn = 0; g.fev = N.fes.dur; g.e3 = 0; if (f.isPlayer) toast('わっしょい！ おまつりフィーバー！'); sfx('chargeFull', f); sparks(at(f, 0, 1.2, 0), 0xff6a5a, 14, 5); }
  const tension = (f, v) => { if (!lv(f, 'fes')) return; const g = st(f); if (g.fev > 0) return; g.tn += v; g.tT = 6; if (g.tn > .999) fever(f); };

  // 工房に出す名前（[装備, { 数字の名前 }]）
  const LABEL = {
    solo: '1人用で、ジェットパックと紙ひこうきが使える高さ（床から m）',
    prop: ['ジェットパック', { fall: '落ちる速さ', sta: '1秒に使うスタミナ', move: '横に動ける割合' }], march: ['おもちゃの兵隊', { per: '1段たまるダメージ', max: '段の数', keep: '続く秒', speed: '1段の足の速さ', rate: '1段の攻撃の速さ' }],
    radar: ['レーダー', { far: '点滅が速くなる距離' }], ori: ['おりがみ', { spd: '進む速さ', fall: '落ちる速さ', sta0: '始めのスタミナ', sta: '1秒のスタミナ', turn: '曲がる速さ', max: '飛べる秒' }],
    block: ['つみき', { cut: '減らすダメージ', hits: 'ふんばれる回数', win: '回数を数える秒', slow: '足がおそくなる割合' }], paint: ['芸術家', { life: '絵の具の残る秒', r: '半径', slow: 'おそくなる割合', gap: '置く間かく', max: '1羽の数' }],
    pirate: ['海賊', { kb: 'ふっとばす力', item: '宝箱のおまけの数' }], ninja: ['忍者', { life: '身代わりの残る秒', cd: '次に出せるまでの秒', lure: '引きつける距離' }], resc: ['レスキュー', { fire: '炎を減らす割合', r: '泡の届く距離', push: '泡の押す強さ', cd: '次に出せるまでの秒', dmg: 'ダメージ' }],
    cow: ['カウボーイ', { lock: 'ロックの距離', shot: '弾の速さ', first: '最初の一撃の速さ', dmg: '遠くの相手へのダメージ', far: '遠いとみなす距離' }], chef: ['コックさん', { potion: '回復薬', hp: '1秒の回復', wait: '回復が始まるまでの秒', sta: 'スタミナの回復' }],
    diver: ['ダイバー', { crawl: 'ほふくの速さ', slide: 'お腹すべりの速さ', kb: 'ふっとびにくさ', wind: '爆風への強さ' }], fes: ['おまつり', { need: 'フィーバーまでに当てるダメージ', ko: '倒すとたまる割合', dur: 'フィーバーの秒', speed: '足の速さ', rate: '攻撃の速さ', atk: '攻撃力' }],
    roll: ['ローラー', { up: '走り続けたときの速さ', dash: 'ダッシュの速さ', sec: '最高の速さまでの秒', grip: '曲がりやすさ', stop: '止まりやすさ', drift: 'ドリフトになる角度' }],
    hs: Object.fromEntries(Object.entries(HST).map(([k, a]) => [k, a[3] ? a[2] + 'を へらす割合' : a[2]])),   // 頭の数字の名前
  };

  // ===== そうび画面の文字：実際の数字（N）から作るので、工房で変えてもずれない =====
  const pc = v => (v < 0 ? '－' : '＋') + Math.abs(Math.round(v * 100)) + '%', sec = v => Math.round(v * 100) / 100 + '秒', n1 = v => Math.round(v * 10) / 10;
  const BT = {   // 体：[短い名前, [上がる・下がる の短い文字], くわしく（[しるし, 文字]）]
    prop: q => ['ホバリング', [], [['sp', `空中でジャンプを長押し：1秒に${n1(q.fall)}mの速さで ゆっくり落ちる`], ['down', `その間、横に動く速さ ${pc(q.move - 1)}・スタミナを1秒に${n1(q.sta)}使う`]]],
    march: q => ['マーチ', [['up', '当てるほど速くなる']], [['sp', `${n1(q.per)}ダメージ当てるごとに1段（${q.max}段まで。${sec(q.keep)}当てないと0にもどる）`], ['up', `1段ごとに 足の速さ ${pc(q.speed)}・攻撃の速さ ＋${n1(q.rate * 100)}%`], ['up', `${q.max}段で 足の速さ ${pc(q.speed * q.max)}・攻撃の速さ ＋${n1(q.rate * q.max * 100)}%`]]],
    ori: q => ['紙ひこうき', [], [['sp', `空中でもう一度ジャンプ：前へ 1秒に${n1(q.spd)}m飛ぶ（ふつうに歩く速さは 6.4m）。長くて${sec(q.max)}`], ['down', `始めにスタミナ${n1(q.sta0)}、飛ぶ間は1秒に${n1(q.sta)}使う`]]],
    block: q => ['つみきガード', [['down', '足の速さ']], [['sp', `止まっている・攻撃・ための間は、続けて${q.hits}回まで ひるまず ふっとばない`], ['up', `その間、受けるダメージ ${pc(-q.cut)}`], ['down', `足の速さ ${pc(-q.slow)}`]]],
    paint: q => ['ペイント', [], [['sp', `回避とダッシュの跡に絵の具が${sec(q.life)}残る`], ['up', `ふんだ相手は 足の速さ ${pc(-q.slow)}・すべって止まりにくい`]]],
    pirate: q => ['お宝', [['up', 'ふっとばす力']], [['up', `ふっとばす力 ${pc(q.kb)}`], ['sp', `宝箱のアイテムが ＋${q.item}個`]]],
    ninja: q => ['身代わり', [], [['sp', `攻撃が当たる直前に回避して よけると、丸太が出る（${sec(q.life)}残る。出たあと${sec(q.cd)}は出ない）`], ['up', '自分をロックしている相手は、ロックが丸太に移る。丸太が消えると、ロックは外れたまま']]],
    resc: q => ['泡ジェット', [['up', '炎に強い']], [['sp', `スキル・回避で前へ泡（${n1(q.r)}m先まで）。相手を押し出す。回避のときは${sec(q.cd)}に1回`], ['up', `やけどのダメージ ${pc(-q.fire)}`]]],
    cow: q => ['早撃ち', [['up', 'ロックの距離・弾の速さ']], [['up', `連続攻撃の1段目の速さ ${pc(q.first)}`], ['up', `${n1(q.far)}mより遠い相手へのダメージ ${pc(q.dmg)}`], ['up', `ロックできる距離 ${pc(q.lock)}・弾の速さ ${pc(q.shot)}`]]],
    chef: q => ['あったか', [['up', '回復薬・スタミナの回復']], [['sp', `${sec(q.wait)}攻撃を受けないと、HPが1秒に${q.hp}ずつ回復`], ['up', `回復薬の回復量 ${pc(q.potion)}・スタミナの回復 ${pc(q.sta)}`]]],
    diver: q => ['すいすい', [['up', 'ふっとびにくい']], [['up', `ふっとぶ距離 ${pc(-q.kb)}（爆風は ${pc((1 - q.kb) * (1 - q.wind) - 1)}）`], ['sp', `ほふくの速さ ${pc(q.crawl)}・お腹ですべる速さ ${pc(q.slide)}`]]],
    fes: q => ['わっしょい', [['up', '当てるとフィーバー']], [['sp', `${n1(q.need)}ダメージ当てると${sec(q.dur)}のフィーバー（相手を倒すと${Math.round(q.ko * 100)}%たまる。6秒当てないと0にもどる）`], ['up', `フィーバーの間 足の速さ ${pc(q.speed)}・攻撃の速さ ${pc(q.rate)}・攻撃力 ${pc(q.atk)}`]]],
    roll: q => ['ローラー', [['up', '走り続けると速い'], ['down', '止まりにくい']], [['up', `${sec(q.sec)}走り続けると 足の速さ ${pc(q.up)}（ダッシュは ${pc(q.dash)}）`], ['sp', 'すべるように走る。急に曲がるとドリフト'], ['down', '急には止まれない・曲がれない']]],
  };
  // 効果の文字：full は くわしく（数字つき）、なければ短い文字。[[しるし（up・down・sp）, 文字]]。効果がなければ空
  function text(kind, id, full) {
    if (kind === 'head') return Object.entries(N.head[id] || {}).filter(([k, v]) => v && HST[k]).sort((a, b) => (b[1] > 0) - (a[1] > 0)).map(([k, v]) => { const q = HST[k]; return [v > 0 ? 'up' : 'down', full ? q[2] + ' ' + pc(q[3] ? -v : v) : q[v > 0 ? 0 : 1]]; });
    const k = kind === 'body' && BK[id]; if (!k) return []; const [n, up, L] = BT[k](N[k]); return full ? L : [['sp', n], ...up];
  }

  return {
    N, LABEL, lv, hs, st, lure, paints, decoys, text,
    // ---- 羽の動き（Fighter.update から。動かしている端末だけ） ----
    // 始め：時間を進める
    pre(f, dt, inp) {
      const g = st(f); for (const k of ['comT', 'dec', 'bT', 'decCd', 'foamCd', 'tT', 'fev', 'pnt']) if (g[k] > 0) g[k] = Math.max(0, g[k] - dt);
      if (f.clb || f.lad || f.heldT > 0) { g.flying = g.hov = false; g.glide = null; }
      if (g.comT <= 0) g.com = g.cd = 0; if (g.bT <= 0) g.bn = 0; if (g.tT <= 0) g.tn = 0;
      const k = lv(f, 'chef'); if (k && f.alive && !E.isMenu() && f.hp < f.max && E.clock - g.hurtAt > N.chef.wait && f.burnT <= 0) { f.hp = Math.min(f.max, f.hp + N.chef.hp * k * dt); g.ld += dt; if (g.ld > 1.6 && !hidden(f)) { g.ld = 0; put(heart, at(f, rnd(-.4, .4), 1.5, 0), 0xff5a6a, .9, .13, { vel: V3(0, .9, 0), bill: true }); } }
      g.still = f.state === 'idle' && f.ground && !(Math.hypot(inp.move.x, inp.move.z) > .1) ? g.still + dt : 0;
    },
    // 移動の速さ
    spd(f) {
      let v = 1 + hs(f, 'spd'); const g = f.gm; if (!g) return v; if (g.pnt > 0) v *= 1 - N.paint.slow;
      const m = lv(f, 'march'); if (m) v *= 1 + N.march.speed * g.com * m; if (g.fev > 0) v *= 1 + N.fes.speed; const b = lv(f, 'block'); if (b) v *= 1 - N.block.slow * b; return v;
    },
    // 攻撃の動きの速さ（技の時間の進み方）
    rate(f) {
      if (f.state !== 'attack') return 1; let v = 1; const g = st(f), m = lv(f, 'march'), c = lv(f, 'cow');
      if (m) v += N.march.rate * g.com * m; if (g.fev > 0) v += N.fes.rate; if (c && f.mv === 'a1') v += N.cow.first * c; return v;
    },
    crawl: f => 1 + N.diver.crawl * lv(f, 'diver'), slide: f => 1 + N.diver.slide * lv(f, 'diver'), sta: f => 1 + N.chef.sta * lv(f, 'chef') + hs(f, 'sta'), potion: f => 1 + N.chef.potion * lv(f, 'chef') + hs(f, 'potion'),
    gauge: f => 1 + hs(f, 'gauge'), smax: f => 1 + hs(f, 'smax'), guard: f => 1 - hs(f, 'def'),   // 頭：技ゲージのたまり・スタミナの最大・受けるダメージ
    lockR: f => 1 + N.cow.lock * lv(f, 'cow') + hs(f, 'lock'), shot: f => 1 + N.cow.shot * lv(f, 'cow') + hs(f, 'shot'), items: f => lv(f, 'pirate') === 1 ? N.pirate.item : 0,
    // 横の動き（状態ごとの速さが決まったあと、ふっとびを足す前）：滑空・ホバリングの横・ローラーと絵の具の すべり
    move(f, dt, inp, ml) {
      const g = st(f), idle = f.state === 'idle', free = idle && !f.crawl && !f.sld && f.sldT <= 0 && !f.clb && !f.lad, menu = E.isMenu();
      const air = !f.ground && free, o = lv(f, 'ori'), p = lv(f, 'prop'), high = (o || p) && air && E.solo && f.pos.y - groundAt(f.pos.x, f.pos.z, f.pos.y) > N.solo;
      if (f.ground) { g.out = false; g.glide = null; }
      // 紙ひこうき（おりがみ陣羽織）：空中でもう一度ジャンプ
      if (o && air && !menu) {
        if (g.glide && (inp.jump || f.sta <= 0 || (g.glide.t += dt) > N.ori.max || high)) { g.glide = null; g.out = true; }
        else if (!g.glide && !g.out && !g.wasG && !high && inp.jump && f.sta >= N.ori.sta0) { f.sta -= N.ori.sta0; g.glide = { t: 0, yaw: ml > .3 ? Math.atan2(inp.move.x, inp.move.z) : f.yaw }; f.vy = Math.max(f.vy, 2.2); f.sqv += 1.6; sfx('dash', f, .7); puff(f.pos, 0xffffff, 6); }
        if (g.glide) {
          if (ml > .2) { const d = angDiff(g.glide.yaw, Math.atan2(inp.move.x, inp.move.z)), m = N.ori.turn * dt; g.glide.yaw += clamp(d, -m, m); }
          const v = N.ori.spd * (.6 + .4 * o), d = V3(Math.sin(g.glide.yaw), 0, Math.cos(g.glide.yaw)); f.vel.copy(d).multiplyScalar(v); f.faceTo(d, 12, dt); f.sta = Math.max(0, f.sta - N.ori.sta * dt); f.staT = Math.max(f.staT, .35);
        }
      } else if (!air) g.glide = null;
      // ホバリング（ジェットパック）：空中でジャンプを押したまま
      const hov = p && air && !g.out && !high && (menu ? f.isPlayer : !!inp.jumpH) && f.vy < .5 && (menu || f.sta > 0);
      if (hov) { f.vel.multiplyScalar(N.prop.move); if (!menu) { f.sta -= N.prop.sta * dt; f.staT = Math.max(f.staT, .35); if (f.sta <= 0) { f.sta = 0; g.out = true; } } }
      g.hov = hov; g.flying = !!hov || !!g.glide || (menu && o > 0 && air);
      // すべり：いまの速さから、行きたい速さへ少しずつ近づける
      const r = lv(f, 'roll'), slip = r || g.pnt > 0; if (!menu && slip && f.ground && free) {
        if (g.px !== null && g.pdt > 0) { const real = Math.hypot(f.pos.x - g.px, f.pos.z - g.pz) / g.pdt, want = g.rv.length(); if (want > 3 && real < want * .45) { g.rv.multiplyScalar(.5); g.run = 0; } }   // 壁に当たった
        if (r) { g.run = ml > .5 ? Math.min(1, g.run + dt / N.roll.sec) : Math.max(0, g.run - dt * 1.6); f.vel.multiplyScalar(1 + (f.dash ? N.roll.dash : N.roll.up) * g.run); }
        const a = g.rv.length(), b = f.vel.length(); g.dr = r && a > 6 && b > 4 && Math.acos(clamp(g.rv.dot(f.vel) / (a * b), -1, 1)) > N.roll.drift ? .16 : Math.max(0, g.dr - dt);
        g.rv.lerp(f.vel, 1 - Math.exp(-(g.pnt > 0 ? 3 : b < .1 ? N.roll.stop : N.roll.grip) * dt)); if (g.rv.length() < .15 && b < .1) g.rv.set(0, 0, 0); f.vel.copy(g.rv);
      } else { g.rv.copy(f.vel); if (!f.ground || !free) g.run = Math.max(0, g.run - dt * .5); g.dr = 0; }
      g.px = f.pos.x; g.pz = f.pos.z; g.pdt = dt; g.wasG = f.ground;
    },
    // 落ちる速さ（重力を足したあと）
    fall(f) { const g = f.gm; if (!g) return; if (g.glide) f.vy = Math.max(f.vy, -N.ori.fall * (2 - lv(f, 'ori'))); else if (g.hov) f.vy = Math.max(f.vy, -N.prop.fall); },
    // 回避・ステップ／スキル・必殺技の始め（ほかの端末の羽は applyNet から。見た目だけ）
    dodge(f) {
      if (E.isMenu() && !f.isPlayer) return; const g = st(f); let k;
      if ((k = lv(f, 'resc'))) foam(f, k);
      if (lv(f, 'paint')) g.pOn = true;
    },
    skill(f) { let k; if (E.isMenu() && !f.isPlayer) return; if (f.head === 'head_bulb_helmet') flash(f); if ((k = lv(f, 'resc'))) { st(f).foamCd = 0; foam(f, k); } },
    // ---- 当てる・受ける ----
    // 当てる前：ダメージとふっとばし（自分の端末の羽の攻撃だけ）
    deal(s, o, dmg) { if (!s || s.foe || s === o) return dmg; dmg *= 1 + hs(s, 'atk'); if (s.gm && s.gm.fev > 0) dmg *= 1 + N.fes.atk; const c = lv(s, 'cow'); if (c && s.pos.distanceTo(o.pos) > N.cow.far) dmg *= 1 + N.cow.dmg * c; return dmg; },
    push(s, o, kbv, x) { const k = s && !s.foe && s !== o && kbv && !(x && (x.pull || x.hold)) ? N.pirate.kb * lv(s, 'pirate') + hs(s, 'push') : 0; return k ? kbv.clone().multiplyScalar(1 + k) : kbv; },
    // 当たった
    landed(s, o, x, dmg) {
      if (!s || s.foe || s === o || own) return; const g = st(s); let k;
      if ((k = lv(s, 'march'))) { g.cd += dmg; const n = Math.min(N.march.max - g.com, Math.floor(g.cd / N.march.per)); if (n > 0) { g.com += n; g.cd -= n * N.march.per; if (s.isPlayer) dmgText(s, 'マーチ ×' + g.com, '#ffd54a'); } if (g.com >= N.march.max) g.cd = 0; g.comT = N.march.keep; g.beat = 1; }
      tension(s, dmg / N.fes.need);
      if (lv(s, 'pirate') && !(x && x.nod)) { const p = o.pos.clone().add(V3(0, .9, 0)); for (let i = 0; i < 6; i++) particle(p, i % 2 ? 0x2b2e36 : 0x4a4e5a, V3(rnd(-1.6, 1.6), rnd(.2, 1.8), rnd(-1.6, 1.6)), rnd(.35, .6), rnd(.16, .32), 0); for (let i = 0; i < 4; i++) put(IMP.star, p, 0xffd23c, rnd(.4, .65), rnd(.16, .26), { vel: V3(rnd(-3, 3), rnd(2, 4.5), rnd(-3, 3)), grav: 9, bill: true, turn: rnd(0, 6) }); }
    },
    ko(s) { if (s && !s.foe && s.owned) tension(s, N.fes.ko); },
    // 受ける：減らしたダメージ・ふっとび・ふんばったか（arm：ひるまない・ダウンしない）
    // 回避・ステップの無敵の間に、相手の攻撃が当たった（＝ぎりぎりでよけた）：忍者は身代わり。決めるのは動かしている端末で、ほかの端末へは しるし（64）で知らせる
    evade(f, src) { if (f.owned && src && src !== f && lv(f, 'ninja') && st(f).decCd <= 0) swap(f); },
    take(f, dmg, src, silent, kbv, effect, x) {
      const g = st(f), r = { dmg, kbv, arm: false, kt: 1 }; let k; g.hurtAt = E.clock; if (!silent) g.hit = 1;
      if ((k = lv(f, 'resc')) && (silent || effect === 'burn')) { r.dmg *= 1 - N.resc.fire * k * (silent ? 1 : .4); if (!hidden(f)) for (let i = 0; i < 3; i++) particle(at(f, rnd(-.4, .4), rnd(.4, 1.2), 0), 0xffffff, V3(0, 1, 0), .4, .12, 0); }
      if (silent) return r;
      k = lv(f, 'diver'); if (k || hs(f, 'kb')) { r.kt = (1 - N.diver.kb * k) * (1 - hs(f, 'kb')); if (kbv) r.kbv = kbv.clone().multiplyScalar(r.kt * (effect === 'blast' ? 1 - N.diver.wind * k : 1)); }
      if ((k = lv(f, 'block')) && !(x && (x.hold || x.rel)) && (g.still > .12 || f.state === 'attack' || f.state === 'charge')) {
        g.bT = N.block.win;
        if (++g.bn <= Math.round(N.block.hits * k)) { r.arm = true; r.dmg = dmg * (1 - N.block.cut * k); if (r.kbv) r.kbv = r.kbv.clone().multiplyScalar(.15); }
        else { g.bn = 0; if (f.isPlayer) dmgText(f, 'くずれた！', '#ffb0a0'); }
        if (!hidden(f)) { sfx('guard', f, .55); const p = at(f, 0, .8, .5); ring(f, 0xffe7b0, 1.5, .25, .5); for (let i = 0; i < 7; i++) particle(p, pick([0xd9a05b, 0xe8483f, 0x3f86e0, 0xf5c52e]), V3(rnd(-3, 3), rnd(1, 3.5), rnd(-3, 3)), rnd(.35, .55), rnd(.05, .09), 10); }
      }
      return r;
    },
    ate(f) { if (!lv(f, 'chef') || hidden(f)) return; for (let i = 0; i < 9; i++) particle(at(f, rnd(-.4, .4), rnd(.8, 1.6), rnd(-.4, .4)), 0xffffff, V3(rnd(-.2, .2), rnd(.8, 1.5), rnd(-.2, .2)), rnd(.6, 1), rnd(.12, .22), 0); for (let i = 0; i < 7; i++) put(i % 3 ? heart : IMP.star, at(f, rnd(-.6, .6), rnd(.7, 1.5), rnd(-.5, .5)), i % 3 ? 0xff4f62 : 0xffd23c, rnd(.7, 1.1), rnd(.14, .22), { vel: V3(rnd(-.4, .4), rnd(1, 1.8), rnd(-.4, .4)), bill: true }); },
    reset(f) { f.gm = null; },
    // ---- 通信：フラグに足すしるし（古い端末は読まない） ----
    flags(f) { const g = f.gm; return g && f.alive ? (g.flying ? 16 : 0) | (g.fev > 0 ? 32 : 0) | (g.dec > 0 ? 64 : 0) : 0; },
    net(f, fl) { const g = st(f); g.flying = !!(fl & 16); if (fl & 32) g.fev = .5; else g.fev = 0; const d = !!(fl & 64); if (d && !g.dOn) swap(f); g.dOn = d; },
    // ---- 見た目（Fighter.gearTick から。どの端末の羽でも同じ）：S に装備の動く所の様子を入れ、まわりの効果を出す ----
    vis(f, dt, S) {
      const g = st(f), menu = E.isMenu(), show = !hidden(f) && !menu && dt > 0; let k;
      if (!f.owned) for (const q of ['foamCd', 'fev']) if (g[q] > 0) g[q] = Math.max(0, g[q] - dt);
      g.fly += ((g.flying && f.alive ? 1 : 0) - g.fly) * (1 - Math.exp(-9 * dt)); if (g.fly < .002) g.fly = 0; S.fly = Math.max(S.fly, g.fly);
      for (const [q, v] of [['beat', 1.6], ['hit', 3], ['flash', 1], ['siren', 1]]) if (g[q] > 0) g[q] = Math.max(0, g[q] - dt * v);
      if (!f.owned && f.state === 'attack' && lv(f, 'march')) g.beat = Math.max(g.beat, .6);
      S.beat = Math.max(g.beat, g.com > 0 ? .35 + .12 * g.com : 0); S.hit = g.hit; S.flash = g.flash > 0 ? 1 : 0; S.siren = g.siren > 0 || f.state === 'skill' || f.state === 'special' ? 1 : 0;
      S.lock = (f.isPlayer ? !!E.lockT : f.cpu && f.ai.target && f.ai.target.alive && f.ai.target.pos.distanceTo(f.pos) < 14) ? 1 : 0;
      if (f.head === 'head_space_radar' && !menu) {
        if ((g.rT -= dt) <= 0) { g.rT = .2; g.tgt = find(f); }
        const T0 = g.tgt; if (T0) { const dx = T0.x - f.pos.x, dz = T0.z - f.pos.z; S.aim = angDiff(f.yaw, Math.atan2(dx, dz)); S.near = clamp(1 - Math.hypot(dx, dz) / N.radar.far, 0, 1); if (show && (g.eT -= dt) <= 0) { g.eT = 1.7 - 1.35 * S.near; put(IMP.ring, at(f, Math.sin(S.aim) * .3, 1.78, Math.cos(S.aim) * .3), 0x5fe0ff, .5, .3 + .25 * S.near, { grow: true, bill: true }); } }
      }
      if (!show) return;
      if (f.head === 'head_bulb_helmet') lamp(f, g.flash > 0 ? 1 : 0);
      if (g.fly > .05 && lv(f, 'prop') && (g.e2 -= dt) <= 0) { g.e2 = .16; ring(f, 0xffffff, .8, .4, .1); }
      if (g.fly > .4 && lv(f, 'ori') && (g.e2 -= dt) <= 0) { g.e2 = .05; for (const s of [-1, 1]) particle(at(f, s * .75, .95, -.5), 0xffffff, V3(0, 0, 0), .35, .06, 0); }
      // 絵の具：回避とダッシュの跡
      if ((k = lv(f, 'paint'))) { const run = f.state === 'dodge' || (f.owned ? f.dash : S.v > 8.6); if (run && !g.pOn) { g.pOn = true; g.ps.set(1e9, 0, 0); } if (!run) g.pOn = false; else if (Math.hypot(f.pos.x - g.ps.x, f.pos.z - g.ps.z) > N.paint.gap) { g.ps.copy(f.pos); dropPaint(f, k); } }
      if (lv(f, 'diver') && (S.v > 2 || f.crawl) && (g.e4 -= dt) <= 0) { g.e4 = .14; particle(at(f, rnd(-.2, .2), 1.05, -.62), pick([0xffffff, 0x9fdcff]), V3(rnd(-.3, .3), rnd(1, 1.8), rnd(-.3, .3)), rnd(.6, .9), rnd(.08, .15), 0); }
      if (g.fev > 0 && lv(f, 'fes') && (g.e3 -= dt) <= 0) { g.e3 = .22; ring(f, g.n3++ % 2 ? 0xffffff : 0xe8362e, 1.5, .5, .06); for (let i = 0; i < 2; i++) put(paper, at(f, rnd(-.8, .8), rnd(1.5, 2.1), rnd(-.8, .8)), pick([0xe8362e, 0xffffff, 0xffd23c, 0x3f86e0]), rnd(.7, 1.1), rnd(.09, .14), { vel: V3(rnd(-.8, .8), rnd(.4, 1.6), rnd(-.8, .8)), grav: 3, bill: true, turn: rnd(0, 6) }); }
      if (lv(f, 'roll') && f.ground) {
        if (g.dr > 0) for (const s of [-1, 1]) particle(at(f, s * .28, .06, -.05), pick([0xffd23c, 0xff8a2a, 0x7fe0ff]), V3(-f.vel.x * .25 + rnd(-1.5, 1.5), rnd(1, 2.8), -f.vel.z * .25 + rnd(-1.5, 1.5)), rnd(.2, .35), rnd(.04, .08), 8);
        if (S.v > 8.4 && (g.e5 -= dt) <= 0) { g.e5 = .3; const q = at(f, 0, .75, -.35), m = new THREE.Mesh(IMP.ring, new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.position.copy(q); m.rotation.y = f.yaw; E.scene.add(m); fx.push({ m, vel: V3(0, 0, 0), life: .32, max: .32, size: 1.05, grav: 0, grow: true }); }
      }
    },
    // ---- 1コマに1回（絵の具・身代わり・明かり） ----
    tick(dt) {
      for (let i = paints.length - 1; i >= 0; i--) {
        const p = paints[i]; p.t += dt; if (p.t > p.life) { unpaint(i); continue; }
        const s = p.r * Math.min(1, .35 + p.t * 5); p.m.scale.set(s, 1, s); p.m.material.opacity = .9 * Math.min(1, (p.life - p.t) / .8);
        for (const o of hitList()) { if (o === p.f || !o.alive || !o.owned || ally(o, p.f) || Math.abs(o.pos.y - p.m.position.y) > .4 || Math.hypot(o.pos.x - p.m.position.x, o.pos.z - p.m.position.z) > p.r + xr(o)) continue; if (o.foe) o.slowT = Math.max(o.slowT, .3); else if (!(o.spawnT > 0)) st(o).pnt = .45; }
      }
      for (let i = decoys.length - 1; i >= 0; i--) {
        const d = decoys[i]; d.t += dt; const k = Math.min(1, d.t * 9); d.g.scale.set(1, k * (1 + .25 * Math.sin(Math.min(1, d.t * 5) * Math.PI)), 1); d.g.rotation.z = .06 * Math.sin(d.t * 14) * Math.max(0, 1 - d.t * 1.5);
        let hit = false; for (const o of E.fighters) if (o !== d.f && o.alive && !ally(o, d.f) && o.state === 'attack' && o.hitI > 0 && Math.hypot(o.pos.x - d.pos.x, o.pos.z - d.pos.z) < 2) hit = true;
        if (hit || d.t > d.life || !d.f.alive) { smoke(d.pos, hit ? 6 : 8); if (hit) { for (let j = 0; j < 12; j++) particle(d.pos.clone().add(V3(0, .6, 0)), pick([0xb07a45, 0xeed3a0, 0xc93a35]), V3(rnd(-4, 4), rnd(1.5, 5), rnd(-4, 4)), rnd(.4, .7), rnd(.06, .12), 12); sfx('guard', d, .6); } undecoy(i); }
      }
      for (const [f, o] of lights) if (o.userData.seen < E.clock - .1 || !E.fighters.includes(f)) drop1(lights, f);
    },
    clear() { while (paints.length) unpaint(0); while (decoys.length) undecoy(0); for (const f of [...lights.keys()]) drop1(lights, f); },
  };
  // レーダーのさがし物：宝箱・1人用の鍵（名前が key で終わる物と PenGame.radar に足した物）。なければいちばん近い敵
  function find(f) {
    let best = null, bl = 1e9; const see = p => { const L = Math.hypot(p.x - f.pos.x, p.z - f.pos.z); if (L < bl) { bl = L; best = { x: p.x, z: p.z }; } };
    for (const p of E.treasures()) see(p); if (best) return best;
    for (const o of hitList()) if (o !== f && o.alive && !ally(o, f)) see(o.pos); return best;
  }
};
