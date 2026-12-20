// Spelets fasta data: parkens delar, klubbor, bollar, spår, dagens belöningar, smeknamn och «Fler spel».

// Parken: sex skogsdelar med 9 hål var. Kottar lagar nästa del (kostnad), och lagningen ger en sak.
// soon = byggs fortfarande av mossfolket (kommer i en uppdatering)
export const AREAS = {
  meadow: { name: ['Moss Meadow', 'Mossängen'], blurb: ['Soft grass, old logs and the first pines. Where every ranger starts.', 'Mjukt gräs, gamla stockar och de första granarna. Här börjar varje banvakt.'], cost: 0, col: '#4f8a3c' },
  brook: { name: ['Brook Bridge', 'Bäckbron'], blurb: ['A babbling brook cuts through the park. The old bridge needs new planks.', 'En porlande bäck skär genom parken. Den gamla bron behöver nya plankor.'], cost: 120, gift: { club: 'kvist' }, broken: ['The bridge is broken', 'Bron är trasig'], col: '#4a95b2' },
  mine: { name: ['Old Mine', 'Gamla gruvan'], blurb: ['Stone corridors, mine shafts and creaking turnstiles deep in the hill.', 'Stenkorridorer, gruvschakt och knarrande vändkors djupt inne i berget.'], cost: 220, gift: { ball: 'is' }, broken: ['The entrance has caved in', 'Ingången har rasat'], col: '#7a786d' },
  ruins: { name: ['The Ruins', 'Ruinen'], blurb: ['Ancient pillars where the forest folk once played. Portals between the stones and steps that bounce the ball up a level.', 'Uråldriga pelare där skogsfolket en gång spelade. Portaler mellan stenarna och trappsteg som studsar bollen upp en nivå.'], cost: 320, gift: { ball: 'run' }, broken: ['Rubble blocks the gate', 'Rasmassor spärrar porten'], col: '#a8a596' },
  marsh: { name: ['Misty Marsh', 'Dimkärret'], blurb: ['Boardwalks over still water, tall reeds that slow the ball and drifting mist.', 'Spänger över stilla vatten, hög vass som bromsar bollen och dimma som driver.'], cost: 420, gift: { ball: 'dimma' }, broken: ['The boardwalk has sunk', 'Spången har sjunkit'], col: '#5a8f7a' },
  peak: { name: ['Pine Peak', 'Grantoppen'], blurb: ['The highest holes in the park, where the wind pushes the ball. A view over the whole forest.', 'Parkens högsta hål, där vinden knuffar bollen. Utsikt över hela skogen.'], cost: 520, gift: { ball: 'topp' }, broken: ['A fallen pine blocks the path', 'En fallen gran spärrar stigen'], col: '#2f4b2a' },
};
export const AREA_ORDER = ['meadow', 'brook', 'mine', 'ruins', 'marsh', 'peak'];

// Klubbor: egenskaper i parken. I dagens hål och veckoturneringen spelar alla med putter (bara skicklighet räknas).
export const CLUBS = {
  putter: { name: ['Old Putter', 'Gamla puttern'], desc: ['Trusty and true. The ranger\'s first club.', 'Pålitlig och rak. Banvaktens första klubba.'], cost: 0 },
  kvist: { name: ['Sighting Twig', 'Siktkvisten'], desc: ['The aim line shows where the ball first bounces.', 'Siktlinjen visar var bollen studsar första gången.'], cost: 180, area: 'brook' },
  rot: { name: ['Root Hook', 'Rotkroken'], desc: ['Better control on slopes: hills pull 40% less.', 'Bättre kontroll i backar: backarna drar 40 % mindre.'], cost: 260 },
  sten: { name: ['Stone Club', 'Stenklubban'], desc: ['A heavy head: 25% more power for long holes.', 'Tungt huvud: 25 % mer kraft på långa hål.'], cost: 320 },
};
export const CLUB_ORDER = ['putter', 'kvist', 'rot', 'sten'];
export const clubFx = (k) => (k === 'rot' ? { slope: 0.6 } : k === 'sten' ? { power: 1.25 } : {});

