# けしごむ砲兵長の監修シート（hocho.js から呼ぶ）
import os
from PIL import Image, ImageDraw, ImageFont
O = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'hocho-')
F = lambda s: ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', s)
W, P, INK, BG = 2400, 24, (40, 34, 52), (244, 239, 226)
im = Image.new('RGB', (W, 3030), BG); d = ImageDraw.Draw(im)
def cell(n, x, y, w, h, label, note=''):
    t = Image.open(O + n + '.png').convert('RGB'); k = max(w / t.width, h / t.height); t = t.resize((round(t.width * k), round(t.height * k)), Image.LANCZOS)
    a, b = (t.width - w) // 2, (t.height - h) // 2; im.paste(t.crop((a, b, a + w, b + h)), (x, y)); d.rectangle((x, y, x + w - 1, y + h - 1), outline=INK, width=3)
    d.text((x + 4, y + h + 10), label, fill=INK, font=F(32), stroke_width=1, stroke_fill=INK)
    if note: d.text((x + 4, y + h + 50), note, fill=(96, 84, 100), font=F(25))
d.text((P, 22), '塔の番人「けしごむ砲兵長」 形の案（ゲームの中の3D）', fill=INK, font=F(52), stroke_width=1, stroke_fill=INK)
w = (W - P * 6) // 5; y = 110
for i, (n, l) in enumerate([('front', '正面'), ('q3', 'ななめ前'), ('side', '横'), ('q2', 'ななめうしろ'), ('back', 'うしろ')]): cell(n, P + i * (w + P), y, w, 560, l)
y = 740; w2 = (W - P * 8) // 7
for i, (n, l, t) in enumerate([('face', '顔', '消しかすの ひげ'), ('load', '①つめる', '玉が あみから びんへ'), ('aim', '①ねらう', '赤い帯が のびる'), ('fire', '①うつ', '打ち返せる'), ('stomp', '②どすん', '近づかれたとき'), ('spill', '③ばらまく', '体力が半分から'), ('dizzy', '目を回す', '打ち返した玉が当たる')]): cell(n, P + i * (w2 + P), y, w2, 560, l, t)
y = 1420; cell('size', P, y, W - P * 2, 700, '大きさくらべ：ペンペン・砲兵長（帽子まで 約3.3m）・ダンボール大将')
y = 2200; cell('game', P, y, 1560, 721, '試合の画面（場所は仮。ほんとうは塔の てっぺん）')
x = P * 2 + 1560; d.text((x, y), 'ねらい', fill=INK, font=F(38), stroke_width=1, stroke_fill=INK)
for i, t in enumerate(['・けしごむ砲兵の隊長。白い体・', '　青い紙ケース・チューリップは', '　部下と同じ', '・大砲は ラムネのびん。くびれに', '　つめた玉が外から見える', '　（青＝打ち返せる・黒＝鉄）', '・玉は背中の あみから出す', '・ひげは 消しかす', '・攻撃は3つ。打ち返した玉を', '　当てると目を回す', '　（ふだんは ぷにぷにで 半分）']): d.text((x, y + 66 + i * 50), t, fill=INK, font=F(34))
im.save(O + 'sheet.png'); im.resize((1600, 3030 * 1600 // W), Image.LANCZOS).save(O + 'small.png')
