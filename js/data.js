// Spelets fasta data: parkens delar, klubbor, bollar, spår, dagens belöningar, smeknamn och «Fler spel».

// Parken: sex skogsdelar med 9 hål var. Kottar lagar nästa del (kostnad), och lagningen ger en sak.
// soon = byggs fortfarande av mossfolket (kommer i en uppdatering)
export const AREAS = {
  meadow: { name: ['Moss Meadow', 'Mossängen'], blurb: ['Soft grass, old logs and the first pines. Where every ranger starts.', 'Mjukt gräs, gamla stockar och de första granarna. Här börjar varje banvakt.'], cost: 0, col: '#4f8a3c' },
  brook: { name: ['Brook Bridge', 'Bäckbron'], blurb: ['A babbling brook cuts through the park. The old bridge needs new planks.', 'En porlande bäck skär genom parken. Den gamla bron behöver nya plankor.'], cost: 120, gift: { club: 'kvist' }, broken: ['The bridge is broken', 'Bron är trasig'], col: '#4a95b2' },
  mine: { name: ['Old Mine', 'Gamla gruvan'], blurb: ['Stone corridors, mine shafts and creaking turnstiles deep in the hill.', 'Stenkorridorer, gruvschakt och knarrande vändkors djupt inne i berget.'], cost: 220, gift: { ball: 'is' }, broken: ['The entrance has caved in', 'Ingången har rasat'], col: '#7a786d' },
  ruins: { name: ['The Ruins', 'Ruinen'], blurb: ['Ancient pillars where the forest folk once played. The moss folk are still clearing the rubble.', 'Uråldriga pelare där skogsfolket en gång spelade. Mossfolket röjer fortfarande bland stenarna.'], soon: true, col: '#a8a596' },
  marsh: { name: ['Misty Marsh', 'Dimkärret'], blurb: ['Boardwalks over still water. Coming in a later update.', 'Spänger över stilla vatten. Kommer i en senare uppdatering.'], soon: true, col: '#5a8f7a' },
  peak: { name: ['Pine Peak', 'Grantoppen'], blurb: ['The highest holes in the park, with a view over the whole forest. Coming later.', 'Parkens högsta hål, med utsikt över hela skogen. Kommer senare.'], soon: true, col: '#2f4b2a' },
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
  natt: { name: ['Night Ball', 'Nattboll'], cost: 200 },
  spok: { name: ['Ghost Ball', 'Spökboll'], season: true },
  svamp: { name: ['Toadstool Ball', 'Flugsvampsboll'], season: true },
};
export const BALL_ORDER = ['vit', 'kotte', 'mossa', 'glod', 'natt', 'guld', 'is', 'spok', 'svamp'];
export const TRAIL_INFO = {
  prickar: { name: ['Dots', 'Prickar'], cost: 0 },
  lov: { name: ['Leaves', 'Löv'], cost: 120 },
  eldflugor: { name: ['Fireflies', 'Eldflugor'], cost: 150 },
  gnistor: { name: ['Sparks', 'Gnistor'], season: true },
  bubblor: { name: ['Bubbles', 'Bubblor'], season: true },
};
export const TRAIL_ORDER = ['prickar', 'lov', 'eldflugor', 'gnistor', 'bubblor'];

// Dagens belöning: sju kort. Dag 7 i första veckan är Guldbollen, sedan kottar.
export const GIFTS = [{ cones: 10 }, { cones: 15 }, { cones: 20 }, { cones: 25 }, { cones: 40, rare: true }, { cones: 30 }, { cones: 60, ball: 'guld' }];

// Veckoturneringens priser (plats → kottar)
export const CUP_PRIZE = (p) => (p === 1 ? 120 : p === 2 ? 80 : p === 3 ? 60 : p <= 10 ? 30 : 15);

// Smeknamn ur en fast lista (ingen textinmatning)
export const NICK_A = ['Mossy', 'Swift', 'Quiet', 'Lucky', 'Sunny', 'Brave', 'Nimble', 'Merry', 'Steady', 'Clever', 'Gentle', 'Bold'];
export const NICK_B = ['Fox', 'Badger', 'Owl', 'Hare', 'Squirrel', 'Hedgehog', 'Deer', 'Wren', 'Beaver', 'Otter', 'Lynx', 'Robin'];

// «Fler spel från 8bitcat»: våra appar som är ute i App Store (ikonerna ligger i img/more/)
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
  { id: '6841989640', sv: 'Momiji: Lär dig japanska', en: 'Momiji: Learn Japanese' },
  { id: '6840662887', sv: 'Strength Stretching', en: 'Strength Stretching' },
  { id: '6821125548', sv: 'Pixelskolan: Matte & läxor', bara: 'sv' },
  { id: '6842198520', sv: 'Elprisprognos: Elpris idag', bara: 'sv' },
];