// Bollar och spår: bara utseende
export const BALL_INFO = {
  vit: { name: ['White Ball', 'Vit boll'], cost: 0 },
  kotte: { name: ['Cone Ball', 'Kottboll'], cost: 80 },
  mossa: { name: ['Moss Ball', 'Mossboll'], cost: 100 },
  glod: { name: ['Ember Ball', 'Glödboll'], cost: 150 },
  guld: { name: ['Golden Ball', 'Guldboll'], streak: 7 },
  is: { name: ['Ice Ball', 'Isboll'], area: 'mine' },
  run: { name: ['Rune Ball', 'Runboll'], area: 'ruins' },
  dimma: { name: ['Mist Ball', 'Dimboll'], area: 'marsh' },
  topp: { name: ['Summit Ball', 'Toppboll'], area: 'peak' },
  natt: { name: ['Night Ball', 'Nattboll'], cost: 200 },
  spok: { name: ['Ghost Ball', 'Spökboll'], season: true },
  svamp: { name: ['Toadstool Ball', 'Flugsvampsboll'], season: true },
  // Lyktbollarna (köpet lykta): lyser, mest i den mörka gruvan och i kärret
  lyktgul: { name: ['Lantern Ball', 'Lyktboll'], kop: 'lykta' },
  lysmask: { name: ['Glowworm Ball', 'Lysmaskboll'], kop: 'lykta' },
  manljus: { name: ['Moonlight Ball', 'Månskensboll'], kop: 'lykta' },
  rosen: { name: ['Rose Lantern Ball', 'Rosenlyktboll'], kop: 'lykta' },
};
export const BALL_ORDER = ['vit', 'kotte', 'mossa', 'glod', 'natt', 'guld', 'is', 'run', 'dimma', 'topp', 'spok', 'svamp', 'lyktgul', 'lysmask', 'manljus', 'rosen'];
export const TRAIL_INFO = {
  prickar: { name: ['Dots', 'Prickar'], cost: 0 },
  lov: { name: ['Leaves', 'Löv'], cost: 120 },
  eldflugor: { name: ['Fireflies', 'Eldflugor'], cost: 150 },
  gnistor: { name: ['Sparks', 'Gnistor'], season: true },
  bubblor: { name: ['Bubbles', 'Bubblor'], season: true },
  lyktsken: { name: ['Lantern Glow', 'Lyktsken'], kop: 'lykta' },
};
export const TRAIL_ORDER = ['prickar', 'lov', 'eldflugor', 'gnistor', 'bubblor', 'lyktsken'];

// Dagens belöning: sju kort. Dag 7 i första veckan är Guldbollen, sedan kottar.
export const GIFTS = [{ cones: 10 }, { cones: 15 }, { cones: 20 }, { cones: 25 }, { cones: 40, rare: true }, { cones: 30 }, { cones: 60, ball: 'guld' }];

// Veckoturneringens priser (plats → kottar)
export const CUP_PRIZE = (p) => (p === 1 ? 120 : p === 2 ? 80 : p === 3 ? 60 : p <= 10 ? 30 : 15);

// Smeknamn ur en fast lista (ingen textinmatning)
export const NICK_A = ['Mossy', 'Swift', 'Quiet', 'Lucky', 'Sunny', 'Brave', 'Nimble', 'Merry', 'Steady', 'Clever', 'Gentle', 'Bold'];
export const NICK_B = ['Fox', 'Badger', 'Owl', 'Hare', 'Squirrel', 'Hedgehog', 'Deer', 'Wren', 'Beaver', 'Otter', 'Lynx', 'Robin'];

// «Fler spel från 8bitcat»: reservlistan utan nät (bara spel). Annars läses listan från appar.8bitcat.io (flerspel8.hamta).
// Ikonerna till reservlistan ligger i img/more/.
export const MORE = [
  { id: '6818844405', sv: 'Pixelcity: Familj & husdjur', en: 'Pixelcity: Life Sim' },
  { id: '6844266864', sv: 'Add & Conquer', en: 'Add & Conquer' },
  { id: '6845627013', sv: 'Kurvkungen', en: 'Kurvkungen' },
  { id: '6845551031', sv: 'Survive the Sea', en: 'Survive the Sea' },
  { id: '6843474604', sv: 'Moon Dust Inc', en: 'Moon Dust Inc' },
  { id: '6843512242', sv: 'Last Fire: Survive the Night', en: 'Last Fire: Survive the Night' },
  { id: '6839119728', sv: 'Mobilfabriken: Tycoon', en: 'Smartphone Empire: Tycoon' },
  { id: '6840295031', sv: 'Imperium: Lagar & Nationer', en: 'Imperium: Laws & Nations' },
  { id: '6843678986', sv: '2011 Jupiter Incident Lite', en: '2011 Jupiter Incident Lite' },
];
