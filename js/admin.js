/* =========================================================
   ペンペン工房（admin.html）：ゲームの数字・技の割り当て・武器の色・CPU・おしらせを画面で変えて、
   GitHub の game-data.json に直接公開する（境界の召喚士のカード工房と同じしくみ）。
   - 編集した内容は、このブラウザに「下書き」として保存される（penpen-kobo-draft）。index.html?draft で下書きのまま遊べる
   - 公開には GitHub のアクセストークン（書きこみ用の鍵）が要る。鍵はこのブラウザにだけ保存する。鍵がなければ公開できない
   - game-data.json には、コードの数字との「違い」だけを書く（配列も { 番号: 値 }）。ゲームは js/game.js の GD で重ねる
   - 元の数字（GD.base）と元の色（GD.lookBase）は、プレビューの iframe（index.html?prev）の window.PP から読む
   ========================================================= */
'use strict';
const $ = s => document.querySelector(s);
const DRAFT_KEY = 'penpen-kobo-draft', PUB_KEY = 'penpen-kobo-pub', PUB_PATH = 'game-data.json';
const clone = v => JSON.parse(JSON.stringify(v));
const isObj = v => !!v && typeof v === 'object';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

let PP = null, BASE = null, LOOKB = null, MAT = null, PUBLISHED = null, D = null;
let tab = 'weapons', pvId = 'iron_sword', pvA = -0.6, pvD = 3;
const EMPTY = () => ({ version: 0, updated: '', data: {}, look: {}, news: [] });

// ---------- 名前（表示用） ----------
const TABS = [
  ['weapons', '武器'], ['types', '種類'], ['moves', '技の数字'], ['skills', 'スキル・必殺技'], ['elem', '属性'],
  ['bullets', '弾'], ['system', 'スタミナ・ゲージ'], ['look', '色'], ['cpus', 'CPU'], ['news', 'おしらせ'], ['publish', '公開'],
];
// どのタブがどの表を見ているか（変えた数のバッジ用）
const TAB_TBL = { weapons: ['weapons'], types: ['wt'], moves: ['moves'], skills: ['skills', 'specials'], elem: ['elem'], bullets: ['shot', 'xshot', 'bul', 'boom', 'rkt', 'rp'], system: ['sta', 'step', 'gauge', 'rule', 'scope', 'beta', 'gim'], cpus: ['cpus'] };
const TBL_NAME = { wt: '種類', weapons: '武器', moves: '技', skills: 'スキル', specials: '必殺技', elem: '属性', sta: 'スタミナ', step: 'ステップ', gauge: '技ゲージ', shot: '飛ぶ斬撃', xshot: 'X字の斬撃', bul: '弾', boom: 'ためうちの爆発', rkt: 'ロケット', rp: 'ロケットパンチ', cpus: 'CPU', rule: '試合のルール', scope: 'スコープ', beta: 'ベータの鍵' };
const MV_NAME = { a1: '連続1段目', a2: '連続2段目', a3: '連続3段目', a4: '連続4段目', a5: '連続5段目', a6: '連続6段目', gr: 'つかみ投げ', cs: 'ため攻撃', ctr: 'カウンター', ra: 'ダッシュ攻撃', ja: 'ジャンプ攻撃', mel: 'なぐる（近い相手）' };
const RP_FL = { spd: '飛ぶ速さ', out: '前へ飛ぶ時間（秒）', back: 'もどる速さ', r: '当たる大きさ', dmg: '威力', stg: '当たった相手がひるむ秒', near: '引きよせたあとの相手との距離' };
const BUL_NAME = { n: 'ふつうの弾', h: '3発目の強い弾', c: 'ためうちの弾', p: '散弾の1発', s: 'スナイパーの弾（スコープなし）' };
// 数字の名前（最後のキー）
const FL = {
  dmg: '威力', kb: 'ふっとばし', r: '届く距離', arc: '角度（度）', cw: 'ダウン値（3でダウン）', full: 'ためきりの倍率', walk: '撃ちながら歩く速さ', am: '使う弾の数',
  spd: '速さ', life: '飛ぶ時間（秒）', n: '数', ang: '広がり（ラジアン）', len: '長さ', turn: '相手を追う速さ', fix: '撃つ前に線が止まる秒', p: '確率（%）',
  mag: '弾の数', rl: 'リロード（秒）', aim: 'ねらう距離', cone: 'ねらいを寄せる角度（ラジアン）', near: 'この距離より近いとなぐる',
  kbTake: '受けるふっとばしの倍率', gk: '当てたときのゲージの倍率', take: '受けるダメージの割合', sta: 'スタミナを使う割合', min: 'スタミナを使う最小', s: '弾の太さ（見た目）',
  max: '最大', dodge: '回避で使う', rush: 'ダッシュ攻撃で使う', rushFar: 'この距離で最大', dash: 'ダッシュで使う（1秒）', regen: '1秒で回復', delay: '回復が始まるまで（秒）',
  dur: '長さ（秒）', v: '速さ', win: '見切りの時間（秒）', cd: '次に出せるまで（秒）', mk: '見切りのあと反撃できる時間（秒）', far: '反撃で斬り抜けに行ける距離',
  start: '試合の始め', time: '1秒でたまる', hit: '当てた1体ごと', hurt: '受けたとき', block: 'ガードで止めたとき',
  agg: '攻めっけ', skill: 'うまさ', use: 'CPUが使う距離',
  spr: 'ねらいのばらけ（ラジアン）', kick: '空中で撃った反動（上へ）', jump: '跳ぶ速さ', dmgF: 'ためきりの威力', kbF: 'ためきりのふっとばし', chargeT: 'ためきりまで（秒）', arm: '動き出すまで（秒）',
  stg: '当たった相手がひるむ秒', gbk: 'ガードした相手のスタミナを減らす倍率', up: '上へ打ち上げる速さ',
  hitR: '相手に当たる大きさ', edge: '爆風のはしの威力の割合', boomR: '爆風の半径', self: '自分が受ける割合', chest: '宝箱から出る確率（0〜1）',
  eye: '目の高さ', fwd: '目を前へ出す量', sway: 'ねらいのぶれ（のぞきはじめ・ためきり。ラジアン）', fov: '画角（のぞきはじめ・ためきり）', stick: 'スティックの効き方（大きいほど少し倒したときにゆっくり）',
  drag: '画面をなぞったときの速さ', sticky: '相手に重なっているときの速さの倍率', pmin: '下へ向ける角度のはば', pmax: '上へ向ける角度のはば',
  survSec: '生き残りの時間（秒）', duelWins: '1対1で勝ちになるラウンドの数', roundSec: '1対1の1ラウンドの時間（秒）', scoreSec: '撃破数・チーム戦の時間（秒）', revive: '倒されてから復活まで（秒）', safe: '復活してからの無敵（秒）', killPt: '撃破（とどめ）の点', assistPt: 'アシストの点', deathPt: '倒されたときに引く点', assistSec: 'アシストになる時間（倒れる前の秒）', assistDmg: 'アシストになるダメージ（合計）',
};
// 動きと合わせてある数字（時刻・長さ）は、工房では変えない（変えるとモーションとずれる）
const SKIP = new Set(['t', 't0', 't2', 'tick', 'dur', 'hop', 'go', 'open', 'armor', 'slide', 'down', 'hand', 'fx', 'kind', 'form', 'snd', 'shot', 'nf', 'pierce', 'next', 'anim', 'shield', 'col', 'bolt', 'snipe', 'rkt']);
// 色の部品の名前
const LK = {
  flat: '刃の面', edge: '刃先', edgeM: '刃先', groove: '溝', m: '色', inlay: '刃の溝', arm: 'つばの腕', accent: '飾り', accent2: '飾り2', mark: 'マーク', mark2: 'マークの内側', gem: '宝石', grip: 'にぎり', metal: '金具',
  rim: 'ふち', field: '盾の面', trim: '盾の飾りのふち', rivet: 'びょう', decoM: '盾の飾り', decoM2: '盾の飾り2', spineM: '峰', hookM: '峰の先', block: 'つばもと', plate: 'つばもとの板', frame: '窓のふち',
  spikeM: 'とげ', guardM: 'つば', bowM: '拳の守り', body: 'ふち・金具', panel: '胴', barrel: '筒', ring: '輪', glow: '光る所', rockM: '峰の岩', glowM: '岩のすき間', crystalM: '結晶', horn: '角', pommelM: '柄頭', back: '盾の裏', strap: '盾のベルト',
  'sword.panel': 'マークの台',   // 場所ごとに呼び名を変えたい物は「グループ.名前」で書く
  sword: '剣', shield: '盾', great: '大剣', dual: '双剣', gun: '銃', snipe: 'スナイパー', scope: 'スコープの筒', lens: 'スコープのレンズ', blade: '刃', fin: 'ヒレ', spine: '峰', decals: '模様', halo: '光の輪', fan: '羽根車', swirl: '風の渦', curl: '風の輪',
};

