// 1人用の拾う物（2026-12-31。Claude のファイル）：ペソ（コインとお札）・回復のハートグミ・時間つきの強化・宝箱。
// js/solo.js の makeRun が回ごとに PenLoot.build(G) で作る。形は1種類1回でまとめて描く（InstancedMesh。近い物だけ）。
// 決まり：コインは行かせたい所へ導くために置く（パンくず）・回復は体力の棒と同じ緑・宝箱から回復は出さない（docs/cooler.md）
window.PenLoot = (() => {
  const PI = Math.PI;
  // ペソの種類：値段・色。0 銅貨・1 銀貨・2 金貨・3 お札・4 良いお札
  const PESO = [{ v:1, c:0xd98a52 }, { v:10, c:0xdfe8f4 }, { v:100, c:0xffc93a }, { v:500, c:0x7fd89a }, { v:1000, c:0xffd66b }];
  // 落ちている物：heal 緑のハートグミ・big 大きいハートグミ・sta ラムネ（スタミナが減らない）・atk とうがらしグミ（攻撃が上がる）
  const FOOD = {
    heal:{ hp:20, say:'' }, big:{ hp:50, say:'' },
    sta:{ sec:14, o:{ staFree:1 }, label:'スタミナ∞', say:'ラムネ！ スタミナが へらない' },
    atk:{ sec:14, o:{ atk:.4 }, label:'こうげきUP', say:'からーい！ こうげきが つよくなった' },
  };
  const R = { near:38, lod:12, take:.85, pull:1.7, tight:1.15, pullDrop:3.4, life:26, max:260 };
  // 雑魚がおとす物（体力で変わる）。heal は回復をおとす割合（体力が少ないと増える）
  const DROP = { coin:[2,4], silver:.16, heal:.07, hurt:.16, sta:.012, atk:.012 };
  const DUP = [50,150,400,1000];   // もう上がらない（★3 の）アイテムのかわりのペソ。レア度ごと

  // 色ちがいの形を1つに（頂点の色つき）。parts：[形, 色, 場所, なめらかに]。line：ふちの線の太さ（うら向きの黒い形を足す。まとめて描く物は本体の輪郭線が使えないため）
  function merge(T, parts, line = 0) {
    const P = [], N = [], C = [], O = [], c = new T.Color();
    for (const [src, color, m, soft] of parts) {
      const g = src.index ? src.toNonIndexed() : src.clone(); if (m) g.applyMatrix4(m); const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = i => `${Math.round(p.getX(i)*1e3)},${Math.round(p.getY(i)*1e3)},${Math.round(p.getZ(i)*1e3)}`; c.set(color);
      for (let i=0; i<p.count; i++) { const k = key(i), s = sum.get(k) || [0,0,0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); sum.set(k,s); }
      for (let i=0; i<p.count; i++) { P.push(p.getX(i),p.getY(i),p.getZ(i)); C.push(c.r,c.g,c.b); const s = sum.get(key(i)), l = Math.hypot(...s) || 1; O.push(s[0]/l,s[1]/l,s[2]/l); if (soft) N.push(s[0]/l,s[1]/l,s[2]/l); else N.push(n.getX(i),n.getY(i),n.getZ(i)); }
    }
    if (line) for (let t=0, all=P.length/9; t<all; t++) for (const j of [0,2,1]) { const k = (t*3+j)*3; P.push(P[k]+O[k]*line,P[k+1]+O[k+1]*line,P[k+2]+O[k+2]*line); N.push(-O[k],-O[k+1],-O[k+2]); C.push(.02,.02,.04); O.push(O[k],O[k+1],O[k+2]); }
    const g = new T.BufferGeometry(); for (const [k,a] of [['position',P],['normal',N],['color',C],['tcol',C],['onrm',O]]) g.setAttribute(k,new T.Float32BufferAttribute(a,3)); return g;
  }
  // 遠くで描く形：近い点どうしを1つにまとめて、つぶれた三角形をすてる（cell：まとめる大きさ m）。色や模様は のこす
  function thin(T, g, cell) {
    const p = g.attributes.position, cells = new Map(), key = i => `${Math.round(p.getX(i)/cell)},${Math.round(p.getY(i)/cell)},${Math.round(p.getZ(i)/cell)}`, K = [], names = Object.keys(g.attributes), out = {}, seen = new Set(), size = {}; for (const n of names) out[n] = [];
    for (let i=0; i<p.count; i++) { const k = K[i] = key(i), c = cells.get(k) || [0,0,0,0]; c[0] += p.getX(i); c[1] += p.getY(i); c[2] += p.getZ(i); c[3]++; cells.set(k,c); }
    for (let i=0; i<p.count; i+=3) { const k = [K[i],K[i+1],K[i+2]]; if (k[0]===k[1] || k[1]===k[2] || k[0]===k[2]) continue; const a = [...k].sort().join('|'); if (seen.has(a)) continue; seen.add(a);
      for (const n of names) { const A = g.attributes[n], z = size[n] = A.itemSize; for (let j=0; j<3; j++) { if (n==='position') { const c = cells.get(k[j]); out[n].push(c[0]/c[3],c[1]/c[3],c[2]/c[3]); } else for (let e=0; e<z; e++) out[n].push(A.array[(i+j)*z+e]); } } }
    const r = new T.BufferGeometry(); for (const n of names) r.setAttribute(n,new T.Float32BufferAttribute(out[n],size[n] || 3)); return r;
  }
  const at = (T,x,y,z,rx=0,ry=0,rz=0,s=1) => new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(...(Array.isArray(s) ? s : [s,s,s])));

  // ----- 宝箱の形（前は +x）。gold：金の宝箱（赤い板・宝石・王冠） -----
  function chestGeo(T, gold) {
    const box = (w,h,d) => new T.BoxGeometry(w,h,d), W = gold ? 0xb3262e : 0x9b5a2b, W2 = gold ? 0x8d1b24 : 0x7d4520, B = gold ? 0xffc62e : 0x3f7fc0, B2 = gold ? 0xffe27a : 0x7fb4e6, K = gold ? 0xfff0b0 : 0xffc62e, L = 1.5, D = 1.04, H = .6, IN = 0x1a2342;
    const body = [[box(D,H,L),W,at(T,0,H/2+.05,0)],[box(D-.16,.02,L-.16),IN,at(T,0,H+.052,0)]], lid = [];
    for (const y of [.22,.42]) for (const s of [-1,1]) body.push([box(.02,.025,L-.02),W2,at(T,s*(D/2+.004),y+.05,0)]);
    body.push([box(D+.1,.12,L+.1),B,at(T,0,.06,0)],[box(D+.08,.1,L+.08),B,at(T,0,H,0)]);
    for (const z of [-.47,.47]) body.push([box(D+.07,H,.17),B,at(T,0,H/2+.05,z)],[box(.03,.06,.06),B2,at(T,D/2+.045,.2,z)],[box(.03,.06,.06),B2,at(T,D/2+.045,.46,z)]);
    for (const s of [-1,1]) body.push([new T.TorusGeometry(.15,.035,4,8,PI),B2,at(T,0,.42,s*(L/2+.06),0,0,PI)]);
    for (const x of [-1,1]) for (const z of [-1,1]) body.push([new T.SphereGeometry(.09,6,4),B2,at(T,x*(D/2-.02),.06,z*(L/2-.02))]);
    // ふた：かまぼこ形。回す軸は うしろのふち（x=-D/2, y=H+.05）
    const half = (r,l,o = 0) => new T.CylinderGeometry(r,r,l,14,1,false,PI/2+o,PI-2*o), m = (y,z,s = 1) => at(T,D/2,y,z,PI/2,0,0,[1,1,s]);
    const arch = (r,l,color,z) => { const s = new T.Shape(); s.absarc(0,0,r,0,PI,false); const g = new T.ExtrudeGeometry(s,{ depth:l, bevelEnabled:false, curveSegments:10 }); lid.push([g,color,at(T,D/2,0,z-l/2,0,0,0,[1,.86,1])]); };
    arch(D/2,L,W,0); arch(D/2+.045,.17,B,-.47); arch(D/2+.045,.17,B,.47); arch(D/2+.03,.09,B,-L/2+.03); arch(D/2+.03,.09,B,L/2-.03);
    lid.push([box(D+.08,.1,L+.08),B,at(T,D/2,.04,0)],[box(.02,.02,L-.1),W2,at(T,D-.075,.31,0,0,0,.6)],[box(.02,.02,L-.1),W2,at(T,D/2+.24,.41,0,0,0,1.1)]);
    // 前の留め金（ふたの側）と、かぎ穴
    lid.push([box(.08,.3,.34),K,at(T,D+.05,-.03,0)],[new T.CylinderGeometry(.17,.17,.08,10),K,at(T,D+.05,-.17,0,0,0,PI/2)],[new T.CylinderGeometry(.05,.05,.02,8),IN,at(T,D+.095,-.09,0,0,0,PI/2)],[box(.02,.14,.045),IN,at(T,D+.095,-.17,0)]);
    if (gold) {
      for (const [z,c] of [[-.47,0x3f8fe0],[.47,0x37c98a]]) lid.push([new T.OctahedronGeometry(.1),c,at(T,D/2,.5,z,0,.7,0,[1,.75,1])],[new T.OctahedronGeometry(.09),c,at(T,D-.06,.3,z,0,0,-.9,[1,.75,1])]);
      lid.push([new T.CylinderGeometry(.2,.17,.09,12),K,at(T,D/2,.5,0)]); for (let i=0; i<5; i++) { const a = i*2*PI/5; lid.push([new T.ConeGeometry(.06,.2,4),K,at(T,D/2+Math.sin(a)*.16,.62,Math.cos(a)*.16)],[new T.OctahedronGeometry(.045),0xe23b3b,at(T,D/2+Math.sin(a)*.16,.73,Math.cos(a)*.16)]); }
    }
    return { body:merge(T,body), lid:merge(T,lid), D, H };
  }
  // ----- 食べ物の形：白い紙のカップの上に乗ったグミ（部屋に置いてあっても おかしくない見た目） -----
  function foodGeo(T, k, line = 1) {   // line 0：ふちの線なし（遠く）
    const cup = (r,c = 0xfff6e6) => { const out = [[new T.CylinderGeometry(r,r*.72,.2,14),c,at(T,0,.1,0)]]; for (let i=0; i<9; i++) { const a = i*2*PI/9; out.push([new T.BoxGeometry(.06,.2,.03),0xe6d6bd,at(T,Math.sin(a)*r*.87,.1,Math.cos(a)*r*.87,.16,a,0)]); } return out; };
    if (k==='heal') {
      const s = new T.Shape(); s.moveTo(0,-.3); s.bezierCurveTo(-.12,-.18,-.36,-.02,-.36,.16); s.bezierCurveTo(-.36,.36,-.1,.38,0,.2); s.bezierCurveTo(.1,.38,.36,.36,.36,.16); s.bezierCurveTo(.36,-.02,.12,-.18,0,-.3);
      const g = new T.ExtrudeGeometry(s,{ depth:.12, bevelEnabled:true, bevelThickness:.09, bevelSize:.07, bevelSegments:2, curveSegments:5 }), z = -.06, dot = [];
      for (const f of [-1,1]) dot.push([new T.BoxGeometry(.3,.1,.03),0xffffff,at(T,0,.62,f*.165)],[new T.BoxGeometry(.1,.3,.03),0xffffff,at(T,0,.62,f*.165)],[new T.SphereGeometry(.05,6,5),0xd8ffd0,at(T,-.22,.78,f*.14,0,0,0,[1.5,1,.5])]);
      return merge(T,[...cup(.3),[g,0x4fdc4a,at(T,0,.58,z),true],...dot],.028*line);
    }
    if (k==='sta') return merge(T,[...cup(.26),[new T.LatheGeometry([[0,0],[.19,0],[.21,.05],[.21,.4],[.13,.5],[.17,.6],[.17,.7],[.11,.78],[.11,.86],[0,.86]].map(p => new T.Vector2(...p)),14),0x58d6f2,at(T,0,.14,0)],[new T.CylinderGeometry(.215,.215,.2,14),0xffe14a,at(T,0,.38,0)],[new T.CylinderGeometry(.13,.13,.1,12),0xff7a3a,at(T,0,1.02,0)],[new T.BoxGeometry(.13,.05,.02),0xff7a3a,at(T,.02,.41,.215,0,0,.9)],[new T.BoxGeometry(.13,.05,.02),0xff7a3a,at(T,-.02,.35,.215,0,0,.9)]],.024*line);
    // とうがらし：細い先へ曲がった形
    const curve = new T.CatmullRomCurve3([[-.02,1.02,0],[.03,.8,0],[.05,.55,0],[-.02,.32,0],[-.2,.2,0]].map(p => new T.Vector3(...p))), tube = new T.TubeGeometry(curve,9,1,9), tp = tube.attributes.position, c = new T.Vector3(), v = new T.Vector3(), W = [.13,.19,.2,.19,.17,.145,.12,.09,.06,.012];
    for (let i=0; i<tp.count; i++) { const k = Math.floor(i/10); curve.getPointAt(k/9,c); v.fromBufferAttribute(tp,i).sub(c).multiplyScalar(W[k]).add(c); tp.setXYZ(i,v.x,v.y,v.z); }
    return merge(T,[...cup(.26),[tube,0xf0382c,at(T,0,0,0),true],[new T.SphereGeometry(.13,9,5,0,2*PI,0,PI/2),0xf0382c,at(T,-.02,1.01,0),true],[new T.CylinderGeometry(.05,.16,.09,8),0x3fae3f,at(T,-.02,1.1,0)],[new T.CylinderGeometry(.03,.035,.2,6),0x3fae3f,at(T,.02,1.2,0,0,0,-.35)],[new T.SphereGeometry(.04,6,4),0xffd6cc,at(T,.13,.86,.13,0,0,0,[.7,1.6,.7])]],.026*line);
  }
  // コインの顔（₱）。色は種類ごとに かける
  function coinFace(c, w) {
    const h = w/2; c.fillStyle = '#d9d9d9'; c.fillRect(0,0,w,w); c.fillStyle = '#000'; c.fillRect(0,0,w*.12,w*.12); c.fillStyle = '#fff'; c.beginPath(); c.arc(h,h,h*.94,0,7); c.fill(); c.lineWidth = w*.035; c.strokeStyle = '#a8a29a'; c.beginPath(); c.arc(h,h,h*.74,0,7); c.stroke();
    c.lineWidth = w*.085; c.strokeStyle = '#6d5a48'; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(w*.42,w*.7); c.lineTo(w*.42,w*.3); c.lineTo(w*.53,w*.3); c.arc(w*.53,w*.41,w*.11,-PI/2,PI/2); c.lineTo(w*.42,w*.52); c.stroke(); c.lineWidth = w*.045; for (const y of [.38,.45]) { c.beginPath(); c.moveTo(w*.33,w*y); c.lineTo(w*.72,w*y); c.stroke(); }
  }
  function billFace(c, w, h) {
    c.fillStyle = '#fff'; c.fillRect(0,0,w,h); c.strokeStyle = '#5b6b52'; c.lineWidth = 7; c.strokeRect(5,5,w-10,h-10); c.lineWidth = 3; c.strokeRect(15,15,w-30,h-30); c.fillStyle = '#8aa07c'; c.beginPath(); c.arc(w/2,h/2,h*.31,0,7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(w/2,h*.54,h*.15,h*.19,0,0,7); c.fill();
    c.fillStyle = '#ffb92e'; for (const s of [-1,1]) { c.beginPath(); c.moveTo(w/2+s*h*.05,h*.38); c.lineTo(w/2+s*h*.17,h*.2); c.lineTo(w/2+s*h*.15,h*.42); c.fill(); } c.fillStyle = '#3d2f22'; for (const s of [-1,1]) { c.beginPath(); c.arc(w/2+s*h*.06,h*.5,h*.025,0,7); c.fill(); }
  }

  function build(G) {
    const T = G.THREE, { M, canvasTex, clamp } = G.util, root = new T.Group(); root.name = 'loot'; G.solo.root.add(root);
    const items = [], chests = [], texs = [], dummy = new T.Object3D(), col = new T.Color(), L = G.loot; let combo = 0, comboT = 0, kills = 0, now = G.clock, badge = null, shown = null;
    const tex = (w,h,f) => { const t = canvasTex(w,h,f); texs.push(t); return t; };
    // コイン：ふちのあるまるい板。立てて回す
    const cg = (() => { const r = .33, h = .085, cap = new T.CircleGeometry(r,16), side = new T.CylinderGeometry(r,r,h,16,1,true), uv = side.attributes.uv; for (let i=0; i<uv.count; i++) uv.setXY(i,.5,.97); const a = cap.clone().translate(0,0,h/2), b = cap.clone().rotateY(PI).translate(0,0,-h/2), s = side.rotateX(PI/2), out = new T.BufferGeometry(), hull = (z,r2) => { const g = new T.CylinderGeometry(r2,r2,z,16); g.rotateX(PI/2); const k = g.index.array; for (let i=0; i<k.length; i+=3) { const t = k[i]; k[i] = k[i+1]; k[i+1] = t; } const u = g.attributes.uv; for (let i=0; i<u.count; i++) u.setXY(i,.04,.96); return g; }, list = [a,b,s,hull(h+.05,r+.028)].map(g => g.toNonIndexed()); for (const [k,n] of [['position',3],['normal',3],['uv',2]]) out.setAttribute(k,new T.Float32BufferAttribute(list.flatMap(g => [...g.attributes[k].array]),n)); return out; })();
    const inst = (name,geo,mat,n) => { const m = new T.InstancedMesh(geo,mat,n); m.name = name; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; for (let i=0; i<n; i++) m.setColorAt(i,col.set(0xffffff)); m.count = 0; root.add(m); return m; };   // 色を入れてから count を 0 に（r128 は、色の入れ物を count の数だけ作る）
    const coins = inst('coins',cg,M(0xffffff,{ map:tex(128,128,(c,w) => coinFace(c,w)), roughness:.42, emissive:0x3a2a12 }),R.max);
    // 遠いコイン：表と裏だけの うすい板（1まい16三角形。近い形は128）
    const fg = (() => { const a = new T.CircleGeometry(.36,8), b = a.clone().rotateY(PI), list = [a,b].map(g => g.toNonIndexed()), out = new T.BufferGeometry(); for (const [k,n] of [['position',3],['normal',3],['uv',2]]) out.setAttribute(k,new T.Float32BufferAttribute(list.flatMap(g => [...g.attributes[k].array]),n)); return out; })();
    const coinsFar = inst('coins-far',fg,coins.material,R.max);
    const bills = inst('bills',new T.BoxGeometry(.78,.42,.03),M(0xffffff,{ map:tex(192,104,(c,w,h) => billFace(c,w,h)), roughness:.8, emissive:0x1c2412 }),24);
    const fm = M(0xffffff,{ vertexColors:true, roughness:.35, emissive:0x15200f }), foods = {}; for (const k of ['heal','sta','atk']) { foods[k] = inst('food-'+k,foodGeo(T,k),fm,k==='heal' ? 40 : 10); foods[k+'F'] = inst('food-'+k+'-far',thin(T,foodGeo(T,k,0),.15),fm,k==='heal' ? 40 : 10); }

    const push = o => { items.push(o); return o; };
    // 置く：床の高さに合わせる（raise 床からの高さ。ground:false なら y のまま）
    function put(kind, x, y, z, o = {}) { const f = o.ground===false ? y : G.col.groundAt(x,z,y); return push({ kind, x, y:f+(o.raise ?? (typeof kind==='number' ? .62 : 0)), z, st:0, t:0, a:(x*1.7+z*.9)%6, show:o.show, tight:o.tight, fly:null }); }
    const coin = (k,x,y,z,o) => put(k,x,y,z,o), food = (k,x,y,z,o) => put(k,x,y,z,o);
    // 一列に置く：points [x,y,z] の折れ線の上に、gap ごと。kind は番号か、(何番目, 全部) → 番号
    function row(points, gap, kind = 0, o = {}) {
      const seg = [], out = []; let len = 0; for (let i=1; i<points.length; i++) { const a = points[i-1], b = points[i], l = Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]); seg.push([a,b,len,l]); len += l; } const n = Math.max(1,Math.round(len/gap));
      for (let i=0; i<=n; i++) { const d = len*i/n, [a,b,s,l] = seg.find(q => d<=q[2]+q[3]+1e-6) || seg[seg.length-1], t = l ? (d-s)/l : 0, p = [0,1,2].map(j => a[j]+(b[j]-a[j])*t); out.push(coin(typeof kind==='function' ? kind(i,n) : kind,p[0],p[1],p[2],o)); } return out;
    }
    // とぶ弧：a → b へ、高さ h の山（ジャンプの道すじ）
    function arc(a, b, h, n, kind = 0) { const out = []; for (let i=0; i<=n; i++) { const t = i/n; out.push(coin(typeof kind==='function' ? kind(i,n) : kind,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+4*h*t*(1-t)+.7,a[2]+(b[2]-a[2])*t,{ ground:false, raise:0 })); } return out; }
    const ring = (x,y,z,r,n,kind,o) => { for (let i=0; i<n; i++) coin(kind,x+Math.sin(i*2*PI/n)*r,y,z+Math.cos(i*2*PI/n)*r,o); };
    // 飛び出す：(x,y,z) から まわりへ。dir があれば その向きへ
    function spill(kind, x, y, z, o = {}) { const a = o.dir!==undefined ? o.dir+(Math.random()-.5)*(o.wide ?? 1.4) : Math.random()*2*PI, v = (o.v ?? 2.6)*(.55+Math.random()*.7); push({ kind, x, y, z, st:1, t:0, a:Math.random()*6, vx:Math.sin(a)*v, vz:Math.cos(a)*v, vy:(o.up ?? 6)*(.8+Math.random()*.4), fly:null, life:o.life ?? R.life }); }
    // ペソ n 分を、大きいお金から くずして飛び出させる（つぶの数は max まで）
    function pay(n, x, y, z, o = {}) { let left = Math.round(n), c = 0; const max = o.max ?? 14, out = []; for (let k=PESO.length-1; k>=0; k--) while (left>=PESO[k].v && out.length<max-(k ? 4 : 0) && (k<3 || o.bill!==false)) { left -= PESO[k].v; out.push(k); } for (const k of out) spill(k,x,y,z,{ ...o, v:(o.v ?? 2.6)+(c++%3)*.5 }); if (left>0) L.pay(left); }

    // ----- 敵のおとし物 -----
    L.onFoe(f => {
      if (!L.on || f.bat || f.data.noLoot || f.max>5000 || f.weight>=1000) return;   // 玉・しかけは落とさない
      const P = G.player, fx = L.fx, luck = 1+(fx.luck || 0), y = f.pos.y+Math.min(1.2,f.h*.5), rnd = Math.random;
      if (fx.meal && ++kills%5===0 && P.alive) G.heal(fx.meal);
      if (f.data.drop) { pay(f.data.drop.peso,f.pos.x,y,f.pos.z,{ max:8, v:3.2 }); if (f.data.drop.food) spill(f.data.drop.food,f.pos.x,y,f.pos.z,{ v:1.6 }); return; }   // 大きい敵：決まった物
      if (f.max>=120) { pay(f.max>=600 ? 900 : 300,f.pos.x,y,f.pos.z,{ max:26, v:4.2, up:9, life:60 }); return; }   // 番人・ぬし・大ボス
      const [a,b] = DROP.coin; for (let i=a+Math.floor(rnd()*(b-a+1)); i>0; i--) spill(rnd()<DROP.silver*luck ? 1 : 0,f.pos.x,y,f.pos.z);
      const low = P.hp<P.max*.4, hr = (low ? DROP.hurt : DROP.heal)*luck; if (rnd()<hr) spill('heal',f.pos.x,y,f.pos.z,{ v:1.6 }); else if (rnd()<DROP.sta*luck) spill('sta',f.pos.x,y,f.pos.z,{ v:1.6 }); else if (rnd()<DROP.atk*luck) spill('atk',f.pos.x,y,f.pos.z,{ v:1.6 });
    });

    // ----- 宝箱 -----
    const geoN = chestGeo(T,false), geoG = chestGeo(T,true), cm = G.util.toonMat(0xffffff,{ vcol:true, shade:0x9a86b0, gloss:.55 });
    // 光の柱：下が明るく、上へ消える（点の色。足し算の合成なので黒＝見えない。模様の絵は使わない）
    const beamG = new T.CylinderGeometry(1.25,.5,3.4,16,4,true), bc = []; for (let i=0; i<beamG.attributes.position.count; i++) { const k = .85*(.5-beamG.attributes.position.getY(i)/3.4); bc.push(k,k*.93,k*.62); } beamG.setAttribute('color',new T.Float32BufferAttribute(bc,3));
    const beam = new T.Mesh(beamG,new T.MeshBasicMaterial({ vertexColors:true, transparent:true, depthWrite:false, side:T.DoubleSide, blending:T.AdditiveBlending, fog:false })); beam.visible = false; root.add(beam);
    const ice = new T.Group(), cube = new T.Mesh(new T.BoxGeometry(.9,.9,.9),M(0x9fe3ff,{ transparent:true, opacity:.42, roughness:.15, emissive:0x2a6f8f, depthWrite:false })), art = new T.Sprite(new T.SpriteMaterial({ transparent:true, depthWrite:false, fog:false })); art.renderOrder = 3; ice.add(cube,art); ice.visible = false; root.add(ice);
    const loader = new T.TextureLoader(), pics = {}; const pic = id => pics[id] || (texs.push(pics[id] = loader.load(L.img(id))),pics[id]);
    // o：{ x, y, z, yaw（前の向き。0 が +x）, gold, item（決まった冷凍アイテム）, min（いちばん下のレア度）, p（アイテムが出る割合）, peso, radius, hidden（reveal まで開かない）, name, say }
    function chest(o) {
      const S = geoN, gg = o.gold ? geoG : geoN, s = o.gold ? 1.22 : 1.05, g = new T.Group(), lid = new T.Group(), yaw = o.yaw || 0; g.name = o.name || 'chest'; g.position.set(o.x,o.y,o.z); g.rotation.y = yaw; g.scale.setScalar(s);
      const body = new T.Mesh(gg.body,cm), top = new T.Mesh(gg.lid,cm); lid.name = g.name.replace('chest','lid'); lid.position.set(-S.D/2,S.H+.05,0); lid.add(top); g.add(body,lid); const lines = [G.util.addOutline(body),G.util.addOutline(top)].filter(Boolean); for (const m of [body,top]) { m.castShadow = true; m.receiveShadow = true; } (o.parent || root).add(g);
      G.col.box({ x:o.x, z:o.z, w:S.D*s, d:1.5*s, yaw, y0:o.y, h:o.y+S.H*s });
      const c = { o, g, t:-1, live:!o.hidden, opened:false, done:false, until:0, lines,
        reveal() { this.live = true; g.visible = true; G.radar.add(target); }, get pos() { return target; },
        check(p) {
          if (this.opened || !this.live || o.locked?.() || Math.abs(p.y-o.y)>.9 || Math.hypot(p.x-o.x,p.z-o.z)>(o.radius || 1.9)) return false;
          this.opened = true; this.t = 0; this.until = G.clock+3; G.radar.remove(target); return true;
        },
        tick(dt, p) {
          const d = Math.hypot(p.x-o.x,p.z-o.z); g.visible = (this.live || !o.veil) && d<70 && (!o.show || o.show()); for (const l of lines) l.visible = d<16; body.castShadow = top.castShadow = d<26;
          if (!this.opened) { const w = this.live && d<9 ? Math.max(0,Math.sin(G.clock*2.2+o.x)-.86)*7 : 0; lid.rotation.z = w*.05*(1+Math.sin(G.clock*40))*.5; g.rotation.z = w*.02*Math.sin(G.clock*36); return; }   // 近くにいると、ときどき カタカタ
          if (this.done && this.t>4) return; this.t += dt; const t = this.t;
          // 0〜.34 ちぢんで ふるえる → パカッ（行きすぎて もどる）→ 光 → 中身
          const q = clamp(t/.34,0,1), k = clamp((t-.34)/.42,0,1), back = 1+2.7*Math.pow(k-1,3)+1.7*Math.pow(k-1,2); g.scale.set(s*(1+.06*q*(1-k)),s*(1-.13*q*(1-k)+.1*Math.sin(k*PI)*(k<1)),s*(1+.06*q*(1-k))); g.rotation.z = t<.34 ? Math.sin(t*70)*.03 : 0; lid.rotation.z = k ? back*1.95 : 0;
          if (t>=.34 && !this.pop) { this.pop = true; G.fx.sfx('chest',G.player); G.fx.puff(target,0xffffff,8); G.fx.sparks({ x:o.x, y:o.y+1, z:o.z },o.gold ? 0xffd23a : 0xbfe9ff,o.gold ? 26 : 14,5); beam.position.set(o.x,o.y+2.1,o.z); beam.scale.setScalar(o.gold ? 1.25 : 1); beam.visible = true; beam.userData.t = 1.5; this.give(); }
          if (this.item) { const u = clamp((t-.42)/.9,0,1), e = 1-Math.pow(1-u,3); ice.visible = true; ice.position.set(o.x,o.y+.7+e*1.55,o.z); ice.rotation.y = 0; cube.rotation.y = (1-e)*9+t*.8; ice.scale.setScalar(.2+.8*e); if (t>1.5) { ice.visible = false; const id = this.item; this.item = null; this.done = true; G.fx.sfx('getice',G.player); L.gain(id); } }
          else if (t>1) this.done = true;
        },
        // 中身を決める：決まった物 → くじ → ペソ
        give() {
          const x = o.x+Math.cos(yaw)*.5, z = o.z-Math.sin(yaw)*.5, y = o.y+1, dir = yaw+PI/2; let id = o.item && L.have(o.item)<1 ? o.item : null;
          if (L.on && !id && (o.gold || !L.found || Math.random()<(o.p ?? .55))) id = L.roll(o.min ?? (o.gold ? 1 : 0));
          if (id && L.have(id)>=3) { pay(DUP[L.ITEMS[id].r],x,y,z,{ dir, v:3.4 }); id = null; if (!o.gold) return; }
          if (id) { this.item = id; art.material.map = pic(id); art.material.needsUpdate = true; const I = L.ITEMS[id], R3 = L.RARE[I.r]; cube.material.color.set(R3.col[1]); cube.material.emissive.set(R3.col[2]).multiplyScalar(.55); const im = art.material.map.image, asp = im && im.width ? im.height/im.width : 1; art.scale.set(asp>1 ? .95/asp : .95,asp>1 ? .95 : .95*asp,1); if (!asp || !im) pics[id].image; }
          const n = o.peso ?? (o.gold ? 220 : id ? 15 : 60+Math.floor(Math.random()*6)*10); if (n) pay(n,x,y,z,{ dir, v:3.2, bill:!!o.gold, max:o.gold ? 20 : 12 });
        } };
      const target = new T.Vector3(o.x,o.y+.5,o.z); if (c.live) G.radar.add(target); chests.push(c); return c;
    }

    // ----- 毎コマ -----
    const later = []; const after = (sec, fn) => later.push([G.clock+sec,fn]); let vac = false;
    function take(q) {
      if (typeof q.kind==='number') { L.pay(PESO[q.kind].v); combo = comboT>0 ? Math.min(combo+1,11) : 0; comboT = .9; G.fx.sfx(q.kind>2 ? 'bill' : 'coin'+Math.min(5,Math.floor(combo/2)),G.player,q.kind ? .9 : .65); if (q.kind) G.fx.sparks({ x:q.x, y:q.y, z:q.z },PESO[q.kind].c,q.kind>1 ? 9 : 5,2.6); return true; }
      const F = FOOD[q.kind], P = G.player; if (F.hp) { if (P.hp>=P.max-.5) return false; G.heal(F.hp); G.fx.sfx('potion',P); G.fx.sparks({ x:q.x, y:q.y+.4, z:q.z },0x6ff06a,12,3); }
      else { G.power.buff(F.o,F.sec,F.label); G.fx.toast(F.say); G.fx.sfx('powerup',P); G.fx.sparks({ x:q.x, y:q.y+.5, z:q.z },q.kind==='sta' ? 0x7fe6ff : 0xff6a4a,16,4); }
      return true;
    }
    function update(hush = false) {   // hush：ドールハウスで遊んでいる間（ほかの物を描かない）
      const dt = clamp(G.clock-now,0,.1), P = G.player, p = P.pos, cine = G.cine.active; now = G.clock; if (comboT>0) comboT -= dt;
      const n = { c:0, f:0, b:0, heal:0, sta:0, atk:0, healF:0, staF:0, atkF:0 }, spin = G.clock*2.7, py = p.y+.75;
      for (let i=items.length-1; i>=0; i--) {
        const q = items[i], dx = p.x-q.x, dy = py-q.y, dz = p.z-q.z, h2 = dx*dx+dz*dz, money = typeof q.kind==='number'; q.t += dt;
        if (q.st===1) {   // 飛んでいる：落ちて1回はねる
          q.vy -= 24*dt; q.x += q.vx*dt; q.z += q.vz*dt; q.y += q.vy*dt; const f = G.col.groundAt(q.x,q.z,q.y+.6)+(money ? .4 : 0); if (q.vy<0 && q.y<=f) { q.y = f; if (q.vy<-5) { q.vy *= -.38; q.vx *= .5; q.vz *= .5; } else { q.st = 2; q.vx = q.vz = 0; } } if (q.y<-30) { items.splice(i,1); continue; }
        }
        if (q.life && q.t>q.life) { items.splice(i,1); continue; }
        if (h2>R.near*R.near || (hush && !q.life && !q.home) || (q.show && !q.show())) continue;
        // 近づくと吸いつく（回復は、体力がへっているときだけ）
        const want = P.alive && !cine && (money || !FOOD[q.kind].hp || P.hp<P.max-.5), ready = q.st!==1 || q.t>.4, r = vac && q.life ? R.near : q.life ? R.pullDrop : q.tight ? R.tight : R.pull;
        if (want && ready && h2<r*r && (Math.abs(dy)<2.2 || (vac && q.life))) { q.pull = Math.min(1,(q.pull || 0)+dt*3.4); const l = Math.hypot(dx,dy,dz), v = (3+q.pull*17)*dt; if (l<R.take || v>=l) { if (take(q)) { items.splice(i,1); continue; } } else { q.x += dx/l*v; q.y += dy/l*v; q.z += dz/l*v; if (q.st===1) q.st = 2; } }
        if (q.life && q.life-q.t<4 && Math.floor(q.t*8)%2) continue;   // もうすぐ消える
        const far = h2>R.lod*R.lod, m = money ? q.kind<3 ? far ? coinsFar : coins : bills : foods[(q.kind==='big' ? 'heal' : q.kind)+(far ? 'F' : '')], k = money ? q.kind<3 ? far ? 'f' : 'c' : 'b' : (q.kind==='big' ? 'heal' : q.kind)+(far ? 'F' : ''); if (n[k]>=m.instanceMatrix.count) continue;
        // 体力が満タンのときは取れないので、そばでは小さくなって画面をふさがない。カメラのすぐ前の物は描かない
        if (!money) { q.sm = (q.sm ?? 1)+((!want && h2<7.3 ? .5 : 1)-(q.sm ?? 1))*Math.min(1,dt*7); const e = G.camera.position; if ((e.x-q.x)**2+(e.y-q.y-.4)**2+(e.z-q.z)**2<(q.kind==='big' ? 4.8 : 1.7)) continue; }
        const s = money ? q.kind===2 ? 1.2 : 1 : (q.kind==='big' ? 1.7 : 1)*q.sm; dummy.position.set(q.x,q.y+(q.st===1 ? 0 : money ? Math.sin(G.clock*2.4+q.a)*.05 : 0),q.z); dummy.rotation.set(0,money ? spin+q.a*.35 : G.clock*.9+q.a,0); dummy.scale.set(s,money ? s : s*(1+.05*Math.sin(G.clock*4+q.a)),s); dummy.updateMatrix(); m.setMatrixAt(n[k],dummy.matrix);
        if (money) m.setColorAt(n[k],col.set(PESO[q.kind].c)); n[k]++;
      }
      for (const [m,k] of [[coins,'c'],[coinsFar,'f'],[bills,'b'],...Object.keys(foods).map(k => [foods[k],k])]) { if (m.count || n[k]) m.instanceMatrix.needsUpdate = true; m.count = n[k]; m.visible = n[k]>0; if (n[k] && (k==='c' || k==='f' || k==='b')) m.instanceColor.needsUpdate = true; }
      if (beam.visible) { beam.userData.t -= dt; beam.material.opacity = clamp(beam.userData.t,0,1); beam.rotation.y += dt; if (beam.userData.t<=0) beam.visible = false; }
      for (const c of chests) c.tick(dt,p);
      for (let i=later.length-1; i>=0; i--) if (G.clock>=later[i][0]) later.splice(i,1)[0][1]();
      if (badge && shown!==L.peso) { shown = L.peso; badge.lastChild.textContent = shown; badge.classList.remove('up'); void badge.offsetWidth; badge.classList.add('up'); }
    }
    // 宝箱を開ける（立っているときだけ）。開けた宝箱を返す
    function check(p) { if (!G.player.ground || G.cine.active) return null; let hit = null; for (const c of chests) if (c.check(p)) hit = c; return hit || chests.find(c => c.opened && G.clock<c.until) || null; }
    function show() { if (badge) return; badge = document.createElement('div'); badge.id = 'solo-peso'; badge.className = 'hud'; badge.setAttribute('aria-label','ペソ'); badge.innerHTML = '<img src="img/ui/ice/peso-100.webp" alt=""><span></span>'; shown = L.peso; badge.lastChild.textContent = shown; G.renderer.domElement.parentElement.appendChild(badge); }
    function retire() { if (badge) badge.remove(); badge = null; for (const t of texs) t.dispose(); }
    const api = { root, items, chests, coin, food, row, arc, ring, spill, pay, chest, check, update, after, vacuum() { vac = true; }, show, retire, PESO, FOOD }; root.userData.loot = api; return api;   // userData：テストから見る
  }
  return { build, PESO, FOOD, DROP, chestGeo, foodGeo, thin };
})();
