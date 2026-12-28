// 仕事6b〜6c。ゲームの当たりを使って空き地を測り、移動は毎コマ入力する。
const fs = require('fs');
const room = require('./solo-room.js');

room(async (page, ok) => {
  const survey = await page.evaluate(() => {
    // 城の南まで進んだときの出現点を記録し、見通しと地形は定規の下から測る。
    __start(11, 62);
    const spawns = PenGame.enemy.list.map(e => ({name:e.name, x:e.pos.x, z:e.pos.z}));
    for (const e of PenGame.enemy.list.slice()) e.damage(1e5);
    for (let i=0; i<180; i++) __step(1);
    const respawns = PenGame.enemy.list.filter(e => e.alive && !(e.pos.y>11 && e.pos.x>19 && e.pos.x<37) && !(e.pos.y>25 && e.pos.x>72) && e.pos.x>-30).length; // 塔（x -32 より西）と、 城の隊長たち3体と タンスの大将は、始まる前は攻撃が効かない
    __start(-16.5, 35);
    // 東の踏切が開き、列車が工事現場を離れてから常設の通路を測る。
    __step(1620);
    __dbg.camTick(1);
    const G = PenGame, root = G.solo.root;
    // 50cm方眼。棚の上の板や机の天板を、下の床を埋める物として数えない。
    const w = 272, d = 228, dist = new Float32Array((w + 1) * (d + 1)).fill(Infinity);
    // 低い天井の下も「空き地」ではないが、通れる床かは別に調べる。
    const low = new Uint8Array(dist.length), wall = new Uint8Array(dist.length);
    for (const c of G.col.list) {
      if (c.k === 2 || c.lo > 1.6) continue;
      for (let i = Math.max(0, Math.ceil(2 * (c.x0 + 46))); i <= Math.min(w, 2 * (c.x1 + 46)); i++) {
        for (let j = Math.max(0, Math.ceil(2 * (c.z0 + 14))); j <= Math.min(d, 2 * (c.z1 + 14)); j++) {
          const x = i / 2 - 46 - c.cx, z = j / 2 - 14 - c.cz;
          const u = x*c.c - z*c.s, v = x*c.s + z*c.c;
          if (Math.abs(u) > c.hw || Math.abs(v) > c.hd) continue;
          const y = c.ba + (c.bb - c.ba) * (.5 + v / (2 * c.hd));
          const k = j*(w+1)+i;
          if (y <= 1.6) {
            dist[k] = 0;
            if (c.h > .4) wall[k] = 1; // 線路と踏切の板は空き地ではないが、歩いて渡れる。
          }
          // 滑る坂と、その両端を一緒に下るスライダーのふちは除く。
          if (y >= .8 && y < 1.6 && !c.slide && !c.sl) low[k] = 1;
        }
      }
    }
    // 各行の最寄りの障害物までの距離を出し、縦方向の距離と合成して最大の内接円を探す。
    for (let j = 0; j <= d; j++) {
      const k = j * (w + 1);
      for (let i = 1; i <= w; i++) dist[k+i] = Math.min(dist[k+i], dist[k+i-1] + 1);
      for (let i = w - 1; i >= 0; i--) dist[k+i] = Math.min(dist[k+i], dist[k+i+1] + 1);
    }
    function gap(c,x,z) {
      const dx = x-c.cx, dz = z-c.cz;
      return Math.hypot(Math.max(0,Math.abs(dx*c.c-dz*c.s)-c.hw),Math.max(0,Math.abs(dx*c.s+dz*c.c)-c.hd));
    }
    // 体（半径0.5m）が入らない所は通路ではない。
    function roomToCrawl(x,z) {
      return !G.col.list.some(c => c.lo < .8 && c.k !== 2 && gap(c,x,z) < .5);
    }
    const clearance = new Float32Array(dist.length), crawls = [];
    let diameter = 0, center, landing = Infinity;
    for (let i = 0; i <= w; i++) for (let j = 0; j <= d; j++) {
      const x = i / 2 - 46, z = j / 2 - 14, r = Math.hypot(x + 16.5, z - 35);
      if (x >= 51 && z >= 59) continue;
      const k = j*(w+1)+i;
      if (low[k] && roomToCrawl(x,z)) crawls.push([x,z]);
      if (r < 6 && dist[k] === 0 && (z > 35 || Math.abs(x + 16.5) > 1.6)) landing = Math.min(landing, r);
      let min = dist[k] ** 2;
      for (let k = 1; k*k < min && j >= k && j+k <= d; k++) {
        min = Math.min(min, k*k + Math.min(dist[(j-k)*(w+1)+i], dist[(j+k)*(w+1)+i]) ** 2);
      }
      // 半径（マス数）× 0.5m × 2
      clearance[k] = Math.sqrt(min)*.5;
      if (r >= 6 && min > diameter ** 2) { diameter = Math.sqrt(min); center = [x,z]; }
    }
    // 直径2.5mの円が通るマスを広場からたどる。地区の辺で連続した出口は1つと数える。
    const bounds = {
      town:[24,-13,58,26], grove:[-31,13,4,62], books:[-31,64,12,100],
      studio:[14,69,50,100], site:[44,26,66,58],
    };
    const offsets = [];
    for (let i=-2; i<=2; i++) for (let j=-2; j<=2; j++) {
      if (Math.hypot(i,j)*.5 < 1.25) offsets.push(i+j*(w+1));
    }
    function entrances([x0,z0,x1,z1], start) {
      const id = (x,z) => (z+14)*2*(w+1)+(x+46)*2;
      const queue = [start], seen = new Set([id(...start)]);
      for (const [x,z] of queue) {
        for (const [u,v] of [[x+.5,z],[x-.5,z],[x,z+.5],[x,z-.5]]) {
          if (u<x0 || u>x1 || v<z0 || v>z1) continue;
          const k = id(u,v);
          if (seen.has(k) || offsets.some(a => wall[k+a])) continue;
          seen.add(k); queue.push([u,v]);
        }
      }
      const edge = [];
      for (let x=x0; x<x1; x+=.5) edge.push(id(x,z0));
      for (let z=z0; z<z1; z+=.5) edge.push(id(x1,z));
      for (let x=x1; x>x0; x-=.5) edge.push(id(x,z1));
      for (let z=z1; z>z0; z-=.5) edge.push(id(x0,z));
      return edge.filter((k,i) => seen.has(k) && !seen.has(edge.at(i-1))).length;
    }
    const floor = root.getObjectByName('floor'), areas = floor.userData.districts;
    // 図面の数字と、実際に描く各段の寸法を照合する。
    const T = G.THREE, matrix = new T.Matrix4(), size = new T.Vector3(), parts = [];
    floor.updateMatrixWorld(true);
    for (const mesh of floor.children) {
      if (!mesh.isInstancedMesh) continue;
      for (let i=0; i<mesh.count; i++) {
        mesh.getMatrixAt(i,matrix);
        matrix.premultiply(mesh.matrixWorld);
        const [x,y,z] = matrix.elements.slice(12,15);
        size.setFromMatrixScale(matrix);
        parts.push({ x,z,w:size.x,d:size.z,low:y-size.y/2,high:y+size.y/2 });
      }
    }
    const trees = areas.grove.items.filter(a => a[0]==='木').map(([,x,z,w,d,h,angle=0]) => {
      const [trunk,...leaves] = parts.filter(p => Math.hypot(p.x-x,p.z-z)<.001).sort((a,b) => a.low-b.low);
      const stem = G.col.list.find(c => c.cx===x && c.cz===z && c.lo===0);
      const yaw = angle*Math.PI/180, s = Math.sin(yaw), c = Math.cos(yaw);
      const u = trunk.w/2+.55, v = d/2-.1;
      const eye = new T.Vector3(x+c*u-s*v,1.2,z-s*u-c*v), forward = new T.Vector3(s,0,c);
      const ray = new T.Raycaster(eye,forward,0,2*v);
      const clear = !ray.intersectObjects(floor.children,false).length && G.col.segHit(eye,forward,2*v)===2*v;
      const shape = leaves.length===(h>6 ? 4 : 3) && trunk.w>=.6 && trunk.w<=1.201 &&
        trunk.w<=.45*leaves[0].w && leaves[0].low>=2 && Math.abs(leaves[0].w-w)<.01 &&
        Math.abs(leaves[0].d-d)<.01 && leaves.every((p,i) => !i || p.w<leaves[i-1].w && p.d<leaves[i-1].d);
      const cols = G.col.list.filter(b => b.cx===x && b.cz===z && b.lo>0);
      const solid = Math.abs(stem.hw*2-trunk.w)<.01 && Math.abs(stem.hd*2-trunk.d)<.01 &&
        Math.abs(stem.h-leaves[0].low)<.01 &&
        cols.length===leaves.length && leaves.every(p => cols.some(b => !!b.ledge===(h<=3.2) &&
          Math.abs(b.yaw-yaw)<.001 && Math.abs(b.lo-p.low)<.01 &&
          Math.abs(b.h-p.high)<.01 && Math.abs(b.hw*2-p.w)<.01 && Math.abs(b.hd*2-p.d)<.01));
      return { x,z,c,s,leaves,clear,shape,solid,height:leaves.at(-1).high };
    });
    // 広場と東の通り道から、正面に近い角度で小口の中央まで見通せるか。
    const fronts = [areas.books.plaza,[2,87]].map(([x,z]) => {
      const eye = new T.Vector3(x,1.2,z);
      return areas.books.items.some(([kind,u,v,w,,h,angle]) => {
        if (kind!=='山') return false;
        const yaw = angle*Math.PI/180, nx = Math.cos(yaw), nz = -Math.sin(yaw);
        const side = Math.sign((x-u)*nx+(z-v)*nz);
        const dir = new T.Vector3(u+side*nx*w/2,h/2,v+side*nz*w/2).sub(eye);
        const length = dir.length();
        dir.normalize();
        return Math.abs(dir.x*nx+dir.z*nz)>.9 && G.col.segHit(eye,dir,length)>=length-.2;
      });
    });
    // 幅1mの帯で、道幅の上限（5m）より広く離れた物は別の列。
    function rows(items) {
      const rows = [];
      for (const [,,z0] of items) {
        let end = -Infinity, row = [];
        const band = items.filter(a => a[2]>=z0 && a[2]<=z0+1).sort((a,b) => a[1]-b[1]);
        for (const [kind,x,z,w,d,,angle=0] of band) {
          const a = angle*Math.PI/180, r = (Math.abs(w*Math.cos(a))+Math.abs(d*Math.sin(a)))/2;
          if (x-r-end>5) row = [];
          row.push([kind,x,z]);
          if (row.length===4) rows.push(row);
          end = Math.max(end,x+r);
        }
      }
      return rows;
    }
    const districts = Object.entries(areas).map(([key, area]) => {
      const {name,plaza,items} = area, [x,z] = plaza;
      const counts = [0,0,0,0], missing = [];
      for (const [kind,u,v,width,depth,h,angle=0] of items) {
        const n = [[1.2,2],[2.4,3.2],[3.5,5],[6,9]].findIndex(([lo,hi]) => lo<=h && h<=hi);
        // ダンプの荷台は低いので運転席で測る。
        const offset = kind === 'ダンプ' ? depth*.3 : 0;
        const height = kind==='木' ? trees.find(t => t.x===u && t.z===v).height :
          G.col.groundAt(u+offset*Math.sin(angle*Math.PI/180),v+offset*Math.cos(angle*Math.PI/180),9);
        if (n < 0 || Math.abs(height-h) > .01) missing.push([kind,u,v,h,height]);
        else counts[n]++;
      }
      const guards = spawns.filter(e => Math.hypot(e.x-x,e.z-z)<4).map(e => e.name);
      // 入口と空き地は歩ける床で、広場は跳んだ頭（3.3m）が低い葉にも当たらない範囲で測る。
      const floorWidth = 2*clearance[(z+14)*2*(w+1)+(x+46)*2];
      let width = floorWidth;
      for (const c of G.col.list) if (c.k!==2 && c.lo>1.6 && c.lo<3.3) width = Math.min(width,2*gap(c,x,z));
      return { key, name, counts, missing, guards, width, floorWidth, rows:rows(items),
        entrances:entrances(bounds[key],plaza) };
    });
    const gate = root.getObjectByName('rug-door').getWorldPosition(new G.THREE.Vector3());
    const ramp = G.col.list.find(c => c.slide);
    const distance = Math.hypot(gate.x - ramp.cx, gate.z - ramp.z1);
    const fog = G.scene.fog;
    // タンスは折り返しの一番上（z=23）の奥を避け、天板の手前の縁を見る。
    const views = [['tower',-19.8,21.4,46], ['castle',16.2,14,53.6], ['dresser',71.85,26,31]].map(([name,x,y,z]) => {
      const p = new G.THREE.Vector3(-16.5, 3, 35), to = new G.THREE.Vector3(x,y,z);
      return [name, root.getObjectByName(name).visible, p.distanceTo(to), G.enemy.sees(p, to)];
    });
    return { districts, trees, fronts, respawns, crawls, diameter, center, landing: landing >= 6, distance, views, far: fog.far,
      signs: ['gate-key','exit-crown'].every(name => root.getObjectByName(name).children[0].material.fog === false) };
  });
  // ベッドの下は 2026-12-28 に立って入る部屋にした（docs/next.md の A4）
  const doors = [[-10,2],[26.25,47.25]];
  ok(survey.crawls.length===13 && survey.crawls.every(([x,z]) =>
    doors.some(([u,v]) => Math.abs(x-u)<=.5 && Math.abs(z-v)<=.5)),
    '床でほふくになるのは机・城の入口だけ',survey.crawls);
  ok(survey.districts.length === 5, '地区は5つ');
  const bad = survey.trees.filter(t => !t.clear || !t.shape || !t.solid);
  ok(survey.trees.length===18 && !bad.length, '幹は葉幅の45%以下・葉の下は2m以上・目線1.2mで幹の横を見通せる・全段が見た目と同じ当たり', bad);
  const buried = await page.evaluate(trees => {
    const failures = [];
    for (const {x,z,c,s,leaves,height} of trees) {
      for (const start of [leaves[0].low,height]) {
        const P = __start(x,z,start,true);
        PenGame.enemy.clear();
        __step(90);
        const dx = P.pos.x-x, dz = P.pos.z-z, y = P.pos.y;
        const inside = leaves.some(p => y<p.high-.001 && y+1.6>p.low+.001 &&
          Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-p.w/2),Math.max(0,Math.abs(dx*s+dz*c)-p.d/2))<.499);
        if (!P.ground || inside || (start===height && Math.abs(y-height)>.001))
          failures.push({x,z,start,at:P.pos.toArray()});
      }
    }
    return failures;
  }, survey.trees);
  ok(!buried.length, '18本の幹と一番上の葉から着地し、足から頭まで葉に埋まらない', buried);
  ok(survey.fronts.every(Boolean), '広場と通り道から伏せた本の三角の面が正面に見える', survey.fronts);
  ok(survey.districts.every(a => !a.rows.length), '全地区で同じz（±0.5m）に4個以上連ならない', survey.districts.flatMap(a => a.rows));
  ok(survey.respawns === 0, '広場の敵を倒しても補充されない', survey.respawns);
  for (const area of survey.districts) {
    const total = area.counts.reduce((a,b)=>a+b);
    ok(!area.missing.length && area.counts.slice(0,3).every(n => n/total>=.25 && n/total<=.4) &&
      area.counts[3]>=1 && area.counts[3]<=2 && area.guards.length && area.width>=8 && area.width<=12 &&
      area.entrances>=3, '小・中・大・目印の数と、広場の敵・直径・入口', area);
  }
  ok(survey.districts.filter(a => a.key==='books' || a.key==='studio').every(a => a.entrances>=5),
    '並びを変えた本の山と工場は6b2と同じ5つ以上の入口');
  ok(survey.diameter <= 15 && survey.landing, '空き地の最大直径15m以内・坂の下の半径6mは空ける', [survey.diameter,survey.center,survey.landing]);
  ok(survey.distance >= 80 && survey.signs, '定規の下から門まで80m以上・鍵と王冠は霧の外', survey.distance);
  ok(survey.views.every(([,visible,d,seen]) => visible && d < survey.far && seen), '塔・城・タンスが見える', survey.views);

  const walks = await page.evaluate(() => {
    // 戦闘を省き、定規の着地点から各広場へ別々に歩く。途中でジャンプは使わない。
    const north = [[-10,32],[1.4,32],[1.4,27.6],[14,27.6]];
    const forest = [[-16,44],[-15,46],[-13.5,50]];
    const books = [...forest,[-13.5,66],[-12.75,68],[-12.75,76],[-6,76]];
    const paths = {
      town:[...north,[30,27.6],[43.6,24.5],[43.6,9.5]],
      grove:forest,
      books,
      studio:[...books,[-6,81],[-2,86],[12.5,86],[12.5,79],[30,79]],
      site:[...north,[43.6,27.6],[45.5,27],[45.5,32.5],[55,32.5]],
    };
    return Object.entries(paths).map(([key,path]) => {
      const G = PenGame, P = __start(-16.5,35), t = __dbg.clock;
      const { name,plaza } = G.solo.root.getObjectByName('floor').userData.districts[key];
      G.enemy.clear();
      for (const [x,z] of [...path,plaza]) __walk(x,z);
      return [name,+(__dbg.clock-t).toFixed(2),P.pos.y,Math.hypot(P.pos.x-plaza[0],P.pos.z-plaza[1])];
    });
  });
  ok(walks.length === 5 && walks.every(([,t,y,d]) => t>0 && !y && d<.1), '着地から5つの広場へ歩いた秒数', walks);

  const jumps = await page.evaluate(() => {
    const G = PenGame;
    // 床から縁をつかみ、同じ地区の次の台に跳び移る。
    const upper = [[26.4,21,7.6,3.2,20,18],[-11,18,3.5,3,-4.5],[-17.7,70.5,5,4,-9],
      [19,76,5,1.6,27],[49,29,4,4,56]].map(([x,z,w,d,to,tz]) => {
      const dir = x<0 ? 1 : -1;
      const P = __start(x,z-dir*(d/2+1.5));
      G.enemy.clear();
      let climb = false;
      for (let i = 0; i < 85; i++) {
        __step(1,0,dir,i===0);
        if (P.clb) climb = true;
        if (climb && !P.clb) break;
      }
      const first = P.pos.y;
      if (!climb) return [x,false,first];
      const side = Math.sign(to-x);
      __walk(x+side*(w/2-.45),tz ? z-1 : z);
      // 葉の段を下りたときは、足が着いてから次の木へ跳ぶ。
      for (let i=0; i<16 && !P.ground; i++) __step(1);
      const dx = tz ? -.88 : 1, dz = tz ? -.47 : 0;
      __step(1,dx,dz,true); __step(47,dx,dz);
      const landed = tz ? Math.abs(P.pos.x-to)<2.5 && Math.abs(P.pos.z-tz)<2 && P.pos.y===3.1 : P.pos.x>=to-w/2;
      return [x,climb,first,landed && P.ground,P.pos.y];
    });
    // 幹の横（葉の真下）を歩く。跳ぶと下の葉が天井になる。
    const passes = [[-12,43,false],[-8,36,false],[-8,36,true]].map(([x,z,jump]) => {
      const P = __start(x-2.5,z-1.2);
      G.enemy.clear();
      let high = 0, crawl = false;
      for (let i=0; i<50; i++) {
        __step(1,1,0,jump && i===3);
        high = Math.max(high,P.pos.y);
        if (P.crawl) crawl = true;
      }
      return { x,jump,high,crawl,travel:P.pos.x-x+2.5 };
    });
    // 目の前の仕切りに歩いて押し続けてから、2回ジャンプする。
    function push(P,dx,dz,limit) {
      const {x,z} = P.pos;
      let far = 0, climb = false, high = 0;
      for (let i=0; i<180; i++) {
        __step(1,dx,dz,i===60 || i===120);
        far = Math.max(far,(P.pos.x-x)*dx+(P.pos.z-z)*dz);
        high = Math.max(high,P.pos.y);
        if (P.clb) climb = true;
      }
      return {far,climb,limit,high};
    }
    const P = __start(-12,36);
    G.enemy.clear();
    const trunk = push(P,1,0,3.1);
    const books = G.solo.root.getObjectByName('floor').userData.districts.books.items.filter(a => a[0]==='山');
    const barriers = [];
    for (const [,x,z,w,d,h,angle=0] of books) {
      const yaw = angle*Math.PI/180;
      for (const side of [-1,1]) {
        const dx = side*Math.sin(yaw), dz = side*Math.cos(yaw), limit = d/2+2;
        const Q = __start(x-limit*dx,z-limit*dz,0,true);
        G.enemy.clear();
        // 本のすぐ脇に別の本がある面でも、その坂だけで止まることを確かめる。
        for (const c of G.col.list.slice()) {
          if (c.k===0 && c.x0<x+6 && c.x1>x-6 && c.z0<z+6 && c.z1>z-6) G.col.remove(c);
        }
        const ramp = G.col.list.find(c => c.k===1 && Math.hypot(c.cx-x+dx*d/4,c.cz-z+dz*d/4)<.01);
        const steep = ramp && !ramp.ledge && Math.abs(ramp.h-h)<.01 && h>=.8*w && h<=w && h>=.8*d &&
          Math.atan2(Math.abs(ramp.tb-ramp.ta),2*ramp.hd)>=50*Math.PI/180;
        barriers.push({x,z,side,steep,...push(Q,dx,dz,limit)});
      }
    }
    return { upper,passes,trunk,barriers };
  });
  ok(jumps.upper.every(([,up,h,land,y]) => up && h>=2.4 && land && y>=2.4), '5地区でよじ登って隣の台へ跳べる', jumps.upper);
  ok(jumps.passes.every(p => !p.crawl && p.travel>5 && (p.jump ? p.high>0 && p.high<=.801 : !p.high)),
    '葉の下を立って歩ける・大木の下で跳ぶと葉の下で頭が止まる', jumps.passes);
  ok(!jumps.trunk.climb && Math.abs(jumps.trunk.far-2.99)<.02, '大木の幹は跳んでも越えられない', jumps.trunk);
  const failed = jumps.barriers.filter(b => !b.steep || b.far<1.5 || b.high<1.5 || b.climb || b.far>=b.limit);
  ok(jumps.barriers.length===12 && !failed.length, '伏せた本は6冊・高さは幅の8割以上・両面50度以上で跳んでもよじ登っても越えられない', failed);

  for (const [name, spawn, from, to] of [
    ['top', [22, 43, 6]],
    ['desk', [16, 9, 12, true], [13, 21, 8], [14, 6, 61]],
    ['floor', [-16.5, 35], [-16.5, 4.5, 28], [-8, 3.6, 54]],
    ['tower', [-18, 36], [2, 6, 28], [-37, 17, 54]],
    ['arena', [49, 86], [31, 20, 95], [70, 4, 80]],
    ['castle', [21.3, 48.4, 11.4], [5, 24, 66], [26, 9, 43]],
    ['key', [-39, 50, 30], [-43, 36, 40], [9, 8, 45]],
    ['d1',[42,12],[40,3.45,17],[45,2.3,5]],
    ['d2',[-14,48],[-19,3.45,45],[-7,2.35,49]],
    ['d3',[-3,83],[2,3.45,87],[-9,2.6,80]],
    ['d4',[35,83],[40,3.45,82.8],[26,2,85]],
    ['d5',[54.5,45],[55,3.45,50.8],[55,2.1,37]],
  ]) {
    const result = await page.evaluate(({name,spawn,from,to}) => {
      const G = PenGame, { THREE, renderer, scene } = G;
      // 高い場所の負荷も、床に降りて敵が出た後の状態で測る。
      if (name === 'key' || name === 'castle') {
        const P = __start(-16.5,35);
        P.pos.set(spawn[0],spawn[2],spawn[1]);
      } else __start(...spawn);
      const district = /^d[1-5]$/.test(name);
      if (district) {
        const a = Math.atan2(to[0]-from[0],to[2]-from[2]);
        __step(6,Math.sin(a),Math.cos(a));
      }
      __step(1); __step(2); __dbg.camTick(2); __dbg.fx(2);
      const { width, height } = renderer.domElement, fog = scene.fog, top = name === 'top';
      const camera = top ? new THREE.OrthographicCamera(-70,70,59,-59,.1,180) :
        new THREE.PerspectiveCamera(59,2,.1,220);
      if (top) {
        camera.position.set(22, 70, 43); camera.up.set(0, 0, -1); camera.lookAt(22, 0, 43);
        scene.fog = null;
      } else {
        camera.position.set(...from); camera.lookAt(...to);
      }
      renderer.setSize(1400, top ? 1180 : 700, false);
      const info = renderer.info;
      info.autoReset = false; info.reset(); renderer.render(scene, camera); info.autoReset = true;
      const { calls, triangles } = info.render, image = renderer.domElement.toDataURL();
      let eye;
      if (district) {
        const [x,z] = Object.values(G.solo.root.getObjectByName('floor').userData.districts)[+name[1]-1].plaza;
        camera.position.set(x,1.4,z); camera.lookAt(...to);
        info.autoReset = false; info.reset(); renderer.render(scene,camera); info.autoReset = true;
        eye = [info.render.calls,info.render.triangles];
      }
      renderer.setSize(width, height, false); scene.fog = fog;
      return { name, calls, triangles, image, eye };
    }, {name, spawn, from, to});
    fs.writeFileSync(__dirname + '/out/solo-map-' + name + '.png', Buffer.from(result.image.split(',')[1], 'base64'));
    delete result.image;
    if (result.eye) ok(result.eye[0]>0 && result.eye[0]<=450 && result.eye[1]>0 && result.eye[1]<=150000,
      name+' 広場の目の高さでの描画', result.eye);
    ok(result.calls > 0 && result.calls <= 450 && result.triangles > 0 && result.triangles <= (from ? 150000 : 160000), '影込みの描画', result);   // 真上からの全景は、ゲームにないカメラなので少しゆるい
  }

  const walls = await page.evaluate(() => {
    const samples = [];
    for (const [x,z,dx,dz,y] of [[48,86,1,0,0],[50.2,63,1,0,0],[50,97,1,0,0],[62,57,0,1,0],
      [85,57,0,1,0],[78,52,0,1,26],[69,52,0,1,24]]) {
      const P = __start(x,z,y);
      PenGame.enemy.clear();
      __step(90,dx,dz); __step(100,dx,dz,true);
      samples.push([P.pos.x,P.pos.z,PenGame.solo.root.getObjectByName('rug-door').visible]);
    }
    return samples;
  });
  ok(walls.every(([x,z,locked]) => locked && (x < 51 || z < 59)), '外から門・壁・タンスを越えて扉に行けない', walls);
  const crossings = await page.evaluate(() => {
    const G = PenGame;
    return [[0,46,1,0],[46,46,-1,0],[23,71,0,-1],[46,9,-1,0]].map(([x,z,dx,dz]) => {
      const P = __start(x,z);
      G.enemy.clear();
      if (x===46 && z===46) __step(300); // 先頭が近い東だけ、開くまで待つ
      __dbg.step(80,{move:{x:dx,z:dz}},true);
      return (P.pos.x-x)*dx + (P.pos.z-z)*dz;
    });
  });
  ok(crossings.every(d => d > 7), '西・東・南・街の開いた踏切を歩いて渡れる', crossings);

  await page.evaluate(require('./solo-climb.js'));
  const climb = await page.evaluate(() => {
    __start(7.5,46);
    PenGame.enemy.clear();
    const castle = __castle();
    const Q = __start(66,45);
    PenGame.enemy.clear();
    __dresser();
    return [...castle,Q.pos.y];
  });
  ok(climb.join() === '6,11.4,19,26', '城壁→見晴らし台→塔、引き出し→天板', climb);

  await page.evaluate(require('./tower-bot.js')); await page.evaluate(require('./solo-tower.js'));
  await page.setViewportSize({ width: 667, height: 375 });
  const route = await page.evaluate(() => {
    const G = PenGame, P = __start(-16.5,35);
    G.enemy.clear();
    for (const [x,z] of [[-21,35],[-26,29],[-34.1,28]]) __walk(x,z);
    // 塔：3つの区間 → 屋上の番人 → かご → 鍵（ロボット。tower-bot.js）
    const t0 = G.clock, c = __climb(), levels = Object.values(c.log).map(v => v[1]), climb = +(G.clock-t0).toFixed(1), fight = __guardFight(c), top = G.solo.top;
    const b = document.querySelector('#solo-key')?.getBoundingClientRect();
    const badge = !!b && b.width > 0 && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight;
    // 帰りはスライダーで床へ
    for (const [x,z] of [[-39,61],[-30,64],[-24.4,65],[-24.4,70],[-23.5,72]]) __walk(x,z);
    for (let i=0; i<160 && !P.sld; i++) __step(1,0,1);
    let slide = !!P.sld;
    for (let i=0; i<950 && (P.sld || P.pos.y>.02); i++) __step(1);
    __step(35,0,1);
    const floor = P.pos.toArray();
    // 門の前で待っても戦闘にはならない。
    for (const [x,z] of [[-7.5,91],[-7.5,86.5],[12.5,86],
      [12.5,79],[30,79],[31,85],[42,86],[50.4,86]]) __walk(x,z);
    const door = G.solo.root.getObjectByName('rug-door');
    __step(65);
    const locked = door.visible && !door.position.y && G.solo.top==='かぎが たりない 1/3';
    const path = [[50.55,55],[57.95,55],[57.95,46],[65.8,46]];
    for (const point of path) __walk(...point);
    __dresser();
    const both = document.querySelector('#solo-key').textContent;
    for (const point of [[73.4,26.4],[70,26.4],[70,38],[70,28],[70,38],[70,28],[70,38],[67.6,34],[65.8,38],...path.slice(0,4).reverse(),[50.4,86]]) __walk(...point);
    // 城へ。帰りは見晴らし台の落とし口から中庭へ下りて、南の門から出る。
    for (const point of [[42,86],[31,85],[30,79],[23,79],[23,71],[23,57],[23,53],[17.6,52.6]]) __walk(...point);
    __castle();
    const all = document.querySelector('#solo-key').textContent;
    for (const point of [[37.6,35.5],[37.6,32.3],[31.3,32.3],[31.3,39.6],[21,45.1],[17.5,45.1],[17.6,52.6],[23,53],[23,57],[23,71],[23,79],[30,79],[31,85],[42,86],[50.4,86]]) __walk(...point);
    __step(22);
    const moving = door.visible && door.position.y < 0;
    __step(80);
    const open = !door.visible && !G.cine.active && !document.querySelector('#solo-key');
    for (let i = 0; i < 200 && !G.cine.active; i++) __step(1,.95,-.3);
    const intro = G.cine.active;
    if (intro) document.querySelector('#cine-skip').click();
    return { levels,climb,fight,top,badge,slide,floor,locked,both,all,moving,open,intro,boss:G.boss.enemy?.name };
  });
  ok(route.levels.join() === '10.2,13.6,22,22,30,30' && route.badge &&
    route.top === 'かぎ 1/3' && route.slide && route.floor[1] === 0, '床から塔の鍵まで（登り・番人の秒数）と、帰りのスライダー', route);
  ok(route.locked && route.both==='2/3' && route.all==='3/3' && route.moving && route.open && route.intro && route.boss === 'おもちゃ箱キング',
    '塔の鍵だけでは閉まっている。タンスと城の鍵も集めて門へ歩き、紹介ムービーからボス戦へ');
}).catch(err => { console.error(err); process.exitCode = 1; });
