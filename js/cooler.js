// クーラーボックスと冷凍アイテム（1人用。2026-12-31。作者の絵 docs/mockups/cooler/。仕様は docs/cooler.md）
// 冷凍アイテムを宝箱で拾い、広さの決まった箱に詰めると、1人用の自分だけが強くなる（効果は本体の強さの倍率 POW に足す）。
// CoolerKit.fix（保存を読むとき）と CoolerKit(道具)（game.js から1回）。画面は #cool（ひとりで・ポーズ・拾ったとき）。
// マス目は 5×5。3×3 はまん中、4×4 は左上、5×5 は全部（広がっても、入れた物の場所は変わらない）
window.CoolerKit = (() => {
  const RARE = [
    { k: 'n', name: 'ノーマル', w: 58, col: ['#cfe8f7', '#8fc4e2', '#5f9fc6'], glow: '#bfe6ff' },
    { k: 'r', name: 'レア', w: 28, col: ['#b9f4ff', '#4fcdf0', '#1c8fc4'], glow: '#3fd8ff' },
    { k: 'sr', name: 'スーパーレア', w: 11, col: ['#f0c8ff', '#9d8cf2', '#5fd6d9'], glow: '#c58bff' },
    { k: 'l', name: 'レジェンド', w: 3, col: ['#fff3b0', '#f0bd3a', '#b97a10'], glow: '#ffd23a' },
  ];
  // s 形（'#' がマス）・r レア度・fx 効果（POW の名前。ほかに luck 落とし物・meal 敵5体ごとの回復）・food たべもの（冷気マスで2倍）・at 絵の [まん中x, まん中y, 幅]（マス）・kind 形の名前
  const ITEMS = {
    battery: { n: '乾電池', r: 0, s: ['#'], fx: { gauge: .1 }, at: [.5, .5, .72], kind: '1×1' },
    dice:    { n: 'サイコロ', r: 0, s: ['#'], fx: { luck: .3 }, at: [.5, .5, .68], kind: '1×1' },
    card:    { n: 'トランプ', r: 0, s: ['#'], fx: { speed: .05 }, at: [.5, .5, .54], kind: '1×1' },
    eraser:  { n: '青い消しゴム', r: 0, s: ['#', '#'], fx: { guard: .08 }, at: [.5, 1, .78], kind: '1×2' },
    salmon:  { n: 'シャケ', r: 0, s: ['##'], fx: { meal: 8 }, food: true, at: [1, .5, 1.72], kind: '1×2' },
    crayon:  { n: 'クレヨン', r: 0, s: ['##'], fx: { special: .15 }, at: [1, .5, 1.62], kind: '1×2' },
    watch:   { n: 'ストップウォッチ', r: 1, s: ['#', '#'], fx: { staRegen: .25 }, at: [.5, 1, .86], kind: '1×2' },
    pop:     { n: 'アイスキャンディー', r: 1, s: ['#', '#'], fx: { potion: .4, hp: 10 }, food: true, at: [.5, 1, .8], kind: '1×2' },
    pencil:  { n: '緑の鉛筆', r: 1, s: ['###'], fx: { ranged: .2 }, at: [1.5, .5, 2.6], kind: '1×3' },
    sword:   { n: '木の剣', r: 1, s: ['##', '#.', '#.'], fx: { melee: .2 }, at: [.5, 1.5, .78], kind: 'L字' },
    bear:    { n: 'クマのぬいぐるみ', r: 1, s: ['##', '##'], fx: { hp: 40 }, at: [1, 1, 1.42], kind: '2×2' },
    gun:     { n: 'おもちゃのピストル', r: 2, s: ['###', '#..'], fx: { skill: .3 }, at: [1.42, .94, 2.5], kind: 'L字' },
    plane:   { n: 'おもちゃの飛行機', r: 2, s: ['###', '.#.'], fx: { speed: .08, knock: .3 }, at: [1.5, .98, 2.2], kind: 'T字' },
    bolt:    { n: 'イナズマクリスタル', r: 3, s: ['##.', '.##'], fx: { atk: .15, gauge: .2 }, at: [1.5, 1, 1.02], kind: 'Z字' },
    prop:    { n: 'おもちゃのプロペラ', r: 3, s: ['.#.', '###', '.#.'], fx: { speed: .1, sta: 30, staRegen: .2 }, at: [1.5, 1.5, 2.1], kind: '十字' },
    tuna:    { n: '王様マグロ', r: 3, s: ['###', '###'], fx: { hp: 50, atk: .15 }, food: true, at: [1.5, 1, 2.6], kind: '2×3' },
  };
  const IDS = Object.keys(ITEMS), LV = [1, 1.25, 1.5];   // ★1〜3 の効き目（同じ物をもう一度拾うと1つ上がる）
  for (const id of IDS) { const I = ITEMS[id]; I.id = id; I.c = []; I.s.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') I.c.push([x, y]); })); I.w = I.s[0].length; I.h = I.s.length; }
  // 箱の広さ：使えるマス [始め, 終わり]（たても横も同じ）
  const SIZES = [{ a: 1, b: 3, n: 3 }, { a: 0, b: 3, n: 4 }, { a: 0, b: 4, n: 5 }], N = 5;
  const HOW = ['ホッチキスじゅうを たおすと ひろがる', 'おもちゃ箱キングを たおすと ひろがる'];
  // とくべつなマス（広がると使える）：gold 効き目 1.5倍・cold たべものの効き目 2倍
  const SPECIAL = { '0,0': 'gold', '4,4': 'cold' }, MUL = { gold: 1.5, cold: 2 };
  // 効果の書き方：[文字, かた（% か 数）, 絵, まとめの文字]
  const FX = {
    atk: ['ぜんぶの こうげき', '%', 'sw'], melee: ['ちかい武器', '%', 'sw'], ranged: ['とおい武器', '%', 'gun'], skill: ['スキル', '%', 'star'], special: ['ひっさつ技', '%', 'star'],
    hp: ['体力', '', 'hp'], guard: ['うけるダメージ', '-%', 'sh'], speed: ['はやさ', '%', 'run'], sta: ['スタミナ', '', 'st'], staRegen: ['スタミナの もどり', '%', 'st'], gauge: ['技ゲージの たまり', '%', 'ga'],
    knock: ['ふっとばす 力', '%', 'kb'], potion: ['かいふくの きき目', '%', 'hp'], luck: ['てきの おとし物', '%', 'luck'], meal: ['てき5体ごとに 回復', '', 'hp'],
  };
  const val = (k, v) => FX[k][1] === '%' ? '+' + Math.round(v * 100) + '%' : FX[k][1] === '-%' ? '-' + Math.round(v * 100) + '%' : '+' + Math.round(v);
  const fxText = (fx, m = 1) => Object.keys(fx).map(k => FX[k][0] + ' ' + val(k, fx[k] * m)).join('／');
  // 回した形：r は 90度が何回か
  function turn(I, r) { let c = I.c, w = I.w, h = I.h; for (let i = 0; i < (r & 3); i++) { c = c.map(([x, y]) => [h - 1 - y, x]); [w, h] = [h, w]; } return { c, w, h }; }
  const inBox = (z, x, y) => x >= SIZES[z].a && x <= SIZES[z].b && y >= SIZES[z].a && y <= SIZES[z].b;
  // 置けるか。list は箱の中 [[id, x, y, r]…]、skip は見ない id
  function fits(z, list, id, x, y, r, skip) {
    const used = new Set(); for (const q of list) if (q[0] !== skip) for (const [a, b] of turn(ITEMS[q[0]], q[3]).c) used.add((q[1] + a) + ',' + (q[2] + b));
    return turn(ITEMS[id], r).c.every(([a, b]) => inBox(z, x + a, y + b) && !used.has((x + a) + ',' + (y + b)));
  }
  function findSpot(z, list, id, r0 = 0) {
    for (let k = 0; k < 4; k++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(z, list, id, x, y, (r0 + k) & 3, id)) return [x, y, (r0 + k) & 3];
    return null;
  }
  // 保存を読む：知らない物・はみ出し・重なりは捨てる
  function fix(o) {
    o = o && typeof o === 'object' ? o : {}; const int = (v, a, b) => Number.isInteger(v) ? Math.min(b, Math.max(a, v)) : a, own = {};
    if (o.own && typeof o.own === 'object') for (const id of IDS) if (o.own[id] > 0) own[id] = int(o.own[id], 1, LV.length);
    const size = int(o.size, 0, 2), box = [0, 1, 2].map(i => {
      const out = []; for (const q of Array.isArray(o.box) && Array.isArray(o.box[i]) ? o.box[i] : []) if (Array.isArray(q) && own[q[0]] && q.slice(1, 4).every(Number.isInteger) && !out.some(p => p[0] === q[0]) && fits(size, out, q[0], q[1], q[2], q[3] & 3)) out.push([q[0], q[1], q[2], q[3] & 3]);
      return out;
    });
    return { own, size, set: int(o.set, 0, 2), box, fresh: Array.isArray(o.fresh) ? o.fresh.filter(id => own[id]) : [], won: int(o.won, 0, 3) };
  }
  // 氷のかたまりの外ぶち（マスの集まりを一筆書きして、角を丸める）。u：1マスの大きさ・g：ふちのすき間・q：角の丸み
  function outline(cells, u, g, q) {
    const S = new Set(cells.map(c => c + '')), E = new Map(), has = (x, y) => S.has(x + ',' + y), put = (a, b) => { const k = a + ''; if (!E.has(k)) E.set(k, []); E.get(k).push(b); };
    for (const [x, y] of cells) { if (!has(x, y - 1)) put([x, y], [x + 1, y]); if (!has(x + 1, y)) put([x + 1, y], [x + 1, y + 1]); if (!has(x, y + 1)) put([x + 1, y + 1], [x, y + 1]); if (!has(x - 1, y)) put([x, y + 1], [x, y]); }
    let P = [], s = [...E.keys()][0].split(',').map(Number), p = s; do { P.push(p); p = E.get(p + '').pop(); } while (p[0] !== s[0] || p[1] !== s[1]);
    P = P.filter((c, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length]; return (c[0] - a[0]) * (b[1] - c[1]) - (c[1] - a[1]) * (b[0] - c[0]) !== 0; });
    const n = P.length, sg = Math.sign, Q = P.map((c, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], d0 = [sg(c[0] - a[0]), sg(c[1] - a[1])], d1 = [sg(b[0] - c[0]), sg(b[1] - c[1])]; return [c[0] * u + (-d0[1] - d1[1]) * g, c[1] * u + (d0[0] + d1[0]) * g]; });
    return Q.map((c, i) => { const a = Q[(i + n - 1) % n], b = Q[(i + 1) % n], f = (e, k) => { const l = Math.hypot(e[0] - c[0], e[1] - c[1]), t = Math.min(k, l / 2) / l; return (c[0] + (e[0] - c[0]) * t).toFixed(1) + ' ' + (c[1] + (e[1] - c[1]) * t).toFixed(1); }; return `${i ? 'L' : 'M'}${f(a, q)}Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${f(b, q)}`; }).join('') + 'Z';
  }
  let gid = 0;
  const img = id => `img/ui/ice/${id}.webp`, SIZE = {};   // SIZE：絵の たて÷横（tools で作るときに決まる。読めるまでは 1）
  Object.assign(SIZE, { battery: 1.03, dice: 1.1, card: 1.29, eraser: 1.64, salmon: .42, crayon: .35, watch: 1.26, pop: 2.16, pencil: .18, sword: 3.53, bear: 1.2, gun: .66, plane: .84, bolt: 1.8, prop: .99, tuna: .62 });
  // 氷づけのアイテムの絵（SVG）。形 r=0 で描いてから回す。plain：氷だけ
  function iceSvg(id, r = 0, o = {}) {
    const I = ITEMS[id], R = RARE[I.r], u = 60, w = I.w * u, h = I.h * u, T = turn(I, r), k = 'i' + (++gid), d = outline(I.c, u, 2.5, 13), d2 = outline(I.c, u, 6, 10), [cx, cy, iw] = I.at, W = iw * u, H = W * SIZE[id];
    const rot = [`translate(0 0)`, `matrix(0 1 -1 0 ${h} 0)`, `matrix(-1 0 0 -1 ${w} ${h})`, `matrix(0 -1 1 0 0 ${w})`][r & 3], up = (T.w === I.w || I.w === I.h) && !(r & 1);
    const g = I.r === 2 ? `<stop offset="0" stop-color="#d9b8ff"/><stop offset=".3" stop-color="#8fb6ff"/><stop offset=".55" stop-color="#7deadf"/><stop offset=".78" stop-color="#b79cf5"/><stop offset="1" stop-color="#ffb8ea"/>` : R.col.map((c, i) => `<stop offset="${i / 2}" stop-color="${c}"/>`).join('');
    const crack = I.c.map(([x, y], i) => i % 2 ? `M${x * u + 12} ${y * u + 48}l9-12 4 5 10-15` : `M${x * u + 40} ${y * u + 10}l7 9-3 6 6 12`).join('');
    return `<svg class="ice r${I.r}" viewBox="0 0 ${T.w * u} ${T.h * u}" aria-hidden="true"><defs><linearGradient id="${k}" x1="0" y1="0" x2="1" y2="1">${g}</linearGradient></defs><g transform="${rot}">
      <path d="${d}" fill="url(#${k})" fill-opacity="${I.r === 3 ? .95 : .8}" stroke="${I.r === 3 ? '#fff0a8' : '#e9fbff'}" stroke-width="3"/><path d="${d2}" fill="none" stroke="#fff" stroke-width="2.500" opacity=".5"/>
      <path d="${crack}" fill="none" stroke="#fff" stroke-width="1.600" opacity=".55" stroke-linecap="round" stroke-linejoin="round"/>
      ${o.plain ? '' : `<image href="${img(id)}" x="${cx * u - W / 2}" y="${cy * u - H / 2}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid meet"/>`}
      ${I.c.map(([x, y], i) => i % 2 ? '' : `<path d="M${x * u + 11} ${y * u + 22}q1-10 12-11" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".85"/>`).join('')}</g></svg>`;
  }
  const mini = I => `<svg class="mini" viewBox="0 0 ${I.w * 9} ${I.h * 9}" style="width:${I.w * 7}px">${I.c.map(([x, y]) => `<rect x="${x * 9 + .8}" y="${y * 9 + .8}" width="7.400" height="7.400" rx="1.500"/>`).join('')}</svg>`;
  const IC = {
    sw: '<path d="M20 2l-9 9 2 2 9-9V2zM8 12l4 4-2 2-1.500-1.500L4 21l-2-2 4.500-4.500L5 13z" fill="#e8f0fb"/>', gun: '<path d="M2 6h19v5h-9l-1 3H8l-2 6H2l2-8H2z" fill="#9fd2ff"/>', star: '<path d="M12 1l3 7.500 8 .5-6 5.200 2 7.800-7-4.300L5 22l2-7.800L1 9l8-.5z" fill="#ffd426"/>',
    hp: '<path d="M12 21C4 15 2 11.500 2 8a5.300 5.300 0 0 1 10-2.500A5.300 5.300 0 0 1 22 8c0 3.500-2 7-10 13z" fill="#ff5c68"/>', sh: '<path d="M12 1.500l9 3.500v6c0 6-4 9.500-9 11.500C7 20.500 3 17 3 11V5z" fill="#7fd0ff"/>', run: '<path d="M3 5h9l6 7-6 7H3l6-7z" fill="#7ff0c0"/>',
    st: '<path d="M14 1L4 14h6l-1 9 11-14h-7z" fill="#ffd426"/>', ga: '<path d="M12 1c1.200 6.500 4 9.500 11 11-7 1.500-9.800 4.500-11 11-1.200-6.500-4-9.500-11-11 7-1.500 9.800-4.500 11-11z" fill="#7fd0ff"/>', kb: '<path d="M12 2l2 6 7-2-4 6 5 5-7-1-3 6-3-6-7 1 5-5-4-6 7 2z" fill="#ff9a4a"/>', luck: '<path d="M4 4h16v16H4z" fill="#fff"/><g fill="#1d2742"><circle cx="8" cy="8" r="2"/><circle cx="16" cy="16" r="2"/><circle cx="12" cy="12" r="2"/></g>',
  };
  const LOCKI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V7a5 5 0 0 1 10 0v4" fill="none" stroke="#ffc92e" stroke-width="3"/><rect x="3.500" y="10" width="17" height="12.500" rx="2.500" fill="#ffc92e"/><circle cx="12" cy="15" r="2" fill="#1d2742"/><path d="M12 15v4" stroke="#1d2742" stroke-width="2.200"/></svg>';

  function Kit({ $, save, writeSave, sfx, toast, gpt, grect, onOpen, onClose, onApply }) {
    const el = $('#cool'), S = save.ice, st = { open: false, view: '', tab: 'all', sel: null, r: 0, at: null, drag: null, then: null };
    let run = null;   // 1人用の回の間：{ got: 拾った物, peso: 始めのペソ }
    const list = () => S.box[S.set], placed = id => list().find(q => q[0] === id), lvMul = id => LV[(S.own[id] || 1) - 1];
    const spMul = q => { let m = 1; for (const [a, b] of turn(ITEMS[q[0]], q[3]).c) { const k = SPECIAL[(q[1] + a) + ',' + (q[2] + b)]; if (k === 'gold' || (k === 'cold' && ITEMS[q[0]].food)) m = Math.max(m, MUL[k]); } return m; };
    // いまの箱の効き目の合計（足し算）
    function total() { const T = {}; for (const q of list()) { const m = lvMul(q[0]) * spMul(q), fx = ITEMS[q[0]].fx; for (const k in fx) T[k] = (T[k] || 0) + fx[k] * m; } return T; }
    const power = () => { const T = total(), P = {}; for (const k in T) if (k !== 'luck' && k !== 'meal') P[k] = T[k]; return P; };
    const cellsOf = () => list().reduce((a, q) => a + ITEMS[q[0]].c.length, 0), room = () => SIZES[S.size].n ** 2;
    function apply() { if (onApply) onApply(); }
    const wait = [];   // 続けて拾ったとき・箱が広がったとき：1つずつ見せる（[種類, 中身]）
    function nextCard() { const c = wait.shift(); if (!c) return false; if (c[0] === 'get') getId = c[1]; Object.assign(st, { open: true, view: c[0], then: null, drag: null }); el.hidden = false; if (onOpen) onOpen(); draw(); return true; }

    // ----- 画面 -----
    const FILT = { all: ['すべて', () => true], s: ['1〜2マス', I => I.c.length < 3], b: ['3マス以上', I => I.c.length > 2], r: ['レア', I => I.r > 0] };
    const btn = (id, c, t) => `<button class="pbt ${c}" id="${id}">${t}</button>`;
    function open(o = {}) {
      Object.assign(st, { open: true, view: 'box', then: o.then || null, drag: null }); el.hidden = false; S.fresh = S.fresh.filter(id => id !== o.sel);
      pick(o.sel || null); if (onOpen) onOpen(); sfx('tap'); draw();
    }
    function close() { if (!st.open) return; st.open = false; el.hidden = true; el.innerHTML = ''; S.fresh = []; if (!run) writeSave(); apply(); const f = st.then; st.then = null; if (nextCard()) return; if (onClose) onClose(); if (f) f(); }
    // 選ぶ。箱に入っていればその場所、なければ空いている所に「かげ」を出す（入らなければ null）
    function pick(id) {
      st.sel = id; st.at = null; if (!id) return; const q = placed(id);
      if (q) { st.r = q[3]; st.at = [q[1], q[2]]; } else { const p = findSpot(S.size, list(), id, 0); st.r = p ? p[2] : 0; st.at = p ? [p[0], p[1]] : null; }
    }
    function draw() {
      if (st.view === 'get') return drawGet(); if (st.view === 'grow') return drawGrow();
      const own = IDS.filter(id => S.own[id]), T = total(), sel = st.sel && ITEMS[st.sel], q = st.sel && placed(st.sel), z = SIZES[S.size];
      let cells = ''; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = SPECIAL[x + ',' + y], ok = inBox(S.size, x, y); cells += `<i class="${ok ? 'c' : 'lk'}${ok && k ? ' ' + k : ''}" style="--x:${x};--y:${y}">${ok ? k === 'gold' ? '<b>×1.5</b>' : k === 'cold' ? '<b>❄×2</b>' : '' : (S.size === 0 ? (x + y) % 4 === 0 && (x === 0 || x === 4) : x === 4 && y === 4) ? LOCKI : ''}</i>`; }
      const piece = (id, x, y, r, c) => { const t = turn(ITEMS[id], r); return `<div class="pc ${c}" style="--x:${x};--y:${y};--w:${t.w};--h:${t.h}">${iceSvg(id, r)}</div>`; };
      const pcs = list().map(p => piece(p[0], p[1], p[2], p[3], p[0] === st.sel ? 'on' : '')).join(''), ghost = st.sel && !q && st.at ? piece(st.sel, st.at[0], st.at[1], st.r, 'gh' + (fits(S.size, list(), st.sel, st.at[0], st.at[1], st.r) ? '' : ' ng')) : '';
      const f = FILT[st.tab][1], show = IDS.filter(id => f(ITEMS[id])).sort((a, b) => !!S.own[b] - !!S.own[a] || ITEMS[a].r - ITEMS[b].r);
      const sum = Object.keys(T).map(k => `<span title="${FX[k][0]}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[FX[k][2]]}</svg><em>${FX[k][0]}</em>${val(k, T[k])}</span>`).join('');
      el.innerHTML = `<div class="full cw"><div class="cbx"><img src="img/ui/cooler.webp" alt=""><div class="grid" id="c-grid">${cells}${pcs}${ghost}</div></div>
        <div class="chd"><button class="back" id="c-back" aria-label="もどる"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 3L6 10l7 7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button><b>クーラーボックス</b></div>
        <div class="csum"><b>合計</b><div class="scroll">${sum || '<span class="no">はこに いれると つよくなる</span>'}</div></div>
        <div class="ctop"><span class="cnt"><b>${cellsOf()}</b> / ${room()} マス</span><div class="csets" role="group" aria-label="はこの中の くみあわせ">${[0, 1, 2].map(i => `<button data-set="${i}" class="${i === S.set ? 'on' : ''}" aria-pressed="${i === S.set}">${i + 1}</button>`).join('')}</div><button class="cclr" id="c-clr" ${list().length ? '' : 'disabled'}>ぜんぶ外す</button></div>
        <div class="cpan"><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i><div class="ctabs"><b>冷凍ストック</b>${Object.keys(FILT).map(k => `<button data-tab="${k}" class="${k === st.tab ? 'on' : ''}">${FILT[k][0]}</button>`).join('')}</div>
          <div class="stock scroll" id="c-stock">${show.map(id => { const I = ITEMS[id], h = S.own[id]; return h ? `<button class="sk r${I.r}${id === st.sel ? ' on' : ''}${placed(id) ? ' in' : ''}" data-id="${id}" aria-label="${I.n}">${iceSvg(id)}${mini(I)}${h > 1 ? `<u>★${h}</u>` : ''}${S.fresh.includes(id) ? '<s>NEW</s>' : ''}${placed(id) ? '<em>はこの中</em>' : ''}</button>` : `<div class="sk no" aria-label="まだ 見つけていない">${mini(I)}<b>？</b></div>`; }).join('')}</div>
          <div class="cinf">${sel ? `<div class="ci">${iceSvg(st.sel)}</div><div class="ct"><p><b>${sel.n}</b><small class="r${sel.r}">${RARE[sel.r].name}・${sel.kind}・${sel.c.length}マス${S.own[st.sel] > 1 ? '　★' + S.own[st.sel] : ''}</small></p><p class="fx">${fxText(sel.fx, lvMul(st.sel) * (q ? spMul(q) : 1))}</p>${!q && !st.at ? '<p class="ng">いまは 入る所がない（ほかの物を 外そう）</p>' : ''}</div>`
            : `<div class="ct"><p class="hint">${own.length ? 'アイテムを えらんで、はこに 入れよう。<br>マス目を さわると うごかせる' : 'まだ ひとつも ない。<br>「子供部屋」の 宝箱を さがそう！'}</p></div>`}</div>
          <div class="cbtn">${btn('c-rot', '', '回転 <svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.500-5.800"/><path class="f" d="M21 2v6h-6z"/></svg>')}${q ? btn('c-out', 'red', '外す') : btn('c-in', 'go1', 'いれる')}</div></div></div>`;
      if (S.size < 2) $('#c-grid').insertAdjacentHTML('beforeend', `<p class="how">${HOW[S.size]}</p>`);
      const can = sel && !q && st.at && fits(S.size, list(), st.sel, st.at[0], st.at[1], st.r); if ($('#c-in')) $('#c-in').disabled = !can; $('#c-rot').disabled = !sel || (sel.w === 1 && sel.h === 1) || !st.at;
      const on = (id, fn) => { const b = $(id); if (b) b.addEventListener('click', fn); };
      on('#c-back', close); on('#c-clr', () => { S.box[S.set] = []; pick(st.sel); sfx('tap'); draw(); });
      on('#c-in', () => { if (fits(S.size, list(), st.sel, st.at[0], st.at[1], st.r)) { list().push([st.sel, st.at[0], st.at[1], st.r]); sfx('equip'); draw(); } });
      on('#c-out', () => { S.box[S.set] = list().filter(p => p[0] !== st.sel); sfx('tap'); draw(); });
      on('#c-rot', rotate);
      el.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => { S.set = +b.dataset.set; pick(st.sel); sfx('tap'); draw(); }));
      el.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { st.tab = b.dataset.tab; sfx('tap'); draw(); }));
      el.querySelectorAll('.sk[data-id]').forEach(b => b.addEventListener('click', () => { const y = $('#c-stock').scrollTop, same = st.sel === b.dataset.id; S.fresh = S.fresh.filter(id => id !== b.dataset.id); pick(same ? null : b.dataset.id); sfx('tap'); draw(); $('#c-stock').scrollTop = y; }));
      $('#c-grid').addEventListener('pointerdown', down);
    }
    // 回す：その場で入らなければ、近い所をさがす。箱の中の物は、入る向きがなければそのまま
    function rotate() {
      const id = st.sel, q = placed(id), t0 = turn(ITEMS[id], st.r), cx = st.at[0] + t0.w / 2, cy = st.at[1] + t0.h / 2;
      for (let k = 1; k < 4; k++) {
        const r = (st.r + k) & 3, t = turn(ITEMS[id], r); let best = null, bd = 9;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(S.size, list(), id, x, y, r, id)) { const d = Math.hypot(x + t.w / 2 - cx, y + t.h / 2 - cy); if (d < bd - 1e-6) { bd = d; best = [x, y]; } }
        if (best) { st.r = r; st.at = best; if (q) { q[1] = best[0]; q[2] = best[1]; q[3] = r; } sfx('equip'); draw(); return; }
      }
      toast('まわすと 入らない');
    }
    // マス目をさわる：入っている物を選んで動かす。えらんだ「かげ」は指の所へ
    function cellAt(e) { const g = grect($('#c-grid')), p = gpt(e); return [(p.x - g.left) / g.width * N, (p.y - g.top) / g.height * N]; }
    function down(e) {
      e.preventDefault(); const [u, v] = cellAt(e), x = Math.floor(u), y = Math.floor(v), hit = list().find(q => turn(ITEMS[q[0]], q[3]).c.some(([a, b]) => q[1] + a === x && q[2] + b === y));
      if (hit) { if (st.sel !== hit[0]) { pick(hit[0]); sfx('tap'); draw(); } st.drag = { id: hit[0], du: u - hit[1], dv: v - hit[2], x: hit[1], y: hit[2], p: e.pointerId }; }
      else if (st.sel) { const t = turn(ITEMS[st.sel], st.r); if (placed(st.sel)) { st.sel = null; draw(); return; } st.drag = { id: st.sel, du: t.w / 2, dv: t.h / 2, gh: true, p: e.pointerId }; move(e); }
    }
    function snap(D, u, v) {   // 指に近い、入る所（1.6マスまで）
      let best = null, bd = 1.6; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(S.size, list(), D.id, x, y, st.r, D.id)) { const d = Math.hypot(x - (u - D.du), y - (v - D.dv)); if (d < bd) { bd = d; best = [x, y]; } } return best;
    }
    function move(e) {
      const D = st.drag; if (!D || e.pointerId !== D.p || !st.open) return; const [u, v] = cellAt(e), b = snap(D, u, v), q = placed(D.id);
      if (!b || (st.at && b[0] === st.at[0] && b[1] === st.at[1])) return; st.at = b; if (q) { q[1] = b[0]; q[2] = b[1]; }
      const pc = el.querySelector(q ? '.pc.on' : '.pc.gh'); if (pc) { pc.style.setProperty('--x', b[0]); pc.style.setProperty('--y', b[1]); pc.classList.remove('ng'); } else draw();
    }
    addEventListener('pointermove', e => move(e)); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (st.drag && e.pointerId === st.drag.p) { st.drag = null; if (st.open) { sfx('tap'); draw(); } } });
    // 開いている間のキー：Esc でもどる・R で回す（ほかのキーは試合へ通さない）
    addEventListener('keydown', e => { if (!st.open) return; e.stopImmediatePropagation(); if (e.code === 'Escape') { e.preventDefault(); if (st.view === 'get') getEnd(false); else close(); } else if (e.code === 'KeyR' && st.view === 'box' && st.sel && st.at) rotate(); }, true);

    // ----- 拾ったとき -----
    let getId = null;
    function drawGet() {
      const I = ITEMS[getId], R = RARE[I.r];
      el.innerHTML = `<div class="cget r${I.r}"><i class="ray"></i><p class="gh">冷凍アイテム ゲット！</p><div class="ga">${iceSvg(getId)}</div><p class="gn"><small class="r${I.r}">${R.name}</small><b>${I.n}</b></p><p class="gf">${fxText(I.fx)}</p><div class="cbtn">${btn('g-go', '', 'つづける')}${btn('g-in', 'go1', 'はこに いれる')}</div></div>`;
      $('#g-go').addEventListener('click', () => getEnd(false)); $('#g-in').addEventListener('click', () => getEnd(true));
    }
    function drawGrow() {
      const n = SIZES[S.size].n, o = SIZES[S.size - 1].n;
      el.innerHTML = `<div class="cget r3 grow"><i class="ray"></i><p class="gh">クーラーボックスが ひろがった！</p><div class="ga"><img src="img/ui/ice/box-${S.size + 1}.webp" alt=""></div><p class="gn"><b>${o * o} → ${n * n} マス</b></p><p class="gf">${S.size === 1 ? 'きんの マスに おくと ききめ 1.5倍' : 'こおりの マスに たべものを おくと ききめ 2倍'}</p><div class="cbtn">${btn('g-go', '', 'つづける')}${btn('g-in', 'go1', 'はこを みる')}</div></div>`;
      $('#g-go').addEventListener('click', close); $('#g-in').addEventListener('click', () => { st.view = 'box'; pick(null); sfx('tap'); draw(); });
    }
    function getEnd(box) { const id = getId; getId = null; if (box) { st.view = 'box'; S.fresh = S.fresh.filter(x => x !== id); pick(id); sfx('tap'); draw(); } else close(); }
    // 拾う：はじめての物は絵を出して試合を止める。2回目からは ★ が上がる（★3 のあとは false＝ペソにする）
    function gain(id, quiet) {
      const lv = S.own[id] || 0; if (lv >= LV.length) return false; S.own[id] = lv + 1; if (run) run.got.push(id);
      if (!lv) { if (!S.fresh.includes(id)) S.fresh.push(id); if (!quiet) { wait.push(['get', id]); if (!st.open) nextCard(); } }
      else { if (!quiet) toast(`${ITEMS[id].n} が ★${lv + 1} に！ きき目アップ`); apply(); }
      return true;
    }
    // 宝箱の中身を決める：min より上のレア度から。★3 の物は出にくい
    function roll(min = 0, rand = Math.random) {
      const w = RARE.map((R, i) => i < min ? 0 : R.w * (min && i === min ? 2 : 1)), k = w.reduce((a, b) => a + b, 0); let t = rand() * k, r = min; for (let i = 0; i < w.length; i++) { if ((t -= w[i]) < 0) { r = i; break; } }
      const A = IDS.filter(id => ITEMS[id].r === r), B = A.filter(id => !S.own[id]), C = A.filter(id => (S.own[id] || 0) < LV.length), P = B.length && rand() < .75 ? B : C.length ? C : A; return P[Math.min(P.length - 1, Math.floor(rand() * P.length))];
    }
    // 箱を広げる（はじめて大きい敵を倒したとき）。広がったら true
    function grow(to, quiet) { if (S.size >= to) return false; S.size = to; writeSave(); if (!quiet) grown(); return true; }
    function grown() { wait.push(['grow']); if (!st.open) nextCard(); }   // 広がったカードだけを出す（広げるのは先に静かに）
    // ----- 回の始めと終わり -----
    // 倒れた・とちゅうでやめた：その回に拾った冷凍アイテムは、いちばんめずらしい1つだけ持ち帰る。ペソは半分。クリア：全部持ち帰る。箱の広さは残る
    function runStart() { run = { got: [], peso: save.peso, size: S.size }; }
    function share(win) {
      const got = run.got, kept = win ? got.slice() : got.slice().sort((a, b) => ITEMS[b].r - ITEMS[a].r || ITEMS[b].c.length - ITEMS[a].c.length).slice(0, 1), lost = got.slice(); for (const id of kept) lost.splice(lost.indexOf(id), 1);
      const gained = save.peso - run.peso; return { kept, lost, gained, keep: win ? gained : Math.floor(gained / 2) };
    }
    function drop(S, lost) { for (const id of lost) if (--S.own[id] <= 0) { delete S.own[id]; for (const b of S.box) { const i = b.findIndex(q => q[0] === id); if (i >= 0) b.splice(i, 1); } S.fresh = S.fresh.filter(x => x !== id); } }
    // 冒険の間の保存の中身：「いま やめた」ときと同じ（回の外では null）
    function asQuit() { if (!run) return null; const q = share(false), ice = JSON.parse(JSON.stringify(S)); drop(ice, q.lost); return { peso: run.peso + q.keep, ice }; }
    function runEnd(win) {
      wait.length = 0; if (!run) return null; const { kept, lost, gained, keep } = share(win); drop(S, lost); save.peso = run.peso + keep; const grew = S.size > run.size; run = null; writeSave(); return { kept, lost, gained, keep, grew };
    }
    return { get open() { return st.open; }, show: open, close, gain, roll, grow, grown, asQuit, total, power, runStart, runEnd, iceSvg, ITEMS, RARE, get size() { return S.size; }, get run() { return run; }, st, img, fxText, wait };
  }
  return Object.assign(Kit, { fix, ITEMS, IDS, RARE, SIZES, SPECIAL, LV, fits, turn, findSpot, iceSvg, fxText, outline });
})();
