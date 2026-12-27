# みはりの たいちょう（たいこ隊の隊長）の監修シート（taicho.js から呼ぶ）
import os
from PIL import Image, ImageDraw, ImageFont
O = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'taicho-')
F = lambda s: ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', s)
W, P, INK, BG = 2400, 24, (40, 34, 52), (244, 239, 226)
im = Image.new('RGB', (W, 3030), BG); d = ImageDraw.Draw(im)
def cell(n, x, y, w, h, label, note=''):
    t = Image.open(O + n + '.png').convert('RGB'); k = max(w / t.width, h / t.height); t = t.resize((round(t.width * k), round(t.height * k)), Image.LANCZOS)
    a, b = (t.width - w) // 2, (t.height - h) // 2; im.paste(t.crop((a, b, a + w, b + h)), (x, y)); d.rectangle((x, y, x + w - 1, y + h - 1), outline=INK, width=3)
    d.text((x + 4, y + h + 10), label, fill=INK, font=F(32), stroke_width=1, stroke_fill=INK)
    if note: d.text((x + 4, y + h + 50), note, fill=(96, 84, 100), font=F(25))
d.text((P, 22), '城の番人「みはりの たいちょう」 体から作り直した案（ゲームの中の3D）', fill=INK, font=F(52), stroke_width=1, stroke_fill=INK)
w = (W - P * 6) // 5; y = 110
for i, (n, l) in enumerate([('front', '正面'), ('q3', 'ななめ前'), ('side', '横'), ('q2', 'ななめうしろ'), ('back', 'うしろ')]): cell(n, P + i * (w + P), y, w, 560, l)
y = 740
for i, (n, l, t) in enumerate([('face', '顔', '城の塔の形の帽子・左目に望遠鏡'), ('up', '①ふりかぶる', '両手のばちを上げる'), ('hit', '①おなかを打つ', '床に衝撃が広がる'), ('roll', '②たいこ ころがり', '頭・手・足を引っこめて突進'), ('dizzy', '目を回す', 'ふちにぶつかったとき')]): cell(n, P + i * (w + P), y, w, 560, l, t)
y = 1420; cell('size', P, y, W - P * 2, 700, '大きさくらべ：ペンペン・新しい隊長（帽子まで 約3.7m）・今の隊長・ダンボール大将')
y = 2200; cell('game', P, y, 1560, 721, '試合の画面（城の見晴らし台）')
x = P * 2 + 1560; d.text((x, y), 'ねらい', fill=INK, font=F(38), stroke_width=1, stroke_fill=INK)
for i, t in enumerate(['・体そのものが大きい たいこ。', '　ゼンマイの体は使っていない', '・城の帽子と望遠鏡で、', '　「城の見はり」と分かる', '・攻撃は3つだけ。体を見れば', '　何をするか分かる', '　①おなかを打つ → 近くに衝撃', '　②転がって突進 → よけて', '　　ふちにぶつけると目を回す', '　③体力が半分で たいこを', '　　鳴らして、なかまを2人よぶ']): d.text((x, y + 66 + i * 50), t, fill=INK, font=F(34))
im.save(O + 'sheet.png'); im.resize((1600, 3030 * 1600 // W), Image.LANCZOS).save(O + 'small.png')
