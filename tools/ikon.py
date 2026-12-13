# Appikonen och startbilden för Puttering Pines, ritade som pixelkonst (64×64) och förstorade utan utjämning.
# Kör: python tools/ikon.py  → app/ios/.../AppIcon-512@2x.png (1024×1024 RGB, ingen alfakanal) + Splash 2732×2732
import math, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N = 64
C = {
  'sky0': (255, 207, 134), 'sky1': (240, 150, 96), 'sky2': (176, 92, 86), 'sky3': (92, 58, 74),
  'for0': (13, 22, 15), 'for1': (27, 42, 31), 'for2': (36, 58, 34), 'for3': (47, 75, 42), 'for4': (60, 94, 51),
  'gr1': (79, 138, 60), 'gr2': (99, 162, 70), 'gr3': (126, 186, 84), 'gr4': (164, 212, 108),
  'wh': (247, 247, 236), 'wh2': (214, 216, 200), 'wh3': (170, 174, 160),
  'rd': (206, 70, 52), 'rd2': (150, 44, 40), 'wd': (122, 74, 36), 'wd2': (84, 50, 26), 'au': (242, 211, 75), 'ink': (16, 24, 18),
  'cup': (20, 30, 20),
}
BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
dith = lambda x, y, f: f * 16 > BAYER[(x & 3) + (y & 3) * 4] + 0.5

def art():
  px = [[C['for1']] * N for _ in range(N)]
  put = lambda x, y, c: (0 <= x < N and 0 <= y < N) and px[y].__setitem__(x, C[c] if isinstance(c, str) else c)
  # himmel: solnedgång i band med Bayer-övergångar
  bands = ['sky0', 'sky1', 'sky2', 'sky3']
  for y in range(0, 34):
    f = y / 34 * (len(bands) - 1); i = int(f); k = f - i
    for x in range(N):
      put(x, y, bands[min(len(bands) - 1, i + 1)] if dith(x, y, k) else bands[i])
  # solen
  for y in range(18, 34):
    for x in range(22, 40):
      d = (x - 31) ** 2 + (y - 28) ** 2
      if d <= 42: put(x, y, 'sky0' if d <= 20 else 'au')
  # granar i två lager
  def gran(cx, base, h, col, lit):
    for j in range(h):
      tier = j % 7
      w = 1 + int(j * 0.30) + tier // 2 - (2 if tier == 0 and j > 3 else 0)
      for i in range(-w, w + 1): put(cx + i, base - h + j, lit if (i < 0 and tier >= 2 and i > -w + 1) else col)
    put(cx, base, 'wd2'); put(cx, base + 1, 'wd2')
  for cx, h in [(4, 22), (16, 16), (60, 20)]: gran(cx, 34, h, 'for2', 'for3')
  for cx, h in [(-3, 28), (9, 30), (57, 30)]: gran(cx, 38, h, 'for1', 'for2')
  # gräsmattan: kulle med klippta ränder
  for y in range(30, N):
    for x in range(N):
      top = 33 + int(3 * math.sin(x / 9))
      if y >= top:
        stripe = ((x + y // 2) // 6) % 2
        put(x, y, 'gr2' if stripe else 'gr1')
        if y == top: put(x, y, 'gr4')
        elif y == top + 1: put(x, y, 'gr3')
  # hålet och flaggan
  for x in range(39, 49):
    for y in range(47, 51):
      if ((x - 43.5) / 5) ** 2 + ((y - 48.5) / 2) ** 2 <= 1: put(x, y, 'cup')
  for y in range(22, 49): put(43, y, 'wh2'); put(44, y, 'wh3')
  for j in range(9):
    for i in range(14 - j * 3 // 2):
      if i < 14 - abs(j - 4) * 3: put(45 + i, 22 + j, 'rd' if j < 7 else 'rd2')
  # bollen: stor, vit med gropar och skugga
  bx, by, r = 20, 46, 9
  for y in range(by - r - 1, by + r + 2):
    for x in range(bx - r - 1, bx + r + 2):
      d = math.hypot(x - bx, y - by)
      if ((x - bx - 2) / (r + 1)) ** 2 + ((y - by - r + 1) / 3) ** 2 <= 1 and d > r: put(x, y, 'gr1' if (x + y) % 2 else 'for4')
  for y in range(by - r, by + r + 1):
    for x in range(bx - r, bx + r + 1):
      d = math.hypot(x - bx, y - by)
      if d <= r + 0.2:
        light = ((x - bx) * -0.6 + (y - by) * -0.8) / r
        c = 'wh' if light > 0.15 else 'wh2' if light > -0.55 else 'wh3'
        if d > r - 0.9: c = 'wh3' if light < 0.3 else 'wh2'
        put(x, y, c)
  for (dx, dy) in [(-3, -2), (1, -4), (3, 0), (-1, 2), (4, 4), (-4, 3), (0, 6), (5, -3)]:
    put(bx + dx, by + dy, 'wh3')
  put(bx - 4, by - 5, 'wh'); put(bx - 5, by - 4, 'wh')
  # liten mossgubbe som jublar vid hålet
  mx, my = 54, 54
  for y in range(-6, 7):
    for x in range(-7, 8):
      e = (x / 6.5) ** 2 + (y / 5.5) ** 2
      if e <= 1: put(mx + x, my + y, 'for2' if e > 0.72 else ('gr3' if y < -1 else 'gr2'))
  for x in range(-4, 5): put(mx + x, my - 6, 'gr4' if x % 2 else 'for2')
  put(mx - 2, my - 1, 'ink'); put(mx - 2, my - 2, 'ink'); put(mx + 2, my - 1, 'ink'); put(mx + 2, my - 2, 'ink')
  for x in range(-2, 3): put(mx + x, my + 2, 'ink')
  put(mx - 1, my + 3, 'rd'); put(mx, my + 3, 'rd'); put(mx + 1, my + 3, 'rd')
  for k in range(4): put(mx - 7 - k, my - 2 - k, 'for2'); put(mx + 7 + k, my - 2 - k, 'for2')
  return px

def save(px, scale, path, canvas=None, bg=None):
  im = Image.new('RGB', (N, N))
  im.putdata([c for row in px for c in row])
  im = im.resize((N * scale, N * scale), Image.NEAREST)
  if canvas:
    big = Image.new('RGB', (canvas, canvas), bg)
    big.paste(im, ((canvas - im.width) // 2, (canvas - im.height) // 2))
    im = big
  os.makedirs(os.path.dirname(path), exist_ok=True)
  im.save(path, optimize=True)
  print(path, im.size, im.mode)

px = art()
A = os.path.join(ROOT, 'app', 'ios', 'App', 'App', 'Assets.xcassets')
save(px, 16, os.path.join(A, 'AppIcon.appiconset', 'AppIcon-512@2x.png'))
save(px, 16, os.path.join(ROOT, 'img', 'icon-1024.png'))
for n in ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']:
  save(px, 10, os.path.join(A, 'Splash.imageset', n), 2732, C['for1'])
