# 姿勢の画像を表にまとめる。argv: 出力 頭 名前,名前,... 視点,視点 [ラベル,ラベル,...]
import sys
from PIL import Image, ImageDraw, ImageFont
import os
SP=os.path.join(os.path.dirname(os.path.abspath(__file__)),'out','pose')+'/'
out, pre, names, views = sys.argv[1], sys.argv[2], sys.argv[3].split(','), sys.argv[4].split(',')
labels = sys.argv[5].split(',') if len(sys.argv) > 5 else names
F = ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', 22)
S = 260; W = len(names) * S; H = len(views) * S + 34
im = Image.new('RGB', (W, H), (250, 248, 240)); d = ImageDraw.Draw(im)
for i, n in enumerate(names):
    d.text((i * S + 8, 6), labels[i], fill=(30, 30, 30), font=F)
    for j, v in enumerate(views):
        t = Image.open(f'{SP}{pre}-{n}-{v}.png').convert('RGB')
        w, h = t.size; c = t.crop((w * .12, h * .08, w * .88, h * .84)).resize((S, S))
        im.paste(c, (i * S, 34 + j * S))
im.save(out)
