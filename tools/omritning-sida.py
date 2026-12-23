# Bygger tornets före/efter-sida av bilderna i tools/out/omritning: python tools/omritning-sida.py
import os, glob
from PIL import Image
UT = 'D:/GamesProjects/kontrolltorn/app/rapporter/puttering-pines-omritning'; IN = 'tools/out/omritning'
os.makedirs(UT + '/b', exist_ok=True)
G = [('start', 'Startskärmen', [('start', 'Ny spelare'), ('start-by', 'Med mossbyn byggd')]),
 ('karta', 'Parkkartan', [('karta', 'Ny spelare'), ('karta-oppen', 'Allt öppet'), ('karta-oppen-2', 'Längst ner')])]
DEL = {'m': 'Mossängen', 'b': 'Bäckbron', 'g': 'Gamla gruvan', 'r': 'Ruinen', 'd': 'Dimkärret', 't': 'Grantoppen'}
NR = {'m': [1, 4, 5, 8], 'b': [1, 4, 7], 'g': [1, 5, 8], 'r': [1, 5, 9], 'd': [1, 5, 8], 't': [1, 4, 9]}
for k, n in DEL.items(): G.append(('del-' + k, n, [(f'hal-{k}{i}', f'Hål {i}') for i in NR[k]]))
G.append(('dagens', 'Dagens hål', [('dagens', 'Dagens hål')]))
RU = {'gift': 'Dagens gåva', 'shop': 'Butiken', 'bod': 'Banvaktens bod', 'clubs': 'Klubborna', 'friends': 'Kompisar', 'cup': 'Veckoturneringen', 'settings': 'Inställningar', 'more': 'Fler spel', 'daily': 'Dagens hål', 'archive': 'Arkivet', 'party': 'Spela tillsammans', 'by': 'Mossbyn', 'egen': 'Bygg ett hål', 'egenKod': 'Kod till ett hål', 'notis': 'Påminnelsen', 'hal': 'Hålen i en del', 'beloning': 'Belöningen', 'resultat': 'Resultatet', 'paus': 'Paus'}
G.append(('rutor', 'Rutor och menyer', [('ruta-' + k, v) for k, v in RU.items()]))
def jpg(src, namn, w=780):
  im = Image.open(src).convert('RGB'); im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS); im.save(f'{UT}/b/{namn}.jpg', quality=86); return f'b/{namn}.jpg'
par = lambda a, b, t: f'<div class="par"><figure><img loading="lazy" src="{a}" alt="Före"><figcaption>Före</figcaption></figure><figure><img loading="lazy" src="{b}" alt="Efter"><figcaption class="e">Efter</figcaption></figure><p class="bas">{t}</p></div>'
S, NAV, n = '', '', 0
if os.path.exists('tools/out/ikon-fore.png'):
  S += '<section id="ikon"><h2>Appikonen</h2><div class="gr">' + par(jpg('tools/out/ikon-fore.png', 'ikon-fore', 512), jpg('img/icon-1024.png', 'ikon-efter', 512), 'Appikonen och startbilden') + '</div></section>'; NAV += '<a href="#ikon">Appikonen</a> '
for i, t, sc in G:
  R = ''
  for s, b in sc:
    f, e = f'{IN}/{s}-fore.png', f'{IN}/{s}-efter.png'
    if os.path.exists(f) and os.path.exists(e): R += par(jpg(f, s + '-fore'), jpg(e, s + '-efter'), b); n += 1
    else: print('saknas', s)
  S += f'<section id="{i}"><h2>{t}</h2><div class="gr">{R}</div></section>'; NAV += f'<a href="#{i}">{t}</a> '
if os.path.exists('tools/out/vinter/dagens-efter.png'):
  S += '<section id="vinter"><h2>Vinterparken <span>24 december–6 januari</span></h2><div class="gr"><figure class="en"><img loading="lazy" src="' + jpg('tools/out/vinter/dagens-efter.png', 'vinter') + '" alt="Dagens hål i snö"><figcaption class="e">Dagens hål i snö, efter</figcaption></figure></div></section>'; NAV += '<a href="#vinter">Vintern</a>'
CSS = 'body{margin:0;background:#17241a;color:#f4ecd8;font:16px/1.5 system-ui,sans-serif}header{background:#24382a;padding:18px 20px;border-bottom:3px solid #f2c94e}h1{margin:0 0 4px;font-size:22px}header p{margin:0;color:#cfd9ae;max-width:75ch}nav{position:sticky;top:0;background:#17241af0;padding:4px 12px;overflow-x:auto;white-space:nowrap;z-index:2;border-bottom:1px solid #3c5e33}nav a{color:#f2c94e;text-decoration:none;margin-right:12px;font-size:14px;display:inline-block;padding:10px 0}main{max-width:1500px;margin:0 auto;padding:12px}section{margin:0 0 28px;scroll-margin-top:50px}h2{font-size:19px;border-bottom:2px solid #3c5e33;padding-bottom:4px}h2 span{font-size:13px;color:#a7b585;font-weight:normal}.gr{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,440px),1fr));gap:14px}.par{display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#22332a;padding:8px;border-radius:8px}figure{margin:0}.en{max-width:390px}img{width:100%;height:auto;border-radius:4px;display:block}figcaption{font-size:13px;color:#a7b585}figcaption.e{color:#9fd170;font-weight:600}.bas{grid-column:1/-1;margin:0;font-size:14px}'
open(UT + '/index.html', 'w', encoding='utf8').write(f'<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pine Putt – omritningen, före och efter</title><style>{CSS}</style></head><body><header><h1>Pine Putt – omritningen</h1><p>{n} vyer, före till vänster och efter till höger. All grafik är omritad i spelets egen skogsstil: banorna, skogen, startskärmen, kartan, figurerna, bollarna, ikonerna, rutorna och appikonen. Banorna spelas precis som förut.</p></header><nav>{NAV}</nav><main>{S}</main></body></html>')
print(n, 'vyer')