// ---------- 道(path)で値を読む・書く ----------
const get = (o, p) => { for (const k of p) { if (!isObj(o)) return undefined; o = o[k]; } return o; };
const baseVal = p => get(BASE, p);
const draftVal = p => { const v = get(D.data, p); return v === null ? undefined : v; };
const curVal = p => { const v = draftVal(p); return v !== undefined ? v : baseVal(p); };
function setIn(o, p, v) { for (let i = 0; i < p.length - 1; i++) { if (!isObj(o[p[i]])) o[p[i]] = {}; o = o[p[i]]; } o[p[p.length - 1]] = v; }
function delIn(o, p) {
  const st = []; for (let i = 0; i < p.length - 1; i++) { if (!isObj(o)) return; st.push([o, p[i]]); o = o[p[i]]; }
  if (!isObj(o)) return; delete o[p[p.length - 1]];
  for (let i = st.length - 1; i >= 0; i--) { const [par, k] = st[i]; if (isObj(par[k]) && !Object.keys(par[k]).length) delete par[k]; else break; }
}
// 値を決める。元と同じなら下書きから消す（違いだけを残す）
function setVal(p, v) { if (v === undefined || v === '' && baseVal(p) === undefined || v === baseVal(p)) delIn(D.data, p); else setIn(D.data, p, v); saveDraft(); }
// 下書きの違いを [道, 値] の一覧にする
function flat(o, pre = [], out = []) { if (!isObj(o)) { out.push([pre, o]); return out; } for (const k of Object.keys(o)) flat(o[k], pre.concat(k), out); return out; }

// ---------- 下書きの保存 ----------
let saveT = 0;
function saveDraft() { clearTimeout(saveT); saveT = setTimeout(flushDraft, 250); status(); }
function flushDraft() { clearTimeout(saveT); try { localStorage.setItem(DRAFT_KEY, JSON.stringify(D)); } catch (e) { alert('下書きを保存できませんでした：' + e.message); } }

