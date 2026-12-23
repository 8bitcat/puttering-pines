# Kontaktark av omritningens bilder: python tools/kontakt.py ut.png skala scen1 scen2 … (t.ex. m1-fore m1-efter)
import sys
from PIL import Image
ut, sk, namn = sys.argv[1], float(sys.argv[2]), sys.argv[3:]
B = [Image.open(f"tools/out/omritning/{n}.png").convert("RGB") for n in namn]
B = [b.resize((int(b.width * sk), int(b.height * sk)), Image.LANCZOS if sk < 1 else Image.NEAREST) for b in B]
W = sum(b.width + 6 for b in B); H = max(b.height for b in B)
A = Image.new("RGB", (W, H), (20, 20, 20)); x = 0
for b in B: A.paste(b, (x, 0)); x += b.width + 6
A.save(ut)
