// 1人用（ダンジョン）。GPT（Codex）が作るファイル（2026-12-18 作者が決めた。企画書「6. モード」の「1人用モードとGPTの分担」）
// 仕様は docs/solo.md。使えるのは js/game.js の「1人用の接続口」（window.PenGame）だけ。game.js はさわらない（足りない窓口は docs/solo-requests.md へ）
// game.js は game-data.json を読んでから始まるので、PenGame ができる（penpen-ready）のを待ってから始める
(function () {
  'use strict';
  function init(G) {
    // ここに1人用を作る。何も登録しなければ、ホームの「ひとりで」は今までどおり「準備中」のまま
    // 例：G.solo.register({ card(el) { ... ボタンを作り、押したら G.solo.start({ build, spawn, update }) ... } });
  }
  if (window.PenGame) init(window.PenGame);
  else addEventListener('penpen-ready', function () { init(window.PenGame); }, { once: true });
})();
