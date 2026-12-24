// 本物の文字（Google Fonts の M PLUS Rounded 1c）はテストの環境から取れない。
// 取れないと、カタカナの幅がせまい文字（IPA Pゴシック）で表示され、本物のスマホより文字が短く見える（はみ出しや「…」の切れを見のがす）。
// そこで、同じ名前の文字として、1文字の幅が本物と同じ IPAゴシック（等幅）を使わせる
const CSS = '@font-face{font-family:"M PLUS Rounded 1c";src:local("IPAGothic");font-weight:100 900}';
// REALFONT=1：見せる画像用。本物の文字を Google Fonts から取る（.cache/fonts に置いて使い回す）
const real = t => t.route(/fonts\.(googleapis|gstatic)\.com/, async r => {
  const fs = require('fs'), D = __dirname + '/.cache/fonts/', u = r.request().url(), f = D + require('crypto').createHash('md5').update(u).digest('hex');
  fs.mkdirSync(D, { recursive: true });
  if (!fs.existsSync(f)) await new Promise(ok => require('child_process').execFile('curl', ['-sf', '-m', '25', '-A', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36', '-o', f, u], ok));
  if (!fs.existsSync(f)) { console.log('font NG', u.slice(0, 80)); return r.abort(); }
  r.fulfill({ contentType: /googleapis/.test(u) ? 'text/css' : 'font/woff2', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
});
module.exports = async t => {
  if (process.env.REALFONT) return real(t);
  await t.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: CSS }));
  await t.route(/fonts\.gstatic\.com/, r => r.abort());
};
