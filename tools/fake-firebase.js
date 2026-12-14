/* =========================================================
   テスト用の疑似 Firebase（index.html?mock で使われる）
   同じブラウザで開いたタブ同士だけが BroadcastChannel でつながる。
   本物の Firebase を使わずに、通信対戦の流れを2つのタブで確かめるためのもの。
   使っている機能だけを、本物（compat 版）と同じ呼び方で用意してある。
   ========================================================= */
(function () {
  const ch = new BroadcastChannel("penpen-fake-firebase");
  let tree = {}, synced = false;
  const listeners = new Set();
  const dropOps = [];
  const split = p => p.split("/").filter(Boolean);
  const clone = v => v == null ? null : JSON.parse(JSON.stringify(v));
  const SV = { ".sv": "timestamp" };
  function resolveSV(v) {
    if (v && typeof v === "object") {
      if (v[".sv"] === "timestamp") return Date.now();
      const o = Array.isArray(v) ? [] : {};
      for (const k in v) o[k] = resolveSV(v[k]);
      return o;
    }
    return v;
  }
  function getAt(path) {
    if (path === ".info/serverTimeOffset") return 0;
    let n = tree;
    for (const k of split(path)) { if (n == null || typeof n !== "object") return null; n = n[k]; }
    return n === undefined ? null : n;
  }
  function prune(n) {
    if (!n || typeof n !== "object") return n;
    for (const k of Object.keys(n)) {
      n[k] = prune(n[k]);
      if (n[k] == null || (typeof n[k] === "object" && !Object.keys(n[k]).length)) delete n[k];
    }
    return n;
  }
  function setAt(path, v) {
    const ks = split(path);
    if (!ks.length) { tree = clone(v) || {}; return; }
    let n = tree;
    for (let i = 0; i < ks.length - 1; i++) { if (n[ks[i]] == null || typeof n[ks[i]] !== "object") n[ks[i]] = {}; n = n[ks[i]]; }
    if (v == null) delete n[ks[ks.length - 1]]; else n[ks[ks.length - 1]] = clone(v);
    prune(tree);
  }
  function apply(op) {
    if (op.t === "set") setAt(op.p, op.v);
    else for (const k in op.v) setAt(op.p + "/" + k, op.v[k]);
    notify();
  }
  function local(op) { op.v = resolveSV(op.v); apply(op); ch.postMessage({ op }); }
  ch.onmessage = e => {
    const d = e.data;
    if (d.op) apply(d.op);
    else if (d.hello) { if (synced || Object.keys(tree).length) ch.postMessage({ sync: tree }); }
    else if (d.sync && !synced) { tree = d.sync; synced = true; doneSync(); notify(); }
  };
  // 他のタブから今のデータを受け取るまで（最大0.3秒）読み込みを待たせる
  let doneSync; const ready = new Promise(r => { doneSync = r; });
  ch.postMessage({ hello: 1 });
  setTimeout(() => { synced = true; doneSync(); }, 300);

  const snap = (path, key) => ({ key: key !== undefined ? key : split(path).pop() || null, val: () => clone(getAt(path)), exists: () => getAt(path) != null });
  function childMap(path, after) {
    const v = getAt(path), m = new Map();
    if (v && typeof v === "object") for (const k of Object.keys(v).sort()) if (after == null || k >= after) m.set(k, JSON.stringify(v[k]));
    return m;
  }
  function fire(l, initial) {
    if (l.type === "value") {
      const cur = JSON.stringify(getAt(l.path));
      if (initial || cur !== l.last) { l.last = cur; l.cb(snap(l.path)); }
      return;
    }
    const now = childMap(l.path, l.after), before = l.last || new Map();
    l.last = now;
    if (l.type === "child_added") for (const [k] of now) if (!before.has(k)) l.cb(snap(l.path + "/" + k, k));
    if (l.type === "child_changed") for (const [k, v] of now) if (before.has(k) && before.get(k) !== v) l.cb(snap(l.path + "/" + k, k));
    if (l.type === "child_removed") for (const [k] of before) if (!now.has(k)) l.cb(snap(l.path + "/" + k, k));
  }
  function notify() { for (const l of [...listeners]) fire(l, false); }

  let seq = 0;
  const genKey = () => Date.now().toString(36).padStart(9, "0") + (seq++ % 1296).toString(36).padStart(2, "0") + Math.random().toString(36).slice(2, 6);

  class Ref {
    constructor(path) { this.path = split(path).join("/"); this.key = split(path).pop() || null; }
    child(p) { return new Ref(this.path + "/" + p); }
    set(v) { local({ t: "set", p: this.path, v }); return Promise.resolve(); }
    update(v) { local({ t: "update", p: this.path, v }); return Promise.resolve(); }
    remove() { return this.set(null); }
    push(v) { const r = new Ref(this.path + "/" + genKey()); if (v !== undefined) r.set(v); return r; }
    async transaction(fn) {
      await ready;
      const nv = fn(clone(getAt(this.path)));
      if (nv === undefined) return { committed: false, snapshot: snap(this.path) };
      this.set(nv);
      return { committed: true, snapshot: snap(this.path) };
    }
    async once() { await ready; return snap(this.path); }
    _on(type, cb, after) {
      const l = { path: this.path, type, cb, after, last: type === "value" ? undefined : new Map() };
      listeners.add(l);
      setTimeout(() => { if (listeners.has(l)) fire(l, true); }, 0);
    }
    on(type, cb) { this._on(type, cb); return cb; }
    off(type, cb) { for (const l of listeners) if (l.path === this.path && l.type === type && l.cb === cb) listeners.delete(l); }
    orderByKey() {
      return { startAt: k => ({ on: (type, cb) => { this._on(type, cb, k); return cb; }, off: (type, cb) => this.off(type, cb) }) };
    }
    onDisconnect() {
      const p = this.path;
      return {
        remove() { dropOps.push(p); return Promise.resolve(); },
        cancel() { for (let i = dropOps.length - 1; i >= 0; i--) if (dropOps[i] === p) dropOps.splice(i, 1); return Promise.resolve(); }
      };
    }
  }
  addEventListener("pagehide", () => { for (const p of dropOps) local({ t: "set", p, v: null }); });

  const auth = { currentUser: null, signInAnonymously() { this.currentUser = { uid: "u" + Math.random().toString(36).slice(2, 10) }; return Promise.resolve(); } };
  const db = { ref: p => new Ref(p || "") };
  window.firebase = {
    apps: [],
    initializeApp() { this.apps.push({}); },
    auth: () => auth,
    database: Object.assign(() => db, { ServerValue: { TIMESTAMP: SV } }),
  };
})();
