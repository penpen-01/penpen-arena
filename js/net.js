/* =========================================================
   通信部分（Firebase Realtime Database）
   対人戦を選んだときだけ Firebase を読み込む。CPU戦は通信なしで遊べる。
   URLの末尾に ?mock を付けると、本物の Firebase の代わりに
   tools/fake-firebase.js（同じブラウザのタブ同士だけでつながる疑似サーバー）を使う。
   ========================================================= */

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyB9wjiMasHfPxANHueiI0EAR7kBHBB56iQ",
  authDomain: "penpen-arena.firebaseapp.com",
  databaseURL: "https://penpen-arena-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "penpen-arena",
  storageBucket: "penpen-arena.firebasestorage.app",
  messagingSenderId: "892993503073",
  appId: "1:892993503073:web:fad1242c3467617b3a0f20"
};

function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = src; s.onload = res; s.onerror = () => rej(new Error("読み込み失敗：" + src));
    document.head.appendChild(s);
  });
}

const Net = {
  uid: null, db: null, offset: 0,
  mock: /[?&]mock\b/.test(location.search),
  async init() {
    if (this.uid) return this.uid;
    if (this.mock) {
      if (!window.firebase) await loadScript("tools/fake-firebase.js");
    } else {
      // 1つずつ、まだ読めていないものだけ読む（途中で失敗しても、次に押したとき読み直せるように）
      if (!window.firebase) await loadScript("vendor/firebase-app-compat.js");
      if (!firebase.auth) await loadScript("vendor/firebase-auth-compat.js");
      if (!firebase.database) await loadScript("vendor/firebase-database-compat.js");
    }
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    const auth = firebase.auth();
    if (!auth.currentUser) await auth.signInAnonymously();
    this.db = firebase.database();
    // サーバーの時計とのズレ。試合開始の時刻をそろえるのに使う
    this.db.ref(".info/serverTimeOffset").on("value", s => { this.offset = s.val() || 0; });
    this.uid = auth.currentUser.uid;
    return this.uid;
  },
  now() { return Date.now() + this.offset; },
  ref(p) { return this.db.ref(p); },
  async get(p) { const s = await this.ref(p).once("value"); return s.exists() ? s.val() : null; },
  set(p, v) { return this.ref(p).set(v); },
  update(p, v) { return this.ref(p).update(v); },
  remove(p) { return this.ref(p).remove(); },
  push(p, v) { return this.ref(p).push(v); },
  // 書き込まずに「今より後」を表す並び順のキーだけ作る（これ以降のイベントだけ受け取るのに使う）
  newKey(p) { return this.ref(p).push().key; },
  // サーバーの今の値を見てから書く。fn が undefined を返したら書かない
  async tx(p, fn) { const r = await this.ref(p).transaction(fn, undefined, false); return r.committed; },
  on(p, cb) {
    const r = this.ref(p), f = s => cb(s.exists() ? s.val() : null);
    r.on("value", f);
    return () => r.off("value", f);
  },
  onChildren(p, h) {
    const r = this.ref(p);
    const a = s => h.add(s.key, s.val()), c = s => h.change(s.key, s.val()), d = s => h.remove(s.key);
    r.on("child_added", a); r.on("child_changed", c); r.on("child_removed", d);
    return () => { r.off("child_added", a); r.off("child_changed", c); r.off("child_removed", d); };
  },
  onAddedAfter(p, key, cb) {
    const q = this.ref(p).orderByKey().startAt(key), f = s => cb(s.key, s.val());
    q.on("child_added", f);
    return () => q.off("child_added", f);
  },
  dropOnDisconnect(p) { return this.ref(p).onDisconnect().remove(); },
  cancelDisconnect(p) { return this.ref(p).onDisconnect().cancel(); },
};
