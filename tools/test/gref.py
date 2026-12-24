# gref.js が撮った絵を、渡す4枚に組む
import json, sys
from PIL import Image, ImageDraw, ImageFont
J = json.load(open(sys.argv[1])); W, H, SP, T = J['W'], J['H'], J['SP'], J['pts']
P = '/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf'; F = lambda n: ImageFont.truetype(P, n); BG = (185, 203, 230); INK = (24, 32, 58)
im = lambda k: Image.open(f'{SP}/pose/gref-{k}.png').convert('RGB')
def text(d, xy, s, n, c=INK, a='la', bold=1): d.text(xy, s, fill=c, font=F(n), anchor=a, stroke_width=bold, stroke_fill=c)
def row(keys, labels, title, out, note=None):
    top = 84; o = Image.new('RGB', (W * len(keys), top + H + (56 if note else 0)), BG); d = ImageDraw.Draw(o); text(d, (28, 22), title, 38)
    for i, (k, l) in enumerate(zip(keys, labels)): o.paste(im(k), (i * W, top)); text(d, (i * W + W // 2, top + 10), l, 30, a='ma')
    if note: text(d, (28, top + H + 8), note, 26, bold=0)
    o.save(f'{SP}/{out}'); print('sheet:', f'{SP}/{out}', o.size)
V = ['front', 'side', 'back', 'diag']; L = ['正面', '横（左がわ）', '背面', 'ななめ前']
row([f'none-none-{v}' for v in V], L, 'ペンペン 三面図（何も装備していない）', 'gemini-1-sanmen.png')
row([f'crown-cape-{v}' for v in V], L, '装備した例：頭「王様の王冠」＋ 体「勇者の赤マント」', 'gemini-3-kita.png')
# 一覧
A = [('crown', 'none', 'diag'), ('wizard', 'none', 'diag'), ('valkyrie', 'none', 'diag'), ('viking', 'none', 'diag'), ('goggle', 'none', 'diag'), ('silk', 'none', 'diag'), ('explorer', 'none', 'diag'), ('knight', 'none', 'diag'), ('box', 'none', 'diag'), ('robo', 'none', 'diag'), ('none', 'kcape', 'diag'), ('none', 'pack', 'bdiag'), ('none', 'zenmai', 'bdiag'), ('none', 'jet', 'bdiag'), ('none', 'wings', 'bdiag'), ('none', 'scarf', 'bdiag'), ('none', 'robe', 'bdiag'), ('none', 'armor', 'diag'), ('none', 'boxarmor', 'diag'), ('none', 'tread', 'diag')]
top = 84; cw, ch = 620, 620; o = Image.new('RGB', (cw * 4, top + (ch + 44) * ((len(A) + 3) // 4)), BG); d = ImageDraw.Draw(o); text(d, (28, 22), 'もうある装備（これとちがう物を考える）', 38)
for i, (h, b, v) in enumerate(A):
    k = f'{h}-{b}-{v}'; x, y = i % 4 * cw, top + i // 4 * (ch + 44); o.paste(im(k).resize((cw, ch), 1), (x, y)); text(d, (x + cw // 2, y + ch + 2), T[k]['n'][0] if h != 'none' else T[k]['n'][1], 28, a='ma')
o.save(f'{SP}/gemini-4-ichiran.png'); print('sheet:', f'{SP}/gemini-4-ichiran.png', o.size)
# 着けられる場所
top = 128; o = Image.new('RGB', (W * 3, top + H + 250), BG); base = ImageDraw.Draw(o); text(base, (28, 22), '装備を着けられる場所（青＝頭の装備、赤＝体の装備、緑＝顔。目とくちばしは見せる）', 38)
B, R, G = (40, 110, 235), (225, 60, 50), (20, 150, 70)
for i, (v, l) in enumerate(zip(V[:3], L)):
    k = f'none-none-{v}'; t = im(k).convert('RGBA'); q = T[k]['P']; ov = Image.new('RGBA', t.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov); cx = q['top'][0]; pu = (q['bot'][1] - q['top'][1]) / 1.32   # 1 の長さ（px）
    hw = .68 * pu
    def zone(x0, y0, x1, y1, c, r=40): d.rounded_rectangle([x0, y0, x1, y1], r, fill=c + (54,), outline=c + (255,), width=5)
    zone(cx - hw, max(6, q['hat'][1]), cx + hw, q['hatB'][1], B)
    if v == 'side': x0, x1 = sorted([q['back2'][0], q['fr'][0]]); x0 = max(6, x0); x1 = min(W - 6, x1); zone(x0, q['neck'][1], x1, q['bot'][1], R)
    else: zone(cx - .78 * pu, q['neck'][1], cx + .78 * pu, q['bot'][1], R)
    if v == 'front': d.ellipse([q['face0'][0], q['face0'][1] - 6, q['face1'][0], q['face1'][1]], outline=G + (255,), width=6)
    if v == 'side': a = q['beak'][0]; s = 1 if q['fr'][0] > cx else -1; e = sorted([a + s * 14, a - s * 150]); d.ellipse([e[0], q['face0'][1] - 6, e[1], q['face1'][1]], outline=G + (255,), width=6)
    o.paste(Image.alpha_composite(t, ov).convert('RGB'), (i * W, top)); text(base, (i * W + q['top'][0], top - 42), l, 30, a='ma')
y = top + H + 14
for j, (c, s) in enumerate([(B, '頭の装備：青の中。黄色いツノは体の一部なので、消さない・形を変えない（帽子を突きぬける、帯の下を通る、はよい）'), (R, '体の装備：赤の中。背中に背負う物は、横の図のうしろの広さまで。布は首か肩でとめる'),
                            (G, '顔：目・くちばし・ほっぺを隠さない（顔をおおう兜だけは別。そのときも目は見せる）'), (INK, 'ヒレ（両手）は武器を持って大きく動く。足も歩くと動く。だから、ヒレと足をしばる形・足首より長いすそは なし'), (INK, '試合ではうしろから見る。だから、背面にも形と色の特徴を入れる')]):
    base.ellipse([30, y + j * 46 + 8, 52, y + j * 46 + 30], fill=c); text(base, (66, y + j * 46), s, 30, bold=0)
o.save(f'{SP}/gemini-2-basho.png'); print('sheet:', f'{SP}/gemini-2-basho.png', o.size)
