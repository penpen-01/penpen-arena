# ダンボール大将の監修シート（taisho.js から呼ぶ）。撮った絵を1枚に並べて、日本語の説明をつける
import os, sys
from PIL import Image, ImageDraw, ImageFont
O = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'taisho-')
F = lambda s: ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', s)
if len(sys.argv) > 1:   # strip：突進のコマ送り（taisho-move.js strip）。1コマ＝ななめ前・横・うしろ（ペンペンのカメラのがわ）
    A = O.replace('taisho-', 'tmove'); names = open(A + '.txt').read().split('\n'); C, w, h, L = 8, 300, 262, 40; rows = (len(names) + C - 1) // C
    im = Image.new('RGB', (C * w, rows * (h * 3 + L + 12)), (244, 239, 226)); d = ImageDraw.Draw(im)
    for i, n in enumerate(names):
        x, y = i % C * w, i // C * (h * 3 + L + 12); d.text((x + 8, y + 8), str(i + 1) + ' ' + n, fill=(40, 34, 52), font=F(24))
        for j in range(3): im.paste(Image.open(f'{A}-{i}-{j}.jpg').resize((w - 4, h - 4), Image.LANCZOS), (x + 2, y + L + j * h))
    im.save(A + '-strip.png'); sys.exit()
W, P, INK, BG = 2400, 24, (40, 34, 52), (244, 239, 226)
im = Image.new('RGB', (W, 3020), BG); d = ImageDraw.Draw(im)
def cell(n, x, y, w, h, label, note=''):
    t = Image.open(O + n + '.png').convert('RGB'); k = max(w / t.width, h / t.height); t = t.resize((round(t.width * k), round(t.height * k)), Image.LANCZOS)
    a, b = (t.width - w) // 2, (t.height - h) // 2; im.paste(t.crop((a, b, a + w, b + h)), (x, y)); d.rectangle((x, y, x + w - 1, y + h - 1), outline=INK, width=3)
    d.text((x + 4, y + h + 10), label, fill=INK, font=F(32), stroke_width=1, stroke_fill=INK)
    if note: d.text((x + 4, y + h + 50), note, fill=(96, 84, 100), font=F(25))
d.text((P, 22), 'タンスの番人「ダンボール大将」 形の案（ゲームの中の3D）', fill=INK, font=F(52), stroke_width=1, stroke_fill=INK)
w = (W - P * 6) // 5; y = 110
for i, (n, l) in enumerate([('front', '正面'), ('q3', 'ななめ前'), ('side', '横'), ('q2', 'ななめうしろ'), ('back', 'うしろ')]): cell(n, P + i * (w + P), y, w, 560, l)
y = 740; w = (W - P * 5) // 4
cell('face', P, y, w, 620, '顔', '新聞紙のかぶと・太いまゆ・ひげ'); cell('guard', P * 2 + w, y, w, 620, '盾を前にかまえた形', 'びんの王冠＝鉄。正面は効かない')
cell('box', P * 3 + w * 2, y, w * 2 + P, 620, '箱かくれんぼ', '体の箱に入ってふたを閉めた形。3つとも同じに見える')
y = 1480; cell('size', P, y, W - P * 2, 700, '大きさくらべ：ペンペン・大将（高さ 約4m）・ダンボール兵・城の見はりの隊長')
y = 2250; cell('game', P, y, 1440, 666, '試合の画面（タンスの上）')
x = P * 2 + 1440; d.text((x, y), 'ねらい', fill=INK, font=F(38), stroke_width=1, stroke_fill=INK)
for i, t in enumerate(['・体は引っこしの段ボール箱。開いたふた4枚が、', '　肩当て・えり・胸当てになっている', '・ふたを閉めると、そのまま かくれんぼの箱になる', '・前は、大きい盾と びんの王冠', '　→「前は かたい」が見て分かる', '・背中は、赤い矢印の「あけぐち」', '　→「うしろが弱い」が見て分かる', '・右手は軍配（ぐんばい）。', '　兵をよぶ・突進の合図に使える', '・勲章は、服のボタンと金の星シール']): d.text((x, y + 66 + i * 50), t, fill=INK, font=F(32))
im.save(O + 'sheet.png'); im.resize((1600, 3020 * 1600 // W), Image.LANCZOS).save(O + 'small.png')
