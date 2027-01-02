// ペンペン ジオラマバトルアリーナ：CPU の頭（2026-12-31 作り直し。docs/battle.md の 7）
// 強さは4段階（LV。席ごとに選べる）。体力や威力は変えない。変えるのは、攻める間・連続攻撃の長さ・守りの上手さ・間合い・必殺技の使い方だけ。
// input(f, dt) が毎コマ、人の操作と同じ形（move・attack・charge・guard・step・dodge・skill・special・dash・jump・item・swap・face）を返す
window.CpuKit = K => {
  const { V3, rnd, pick, clamp, WT, MOVES, STA, STEP, GAUGE, RKT, GIM, SPK, ARMS, ally, projs, fence } = K, hyp = Math.hypot;
  // gap：1回攻めてから次まで（秒）・chain：連続攻撃を、その武器の段数の何割まで続けるか（from〜to）・read：相手の攻撃に反応する確率・bul：飛んでくる弾に反応する確率・pun：すきに反撃する確率・whiff：空ぶりでも次の段を出す確率
  // near：間合いの上手さ（0 近づくだけ・1 武器に合わせる・2 相手の苦手な距離）・sk：スキルを出す早さ（1秒あたり）・sp：必殺技（0 使わない・1 適当・2 ねらって・3 相手のかまえも止める）
  // aim：ねらいの正確さ（Fighter の skill）・slow：必殺技の印から逃げ始めるまでの秒・brk：ガードされたら 崩す技に変える・walk：歩く速さ・rush：遠くから走りよる早さ（1秒あたり）
  const LV = [
    { id: 'weak', name: '弱い', about: 'はじめての人に', gap: [1.3, 2.5], chain: [.2, .5], read: .06, bul: .04, pun: 0, whiff: .5, near: 0, sk: .25, sp: 0, aim: .12, slow: .7, brk: 0, walk: .72, rush: .15, chg: .12, item: .2 },
    { id: 'mid', name: '普通', about: 'ほどほど', gap: [.55, 1.35], chain: [.4, 1], read: .36, bul: .25, pun: .22, whiff: .6, near: .5, sk: .8, sp: 1, aim: .5, slow: .3, brk: .2, walk: 1, rush: .5, chg: .16, item: .5 },
    { id: 'hard', name: '強い', about: 'よく守って反撃', gap: [.22, .75], chain: [.8, 1.2], read: .66, bul: .45, pun: .7, whiff: .5, near: 1, sk: 1.4, sp: 2, aim: .8, slow: .1, brk: .55, walk: 1, rush: 1.1, chg: .2, item: 1 },
    { id: 'max', name: '最強', about: 'すきをのがさない', gap: [.1, .4], chain: [1.2, 1.2], read: .84, bul: .62, pun: .95, whiff: .15, near: 2, sk: 1.8, sp: 3, aim: 1, slow: 0, brk: 1, walk: 1, rush: 1.6, chg: .2, item: 1 },
  ];
  const lvOf = f => LV[clamp(f.lv === undefined ? 1 : f.lv | 0, 0, 3)];
  const rate = (r, dt) => Math.random() < r * dt;
  // 1つの出来事（相手の攻撃1回など）につき1回だけ決める。同じ出来事を毎コマ振りなおすと、必ず当たりが出てしまうため
  function once(ai, key, p) { const M = ai.mem || (ai.mem = new Map()); if (!M.has(key)) { if (M.size > 60) M.clear(); M.set(key, Math.random() < p); } return M.get(key); }
  const reach = f => { const h = f.mvD('a1').hits[0]; return h.shot || h.mb || h.rkt || !h.r ? 0 : h.r; };   // 近い武器の届く距離（遠い武器は 0）
  const melee = f => !WT[f.wt].ranged && f.wt !== 'rocket';
  // 相手が動けない残りの秒（すき）。空ぶりのあと・ひるみ・リロードなど。ダウン中で無敵の間は 0
  function open(t) {
    if (t.iT > .12) return 0; const s = t.state;
    if (s === 'stun') return Math.max(0, t.stunDur - t.st); if (s === 'reload') return Math.max(0, WT[t.wt].rl - t.st);
    if (s === 'attack') { const M = t.mvD(), h = M.hits[M.hits.length - 1]; return t.st > h.t + .05 && !t.thru ? Math.max(0, M.dur - t.st) : 0; }
    if (s === 'skill') { const k = t.SK; return t.st > (k.t2 || k.t) + .12 ? Math.max(0, k.dur - t.st) : 0; }
    if (s === 'special') return t.SP.ch && t.st > t.SP.ch + (t.SP.hit || .2) + .4 ? Math.max(0, t.SP.dur - t.st) : 0;
    return t.flatT > 0 ? .5 : 0;
  }
  // 近づいてくる近い攻撃（いちばん早く当たる物）。{ o 相手・eta 当たるまでの秒・key・r 届く距離・slow 出の遅さ }
  function threat(f, hostile) {
    let best = null;
    for (const o of hostile) {
      const dx = f.pos.x - o.pos.x, dz = f.pos.z - o.pos.z, L = hyp(dx, dz), fw = o.fwd(), dot = L > .01 ? (dx * fw.x + dz * fw.z) / L : 1; let eta = -1, r = 0, slow = .3, key = o.id + ':' + o.atkId;
      if (o.state === 'attack') { const M = o.mvD(), h = M.hits[o.hitI]; if (!h || h.shot || h.mb || h.rkt || h.orb || !h.arc) continue; eta = h.t - o.st; r = h.r + (M.go ? .7 : 0) + (h.thru ? 3 : 0); slow = h.t; key += ':' + o.hitI; if (dot < (h.arc >= 360 ? -2 : .2)) continue; }
      else if (o.state === 'rush' && o.rushTo === f) { eta = Math.max(0, L - 2) / 15 + .08; r = 20; slow = Math.min(.6, o.st + eta); }   // 走りよる攻撃：遠くからほど見てよけやすい
      else if (o.state === 'skill' && !o.didHit) { const k = o.SK; if (!k.r || !k.arc) continue; eta = k.t - o.st; r = k.r + (k.kind === 'tackle' ? 2 : .4); slow = k.t; }
      else continue;
      if (eta < 0 || eta > .5 || L > r + .6 || Math.abs(o.pos.y - f.pos.y) > 1.6) continue; if (!best || eta < best.eta) best = { o, eta, key, r, L, slow };
    }
    return best;
  }
  function bullet(f, win) {
    for (const pr of projs) {
      if (!(pr.bk || pr.mb || pr.wv) || pr.owner === f || pr.dead || ally(pr.owner, f) || !pr.g) continue;
      const rx = f.pos.x - pr.g.position.x, rz = f.pos.z - pr.g.position.z, vx = pr.vel.x, vz = pr.vel.z, vv = vx * vx + vz * vz; if (vv < 1) continue;
      const tt = (rx * vx + rz * vz) / vv; if (tt < 0 || tt > win) continue; if (hyp(rx - vx * tt, rz - vz * tt) > (pr.r || .3) + .3) continue;
      if (!pr.aiId) pr.aiId = Math.random(); return { pr, eta: tt };
    }
    return null;
  }
  // ゆっくり飛んでくる大きい玉（杖の2段・3段）：早めに横へ走ればよけられる。よける向きを返す
  function bigOrb(f) {
    for (const pr of projs) {
      if (pr.bk !== 'orb' || pr.lv < 2 || pr.owner === f || pr.dead || ally(pr.owner, f) || !pr.g) continue; const rx = f.pos.x - pr.g.position.x, rz = f.pos.z - pr.g.position.z, v = hyp(pr.vel.x, pr.vel.z); if (v < 1) continue;
      const ux = pr.vel.x / v, uz = pr.vel.z / v, al = rx * ux + rz * uz, sd = rx * uz - rz * ux, w = pr.lv > 2 ? 2.3 : 1.2; if (al < 0 || al > v * .95 || Math.abs(sd) > w) continue; if (!pr.aiId) pr.aiId = Math.random(); const k = sd < 0 ? -1 : 1; return { pr, eta: al / v, x: uz * k, z: -ux * k };
    }
    return null;
  }
  // ねらう相手：近い相手。ただし、ほかの羽と戦っている相手は後回し（2羽ずつに分かれて戦い、横取りと混戦を減らす）。強いCPUは、体力の少ない相手を少し選びやすい
  function choose(f, ai, lv, fighters) {
    let best = null, bs = 1e9;
    for (const o of fighters) {
      if (o === f || !o.alive || ally(o, f) || GIM.unseen(o)) continue;
      const busy = fighters.filter(c => c !== f && c !== o && c.alive && !ally(c, o) && K.fighting(c, o)).length;
      const L = (o.pos.distanceTo(f.pos) + (K.nav() ? 1.5 * Math.abs(o.pos.y - f.pos.y) : 0)) * (1 + 1.2 * busy) * (o === ai.target ? .75 : 1) * (lv.near >= 1 ? .7 + .3 * o.hp / o.max : 1); if (L < bs) { bs = L; best = o; }
    }
    return best;
  }

  function input(f, dt) {
    const ai = f.ai, inp = { move: { x: 0, z: 0 }, face: null }, lv = lvOf(f), fighters = K.fighters(), clock = K.clock(); ai.t -= dt; if (ai.sk === undefined) ai.sk = f.skill; f.skill = clamp(lv.aim + (ai.sk - .5) * .2, .05, 1);   // ねらいの正確さ：段＋そのCPUの個性（CPUS の skill）
   
    if (ai.blind > 0) { ai.blind -= dt; inp.move = { x: Math.sin(clock * 2 + f.slot), z: Math.cos(clock * 1.7 + f.slot) }; return inp; }   // 光で目がくらんでいる間は、ふらふら歩くだけ
    if (GIM.unseen(ai.target)) ai.target = null;   // 姿を消した相手は見失う（最後に見た所へ行く）
    const hostile = fighters.filter(o => o !== f && o.alive && !ally(o, f));
    if (ai.t <= 0 || !ai.target || !ai.target.alive) { ai.t = rnd(1.5, 3); ai.strafe = Math.random() < .5 ? -1 : 1; ai.target = choose(f, ai, lv, fighters); }
    // 最強：必殺技をかまえている相手を止めに行く（あと何秒で発動するかを見て、間に合う時だけ）。強いCPUは近ければ
    let stop = null; if (lv.sp >= 2) for (const o of hostile) { if (!SPK.charging(o)) continue; const left = o.SP.ch - o.st, L = o.pos.distanceTo(f.pos); if (left > .35 && L < (lv.sp > 2 ? 16 : 7) && left > (L - 2) / 11 && once(ai, 'st' + o.id + ':' + o.atkId, lv.sp > 2 ? 1 : .6)) { stop = ai.target = o; ai.wait = 0; break; } }
    const t = GIM.lure(f, ai.target) || ai.target;   // 忍者の身代わりに引っかかる
    if (!t) { if (ai.see) { const x = ai.see.x - f.pos.x, z = ai.see.z - f.pos.z, l = hyp(x, z); if (l < 1.2) ai.see = null; else inp.move = { x: x / l * .7, z: z / l * .7 }; } return inp; }
    ai.see = { x: t.pos.x, z: t.pos.z };
    inp.face = GIM.afloat(t) ? null : t;   // 浮き輪で泳ぐダイバー：追いかけては来るが、ロックははずれる（攻撃は進む向きへ出る）
    const dx = t.pos.x - f.pos.x, dz = t.pos.z - f.pos.z, L = hyp(dx, dz), n = L > .01 ? { x: dx / L, z: dz / L } : { x: 0, z: 1 }, W = WT[f.wt], act = W.act, mel = melee(f);
    const s = { x: -n.z * ai.strafe, z: n.x * ai.strafe }, q = { f, ai, lv, inp, dt, t, L, n, s, W, act, hostile, clock, stop, gap: open(t), mel };
    const go = (a, b, k = 1) => { let x = n.x * a + s.x * b, z = n.z * a + s.z * b; const m = hyp(x, z) || 1; if (m > 1) { x /= m; z /= m; } inp.move = { x: x * k * lv.walk, z: z * k * lv.walk }; }; q.go = go;
    if (ai.wait === undefined) ai.wait = rnd(.2, .8); if (f.state === 'idle' || f.state === 'guard') ai.wait -= dt;

    // ---- 必殺技の印の中にいる：外へ走り出る。うでがよければ回避も使う（向きと場所はもう止まっているので、出ればよけられる） ----
    for (const o of hostile) {
      if (!o.spAim || o.state !== 'special' || o.st - (o.SP.ch - o.SP.fix) < lv.slow) continue; const e = SPK.escape(o, f); if (!e) continue;
      inp.move = { x: e.x, z: e.z }; inp.dash = f.sta > 30; if (f.sta > 20 && f.state !== 'attack' && rate(1 + 9 * lv.aim, dt)) inp.dodge = true; if (f.state === 'charge') inp.dodge = f.sta > 20; return inp;
    }
    // ---- 技の途中 ----
    if (f.state === 'charge') { const ru = W.ranged && threat(f, hostile); if (ru && ru.o.state === 'rush' && ru.eta > .12 && (!W.knead || ARMS.orbLv(f) > 0) && once(ai, 'h' + ru.key, readP(q, ru))) ai.chargeT = 0;   // 走りよってくる相手：持っている玉を撃って止める
      if (W.knead) knead(q); else { go(L > 6 ? .6 : 0, .8); const th = threat(f, hostile); if (th && th.eta < .22 && !W.chArmor && once(ai, 'c' + th.key, lv.read * .8) && f.sta > STA.dodge) inp.dodge = true; } inp.charge = (ai.chargeT -= dt) > 0; return inp; }
    if (f.state === 'attack' || f.state === 'rush') { chain(q); return inp; }
    if (f.state === 'skill' || f.state === 'special') { go(mel ? .8 : -.4, .6); return inp; }

    if (!route(q) && !climb(q)) move(q);
    // 見切りのあと：うでがよければ、すぐ攻撃して斬り抜ける
    if (f.mkT > 0 && rate(12 * lv.aim, dt)) { start(q); return inp; }
    if (f.state === 'guard') { guard(q); return inp; }
    if (defend(q)) return inp;
    if (f.state === 'idle' && !(q.up && (mel || L < 5))) { if (f.wt === 'rocket') rocket(q); else if (offence(q)) ; items(q); }
    // 進めない：跳ぶ・横へ
    if (hyp(inp.move.x, inp.move.z) > .3 && f.state === 'idle' && f.pos.distanceTo(ai.last) < dt * 1.5) { if ((ai.stuck += dt) > .3) { inp.jump = true; ai.stuck = 0; ai.strafe *= -1; } } else ai.stuck = 0;
    if (!q.up && t.pos.y > f.pos.y + .7 && f.ground && f.state === 'idle' && L < 7 && rate(2.2, dt)) inp.jump = true;   // 相手が上にいる：跳んで上がる
    ai.last.copy(f.pos); return inp;
  }

  // 高い所がある舞台（舞台の表の nav。js/nav.js）：まっすぐ行けない相手の所へ、道の表で行く。同じ高さで まっすぐ行ける時・遠い武器で見通せる時は、ふつうの間合い（move）
  function route(q) {
    const { f, ai, lv, inp, t, L } = q, V = K.nav(); if (!V) return false; const s = ai.nv || (ai.nv = { t: 0, on: false, L: null, i: 0 }), dy = t.pos.y - f.pos.y;
    // 頂上のかんむり（技ゲージがはやくたまる所）をねらう：近くで戦っていない時に、ときどき決める。だれかが立っていれば、止めに行く
    const king = K.stage().king, kg = ai.kg || (ai.kg = { t: rnd(0, 1.2), on: false }); let to = t.pos;
    if (king) {
      if ((kg.t -= q.dt) <= 0) { kg.t = rnd(5, 9); const held = q.hostile.some(o => K.onKing(o)); kg.on = (f.gauge < 2.4 || held) && Math.random() < (held ? .85 : [.35, .6, .7, .75][clamp(f.lv | 0, 0, 3)]); }
      if (kg.on && !q.stop && !(L < (q.mel ? 4.2 : 5.5) && Math.abs(dy) < 1.7)) { if (K.onKing(f)) { if (f.gauge >= 2.9) { kg.on = false; kg.t = 9; } s.on = false; s.L = null; s.t = 0; if (q.mel || L > 12) return true; return false; } to = V3(king.x, king.y, king.z); }
    }
    s.a = f.ground ? 0 : (s.a || 0) + q.dt;   // s.a：床をはなれてからの秒。はね台の上で跳ね続けると「床の上」にならず、道を決めなおせなくなるので、長い時は落ちる間に決めなおす
    if ((s.t -= q.dt) <= 0 && (f.ground || !s.on || (s.a > 1.5 && f.vy < 0))) {
      s.t = rnd(.25, .4); if (to !== t.pos) { s.on = true; plan(q, to); return follow(q); } const sight = !q.mel && Math.abs(dy) < 4.5 && L < (q.W.scope ? 22 : 12) && L > 1.5 && (() => { const a = V3(f.pos.x, f.pos.y + 1.1, f.pos.z), d = V3(t.pos.x, t.pos.y + .8, t.pos.z).sub(a), l = d.length(); return K.segHit(a, d.divideScalar(l), l) >= l - .3; })();
      s.on = !(sight || (Math.abs(dy) < 1.25 && (L < 1.9 || V.clear(f.pos, t.pos))) || (!t.ground && s.on === false && Math.abs(dy) < 2.6)); if (s.on) plan(q, t.pos); else s.L = null;
    }
    return s.on && follow(q);
  }
  function plan(q, p) { const s = q.ai.nv, l = K.nav().find(q.f.pos, p, q.lv.near === 0 ? 4 : 0); s.L = l; s.i = l && l.length > 1 ? 1 : 0; s.pad = false; s.w = 0; }
  // 道の点を順に通る。歩ける所は、先の点までまっすぐ
  function follow(q) {
    const { f, ai, lv, inp } = q, s = ai.nv, V = K.nav(), P = s.L; if (!P || !P.length) return false; let c = P[s.i]; if (!c) { s.on = false; return false; }
    const at = k => hyp(P[k].n.x - f.pos.x, P[k].n.z - f.pos.z); if (!f.ground && f.vy > 3 && P[s.i].n.pad && s.i < P.length - 1 && P[s.i + 1].m === 4 && at(s.i) < 1.8) { s.i++; s.w = 0; }   // はね台は ふれた時にはねる
    if (!f.ground && s.i < P.length - 1 && at(s.i) < .5 && f.pos.y > P[s.i].n.y + .6 && f.vy > 0 && P[s.i].m !== 4) { s.i++; s.w = 0; }   // はね台のふちに重なった点：はねている間は「着いた」にならないので、空中で先へ進む
    while (s.i < P.length - 1 && at(s.i) < .6 && Math.abs(P[s.i].n.y - f.pos.y) < 1 && f.ground) { s.i++; s.w = 0; } c = P[s.i];
    if (f.ground && c.m === 1) for (let k = Math.min(P.length - 1, s.i + 4); k > s.i; k--) { let ok = true; for (let j = s.i; j <= k; j++) if (P[j].m !== 1) ok = false; if (ok && V.clear(f.pos, P[k].n)) { s.i = k; c = P[k]; break; } }
    const dx = c.n.x - f.pos.x, dz = c.n.z - f.pos.z, d = hyp(dx, dz), w = Math.max(lv.walk, c.m === 1 ? 0 : 1); if (d > .05) inp.move = { x: dx / d * w, z: dz / d * w };
    if (c.m === 2 && f.ground && f.state === 'idle' && d < 2.1 && c.n.y > f.pos.y - .6) inp.jump = true;
    if (c.m === 4 && f.ground) { const b = P[s.i - 1].n, x = b.x - f.pos.x, z = b.z - f.pos.z, l = hyp(x, z); if (f.pos.y < c.n.y - 1 && l > .1) inp.move = { x: x / l, z: z / l }; }   // はね台のまん中へ乗る
    if (d > 4.5 && c.m === 1 && f.sta > 40 && !ai.tired) inp.dash = true; if ((s.w += q.dt) > 2.2) { s.t = 0; s.w = 0; } q.up = true; return true;
  }

  // 高い所（舞台の表の up）にいる相手：上がる道のうち、近い所から順に通って登る。弱いCPUは坂だけ・普通は坂と積み木・強いCPUは はね台も使う
  function climb(q) {
    const { f, ai, lv, inp, t } = q, up = K.stage().up; if (!up) return false; const on = (o, u, m = 0) => o.pos.x > u.box[0] - m && o.pos.x < u.box[2] + m && o.pos.z > u.box[1] - m && o.pos.z < u.box[3] + m;
    const u = up.find(u => t.pos.y > 1.9 && on(t, u, .3)); if (!u || (f.pos.y > 1.9 && on(f, u, .3)) || (q.mel === false && lv.near < 1 && q.L > 5)) { ai.way = null; return false; }
    if (!ai.way || ai.way.u !== u || (ai.way.t += q.dt) > 6) { let b = null, bs = 1e9; u.ways.slice(0, lv.near === 0 ? 1 : lv.near < 1 ? 2 : 3).forEach((w, i) => { const s = hyp(f.pos.x - w[0][0], f.pos.z - w[0][1]) + (ai.way && ai.way.w === w ? 8 : 0) + (i ? 1 : 0); if (s < bs) { bs = s; b = w; } }); ai.way = { u, w: b, i: 0, t: 0 }; }
    const y = ai.way, p = y.w[Math.min(y.i, y.w.length - 1)], dx = p[0] - f.pos.x, dz = p[1] - f.pos.z, d = hyp(dx, dz); if (d < .7 && f.ground) { if (y.i < y.w.length - 1) y.i++; y.t = 0; }
    if (d > .05) inp.move = { x: dx / d * lv.walk, z: dz / d * lv.walk }; if (p[2] && f.ground && d < 2.2 && d > .5 && f.state === 'idle') inp.jump = true; if (d > 5 && f.sta > 40) inp.dash = true; q.up = true; return true;
  }

  // ===== 間合い =====
  function move(q) {
    const { f, ai, lv, inp, dt, t, L, s, W, go } = q, R = reach(f), tR = reach(t), mel = R > 0, ready = ai.wait <= .12 || q.gap > .1 || q.stop;
    if (rate(.35, dt)) ai.strafe *= -1;
    let D, st = .55;   // D：いたい距離・st：横歩きの強さ
    if (!mel) D = W.scope ? 13 : f.wt === 'rocket' ? 7 : f.wt === 'staff' ? 8.5 : f.wt === 'sling' ? 7.5 : tR || lv.near < 1 ? 7 : 4.6;   // 銃：相手も遠い武器なら、ふところへ入って撃つ（散弾・すべり撃ちが強い）
    else if (lv.near === 0) D = R * .85;
    else if (ready || !tR) D = lv.near === 2 && f.wt !== 'spear' && t.wt === 'spear' ? 1.2 : f.wt === 'spear' ? R * .82 : R * .8;   // 攻める時・相手が遠い武器：自分の届く所へ。最強は、槍の相手には ふところへ
    else D = lv.near === .5 ? R + .3 : clamp(tR + (lv.near === 2 ? .75 : .95), R * .8, 4.6);   // 待つ時：相手の届かない所で横へ歩く
    if (mel && lv.near >= 1 && t.iT > .35 && t.state !== 'dodge') D = Math.max(D, R + .2);   // ダウンして無敵の相手には近づきすぎない（起き上がりに合わせる）
    if (lv.near >= 1 && f.sta < 22) ai.tired = true; if (f.sta > 62) ai.tired = false; if (ai.tired && !q.stop) D = Math.max(D, mel ? tR + 1.8 : D + 1);   // スタミナ切れ：はなれて休む
    if (lv.near >= 1 && f.hp < 45 && f.inv.potion > 0) D = Math.max(D, 6);   // 回復薬を飲むために はなれる
    let a = clamp((L - D) / (mel ? 1.1 : 2.2), -1, 1); if (Math.abs(L - D) < .25) a = 0; if (!mel && a < 0 && lv.near === 0) a *= .3;
    if (L > D + 5) st = .22; if (!mel && a < -.3) st = .8;
    if (mel && !tR && L > 4 && lv.near >= 1) st = .75;   // 遠い武器の相手：ななめに走って近づく
    go(a, st);
    // 柵のきわ：まん中のほうへ寄る（追いつめられないように）
    const A = fence(); if (A && lv.near > 0 && K.stage().bound) {   // 四角でない舞台：ふちから外へ向かう分だけ返す
      const e = V3().copy(f.pos); if (K.stage().bound(e, 1.5)) { let x = f.pos.x - e.x, z = f.pos.z - e.z; const l = hyp(x, z) || 1; x /= l; z /= l; const o = inp.move.x * x + inp.move.z * z; if (o > 0) { inp.move.x -= x * o * 1.4; inp.move.z -= z * o * 1.4; if (rate(1.5, dt)) ai.strafe *= -1; } }
    } else if (A && lv.near > 0) { const m = A - 2.6; for (const k of ['x', 'z']) if (Math.abs(f.pos[k]) > m && inp.move[k] * f.pos[k] > 0) { inp.move[k] *= -.4; if (rate(1.5, dt)) ai.strafe *= -1; } }
    // ダッシュ：遠い時（近い武器は早めに）・逃げる時
    const far = mel ? (lv.near >= 1 ? tR ? 6.5 : 4.5 : 9) : W.scope ? 24 : 14; if (L > far && f.sta > (lv.near >= 1 ? 45 : 50) && !ai.tired) inp.dash = true; if (!mel && L < 4.2 && f.sta > 40 && lv.near > 0 && a < 0) inp.dash = true; if (q.stop && L > R + 1.5 && f.sta > 12) inp.dash = true;
    if (f.slipT > 0 || f.flatT > 0) inp.dash = false;
  }

  // ===== 攻め =====
  // 技を出す：何段つなぐかを決める
  const LEN = {}, lenOf = wt => LEN[wt] || (LEN[wt] = (() => { let n = 1, k = 'a1'; const S = new Set([k]); while (MOVES[wt] && MOVES[wt][k] && (k = MOVES[wt][k].next) && !S.has(k)) { S.add(k); n++; } return wt === 'none' ? 6 : n; })());   // 連続攻撃の段数（素手は2段のくり返し）
  function start(q, how) { const { f, ai, lv, inp } = q; ai.chain = Math.max(1, Math.round(rnd(lv.chain[0], lv.chain[1]) * lenOf(f.wt))) - 1; ai.wait = rnd(lv.gap[0], lv.gap[1]) / (f.agg || 1); ai.press = -1; if (how) inp[how] = true; else inp.attack = true; }
  function charge(q, sec) { start(q, 'charge'); q.ai.chargeT = sec; }
  // 連続攻撃の途中：当たっていたら次の段。ガードされたら（うでがよければ）止めて、崩す技に変える
  function chain(q) {
    const { f, ai, lv, inp, t, L } = q; if (f.state !== 'attack') return; const M = f.mvD();
    if (ai.chain > 0) { const o = bigOrb(f); if (o && once(ai, 'o' + o.pr.aiId, lv.bul * 1.3)) ai.chain = 0; }   // 大きい玉が来る：続けて攻撃せずに よける
    if (f.act === 'step') return; const th = q.act === 'step' ? threat(f, q.hostile) : null; if (th && th.eta < STEP.win * .8 && f.sta > STEP.sta && once(ai, 'a' + th.key, readP(q, th) * .6)) { inp.step = true; inp.move = { x: q.s.x, z: q.s.z }; return; }   // 双剣：攻撃の途中からもステップ
    if (f.mv === 'hk') { if (f.yh && f.yh.ph === 'stick') ai.wait = 0; return; } if (!M.next || ai.chain <= 0 || ai.press === f.atkId || f.st < M.open - .07 || f.hitI < 1) return; ai.press = f.atkId;
    const shot = M.hits[0].shot || M.hits[0].mb, hit = shot || (f.touched && f.touched.includes(t)), G = t.state === 'guard' && f.touched && f.touched.includes(t);
    if (G && Math.random() < lv.brk) { ai.chain = 0; ai.brk = q.clock + 1.2; ai.wait = 0; return; }
    if (t.iT > .3 && lv.near >= 1 && !shot) { ai.chain = 0; return; }   // ダウンして無敵：続けても当たらない
    if (hit || (L < reach(f) + 1 && Math.random() < lv.whiff)) { inp.attack = true; ai.chain--; } else ai.chain = 0;
  }
  function offence(q) {
    const { f, ai, lv, inp, dt, t, L, W, act } = q, G = GAUGE; if (special(q)) return true;
    if (!melee(f)) { ranged(q); return true; }
    const R = reach(f), a1 = f.mvD('a1').hits[0].t, inR = L < R + .32, low = t.iT > a1 + .05 && lv.near >= .5;
    // すきに反撃：届く所なら すぐ、少し遠ければ走りよる（ロック中のダッシュ攻撃）・ためて踏みこむ
    if (q.gap > 0 && once(ai, 'p' + t.id + ':' + t.atkId + t.state, lv.pun)) {
      if (inR && q.gap > a1 * .8) { if (f.gauge >= 1 && f.SK.r && L < f.SK.r && q.gap > f.SK.t && f.gauge < 2.6 && Math.random() < .3) inp.skill = true; else start(q); return true; }
      if (L > R + 1.2 && L < (W.rushFar || STA.rushFar) - .5 && f.sta > 24 && q.gap > (L - 2) / 15 + .1) { start(q); return true; }
    }
    if (ai.wait > 0 || low || f.flatT > 0) return skill(q);
    // 相手が振っている最中には飛びこまない（ふんばりのある大きい武器は別）
    const tM = t.state === 'attack' ? t.mvD() : null, swing = tM && t.hitI < tM.hits.length && !tM.hits[t.hitI].shot, arm = f.mvD('a1').armor; if (swing && lv.near >= 1 && !arm && L < reach(t) + .8) return skill(q);
    if (inR) {
      const grd = t.state === 'guard' || ai.brk > q.clock;
      if (act === 'grab' && L < 1.75 && (grd ? Math.random() < .2 + .8 * lv.brk : Math.random() < .14)) { start(q, 'step'); return true; }   // グローブ：つかみ投げ
      if (grd && lv.brk && Math.random() < lv.brk * .7) { ai.brk = 0; if (f.wt === 'glove') { charge(q, .2); return true; } if (f.gauge >= 1 && Math.random() < .3) { inp.skill = true; return true; } charge(q, rnd(.9, 1.15)); return true; }   // 固い相手：ためて重い一撃（ガードのスタミナを大きくけずる）
      if (f.wt === 'spear' && L < 1.35 && f.sta > 30 && Math.random() < .35 * lv.aim) { start(q, 'step'); return true; }   // 槍：近すぎる相手は はらう
      if (act === 'hook' && L > 2.3 && !grd && f.sta > 40 && Math.random() < .12 + .1 * lv.aim) { start(q, 'step'); ai.wait = .05; return true; }   // ヨーヨー：引きよせてから攻撃
      if (Math.random() < lv.chg) { charge(q, t.state === 'stun' && t.stunDur > .5 ? rnd(.9, 1.1) : f.wt === 'hammer' ? rnd(.3, .95) : rnd(.05, .5)); return true; }
      if (Math.random() < .12 && MOVES[f.wt].ja && lv.near > 0) { inp.jump = true; ai.air = q.clock + .7; return true; }
      start(q); return true;
    }
    // ヨーヨー：少し遠い相手に ひっかけて引きよせる（ガードされると引けない）。当たったら すぐ攻撃
    if (act === 'hook' && L > R + .5 && L < ARMS.YO.HK.len && f.sta > 34 && t.state !== 'guard' && t.iT <= 0 && Math.abs(t.pos.y - f.pos.y) < 1.2 && rate(.7 + 1.5 * lv.aim + (q.gap > .25 ? 2.5 : 0), dt)) { start(q, 'step'); ai.wait = .05; return true; }
    // 少し遠い：走りよって攻撃・ためて踏みこむ（ためきり）
    if (L > R + 1.25 && L < (W.rushFar || STA.rushFar) - .5 && f.sta > 34 && rate(lv.rush * (reach(t) ? 1 : 1.8), dt)) { start(q); return true; }
    if (q.stop && L > R + 1.25 && L < (W.rushFar || STA.rushFar) && f.sta > 10) { start(q); return true; }
    if (L > R + .5 && L < R + 2.4 && lv.near >= .5 && rate(.35, dt)) { charge(q, rnd(.05, .95)); return true; }
    return skill(q);
  }
  // スキル：武器の技ごとに、使う距離が決まっている（SKILLS の use）。強いCPUは、当たりそうな時（すき・こちらを向いて止まっている）に使う
  function skill(q) {
    const { f, lv, inp, dt, t, L } = q, K1 = f.SK.use; if (f.gauge < GAUGE.skill || W0(f) || L < K1[0] || L > K1[1] || t.iT > .3) return false;
    const save = lv.sp >= 2 && f.gauge >= 2 && f.slot % 2 === 0;   // 必殺技のために とっておくCPU（席で決まる）
    const k = K1[2] * lv.sk * (q.gap > .2 ? 2.4 : lv.sp >= 2 ? .8 : 1) * (save ? .25 : 1); if (!rate(k, dt)) return false; inp.skill = true; return true;
  }
  const W0 = f => !!WT[f.wt].noSk;
  // 必殺技：弱いは使わない・普通は適当・強いは、相手が遠い・転んでいる・動けない時に（まわりに他の敵がいない時）
  function special(q) {
    const { f, ai, lv, inp, dt, t, L } = q; if (!lv.sp || f.gauge < GAUGE.special || W0(f) || !f.ground || q.stop) { ai.full = 0; return false; } ai.full = (ai.full || 0) + dt;
    if (lv.sp === 1) { if (L < f.SP.use[0] && rate(1.2, dt)) { inp.special = true; return true; } return false; }
    const near = q.hostile.reduce((m, o) => Math.min(m, o.pos.distanceTo(f.pos)), 99), busy = t.state === 'stun' || t.state === 'reload' || t.state === 'charge' || t.flatT > .4 || t.iT > .4; if (L > f.SP.use[0] + 1) return false;
    const k = near > 6.5 ? 1.6 : near > 4.2 ? (busy ? 2 : .5) : busy && near > 2 ? .9 : 0; if (k && rate(k * (ai.full > 6 ? 1.8 : 1), dt) || (ai.full > 14 && near > 2.6 && rate(.7, dt))) { inp.special = true; return true; } return false;
  }

  // ===== 遠い武器 =====
  function ranged(q) {
    const { f, ai, lv, inp, dt, t, L, n, s, W } = q, back = (a, b) => { inp.move = { x: -n.x * a + s.x * b, z: -n.z * a + s.z * b }; }, ok = ai.wait <= 0 && !(t.iT > .25 && lv.near >= 1), agg = f.agg || 1;
    if (q.gap > .25 && once(ai, 'r' + t.id + ':' + t.atkId + t.state, lv.pun)) ai.wait = 0;
    if (f.wt === 'gun' || f.wt === 'snipe') {
      if (f.ammo <= 0 || (f.ammo <= (f.wt === 'gun' ? 4 : 1) && L > 7) || (lv.near >= 1 && f.ammo < W.mag * .6 && (L > 11 || t.iT > .5))) { if (rate(4, dt)) { inp.step = true; return; } }
      if (f.wt === 'snipe') {
        if (L < 4.5 && f.sta > 30 && f.ammo > 0 && rate(1 + 2 * lv.aim, dt)) { back(.9, .5); inp.dash = true; if (f.dash) start(q); return; }   // 近い：うしろへ跳びながら撃つ
        if (L < 6 && f.gauge >= 1 && L > 1.5 && rate(.9 * lv.sk, dt)) { inp.skill = true; return; }   // 近づかれそう：罠
        if (!ok || f.ammo <= 0) return; if (L > 5.5 && L < 30 && Math.random() < .8) { charge(q, rnd(.55, 1.1) + .8 * lv.aim * Math.random()); return; } if (L < 14) start(q); return;
      }
      if (L < W.near && ai.wait < .3 && rate(1 + 6 * lv.aim, dt)) { start(q); return; }   // 目の前：銃でなぐって つきはなす
      if (L < 4.5 && L > W.near && f.sta > 40) { back(.7, .7); inp.dash = lv.near > 0; if (f.dash && rate(1 + 2 * lv.aim, dt)) { start(q); return; } }
      if (L < f.SK.use[1] - .4 && f.gauge >= 1 && !(lv.sp >= 2 && f.gauge > 2 && f.slot % 2 === 0) && t.iT <= 0 && rate(1.2 * lv.sk * (L < 3.4 ? 2 : .6), dt)) { inp.skill = true; return; }   // 散弾：近いほど強い
      if (!ok || L > 13.5) return; if (f.ammo >= 3 && (Math.random() < .2 || (t.state === 'stun' && Math.random() < .5))) charge(q, t.state === 'stun' ? .35 : rnd(.5, 1.05)); else start(q); return;
    }
    if (f.wt === 'staff') {
      if (L < 3.4 && f.sta > 30 && rate(4.6 * lv.aim, dt)) { back(1, .8); inp.step = true; return; }   // 近づかれた：ワープ
      if (L < W.near && rate(3 * lv.aim + .5, dt)) { start(q); return; }
      if (f.gauge >= 1 && f.gauge < 2.6 && L > 4.5 && !ARMS.onCirc(f) && rate(.5 * lv.sk, dt)) { inp.skill = true; return; }   // 魔法陣
      if (L > 2.8 && L < 14 && ok) { if (lv.near === 0 && Math.random() < .5) start(q); else charge(q, (L > 7 ? rnd(1.1, 2.2) : rnd(.55, 1.3)) / ARMS.knRate(f) + .05); } return;
    }
    // パチンコ
    if (L < W.near && ai.wait < .3 && rate(1 + 5 * lv.aim, dt)) { start(q); return; }
    if (L < 3 && f.sta > 34 && rate(2.8 * lv.aim, dt)) { back(.8, .9); inp.step = true; return; }
    if (f.gauge >= 1 && L < 4.8 && L > 1.4 && !projs.some(p => p.sct && p.owner === f) && rate(1.4 * lv.sk, dt)) { inp.skill = true; return; }
    if (!ok || L > 16) return; if (L > 6.5 && Math.random() < .55) charge(q, rnd(.4, 1.1)); else if (L < 11.5) start(q);
  }
  // 練っている間：はなれながら歩く。近づかれたら、撃つか ワープ
  function knead(q) {
    const { f, ai, lv, inp, dt, t, L, go } = q; if (L < 6.5) go(-.8, .6); else if (L < 11) go(0, 1); else go(.7, .5);
    if (L < 2.9) { if (ARMS.orbLv(f) > 0 && rate(4, dt)) ai.chargeT = 0; else if (f.sta > 30 && rate(4 * lv.aim, dt)) { inp.step = true; inp.move = { x: -q.n.x + q.s.x * .7, z: -q.n.z + q.s.z * .7 }; } }
    else if (q.gap > .2 && ARMS.orbLv(f) > 1 && rate(6 * lv.aim, dt)) ai.chargeT = 0; else if (ai.chargeT < .1 && t.iT > .3 && lv.near >= 1) ai.chargeT = .15;   // 無敵が終わるまで持っておく
  }
  // ロケラン：爆風に巻きこまれない距離（爆風の半径＋少し）をとって撃つ。近づかれたら下がり、とても近ければ元の武器へもどす
  function rocket(q) {
    const { f, inp, dt, L, go } = q, safe = RKT.boomR + 1.2; if (L < safe) { go(-.8, .5); if (L < 2.3 && rate(2, dt)) inp.swap = true; } else if (L > 13) go(1, 0); else go(0, .6);
    if (L > safe && L < 15 && rate(1.4 * (f.agg || 1), dt)) inp.attack = true;
  }

  // ===== 守り =====
  // 反応できる確率：出の速い技ほど低い。双剣のステップは当たる直前に合わせるので むずかしい
  const readP = (q, th) => q.lv.read * (.35 + .65 * Math.min(1, th.slow / .3)) * (q.act === 'step' ? .62 + .1 * q.lv.near : q.act === 'guard' && q.lv.near < 1 && q.lv.near > 0 ? 1.7 : 1);   // ガードは構えておくだけなので、普通のCPUでも使いやすい
  // 相手の攻撃・弾に反応する。出の速い技ほど反応しにくい（人と同じ）。技ごとに1回だけ決める
  function defend(q) {
    const { f, ai, lv, inp, t, L, n, s, act, W } = q; if (f.state !== 'idle' || f.dodgeCd > .1) return false;
    const th = threat(f, q.hostile);
    if (th) {
      if (!once(ai, th.key, readP(q, th))) return false; const o = th.o, ox = o.pos.x - f.pos.x, oz = o.pos.z - f.pos.z, l = hyp(ox, oz) || 1, u = { x: ox / l, z: oz / l }, side = { x: -u.z * ai.strafe, z: u.x * ai.strafe };
      if (o.state === 'rush' && W.ranged && th.L > 3.4 && th.eta > .16 && !(W.mag && f.ammo <= 0)) { inp.attack = true; inp.face = o; return true; }   // 走りよってくる相手は、弾を当てると止まる
      if (o.state === 'rush' && th.eta > .17 && act !== 'guard') { inp.move = { x: side.x - u.x * .5, z: side.z - u.z * .5 }; return true; }   // 走りよってくる：早くよけると追いつかれるので、直前まで待つ
      if (o.state !== 'rush' && th.L > th.r - .35 && lv.near >= 1 && th.eta > .06) { inp.move = { x: -u.x, z: -u.z }; return true; }   // ぎりぎり届く所：うしろへ下がって空ぶりさせる
      const arm = f.mvD('a1').armor; if (arm && lv.near >= 1 && th.eta > arm[0] && th.eta < arm[1] - .04 && f.hp > 30 && th.L < reach(f) + .3 && once(ai, 'v' + th.key, .45)) { start(q); return true; }   // 大剣・ハンマー：ふんばって相打ちに勝つ
      if (act === 'guard' && f.sta > 26 && !(o.wt === 'glove' && lv.brk > .5) && (W.grd.take === 0 || once(ai, 'g' + th.key, .5))) { inp.guard = true; ai.guardT = rnd(.35, .6) + (o.mvD().next ? .25 : 0); inp.face = o; return true; }
      if (act === 'step' && f.sta > STEP.sta) { if (th.eta > STEP.win * .75) return false; inp.step = true; inp.move = side; return true; }
      if (act === 'sweep' && th.L < ARMS.SPR.par && f.sta > 24 && th.eta > .02 && once(ai, 'w' + th.key, .6)) { inp.step = true; ai.wait = Math.min(ai.wait, .2); return true; }
      if (act === 'warp' && f.sta > 30) { inp.step = true; inp.move = { x: -u.x + side.x * .8, z: -u.z + side.z * .8 }; return true; }
      if (f.sta > STA.dodge) { if (th.eta > .2) { inp.move = side; return true; } inp.dodge = true; const k = melee(f) && lv.near >= 1 ? .45 : -.5; inp.move = { x: side.x + u.x * k, z: side.z + u.z * k }; ai.wait = Math.min(ai.wait, .15); return true; }   // 近い武器の強いCPUは、相手の横うしろへ回りこむ
      return false;
    }
    const O = bigOrb(f); if (O && once(ai, 'o' + O.pr.aiId, lv.bul * 1.3)) { if (act === 'bat' && O.eta < .22 && f.sta > 16) { inp.step = true; return true; } inp.move = { x: O.x, z: O.z }; inp.dash = f.sta > 30; if (O.eta < .22 && f.sta > STA.dodge && once(ai, 'O' + O.pr.aiId, .6)) inp.dodge = true; return true; }
    const b = bullet(f, act === 'bat' ? .16 : act === 'step' ? .16 : .3); if (b && once(ai, 'b' + b.pr.aiId, lv.bul * (act === 'bat' ? 1.4 : 1))) {
      if (act === 'bat' && f.sta > 16) { inp.step = true; return true; } if (act === 'sweep' && f.sta > 24 && b.eta < .2) { inp.step = true; return true; } if (act === 'guard' && f.sta > 26 && W.grd.take === 0) { inp.guard = true; ai.guardT = rnd(.25, .5); return true; }
      if (act === 'step' && f.sta > STEP.sta) { inp.step = true; inp.move = s; return true; } if (f.sta > STA.dodge && b.eta < .2) { inp.dodge = true; inp.move = { x: s.x + n.x * (melee(f) ? .6 : 0), z: s.z + n.z * (melee(f) ? .6 : 0) }; return true; } inp.move = s; return true;
    }
    // スナイパーの赤い線にねらわれている：うでがよければ横へよける（長くねらうほど危ない）
    for (const o of q.hostile) if (o.laserHit === f && o.st / (WT[o.wt].chargeT || 1) > .45) { inp.move = { x: s.x + n.x * .3, z: s.z + n.z * .3 }; if (f.sta > STA.dodge && rate(1.4 * lv.aim, q.dt)) { inp.dodge = true; return true; } break; }
    return false;
  }
  // ガード中：決めた時間だけ構える。止めた直後は、うでがよければカウンター
  function guard(q) {
    const { f, ai, lv, inp, dt, L } = q; q.go(0, .4); inp.guard = (ai.guardT -= dt) > 0; const th = threat(f, q.hostile); if (th && f.sta > 20 && ai.guardT < .12 && once(ai, 'k' + th.key, lv.read)) ai.guardT = .25;   // 続けて来るなら構えたまま
    if (f.sta < 20 && f.sta > 0 && lv.near >= 1 && L < 2.5) { inp.guard = false; if (f.sta > 22) inp.dodge = true; }
    if (f.blockT > 0 && L < reach(f) + .5 && rate((lv.pun > .5 ? 12 : 5) * lv.pun, dt)) { inp.attack = true; ai.chain = 2; ai.wait = rnd(lv.gap[0], lv.gap[1]); }
  }

  // ===== アイテム =====
  function items(q) {
    const { f, ai, lv, inp, dt, t, L } = q;
    if (f.wt !== 'rocket' && f.inv.rocket > 0 && L > RKT.boomR + 1.5 && L < 14 && lv.item > .3) { q.go(0, .5); inp.dash = false; if (rate(3, dt)) inp.item = 'rocket'; return; }   // ロケラン：相手が爆風より遠く、届く所にいる時に持ち替える
    if (f.hp < 45 && f.inv.potion > 0 && L > 3.6 && rate(8 * lv.item, dt)) inp.item = 'potion';
    else if (f.inv.bomb > 0 && L > 5 && L < 11 && rate((q.gap > .3 ? 2 : .35) * lv.item, dt)) inp.item = 'bomb';
    // 近くの宝箱を取りに行く（強いCPU。相手が近くない時だけ）
    if (lv.near >= 1 && L > 5 && !q.stop && f.inv.potion + f.inv.bomb < 2) { let c0 = null, d0 = 8.5; for (const c of K.chests()) { if (!c.active || !c.g.visible || (K.nav() && Math.abs((c.y || 0) - f.pos.y) > .8)) continue; const d = hyp(c.x - f.pos.x, c.z - f.pos.z); if (d < d0 && d < L) { d0 = d; c0 = c; } } if (c0 && !inp.attack && !inp.charge && !inp.special) { const k = 1 / (d0 || 1); inp.move = { x: (c0.x - f.pos.x) * k, z: (c0.z - f.pos.z) * k }; } }
  }
  return { LV, input, open, threat, reach };
};
