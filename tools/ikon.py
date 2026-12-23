# Appikonen och startbilden för Pine Putt, ritade som pixelkonst (128×128) och förstorade med heltal utan utjämning.
# Samma ramper och ljus (uppifrån vänster) som spelet: plana toner, varm sel-out-kontur, inget raster.
# Kör: python tools/ikon.py  → app/ios/.../AppIcon-512@2x.png (1024×1024 RGB, ingen alfakanal) + Splash 2732×2732 + img/icon-1024.png
import math, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N = 128
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))
mix = lambda a, b, t: tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
R = lambda *a: [hx(s) for s in a]
GR = R('#dcf290', '#96d05c', '#5ea648', '#38743e'); MO = R('#d8f08a', '#8fce5a', '#58a048', '#2f6c40')
VI = R('#ffffff', '#f6f3e4', '#cdd2cc', '#98a2ac'); RD = R('#ff9c7c', '#ee5f48', '#c03a3a', '#7c2432')
INK = hx('#2a1626')

def art():
  px = [[None] * N for _ in range(N)]
  def put(x, y, c):
    x, y = int(math.floor(x)), int(math.floor(y))
    if 0 <= x < N and 0 <= y < N: px[y][x] = c
  def rect(x, y, w, h, c):
    for j in range(int(h)):
      for i in range(int(w)): put(x + i, y + j, c)
  # himlen: plana band från plommon till guld
  sky = R('#3c3468', '#6a4078', '#a04e7c', '#d2646e', '#f08a62', '#fbb868', '#ffdc92')
  for y in range(N):
    for x in range(N): put(x, y, sky[min(6, y // 11)])
  # solen med två ringar
  for r, c in [(29, '#fcc474'), (23, '#ffdc8e'), (17, '#fff2b8')]:
    for y in range(N):
      for x in range(N):
        if (x + .5 - 58) ** 2 + (y + .5 - 52) ** 2 <= r * r: put(x, y, hx(c))
  # bergen: solsida och skuggsida, snö överst
  def berg(cx, top, sp, c, sno):
    for x in range(N):
      y0 = int(top + abs(x - cx) * sp + ((x // 4) * 7 % 3 if abs(x - cx) > 4 else 0))
      for y in range(y0, 84):
        lj = x < cx + (y - top) * 0.25 + (y // 5 % 2) * 2
        k = sno + (x * 7 + x // 2 * 5) % 7
        put(x, y, (hx('#fff0e0') if lj else hx('#cdb4dc')) if y - top < k else (c[0] if lj else c[1]))
  berg(14, 38, 0.9, R('#b0749c', '#7e5488'), 10)
  berg(112, 34, 0.85, R('#a86c98', '#744c82'), 12)
  # granar
  def gran(cx, base, h, C):
    t = max(3, h // 8)
    for j in range(h):
      k = j % t; w = 1 + j * 0.34 + k * 0.8 - (1.5 if j > t else 0)
      for i in range(-int(w), int(w) + 1):
        u = i / (w + .1); c = C[0] if u < -0.35 and k >= t - 3 else C[1] if u < 0.25 else C[2]
        if k == t - 1: c = C[2] if u > -0.5 else C[1]
        put(cx + i, base - h + j, c)
    rect(cx - 1, base, 3, 4, hx('#6a3c28'))
  BAK = R('#6a5a88', '#544a7a', '#443e6c'); MEL = R('#3f7a5e', '#2c5e54', '#224a4a'); NAR = R('#4c9450', '#2e6c48', '#1e4c40')
  for i, h in enumerate([18, 14, 20, 16, 13, 17, 21, 15, 18, 14, 19, 16, 20]):
    for j in range(h):   # fjärran granar: spetsiga siluetter i en ton
      w = int(j * .3 + (j % 4) * .5)
      rect(i * 11 - 2 - w, 80 - h + j, w * 2 + 1, 1, BAK[1] if i % 2 else BAK[2])
  for cx, h in [(4, 46), (22, 34), (122, 44), (106, 32)]: gran(cx, 84, h, NAR if h > 40 else MEL)
  # greenen: klippta ränder i två toner, ljus kant upptill
  for x in range(N):
    top = 78 + round(4 * math.cos((x - 60) / 34))
    top = 156 - top
    for y in range(top, N):
      put(x, y, GR[0] if y <= top + 1 else hx('#7cc454') if ((x + y // 3) // 13) % 2 else hx('#66ae4a'))
  # hålet, stången och flaggan
  for y in range(N):
    for x in range(N):
      if ((x + .5 - 74) / 13) ** 2 + ((y + .5 - 94) / 4.6) ** 2 <= 1: put(x, y, hx('#4c8e40'))
      if ((x + .5 - 74) / 11) ** 2 + ((y + .5 - 94) / 3.4) ** 2 <= 1: put(x, y, hx('#22202c'))
  rect(72, 22, 1, 73, INK); rect(73, 21, 2, 74, VI[0]); rect(75, 21, 1, 74, VI[2]); rect(76, 22, 1, 73, INK); rect(72, 19, 5, 2, hx('#f9d154'))
  for i in range(34):
    v = round(2 * math.sin(i / 5)); h = 22 - (0 if i < 24 else 0)
    for j in range(h):
      if i > 26 and abs(j - h / 2) < (i - 26): continue
      k = math.cos(i / 5)
      put(77 + i, 23 + j + v, RD[0] if j < 2 else RD[1] if k > -0.2 and j < h - 3 else RD[2])
    put(77 + i, 22 + v, INK) if not (i > 26 and h / 2 < (i - 26)) else None
    put(77 + i, 23 + h + v, INK)
  for j in range(22):
    put(111 - (8 - min(8, abs(j - 11))), 23 + j + 1, INK)
  # liten gran i guld på duken
  for j, w in enumerate([1, 2, 3, 2, 4, 5, 3, 5, 6]): rect(88 - w + 1, 28 + j, w * 2 - 1, 1, hx('#ffe27a'))
  rect(88, 37, 1, 3, hx('#ffe27a'))
  # rund form med kontur
  def boll(cx, cy, rx, ry, C, extra=None):
    for y in range(int(cy - ry - 3), int(cy + ry + 4)):
      for x in range(int(cx - rx - 3), int(cx + rx + 4)):
        u, v = (x + .5 - cx) / rx, (y + .5 - cy) / ry; q = u * u + v * v
        if q > (1 + 1.7 / min(rx, ry)) ** 2: continue
        if q > 1: put(x, y, mix(C[3], INK, .7)); continue
        l = -.55 * u - .7 * v + .5 * math.sqrt(1 - q)
        i = 0 if l > .84 else 1 if l > .2 else 2 if l > -.38 else 3
        c = C[i]
        if extra: c = extra(u, v, i, c, x, y) or c
        put(x, y, c)
  def skugga(cx, cy, rx, ry):
    for y in range(int(cy - ry), int(cy + ry) + 1):
      for x in range(int(cx - rx), int(cx + rx) + 1):
        if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 and 0 <= x < N and 0 <= y < N: put(x, y, mix(px[y][x], hx('#1c4a3c'), .5))
  # bollen
  skugga(41, 116, 25, 6)
  def grop(u, v, i, c, x, y):
    for a, b in [(-.1, -.38), (.3, -.5), (-.5, -.05), (0, .05), (.42, -.08), (-.28, .42), (.2, .46), (.6, .34), (-.62, .4), (0, .8), (.72, -.32)]:
      d = math.hypot(u - a, v - b)
      if d < .115: return VI[min(3, i + 1)] if v - b < .02 else mix(VI[min(3, i + 1)], VI[max(0, i - 1)], .6)
  boll(36, 94, 23, 23, VI, grop)
  rect(22, 80, 6, 3, VI[0]); rect(20, 83, 3, 4, VI[0])
  # mossgubben: jublar med grodd på huvudet
  mx, my = 97, 103
  skugga(mx + 3, my + 15, 21, 5)
  for s in (-1, 1):
    for k in range(9):
      for a in range(-2, 3):
        for b in range(-2, 3):
          if a * a + b * b <= 5: put(mx + s * (16 + k) + a, my - 3 - k * 1.3 + b, mix(MO[3], INK, .7))
    for k in range(9): rect(mx + s * (16 + k) - 1, my - 4 - k * 1.3, 3, 2, MO[1] if s < 0 else MO[2])
    rect(mx + s * 8 - 4, my + 14, 8, 4, INK); rect(mx + s * 8 - 3, my + 14, 6, 3, hx('#8a5632'))
  boll(mx, my, 18, 15.5, MO)
  for x, y in [(-10, -12), (-4, -14), (3, -14), (9, -12)]: rect(mx + x, my + y - 2, 3, 3, MO[0])
  # grodden
  rect(mx - 1, my - 24, 3, 9, INK); rect(mx, my - 24, 1, 9, MO[2])
  def blad(cx, cy, s):
    for y in range(-6, 7):
      for x in range(-10, 11):
        a = -0.45 * s; u = (x * math.cos(a) + y * math.sin(a)) / 8.5; v = (-x * math.sin(a) + y * math.cos(a)) / 4.2
        q = abs(u) ** 1.6 + abs(v) ** 1.6
        if q <= 1.45: put(cx + x, cy + y, INK if q > 1 else MO[3] if abs(v) < .14 else MO[0] if v < 0 else MO[1])
  blad(mx - 8, my - 26, -1); blad(mx + 9, my - 28, 1)
  # ansiktet
  for s in (-7, 5):
    rect(mx + s, my - 5, 4, 7, INK); rect(mx + s, my - 5, 2, 2, VI[0])
    rect(mx + s, my - 6, 4, 1, MO[2])
  rect(mx - 13, my + 2, 4, 2, hx('#f4a088')); rect(mx + 10, my + 2, 4, 2, hx('#f4a088'))
  rect(mx - 4, my + 3, 8, 1, INK); rect(mx - 4, my + 4, 8, 3, hx('#7c2432')); rect(mx - 3, my + 7, 6, 1, INK); rect(mx - 2, my + 5, 4, 2, RD[1])
  return px

def save(px, scale, path, canvas=None, bg=None):
  im = Image.new('RGB', (N, N)); im.putdata([c for row in px for c in row])
  im = im.resize((N * scale, N * scale), Image.NEAREST)
  if canvas:
    big = Image.new('RGB', (canvas, canvas), bg); big.paste(im, ((canvas - im.width) // 2, (canvas - im.height) // 2)); im = big
  os.makedirs(os.path.dirname(path), exist_ok=True); im.save(path, optimize=True); print(path, im.size, im.mode)

if __name__ == '__main__':
  px = art()
  A = os.path.join(ROOT, 'app', 'ios', 'App', 'App', 'Assets.xcassets')
  save(px, 8, os.path.join(A, 'AppIcon.appiconset', 'AppIcon-512@2x.png'))
  save(px, 8, os.path.join(ROOT, 'img', 'icon-1024.png'))
  for n in ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']:
    save(px, 5, os.path.join(A, 'Splash.imageset', n), 2732, hx('#1b2a1f'))
