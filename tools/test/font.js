// 本物の文字（Google Fonts の M PLUS Rounded 1c）はテストの環境から取れない。
// 取れないと、カタカナの幅がせまい文字（IPA Pゴシック）で表示され、本物のスマホより文字が短く見える（はみ出しや「…」の切れを見のがす）。
// そこで、同じ名前の文字として、1文字の幅が本物と同じ IPAゴシック（等幅）を使わせる
const CSS = '@font-face{font-family:"M PLUS Rounded 1c";src:local("IPAGothic");font-weight:100 900}';
module.exports = async t => {
  await t.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: CSS }));
  await t.route(/fonts\.gstatic\.com/, r => r.abort());
};
