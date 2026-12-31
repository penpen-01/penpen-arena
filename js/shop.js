// ショップ（1人用。2026-12-31 作者「ショップの販売物は生き返るアイテム、武器、装備など」）と、倒れたときの えらぶ画面。
// 本体（js/game.js）が window.PenShop({...}) で作る。お金は save.peso。買った武器・装備は save.own（'head:crown' の形）、消耗品は save.shop.item。
// 決まり（数字は Claude が決めた。docs/shop.md）：
//  ・対戦・れんしゅう・ためしの部屋では、今までどおり全部使える。「ひとりで」の冒険（子供部屋）へは、持っている物だけ もっていける（LOCK）
//  ・始めから持っている物：各種類の1本目の武器（start）と、ショップができたときに身につけていた物。お店の開店いわいで 500ペソ
window.PenShop = (() => {
  'use strict';
  const LOCK = true, GIFT = 500;
  // 消耗品：max お店で持てる数・take 1回の冒険に もっていける数
  const ITEMS = {
    clock:  { n: 'めざましどけい', price: 300, max: 3, take: 1, d: 'たおれたら、その場で 目をさます。体力は 半分まで もどる。1回の冒険で 使えるのは 1つだけ', use: 'たおれたときに えらんで使う' },
    potion: { n: 'かいふくやく', price: 120, max: 9, take: 2, d: '体力を 回復する。1回の冒険に 2つまで もっていける。使わなかった分は もどってくる', use: '冒険のまん中下の ボタンで使う' },
    bomb:   { n: 'ばくだん', price: 80, max: 9, take: 3, d: '投げると はじけて、まわりの敵を ふっとばす。1回の冒険に 3つまで', use: '冒険のまん中下の ボタンで使う' },
  };
  // 値段：強さ・はたらきの大きい物ほど高い。書いていない物は 250
  const PRICE = {
    'weapon:burning_sword': 400, 'weapon:frost_sword': 400, 'weapon:volcano_blade': 600, 'weapon:blizzard_blade': 600, 'weapon:bolt_fang': 500, 'weapon:gale_fang': 500, 'weapon:flash_blaster': 500, 'weapon:cyclone_blaster': 500,
    'body:wings': 700, 'body:jet': 700, 'body:tread': 500, 'body:body_roller_dash': 500, 'body:body_marine_gear': 450, 'body:body_ninja_dogi': 450, 'body:scarf': 450, 'body:boxarmor': 400, 'body:armor': 450, 'body:zenmai': 400, 'body:pack': 350, 'body:cape': 350, 'body:kcape': 350,
    'body:robe': 150, 'head:crown': 400, 'head:knight': 350, 'head:robo': 350, 'head:viking': 350, 'head:valkyrie': 350,
  };
  const OUT = 'stroke="#101c38" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"';
  const ART = {
    clock: `<svg viewBox="0 0 64 64" aria-hidden="true"><g ${OUT}><path d="M14 57l6-8M50 57l-6-8" stroke-width="6"/><path d="M14 57l6-8M50 57l-6-8" stroke="#c98a12" stroke-width="2.4"/><path d="M8 21a10 10 0 0 1 17-10zM56 21a10 10 0 0 0-17-10z" fill="#ffd426"/><path d="M32 12V6M28 5h8" fill="none" stroke-width="4"/><circle cx="32" cy="34" r="21" fill="#e8413c"/><circle cx="32" cy="34" r="15.500" fill="#fffaf0"/><path d="M32 24.500V34l7 4.500" fill="none" stroke-width="3.400"/></g><path d="M17 28a16 16 0 0 1 8-9" fill="none" stroke="#ff9d8f" stroke-width="3" stroke-linecap="round"/><g fill="#101c38"><circle cx="32" cy="21.500" r="1.300"/><circle cx="44.500" cy="34" r="1.300"/><circle cx="32" cy="46.500" r="1.300"/><circle cx="19.500" cy="34" r="1.300"/></g></svg>`,
    potion: `<svg viewBox="0 0 64 64" aria-hidden="true"><g ${OUT}><path d="M25 8h14v14l11 21a11 11 0 0 1-10 16H24a11 11 0 0 1-10-16l11-21z" fill="#dff5ff"/><path d="M19 36h26l5 9a9.500 9.500 0 0 1-9 14H23a9.500 9.500 0 0 1-9-14z" fill="#4fd06b" stroke="none"/><path d="M25 8h14v14l11 21a11 11 0 0 1-10 16H24a11 11 0 0 1-10-16l11-21z" fill="none"/><path d="M23 5h18v7H23z" fill="#c98a4a"/></g><path d="M32 41v12M26 47h12" stroke="#fff" stroke-width="4.500" stroke-linecap="round"/><path d="M28 17v7l-6 11" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" opacity=".9"/></svg>`,
    bomb: `<svg viewBox="0 0 64 64" aria-hidden="true"><g ${OUT}><path d="M42 20q4-10 13-8" fill="none" stroke-width="6"/><path d="M42 20q4-10 13-8" fill="none" stroke="#e0b574" stroke-width="2.400"/><rect x="32" y="15" width="13" height="9" rx="2" transform="rotate(34 38 19)" fill="#6a7690"/><circle cx="28" cy="38" r="20" fill="#2c3a63"/></g><path d="M16 34a13 13 0 0 1 9-9" fill="none" stroke="#8fa7e0" stroke-width="4" stroke-linecap="round"/><path d="M56 5l1.600 4.400L62 11l-4.400 1.600L56 17l-1.600-4.400L50 11l4.400-1.600z" fill="#ffd426" stroke="#e2571c" stroke-width="1.400"/></svg>`,
    flag: '<svg viewBox="0 0 64 64" aria-hidden="true"><g ' + OUT + '><path d="M16 60V6" stroke-width="7"/><path d="M16 60V6" stroke="#e0b574" stroke-width="3"/><path d="M17 9h34l-9 11 9 11H17z" fill="#36c275"/><ellipse cx="17" cy="60" rx="11" ry="3" fill="#c98a4a"/></g><path d="M27 20l4 4 8-8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    home: '<svg viewBox="0 0 64 64" aria-hidden="true"><g ' + OUT + '><path d="M10 30L32 10l22 20v26H10z" fill="#8fa8d8"/><path d="M4 32L32 6l28 26" fill="none" stroke-width="8"/><path d="M4 32L32 6l28 26" fill="none" stroke="#5f7fc4" stroke-width="3.600"/><path d="M26 56V40h12v16z" fill="#2f4a86"/></g></svg>',
  };
  const PESO = '<img src="img/ui/ice/peso-100.webp" alt="ペソ">', num = n => n.toLocaleString('ja-JP');
  // 保存の点検（読みこんだとき）。eq：いま身につけている物
  function fix(v, own, eq, isStart) {
    const s = v && typeof v === 'object' ? v : null, item = {}; for (const k in ITEMS) { const n = (s && s.item ? s.item[k] | 0 : 0) + (s && s.bag ? s.bag[k] | 0 : 0);   // bag：冒険のとちゅうで ページが閉じたとき、もっていった分を もどす
      item[k] = Math.max(0, Math.min(ITEMS[k].max, n)); }
    if (!s) for (const [k, id] of [['head', eq.head], ['body', eq.body], ['weapon', eq.weapon], ['weapon', eq.sub]]) if (id !== 'none' && !isStart(k, id) && !own.includes(k + ':' + id)) own.push(k + ':' + id);   // いま使っている物は取り上げない
    return { item, gift: !!(s && s.gift), last: s && s.last && typeof s.last === 'object' ? s.last : { head: 'none', body: 'none', weapon: 'iron_sword', sub: 'none' } };
  }

  function Kit({ $, save, writeSave, sfx, HEADS, BODIES, WEAPONS, WLIST, WT, ELEM, isStart, gearIcon, cardSpan, cardOf, wName, effects, coarse, onOpen, onClose }) {
    const el = $('#shop'), S = save.shop, st = { open: false, view: '', tab: 'item', sel: 'clock', ask: false, then: null, down: null };
    const has = (k, id) => id === 'none' || isStart(k, id) || save.own.includes(k + ':' + id), priceOf = (k, id) => k === 'item' ? ITEMS[id].price : PRICE[k + ':' + id] || 250;
    const TABS = { item: ['アイテム', () => Object.keys(ITEMS)], weapon: ['ぶき', () => WLIST.filter(id => id !== 'none' && !WEAPONS[id].box)], head: ['あたま', () => Object.keys(HEADS).filter(id => id !== 'none' && !HEADS[id].wip)], body: ['からだ', () => Object.keys(BODIES).filter(id => id !== 'none' && !BODIES[id].wip)] };
    const nameOf = (k, id) => k === 'item' ? ITEMS[id].n : k === 'weapon' ? wName(id) : (k === 'head' ? HEADS : BODIES)[id].name;
    // 安い物から。持っている物はうしろ
    const listOf = k => { const L = TABS[k][1](); return k === 'item' ? L : L.sort((a, b) => has(k, a) - has(k, b) || priceOf(k, a) - priceOf(k, b)); };
    const left = () => Object.keys(TABS).slice(1).reduce((n, k) => n + TABS[k][1]().filter(id => !has(k, id)).length, 0);
    // 冒険へ もっていく身じたく：持っていない物は、前に使った持ち物（なければ なし・アイアンソード）に かえる。sw：かえた物の名前
    function loadout(eq) {
      const out = Object.assign({}, eq), sw = []; if (!LOCK) return { eq: out, sw };
      for (const k of ['weapon', 'sub', 'head', 'body']) { const t = k === 'sub' ? 'weapon' : k; if (has(t, eq[k])) { S.last[k] = eq[k]; continue; } let to = S.last[k]; if (!to || !has(t, to)) to = k === 'weapon' ? 'iron_sword' : 'none'; if (k === 'sub' && to === out.weapon) to = 'none'; out[k] = to; sw.push([t, eq[k], to]); }
      if (out.sub === out.weapon) out.sub = 'none'; return { eq: out, sw };
    }
    // 冒険の始め：もっていく分を出す。終わり：使わなかった分をもどす
    function pack() { const q = {}; for (const k of ['potion', 'bomb']) { q[k] = Math.min(S.item[k], ITEMS[k].take); S.item[k] -= q[k]; } S.bag = q; return q; }
    // もどすのは、もっていった数まで（リュックで ふえた1つずつは店の袋に入れない。先に使ったことにする）
    function unpack(q) { const b = S.bag || {}; S.bag = null; for (const k of ['potion', 'bomb']) S.item[k] = Math.min(ITEMS[k].max, S.item[k] + Math.max(0, Math.min(b[k] | 0, q[k] | 0))); }

    // 冒険の間の保存の中身：もっていった分は、いま のこっている数だけ
    function asQuit(q) { const b = S.bag || {}, item = Object.assign({}, S.item); for (const k of ['potion', 'bomb']) item[k] += Math.min(b[k] | 0, q ? q[k] | 0 : b[k] | 0); return Object.assign({}, S, { item, bag: null }); }

    const btn = (id, c, t) => `<button class="pbt ${c}" id="${id}">${t}</button>`, on = (id, f) => { const b = $(id); if (b) b.addEventListener('click', f); };
    const pic = (k, id) => k === 'item' ? ART[id] : gearIcon(k, id);
    function open(o = {}) {
      if (!S.gift) { S.gift = true; save.peso += GIFT; st.gift = GIFT; writeSave(); }
      Object.assign(st, { open: true, view: 'shop', ask: false, then: o.then || null }); if (o.tab) { st.tab = o.tab; st.sel = o.sel || listOf(o.tab)[0]; } el.hidden = false; if (onOpen) onOpen(); sfx('tap'); draw();
    }
    function close() { if (!st.open) return; st.open = false; document.body.removeAttribute('data-down'); el.hidden = true; el.innerHTML = ''; const f = st.then; st.then = null; if (onClose) onClose(st.view); if (f) f(); }
    function buy() {
      const k = st.tab, id = st.sel, p = priceOf(k, id), it = k === 'item'; if (save.peso < p || (it ? S.item[id] >= ITEMS[id].max : has(k, id))) { sfx('deny'); return false; }
      if (!st.ask) { st.ask = true; sfx('tap'); draw(); return false; }
      save.peso -= p; if (it) S.item[id]++; else save.own.push(k + ':' + id); st.ask = false; st.got = id; writeSave(); sfx('equip'); draw(); st.got = null; return true;
    }
    function draw() {
      if (st.view === 'down') return drawDown();
      const k = st.tab, L = listOf(k), id = L.includes(st.sel) ? st.sel : (st.sel = L[0]), it = k === 'item' && ITEMS[id], mine = !it && has(k, id), p = priceOf(k, id), full = it && S.item[id] >= it.max, poor = save.peso < p, old = el.querySelector('.sgrid'), top = old && old.dataset.k === k ? old.scrollTop : 0;
      const cell = x => { const h = k !== 'item' && has(k, x); return `<button class="cell ${k === 'item' ? 'it' : k === 'weapon' ? 'wc' : ''}${x === id ? ' sel' : ''}${h ? ' own' : ''}" data-id="${x}" aria-pressed="${x === id}">${pic(k, x)}${k === 'item' ? `<span>${ITEMS[x].n}</span>` : cardSpan(k === 'weapon' ? wName(x) : cardOf(k, x))}<em class="${h ? 'have' : save.peso < priceOf(k, x) ? 'poor' : ''}">${h ? 'もっている' : PESO + num(priceOf(k, x))}</em>${k === 'item' && S.item[x] ? `<u>×${S.item[x]}</u>` : ''}</button>`; };
      const w = k === 'weapon' && WEAPONS[id], fx = it ? `<p class="d">${it.d}</p><p class="s">${it.use}</p>` : w ? `<p class="tgs"><i>${WT[w.type].name}</i>${w.elem !== 'none' ? `<i class="el">${ELEM[w.elem].name}</i>` : ''}</p><p class="d">${w.desc}</p>` : `<ul>${effects(k, id).map(q => `<li class="${q[0]}">${q[1]}</li>`).join('') || '<li>見た目だけ</li>'}</ul><p class="s">${(k === 'head' ? HEADS : BODIES)[id].role}</p>`;
      el.innerHTML = `<div class="full sw"><div class="shd"><button class="back" id="sp-back" aria-label="もどる"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 3L6 10l7 7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button><b>ショップ</b><p>${st.gift ? `かいてん おいわい！ ${st.gift}ペソ プレゼント` : k === 'item' ? 'いらっしゃい！ 冒険の おともに どうぞ' : 'かうと「ひとりで」の冒険に もっていける'}</p><span class="mny">${PESO}${num(save.peso)}</span></div>
        <div class="sbd"><div class="sls"><i class="c1"></i><i class="c2"></i><div class="stb">${Object.keys(TABS).map(q => `<button data-tab="${q}" class="${q === k ? 'on' : ''}" aria-pressed="${q === k}">${TABS[q][0]}</button>`).join('')}</div><div class="sgrid scroll" data-k="${k}">${L.map(cell).join('')}</div></div>
        <div class="sif${st.got ? ' got' : ''}"><i class="c3"></i><i class="c4"></i><div class="spc">${pic(k, id)}</div><h3>${nameOf(k, id)}</h3>${fx}<div class="sby">${mine ? '<span class="have">もっている</span>' : full ? `<span class="have">もう もてない（${it.max}つまで）</span>` : poor ? `<span class="have ng">あと ${num(p - save.peso)}ペソ たりない</span>` : btn('sp-buy', st.ask ? 'go1 ask' : 'go1', st.ask ? 'ほんとうに かう？' : `${PESO}${num(p)} で かう`)}</div></div></div></div>`;
      const g = el.querySelector('.sgrid'); g.scrollTop = top; st.gift = 0;
      on('#sp-back', close); on('#sp-buy', buy);
      el.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { st.tab = b.dataset.tab; st.sel = listOf(st.tab)[0]; st.ask = false; sfx('tap'); draw(); }));
      el.querySelectorAll('[data-id]').forEach(b => b.addEventListener('click', () => { st.sel = b.dataset.id; st.ask = false; sfx('tap'); draw(); }));
      if (!coarse) { const b = $('#sp-buy') || $('#sp-back'); if (b) b.focus({ preventScroll: true }); }
    }
    // 開いている間のキー：Esc でもどる（倒れた画面では もどれない）。ほかのキーは、うしろの画面や試合へ通さない（Tab・Enter・スペースでボタンは押せる）
    addEventListener('keydown', e => { if (!st.open) return; e.stopImmediatePropagation(); if (e.code === 'Escape' && st.view === 'shop') { e.preventDefault(); sfx('back'); close(); }
      else if (e.code === 'Tab') { const L = [...el.querySelectorAll('button:not(:disabled)')], i = L.indexOf(document.activeElement); e.preventDefault(); if (L.length) L[(i + (e.shiftKey ? -1 : 1) + L.length) % L.length].focus(); } }, true);   // Tab は この画面の中だけを回る
    // ----- 倒れたとき：起き方をえらぶ。o：{ clock 目ざまし時計を使えるか, tries のこりの回数, max, lose 落とすペソ, at 記録した所の名前, pick(答え) } -----
    function down(o) { Object.assign(st, { open: true, view: 'down', down: o, then: null }); document.body.setAttribute('data-down', '');   // うしろの お知らせ・帯・ボスの棒が、題の文字に重ならないように消す
      el.hidden = false; if (onOpen) onOpen(); draw(); }
    function drawDown() {
      const o = st.down, row = (id, c, a, t, s, ok = true) => `<button class="dbt ${c}" id="${id}" ${ok ? '' : 'disabled'}>${ART[a]}<span><b>${t}</b><small>${s}</small></span></button>`, n = S.item.clock;
      el.innerHTML = `<div class="full dw"><div class="dhd">たおれてしまった…</div><div class="dls">
        ${row('d-clock', 'clk', 'clock', 'めざましどけいで おきる', o.used ? 'この冒険では もう使った' : n ? `この場で 体力はんぶん（のこり ${n}）` : 'もっていない（ショップで買える）', o.clock)}
        ${row('d-point', 'pnt', 'flag', `「${o.at}」から つづける`, o.tries > 0 ? `あと ${o.tries}回・${o.lose ? `ペソを ${num(o.lose)} おとす` : 'ペソは へらない'}` : 'もう つづけられない', o.tries > 0)}
        ${row('d-end', 'end', 'home', 'ここで おわる', o.loot === false ? 'ためしの部屋へ もどる' : 'ひろった ペソは半分・冷凍アイテムは1つ もちかえる')}</div></div>`;
      const ans = k => () => { if (!st.open) return; close(); o.pick(k); }; on('#d-clock', ans('clock')); on('#d-point', ans('point')); on('#d-end', ans('end'));
      if (!coarse) { const b = el.querySelector('.dbt:not(:disabled)'); if (b) b.focus({ preventScroll: true }); }
    }
    return { get open() { return st.open; }, show: open, close, buy, down, has, priceOf, loadout, pack, unpack, asQuit, left, nameOf, ITEMS, ART, LOCK, st, get item() { return S.item; } };
  }
  return Object.assign(Kit, { fix, ITEMS, PRICE });
})();