// ---------- 入力の部品 ----------
// k：num（数字）・pct（% で見せて 0〜1 で持つ）・text・area・sel・chk。o.opts：[値, 名前]、o.ph：空のときの表示、o.cls
function fld(p, label, k = 'num', o = {}) {
  const b = baseVal(p), c = curVal(p), chg = draftVal(p) !== undefined && draftVal(p) !== b;
  const show = v => v === undefined ? '' : k === 'pct' ? +(v * 100).toFixed(2) : v;
  const P = esc(JSON.stringify(p)), bt = b === undefined ? (o.ph != null ? o.ph : 'なし') : k === 'sel' ? (o.opts.find(x => x[0] === b) || [, b])[1] : k === 'chk' ? (b ? 'あり' : 'なし') : show(b);
  let input;
  if (k === 'sel') input = `<select data-p="${P}" data-k="sel">${o.opts.map(([v, n]) => `<option value="${esc(v)}"${(c === undefined ? '' : c) === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  else if (k === 'chk') input = `<input type="checkbox" data-p="${P}" data-k="chk"${c ? ' checked' : ''}>`;
  else if (k === 'area') input = `<textarea data-p="${P}" data-k="text">${esc(c)}</textarea>`;
  else if (k === 'text') input = `<input type="text" data-p="${P}" data-k="text" value="${esc(c)}">`;
  else input = `<input type="number" step="any" inputmode="decimal" data-p="${P}" data-k="${k}" value="${esc(show(c))}"${o.ph != null ? ` placeholder="${esc(o.ph)}"` : ''}>`;
  return `<label class="f${chg ? ' chg' : ''}${o.cls ? ' ' + o.cls : ''}" title="元：${esc(bt)}">${label ? `<span>${esc(label)}</span>` : ''}${input}${chg ? `<span class="base">元：${esc(bt)}</span>` : ''}</label>`;
}
function readInput(el) {
  const p = JSON.parse(el.dataset.p), k = el.dataset.k, b = baseVal(p);
  if (k === 'chk') return setVal(p, el.checked || b !== undefined ? el.checked : undefined), p;
  if (k === 'text' || k === 'sel') return setVal(p, el.value === '' && b === undefined ? undefined : el.value), p;
  if (el.value.trim() === '') { setVal(p, undefined); return p; }
  let v = Number(el.value); if (!Number.isFinite(v)) { el.value = ''; return null; }
  if (k === 'pct') v = +(v / 100).toFixed(4);
  setVal(p, v); return p;
}
// 表の中の数字を全部（動きと合わせてある数字はのぞく）
function leaves(p, pre = []) {
  const o = baseVal(p), out = [];
  if (typeof o === 'number') return [[p, pre]];
  if (!isObj(o)) return out;
  for (const k of Object.keys(o)) if (!SKIP.has(k)) out.push(...leaves(p.concat(k), pre.concat(k)));
  return out;
}
function leafLabel(pre) {
  const a = [];
  for (let i = 0; i < pre.length; i++) {
    const k = pre[i], n = pre[i + 1];
    if (k === 'hits') { a.push(`${+n + 1}回目`); i++; }
    else if (k === 'fin') a.push('最後の一撃');
    else if (k === 'up' && n !== undefined) a.push('アッパー');
    else if (k === 'quake') a.push('衝撃波');
    else if (k === 'grd') a.push('ガード');
    else if (k === 'use') { a.push(['CPUが使う距離（近）', 'CPUが使う距離（遠）', 'CPUの使いやすさ'][+n] || FL.use); i++; }
    else if (k === 'rush') { a.push(['ダッシュ攻撃で使う（近い）', 'ダッシュ攻撃で使う（遠い）'][+n] || FL.rush); i++; }
    else if (/^\d+$/.test(k)) a.push(k);
    else a.push(FL[k] || k);
  }
  return a.join('・');
}
const numGrid = list => `<div class="grid">${list.map(([p, pre]) => fld(p, p[0] === 'step' && pre[0] === 'sta' ? 'スタミナを使う' : leafLabel(pre))).join('')}</div>`;
const resetBtn = (p, what) => `<button class="btn mini bad" data-reset="${esc(JSON.stringify(p))}">${esc(what || 'ここを元にもどす')}</button>`;
const changed = p => flat(get(D.data, p) || {}).filter(([, v]) => v !== null && v !== undefined).length;
const wName = id => curVal(['weapons', id, 'name']) || id;
const tName = t => curVal(['wt', t, 'name']) || t;

// ---------- タブ ----------
const R = {};
R.weapons = () => {
  const sk = Object.keys(BASE.skills), sp = Object.keys(BASE.specials), el = Object.keys(BASE.elem);
  return `<p class="hint">名前のある武器1本ずつ。スキルと必殺技は、空なら種類の基本の技。<b>ほかの種類の技をつけると、動きが合わないことがあります</b>（試遊で確かめてください）。カードを押すと右のプレビューがその武器になります。</p>`
    + PP.WLIST.filter(id => BASE.weapons[id]).map(id => {
      const w = BASE.weapons[id], t = w.type, ts = curVal(['wt', t, 'skill']), tp = curVal(['wt', t, 'sp']);
      return `<div class="card" data-pvid="${esc(id)}"><h3>${esc(wName(id))}<small>${esc(tName(t))}・${esc(id)}</small></h3><div class="grid">
        ${fld(['weapons', id, 'name'], '名前', 'text')}
        ${fld(['weapons', id, 'elem'], '属性', 'sel', { opts: el.map(e => [e, curVal(['elem', e, 'name'])]) })}
        ${fld(['weapons', id, 'skill'], 'スキル', 'sel', { opts: [['', `（種類の基本：${curVal(['skills', ts, 'name'])}）`]].concat(sk.map(k => [k, curVal(['skills', k, 'name'])])), ph: '種類の基本' })}
        ${fld(['weapons', id, 'sp'], '必殺技', 'sel', { opts: [['', `（種類の基本：${curVal(['specials', tp, 'name'])}）`]].concat(sp.map(k => [k, curVal(['specials', k, 'name'])])), ph: '種類の基本' })}
        ${fld(['weapons', id, 'start'], '最初から持っている', 'chk')}
        ${fld(['weapons', id, 'desc'], '説明', 'area', { cls: 'wide' })}
      </div></div>`;
    }).join('');
};
R.types = () => {
  const sk = Object.keys(BASE.skills), sp = Object.keys(BASE.specials);
  const bars = ['こうげき', 'はやさ', 'リーチ', 'まもり'];
  return `<p class="hint">武器の種類ごとの性能。攻撃の威力は「技の数字」タブで1回ずつ変えます。歩く速さ・ふっとびやすさ・ゲージの倍率は、空なら 1 倍。棒はそうび画面の表示だけです（強さは変わりません）。</p>`
    + Object.keys(BASE.wt).filter(t => !BASE.wt[t].wip).map(t => {
      const W = BASE.wt[t], extra = ['mag', 'rl', 'aim', 'cone', 'near', 'stg', 'gbk'].filter(k => W[k] !== undefined);
      return `<div class="card"><h3>${esc(tName(t))}<small>${esc(t)}</small></h3><div class="grid">
        ${fld(['wt', t, 'name'], '名前', 'text')}
        ${fld(['wt', t, 'skill'], '基本のスキル', 'sel', { opts: sk.map(k => [k, curVal(['skills', k, 'name'])]) })}
        ${fld(['wt', t, 'sp'], '基本の必殺技', 'sel', { opts: sp.map(k => [k, curVal(['specials', k, 'name'])]) })}
        ${fld(['wt', t, 'spd'], '歩く速さの倍率', 'num', { ph: 1 })}
        ${fld(['wt', t, 'kbTake'], FL.kbTake, 'num', { ph: 1 })}
        ${fld(['wt', t, 'gk'], FL.gk, 'num', { ph: 1 })}
        ${extra.map(k => fld(['wt', t, k], FL[k])).join('')}
        ${W.rushFar !== undefined ? fld(['wt', t, 'rushFar'], 'ロック中のダッシュ攻撃で走りよれる距離') : ''}
        ${W.grd ? Object.keys(W.grd).map(k => fld(['wt', t, 'grd', k], 'ガード・' + FL[k])).join('') : ''}
        ${W.bars.map((_, i) => fld(['wt', t, 'bars', String(i)], '棒：' + bars[i])).join('')}
        ${fld(['wt', t, 'role'], '説明（ずかん）', 'area', { cls: 'wide' })}
      </div></div>`;
    }).join('');
};
R.moves = () => `<p class="hint">技ごとの1回ずつの当たり。威力・ふっとばし・届く距離・角度など。時刻と長さはモーションと合わせてあるので、ここでは変えません。「ダウン値」は、続けて受けた数に足す量（3 でダウン。空なら 1）。銃の「届く距離」は弾をねらう距離です。</p>`
  + Object.keys(BASE.moves).map(t => `<div class="card"><h3>${esc(tName(t))}<small>${esc(t)}</small>${changed(['moves', t]) ? resetBtn(['moves', t], 'この種類を元にもどす') : ''}</h3>
    <table class="t"><tr><th>技</th><th>当たり</th><th>${FL.dmg}</th><th>${FL.kb}</th><th>${FL.r}</th><th>角度</th><th>ダウン値</th></tr>
    ${Object.keys(BASE.moves[t]).map(m => {
      const M = BASE.moves[t][m], rows = M.hits.map((h, i) => `<tr>${i ? '<td></td>' : `<td rowspan="1"><b>${esc(MV_NAME[m] || m)}</b></td>`}<td>${M.hits.length > 1 ? i + 1 + '回目' : ''}</td>
        ${['dmg', 'kb', 'r', 'arc', 'cw'].map(k => `<td>${h[k] !== undefined || k === 'cw' ? fld(['moves', t, m, 'hits', String(i), k], '', 'num', k === 'cw' ? { ph: 1 } : {}) : ''}</td>`).join('')}</tr>`).join('');
      const ex = ['full', 'walk', 'am'].filter(k => M[k] !== undefined).map(k => fld(['moves', t, m, k], FL[k]))
        .concat(M.quake ? Object.keys(M.quake).map(k => fld(['moves', t, m, 'quake', k], '衝撃波・' + FL[k])) : []);
      return rows + (ex.length ? `<tr><td></td><td colspan="6"><div class="grid">${ex.join('')}</div></td></tr>` : '');
    }).join('')}</table></div>`).join('');
R.skills = () => {
  const one = (tb, k) => `<div class="card"><h3>${esc(curVal([tb, k, 'name']))}<small>${tb === 'skills' ? 'スキル' : '必殺技'}・${esc(k)}</small>${changed([tb, k]) ? resetBtn([tb, k]) : ''}</h3><div class="grid">
    ${fld([tb, k, 'name'], '名前', 'text')}${numGrid(leaves([tb, k])).replace(/^<div class="grid">|<\/div>$/g, '')}${fld([tb, k, 'note'], '説明', 'area', { cls: 'wide' })}</div></div>`;
  return `<p class="hint">飛ぶ斬撃とX字斬りの威力は「弾」タブにあります。CPUが使う距離は、CPUがその技を選ぶ相手との距離です。</p><h2>スキル</h2>`
    + Object.keys(BASE.skills).map(k => one('skills', k)).join('') + '<h2>必殺技</h2>' + Object.keys(BASE.specials).map(k => one('specials', k)).join('');
};
R.elem = () => `<p class="hint">属性の効果は、スキルで当てたときにこの確率で出ます（必殺技は必ず出る。ふつうの攻撃では出ない）。</p>`
  + Object.keys(BASE.elem).map(e => `<div class="card"><h3>${esc(curVal(['elem', e, 'name']))}<small>${esc(e)}</small></h3><div class="grid">
    ${fld(['elem', e, 'name'], '名前', 'text')}${fld(['elem', e, 'p'], FL.p, 'pct')}${fld(['elem', e, 'note'], '説明', 'area', { cls: 'wide' })}</div></div>`).join('');
R.bullets = () => `<p class="hint">飛んでいく物の数字。弾の威力は「技の数字」タブの銃の技で決まります（ここの弾は、速さ・飛ぶ時間・当たりの大きさ）。</p>`
  + `<div class="card"><h3>飛ぶ斬撃（片手剣のスキル）</h3>${Object.keys(BASE.shot).map(e => `<h4>${esc(curVal(['elem', e, 'name']))}</h4><div class="grid">${fld(['shot', e, 'dmg'], FL.dmg)}${fld(['shot', e, 'spd'], FL.spd)}</div>`).join('')}</div>`
  + `<div class="card"><h3>X字の斬撃（双剣のスキル）</h3>${numGrid(leaves(['xshot']))}</div>`
  + `<div class="card"><h3>銃の弾</h3>${Object.keys(BASE.bul).map(k => `<h4>${esc(BUL_NAME[k] || k)}</h4>${numGrid(leaves(['bul', k]))}`).join('')}</div>`
  + `<div class="card"><h3>ためうちの爆発（ためきったとき）</h3>${numGrid(leaves(['boom']))}</div>`
  + `<div class="card"><h3>ロケット（ロケットランチャー）</h3><p class="hint">威力は爆風のまん中の値（はしへ行くほど弱くなる）。自分の爆風は自分にも当たります。弾の数は「種類」タブのロケットランチャーの「弾の数」。</p>${numGrid(leaves(['rkt']))}</div>`
  + `<div class="card"><h3>ロケットパンチ（グローブのスキル）</h3><p class="hint">飛ばしたグローブが当たると、相手を手前へ引きよせて少しのけぞらせます（ダウンしない）。</p><div class="grid">${Object.keys(BASE.rp).map(k => fld(['rp', k], RP_FL[k] || k)).join('')}</div></div>`;
R.system = () => `<p class="hint">みんなに共通のしくみ。</p>`
  + `<div class="card"><h3>スタミナ</h3>${numGrid(leaves(['sta']))}</div>`
  + `<div class="card"><h3>技ゲージ</h3><p class="hint">1本＝1。スキルは1本、必殺技は3本使います（ストックの数は画面と合わせてあるので変えません）。</p>${numGrid(leaves(['gauge']).filter(([p]) => !['stock', 'skill', 'special'].includes(p[1])))}</div>`
  + `<div class="card"><h3>試合のルール（CPU戦）</h3><p class="hint">CPUと対戦のルールの時間と、1対1の先取の数。友だちとの対戦は2分30秒のまま変わりません。</p>${numGrid(leaves(['rule']))}</div>`
  + `<div class="card"><h3>ベータの鍵（1人用）</h3><p class="hint">1人用モード（ダンジョンとためしの部屋）は、合言葉を入れた端末だけ遊べます。合言葉を変えて公開すると、前の合言葉で開けた端末もまたしまります。チェックを外して公開すると、だれでも遊べます。<br>注意：ゲームのコードは公開なので、くわしい人がわざわざ外すのは止められません（ふつうに遊ぶ友達が入れないようにするしくみです）。</p>
    <div class="grid">${fld(['beta', 'solo'], '1人用をしめる', 'chk')}<label class="f${draftVal(['beta', 'key']) !== undefined ? ' chg' : ''}"><span>新しい合言葉（入れると変わる）</span><input type="text" data-pw="1" autocomplete="off" placeholder="${draftVal(['beta', 'key']) !== undefined ? '変えた（公開すると効く）' : '今のまま'}"></label></div></div>`
  + `<div class="card"><h3>スコープ（スナイパーのため）</h3><p class="hint">のぞいている間は自分でねらいます。ぶれと画角は「のぞきはじめ」と「ためきり」の2つ。</p>${numGrid(leaves(['scope']))}</div>`
  + `<div class="card"><h3>装備の効果（体の能力）</h3><p class="hint">体の装備の能力の強さ。割合は 0.1 で 10%。そうび画面の「くわしく」の数字も、ここに合わせて変わります。</p><div class="grid">${fld(['gim', 'solo'], PP.GIML.solo)}</div>${Object.keys(BASE.gim).filter(k => Array.isArray(PP.GIML[k])).map(k => `<h4>${esc(PP.GIML[k][0])}</h4><div class="grid">${Object.keys(BASE.gim[k]).map(q => fld(['gim', k, q], PP.GIML[k][1][q] || q)).join('')}</div>`).join('')}</div>`
  + `<div class="card"><h3>装備の効果（体の数字）</h3><p class="hint">0.1 で 10% 上がる。マイナスにすると下がります（受けるダメージ・ふっとぶ距離は、プラスのほうが良い＝へる）。</p>${Object.keys(BASE.gim.body).map(id => `<h4>${esc(PP.BODIES[id] ? PP.BODIES[id].name : id)}</h4><div class="grid">${Object.keys(BASE.gim.body[id]).map(q => fld(['gim', 'body', id, q], PP.GIML.hs[q] || q)).join('')}</div>`).join('')}</div>`
  + `<div class="card"><h3>装備の効果（頭の数字）</h3><p class="hint">0.1 で 10% 上がる。マイナスにすると下がります（受けるダメージ・ふっとぶ距離は、プラスのほうが良い＝へる）。</p>${Object.keys(BASE.gim.head).map(id => `<h4>${esc(PP.HEADS[id] ? PP.HEADS[id].name : id)}</h4><div class="grid">${Object.keys(BASE.gim.head[id]).map(q => fld(['gim', 'head', id, q], PP.GIML.hs[q] || q)).join('')}</div>`).join('')}</div>`
  + `<div class="card"><h3>ステップ（双剣の武器ボタン）</h3>${numGrid(leaves(['step']).concat([[['step', 'dur'], ['dur']]]))}</div>`;
R.cpus = () => {
  const ws = PP.WLIST.filter(id => BASE.weapons[id] && !BASE.weapons[id].box).map(id => [id, wName(id)]);   // 宝箱の武器はCPUに持たせない（宝箱から拾って使う）
  const hs = Object.keys(PP.HEADS).filter(k => !PP.HEADS[k].wip).map(k => [k, PP.HEADS[k].name]), bs = Object.keys(PP.BODIES).filter(k => !PP.BODIES[k].wip).map(k => [k, PP.BODIES[k].name]);
  return `<p class="hint">CPUの8羽。試合ごとにここから3羽がランダムに出ます。攻めっけ・うまさは 1 前後（大きいほど攻める・うまい）。CPUを増やすのはコードで行います。</p>`
    + BASE.cpus.map((c, i) => `<div class="card"><h3>${esc(curVal(['cpus', String(i), 'name']))}<small>${i + 1}羽目</small></h3><div class="grid">
      ${fld(['cpus', String(i), 'name'], '名前', 'text')}${fld(['cpus', String(i), 'weapon'], '武器', 'sel', { opts: ws })}
      ${fld(['cpus', String(i), 'head'], '頭', 'sel', { opts: hs })}${fld(['cpus', String(i), 'body'], '体', 'sel', { opts: bs })}
      ${fld(['cpus', String(i), 'agg'], FL.agg)}${fld(['cpus', String(i), 'skill'], FL.skill)}</div></div>`).join('');
};
R.look = () => {
  const ids = PP.WLIST.filter(id => LOOKB[id]);
  if (!ids.includes(pvId)) pvId = ids[0];
  const L = D.look[pvId] || {}, B = LOOKB[pvId];
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  const groups = {};
  for (const path of Object.keys(B)) { const g = path.split('.')[0]; (groups[g] = groups[g] || []).push(path); }
  const label = path => { if (LK[path]) return LK[path]; const ks = path.split('.').slice(1).filter(k => !/^\d+$/.test(k)); const a = ks.map(k => LK[k] || k); if (a.length > 1 && a[a.length - 1] === '色') a.pop(); return a.join('・'); };
  return `<p class="hint">武器の部品ごとの色。形は変えられません（コードで作ります）。変えた色は右（スマホは上）のプレビューに出ます。光る所の色は、銃の弾の色とは別です。</p>
    <div class="row"><label class="f" style="min-width:220px"><span>武器</span><select id="lookId">${ids.map(id => `<option value="${id}"${id === pvId ? ' selected' : ''}>${esc(wName(id))}</option>`).join('')}</select></label>
    ${Object.keys(L).length ? `<button class="btn mini bad" data-lookreset="${esc(pvId)}">この武器の色を全部元にもどす</button>` : ''}</div>`
    + Object.keys(groups).map(g => `<div class="card"><h3>${esc(LK[g] || g)}</h3><div class="grid">${groups[g].map(path => {
      const b = hex(MAT[B[path]].c), c = L[path] || b, chg = !!L[path];
      return `<label class="f${chg ? ' chg' : ''}" title="${esc(path)}（元：${esc(B[path])} ${b}）"><span>${esc(label(path))}</span><input type="color" data-look="${esc(path)}" value="${c}">${chg ? `<span class="base">元：${b} <a href="#" data-lookone="${esc(path)}">もどす</a></span>` : ''}</label>`;
    }).join('')}</div></div>`).join('');
};
R.news = () => `<p class="hint">工房から足すおしらせ（ゲームの「おしらせ」に、コードのおしらせと日付の順にまざって出ます）。プレイヤー向けの言葉で書きます。</p>
  <div class="row"><button class="btn pri" data-news-add>おしらせを足す</button></div>`
  + (D.news.length ? D.news.map((n, i) => `<div class="card"><div class="grid">
    <label class="f"><span>日付</span><input type="date" data-news="${i}" data-nk="d" value="${esc(n.d)}"></label>
    <label class="f wide"><span>見出し</span><input type="text" data-news="${i}" data-nk="t" value="${esc(n.t)}"></label>
    <label class="f wide"><span>本文</span><textarea data-news="${i}" data-nk="b">${esc(n.b)}</textarea></label></div>
    <div class="row"><button class="btn mini bad" data-news-del="${i}">消す</button></div></div>`).join('') : '<p class="hint">まだありません。</p>');

// ---------- 公開 ----------
const PUB = {
  cfg: (() => { const d = { owner: 'penpen-01', repo: 'penpen-arena', branch: 'main', token: '' }; try { return Object.assign(d, JSON.parse(localStorage.getItem(PUB_KEY) || '{}')); } catch (e) { return d; } })(),
  save() { try { localStorage.setItem(PUB_KEY, JSON.stringify(this.cfg)); } catch (e) {} },
  api(path, opt = {}) {
    return fetch(`https://api.github.com/repos/${encodeURIComponent(this.cfg.owner)}/${encodeURIComponent(this.cfg.repo)}${path}`, Object.assign({}, opt, {
      headers: Object.assign({ Accept: 'application/vnd.github+json', Authorization: `Bearer ${this.cfg.token}`, 'X-GitHub-Api-Version': '2022-11-28' }, opt.headers || {}) }));
  },
  err(st) {
    if (st === 401) return '鍵（アクセストークン）が正しくないか、期限が切れています。下の「公開の設定」で入れ直してください。';
    if (st === 403) return '鍵にリポジトリへの書きこみの権限がありません。「Contents：Read and write」をつけて作り直してください。';
    if (st === 404) return 'リポジトリかファイルが見つかりません。ユーザー名・リポジトリ名と、鍵の対象のリポジトリを確かめてください。';
    if (st === 409) return 'ほかの公開とぶつかりました。もう一度押してください。';
    return 'GitHub がエラーを返しました（' + st + '）。';
  },
};
const b64dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
const b64enc = t => { const u = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
const outJSON = v => JSON.stringify(v, null, 1) + '\n';
// 下書きと公開中の違い
function pubDiff() {
  const a = new Map(flat(PUBLISHED.data).map(([p, v]) => [p.join('\u0001'), v])), b = new Map(flat(D.data).map(([p, v]) => [p.join('\u0001'), v]));
  const out = [];
  for (const k of new Set([...a.keys(), ...b.keys()])) if (JSON.stringify(a.get(k)) !== JSON.stringify(b.get(k))) {
    const p = k.split('\u0001'); out.push([p, a.has(k) ? a.get(k) : baseVal(p), b.has(k) ? b.get(k) : baseVal(p)]);
  }
  const lk = JSON.stringify(PUBLISHED.look) !== JSON.stringify(D.look), nw = JSON.stringify(PUBLISHED.news) !== JSON.stringify(D.news);
  return { list: out, look: lk, news: nw, any: out.length > 0 || lk || nw };
}
function pathName(p) {
  const [tb, k, ...rest] = p, a = [TBL_NAME[tb] || tb];
  if (tb === 'weapons') a.push(wName(k)); else if (tb === 'wt' || tb === 'moves') a.push(tName(k));
  else if (tb === 'skills' || tb === 'specials' || tb === 'elem') a.push(curVal([tb, k, 'name']) || k);
  else if (tb === 'cpus') a.push(`${+k + 1}羽目`); else if (tb === 'bul') a.push(BUL_NAME[k] || k); else if (tb === 'rp') a.push(RP_FL[k] || k); else if (k !== undefined) a.push(FL[k] || k);
  if (tb === 'moves' && rest.length) a.push(MV_NAME[rest.shift()] || '');
  if (rest.length) a.push(leafLabel(rest));
  return a.filter(Boolean).join(' › ');
}
const fmt = v => v === undefined ? 'なし' : typeof v === 'string' ? `「${v.length > 24 ? v.slice(0, 24) + '…' : v}」` : String(v);
R.publish = () => {
  const d = pubDiff(), ready = !!PUB.cfg.token;
  const all = flat(D.data);
  return `<div class="card"><h3>公開</h3>
    <p class="hint">公開すると GitHub の <code>${PUB_PATH}</code> を書きかえます。1〜2分でサイト（GitHub Pages）に出ます。開いたままのゲームの画面は、読みこみなおすと新しい数字になります。通信対戦は、部屋を作った人の数字にそろいます。</p>
    <div class="row"><button class="btn" id="play">下書きで遊ぶ（試遊）</button><span class="hint" style="margin:0">別のタブで、この下書きの数字のゲームを開きます（このブラウザだけ）</span></div>
    ${d.any ? `<h4>公開中（v${PUBLISHED.version}）からの変更</h4><ul class="diff">${d.list.map(([p, o, n]) => `<li>${esc(pathName(p))}：<span class="o">${esc(fmt(o))}</span> → <span class="n">${esc(fmt(n))}</span></li>`).join('')}
      ${d.look ? '<li>武器の色</li>' : ''}${d.news ? '<li>おしらせ</li>' : ''}</ul>` : '<p class="msg">公開中と同じです（変更なし）。</p>'}
    <div class="row"><label class="f" style="flex:1;min-width:220px"><span>変えた内容のメモ（公開の記録に残ります）</span><input type="text" id="pubNote" placeholder="例：大剣の威力を下げた"></label></div>
    <div class="row"><button class="btn pri" id="pubGo"${ready && d.any ? '' : ' disabled'}>公開する</button>${ready ? '' : '<span class="hint" style="margin:0">先に下の「公開の設定」で鍵を入れてください</span>'}
      ${d.any ? '<button class="btn bad" id="pubUndo">下書きを捨てて、公開中にもどす</button>' : ''}</div>
    <div id="pubMsg"></div></div>
    <div class="card"><h3>コードの数字からの変更（全部）<small>${all.length}か所</small></h3>
    ${all.length ? `<ul class="diff">${all.map(([p, v]) => `<li>${esc(pathName(p))}：<span class="o">${esc(fmt(baseVal(p)))}</span> → <span class="n">${esc(fmt(v))}</span></li>`).join('')}</ul>` : '<p class="hint">ありません（コードの数字のまま）。</p>'}
    ${Object.keys(D.look).length ? `<p class="hint">色を変えた武器：${Object.keys(D.look).map(id => esc(wName(id))).join('・')}</p>` : ''}</div>
    <div class="card"><h3>公開の設定（GitHub の鍵）</h3>
    <p class="hint">公開には GitHub の「アクセストークン」（書きこみ用の鍵）が要ります。<b>鍵はこのブラウザにだけ保存され</b>、サイトや他の人には送られません。このページはだれでも開けますが、鍵がない人は公開できません（下書きはその人のブラウザの中だけです）。</p>
    <details${ready ? '' : ' open'}><summary>鍵の作り方（初回だけ・5分）</summary><ol class="hint">
      <li>GitHub にログインして、右上のアイコン →「Settings」→ いちばん下の「Developer settings」</li>
      <li>「Personal access tokens」→「Fine-grained tokens」→「Generate new token」</li>
      <li>Token name：<code>penpen-kobo</code>、Expiration：好きな期限（切れたら作り直す）</li>
      <li>Repository access：「Only select repositories」→ <code>penpen-arena</code> を選ぶ</li>
      <li>Permissions →「Repository permissions」→「Contents」を <b>Read and write</b> にする</li>
      <li>「Generate token」を押し、出てきた <code>github_pat_</code> から始まる文字をコピーして、下に貼る</li></ol>
      <p class="hint">鍵は他の人に教えないでください。もれたら、同じ画面で削除して作り直せば使えなくなります。</p></details>
    <div class="grid"><label class="f wide"><span>アクセストークン</span><input type="password" id="pubTok" autocomplete="off" placeholder="github_pat_..." value="${esc(PUB.cfg.token)}"></label>
      <label class="f"><span>ユーザー名</span><input type="text" id="pubOwn" value="${esc(PUB.cfg.owner)}"></label>
      <label class="f"><span>リポジトリ</span><input type="text" id="pubRepo" value="${esc(PUB.cfg.repo)}"></label>
      <label class="f"><span>ブランチ</span><input type="text" id="pubBr" value="${esc(PUB.cfg.branch)}"></label></div>
    <div class="row"><button class="btn pri" id="pubSave">保存して確かめる</button>${ready ? '<button class="btn bad" id="pubForget">鍵を消す</button>' : ''}</div><div id="pubCfgMsg"></div></div>
    <div class="card"><h3>バックアップ</h3><p class="hint">下書きをファイルに書き出す・読みこむ（別のブラウザに移すとき）。</p>
    <div class="row"><button class="btn" id="exp">書き出す</button><label class="btn">読みこむ<input type="file" id="imp" accept=".json,application/json" hidden></label></div></div>`;
};
async function publish() {
  const msg = $('#pubMsg'), btn = $('#pubGo'), note = ($('#pubNote').value || '').trim() || '数字の調整';
  const say = (t, c = '') => { msg.innerHTML = `<p class="msg ${c}">${t}</p>`; };
  flushDraft(); btn.disabled = true; say('公開しています…');
  try {
    const br = encodeURIComponent(PUB.cfg.branch);
    const g = await PUB.api(`/contents/${PUB_PATH}?ref=${br}`);
    if (!g.ok) throw new Error(PUB.err(g.status));
    const f = await g.json(); let remote = EMPTY(); try { remote = Object.assign(EMPTY(), JSON.parse(b64dec(f.content))); } catch (e) {}
    if ((+remote.version || 0) > (+D.version || 0) && !confirm(`公開中の版（v${remote.version}）は、この下書きを始めたあと（v${D.version}）に更新されています。この下書きで上書きしますか？\n（キャンセルすると公開しません。いったん「公開中にもどす」で最新を読みこんでから直すのが安全です）`)) { say('公開をやめました。'); btn.disabled = false; return; }
    const out = { version: Math.max(+remote.version || 0, +D.version || 0) + 1, updated: new Date().toISOString(), data: D.data, look: D.look, news: D.news };
    const p = await PUB.api(`/contents/${PUB_PATH}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `工房：${note}（v${out.version}）`, content: b64enc(outJSON(out)), sha: f.sha, branch: PUB.cfg.branch }) });
    if (!p.ok) throw new Error(PUB.err(p.status));
    PUBLISHED = clone(out); D.version = out.version; D.updated = out.updated; flushDraft();
    render(); $('#pubMsg').innerHTML = `<p class="msg ok">公開しました（v${out.version}）。1〜2分でサイトに出ます。</p>`;
  } catch (e) { say(esc(e.message || e), 'bad'); btn.disabled = false; }
}

// ---------- 画面 ----------
function status() {
  const n = flat(D.data).length + Object.values(D.look).reduce((a, o) => a + Object.keys(o).length, 0) + D.news.length, d = pubDiff();
  $('#st').innerHTML = `公開中 <b>v${PUBLISHED.version}</b>${PUBLISHED.updated ? `（${esc(PUBLISHED.updated.slice(0, 10))}）` : ''}・コードからの変更 ${n}か所・${d.any ? '<b>まだ公開していない変更があります</b>' : '公開中と同じ'}`;
  $('#tabs').innerHTML = TABS.map(([k, n]) => {
    const c = k === 'look' ? Object.keys(D.look).length : k === 'news' ? D.news.length : (TAB_TBL[k] || []).reduce((a, t) => a + changed([t]), 0);
    return `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}${c && k !== 'publish' ? `<i>${c}</i>` : ''}</button>`;
  }).join('');
}
function render() {
  document.body.className = 't-' + tab;
  const y = scrollY; $('#main').innerHTML = R[tab](); status(); scrollTo(0, y);
}
// プレビュー：下書きを保存してから読みなおす
let pvT = 0;
function pvLoad() { flushDraft(); $('#pvf').src = `index.html?prev=${encodeURIComponent(pvId)}&draft&t=${Date.now()}`; $('#pvn').textContent = wName(pvId); }
function pvSoon() { clearTimeout(pvT); pvT = setTimeout(pvLoad, 700); }
function pvSend() { try { $('#pvf').contentWindow.postMessage({ pv: { a: pvA, d: pvD } }, location.origin); } catch (e) {} }

function bind() {
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab; render(); scrollTo(0, 0); if (tab === 'look') pvLoad(); });
  $('#pv').addEventListener('click', e => { const b = e.target.closest('[data-pv]'); if (b) { pvA = +b.dataset.pv; pvSend(); } if (e.target.closest('[data-pvd]')) { pvD = pvD > 2.5 ? 1.9 : 3; pvSend(); } });
  $('#pvf').addEventListener('load', () => { setTimeout(pvSend, 300); setTimeout(pvSend, 1500); });
  const M = $('#main');
  M.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.p) {
      // 名前を変えたときだけ全部書きなおす（ほかは、その欄の色だけ変える。次の欄へ移るじゃまをしないように）
      const p = readInput(el); if (!p) return;
      if (p[p.length - 1] === 'name') render(); else { const lb = el.closest('.f'), dv = draftVal(p); lb.classList.toggle('chg', dv !== undefined && dv !== baseVal(p)); status(); }
      return;
    }
    if (el.dataset.pw) {   // ベータの合言葉：ハッシュにして入れる（合言葉そのものは保存しない）
      const t = el.value.trim(); if (!t) return;
      crypto.subtle.digest('SHA-256', new TextEncoder().encode('penpen:' + t)).then(b => { setVal(['beta', 'key'], [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')); render(); });
      return;
    }
    if (el.id === 'lookId') { pvId = el.value; render(); pvLoad(); return; }
    if (el.dataset.look) {
      const B = LOOKB[pvId], b = '#' + MAT[B[el.dataset.look]].c.toString(16).padStart(6, '0');
      D.look[pvId] = D.look[pvId] || {};
      if (el.value.toLowerCase() === b) delete D.look[pvId][el.dataset.look]; else D.look[pvId][el.dataset.look] = el.value.toLowerCase();
      if (!Object.keys(D.look[pvId]).length) delete D.look[pvId];
      saveDraft(); render(); pvSoon(); return;
    }
    if (el.dataset.news) { D.news[+el.dataset.news][el.dataset.nk] = el.value; saveDraft(); return; }
    if (el.id === 'imp' && el.files[0]) {
      el.files[0].text().then(t => { const v = JSON.parse(t); if (!isObj(v) || !isObj(v.data)) throw new Error('工房の書き出しファイルではありません');
        if (!confirm('今の下書きを、このファイルの中身で置きかえますか？')) return; D = Object.assign(EMPTY(), v); D.version = PUBLISHED.version; saveDraft(); render(); }).catch(err => alert('読みこめませんでした：' + err.message));
    }
  });
  M.addEventListener('click', e => {
    const t = e.target;
    const card = t.closest('[data-pvid]'); if (card && tab === 'weapons' && !t.closest('.f') && card.dataset.pvid !== pvId) { pvId = card.dataset.pvid; pvLoad(); }
    if (t.dataset.reset) { const p = JSON.parse(t.dataset.reset); if (confirm(`${pathName(p)} を元の数字にもどしますか？`)) { delIn(D.data, p); saveDraft(); render(); } return; }
    if (t.dataset.lookreset) { if (confirm('この武器の色を全部元にもどしますか？')) { delete D.look[t.dataset.lookreset]; saveDraft(); render(); pvSoon(); } return; }
    if (t.dataset.lookone) { e.preventDefault(); delete D.look[pvId][t.dataset.lookone]; if (!Object.keys(D.look[pvId]).length) delete D.look[pvId]; saveDraft(); render(); pvSoon(); return; }
    if (t.hasAttribute('data-news-add')) { D.news.unshift({ d: today(), t: '', b: '' }); saveDraft(); render(); return; }
    if (t.dataset.newsDel) { if (confirm('このおしらせを消しますか？')) { D.news.splice(+t.dataset.newsDel, 1); saveDraft(); render(); } return; }
    if (t.id === 'play') { flushDraft(); open('index.html?draft', '_blank'); return; }
    if (t.id === 'pubGo') { publish(); return; }
    if (t.id === 'pubUndo') { if (confirm('下書きの、まだ公開していない変更を全部捨てて、公開中の内容にもどしますか？')) { D = clone(PUBLISHED); flushDraft(); render(); } return; }
    if (t.id === 'exp') { flushDraft(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([outJSON(D)], { type: 'application/json' })); a.download = `penpen-kobo-${today()}.json`; a.click(); return; }
    if (t.id === 'pubForget') { if (confirm('このブラウザから鍵を消しますか？')) { PUB.cfg.token = ''; PUB.save(); render(); } return; }
    if (t.id === 'pubSave') {
      Object.assign(PUB.cfg, { token: $('#pubTok').value.trim(), owner: $('#pubOwn').value.trim() || 'penpen-01', repo: $('#pubRepo').value.trim() || 'penpen-arena', branch: $('#pubBr').value.trim() || 'main' }); PUB.save();
      const m = $('#pubCfgMsg'); m.innerHTML = '<p class="msg">確かめています…</p>';
      PUB.api(`/contents/${PUB_PATH}?ref=${encodeURIComponent(PUB.cfg.branch)}`).then(r => { m.innerHTML = r.ok ? '<p class="msg ok">鍵を保存しました。公開できます。</p>' : `<p class="msg bad">${esc(PUB.err(r.status))}</p>`; if (r.ok) render(); })
        .catch(err => { m.innerHTML = `<p class="msg bad">つながりませんでした：${esc(err.message)}</p>`; });
    }
  });
  addEventListener('beforeunload', flushDraft);
}

// ---------- はじめ ----------
async function boot() {
  try { const r = await fetch(PUB_PATH, { cache: 'no-cache' }); PUBLISHED = Object.assign(EMPTY(), r.ok ? await r.json() : {}); } catch (e) { PUBLISHED = EMPTY(); }
  let dr = null; try { dr = JSON.parse(localStorage.getItem(DRAFT_KEY)); } catch (e) {}
  if (isObj(dr) && (+dr.version || 0) < PUBLISHED.version) {
    // 下書きより新しい版が公開されている（別のブラウザや Claude が公開した）→ 古い下書きは控えに回して、公開中から始める
    try { localStorage.setItem(DRAFT_KEY + '-backup', JSON.stringify(dr)); } catch (e) {}
    alert(`公開中の版（v${PUBLISHED.version}）が、このブラウザの下書き（v${dr.version || 0}）より新しいので、公開中の内容から始めます。\n古い下書きは控え（penpen-kobo-draft-backup）に残しました。`);
    dr = null;
  }
  D = Object.assign(EMPTY(), isObj(dr) ? dr : clone(PUBLISHED)); delete D.draft;
  flushDraft();
  // 元の数字は、プレビューのゲーム（index.html?prev）から読む
  pvLoad();
  const t0 = Date.now();
  await new Promise((res, rej) => { const f = () => { let w = null; try { w = $('#pvf').contentWindow.PP; } catch (e) {} if (w && w.GD) { PP = w; res(); } else if (Date.now() - t0 > 40000) rej(new Error('ゲームを読みこめませんでした')); else setTimeout(f, 200); }; f(); });
  BASE = clone(PP.GD.base); LOOKB = clone(PP.GD.lookBase); MAT = clone(PP.WK.MAT);
  PP = { WLIST: PP.WLIST.slice(), HEADS: clone(PP.HEADS), BODIES: clone(PP.BODIES), GIML: clone(PP.GIML) };
  bind(); render();
}
boot().catch(e => { $('#main').innerHTML = `<p class="msg bad">${esc(e.message || e)}</p>`; });
