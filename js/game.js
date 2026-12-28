/* Spielkern: Held, Gegner, Wellen, Fähigkeiten, Kamera, Partikel */
'use strict';
const SKILLS = {
  b1: { n: 'Nektarsichel', s: 'Fliegende Sichel, heilt dich', br: 0, r: 0, max: 1, act: 's1', d: 'Aktiv: Eine Blütensichel fliegt durch die Reihen und schenkt dir einen Teil des Schadens als Leben.' },
  b2: { n: 'Nektardurst', s: 'Treffer geben Leben zurück', br: 0, r: 1, max: 2, req: 'b1', d: 'Passiv: Jeder Treffer gibt etwas Leben zurück.' },
  b3: { n: 'Kräftiger Stiel', s: '+25 Leben', br: 0, r: 2, max: 3, req: 'b2', d: 'Passiv: +25 maximales Leben pro Stufe.' },
  b4: { n: 'Dreifache Sichel', s: 'Drei Sicheln statt einer', br: 0, r: 3, max: 1, req: 'b3', d: 'Nektarsichel wirft drei Sicheln im Fächer und lädt ein Drittel schneller.' },
  b5: { n: 'Letzte Blüte', s: 'Einmal pro Karte nicht sterben', br: 0, r: 4, max: 1, req: 'b4', d: 'Einmal pro Karte überlebst du den Todesstoß mit 40 % Leben und schleuderst alle zurück.' },
  b6: { n: 'Nektarsegen', s: '+12 Leben, heilt 30', br: 0, r: 5, max: 99, req: 'b5', d: 'Endlos steigerbar: +12 maximales Leben und sofort 30 Leben zurück.' },
  f1: { n: 'Blütenmal', s: 'Hiebe pflanzen Blüten. Vier davon platzen', br: 1, r: 0, max: 1, d: 'Passiv: Deine Hiebe pflanzen bis zu vier Blüten auf Gegner, jede erhöht deinen Schaden. Der nächste Treffer lässt alle vier platzen und reißt ein Stück Leben mit.' },
  f2: { n: 'Erblühen', s: 'Ultimate: Alle mit Blüten verwandeln sich', br: 1, r: 4, max: 1, req: 'f5', act: 'bloom', d: 'Ultimate: Die Zeit hält an, dann werden alle Gegner mit Blütenmal auf einmal zu Blumen. Braucht den vollen Balken.' },
  f3: { n: 'Tiefe Wurzeln', s: 'Platzende Blüten treffen härter', br: 1, r: 1, max: 2, req: 'f1', d: 'Passiv: Platzende Blüten machen 50 % mehr Schaden pro Stufe.' },
  f4: { n: 'Dornenranken', s: 'Fesselt und unterbricht alle um dich', br: 1, r: 2, max: 1, req: 'f3', act: 's2', d: 'Aktiv: Ranken fließen aus deinen Füßen, brechen jeden Angriff ab und fesseln alle Gegner um dich.' },
  f5: { n: 'Pollensturm', s: 'Blumen platzen, Ultimate lädt schneller', br: 1, r: 3, max: 1, req: 'f4', d: 'Verwandelte Gegner platzen auf und pflanzen Blüten auf ihre Nachbarn. Der Ultimate-Balken lädt 30 % schneller.' },
  f6: { n: 'Blütensegen', s: '+10 % Fähigkeitsschaden', br: 1, r: 5, max: 99, req: 'f2', d: 'Endlos steigerbar: +10 % Schaden mit allen Fähigkeiten.' },
  k1: { n: 'Scharfer Stahl', s: '+15 % Schwertschaden', br: 2, r: 0, max: 3, d: 'Passiv: +15 % Schwertschaden pro Stufe.' },
  k2: { n: 'Lilienwirbel', s: 'Wirble durch die Menge', br: 2, r: 2, max: 1, req: 'k5', act: 's3', d: 'Aktiv: Du drehst dich mit ausgestreckter Klinge durch die Menge. Laufen erlaubt.' },
  k3: { n: 'Schattenschritt', s: 'Ausweichen schneidet Gegner', br: 2, r: 3, max: 1, req: 'k2', d: 'Ausweichen reicht weiter und schneidet jeden, den du passierst.' },
  k4: { n: 'Vierter Schnitt', s: 'Kombo endet mit Druckwelle', br: 2, r: 4, max: 1, req: 'k3', d: 'Der letzte Hieb der Kombo löst eine Druckwelle aus.' },
  k5: { n: 'Schwertmond', s: 'Schwerter schlagen wie Blitze ein', br: 2, r: 1, max: 1, req: 'k1', act: 's4', d: 'Aktiv: Der Mond färbt sich tiefrot, sechs Sekunden lang schlagen Schwerter wie Blitze auf jeden Gegner nieder.' },
  k6: { n: 'Klingensegen', s: '+6 % Schwertschaden', br: 2, r: 5, max: 99, req: 'k4', d: 'Endlos steigerbar: +6 % Schaden mit jedem Hieb.' }
};
const ITEMS = { // Funde und Käufe, gelten für den ganzen Lauf und stapeln sich
  stein: { n: 'Wetzstein', s: '+12 % Schaden' }, dorn: { n: 'Hastdorn', s: '+10 % Angriffstempo' }, feder: { n: 'Windblüte', s: '+8 % Lauftempo' }, klee: { n: 'Glücksklee', s: '+7 % kritische Treffer' },
  flasche: { n: 'Nektarflasche', s: '+20 Leben, heilt voll' }, pollen: { n: 'Pollenbeutel', s: 'Fähigkeiten laden 10 % schneller' }, rinde: { n: 'Rindenschild', s: '8 % weniger Schaden' }, kelch: { n: 'Erntekelch', s: 'Jeder Sieg heilt 1 Leben' },
  kette: { n: 'Pollenkette', s: '15 % Chance: Treffer springt auf zwei Gegner' }, stachel: { n: 'Dornenpanzer', s: 'Angreifer verletzen sich an dir' }, samen: { n: 'Doppelsamen', s: '25 % Chance auf eine zweite Blüte' }
};
const it = k => run && run.items[k] || 0;
const price = k => Math.round((100 + 45 * run.stage) * (1 + .4 * it(k)) / 5) * 5;
const TYPES = {
  wander: { hp: 46, spd: 2.6, dmg: 13, sc: 1, L: { arm: 1.14, leg: 1.05 }, xp: 10, rng: 1.75, wind: .55, cd: 1.5 },
  sprint: { hp: 32, spd: 5.3, dmg: 10, sc: .96, L: { arm: 1.2, leg: 1.02, thin: .88 }, xp: 12, rng: 1.7, wind: .36, cd: 1.3 },
  long: { hp: 135, spd: 2, dmg: 28, sc: 1.16, L: { arm: 1.55, leg: 1.38, torso: 1.16, thin: .98 }, xp: 25, rng: 3, wind: .85, cd: 2.2 },
  thrower: { hp: 40, spd: 2.4, dmg: 14, sc: 1.02, L: { arm: 1.36, leg: 1.12 }, xp: 15, rng: 11, wind: .7, cd: 2.6 },
  shade: { hp: 52, spd: 3.3, dmg: 17, sc: 1.04, L: { arm: 1.32, leg: 1.2, thin: .9 }, xp: 20, rng: 1.9, wind: .42, cd: 2.2, ghost: .34 },
  shield: { hp: 105, spd: 1.95, dmg: 18, sc: 1.08, L: { arm: 1.1, leg: 1.04, thin: 1.06 }, xp: 24, rng: 2.1, wind: .72, cd: 2 },
  healer: { hp: 46, spd: 3.2, dmg: 9, sc: .98, L: { arm: 1.12, leg: 1.05, thin: .9 }, xp: 26, rng: 1.7, wind: 1.1, cd: 3 },
  sniper: { hp: 42, spd: 2.6, dmg: 24, sc: 1.04, L: { arm: 1.24, leg: 1.18, thin: .86 }, xp: 22, rng: 19, wind: 1.4, cd: 3 },
  boss: { hp: 640, spd: 2.8, dmg: 30, sc: 1.75, L: { arm: 1.36, leg: 1.16, thin: 1.06 }, xp: 160, rng: 3.7, wind: .8, cd: 1.5 }
};
const G = { state: 'load', time: 0, slow: 1, slowT: 0, stop: 0, shake: 0, set: { sens: 1, shake: 1, nums: 1, auto: 1, inv: 0, rot: 0 }, touch: false, best: { stage: 0, time: 0, kills: 0 } };
const I = { x: 0, z: 0, keys: {}, buf: {}, hold: {}, camX: 0, camY: 0 };

/* ---------- Posen des Helden ---------- */
const P = {
  idle: mk({ h: [0, -.28, 0], c: [.07, .12, 0], hd: [0, .16, 0], ar: [-.42, -.25, -.32], er: -.85, se: -.32, wr: [0, -.35, 0], al: [.12, 0, .34], el: -.62, tr: [.06, 0, -.16], kr: .22, tl: [-.28, 0, .1], kl: .3, pos: [0, -.035, 0] }),
  menu: mk({ h: [0, .1, 0], c: [-.04, -.1, 0], hd: [.02, .1, 0], ar: [-.05, 0, -.5], er: -1.3, se: 1.4, wr: [0, -.95, 0], al: [.1, 0, .42], el: -.75, tr: [-.05, 0, -.16], kr: .08, tl: [.05, 0, .14], kl: .1 }),
  win: mk({ c: [-.2, .2, 0], hd: [-.2, 0, 0], ar: [-2.7, 0, -.35], er: -.3, se: 1.4, al: [.2, 0, .5], el: -.9, tr: [0, 0, -.2], tl: [0, 0, .2] }),
  a1w: mk({ h: [0, -.35, 0], c: [.05, -.75, 0], hd: [0, .7, 0], ar: [-1.45, -1.05, 0], er: -.75, se: .25, al: [-.5, .4, .4], el: -1, tr: [.35, 0, -.15], kr: .45, tl: [-.55, 0, .1], kl: .5, pos: [0, -.09, 0] }),
  a1e: mk({ h: [0, .3, 0], c: [.22, .75, 0], hd: [0, -.6, 0], ar: [-1.25, 1.15, 0], er: -.12, se: -.1, al: [.5, 0, .7], el: -.7, tr: [.6, 0, -.1], kr: .35, tl: [-.75, 0, .12], kl: .75, pos: [0, -.13, .05] }),
  a2w: mk({ h: [0, .35, 0], c: [.1, .85, 0], hd: [0, -.7, 0], ar: [-1.35, 1.2, 0], er: -.9, se: .1, al: [.3, 0, .5], el: -.8, tr: [-.3, 0, -.12], kr: .4, tl: [.3, 0, .12], kl: .4, pos: [0, -.08, 0] }),
  a2e: mk({ h: [0, -.3, 0], c: [.15, -.65, 0], hd: [0, .55, 0], ar: [-1.4, -1.25, 0], er: -.05, se: .1, al: [-.4, 0, .8], el: -.7, tr: [-.75, 0, -.12], kr: .75, tl: [.55, 0, .1], kl: .3, pos: [0, -.13, .05] }),
  a3w: mk({ h: [0, -.1, 0], c: [-.35, -.2, 0], hd: [.2, .1, 0], ar: [-2.95, 0, -.25], er: -.8, se: 2.3, sr: 1.57, al: [-2.7, 0, .3], el: -1, tr: [.3, 0, -.12], kr: .5, tl: [-.6, 0, .1], kl: .8, pos: [0, .1, 0] }),
  a3e: mk({ h: [.1, .1, 0], c: [.62, .1, 0], hd: [-.4, 0, 0], ar: [-.85, .25, 0], er: -.1, se: -.45, sr: 1.57, al: [-.6, -.2, .2], el: -.4, tr: [.65, 0, -.12], kr: .5, tl: [-.95, 0, .12], kl: 1, pos: [0, -.24, .1] }),
  spin: mk({ c: [.1, -.35, 0], hd: [0, .3, 0], ar: [-1.5, -.75, 0], er: -.05, se: 0, al: [-1.4, .7, .2], el: -.2, tr: [-.35, 0, -.25], kr: .55, tl: [.2, 0, .25], kl: .5, pos: [0, -.14, 0] }),
  hw: mk({ h: [0, -.7, 0], c: [.1, -.95, 0], hd: [0, 1.2, 0], ar: [-1.3, -1.35, -.2], er: -.7, se: .8, al: [-.9, .8, .3], el: -.8, tr: [.4, 0, -.2], kr: .75, tl: [-.7, 0, .2], kl: .85, pos: [0, -.2, 0] }),
  he: mk({ h: [0, .6, 0], c: [.3, 1, 0], hd: [0, -1, 0], ar: [-1.35, 1.35, 0], er: 0, se: .15, al: [.8, 0, .8], el: -.4, tr: [.75, 0, -.2], kr: .3, tl: [-1, 0, .2], kl: 1.05, pos: [0, -.26, .15] }),
  up: mk({ c: [-.25, 0, 0], hd: [-.35, 0, 0], ar: [-3, 0, -.12], er: -.05, se: 1.55, al: [-.3, 0, 1.2], el: -.3, tr: [.1, 0, -.18], kr: .1, tl: [-.15, 0, .18], kl: .2, pos: [0, .02, 0] }),
  plant: mk({ h: [.15, 0, 0], c: [.5, 0, 0], hd: [.2, 0, 0], ar: [-1.35, .3, 0], er: -.6, se: -1.5, al: [-1.35, -.3, 0], el: -.6, tr: [.5, 0, -.12], kr: 1.6, tl: [-1.35, 0, .15], kl: 1.45, pos: [0, -.42, 0] }),
  roll: mk({ h: [.5, 0, 0], c: [.55, -.3, 0], hd: [-.5, .2, 0], ar: [.5, -.6, -.5], er: -.4, se: -.3, al: [.7, 0, .6], el: -.6, tr: [1.05, 0, -.1], kr: .3, tl: [-1.05, 0, .1], kl: .7, pos: [0, -.22, 0] }),
  hurt: mk({ h: [-.15, .2, 0], c: [-.35, .3, 0], hd: [.3, 0, 0], ar: [-.7, -.6, -.6], er: -.6, se: .2, al: [-.6, 0, .9], el: -.8, tr: [-.3, 0, -.15], kr: .5, tl: [.35, 0, .15], kl: .2, pos: [0, -.06, -.05] }),
  dead: mk({ h: [-1.5, .2, 0], c: [-.05, 0, 0], hd: [-.1, .5, 0], ar: [-.2, 0, -1.2], er: -.3, wr: [.3, 0, 0], al: [-.1, 0, 1], el: -.4, tr: [-.1, 0, -.25], kr: .2, tl: [-.5, 0, .2], kl: .9, pos: [0, -.86, 0] })
};
const ATK = {
  l1: { d: .4, k: [[0, 'a1w'], [.16, 'a1w'], [.5, 'a1e'], [1, 'a1e']], hit: [.33], tr: [.16, .62], lun: 1.1, arc: 1.5, rng: 2.35, dmg: 14, kb: 2.4, snd: 'swing' },
  l2: { d: .38, k: [[0, 'a2w'], [.16, 'a2w'], [.5, 'a2e'], [1, 'a2e']], hit: [.33], tr: [.16, .62], lun: 1.1, arc: 1.5, rng: 2.35, dmg: 15, kb: 2.4, snd: 'swing' },
  l3: { d: .46, k: [[0, 'a3w'], [.26, 'a3w'], [.52, 'a3e'], [1, 'a3e']], hit: [.42], tr: [.26, .62], lun: 1.4, arc: 1.2, rng: 2.7, dmg: 22, kb: 3.4, snd: 'swing' },
  l4: { d: .62, k: [[0, 'spin'], [1, 'spin']], spin: 1, hit: [.25, .55], tr: [.05, .85], lun: 1.2, arc: 3.2, rng: 2.5, dmg: 17, kb: 5, snd: 'heavy' }
};
/* Posen der Gegner */
const Q = {
  stand: mk({ h: [.05, 0, 0], c: [.2, 0, .06], hd: [-.1, 0, .22], ar: [-.12, 0, -.08], er: -.2, wr: [.1, 0, 0], al: [.05, 0, .1], el: -.12, tr: [-.05, 0, -.04], kr: .1, tl: [.03, 0, .04], kl: .06 }),
  wind: mk({ c: [-.25, -.5, 0], hd: [.1, .4, .3], ar: [-2.6, -.3, -.4], er: -.7, wr: [-.5, 0, 0], al: [-.6, 0, .5], el: -.8, tr: [.2, 0, -.1], kr: .3, tl: [-.35, 0, .1], kl: .3, pos: [0, -.03, -.04] }),
  strike: mk({ h: [.15, .2, 0], c: [.6, .6, 0], hd: [-.35, -.3, .1], ar: [-1.0, .7, 0], er: -.05, wr: [.2, 0, 0], al: [.4, 0, .5], el: -.4, tr: [.5, 0, -.1], kr: .4, tl: [-.7, 0, .1], kl: .75, pos: [0, -.12, .1] }),
  both: mk({ c: [-.4, 0, 0], hd: [.1, 0, 0], ar: [-2.9, 0, -.35], er: -.4, al: [-2.9, 0, .35], el: -.4, tr: [.15, 0, -.15], kr: .3, tl: [-.2, 0, .15], kl: .3 }),
  slam: mk({ h: [.35, 0, 0], c: [.95, 0, 0], hd: [-.7, 0, 0], ar: [-1.1, .1, 0], er: 0, al: [-1.1, -.1, 0], el: 0, tr: [-.6, 0, -.2], kr: 1.1, tl: [-.6, 0, .2], kl: 1.1, pos: [0, -.32, 0] }),
  tw: mk({ c: [-.15, -.6, 0], hd: [0, .5, .1], ar: [-1.9, -.9, -.4], er: -1.3, wr: [-.5, 0, 0], al: [-1.2, 0, .1], el: -.2, tr: [.3, 0, -.1], kr: .3, tl: [-.3, 0, .1], kl: .2 }),
  te: mk({ c: [.4, .5, 0], hd: [0, -.4, 0], ar: [-1.3, .4, 0], er: 0, al: [.4, 0, .3], el: -.4, tr: [.4, 0, -.1], kr: .3, tl: [-.5, 0, .1], kl: .5, pos: [0, -.05, 0] }),
  stag: mk({ h: [-.2, .3, 0], c: [-.45, .3, 0], hd: [-.3, 0, .3], ar: [-.8, -.4, -.8], er: -.5, al: [-.9, .4, .8], el: -.5, tr: [-.4, 0, -.1], kr: .5, tl: [.4, 0, .1], kl: .2, pos: [0, -.05, -.05] }),
  bound: mk({ c: [.1, .3, .15], hd: [-.5, .3, .3], ar: [-.4, .5, .1], er: -1.4, al: [.3, -.3, -.1], el: -1.2, tr: [.1, 0, .03], kr: .3, tl: [-.15, 0, -.03], kl: .4, pos: [0, -.08, 0] }),
  bloom: mk({ h: [-.1, 0, 0], c: [-.55, 0, 0], hd: [-.75, 0, 0], ar: [-2.3, 0, -.9], er: -.15, wr: [-.4, 0, 0], al: [-2.3, 0, .9], el: -.15, tr: [.1, 0, -.02], kr: .15, tl: [.1, 0, .02], kl: .15 }),
  dead: mk({ h: [-1.5, .3, 0], c: [.05, 0, 0], hd: [-.2, .7, 0], ar: [-.6, 0, -1.3], er: -.5, al: [-.2, 0, 1.4], el: -.7, tr: [-.3, 0, -.2], kr: .8, tl: [0, 0, .3], kl: .2, pos: [0, -.88, 0] }),
  kneel: mk({ h: [.05, 0, 0], c: [-.3, .1, 0], hd: [-.6, .15, .1], ar: [-.2, 0, -.5], er: -.35, al: [-.1, 0, .5], el: -.3, tr: [-.55, 0, -.16], kr: 2.15, fr: .7, tl: [-.4, 0, .16], kl: 2.05, fl: .7, pos: [0, -.44, 0] }),
  climb: mk({ c: [.7, 0, 0], hd: [-.6, 0, .2], ar: [-1.4, 0, -.3], er: -.4, al: [-1.1, 0, .3], el: -.6, tr: [-.7, 0, 0], kr: 1.3, tl: [.2, 0, 0], kl: .8, pos: [0, -.3, 0] })
};
let R3, World, Models = {}, HM, hero, foes = [], parts = [], decals = [], fxs = [], shots = [], drops = [], blades = [], flowers = [], floats = [], trail = [], ghosts = [], spikes = [];
const cam = { yaw: Math.PI, pitch: .36, dist: 6.4, gy: 0, x: 0, y: 1.3, z: 0, man: 0 };
let run = null;
const lv = k => run ? run.sk[k] || 0 : 0;

/* ---------- Partikel ---------- */
function part(o) { if (parts.length > 900) parts.shift(); parts.push(Object.assign({ x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, g: 9, s: .04, l: .7, r: rnd(TAU), vr: 0, k: 0, c: [.6, .05, .1], em: 0, asp: 1, dr: 0 }, o, { t: 0 })); }
const PE = [[.72, .1, .2], [.86, .2, .28], [.55, .05, .14], [.95, .5, .5]];
function bloss(x, y, z, n, dx = 0, dz = 0, f = 1) { for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(.6, 3) * f; part({ x, y, z, vx: Math.cos(a) * s * .8 + dx * rnd(1, 4), vy: rnd(.8, 3.4), vz: Math.sin(a) * s * .8 + dz * rnd(1, 4), g: 4, dr: 1.5, s: rnd(.05, .095), l: rnd(.8, 1.6), k: 1, vr: rnd(-7, 7), c: pick(PE), asp: rnd(.5, .7), stain: Math.random() < .3 }); } }
function fallen(x, z, s, n = 1) { for (let i = 0; i < n; i++) { if (decals.length > 150) decals.shift(); const a = rnd(TAU), r = Math.sqrt(Math.random()) * s; decals.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, s: rnd(.07, .13), r: rnd(TAU), t: 0, l: rnd(9, 14), c: pick(PE) }); } }
function petals(x, y, z, n, f = 1) { for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(.5, 3.6) * f; part({ x, y: y + rnd(-.5, .6), z, vx: Math.cos(a) * s, vy: rnd(.5, 4) * f, vz: Math.sin(a) * s, g: 2.4, dr: 1.4, s: rnd(.055, .11), l: rnd(1.1, 2.6), k: 1, vr: rnd(-7, 7), c: pick(PE), asp: rnd(.45, .8), em: Math.random() < .3 ? 1 : 0 }); } }
function sparks(x, y, z, n, c = [1, .8, .7]) { for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(2, 6); part({ x, y, z, vx: Math.cos(a) * s, vy: rnd(-1, 4), vz: Math.sin(a) * s, g: 8, s: rnd(.018, .036), l: rnd(.15, .4), c, em: 1 }); } }
const ring = (x, z, r, d, c, w = .3, y = .05) => fxs.push({ k: 'ring', x, y, z, r, d, c, w, t: 0 });
const float = (x, y, z, s, c, big) => { if (G.set.nums || big === 2) { if (floats.length > 40) floats.shift(); floats.push({ x: x + rnd(-.25, .25), y, z: z + rnd(-.25, .25), s: '' + s, c, big, t: 0 }); } };
/* Große Effekte: o = Ausrichtung (g Boden, b zur Kamera, v Säule) */
const fxAdd = (mode, x, y, z, r, d, c, o = 'g', e = {}) => { if (fxs.length > 90) fxs.shift(); fxs.push(Object.assign({ k: 'fx', mode, x, y, z, r, d, c, o, t: 0, a: 1.3, grow: .25, rot: rnd(TAU), spin: 0 }, e)); };
const rune = (x, z, r, d, c = [.95, .2, .34]) => fxAdd(6, x, .06, z, r, d, c, 'g', { spin: 1.6, grow: .3 });
const star = (x, y, z, r, c = [1, .35, .4]) => fxAdd(7, x, y, z, r, .2, c, 'b', { grow: 0, a: 1.6 });
const beam = (x, z, w, h, d, c = [.95, .15, .3]) => fxAdd(8, x, 0, z, w, d, c, 'v', { h, grow: 0, a: 1.5 });
const lily = (x, z, r, d, c = [.86, .1, .24]) => fxAdd(9, x, .08, z, r, d, c, 'g', { spin: .5, grow: .75 });
const crack = (x, z, r, d = .9, c = [.95, .2, .16]) => fxAdd(10, x, .045, z, r, d, c, 'g', { grow: .12, a: 1.6 });
function swirl(x, z, r, n, up = 2.5) { for (let i = 0; i < n; i++) { const a = rnd(TAU), q = r * rnd(.5, 1.1), v = rnd(5, 9); part({ x: x + Math.cos(a) * q, y: rnd(.1, 1.8), z: z + Math.sin(a) * q, vx: -Math.sin(a) * v, vz: Math.cos(a) * v, vy: rnd(.5, up), g: .4, dr: 1.1, s: rnd(.06, .12), l: rnd(.7, 1.6), k: 1, vr: rnd(-8, 8), c: pick(PE), asp: rnd(.5, .8), em: Math.random() < .5 ? 1 : 0 }); } }
const ghost = (l = .32, c = [.85, .08, .22]) => { if (ghosts.length < 14) ghosts.push({ y: gy(hero.x, hero.z), B: new Float32Array(hero.rig.B), t: 0, l, c }); };
const punch = v => G.punch = Math.max(G.punch || 0, v * Math.min(1, G.set.shake));
const shake = v => G.shake = Math.max(G.shake, v * G.set.shake);

/* ---------- Held ---------- */
function newHero() { return { x: 0, z: 3, yaw: Math.PI, y: 0, vx: 0, vz: 0, hp: 100, st: 'move', t: 0, combo: 0, comboT: 0, pose: new Float32Array(P.idle), prev: new Float32Array(P.idle), ph: 0, inv: 0, cd: { s1: 0, s2: 0, s3: 0, s4: 0, dodge: 0 }, lean: 0, sq: 0, py: Math.PI, hv0: 0, hv1: 0, gauge: 0, hitCd: 0, streak: 0, streakT: 0, regen: 0, buff: {}, flash: 0, spin: 0, rig: new Rig(HM), sway: 0 }; }
const maxHp = () => Math.round((100 + (run ? run.lvl - 1 : 0) * 3 + it('flasche') * 20 + UB('herz')) * (sg('riese') ? 1.5 : 1) * (sg('glas') ? .5 : 1));
const tempo = () => 1 + (sg('wind') ? .3 : 0) + (run ? Math.min(.12, run.lvl * .002) : 0) + (hero.boost > 0 ? .25 : 0) + it('feder') * .08 + UB('schritt') / 100;
const gy = (x, z) => World.gy(x, z);
const CDS = { s1: () => lv('b4') ? 4 : 6, s2: () => 10, s3: () => 8, s4: () => 34 };
function startRun(goal = 'horde', th) {
  hero = newHero(); clearAll(); G.punch = 0; Meta.preview(); Meta.look();
  run = { D: 1, mt: 0, drain: 0, garden: null, stage: 1, path: [], arm: Meta.has('arm'), aki: false, w: {}, alt: {}, lo: Meta.kit(Meta.has('arm')), sum: 0, tp: 'idle', ch: 0, need: 0, prompt: '', spawnT: 0, kills: 0, ess: 0, lvl: 1, xp: 0, sk: { f1: 1 }, rk: {}, wp: 0, sg: {}, opened: 0, left: 150, phase: 'break', t: 3.4, items: {}, last: false, moon: 0, moonT: 0, time: 0, dealt: 0, planted: 0 };
  run.ess = UB('beutel'); if (U('knospe')) giveSkill('s1'); booms = []; echos = []; for (let i = 0; i < U('erbe'); i++) { const k = pick(Object.keys(ITEMS)); run.items[k] = it(k) + 1; } hero.hp = maxHp(); G.state = 'play'; G.slow = 1; R3.red = 0; Sound.mode('calm'); I.buf = {}; UI.show(null); UI.arm(); UI.tut(null); const tu = tutWanted(); if (tu) { goal = 'horde'; th = THEMES[0]; } enter(goal, th || pick(THEMES)); if (tu) startTut();
}
function enter(goal, th) { useMap(th); run.opened = 0; run.swarm = 0; run.swt = 0; run.pickT = 0; place(); G.aim = null; run.path.push({ goal, th }); arrive(); setGoal(goal); }
function place() { const [x, z, a] = World.start; Object.assign(hero, { x, z, yaw: a, vx: 0, vz: 0, st: 'move' }); cam.x = x; cam.z = z; cam.yaw = a; cam.gy = gy(x, z); World.flood(x, z); }
function heal(n, show) { if (hero.st === 'dead') return; const b = hero.hp; hero.hp = Math.min(maxHp(), hero.hp + n); if (show && hero.hp - b >= 1) float(hero.x, 2.1, hero.z, '+' + Math.round(hero.hp - b), '#9be05a'); }
function gauge() { }
const faceDir = () => [Math.sin(hero.yaw), Math.cos(hero.yaw)];
function inputDir() {
  let x = I.x, z = I.z; const K = I.keys; if (K.KeyW) z += 1; if (K.KeyS) z -= 1; if (K.KeyA) x -= 1; if (K.KeyD) x += 1; const l = Math.hypot(x, z); if (l < .12) return null; const s = Math.min(1, l); x /= l; z /= l;
  const dx = Math.sin(cam.yaw), dz = Math.cos(cam.yaw); return { x: (dx * z - dz * x), z: (dz * z + dx * x), s };
}
function nearest(x, z, r, dir, cone = 3.2) { let b = null, bd = 1e9; for (const f of foes) { if (!alive(f)) continue; const dx = f.x - x, dz = f.z - z, d = Math.hypot(dx, dz) - f.rad; if (d > r) continue; const a = dir === undefined ? 0 : Math.abs(angDiff(dir, Math.atan2(dx, dz))); if (a > cone) continue; const s = d + a * 1.3; if (s < bd) { bd = s; b = f; } } return b; }
function aim() { // nächster erreichbarer Gegner, den markiert auch der Zielpfeil
  if (G.free) return null; // bei freier Kamera zählt nur die Blickrichtung
  let b = null, bd = 1e9; for (const f of foes) { if (!alive(f) || f.dis > .7 || f.st === 'rise') continue; const dx = f.x - hero.x, dz = f.z - hero.z, q = Math.hypot(dx, dz) - f.rad; if (q > (isGun() ? 12.5 : 6.5)) continue; const s = q + Math.abs(angDiff(hero.yaw, Math.atan2(dx, dz))) * .35 - (f === G.aim ? .7 : 0); if (s < bd) { bd = s; b = f; } }
  return b;
}
const reach = f => Math.hypot(f.x - hero.x, f.z - hero.z) - f.rad;
const inView = () => foes.some(f => alive(f) && f.st !== 'rise' && reach(f) < 2.7 && Math.abs(angDiff(cam.yaw, Math.atan2(f.x - hero.x, f.z - hero.z))) < 1.3);
// Schwertmond: reihum jeder Gegner, das Schwert fährt senkrecht wie ein Blitz herab
function skyStrike(k) {
  const h = hero, A = foes.filter(f => alive(f) && f.st !== 'rise' && Math.hypot(f.x - h.x, f.z - h.z) < 18); k.hit = k.hit || new Set(); let L = A.filter(f => !k.hit.has(f)); if (!L.length) { k.hit.clear(); L = A; }
  const f = L.length ? L.reduce((a, b) => Math.hypot(a.x - h.x, a.z - h.z) < Math.hypot(b.x - h.x, b.z - h.z) ? a : b) : null; if (f) k.hit.add(f); const an = rnd(TAU), r = rnd(2, 8), x = f ? f.x : h.x + Math.cos(an) * r, z = f ? f.z : h.z + Math.sin(an) * r;
  const P = []; for (let i = 0; i <= 9; i++) { const w = i % 9 ? 1 : 0; P.push([rnd(-.75, .75) * w, 13 * (1 - i / 9) + .1, rnd(-.75, .75) * w]); } const m = P[3], s = rnd(1) < .5 ? -1 : 1;
  blades.push({ bolt: P, side: [m, [m[0] + s * rnd(.8, 1.4), m[1] - 1.6, m[2]], [m[0] + s * rnd(1.4, 2.4), m[1] - 3, m[2]]], f, x0: x + .45, y0: 14, z0: z + .3, x, z, t: 0, d: .13, age: 0, land: false }); k.kick = 1;
}
function drawBolts(S) {
  const seg = (b, p, q, w, c) => { const x = b.x + (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2, z = b.z + (p[2] + q[2]) / 2, u = [(q[0] - p[0]) * .53, (q[1] - p[1]) * .53, (q[2] - p[2]) * .53], v = [S.cam[0] - x, 0, S.cam[2] - z]; let r = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...r) || 1; r = r.map(n => n / l * w); S.fx.push({ mode: 12, m: new Float32Array([r[0], r[1], r[2], 0, u[0], u[1], u[2], 0, 0, 0, 1, 0, x, y, z, 1]), c }); };
  for (const b of blades) if (b.bolt && b.age < .3) { const k = b.age < .07 ? 1 : 1 - (b.age - .07) / .23, c = [1, .32, .4, k]; for (let i = 0; i < 9; i++) seg(b, b.bolt[i], b.bolt[i + 1], .06 + .11 * k, c); for (let i = 0; i < 2; i++) seg(b, b.side[i], b.side[i + 1], .03 + .05 * k, c); }
}
const armed = () => !(run && run.sky); // Schwert steht gerade am Himmel?
function begin(name) {
  const a = { ...ATK[name], d: ATK[name].d / (1 + it('dorn') * .1 + run.wp * .03 + (run.aki ? .05 : 0)) }; let dir = G.free ? cam.yaw : hero.yaw; const t = G.aim = aim();
  if (t) dir = Math.atan2(t.x - hero.x, t.z - hero.z); hero.st = 'atk'; hero.t = 0; hero.atk = a; hero.an = name; hero.dir = dir; hero.hi = 0; hero.tgt = t; hero.snd = false; hero.from = new Float32Array(hero.pose);
}
function press(b) { I.buf[b] = b === 'use' ? .8 : .28; }
const took = b => { if (I.buf[b] > 0) { I.buf[b] = 0; return true; } return false; };
function tryAct() { // liefert true, wenn eine Aktion beginnt
  const h = hero;
  if (I.buf.dodge > 0 && h.cd.dodge <= 0) { took('dodge'); const d = inputDir(); h.st = 'dodge'; h.t = 0; h.dir = d ? Math.atan2(d.x, d.z) : h.yaw + Math.PI; h.back = !d; h.cd.dodge = sg('wind') ? .06 : .5; h.inv = Math.max(h.inv, .34); h.cut = new Set(); h.gt = 0; Sound.play('dodge'); petals(h.x, .7, h.z, 7, .5); return true; }
  for (const k of KITS) if (I.buf[k] > 0) { took(k); if (castSlot(k)) return true; }
  return false;
}
function cast(k, d) { hero.st = 'cast'; hero.t = 0; hero.ck = k; hero.cdur = d; hero.did = 0; hero.from = new Float32Array(hero.pose); const t = nearest(hero.x, hero.z, 12, hero.yaw, 3.2); const i = inputDir(); hero.dir = G.free ? cam.yaw : k === 's1' ? (t ? Math.atan2(t.x - hero.x, t.z - hero.z) : i ? Math.atan2(i.x, i.z) : hero.yaw) : hero.yaw; if (k === 'bloom') { hero.inv = 1.3; Sound.play('petal'); } if (k === 's3' && (!isGun() || run.alt.s3)) { Sound.play('spin'); } if (k !== 's1' && k !== 'bloom' && !G.free && (isGun() || run.alt[k])) hero.dir = i ? Math.atan2(i.x, i.z) : t ? Math.atan2(t.x - hero.x, t.z - hero.z) : hero.yaw; hero.bt = t; hero.cut = new Set(); if (k === 's4') { hero.inv = 1.3; Sound.play(isGun() ? 'pump' : 'moon'); } }
const alive = f => f.st !== 'dead' && f.st !== 'bloom' && f.st !== 'rose';
function dmgMul() { return (1 + run.wp * .16) * (1 + (run.lvl - 1) * .02) * (sg('glas') ? 2 : 1) * (sg('riese') ? 1.3 : 1) * (1 + lv('k1') * .15) * (1 + it('stein') * .12) * (1 + lv('k6') * .06) * (1 + UB('stahl') / 100) * (hero.buff.dmg > 0 ? 2 : 1); }
const skMul = () => dmgMul() * (1 + .35 * Math.max(0, rk(hero.cs) - 1)) * (1 + lv('f6') * .1) * (1 + UB('saat') / 100);
function hitArc(a) {
  let n = 0; for (const f of foes) { if (!alive(f) || f.st === 'rise' && f.t < .6) continue; const dx = f.x - hero.x, dz = f.z - hero.z, d = Math.hypot(dx, dz); if (d - f.rad > a.rng * hsc()) continue; if (d > .9 && Math.abs(angDiff(hero.yaw, Math.atan2(dx, dz))) > a.arc + f.rad * .3) continue; hurtFoe(f, a.dmg * dmgMul() * (run.aki && !isGun() ? 1.22 : 1) * rnd(.9, 1.12), { light: hero.an === 'l3', kb: a.kb, dx: dx / (d || 1), dz: dz / (d || 1), brk: a.break, bleed: 1 }); n++; }
  if (n) { G.stop = a.break ? .085 : hero.an === 'l3' ? .025 : .045; shake(a.break ? .34 : hero.an === 'l3' ? .06 : .16); }
  return n;
}
const MARKS = 4;
function hurtFoe(f, dmg, o = {}) {
  if (!alive(f)) return; if (f.type === 'shield' && guard(f, o)) { dmg *= .1; o = { ...o, light: 1, kb: 0, bleed: 0, noLeech: 1, held: 1 }; } if (f.bleed) dmg *= 1 + f.bleed * .05; if (o.wet && f.soak > 0) dmg *= 1.25; const crit = Math.random() < .1 + it('klee') * .07 + run.wp * .02 + (sg('auge') ? .25 : 0), boss = f.type === 'boss', tank = boss || f.elite || f.type === 'long'; if (crit) dmg *= sg('auge') ? 2.7 : 1.8; if (hero.buff.one > 0 && !tank) dmg = f.hp + 1;
  let burst = false; if (lv('f1') && o.bleed) { if (f.bleed >= MARKS) { burst = true; f.bleed = 0; dmg += (Math.min(f.max * (boss ? .05 : .28), 60 + run.D * 45) + 18) * (1 + lv('f3') * .5); } else { f.bleed = Math.min(MARKS, f.bleed + o.bleed + (Math.random() < it('samen') * .25 ? 1 : 0)); f.bleedT = 14; } }
  f.hp -= dmg; run.dealt += dmg; f.flash = o.wet ? Math.max(f.flash, .4) : 1;
  const dx = o.dx || 0, dz = o.dz || 0, m = boss ? .12 : tank ? .4 : 1; f.kx += dx * (o.kb || 0) * m; f.kz += dz * (o.kb || 0) * m;
  if (burst) { lily(f.x, f.z, 2.1 * f.sc, .45); star(f.x, 1.2 * f.sc, f.z, 2, [1, .45, .55]); petals(f.x, 1.2 * f.sc, f.z, 22, 1.2); Sound.play('petal'); Sound.play('crit'); shake(.22); G.stop = .06; }
  if (!o.wet || crit) bloss(f.x, 1.15 * f.sc, f.z, crit ? 14 : o.light ? 4 : 8, dx, dz); if (!o.light) sparks(f.x - dx * .3, 1.2 * f.sc, f.z - dz * .3, 5); if (!o.light || crit) star(f.x - dx * .25, 1.2 * f.sc, f.z - dz * .25, crit ? 1.4 : .75, crit ? [1, .75, .25] : [1, .3, .38]); if (o.wet && !crit) Sound.play('splash'); else Sound.play(crit ? 'crit' : 'hit'); if (!(o.wet && o.chain && !crit)) float(f.x, 1.95 * f.sc, f.z, Math.round(dmg), burst ? '#ff8fa0' : crit ? '#ffd76a' : '#f6e9dc', burst || crit ? 1 : 0);
  if (it('kette') && !o.chain && Math.random() < it('kette') * .15) { let n = 0; for (const q of foes) if (q !== f && alive(q) && n < 2 && Math.hypot(q.x - f.x, q.z - f.z) < 5) { n++; const a = Math.atan2(q.x - f.x, q.z - f.z); for (let i = 0; i < 7; i++) part({ x: lerp(f.x, q.x, i / 7), y: 1.2, z: lerp(f.z, q.z, i / 7), g: 0, s: .07, k: 1, c: [1, .85, .35], em: 1, l: .35, asp: .6, r: a }); hurtFoe(q, dmg * .6, { chain: 1, bleed: 1 }); } }
  if (lv('b2') && !o.noLeech) heal((o.wet ? .13 : .35) * lv('b2')); if (o.drain && run.drain > 0) { const q = Math.min(run.drain, dmg * .12); run.drain -= q; heal(q, true); }
  hero.streak++; hero.streakT = 2.6; gauge(o.wet ? .42 : 1.1);
  if (f.st !== 'rise' && !boss && !o.held && (!tank || o.brk) && (o.brk || (f.poise = (f.poise || 0) + 1) < 2 && f.st !== 'wind' && f.st !== 'strike')) { f.st = 'stag'; f.t = 0; f.stagD = f.broke > 4.5 ? 1.5 : o.brk ? .7 : .3; f.tok = false; }
  if (!o.held) onHit(f, dmg, o); if (f.hp <= 0) kill(f, o);
}
const inGate = f => run.tp === 'active' && Math.hypot(f.x - World.tp.x, f.z - World.tp.z) < 9;
function kill(f, o = {}) {
  if (f.st === 'dead' || f.st === 'bloom' || f.st === 'rose') return;
  const boss = f.type === 'boss', tank = boss || f.elite || f.type === 'long', gate = inGate(f); f.st = tank ? 'rose' : o.flower || gate ? 'bloom' : 'dead'; f.t = 0; f.tok = false; f.hp = 0; f.root = 0; f.air = 0; run.kills++; goalKill(f); if (it('kelch')) heal(it('kelch')); const q = TYPES[f.type].xp * (f.elite ? 2.5 : 1) * (1 + (run.D - 1) * .12); if (sg('knall') && booms.length < 12) booms.push({ x: f.x, z: f.z, d: f.max * .3 + 8 }); gainXp(q); if (!run.swarm) run.ess += Math.max(1, Math.round((sg('gold') ? 1.6 : 1) * TYPES[f.type].xp * (f.elite ? 2.5 : 1) * (1 + Math.min(7, run.D - 1) * .06) * .38));
  if (tank) { Sound.play('vine'); Sound.play('kill'); run.planted++; } else if (f.st === 'bloom') { petals(f.x, 1, f.z, 12, .6); beam(f.x, f.z, .55 * f.sc, 6, .75, [1, .3, .45]); lily(f.x, f.z, 1.7 * f.sc, .9); } else { Sound.play('kill'); bloss(f.x, 1.2 * f.sc, f.z, 18, o.dx || 0, o.dz || 0, 1.25); } gauge(1.6);
  if (gate && !boss && run.ch < .6) { const w = (f.elite ? 3 : f.type === 'long' ? 2 : 1) / run.gneed * .6; run.ch = Math.min(.6, run.ch + w); growGarden(f.x, f.z, run.ch); ring(World.tp.x, World.tp.z, 9, .5, [1, .5, .6, 1], .12); }
  if (f.trial && !foes.some(q => q.trial === f.trial && alive(q))) { f.trial.st = 'used'; dropItem(f.x, f.z); Sound.play('level'); }
  if (boss) { run.need--; run.ch = Math.min(1, run.ch + .4 / run.nboss); growGarden(World.tp.x, World.tp.z, run.ch); G.slow = .25; G.slowT = 1.1; shake(.8); Sound.play('roar'); dropItem(f.x, f.z); }
  else if (f.elite && Math.random() < .3 || Math.random() < .008) drop(f.x, f.z);
}
/* Garten im Torkreis: jeder Sieg pflanzt Blumen rund um den Gefallenen */
function plotGarden() { const T = World.tp, L = []; for (let i = 0; i < 330; i++) { const r = 1.9 + 6.9 * Math.sqrt(i / 330), a = i * 2.39996, x = T.x + Math.cos(a) * r, z = T.z + Math.sin(a) * r; if (World.wk(x, z) < -.15) { const A = World.beds.map((q, k) => [k, r >= q.lo && r <= q.hi ? q.w * (.35 + 1.3 * Math.sin(x * .9 + k * 2.4) ** 2) : 0]); let v = rnd(A.reduce((n, q) => n + q[1], 0)), k = 0; for (const [i, w] of A) { v -= w; if (v <= 0) { k = i; break; } } L.push({ x: x + rnd(-.12, .12), z: z + rnd(-.12, .12), y: rnd(TAU), s: rnd(.75, 1.4) * (r > 7.6 ? .85 : 1), t: null, k }); } } run.garden = L; }
function growGarden(x, z, ch) { const L = run.garden, on = L.filter(q => q.t !== null).length, n = Math.round(L.length * ch) - on; if (n <= 0) return; L.filter(q => q.t === null).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, n).forEach((q, i) => { q.t = -i * .035; }); run.gdirty = 2.2 + n * .035; Sound.play('petal'); petals(x, .5, z, 14, .8); }
const DROPN = { heal: ['Frisches Herz', 'Leben aufgefüllt'], dmg: ['Doppelte Klinge', '15 s doppelter Schaden'], one: ['Todeskuss', '10 s: Jeder Hieb tötet'] };
const DROPC = { heal: [.85, .12, .2], dmg: [.95, .72, .25], one: [.72, .55, .95], item: [1, .82, .4] };
function drop(x, z, k) { if (run.demo) return; Sound.play('petal'); drops.push({ x, z, k: k || pick(hero.hp < maxHp() * .5 ? ['heal', 'heal', 'dmg'] : ['heal', 'dmg', 'one']), t: 0 }); }
function dropItem(x, z, from) { if (run.demo) return; for (let i = 0; i < 12 && World.wk(x, z) > -1; i++) { x = lerp(x, hero.x, .25); z = lerp(z, hero.z, .25); } drops.push({ x, z, k: 'item', it: pick(Object.keys(ITEMS)), t: 0, fx: from ? from.x : x, fz: from ? from.z : z, hop: from ? .75 : .45 }); Sound.play('pick'); if (!from) beam(x, z, .8, 9, .7, [1, .82, .4]); petals(x, 1, z, 20); }
function takeDrop(d) {
  Sound.play('pick'); petals(d.x, 1, d.z, 14); if (d.k === 'item') { run.items[d.it] = it(d.it) + 1; if (d.it === 'flasche') heal(maxHp()); UI.banner(ITEMS[d.it].n, ITEMS[d.it].s, 'it_' + d.it); return; }
  UI.banner(DROPN[d.k][0], DROPN[d.k][1], 'd_' + d.k); if (d.k === 'heal') heal(maxHp() * .5, true); if (d.k === 'dmg') hero.buff.dmg = 15; if (d.k === 'one') hero.buff.one = 10;
}
/* Orte zum Entdecken: Kapsel, Opferschale, Glücksrad, Prüfstein */
const pcost = q => q.k === 'chest' ? ['ess', chestCost()] : q.k === 'forge' ? ['ess', forgeCost()] : q.k === 'skill' ? ['open', 0] : q.k === 'bowl' ? ['hp', Math.round(maxHp() * (.25 + q.n * .1))] : ['foe', 0];
const pgain = q => Math.round(50 * (1 + .5 * (run.stage - 1)) * (1 + q.n * .5));
function usePoi(q) {
  if (q.k === 'skill') { UI.altar(); return; } if (q.k === 'forge') { UI.smith(q); return; }
  const [w, c] = pcost(q); if (w === 'ess' && run.ess < c || w === 'hp' && hero.hp <= c) { UI.deny(w === 'ess' ? 'ess' : 'hp'); UI.deny('alt'); UI.toast(w === 'ess' ? 'Zu wenig Essenz' : 'Zu wenig Leben'); return; } if (w === 'ess') run.ess -= c; q.t = 0; const ix = q.x + Math.sin(q.f) * 1.9, iz = q.z + Math.cos(q.f) * 1.9;
  if (q.k === 'chest') { q.st = 'busy'; q.op = 0; run.opened++; Sound.play('petal'); }
  if (q.k === 'bowl') { hero.hp -= c; hero.flash = 1; hero.regen = 9; const g = pgain(q); (run.pays = run.pays || []).push({ t: .7, g }); q.n++; for (let i = 0; i < 12; i++) fxs.length < 60 && part({ x: q.x + rnd(-.3, .3), y: 1.6, z: q.z + rnd(-.3, .3), vx: rnd(-3, 3), vy: rnd(3, 6), vz: rnd(-3, 3), g: 0, s: .15, k: 1, c: [1, .78, .3], em: 1, l: .75, home: 1 }); Sound.play('hurt'); Sound.play('drain'); float(hero.x, 2.1, hero.z, '-' + c, '#ff6a5e'); for (let i = 0; i < 26; i++) part({ x: q.x + rnd(-.3, .3), y: 1.3, z: q.z + rnd(-.3, .3), vx: rnd(-2, 2), vy: rnd(1, 4), vz: rnd(-2, 2), g: 0, s: .08, k: 1, c: pick(PE), em: 1, l: 1, home: 1, asp: .6 }); beam(q.x, q.z, .6, 6, .6); if (q.n >= 3) q.st = 'used'; }
  if (q.k === 'trial') { q.st = 'busy'; Sound.play('roar'); shake(.5); const n = Math.min(4, 1 + run.stage); for (let i = 0; i < n; i++) { const a = i / n * TAU, x = q.x + Math.cos(a) * 3.4, z = q.z + Math.sin(a) * 3.4, ok = World.wk(x, z) < -.8, f = spawn(pick(['wander', 'long', 'shade', 'shield']), i & 1, ok ? x : ix, ok ? z : iz, 'rise', true); f.trial = q; } ring(q.x, q.z, 5, .7, [.8, .3, 1, 1], .3); }
}
function hurtHero(d, sx, sz) {
  const h = hero; if (h.st === 'dead') return false;
  if (h.st === 'dodge' && h.t < .34) { if (!h.perf) { h.perf = true; G.slow = .35; G.slowT = .55; Sound.play('perfect'); star(h.x, 1.4, h.z, 2.4, [.85, .95, .35]); ring(h.x, h.z, 2, .4, [.85, .95, .35, 1], .25); gauge(16); } return false; }
  if (h.inv > 0) return false; d *= .92 ** it('rinde'); h.hp -= d * (sg('frost') ? .8 : 1); if (tutHold()) h.hp = Math.max(h.hp, maxHp() * .35); h.inv = .55; run.hurtT = 1; if (sg('dorn')) { ring(h.x, h.z, 5.5, .45, [.6, .9, .35, 1], .35); for (let i = 0; i < 10; i++) spikes.push({ x: h.x, z: h.z, a: i / 10 * TAU, t: -rnd(.05), s: .9, m: i % 3, l: 1.4 }); for (const f of foes) if (alive(f)) { const dx = f.x - h.x, dz = f.z - h.z, l = Math.hypot(dx, dz) || 1; if (l < 5.5) hurtFoe(f, 45 * dmgMul(), { chain: 1, echo: 1, noLeech: 1, brk: 1, kb: 9, dx: dx / l, dz: dz / l }); } } h.flash = 1; h.regen = 9; h.streak = 0; if (it('stachel')) for (const f of foes) if (alive(f) && Math.hypot(f.x - sx, f.z - sz) < .6) { hurtFoe(f, d * it('stachel') * .8, { chain: 1, noLeech: 1 }); break; } Sound.play('hurt'); shake(.4); bloss(h.x, 1.3, h.z, 9, 0, 0, .8); float(h.x, 2.1, h.z, '-' + Math.round(d), '#ff6a5e');
  if (h.hp <= 0) {
    const own = sg('phoenix') && run.last !== run.stage; if (own || U('fruehling') && !run.risen) { if (own) run.last = run.stage; else run.risen = true; h.hp = maxHp() * .4; h.inv = 2; G.slow = .3; G.slowT = .8; ring(h.x, h.z, 8, .8, [.95, .15, .25, 1], .3); Sound.play('slam'); Sound.play('level'); UI.banner(own ? 'Phönix' : 'Zweiter Frühling', '', 'b5'); beam(h.x, h.z, 2, 9, 1); lily(h.x, h.z, 7, 1.1); punch(1); petals(h.x, 1, h.z, 50, 1.6); for (const f of foes) if (alive(f)) { const dx = f.x - h.x, dz = f.z - h.z, l = Math.hypot(dx, dz) || 1; if (l < 8) hurtFoe(f, 30, { dx: dx / l, dz: dz / l, kb: 13, brk: 1 }); } return true; }
    h.hp = 0; h.st = 'dead'; h.t = 0; h.from = new Float32Array(h.pose); G.slow = .3; G.slowT = 1.6; Sound.play('dead'); Sound.mode('over'); petals(h.x, 1, h.z, 60, 1.2);
    cashIn(false); return true;
  }
  if (h.st === 'move') { h.st = 'hurt'; h.t = 0; } return true;
}
function collide(o, r) { for (let k = 0; k < 2; k++) { const w = World.wk(o.x, o.z) + r; if (w <= 0) break; let nx = World.wk(o.x + .4, o.z) - World.wk(o.x - .4, o.z), nz = World.wk(o.x, o.z + .4) - World.wk(o.x, o.z - .4); const l = Math.hypot(nx, nz) || 1; o.x -= nx / l * w; o.z -= nz / l * w; } for (const b of World.obstacles) { const dx = o.x - b.x, dz = o.z - b.z, q = Math.hypot(dx, dz), m = b.r + r; if (q < m && q > .001) { o.x = b.x + dx / q * m; o.z = b.z + dz / q * m; } } }
const runPose = new Float32Array(PN), tp = new Float32Array(PN), ease = t => t * t * (3 - 2 * t);
function moveCycle(ph, out, base, amp) {
  out.set(base); const s = Math.sin(ph), c = Math.cos(ph);
  out[PO.tr] = -s * .95 * amp + base[PO.tr] * (1 - amp); out[PO.tl] = s * .95 * amp + base[PO.tl] * (1 - amp); out[PO.kr] = (.35 + Math.max(0, c) * 1.25) * amp + base[PO.kr] * (1 - amp); out[PO.kl] = (.35 + Math.max(0, -c) * 1.25) * amp + base[PO.kl] * (1 - amp);
  for (const [k, x] of [[PO.tr, .035], [PO.tl, -.035]]) { out[k + 1] = base[k + 1] * (1 - amp); out[k + 2] = lerp(base[k + 2], x, Math.min(1, amp)); } out[PO.fr] = (.1 + Math.max(0, -s) * .5) * amp; out[PO.fl] = (.1 + Math.max(0, s) * .5) * amp; out[PO.pos + 1] = base[PO.pos + 1] - .045 * amp + Math.abs(c) * .045 * amp; return out;
}
const bump = u => Math.sin(clamp(u, 0, 1) * Math.PI);
function legsRun(o, h, amp, w = 1) { // Laufbeine unter jede Aktion legen, Hüfte dreht in Laufrichtung
  moveCycle(h.ph, runPose, P.idle, amp); let r = angDiff(h.yaw + o[PO.yaw], Math.atan2(h.vx, h.vz)), back = Math.abs(r) > 1.75; if (back) r = angDiff(0, r + Math.PI); r = clamp(r, -.95, .95); const s = back ? -1 : 1;
  for (const k of [PO.tr, PO.tl]) o[k] = lerp(o[k], runPose[k] * s, w); for (const k of [PO.kr, PO.kl, PO.fr, PO.fl]) o[k] = lerp(o[k], runPose[k], w); o[PO.tr + 1] = lerp(o[PO.tr + 1], 0, w); o[PO.tl + 1] = lerp(o[PO.tl + 1], 0, w); o[PO.tr + 2] = lerp(o[PO.tr + 2], .03, w); o[PO.tl + 2] = lerp(o[PO.tl + 2], -.03, w); o[PO.pos + 1] = lerp(o[PO.pos + 1], runPose[PO.pos + 1] - .03, w); o[PO.h + 1] += r * w; o[PO.c + 1] -= r * w;
}
function heroPose(dt) {
  const h = hero, sp = Math.hypot(h.vx, h.vz), o = tp, run1 = clamp(sp / 5, 0, 1); let rate = 16, free = 0; h.sq = Math.max(0, h.sq - dt * 4.5); if (sp > .4) h.ph += dt * (3.6 + sp * 1.6);
  const tw = angDiff(h.py, h.yaw) / Math.max(dt, .004); h.py = h.yaw; h.lean += (clamp(tw * .045, -.34, .34) * run1 - h.lean) * (1 - Math.exp(-dt * 9));
  if (h.st === 'atk') {
    const u = clamp(h.t / h.atk.d, 0, 1), K = h.atk.k; let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; const a = P[K[i][1]], b = P[K[i + 1][1]], t = clamp((u - K[i][0]) / (K[i + 1][0] - K[i][0]), 0, 1);
    if (i === K.length - 2 && K.length > 2) mix(P[K[0][1]], b, 1 + .17 * Math.sin(Math.min(1, t * 1.5) * Math.PI), o); // Nachschwung über das Ziel hinaus
    else if (i === 0 && K.length > 2) { mix(a, b, t, o); o[PO.c + 1] *= 1 + .22 * t; o[PO.ar + 1] *= 1 + .16 * t; o[PO.pos + 1] -= .05 * t; } else mix(a, b, i === K.length - 3 ? t * t * (2 - t) : ease(t), o);
    if (h.an === 'l3') o[PO.pos + 1] += bump(u * 1.75) * .42; else if (h.atk.spin) { o[PO.yaw] = -ease(clamp(u * 1.08, 0, 1)) * TAU; o[PO.pos + 1] += bump(u) * .3; o[PO.h + 2] = bump(u) * .22; } else o[PO.pos + 1] += bump(u * 1.6) * .07;
    if (sp > 1.4 && !h.atk.spin) legsRun(o, h, clamp(sp / 4.6, 0, 1), h.an === 'l3' ? .5 : .92); rate = 36;
  } else if (h.st === 'cast') {
    const u = clamp(h.t / h.cdur, 0, 1); rate = 26; free = 1;
    if (h.ck[0] === 'u') utilPose(o, h, u); else if (h.ck === 's1') { mix(P.hw, P.he, ease(clamp((u - .38) / .2, 0, 1)), o); if (u > .55) mix(P.hw, P.he, 1 + .16 * bump((u - .55) / .4), o); o[PO.yaw] = -ease(clamp(u / .5, 0, 1)) * TAU; o[PO.pos + 1] += bump(u / .6) * .5; }
    else if (h.ck === 's3') { o.set(P.spin); o[PO.yaw] = -h.t * 15; o[PO.pos + 1] += .1 + bump(u) * .32 + Math.sin(h.t * 22) * .04; o[PO.h] = .12; o[PO.h + 2] = Math.sin(h.t * 7) * .16; o[PO.tr] = -.6; o[PO.kr] = 1.2; o[PO.tl] = .35; }
    else if (h.ck === 's4') { mix(P.plant, P.up, ease(clamp((u - .08) / .2, 0, 1)), o); o[PO.pos + 1] += ease(clamp(u / .35, 0, 1)) * (1 - ease(clamp((u - .8) / .2, 0, 1))) * 1.7 + Math.sin(h.t * 9) * .04; const f = clamp(u / .3, 0, 1); o[PO.tr] = lerp(o[PO.tr], -.5, f); o[PO.kr] = lerp(o[PO.kr], 1.1, f); o[PO.tl] = lerp(o[PO.tl], .2, f); o[PO.kl] = lerp(o[PO.kl], .5, f); o[PO.c] = lerp(o[PO.c], -.4, f); }
    else { const hi = h.ck === 'bloom' ? 1.35 : .95, l = h.ck === 'bloom' ? .55 : .48; mix(P.up, P.plant, ease(clamp((u - l + .13) / .13, 0, 1)), o); if (u < l) { o[PO.pos + 1] += bump(u / l) * hi; o[PO.yaw] = -ease(clamp(u / l, 0, 1)) * TAU; o[PO.tr] = -1.1; o[PO.kr] = 1.7; o[PO.tl] = -.5; o[PO.kl] = 1.3; } rate = 32; }
  } else if (h.st === 'dodge') { // Salto vor- oder rückwärts
    const u = clamp(h.t / .42, 0, 1); o.set(P.roll); o[PO.c] = .75; o[PO.hd] = .3; o[PO.tr] = -1.7; o[PO.kr] = 2.1; o[PO.tl] = -1.5; o[PO.kl] = 1.9; o[PO.al] = -1.2; o[PO.pos + 1] = -.3 + bump(u) * .75; if (u > .78) { const q = (u - .78) / .22; for (const [k, v] of [[PO.tr, -.7], [PO.kr, .9], [PO.tl, .4], [PO.kl, .8], [PO.c, .3]]) o[k] = lerp(o[k], v, q); } o[PO.h] = (h.back ? -1 : 1) * ease(u) * TAU; rate = 26; free = 2;
  }
  else if (h.st === 'hurt') { o.set(P.hurt); rate = 28; } else if (h.st === 'land') { const u = clamp((h.t - .46) / .1, 0, 1), w = ease(clamp((h.t - .75) / .3, 0, 1)); mix(P.up, P.plant, u, o); mix(o, P.idle, w, o); rate = 40; } else if (h.st === 'home') { mix(P.idle, P.up, ease(clamp((h.t - .3) / .7, 0, 1)), o); rate = 12; } else if (h.st === 'dead') { mix(h.from, P.dead, ease(clamp(h.t / .75, 0, 1)), o); rate = 60; }
  else {
    const a = run1; moveCycle(h.ph, o, P.idle, a * 1.08); const s = Math.sin(h.ph), c = Math.cos(h.ph), b = Math.sin(G.time * 2.1), w = Math.sin(G.time * .8) * (1 - a);
    o[PO.h] = .2 * a; o[PO.h + 1] = lerp(P.idle[1] + w * .1, -s * .1, a); o[PO.h + 2] = h.lean + w * .035; o[PO.c] = lerp(P.idle[3], .24 + Math.abs(c) * .07, a); o[PO.c + 1] = lerp(P.idle[4], s * .24, a); o[PO.c + 2] = -w * .05; o[PO.hd] = -.36 * a; o[PO.hd + 1] = lerp(.16 + w * .3, -s * .12, a);
    o[PO.ar] = lerp(P.idle[9], .32 + s * .42, a); o[PO.ar + 1] = lerp(P.idle[10], -.55, a); o[PO.ar + 2] = lerp(P.idle[11], -.34, a); o[PO.er] = lerp(P.idle[12], -.55 - s * .15, a); o[PO.wr] = lerp(P.idle[13], .55 - s * .3, a); o[PO.al] = lerp(P.idle[16], -s * 1.15, a); o[PO.el] = lerp(P.idle[19], -1.45 + s * .3, a);
    o[PO.pos + 1] += Math.abs(c) * .01 * a - w * w * .012; o[PO.c] += b * .035 * (1 - a); o[PO.pos + 1] += b * .012 * (1 - a); o[PO.ar] += b * .05 * (1 - a); rate = 18;
  }
  if (run && isGun() && h.st === 'cast' && h.ck !== 'bloom' && h.ck[0] !== 'u' && gunCastPose(o, h)) { rate = 24; free = 2; } else if (run && isGun() && h.st === 'move' && aiming()) { gunPose(o, h); rate = 22; } else if (run && run.aki && !isGun() && !['dead', 'dodge', 'home', 'hurt'].includes(h.st) && !(h.st === 'cast' && (h.ck === 's4' || h.ck[0] === 'u'))) mirrorArm(o);
  if (h.sq > 0 && h.st !== 'dead') { const q = h.sq * h.sq; o[PO.pos + 1] -= .2 * q; o[PO.kr] += .55 * q; o[PO.kl] += .55 * q; o[PO.tr] -= .3 * q; o[PO.tl] -= .3 * q; o[PO.c] += .22 * q; }
  h.prev.set(h.pose); const k = 1 - Math.exp(-dt * rate), y0 = h.pose[PO.yaw], h0 = h.pose[PO.h]; mix(h.pose, o, k, h.pose);
  h.pose[PO.yaw] = h.st === 'atk' && h.atk.spin || free === 1 ? o[PO.yaw] : 0; if (Math.abs(y0 - h.pose[PO.yaw]) > 3) h.prev[PO.yaw] = h.pose[PO.yaw];
  if (free === 2) h.pose[PO.h] = o[PO.h]; else if (Math.abs(h0) > 3) { h.pose[PO.h] = o[PO.h]; h.prev[PO.h] = o[PO.h]; }
}
const SWS = 1.14;
let trailL = [];
function trailPts(dt, on) {
  for (const T of [trail, trailL]) { for (const p of T) p.t += dt; while (T.length && T[0].t > .17) T.shift(); } if (!on || isGun()) return;
  const h = hero, n = 5; for (let i = 1; i <= n; i++) { mix(h.prev, h.pose, i / n, tp); h.rig.solve(tp, h.x, h.y, h.z, h.yaw, hsc()); const w = h.an === 'l3' && h.st === 'atk' ? .38 : h.an === 'l4' && h.st === 'atk' ? .6 : 1; for (const [T, m] of run.aki ? [[trail, h.rig.swordMat(tp, SWS)], [trailL, leftMat(h.rig, tp, SWS)]] : [[trail, h.rig.swordMat(tp, SWS)]]) T.push({ a: M4.pt(m, 0, 0, .42), b: M4.pt(m, 0, 0, SW.tip), t: dt * (1 - i / n), w }); }
}
function stepHero(dt) {
  const h = hero; h.t += dt; h.inv -= dt; if (h.boost > 0) h.boost -= dt; if (h.coc > 0) h.coc -= dt; h.comboT -= dt; h.flash = Math.max(0, h.flash - dt * 5); for (const k in h.cd) h.cd[k] = Math.max(0, h.cd[k] - dt); for (const k in h.buff) h.buff[k] -= dt; for (const k in I.buf) I.buf[k] -= dt;
  h.streakT -= dt; if (h.streakT <= 0) h.streak = 0; h.regen -= dt; if (h.regen <= 0 && h.st !== 'dead') h.hp = Math.min(maxHp(), h.hp + dt * .8);
  const d = inputDir(); let on = false; if (h.st !== 'atk') G.aim = aim(); else if (G.aim && !alive(G.aim)) G.aim = aim();
  if (h.st === 'move') { if (!tryAct() && !run.demo && armed() && !isGun() && (G.free ? inView() : G.aim && reach(G.aim) < 2.25)) { if (h.comboT <= 0) h.combo = 0; h.combo = h.combo % 4 + 1; begin('l' + h.combo); } else if (h.st === 'move' && d && !aiming()) { const a = Math.atan2(d.x, d.z); h.yaw += angDiff(h.yaw, a) * (1 - Math.exp(-dt * 14)); } }
  if (h.st === 'move') { const s = d ? 6.3 * tempo() * d.s * (aiming() ? .84 : 1) : 0, k = 1 - Math.exp(-dt * (World.th.snow ? d ? 5.5 : 3 : 13)); h.vx += ((d ? d.x * s : 0) - h.vx) * k; h.vz += ((d ? d.z * s : 0) - h.vz) * k; const f = Math.sin(h.ph); if (Math.hypot(h.vx, h.vz) > 2 && Math.sign(f) !== h.fs) { h.fs = Math.sign(f); Sound.play('step'); } }
  else if (h.st === 'atk') {
    const a = h.atk, u = h.t / a.d; h.yaw += angDiff(h.yaw, h.dir) * (1 - Math.exp(-dt * 22)); if (!h.snd && u > a.tr[0]) { h.snd = true; Sound.play(a.snd, rnd(.85, 1.2)); }
    if (h.tgt && alive(h.tgt)) h.dir = Math.atan2(h.tgt.x - h.x, h.tgt.z - h.z); else if (G.free && u < .45) h.dir = cam.yaw; on = u > a.tr[0] && u < a.tr[1];
    if (d) { const s = 5.1 * tempo() * d.s, k = 1 - Math.exp(-dt * 12); h.vx += (d.x * s - h.vx) * k; h.vz += (d.z * s - h.vz) * k; } // im Laufen zuschlagen
    else { let v = u > .1 && u < .5 ? a.lun / (a.d * .4) * (G.free ? .4 : 1) : 0; if (h.tgt && alive(h.tgt)) { const q = reach(h.tgt); if (q < 1.15) v = 0; else if (v) v = Math.min(v * 1.7, (q - 1.05) / .14); } h.vx = Math.sin(h.dir) * v; h.vz = Math.cos(h.dir) * v; }
    while (h.hi < a.hit.length && u >= a.hit[h.hi]) { h.hi++; hitArc(a); if (h.an === 'l4' && h.hi === 2 && lv('k4')) { ring(h.x, h.z, 5.5, .5, [.95, .3, .35, 1], .35); punch(.35); Sound.play('slam'); shake(.4); for (const f of foes) { const dx = f.x - h.x, dz = f.z - h.z, l = Math.hypot(dx, dz) || 1; if (alive(f) && l < 5.5) hurtFoe(f, 24 * dmgMul(), { dx: dx / l, dz: dz / l, kb: 9, brk: 1, bleed: 1 }); } } }
    if (I.buf.dodge > 0 && h.cd.dodge <= 0 || u > .12 && (I.buf.s1 > 0 || I.buf.bloom > 0 || I.buf.s2 > 0 || I.buf.s3 > 0 || I.buf.s4 > 0)) { h.st = 'move'; h.comboT = .5; tryAct(); } else if (u >= 1) { h.comboT = .55; h.st = 'move'; }
  } else if (h.st === 'dodge') {
    const u = h.t / .42, v = (lv('k3') ? 16 : 12) * (1 - u * .72); h.vx = Math.sin(h.dir) * v; h.vz = Math.cos(h.dir) * v; if (!h.back) h.yaw += angDiff(h.yaw, h.dir) * (1 - Math.exp(-dt * 30));
    if (Math.random() < .7) part({ x: h.x, y: rnd(.3, 1.5), z: h.z, g: 1, s: .06, k: 1, c: pick(PE), l: .7, asp: .6, vr: 4 });
    if ((h.gt -= dt) <= 0) { h.gt = .045; ghost(.34, lv('k3') ? [.85, .06, .2] : [.4, .2, .5]); }
    if (lv('k3') && armed()) for (const f of foes) if (alive(f) && !h.cut.has(f) && Math.hypot(f.x - h.x, f.z - h.z) < 1.5 + f.rad) { h.cut.add(f); hurtFoe(f, 18 * dmgMul(), { bleed: 1, brk: 1 }); }
    if (u >= 1) { h.st = 'move'; h.perf = false; h.sq = 1; }
  } else if (h.st === 'cast') {
    const u = h.t / h.cdur; h.vx *= .8; h.vz *= .8; if (h.ck !== 's3' || isGun() && !run.alt.s3) h.yaw += angDiff(h.yaw, h.dir) * (1 - Math.exp(-dt * 20));
    const UK = h.ck[0] === 'u', GK = isGun() && h.ck !== 'bloom' && !UK; if (UK) utilCast(h, u, dt, d); if (GK) gunCast(h, u, dt, d); if (!GK && h.ck === 's1') { on = u > .3 && u < .75; if (u > .45 && !h.did && run.alt.s1) { h.did = 1; throwBombs(h); } else if (u > .45 && !h.did) { h.did = 1; run.drain = 6 + maxHp() * .06; Sound.play('drain'); const n = lv('b4') ? [-.32, 0, .32] : [0]; for (const o of n) shots.push({ k: 'wave', x: h.x, z: h.z, a: h.dir + o, v: 15, t: 0, l: .95, hit: new Set() }); shake(.35); punch(.8); star(h.x + Math.sin(h.dir), 1.2, h.z + Math.cos(h.dir), 1.8); crack(h.x + Math.sin(h.dir) * 1.4, h.z + Math.cos(h.dir) * 1.4, 2.4); ghost(.4); bloss(h.x + Math.sin(h.dir), 1.1, h.z + Math.cos(h.dir), 16, Math.sin(h.dir), Math.cos(h.dir), 1.2); } }
    if (GK) ; else if (h.ck === 's2' && run.alt.s2) { if (u < .5) { h.vx = Math.sin(h.dir) * 11; h.vz = Math.cos(h.dir) * 11; h.inv = Math.max(h.inv, .2); if (Math.random() < .5) ghost(.25); } else if (!h.did) { h.did = 1; h.vx = h.vz = 0; leapSlam(h); } } else if (h.ck === 's2') { if (u > .5 && !h.did) { h.did = 1; Sound.play('vine'); shake(.35); for (let i = 0; i < 12; i++) spikes.push({ x: h.x, z: h.z, a: h.yaw + (i + rnd(-.25, .25)) / 12 * TAU, t: -rnd(.08), s: rnd(.86, 1.06), m: i % 3, l: 2.3 }); for (const f of foes) if (alive(f) && Math.hypot(f.x - h.x, f.z - h.z) < 6.8) { if (f.st === 'wind' || f.st === 'strike') { star(f.x, 1.6 * f.sc, f.z, 2, [.7, 1, .5]); Sound.play('crit'); } f.bleed = Math.min(MARKS, f.bleed + 2); f.bleedT = 14; hurtFoe(f, 14 * skMul(), {}); if (alive(f)) { f.root = f.type === 'boss' ? 1.8 : 3.2; f.st = 'chase'; f.t = 0; f.tok = false; f.air = 0; f.did = true; f.cd = Math.max(f.cd, f.root + .5); } } } }
    if (GK) ; else if (h.ck === 's3' && run.alt.s3) { on = true; h.vx = h.vz = 0; h.inv = Math.max(h.inv, .25); if (h.t / .16 >= h.did + 1 && h.did < 6) { h.did++; if (!dance(h)) h.t = h.cdur; } } else if (h.ck === 's3') { on = true; punch(.15); if (d) { h.vx += (d.x * 5.6 - h.vx) * .3; h.vz += (d.z * 5.6 - h.vz) * .3; } const n = Math.floor(h.t / .16); if (n > h.did) { h.did = n; hitArc({ arc: 4, rng: 2.7, dmg: 12 * (1 + lv('f6') * .1), kb: 2 }); swirl(h.x, h.z, 2, 9, 4); if (n === 7) { ring(h.x, h.z, 4.6, .45, [1, .5, .5, 1], .3); punch(.6); Sound.play('petal'); } } }
    if (GK) ; else if (h.ck === 's4' && run.alt.s4) { if (u > .4 && !h.did) { h.did = 1; const x = h.x + Math.sin(h.dir) * 2.5, z = h.z + Math.cos(h.dir) * 2.5; run.storm = { x, z, t: 7 }; shake(.6); punch(1); G.flash = .2; beam(x, z, 1.6, 14, 1); swirl(x, z, 4, 70, 6); Sound.play('bloom'); ring(x, z, 9, .8, [1, .35, .45, 1], .2); } } else if (h.ck === 's4') { if (u > .4 && !h.did) { h.did = 1; run.moonT = 7; run.moon = .5; { const m = h.rig.swordMat(h.pose, SWS); run.sky = { t: 0, st: 'up', x: m[12], y: m[13], z: m[14], fx: m[12], fy: m[13], fz: m[14], kick: 0 }; star(m[12], m[13] + 1, m[14], 3.2, [1, .3, .35]); } trail = []; shake(.8); punch(1); beam(h.x, h.z, 1.7, 16, 1.5); rune(h.x, h.z, 9, 2.4, [1, .16, .16]); crack(h.x, h.z, 7, 2); swirl(h.x, h.z, 3, 50, 7); G.flash = .25; ring(h.x, h.z, 20, 1.2, [.9, .1, .15, 1], .15); } }
    if (h.ck === 'bloom') {
      if (h.did === 0) { h.did = .5; rune(h.x, h.z, 5.5, 1.3, [1, .35, .5]); } if (u < .5) swirl(h.x, h.z, 3 - u * 4, 2, 3);
      if (u < .5) for (const f of foes) if (f.bleed > 0 && alive(f) && Math.random() < .4) part({ x: f.x + rnd(-.3, .3), y: rnd(.2, 1.8), z: f.z + rnd(-.3, .3), vy: 1.4, g: -1, s: .05, k: 1, c: pick(PE), l: .7, em: 1, asp: .6 });
      if (u > .55 && h.did < 1) { h.did = 1; G.flash = .32; punch(1.3); lily(h.x, h.z, 12, 1.25); lily(h.x, h.z, 6, .8, [1, .42, .5]); beam(h.x, h.z, 1.3, 11, .8, [1, .4, .5]); swirl(h.x, h.z, 4, 80, 6); shake(.6); Sound.play('bloom'); ring(h.x, h.z, 20, 1.1, [.95, .22, .36, 1], .22); ring(h.x, h.z, 13, .9, [.98, .7, .7, 1], .12); let n = 0; for (const f of foes) if (alive(f) && Math.hypot(f.x - h.x, f.z - h.z) < 11) { const b = f.bleed || 0; if (b >= 3 && f.type !== 'boss' && !f.elite) kill(f, { flower: 1 }); else { f.bleed = 0; petals(f.x, 1.2, f.z, 14, 1); hurtFoe(f, (26 + 12 * b) * skMul(), { noLeech: 1, brk: 1 }); } n++; } heal(Math.min(n, 6), true); }
    }
    if (I.buf.dodge > 0 && h.cd.dodge <= 0 && u > .6 || u >= 1) { h.st = 'move'; h.sq = Math.max(h.sq, .6); tryAct(); }
  } else if (h.st === 'hurt') { h.vx *= .8; h.vz *= .8; if (I.buf.dodge > 0 || h.t > .24) { h.st = 'move'; tryAct(); } }
  else if (h.st === 'land') stepLand(h, dt);
  else if (h.st === 'home') { const q = run.home, k = 1 - Math.exp(-dt * 7); h.vx = h.vz = 0; h.x += (q.x - h.x) * k; h.z += (q.z - h.z) * k; h.yaw += dt * clamp(h.t * 5, 0, 7) * (h.t < 1.35 ? 1 : 0);
    if (h.t < 1.3 && Math.random() < .8) { const a = rnd(TAU), r = rnd(1, 2.6); part({ x: q.x + Math.cos(a) * r, y: rnd(0, .6), z: q.z + Math.sin(a) * r, vx: -Math.sin(a) * 3, vz: Math.cos(a) * 3, vy: rnd(1.5, 4), g: -.6, s: .07, k: 1, c: pick([[1, .93, .75], [1, .8, .4], [1, .55, .6]]), l: 1, em: 1, asp: .6, vr: 5 }); }
    if (h.t > 1.35 && !h.did) { h.did = 1; Sound.play('bloom'); Sound.play('level'); G.flash = .5; punch(1.2); shake(.5); beam(q.x, q.z, 1.8, 18, 1.5, [1, .86, .55]); ring(q.x, q.z, 13, 1, [1, .88, .6, 1], .2); lily(q.x, q.z, 6, 1.2, [1, .85, .6]); for (let i = 0; i < 60; i++) { const a = rnd(TAU), s = rnd(.5, 3); part({ x: q.x + Math.cos(a) * .6, y: rnd(.2, 2), z: q.z + Math.sin(a) * .6, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rnd(3, 9), g: 1.5, s: .09, k: 1, c: pick([[1, .95, .82], [1, .8, .4], [.95, .4, .5]]), l: 2.2, asp: .6, vr: 5 }); } }
    if (h.t > 2.9 && G.state === 'play') { cashIn(true); G.state = 'over'; UI.over(); } }
  else if (h.st === 'dead') { h.vx *= .85; h.vz *= .85; if (h.t > 1.5 && G.state === 'play') { G.state = 'over'; UI.over(); } }
  if (isGun() && h.st !== 'dead' && h.st !== 'home') stepGun(dt);
  h.x += h.vx * dt; h.z += h.vz * dt; collide(h, .38);
  heroPose(dt); trailPts(dt, on && armed()); const sw = Math.hypot(h.vx, h.vz); { const r = h.rig.hair, tx = sw * .075 + Math.sin(G.time * 11) * sw * .014, tz = clamp(-h.lean * 1.4, -.5, .5); h.hv0 = (h.hv0 + (tx - r[0]) * dt * 130) * Math.exp(-dt * 9); h.hv1 = (h.hv1 + (tz - r[1]) * dt * 130) * Math.exp(-dt * 9); r[0] = clamp(r[0] + h.hv0 * dt, -.35, 1); r[1] = clamp(r[1] + h.hv1 * dt, -.6, .6); } h.rig.solve(h.pose, h.x, h.y, h.z, h.yaw, hsc());
  const TP = World.tp, tn = Math.hypot(h.x - TP.x, h.z - TP.z), hmx = 0; const hm = run.home && run.home.t > .4 && Math.hypot(h.x - run.home.x, h.z - run.home.z) < 2.9; run.prompt = h.st === 'dead' || h.st === 'home' || h.st === 'land' ? '' : hm ? 'home ' + pearls(true) : tn < 3.6 && (run.tp === 'idle' && run.goal.k === 'garten' || run.tp === 'open') ? run.tp : '';
  let poi = null; run.near = run.prompt ? null : run.near; if (!run.prompt && h.st !== 'dead' && h.st !== 'home') { poi = World.pois.find(q => q.st === 'ready' && Math.hypot(q.x - h.x, q.z - h.z) < (run.near === q ? 4.4 : 3.5)) || null; run.near = poi; if (poi) run.prompt = 'poi ' + poi.k + ' ' + pcost(poi).join(' '); }
  if (run.prompt && took('use')) { if (hm) { goHome(); return; } if (run.prompt === 'idle') awaken(); else if (poi) usePoi(poi); else { nextMap(); return; } }
  if (run.tp === 'open' && tn < 1.75 && h.st !== 'home') nextMap();
}

/* ---------- Gegner ---------- */
function ashes(x, y, z, r, n) { for (let i = 0; i < n; i++) { const a = rnd(TAU), q = r * rnd(.2, 1), pe = Math.random() < .5; part({ x: x + Math.cos(a) * q, y: y + rnd(-.12, .12), z: z + Math.sin(a) * q, vx: rnd(-2.4, -.7), vy: rnd(.7, 2.4), vz: rnd(-.5, 1.1), g: -.55, dr: .35, s: pe ? rnd(.045, .08) : rnd(.018, .045), l: rnd(.9, 2.1), k: pe ? 1 : 0, vr: rnd(-7, 7), c: pe ? pick(PE) : pick([[.2, .15, .19], [.32, .25, .28], [.12, .09, .12]]), asp: rnd(.5, .8), em: Math.random() < .16 ? 1 : 0 }); } }
/* Schwierigkeit: sanfter Anfang, ab etwa Karte 5 zieht sie immer steiler an */
const hard = D => Math.max(0, D - 3.6), hpCurve = D => 1 + (D - 1) * .42 + hard(D) ** 1.7 * .3, dmgCurve = D => (run && run.stage < 3 ? [1, .62, .85][run.stage] : 1) * (1 + (D - 1) * .22 + hard(D) ** 1.6 * .2);
function spawn(type, kind, x, z, st = 'rise', elite = false) {
  const T = TYPES[type], D = run ? run.D : 1, k = type === 'boss' ? .75 + D * .32 + hard(D) ** 1.7 * .12 : hpCurve(D) * (elite ? 2.6 : 1); if (x === undefined) { const p = World.spawnAt(type === 'boss' ? 5 : 8, type === 'boss' ? 11 : 17) || World.spawnAt(3, 40) || [hero.x, hero.z - 5]; x = p[0] + rnd(-.3, .3); z = p[1] + rnd(-.3, .3); }
  const f = { type, kind, x, z, yaw: hero ? Math.atan2(hero.x - x, hero.z - z) : 0, sc: T.sc * rnd(.96, 1.05) * (elite ? 1.22 : 1), elite, hp: T.hp * k, max: T.hp * k, spd: T.spd * Math.min(1.35, 1 + D * .025) * rnd(.9, 1.1), dmg: T.dmg * .76 * dmgCurve(D) * (elite ? 1.3 : 1), rad: type === 'boss' ? .8 : .38, st, t: 0, cd: rnd(.3, 1.2), kx: 0, kz: 0, bleed: 0, bleedT: 0, dotT: 0, root: 0, flash: 0, ph: rnd(TAU), rig: new Rig(Models[kind], T.L), pose: new Float32Array(Q.stand), side: pick([-1, 1]), n: 0, name: kind ? 'Der Blonde' : 'Der Braune', dis: st === 'rise' ? 1 : 0, air: 0 };
  foes.push(f); if (type === 'boss') { Sound.play('roar'); shake(.6);  } else if (Math.random() < .4) Sound.play('growl'); f.bt = st === 'rise' ? 0 : 9; if (st === 'rise') { crack(x, z, 1.5 * f.sc, .9, [.9, .2, .3]); petals(x, .2, z, 6, .5); } return f;
}
function stepFoe(f, dt) {
  const T = TYPES[f.type], h = hero; f.t += dt; f.flash = Math.max(0, f.flash - dt * 6); f.cd -= dt; const dx = h.x - f.x, dz = h.z - f.z, d = Math.hypot(dx, dz) || .01, to = Math.atan2(dx, dz); let vx = 0, vz = 0, o = tp, rate = 12, spd = 0; if (f.broke > 0) f.broke -= dt; const neu = f.type === 'sniper' || f.type === 'healer';
  o.set(Q.stand); f.bt += dt; f.dis = f.st === 'rise' ? clamp(1 - (f.t - .4) / .3, 0, 1) : f.st === 'chase' || f.st === 'wind' ? Math.max(0, f.dis - dt * 1.6) : f.dis;
  if (f.st === 'dead') { // sinkt auf die Knie, Lilien brechen hervor, dann verweht er von oben her
    f.dis = 0; mix(f.pose, Q.kneel, 1 - Math.exp(-dt * 8), f.pose); f.kx *= .9; f.kz *= .9; f.x += f.kx * dt; f.z += f.kz * dt; collide(f, f.rad); const top = 1.62 * f.sc * (f.rig.L.leg * .4 + .6);
    if (f.t > .3 && !f.burst) { f.burst = 1; Sound.play('petal'); petals(f.x, 1.1 * f.sc, f.z, 10, .7); } if (f.t > .75) { f.cut = top * (1 - (f.t - .75) / .85); ashes(f.x, Math.max(.05, f.cut), f.z, .3 * f.sc, Math.random() < .5 ? 3 : 2); if (!f.pool && f.t > 1.2) { f.pool = 1; fallen(f.x, f.z, .8 * f.sc, 9); } }
    f.gone = f.t > 1.65; f.rig.solve(f.pose, f.x, 0, f.z, f.yaw, f.sc); return;
  }
  if (f.st === 'rose') { // Rosenbusch wächst hoch, verschlingt den Gegner und welkt
    mix(f.pose, Q.bloom, 1 - Math.exp(-dt * 5), f.pose); f.pose[PO.c] = lerp(f.pose[PO.c], .35, 1 - Math.exp(-dt * 6)); f.dis = clamp((f.t - .75) / .5, 0, 1); f.kx = f.kz = 0;
    if (f.t < .9 && Math.random() < .7) part({ x: f.x + rnd(-.8, .8) * f.sc, y: rnd(0, 1.6 * f.sc), z: f.z + rnd(-.8, .8) * f.sc, vy: rnd(.5, 2), g: 1, s: .07, k: 1, c: pick(PE), l: .9, asp: .6, vr: 5 }); if (f.t > 1.05 && !f.burst) { f.burst = 1; Sound.play('petal'); star(f.x, 1.4 * f.sc, f.z, 2.2, [1, .5, .6]); petals(f.x, 1.5 * f.sc, f.z, 30, .9); }
    if (f.t > 1.6) { if (!f.pool) { f.pool = 1; Sound.play('petal'); fallen(f.x, f.z, 1.5 * f.sc, 16); } f.cut = 2.75 * f.sc * (1 - (f.t - 1.6) / 1.35); ashes(f.x, Math.max(.05, f.cut), f.z, .85 * f.sc, f.type === 'boss' ? 9 : 6); } f.gone = f.t > 3; f.rig.solve(f.pose, f.x, 0, f.z, f.yaw, f.sc); return;
  }
  if (f.st === 'bloom') {
    mix(f.pose, Q.bloom, 1 - Math.exp(-dt * 7), f.pose); f.pose[PO.hd + 2] = Math.sin(f.t * 26) * .06; if (Math.random() < .7) part({ x: f.x + rnd(-.45, .45), y: rnd(.1, 2 * f.sc), z: f.z + rnd(-.45, .45), vx: rnd(-.6, .6), vy: rnd(.6, 2), vz: rnd(-.6, .6), g: .8, s: rnd(.05, .09), k: 1, c: pick(PE), l: 1.1, asp: .6, vr: 5, em: Math.random() < .4 ? 1 : 0 });
    if (f.t > .62) f.dis = (f.t - .62) / .5; if (f.dis >= 1 || (f.dis > .55 && !f.burst)) { if (!f.burst) { f.burst = 1; petals(f.x, 1.1 * f.sc, f.z, 28, 1.25); run.planted++; Sound.play('petal'); for (let i = 0; i < 2; i++) { const a = rnd(TAU), r = i ? rnd(.3, .6) : 0; flowers.push({ x: f.x + Math.sin(a) * r, z: f.z + Math.cos(a) * r, y: rnd(TAU), s: i ? rnd(.7, 1) : 1.65 * Math.min(1.3, f.sc), t: -i * .06, l: rnd(15, 21) }); } for (let i = 0; i < flowers.length - 24; i++) flowers[i].l = Math.min(flowers[i].l, flowers[i].t + 1); if (lv('f5')) { ring(f.x, f.z, 3.4, .45, [.9, .3, .42, 1], .4); star(f.x, 1.2, f.z, 2); for (const q of foes) if (alive(q) && Math.hypot(q.x - f.x, q.z - f.z) < 3.4) { q.bleed = Math.min(MARKS, q.bleed + 2); q.bleedT = 12; hurtFoe(q, 14, { chain: 1 }); } } } }
    f.gone = f.dis >= 1; f.rig.solve(f.pose, f.x, 0, f.z, f.yaw, f.sc); return;
  }
  if (f.bleed > 0) { f.bleedT -= dt; if (f.bleedT <= 0) f.bleed = 0; }
  const turn = r => f.yaw += angDiff(f.yaw, to) * (1 - Math.exp(-dt * r)); f.root -= dt; const boss = f.type === 'boss';
  if (f.st === 'rise') { const u = clamp((f.t - .42) / .5, 0, 1); f.air = -1.5 * f.sc * (1 - ease(u)); o.set(Q.bloom); o[PO.c] = lerp(.5, -.3, u); o[PO.hd] = lerp(.6, -.4, u); o[PO.ar] = lerp(-.3, -2.2, u); o[PO.al] = lerp(-.3, -2.2, u); rate = 16; if (f.t > .42 && !f.op) { f.op = 1; Sound.play('petal'); star(f.x, 1 * f.sc, f.z, 1.5 * f.sc, [1, .45, .55]); petals(f.x, .9 * f.sc, f.z, 14, .9); } if (f.t >= 1.05) { f.st = 'chase'; f.t = 0; f.air = 0; f.op = 0; } }
  else if (f.st === 'chase') {
    let nx = dx / d, nz = dz / d; const direct = d < (f.type === 'sniper' ? 20 : 9) && World.clear(f.x, f.z, h.x, h.z); if (!direct) { const p = World.dirTo(f.x, f.z); if (p) { nx = p[0]; nz = p[1]; } } if (d > 34 || !direct && f.t > 16 && d > 20) { const p = World.spawnAt(9, 17); if (p) { f.x = p[0]; f.z = p[1]; f.st = 'rise'; f.t = 0; f.bt = 0; f.dis = 1; return; } }
    const nb = neu && direct ? newBrain(f, d) : null; if (direct) turn(f.type === 'shield' && !(f.broke > 0) ? 2.1 : 9); else f.yaw += angDiff(f.yaw, Math.atan2(nx, nz)) * (1 - Math.exp(-dt * 8)); const rngd = f.type === 'thrower'; let want = 1, str = 0; const tokens = foes.reduce((n, q) => n + (q.tok ? 1 : 0), 0), can = f.tok || tokens < 4 + (run.D / 2 | 0);
    if (!direct) want = 1; else if (nb) { want = nb[0]; str = nb[1]; } else if (rngd) { want = d > 9 ? 1 : d < 5.5 ? -1 : 0; str = d < 10 ? .55 * f.side : 0; } else if (!can && d < 4.6) { want = d < 3.4 ? -.5 : 0; str = .5 * f.side; }
    if (f.type === 'shade' && f.cd < .4 && d > 4 && can && f.root <= 0) { petals(f.x, 1, f.z, 8, .5); for (let i = 0; i < 10; i++) part({ x: f.x, y: rnd(.2, 1.8), z: f.z, vx: rnd(-1, 1), vz: rnd(-1, 1), g: 0, s: .09, c: [.09, .06, .12], l: .5 }); const a = h.yaw + Math.PI + rnd(-.5, .5); f.x = h.x + Math.sin(a) * 1.9; f.z = h.z + Math.cos(a) * 1.9; collide(f, .4); f.dis = .6; f.yaw = Math.atan2(h.x - f.x, h.z - f.z); f.st = 'wind'; f.t = -.14; f.tok = true; Sound.play('growl'); }
    else if (f.root <= 0) {
      if (nb) { if (nb[2] && f.cd <= 0 && h.st !== 'dead') { f.st = 'wind'; f.t = 0; f.mode = f.type === 'healer' ? 'heal' : ''; Sound.play(f.type === 'healer' ? 'heal' : 'warn'); } }
      else if (d - .3 < (boss ? (f.hp < f.max * .75 ? 10 : 4) : T.rng) && f.cd <= 0 && can && direct && h.st !== 'dead' && (!rngd || d < 11)) { f.st = 'wind'; f.t = 0; f.tok = true; f.mode = boss ? (d > 5 ? 'leap' : pick(['sweep', 'slam', 'sweep'])) : ''; if (boss) Sound.play('growl'); Sound.play('warn'); }
      const v = f.spd * (boss && f.hp < f.max * .4 ? 1.35 : 1); vx = (nx * want - nz * str) * v; vz = (nz * want + nx * str) * v; if (Math.random() < dt * .3) f.side *= -1; spd = Math.hypot(vx, vz);
    } else { o.set(Q.bound); o[PO.c + 2] += Math.sin(f.t * 17) * .12; rate = 18; }
  } else if (f.st === 'wind') {
    const w = T.wind * (1 - Math.min(.28, hard(run ? run.D : 1) * .035)) * (boss && f.hp < f.max * .4 ? .75 : 1), u = f.t / w; if (u < .74) turn(boss ? 5 : f.type === 'shield' ? 3 : 7); const two = f.type === 'long' || f.mode === 'slam' || f.mode === 'leap'; o.set(f.type === 'thrower' ? Q.tw : two ? Q.both : Q.wind); rate = 14; if (f.type === 'sprint') { o[PO.pos + 1] -= .16; o[3] += .3; }
    if (u >= 1) { f.st = 'strike'; f.t = 0; f.did = false; f.poise = 0; f.lx = f.x; f.lz = f.z; f.tx = h.x; f.tz = h.z; }
  } else if (f.st === 'strike') {
    const two = f.type === 'long' || f.mode === 'slam' || f.mode === 'leap', D = f.mode === 'leap' ? .55 : boss ? .3 : .2; o.set(f.type === 'thrower' ? Q.te : two ? Q.slam : Q.strike); rate = 30; const lunge = f.type === 'sprint' ? 9 : f.type === 'thrower' || f.type === 'sniper' || f.mode === 'heal' ? 0 : f.type === 'long' ? 2 : 4.5;
    if (f.mode === 'leap') { const u = clamp(f.t / D, 0, 1); if (u < 1) { const q = Math.max(0, 1 - 1.6 / (Math.hypot(f.tx - f.lx, f.tz - f.lz) || 1)); f.x = lerp(f.lx, lerp(f.lx, f.tx, q), u); f.z = lerp(f.lz, lerp(f.lz, f.tz, q), u); f.air = Math.sin(u * Math.PI) * 2.6; if (u < .7) o.set(Q.both); } }
    else if (f.t < D) { vx = Math.sin(f.yaw) * lunge; vz = Math.cos(f.yaw) * lunge; if (d < 1.1) vx = vz = 0; }
    if (!f.did && f.t >= (f.mode === 'leap' ? D : D * .45)) {
      f.did = true;
      if (f.type === 'sniper') snipe(f); else if (f.mode === 'heal') doHeal(f); else if (f.type === 'thrower') { Sound.play('throw'); const sp = [0]; if (run.D > 5) sp.push(-.2, .2); for (const s of sp) shots.push({ k: 'thorn', x: f.x + Math.sin(f.yaw) * .6, z: f.z + Math.cos(f.yaw) * .6, a: f.yaw + s, v: 9.5, t: 0, l: 2, dmg: f.dmg }); }
      else if (boss && f.mode !== 'sweep') { f.air = 0; Sound.play('slam'); shake(.6); ring(f.x + Math.sin(f.yaw) * 1.6, f.z + Math.cos(f.yaw) * 1.6, 4.4, .45, [.95, .35, .2, 1], .35); for (let i = 0; i < 24; i++) { const a = rnd(TAU); part({ x: f.x + Math.sin(f.yaw) * 1.6 + Math.cos(a), y: .1, z: f.z + Math.cos(f.yaw) * 1.6 + Math.sin(a), vx: Math.cos(a) * 3, vy: rnd(2, 5), vz: Math.sin(a) * 3, s: rnd(.04, .1), c: [.4, .36, .46], l: .8 }); } if (Math.hypot(h.x - f.x - Math.sin(f.yaw) * 1.6, h.z - f.z - Math.cos(f.yaw) * 1.6) < 4.2) hurtHero(f.dmg * 1.2, f.x, f.z); }
      else { Sound.play('swing', .7); const R = T.rng + (f.type === 'sprint' ? 0 : .25), arc = f.type === 'long' || boss ? 1.4 : .95; if (d < R + .25 && Math.abs(angDiff(f.yaw, to)) < arc) hurtHero(f.dmg, f.x, f.z); }
    }
    if (f.t > D + .32) { f.st = 'rest'; f.t = 0; f.tok = false; f.cd = T.cd * rnd(.8, 1.3) * (boss && f.hp < f.max * .4 ? .6 : 1); f.air = 0; if (boss && ++f.n % 4 === 0 && foes.length < G.cap) for (let i = 0; i < 3; i++) spawn('sprint', Math.random() * 2 | 0); }
  } else if (f.st === 'rest') { o.set(Q.stand); turn(3); if (f.t > .35) f.st = 'chase'; }
  else if (f.st === 'stag') { o.set(Q.stag); rate = 24; if (f.t > f.stagD) { f.st = 'chase'; f.cd = Math.min(Math.max(f.cd, .15), .5); } }
  if (spd > .2) {
    const a = clamp(spd / 3.4, .35, 1), hunch = f.type === 'sprint' ? .75 : f.type === 'shade' ? .15 : .32; f.ph += dt * (2.2 + spd * 1.75 / (f.sc * (T.L.leg || 1))); const s = Math.sin(f.ph); moveCycle(f.ph, o, Q.stand, a * .85); o[PO.c] = hunch; o[PO.c + 2] = s * .09; o[PO.hd] = -hunch * .8; o[PO.hd + 2] = .18 + Math.sin(f.ph * .5) * .16; if (Math.random() < .01) o[PO.hd + 1] = 1;
    if (f.type === 'sprint') { o[PO.ar] = .7 + s * .4; o[PO.al] = .7 - s * .4; o[PO.er] = -.5; o[PO.el] = -.5; o[PO.pos + 1] -= .1; } else if (f.type === 'long') { o[PO.ar] = s * .3 - .15; o[PO.al] = -s * .3 - .15; } else { o[PO.ar] = -1.0 + s * .16; o[PO.al] = -.75 - s * .16; o[PO.er] = -.45; o[PO.el] = -.7; o[PO.wr] = .7; o[PO.wl] = .5; }
  } else if (f.st === 'chase' && f.root <= 0) { o[PO.hd + 2] = .22 + Math.sin(G.time * 1.3 + f.ph) * .15; o[PO.c] += Math.sin(G.time * 2 + f.ph) * .04; }
  if (MEET[f.type]) { newPose(f, o, spd); if (d < 17 && f.st !== 'rise') meet(f.type); } if (f.root > 0) vx = vz = 0; if (f.soak > 0) { f.soak -= dt; if (Math.random() < .12) part({ x: f.x + rnd(-.25, .25), y: rnd(.6, 1.7) * f.sc, z: f.z + rnd(-.25, .25), g: 8, s: .045, l: .4, c: pick(WASSER), em: 1 }); } if (f.slow > 0) { f.slow -= dt; vx *= .62; vz *= .62; }
  for (const q of foes) if (q !== f && alive(q)) { const ax = f.x - q.x, az = f.z - q.z, l = Math.hypot(ax, az), m = f.rad + q.rad + .25; if (l < m && l > .001) { const p = (m - l) * 4; vx += ax / l * p; vz += az / l * p; } }
  if (d < f.rad + .42 && f.st !== 'rise') { f.x -= dx / d * (f.rad + .42 - d); f.z -= dz / d * (f.rad + .42 - d); }
  f.kx *= Math.exp(-dt * 7); f.kz *= Math.exp(-dt * 7); f.x += (vx + f.kx) * dt; f.z += (vz + f.kz) * dt; if (f.st !== 'rise') collide(f, f.rad);
  mix(f.pose, o, 1 - Math.exp(-dt * rate), f.pose); f.rig.solve(f.pose, f.x, f.air || 0, f.z, f.yaw, f.sc);
}

/* ---------- Runden und Wellen ---------- */
function pickType(r) { const pool = [['wander', 6]]; if (r >= 2) pool.push(['sprint', 2 + r * .3]); if (r >= 3) pool.push(['thrower', 1.5]); if (r >= 4) pool.push(['long', 1.4 + r * .08]); if (r >= 6) pool.push(['shade', 1.6]); poolNew(pool, r); if (r % 5 === 2 && r > 5) return 'sprint'; let k = rnd(pool.reduce((a, b) => a + b[1], 0)); for (const p of pool) { k -= p[1]; if (k <= 0) return p[0]; } return 'wander'; }
function awaken() { // Tor wecken: im Kreis Gegner zu Blumen machen, bei halbem Garten kommt der Boss
  const T = World.tp; run.tp = 'active'; run.ch = 0; run.phase = 'fight'; run.gneed = Math.min(30, 11 + run.stage * 3); run.nboss = run.stage > 4 && run.stage % 4 === 0 ? 2 : 1; run.need = run.nboss; run.called = false; run.spawnT = .5; plotGarden();
  Sound.mode('boss'); Sound.play('moon'); shake(.7); punch(.8); beam(T.x, T.z, 1.3, 16, 1.4); ring(T.x, T.z, 9, .9, [1, .3, .42, 1], .3);
}
function openGate() {
  const T = World.tp; run.tp = 'open'; run.phase = 'open'; growGarden(T.x, T.z, 1); Sound.mode('calm'); Sound.play('bloom'); Sound.play('level'); G.flash = .3; shake(.6); punch(1); ring(T.x, T.z, 24, 1.3, [1, .4, .5, 1], .15); beam(T.x, T.z, 1.8, 18, 1.6); swirl(T.x, T.z, 7, 90, 5); for (const f of foes) if (alive(f)) kill(f, { flower: 1 }); heal(maxHp() * .5, true); if (run.goal) run.goal.done = true; const p = goalPay('garten', run.stage); run.ess += p; plantHome(); run.pickT = 1.1; UI.mission(1);
}
/* Heimkehr: neben dem offenen Tor blüht eine helle Lilie. Wer hineinsteigt, bringt alles nach Hause */
function cashIn(home) { if (!run || run.bank) return; tallyEss(); run.bank = { home, sum: run.sum, m: home ? harvest() : keepRate(), n: pearls(home) }; Meta.bank(run.bank.n, run); }
function plantHome() { if (run.stage % 4) return; const T = World.tp; let b = null, bd = 1e9; for (let i = 0; i < 40; i++) { const s = i & 1 ? 1 : -1, a = T.f + s * (.75 + (i >> 1) * .11), x = T.x + Math.sin(a) * 5.4, z = T.z + Math.cos(a) * 5.4, w = World.wk(x, z); if (World.pois.some(q => Math.hypot(q.x - x, q.z - z) < 3)) continue; const c = (w < -1 ? 0 : 50 + w * 10) + (i >> 1); if (c < bd) { bd = c; b = [x, z]; } } run.home = { x: b[0], z: b[1], t: -.7 }; }
function goHome() { rushPay(); const h = hero; h.st = 'home'; h.t = 0; h.did = 0; h.inv = 99; h.spin = 0; h.py0 = h.yaw; trail = []; run.moonT = 0; run.sky = null; run.prompt = ''; Sound.play('vine'); Sound.play('petal'); swirl(run.home.x, run.home.z, 2.4, 40, 3); }
function useMap(th, shop = false) { if (World) World.statics.forEach(m => R3.free(m)); World = buildWorld(R3, th, shop); }
function nextMap() { // Wegwahl, dann Reise
  if (G.state !== 'play') return; rushPay(); Sound.play('moon'); G.flash = .3; UI.route(nextOpts(), o => {
    G.state = 'travel'; run.stage++; run.D += .3; UI.wipe(() => { clearAll(); run.tp = 'idle'; run.ch = 0; run.garden = null; run.home = null; run.phase = 'break'; run.t = 3; run.mt = 0; run.moonT = 0; run.sky = null; run.storm = null; run.w = {}; run.called = false; R3.red = 0; I.buf = {}; hero.reload = 0; hero.aimT = 0; G.state = 'play'; enter(o.goal, o.th); });
  });
}
function stepSky(dt) {
  if (run.sky) { const k = run.sky, h = hero; k.t += dt; k.kick *= Math.exp(-dt * 9); const tx = h.x + Math.sin(cam.yaw) * 8, tz = h.z + Math.cos(cam.yaw) * 8, ty = 7.3 + Math.sin(G.time * 2) * .15;
    if (k.st === 'up') { const u = clamp(k.t / .42, 0, 1), e = 1 - (1 - u) ** 3; k.x = lerp(k.fx, tx, e); k.y = lerp(k.fy, ty, e); k.z = lerp(k.fz, tz, e); if (u >= 1) { k.st = 'on'; Sound.play('blade'); shake(.35); star(k.x, k.y - 2, k.z, 4.5, [1, .25, .3]); ring(k.x, k.z, 6, .6, [1, .2, .28, 1], .2, 6); } }
    else if (k.st === 'on') { const q = 1 - Math.exp(-dt * 3.2); k.x += (tx - k.x) * q; k.z += (tz - k.z) * q; k.y = ty; run.moon -= dt;
      if (run.moon <= 0 && run.moonT > .7) { run.moon = .16; skyStrike(k); }
      if (run.moonT <= .5) { k.st = 'back'; k.t = 0; k.fx = k.x; k.fy = k.y; k.fz = k.z; } }
    else { const m = h.rig.w[5], u = clamp(k.t / .4, 0, 1), e = u * u; k.x = lerp(k.fx, m[12], e); k.y = lerp(k.fy, m[13], e); k.z = lerp(k.fz, m[14], e); if (u >= 1) { run.sky = null; h.sq = 1; Sound.play('perfect'); shake(.25); star(m[12], m[13], m[14], 2.6, [1, .35, .4]); petals(h.x, 1.2, h.z, 24, 1.2); } }
    if (Math.random() < .8) part({ x: k.x + rnd(-.8, .8), y: k.y - rnd(0, 4), z: k.z + rnd(-.8, .8), vx: rnd(-1, 1), vy: rnd(-1, 1), vz: rnd(-1, 1), g: .4, s: .08, k: 1, c: pick(PE), l: .9, asp: .6, vr: 5, em: 1 }); }
}
function stepRun(dt) {
  run.time += dt; run.t -= dt;
  stepPods(dt); stepRules(dt); if (G.state !== 'play') return; stepStorm(dt); stepWater(dt); if (run.moonT > 0) run.moonT -= dt; if (run.home) run.home.t += dt;
  stepSky(dt);
  R3.red += ((run.moonT > 0 ? 1 : run.swarm ? .85 : 0) - R3.red) * (1 - Math.exp(-dt * 2.2));
  const T = World.tp, n = foes.filter(f => alive(f) && !f.sleep).length, act = run.tp === 'active', late = false; run.mt += dt;
  stepGoal(dt); if (run.tut && stepTut(dt)) return; if (run.phase === 'open') return; const w = run.D | 0, gk = run.goal ? run.goal.k : '', rush = gk === 'rush' && !run.swarm; run.D += dt / 60 * .55 * 1.12 ** (run.stage - 1) * (late ? 2.6 : 1) * (rush ? .5 : 1); if ((run.D | 0) > w) Sound.play('round');
  if (act && !run.swarm) {
    if (Math.random() < dt * 14) { const a = rnd(TAU); part({ x: T.x + Math.cos(a) * 9, y: .1, z: T.z + Math.sin(a) * 9, vy: rnd(1, 2.6), g: -.3, s: .07, k: 1, c: pick(PE), l: 1.2, asp: .6, vr: 4, em: 1 }); }
    if (run.ch >= .599 && !run.called) { run.called = true; const K = run.nboss > 1 ? [0, 1] : [run.stage % 2]; K.forEach(k => spawn('boss', k)); punch(1); }
    if (run.called && run.need <= 0) { openGate(); return; }
  }
  if (run.phase === 'break') { if (run.t <= 0) { run.phase = 'fight'; run.spawnT = 0; Sound.mode(act ? 'boss' : 'fight'); } return; }
  run.spawnT -= dt; Sound.heat(clamp(n / 12, 0, 1)); const cap = run.swarm ? G.cap + 8 : Math.min(G.cap + Math.min(4, hard(run.D) * .5 | 0), 3.4 + run.D * 1.6 + (act ? 3.5 : 0) + (gk === 'horde' ? Math.min(3.5, 1.5 + run.stage * .5) : 0) - (run.stage === 1 ? 1.5 : 0) + Math.min(4, hard(run.D) * .5)) * (rush ? .62 : 1);
  if (run.spawnT <= 0 && n < cap) { const el = run.D > 2 && Math.random() < Math.min(.32, .04 + run.D * .012 + hard(run.D) * .012), near = act && World.spawnAt(4, 11); const f = spawn(run.swarm && Math.random() < .5 ? 'sprint' : pickType(run.D | 0), Math.random() * 2 | 0, near ? near[0] : undefined, near ? near[1] : undefined, 'rise', el); if (act && f.elite) punch(.3); run.spawnT = run.swarm ? .22 : rnd(1.3, 2.2) / (1 + (run.D - 1) * .17) * (act || gk === 'horde' ? .5 : 1); }
}
let hazards = [];
function stepMisc(dt) {
  const id = World.th.id; if ((id === 'glut' || id === 'tiefe') && run.phase !== 'open' && G.state === 'play' && (run.hz = (run.hz || 4) - dt) <= 0) { run.hz = rnd(1.4, 3); const a = rnd(TAU), r = rnd(1, 9), x = hero.x + Math.cos(a) * r, z = hero.z + Math.sin(a) * r; if (World.wk(x, z) < -.8) hazards.push({ x, z, t: 0, k: id }); }
  for (const q of hazards) { q.t += dt; if (q.t > 1.15) { q.gone = 1; const f = q.k === 'glut'; Sound.play('slam'); shake(.25); beam(q.x, q.z, f ? 1.4 : .8, f ? 6 : 16, .5, f ? [1, .45, .12] : [.6, 1, .95]); ring(q.x, q.z, 2.6, .4, f ? [1, .4, .1, 1] : [.5, 1, .9, 1], .4); for (let i = 0; i < 22; i++) { const a = rnd(TAU); part({ x: q.x, y: .2, z: q.z, vx: Math.cos(a) * rnd(1, 4), vy: rnd(3, 8), vz: Math.sin(a) * rnd(1, 4), g: 10, s: rnd(.04, .1), l: rnd(.5, 1), c: f ? [1, rnd(.3, .7), .1] : [.7, 1, .95], em: 1 }); } if (Math.hypot(hero.x - q.x, hero.z - q.z) < 2.3) hurtHero(11 + run.stage * 2, q.x, q.z); for (const g of foes) if (alive(g) && Math.hypot(g.x - q.x, g.z - q.z) < 2.6) hurtFoe(g, 40 + run.stage * 15, { brk: 1, noLeech: 1 }); } } hazards = hazards.filter(q => !q.gone);
  for (const q of World.pois) q.t = (q.t || 0) + dt;
  for (const q of World.pods) { q.r -= dt; if (q.r <= 0 && hero.hp < maxHp() && Math.hypot(hero.x - q.x, hero.z - q.z) < 1.5) { q.r = 28; heal(maxHp() * .3, true); Sound.play('pick'); petals(q.x, 1, q.z, 26); beam(q.x, q.z, .7, 5, .6, [.85, .92, .3]); } }
  for (const b of blades) { b.t += dt; b.age += dt; if (!b.land) { if (b.f && alive(b.f)) { b.x = b.f.x; b.z = b.f.z; } if (!b.bolt) { const u = clamp(b.t / b.d, 0, 1); for (let i = 0; i < 2; i++) part({ x: lerp(b.x0, b.x, u) + rnd(-.1, .1), y: lerp(b.y0, .8, u), z: lerp(b.z0, b.z, u) + rnd(-.1, .1), g: .3, s: b.w ? .05 : .07, k: b.w ? 0 : 1, c: pick(b.w ? WASSER : PE), l: .45, em: 1, asp: .6, vr: 6 }); } if (b.w && b.t >= b.d) { b.gone = 1; Sound.play('splash'); splash(b.x, .3, b.z, 16, 1.5); ring(b.x, b.z, 2.1, .35, [.5, .85, 1, 1], .35); soakArea(b.x, b.z, 1.9, 21, { kb: 2, brk: 1, bleed: Math.random() < .5 ? 1 : 0 }); } else if (b.t >= b.d) { b.land = true; b.t = 0; Sound.play('blade'); shake(b.bolt ? .2 : .14); if (b.bolt) star(b.x, .5, b.z, 2.6, [1, .55, .55]); ring(b.x, b.z, 2.2, .35, [.95, .2, .25, 1], .4); crack(b.x, b.z, 2.1, 1); petals(b.x, .4, b.z, 6, .8); sparks(b.x, .2, b.z, 7, [1, .4, .3]); for (const f of foes) if (alive(f)) { const dx = f.x - b.x, dz = f.z - b.z, l = Math.hypot(dx, dz) || 1; if (l < 2 + f.rad * .5) hurtFoe(f, 27 * skMul(), { dx: dx / l, dz: dz / l, kb: 3, brk: 1, bleed: 1 }); } } } else if (b.t > 1.1) b.gone = 1; } blades = blades.filter(b => !b.gone);
  for (const s of shots) { s.t += dt; s.x += Math.sin(s.a) * s.v * dt; s.z += Math.cos(s.a) * s.v * dt; if (s.t > s.l || World.wk(s.x, s.z) > .9) s.gone = 1;
    if (stepShot(s, dt)) continue;
    if (s.k === 'wave') { if ((s.ct = (s.ct || 0) - dt) <= 0) { s.ct = .09; crack(s.x, s.z, 1.5, .6); } for (let i = 0; i < 2; i++) part({ x: s.x + rnd(-1.6, 1.6), y: rnd(.6, 1.2), z: s.z + rnd(-1, 1), g: 2, s: .05, c: pick(PE), l: .5, em: 1 }); for (const f of foes) if (alive(f) && !s.hit.has(f)) { const dx = f.x - s.x, dz = f.z - s.z, al = dx * Math.sin(s.a) + dz * Math.cos(s.a), ac = Math.abs(dx * Math.cos(s.a) - dz * Math.sin(s.a)); if (Math.abs(al) < 1 && ac < 2.1 + f.rad) { s.hit.add(f); hurtFoe(f, 30 * skMul(), { dx: Math.sin(s.a), dz: Math.cos(s.a), kb: 4, drain: 1, bleed: 2, brk: 1 }); G.stop = .04; for (let i = 0; i < 6; i++) part({ x: f.x, y: 1.2, z: f.z, vx: rnd(-1, 1), vy: rnd(0, 2), vz: rnd(-1, 1), g: 0, s: .055, c: [.95, .15, .22], em: 1, l: .7, home: 1 }); } } }
    else { for (const b of World.obstacles) if (Math.hypot(s.x - b.x, s.z - b.z) < b.r) s.gone = 1; if (Math.hypot(s.x - hero.x, s.z - hero.z) < .62) { if (hurtHero(s.dmg, s.x, s.z)) s.gone = 1; } if (hero.st === 'atk' && hero.t / hero.atk.d > .2 && hero.t / hero.atk.d < .6 && Math.hypot(s.x - hero.x, s.z - hero.z) < 1.9) { s.gone = 1; sparks(s.x, 1.2, s.z, 10); Sound.play('hit'); } } } shots = shots.filter(s => !s.gone);
  for (const d of drops) { d.t += dt; if (d.hop && d.t < d.hop) { const u = d.t / d.hop; part({ x: lerp(d.fx, d.x, u), y: 1 + Math.sin(u * Math.PI) * 2.6, z: lerp(d.fz, d.z, u), g: .5, s: .07, l: .5, c: [1, .85, .4], em: 1 }); if (d.t + dt >= d.hop) { Sound.play('pick'); ring(d.x, d.z, 1.7, .35, [1, .8, .35, 1], .3); petals(d.x, .2, d.z, 22, 1.2); beam(d.x, d.z, .7, 7, .7, [1, .82, .4]); star(d.x, .8, d.z, 2, [1, .85, .45]); } continue; } if (d.k === 'item' && d.t < (d.hop || 0) + .45) continue; if (Math.hypot(d.x - hero.x, d.z - hero.z) < 1.7 && hero.st !== 'dead') { d.gone = 1; takeDrop(d); } if (d.t > 22 && d.k !== 'item') d.gone = 1; if (Math.random() < .25) part({ x: d.x + rnd(-.6, .6), y: rnd(.1, .6), z: d.z + rnd(-.6, .6), vy: rnd(1, 2), g: -.4, s: .045, l: .9, c: DROPC[d.k], em: 1 }); } drops = drops.filter(d => !d.gone);
}
function stepFx(dt) {
  for (const p of parts) { p.t += dt; if (p.home && hero) { const dx = hero.x - p.x, dy = 1.2 - p.y, dz = hero.z - p.z, l = Math.hypot(dx, dy, dz) || 1; p.vx += dx / l * 40 * dt; p.vy += dy / l * 40 * dt; p.vz += dz / l * 40 * dt; } p.vy -= p.g * dt; if (p.dr) { const k = Math.exp(-p.dr * dt); p.vx *= k; p.vy *= k; p.vz *= k; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt; if (p.y < .03 && p.vy < 0) { p.y = .03; p.vx *= .5; p.vz *= .5; p.vy = 0; p.vr = 0; if (p.stain) { fallen(p.x, p.z, 0); p.t = 9; } } } parts = parts.filter(p => p.t < p.l);
  const C = hero; const W = World.th.weather, rate = { petal: 22, snow: 70, leaf: 24, ember: 34, rain: 180 }[W]; for (let k = dt * rate; k > 0; k--) if (Math.random() < k && parts.length < 420) { const a = rnd(TAU), r = rnd(1, 13), o = { x: C.x + Math.cos(a) * r, y: rnd(3, 7), z: C.z + Math.sin(a) * r };
    if (W === 'petal') part({ ...o, vx: rnd(-.9, -.2), vy: -.5, vz: rnd(-.3, .5), g: .12, s: rnd(.04, .07), l: rnd(5, 8), k: 1, vr: rnd(-3, 3), c: pick(PE), asp: rnd(.4, .8) });
    if (W === 'snow') part({ ...o, vx: rnd(-1.4, -.4), vy: rnd(-1.5, -.8), vz: rnd(-.3, .5), g: .05, s: rnd(.02, .045), l: rnd(3, 5), c: [.95, .97, 1] });
    if (W === 'leaf') part({ ...o, vx: rnd(-1.6, -.3), vy: -.6, vz: rnd(-.6, .6), g: .15, s: rnd(.05, .09), l: rnd(5, 8), k: 1, vr: rnd(-4, 4), c: pick([[.88, .45, .12], [.95, .65, .2], [.7, .25, .1]]), asp: rnd(.5, .9) });
    if (W === 'ember') part({ ...o, y: rnd(0, 2), vx: rnd(-.5, .5), vy: rnd(.6, 1.8), vz: rnd(-.5, .5), g: -.15, s: rnd(.018, .04), l: rnd(2, 4), c: pick([[1, .5, .15], [1, .3, .08], [1, .75, .35]]), em: 1 });
    if (W === 'rain') part({ ...o, y: rnd(5, 9), vx: -1.2, vy: -17, vz: 0, g: 0, s: rnd(.13, .24), l: .6, r: -.07, c: [.6, .85, .88], asp: .07 }); }
  for (const g of ghosts) g.t += dt; ghosts = ghosts.filter(g => g.t < g.l); for (const k of spikes) k.t += dt; spikes = spikes.filter(k => k.t < k.l); for (const d of decals) d.t += dt; decals = decals.filter(d => d.t < d.l); for (const f of fxs) f.t += dt; fxs = fxs.filter(f => f.t < f.d); for (const f of floats) f.t += dt; floats = floats.filter(f => f.t < (f.big === 2 ? 1.1 : .75));
  flowers = flowers.filter(f => f.t < f.l); if (flowers.length) { const D = World.flData; flowers.forEach((f, i) => { f.t += dt; const u = clamp(f.t / .7, 0, 1), s = f.s * (u < 1 ? 1 - (1 - u) ** 3 * Math.cos(u * 8) : 1) * clamp((f.l - f.t) / 1.2, 0, 1) + .001; D.set([f.x, gy(f.x, f.z), f.z, f.y, s, s, s, 0], i * 8); }); } World.flowers.inst.n = flowers.length; if (run && run.garden && run.gdirty > 0) { run.gdirty -= dt; for (const b of World.beds) b.inst.n = 0; for (const q of run.garden) { if (q.t === null) continue; q.t += dt; if (q.t < 0) continue; const u = clamp(q.t / .7, 0, 1), k = q.s * (1 - (1 - u) ** 3 * Math.cos(u * 8)) + .001, b = World.beds[q.k]; b.d.set([q.x, gy(q.x, q.z), q.z, q.y, k, k, k, 0], b.inst.n++ * 8); } const g2 = R3.gl; for (const b of World.beds) { g2.bindBuffer(g2.ARRAY_BUFFER, b.inst.b); g2.bufferSubData(g2.ARRAY_BUFFER, 0, b.d); } } if (!run || !run.garden) for (const b of World.beds) b.inst.n = 0; const gl = R3.gl; gl.bindBuffer(gl.ARRAY_BUFFER, World.flowers.inst.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, World.flData);
}

/* ---------- Kamera und Bildaufbau ---------- */
function stepCam(dt, raw) {
  const s = G.set.sens, K = I.keys; cam.man -= raw; let kx = 0; if (K.ArrowLeft) kx += 1; if (K.ArrowRight) kx -= 1; if (K.ArrowUp) I.camY -= raw * 260; if (K.ArrowDown) I.camY += raw * 260; if (kx) { cam.yaw += kx * raw * 2.6 * s; cam.man = 1.2; }
  if (I.camX || I.camY) { cam.yaw -= I.camX * .0052 * s; cam.pitch = clamp(cam.pitch + I.camY * .0038 * s * (G.set.inv ? -1 : 1), .06, 1.05); I.camX = I.camY = 0; cam.man = G.touch ? 2.8 : 1.4; } if (I.look) cam.man = Math.max(cam.man, 1.2);
  if (G.set.auto && !G.free && cam.man <= 0 && hero.st !== 'dead') { // sanftes Nachführen
    const n = nearest(hero.x, hero.z, 11), d = inputDir(); let w = null, r = 0; if (n) { w = Math.atan2(n.x - hero.x, n.z - hero.z); r = 1.15; } else if (d) { w = Math.atan2(d.x, d.z); r = .9; } if (w !== null) { const a = angDiff(cam.yaw, w); if (Math.abs(a) > .35 && Math.abs(a) < 2.7) cam.yaw += clamp(a, -1, 1) * r * raw * (Math.abs(a) - .3); }
  }
  const k = 1 - Math.exp(-raw * 11); cam.x += (hero.x - cam.x) * k; cam.z += (hero.z - cam.z) * k; cam.gy += (gy(hero.x, hero.z) - cam.gy) * (1 - Math.exp(-raw * 7));
}

function draw() {
  const S = { time: G.time, moon: MOON, statics: World.statics, models: [], skins: [], fx: [], parts: 0 }, asp = R3.w / R3.h; let n = 0; const D = R3.partData, H = hero;
  const add = (x, y, z, s, c, a, r, asp, k) => { if (n >= R3.partMax) return; const o = n++ * 12; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = s; D[o + 4] = c[0]; D[o + 5] = c[1]; D[o + 6] = c[2]; D[o + 7] = a; D[o + 8] = r; D[o + 9] = asp; D[o + 10] = k; };
  if (G.state === 'menu' || G.state === 'load' || G.state === 'launch') {
    drawMenu(S, asp);
  } else if (G.state === 'demo') Demo.look(S, asp); else {
    const port = asp < .9, dist = (port ? 7.3 : 6.1) + (foes.some(f => f.type === 'boss' && alive(f)) ? 1.6 : 0) + (run.sky ? 2.2 : 0); G.up = lerp(G.up || 0, run.sky ? 1.5 : 0, .06); G.cine = 0; cam.dist += ((G.cine ? 3.3 : dist) - cam.dist) * (G.cine ? .09 : .05); if (run.intro > 0) run.intro -= .0167; const iv = run.intro > 0 ? ease(clamp(run.intro / 1.5, 0, 1)) : 0, CY = cam.yaw + iv * 2.3, CD = cam.dist + iv * 2.5, CP = clamp(cam.pitch - iv * .22, .05, 1.1), cp = Math.cos(CP), sp = Math.sin(CP), q = G.shake * .3, sx = (Math.random() - .5) * q, sy = (Math.random() - .5) * q;
    S.fov = (port ? 1.12 : .92) * (1 + (G.punch || 0) * .1); S.cam = [cam.x - Math.sin(CY) * cp * CD + sx, cam.gy + 1.25 + sp * CD + sy, cam.z - Math.cos(CY) * cp * CD + sx]; S.cam[1] = Math.max(S.cam[1], gy(S.cam[0], S.cam[2]) + .55); S.target = [cam.x + sx, cam.gy + 1.25 + G.up + sy + (H.st === 'land' ? Math.min(H.y * .35, 2.4) : 0), cam.z]; S.focus = [H.x, gy(H.x, H.z), H.z]; S.shR = 14; S.roll = sx * .15;
  }
  const lo = run && H.hp < maxHp() * .35; S.hurt = (H.flash || 0) * .5 + (lo ? .34 + Math.sin(G.time * 6) * .14 : 0); S.flash = G.flash || 0; G.gr = lerp(G.gr || 0, G.cine ? .9 : 0, G.cine ? .12 : .5); S.gray = H.st === 'dead' ? clamp(H.t, 0, .85) : G.gr;
  const HY = S.focus[1], gone = UI.viewArm() || H.st === 'home' && H.t > 1.42; if (!gone) S.skins.push({ mesh: HM.mesh, y: HY, B: H.rig.B, hero: 1, face: 0, fbox: HM.fbox, tint: H.flash > 0 ? [.9, .2, .2, H.flash * .5] : null }); if (armed() && !gone && !(!run && SC.hide)) armModels(S, H, HY, H.buff && (H.buff.dmg > 0 || H.buff.one > 0) ? [.95, .5, .3, .18 + .12 * Math.sin(G.time * 8)] : null);
  if (!gone && run && wearKey()) drawWear(S, H, HY, wearKey(), clamp((run.wt === undefined ? 9 : run.wt) / .5, 0, 1), H.flash > 0 ? [.9, .2, .2, H.flash * .5] : null); drawRules(S);
  for (const f of foes) {
    const m = Models[f.kind], bl = f.st === 'bloom' ? clamp(f.t / .5, 0, 1) : 0, w = f.st === 'wind' ? clamp(f.t / TYPES[f.type].wind, 0, 1) : 0; const FY = gy(f.x, f.z); S.skins.push({ mesh: m.mesh, y: FY, B: f.rig.B, face: f.kind + 1, fbox: m.fbox, dis: clamp(f.dis, 0, 1), ash: f.st === 'dead' && f.cut !== undefined ? [FY + f.cut, .34 * f.sc, 0, 0] : null, ghost: TYPES[f.type].ghost && f.st !== 'wind' ? TYPES[f.type].ghost : 0, tint: bl ? [.72, .08, .2, bl * .85] : f.flash > .05 ? [1, .85, .8, f.flash * .75] : w ? [1, .25, .15, w * .3] : f.elite ? [.35, .0, .12, .38] : run && inGate(f) ? [1, .35, .5, .2] : null });
    if (f.st === 'wind') { const T = TYPES[f.type], slam = f.mode === 'slam' || f.mode === 'leap'; if (f.type === 'sniper' || f.mode === 'heal') { } else if (f.type !== 'thrower') { if (slam) { const X = f.mode === 'leap' ? hero.x : f.x + Math.sin(f.yaw) * 1.6, Z = f.mode === 'leap' ? hero.z : f.z + Math.cos(f.yaw) * 1.6; S.fx.push({ mode: 2, m: M4.trs(X, .05, Z, Math.PI / 2, 0, 0, 4.2), c: [1, .2, .12, .9], p: [4, w, 0, 0] }); } else if (f.type === 'long' || f.type === 'boss' || f.type === 'wander') S.fx.push({ mode: 2, m: M4.trs(f.x, .05, f.z, Math.PI / 2, f.yaw, 0, T.rng + .3), c: [1, .2, .12, f.type === 'wander' ? .5 : .9], p: [f.type === 'wander' ? .8 : 1.3, w, 0, 0] }); } else S.fx.push({ mode: 3, m: billboard(S, f.rig.w[5][12], f.rig.w[5][13], f.rig.w[5][14], .3 + w * .25), c: [1, .25, .2, 1.4] }); }
    drawGear(S, f, FY); if (f.bleed > 0 && alive(f) && f.type !== 'x') { const k = .75 + f.bleed * .17, bn = f.rig.w[1]; [[.05, .24, .11, 1.5, 0], [-.14, .33, .02, .2, -.9], [.13, .3, -.06, -1.2, .5], [-.03, .1, .1, 1.5, .3], [.02, .16, -.1, -1.5, 0]].slice(0, f.bleed).forEach(([x, y, z, rx, rz]) => S.models.push({ mesh: Models.mark, y: FY, m: M4.mul(bn, M4.trs(x, y, z, rx, 0, rz, k)) })); }
    if (f.st === 'rose') { const u = clamp(f.t / .85, 0, 1), k = 1 - (1 - u) ** 3 * Math.cos(u * 7), q = f.sc * (1 + (f.type === 'boss' ? .15 : .1)); S.models.push({ mesh: Models.rosebush, y: FY, m: M4.trs(f.x, 0, f.z, 0, f.ph + Math.min(f.t, 1.6) * .25, 0, q * (.55 + .45 * k), q * Math.max(.01, k), q * (.55 + .45 * k)), ash: f.t > 1.6 ? [FY + f.cut, .55 * f.sc, 0, 0] : null }); }
    if (f.st === 'dead') { const g = clamp((f.t - .22) / .4, 0, 1), w = f.rig.w, k = (1 - (1 - g) ** 3) * 1.15; if (g > 0) for (const [b, x, y, z, rx, rz] of [[2, .02, .22, 0, -.3, 0], [1, .02, .26, .1, 1.3, 0], [3, 0, .02, 0, 0, .7], [6, 0, .02, 0, 0, -.7], [1, -.04, .12, -.09, -1.4, 0], [0, .06, .06, .08, 1.2, -.4]]) S.models.push({ mesh: Models.mark, y: FY, m: M4.mul(w[b], M4.trs(x, y, z, rx, 0, rz, k)), ash: f.cut !== undefined ? [FY + f.cut, .34 * f.sc, 0, 0] : null }); }
    if (f.bt < 1.95) { const t = f.bt, g = 1 - (1 - clamp(t / .36, 0, 1)) ** 3, op = ease(clamp((t - .4) / .42, 0, 1)), si = clamp((t - 1.3) / .6, 0, 1), q = f.sc * 1.3 * g; for (let i = 0; i < 11; i++) { const inn = i > 6, a = inn ? (i - 7) / 4 * TAU + .4 : i / 7 * TAU, tl = (inn ? .02 : .1) + op * (inn ? .95 : 1.38) + Math.sin(t * 9 + i) * .02; S.models.push({ mesh: Models.bud, y: FY, m: M4.mul(M4.trs(f.x, -.12 - si * .5, f.z, 0, a + t * .35), M4.trs(0, 0, (inn ? .1 : .2) * q, tl, 0, 0, q * (inn ? .82 : 1))), dis: si, tint: [1, .5, .55, inn ? .16 : 0] }); } }
    if (f.elite && alive(f)) S.models.push({ mesh: Models.crown, y: FY, m: M4.mul(f.rig.w[2], M4.trs(0, .255, -.01)) });
    if (f.root > 0 && alive(f)) for (let i = 0; i < 3; i++) { S.models.push({ mesh: Models.vine, m: M4.trs(f.x, 0, f.z, 0, i * 2.1 + f.ph, 0, f.sc * 1.05, f.sc * clamp(f.root * 3, 0, 1), f.sc * 1.05) }); }
  }
  for (const g of ghosts) S.skins.push({ mesh: HM.mesh, y: g.y, B: g.B, face: -1, fbox: HM.fbox, ghost: .35 + .65 * g.t / g.l, tint: [...g.c, .92] });
  for (const k of spikes) if (k.t > 0) S.models.push({ mesh: Models.run[k.m], m: M4.trs(k.x, 0, k.z, 0, k.a, 0, k.s), grow: Math.max(.01, 7 * (1 - (1 - clamp(k.t / .55, 0, 1)) ** 2) * clamp((k.l - k.t) / .5, 0, 1)) });
  const toward = (x, y, z, dx, dy, dz, sc) => M4.trs(x, y, z, Math.asin(clamp(-dy / (Math.hypot(dx, dy, dz) || 1), -1, 1)), Math.atan2(dx, dz), 0, sc);
  drawBolts(S); for (const b of blades) { const dx = b.x - b.x0, dy = .3 - b.y0, dz = b.z - b.z0, l = Math.hypot(dx, dy, dz), u = b.land ? 1 : clamp(b.t / b.d, 0, 1), bk = b.land ? 1.05 / l : 0; S.models.push({ mesh: b.w ? Models.drop : Models.sword, m: toward(b.x0 + dx * (u - bk), b.y0 + dy * (u - bk), b.z0 + dz * (u - bk), dx, dy, dz, b.w ? 1.9 : b.bolt ? 1.6 : 1), dis: b.land ? clamp((b.t - .45) / .6, 0, 1) : 0 }); }
  if (run && run.sky) { const k = run.sky, u = k.st === 'up' ? clamp(k.t / .42, 0, 1) : k.st === 'back' ? 1 - clamp(k.t / .4, 0, 1) : 1, sc = isGun() ? lerp(GUNS, 5.6, u) : lerp(SWS, 3.1, u); S.models.push({ mesh: isGun() ? Models.gun : Models.sword, y: HY, m: M4.trs(k.x, k.y + k.kick * .35, k.z, k.st === 'on' ? Math.PI / 2 + Math.sin(G.time * 1.7) * .08 : k.st === 'up' ? -Math.PI / 2 + clamp((u - .55) / .45, 0, 1) * Math.PI : Math.PI / 2, G.time * (k.st === 'on' ? 1.1 : 16), 0, sc), tint: [1, .24, .32, .5 + k.kick * .3] }); if (k.st === 'on') S.fx.push(...(() => { const ax = k.x - S.cam[0], az = k.z - S.cam[2], l = Math.hypot(ax, az) || 1, bx = k.x + ax / l * 2.4, bz = k.z + az / l * 2.4, q = billboard(S, bx, 6, bz, 1.1); return [{ mode: 3, m: billboard(S, bx, k.y - 1.6, bz, 4.6), c: [1, .5, .5, .95] }, { mode: 8, m: new Float32Array([q[0], 0, q[2], 0, 0, 7, 0, 0, 0, 0, 1, 0, bx, 7, bz, 1]), c: [1, .2, .3, .5] }]; })(), { mode: 5, m: M4.trs(k.x, k.y - .1, k.z, Math.PI / 2, 0, 0, 2.6), c: [.95, .12, .24, .6] }); }
  for (const s of shots) if (s.k === 'wave') { const k = 1 - s.t / s.l; S.fx.push({ mode: 4, m: M4.mul(M4.trs(s.x, 1.05, s.z, 0, s.a, 0, 1), M4.trs(0, 0, -.8, Math.PI / 2, 0, 0, 2.8)), c: [.95, .08, .18, clamp(k * 3, 0, 1) * 1.2] }); for (const [b, q, y] of [[1.1, 2.4, .8], [2.1, 1.9, 1.35]]) S.fx.push({ mode: 4, m: M4.mul(M4.trs(s.x - Math.sin(s.a) * b, y, s.z - Math.cos(s.a) * b, 0, s.a, 0, 1), M4.trs(0, 0, -.8, Math.PI / 2, 0, 0, q)), c: [.6, .03, .12, clamp(k * 3, 0, 1) * .6] }); } else if (s.k === 'wasser') S.models.push({ mesh: Models.drop, m: M4.trs(s.x, s.y, s.z, 0, s.a, 0, s.big ? .75 : .42) }); else if (s.k === 'ballon') S.models.push({ mesh: Models.ballon, m: M4.trs(s.x, s.y, s.z, s.t * 8, s.t * 5, 0, 1.15) }); else if (s.k === 'bombe') S.models.push({ mesh: Models.d_nuke, m: M4.trs(s.x, s.y, s.z, s.t * 11, s.t * 7, 0, 1.7) }); else S.models.push({ mesh: Models.thorn, m: M4.trs(s.x, 1.25, s.z, 0, s.a, s.t * 14, 1) });
  for (const d of drops) { if (d.k !== 'item' && d.t > 17 && Math.sin(d.t * 14) > .3) continue; if (d.k === 'item') { const u = d.t / d.hop; if (u < 1) { const x = lerp(d.fx, d.x, u), y = .9 + Math.sin(u * Math.PI) * 2.6 - .5 * u, z = lerp(d.fz, d.z, u); S.models.push({ mesh: Models.d_item, m: M4.trs(x, y, z, d.t * 11, d.t * 8, 0, 1.6), tint: [1, .85, .4, .6] }); S.fx.push({ mode: 3, m: billboard(S, x, y, z, .8), c: [1, .8, .35, .8] }); } else { const v = d.t - d.hop, s = 1.75 * (1 - Math.exp(-v * 9) * Math.cos(v * 15)), y = .82 + Math.sin(v * 2.4) * .08; S.models.push({ mesh: Models['it_' + d.it], m: M4.trs(d.x, y, d.z, .12, v * 1.5, 0, s) }); S.fx.push({ mode: 3, m: billboard(S, d.x, y, d.z, .95), c: [1, .8, .35, .28] }, { mode: 1, m: M4.trs(d.x, .05, d.z, Math.PI / 2, 0, 0, .95 + Math.sin(v * 3) * .06), c: [1, .82, .4, .8], p: [.12, 0, 0, 0] }); } continue; } const c = DROPC[d.k], y = 1.25 + Math.sin(d.t * 2.6) * .16, pop = clamp(d.t * 4, 0, 1), q = 1.85 * pop * (1 + .35 * Math.max(0, 1 - d.t * 2)); S.models.push({ mesh: Models['d_' + d.k], m: d.hop && d.t < d.hop ? M4.trs(lerp(d.fx, d.x, d.t / d.hop), .9 + Math.sin(d.t / d.hop * Math.PI) * 2.6 - .4 * d.t / d.hop, lerp(d.fz, d.z, d.t / d.hop), d.t * 9, d.t * 7, 0, 1.85 * clamp(d.t * 5, 0, 1)) : M4.trs(d.x, d.k === 'item' ? .5 : y, d.z, 0, d.t * 1.8, 0, q) });
    const bb = billboard(S, d.x, 3.6, d.z, 1), w = .4 + Math.sin(d.t * 5) * .05; S.fx.push({ mode: 8, m: new Float32Array([bb[0] * w, 0, bb[2] * w, 0, 0, 3.6, 0, 0, 0, 0, 1, 0, d.x, 3.6, d.z, 1]), c: [...c, .5] }, { mode: 1, m: M4.trs(d.x, .05, d.z, Math.PI / 2, 0, 0, 1.2 + Math.sin(d.t * 4) * .1), c: [...c, 1.1], p: [.22, 0, 0, 0] }, { mode: 3, m: billboard(S, d.x, y, d.z, 1.7), c: [...c, .7] }); }
  for (const f of fxs) { const u = f.t / f.d; if (f.k === 'fx') {
    const g = f.grow ? 1 - (1 - clamp(u / f.grow, 0, 1)) ** 3 : 1, r = f.r * g, al = f.a * clamp((1 - u) * 2.2, 0, 1), rot = f.rot + f.t * f.spin; let m;
    if (f.o === 'g') m = M4.trs(f.x, f.y, f.z, Math.PI / 2, 0, 0, r); else if (f.o === 'b') m = M4.mul(billboard(S, f.x, f.y, f.z, r), M4.trs(0, 0, 0, 0, 0, f.rot)); else { const b = billboard(S, f.x, f.h / 2, f.z, 1), w = r * (1 - u * .75); m = new Float32Array([b[0] * w, 0, b[2] * w, 0, 0, f.h / 2, 0, 0, 0, 0, 1, 0, f.x, f.h / 2, f.z, 1]); }
    S.fx.push({ mode: f.mode, m, c: [...f.c, al], p: [u, rot, 0, 0] }); continue; }
    S.fx.push({ mode: 1, m: M4.trs(f.x, f.y, f.z, Math.PI / 2, 0, 0, f.r * (1 - (1 - u) ** 2.4)), c: [f.c[0], f.c[1], f.c[2], (1 - u) * 1.3], p: [f.w, 0, 0, 0] }); }
  if (run) { drawGoal(S); const T = World.tp, t = G.time, on = run.tp; if (on === 'idle' && run.goal && run.goal.k === 'garten') { const bb = billboard(S, T.x, 9, T.z, .5); S.fx.push({ mode: 8, m: new Float32Array([bb[0], 0, bb[2], 0, 0, 9, 0, 0, 0, 0, 1, 0, T.x, 9, T.z, 1]), c: [1, .3, .42, .55] }); }
    if (on === 'active') { S.fx.push({ mode: 1, m: M4.trs(T.x, .05, T.z, Math.PI / 2, 0, 0, 9), c: [1, .25, .38, 1.1], p: [.05, 0, 0, 0] }, { mode: 11, cyl: 1, m: M4.trs(T.x, 0, T.z, 0, 0, 0, 9, 3.4, 9), c: [1, .32, .45, .85] }); }
    if (on !== 'idle') { const op = on === 'open' ? 1 : run.ch * .8; S.fx.push({ mode: 9, m: M4.mul(M4.trs(T.x, 1.95, T.z, 0, T.f), M4.trs(0, 0, 0, 0, 0, t * .7, 1.35 * op + .05)), c: [.95, .16, .32, 1.2], p: [0, 0, 0, 0] }); if (on === 'open') S.fx.push({ mode: 3, m: billboard(S, T.x, 1.95, T.z, 2.6), c: [1, .35, .5, .9] }); } }
  if (run && run.home && run.home.t > 0) { const q = run.home, t = q.t, g = 1 - (1 - clamp(t / .9, 0, 1)) ** 3, cl = H.st === 'home' ? ease(clamp((H.t - .25) / .95, 0, 1)) : 0, bye = H.st === 'home' ? clamp((H.t - 1.4) / .7, 0, 1) : 0, FY = gy(q.x, q.z), k = 1.42 * g * (1 + .03 * Math.sin(G.time * 2.2)) * (1 + cl * .12) * (1 + bye * .5);
    S.models.push({ mesh: Models.homeB, m: M4.trs(q.x, 0, q.z, 0, .3, 0, g) }); for (let i = 0; i < 14; i++) { const inn = i > 7, a = (inn ? (i - 8) / 6 : i / 8) * TAU + (inn ? .3 : 0) + H.t * cl * (H.st === 'home' ? .9 : 0), tl = lerp((inn ? .85 : 1.3) * ease(clamp((t - .3) / .8, 0, 1)) + .08, inn ? -.03 : .05, cl) + bye * 1.5; S.models.push({ mesh: Models.bud, y: FY, m: M4.mul(M4.trs(q.x, .1, q.z, 0, a), M4.trs(0, 0, lerp(.2, .52, cl) * k, tl, 0, 0, k * (inn ? .85 : 1))), dis: bye, tint: inn ? [1, .84, .5, .8] : [1, .95, .86, .84] }); }
    if (!bye) { const bb = billboard(S, q.x, 9, q.z, .4); S.fx.push({ mode: 8, m: new Float32Array([bb[0], 0, bb[2], 0, 0, 9, 0, 0, 0, 0, 1, 0, q.x, 9, q.z, 1]), c: [1, .85, .55, .5 * g] }, { mode: 1, m: M4.trs(q.x, .06, q.z, Math.PI / 2, 0, 0, 2.3), c: [1, .85, .55, .8 * g], p: [.07, 0, 0, 0] }); } }
  drawWater(S); if (run && run.storm) { const q = run.storm; for (const [y, r] of [[.5, 1.3], [1.6, 1.8], [2.9, 2.5]]) S.fx.push({ mode: 5, m: M4.trs(q.x, y, q.z, Math.PI / 2, y, 0, r), c: [1, .22, .36, .75] }); }
  if (H.st === 'cast' && H.ck === 's3' && run && !!run.alt.s3 === isGun()) for (const [y, r, c] of [[1.05, 2.6, isGun() ? [.4, .8, 1, .6] : [.9, .1, .2, .6]]]) S.fx.push({ mode: 5, m: M4.trs(H.x, y, H.z, Math.PI / 2, y, 0, r), c });
  for (const q of hazards) S.fx.push({ mode: 2, m: M4.trs(q.x, .05, q.z, Math.PI / 2, 0, 0, 2.3), c: q.k === 'glut' ? [1, .42, .1, .95] : [.45, 1, .9, .95], p: [4, q.t / 1.15, 0, 0] });
  if (run) { drawHolo(S); drawTut(S); drawUtil(S); } if (run) for (const q of World.pois) { if (q.k === 'chest') { drawPod(S, q); if (q.op !== undefined) continue; const bb = billboard(S, q.x, 4, q.z, .13); S.fx.push({ mode: 8, m: new Float32Array([bb[0], 0, bb[2], 0, 0, 4, 0, 0, 0, 0, 1, 0, q.x, 4, q.z, 1]), c: [1, .78, .35, .5] }); continue; } const on = q.st !== 'used', M = q.k === 'chest' ? on ? Models.chest : Models.chestO : Models[q.k], pu = on ? 1 + Math.sin(G.time * 2.4 + q.x) * .025 : 1; S.models.push({ mesh: M, m: M4.trs(q.x, 0, q.z, 0, q.f, 0, pu), dis: !on && (q.k === 'forge' || q.k === 'skill') ? .35 : 0 }); if (on) { const bb = billboard(S, q.x, 4, q.z, .13); S.fx.push({ mode: 8, m: new Float32Array([bb[0], 0, bb[2], 0, 0, 4, 0, 0, 0, 0, 1, 0, q.x, 4, q.z, 1]), c: [...{ chest: [1, .78, .35], bowl: [1, .2, .3], skill: [.65, .4, 1], forge: [1, .5, .15], trial: [.78, .45, 1] }[q.k], .5] }); } }
  for (const q of World.pods) { const k = q.r <= 0 ? 1 : .45; S.models.push({ mesh: Models.d_bloom, m: M4.trs(q.x, .55 + Math.sin(G.time * 2 + q.x) * .06, q.z, 0, G.time * .4, 0, 2.3 * k) }); if (k === 1) S.fx.push({ mode: 3, m: billboard(S, q.x, .7, q.z, .55), c: [.85, .95, .35, .2] }); }
  for (const d of decals) add(d.x, .022, d.z, d.s, d.c, clamp((d.l - d.t) / 3, 0, 1), d.r, .62, 3);
  for (const p of parts) add(p.x, p.y, p.z, p.s * (p.k === 1 ? 1 : clamp((p.l - p.t) * 5, .3, 1)), p.c, p.em ? -1 : clamp((p.l - p.t) * 4, 0, 1), p.r, p.asp, p.k);
  S.parts = n;
  // Klingenspur
  const td = R3.trail.d || (R3.trail.d = new Float32Array(7 * 340)); let tn = 0; const pt2 = (q, a) => { td.set([...q, 0, 0, 0, a], tn * 7); tn++; }; for (const T of [trail, trailL]) { if (T === trailL && T.length && tn) { const e = trail[trail.length - 1]; pt2(e.b, 0); pt2(T[0].a, 0); } for (const p of T) { if (tn > (T === trail ? 158 : 326)) break; const a = clamp(1 - p.t / .17, 0, 1) * p.w; td.set([...p.a, 0, 0, 0, a, ...p.b, 1, 0, 0, a], tn * 7); tn += 2; } } S.trail = { n: tn, d: td };
  // Lichter: die nächsten Laternen plus Effekte
  const L = run && run.tp ? [{ x: World.tp.x, y: 2, z: World.tp.z, r: run.tp === 'idle' ? 4.5 : 8, c: [1.2, .3, .42] }] : !run ? [{ x: lerp(H.x, S.cam[0], .62) + 1.2, y: 2.3, z: lerp(H.z, S.cam[2], .62), r: 7, c: [2.3, 1.8, 1.65] }] : [], fl = 1 + Math.sin(G.time * 11) * .05 + Math.sin(G.time * 7.3) * .05, F = S.focus; if (G.flash > .02 || H.st === 'cast' && H.ck === 'bloom') L.push({ x: H.x, y: 1.8, z: H.z, r: 13, c: [1.5, .25, .4] }); for (const s of shots) if (s.k === 'wave' && L.length < 3) L.push({ x: s.x, y: 1, z: s.z, r: 5, c: [1.3, .12, .2] }); { const b = blades.findLast(b => b.bolt && b.age < .2); if (b) L.push({ x: b.x, y: 2.2, z: b.z, r: 8, c: [2.2 * (1 - b.age * 5), .7 * (1 - b.age * 5), .8 * (1 - b.age * 5)] }); } for (const d of drops) if (L.length < 4) L.push({ x: d.x, y: 1, z: d.z, r: 3.6, c: DROPC[d.k] });
  if (run && run.home && run.home.t > 0) L.push({ x: run.home.x, y: 1.6, z: run.home.z, r: 6, c: [1.2, .95, .6] });
  if (trail.length > 4) { const e = trail[trail.length - 1].b; L.push({ x: e[0], y: e[1], z: e[2], r: 3.4, c: [.8, .15, .22] }); } for (const l of L) l.y += gy(l.x, l.z); [...World.lamps].sort((a, b) => Math.hypot(a.x - F[0], a.z - F[2]) - Math.hypot(b.x - F[0], b.z - F[2])).forEach(l => { if (L.length < 8) L.push({ x: l.x, y: l.y, z: l.z, r: 7.5 * fl, c: World.th.lamp.map(v => v * fl) }); });
  R3.lights = L; R3.render(S);
}
function billboard(S, x, y, z, s) { const m = M4.look(S.cam, S.target), o = new Float32Array(16); o[0] = m[0] * s; o[1] = m[4] * s; o[2] = m[8] * s; o[4] = m[1] * s; o[5] = m[5] * s; o[6] = m[9] * s; o[8] = m[2] * s; o[9] = m[6] * s; o[10] = m[10] * s; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o; }

/* ---------- Schleife ---------- */
let lastT = 0, fAvg = 16, fN = 0;
function tickGame(raw) {
  let dt = raw; if (G.slowT > 0) { G.slowT -= raw; if (G.slowT <= 0) G.slow = 1; } dt *= G.slow; if (G.stop > 0) { G.stop -= raw; dt *= .08; } G.time += dt; G.shake *= Math.exp(-raw * 7); G.punch = (G.punch || 0) * Math.exp(-raw * 6); G.flash = Math.max(0, (G.flash || 0) - raw * .9);
  if (G.state === 'demo') { Demo.step(dt); stepHero(dt); G.nt = (G.nt || 0) - dt; if (G.nt <= 0) { G.nt = .3; World.flood(hero.x, hero.z); } for (const f of foes) stepFoe(f, dt); foes = foes.filter(f => !f.gone); stepMisc(dt); }
  else if (G.state === 'play' || G.state === 'over') { stepHero(dt); if (G.state === 'travel') { stepFx(dt); return; } { const k = Math.round(hero.x) * 1000 + Math.round(hero.z); G.nt = (G.nt || 0) - dt; if (k !== G.nk && G.nt <= 0) { G.nk = k; G.nt = .2; World.flood(hero.x, hero.z); } } for (const f of foes) if (!(f.sleep && sleepFoe(f, dt))) stepFoe(f, dt); foes = foes.filter(f => !f.gone); if (G.state === 'play') stepRun(dt); stepMisc(dt); stepCam(dt, raw); } stepFx(dt);
}
function frame(t) {
  requestAnimationFrame(frame); const raw = clamp((t - lastT) / 1000 || .016, 0, .05); fAvg += ((t - lastT) - fAvg) * .05; lastT = t; UI.fit(); UI.pad(raw);
  if (G.state === 'launch') { G.lt += raw; if (G.lt > .72 && !G.lw) { G.lw = 1; UI.wipe(() => { G.lw = 0; startRun(); }); } }
  if (G.state !== 'pause') { tickGame(raw); draw(); UI.overlay(); } UI.hud();
}
async function boot() {
  const say = async (t, p) => { UI.load(t, p); await new Promise(r => setTimeout(r, 30)); };
  try { R3 = new Renderer(document.getElementById('view')); } catch (e) { UI.load('Dein Browser kann hier kein WebGL2. Öffne das Spiel in einem aktuellen Chrome, Safari oder Firefox.', 0); console.error(e); return; }
  R3.gl.canvas.addEventListener('webglcontextlost', () => UI.load('Die Grafik wurde vom Gerät beendet. Bitte lade die Seite neu.', 0));
  await say('Avocados werden gestickt', .08); R3.texs = { atlas: R3.tex(texAtlas()), trunk: R3.tex(texTrunk(), true, true), stone: R3.tex(texStone(), true, true) };
  await say('Steinplatten werden gelegt', .2); R3.texs.floorD = R3.tex(texFloorD(), true, true);
  await say('Spinnenlilien schlagen aus', .4); 
  await say('Der Held spannt die Muskeln an', .55); HM = buildHero(); HM.mesh = R3.mesh(HM.g);
  await say('Zwei Gestalten warten am Tor', .75); for (const k of [0, 1]) { const m = Models[k] = buildFoe(k); m.mesh = R3.mesh(m.g); m.g = null; }
  await say('Die Klinge blüht', .92); let g = new Geo(); g.at(0, 0, 0).set(0x8fe0ff, 7).ball(.13, .13, .62, 8, 6).at(0, 0, .3).set(0xe8fbff, 7).ball(.08, .08, .2, 6, 4); Models.drop = R3.mesh(g); waterModels(); g = new Geo(); g.at(0, 0, 0, Math.PI / 2).set(0x4a0c1a, 0).cyl(.07, .0, .42, 5).at(0, 0, 0, -Math.PI / 2).cyl(.07, .02, .14, 5); g.set(0xe23a50, 7).at().ball(.05); Models.thorn = R3.mesh(g);
  g = new Geo(); const V = []; for (let i = 0; i <= 22; i++) { const t = i / 22, a = t * 9; V.push([Math.cos(a) * (.42 - t * .14), t * 1.35, Math.sin(a) * (.42 - t * .14)]); } g.set(0x55101f, 6).tube(V, .04, 5); for (let i = 2; i < 22; i += 2) { g.at(V[i][0], V[i][1], V[i][2], 0, i, 1.3).set(0x2a0a12, 0).cyl(.02, 0, .13, 4); } Models.vine = R3.mesh(g);
  { // Rosenbusch, Dornenkrone, Fundorte
    const R = seeded(12), rose = (g, x, y, z, s) => { g.set(0x5a0a1c, 0).at(x, y, z).ball(.07 * s, .08 * s, .07 * s, 6, 4); for (let l = 0; l < 2; l++) for (let k = 0; k < 5; k++) { const a = k * 1.257 + l * .6, r = (.075 + l * .06) * s; g.set(l ? (k & 1 ? 0xd32a45 : 0xb81c38) : 0x8c1029, 0).at(x + Math.cos(a) * r, y - l * .02 * s, z + Math.sin(a) * r, 0, -a, -.5 - l * .4).ball(.035 * s, .085 * s, .075 * s, 5, 4); } };
    let g = new Geo(); for (let k = 0; k < 17; k++) { const a = k / 17 * TAU + R(), tw = 1.6 + R() * 1.6, h = 1.3 + R() * 1.1, r0 = .75 + R() * .3, q = []; for (let i = 0; i <= 10; i++) { const t = i / 10, r = r0 * (1 - t * t * .55) + Math.sin(t * 6 + k) * .07; q.push([Math.cos(a + t * tw) * r, t * h - .1, Math.sin(a + t * tw) * r]); } g.at().set(k % 3 ? 0x2f4a2a : 0x3d2a24, 6).tube(q, .055, 5, t => 1 - t * .6); for (let i = 1; i < 10; i += 2) g.at(...q[i], R() * 3, R() * 6, R() * 3).set(0x1c1412, 0).cyl(.02, 0, .13, 4); for (let i = 2; i < 10; i += 2) g.at(q[i][0] * 1.08, q[i][1], q[i][2] * 1.08, .5, R() * 6, 0).set(i % 4 ? 0x3f6a34 : 0x55843f, 0).ball(.12, .025, .07, 6, 4); rose(g, ...q[10], 1.5 + R() * .7); if (k % 2) rose(g, q[6][0] * 1.12, q[6][1], q[6][2] * 1.12, 1.1 + R() * .5); } Models.rosebush = R3.mesh(g);
    g = new Geo(); { const rows = []; for (let j = 0; j <= 8; j++) { const t = j / 8, w = .4 * Math.sin(Math.PI * (.1 + .9 * t) ** .85) ** .75 * (t > .97 ? .15 : 1), row = []; for (let i = -2; i <= 2; i++) { const u = i / 2, x = u * w, y = t * 1.42, z = .26 * Math.sin(t * 2.7) - Math.abs(u) ** 1.6 * .16 + (i === 0 ? -.025 : 0); g.set([.36 + t * .3 + (i ? 0 : .14), .04 + t * .06, .1 + t * .08], 0); row.push(g.v(x, y, z, u * .7, .25, .9)); } rows.push(row); } for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) g.quad(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]); } Models.bud = R3.mesh(g);
    g = new Geo(); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; g.at(Math.cos(a) * .1, 0, Math.sin(a) * .1, Math.sin(a) * .5, 0, -Math.cos(a) * .5).set(0xc22a43, 7).cyl(.022, 0, .15 + (k % 2) * .08, 4); } Models.crown = R3.mesh(g);
    const pod = open => { const g = new Geo(); g.set(0x5a4a3a, 4).at(0, -.1, 0).cyl(.85, .7, .3, 9); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; g.set(0x4c7a3a, 0).at(Math.cos(a) * .55, .24, Math.sin(a) * .55, 0, -a, -.5).ball(.36, .05, .2, 7, 4); const t = open ? 1.15 : .16; g.set(k & 1 ? 0xb02a45 : 0x8c1c38, 0).at(Math.cos(a) * (open ? .62 : .27), open ? .48 : .72, Math.sin(a) * (open ? .62 : .27), 0, -a, -t).ball(.12, .52, .3, 7, 6); g.set(0xf3c04a, 7).at(Math.cos(a) * (open ? .75 : .39), open ? .5 : .74, Math.sin(a) * (open ? .75 : .39), 0, -a, -t).box(.02, .5, .035); } g.set(open ? 0x3a2a30 : 0xffd98a, open ? 0 : 7).at(0, open ? .3 : 1.24, 0).ball(open ? .3 : .11, open ? .1 : .13, open ? .3 : .11, 7, 5); return R3.mesh(g); }; Models.chest = pod(false); Models.chestO = pod(true);
    g = new Geo(); g.set(0x57505f, 4).at(0, -.1, 0).cyl(.7, .55, .35, 8).at(0, .2, 0).cyl(.2, .26, .65, 8).set(0x6d6476, 4).at(0, .8, 0).cyl(.3, .78, .32, 10).set(0xe2264a, 7).at(0, 1.08, 0).cyl(.64, .64, .03, 10); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; g.set(0x2a0a12, 0).at(Math.cos(a) * .74, 1.08, Math.sin(a) * .74, Math.sin(a) * .35, 0, -Math.cos(a) * .35).cyl(.05, 0, .32, 4); } rose(g, .5, 1.2, .1, 1.3); rose(g, -.42, 1.2, -.2, 1); Models.bowl = R3.mesh(g);
    g = new Geo(); g.set(0x57505f, 4).at(0, -.1, 0).box(1.5, .4, 1, .92).set(0x4a2c20, 9).at(-.62, 0, 0, 0, 0, -.2).cyl(.09, .07, 2, 6).at(.62, 0, 0, 0, 0, .2).cyl(.09, .07, 2, 6); g.set(0xf3c04a, 7).at(0, 2.78, .16, 0, 0, Math.PI).cyl(.1, 0, .2, 4); Models.wheel = R3.mesh(g);
    g = new Geo(); g.set(0x4a2c20, 9).at(0, 0, -.06, Math.PI / 2).cyl(.96, .96, .1, 16); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, c = [0xc5243f, 0xf0e2d0, 0x3f8a5a, 0xf3c04a][k % 4]; g.set(c, 0).at(Math.cos(a + .39) * .52, Math.sin(a + .39) * .52, .05, 0, 0, a + .39).ball(.34, .2, .04, 7, 4); g.set(0xf3c04a, 7).at(Math.cos(a) * .9, Math.sin(a) * .9, .06).ball(.055); } g.set(0xf3c04a, 0).at(0, 0, .06).ball(.13); Models.wheelR = R3.mesh(g);
    g = new Geo(); g.set(0x57505f, 4).at(0, -.1, 0).cyl(1, .85, .35, 7).set(0x3a3444, 4).at(0, 1.15, 0, 0, .1, .04).box(.95, 2.1, .55, .72); for (const s of [-1, 1]) g.set(0xb05cff, 7).at(s * .17, 1.65, .27, 0, 0, s * .35).box(.2, .09, .05); g.set(0xb05cff, 7).at(0, 1.25, .29).box(.36, .05, .04); for (let k = 0; k < 7; k++) { const a = k * .9; g.set(0x2a0a12, 0).at(Math.cos(a) * .75, .1, Math.sin(a) * .75, Math.sin(a) * .5, 0, -Math.cos(a) * .5).cyl(.09, 0, .8 + (k % 3) * .25, 5); } Models.trial = R3.mesh(g);
    g = new Geo(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; g.set(k & 1 ? 0xf3c04a : 0xffdf90, 7).at(Math.cos(a) * .17, 0, Math.sin(a) * .17, 0, -a, .5).ball(.14, .025, .075, 6, 4); } Models.d_item = R3.mesh(g); itemModels();
  }
  g = new Geo(); g.at(0, .02, 0).set(0xcfc4b4, 4).cyl(1.15, 1.02, .16, 12).at(0, .11, 0).set(0xf3c04a, 7).cyl(.72, .66, .05, 12); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; g.set(k & 1 ? 0x4c7a3a : 0x3a6230, 0).at(Math.cos(a) * 1.1, .06, Math.sin(a) * 1.1, 0, -a, -.12).ball(.5, .035, .19, 7, 4); } Models.homeB = R3.mesh(g); altarModels(); gearModels(); holoModels(); { const Q = seeded(3), th = THEMES[1]; g = new Geo(); g.at(0, .12, 0, 0, .2).set(0x6d6880, 4).box(1.5, .5, 1.05, .93).at(.1, .42, -.05, 0, -.1).set(0x8a86a0, 4).box(1.05, .3, .8, .92); g.at(.2, .56, -.25).set(0xe8eef8, 0).ball(.4, .05, .2, 8, 4, .3, Q).at(-.5, .36, .3).ball(.3, .06, .18, 8, 4, .3, Q); Models.seat = R3.mesh(g); }
  Models.run = [0, 1, 2].map(n => { const g = new Geo(), Q = seeded(40 + n); for (let b = 0; b < 2; b++) { const q = []; for (let i = 0; i <= 34; i++) { const t = i / 34; q.push([Math.sin(t * (9 + n * 1.7) + b * 3.1) * (.1 + t * .42), .06 + Math.abs(Math.sin(t * 13 + b * 2 + n)) * .16, t * 6.9]); } g.at().set(b ? 0x5a0d1f : 0x74142a, 6).tube(q, b ? .055 : .085, 5, t => 1 - t * .7); for (let i = 3; i < 34; i += 3) { g.at(q[i][0], q[i][1], q[i][2], Q() * 2 - 1, Q() * 6, Q() * 2 - 1).set(0x2a0a12, 0).cyl(.024, 0, .17, 4); if (i % 2 && !b) { g.at(q[i][0] + .07, q[i][1] + .03, q[i][2], .2, Q() * 6, 0); for (let k = 0; k < 5; k++) { const a = k * 1.257, T = g.T; g.set(k % 2 ? 0xa3142f : 0xc4203b, 0).at(q[i][0] + .07 + Math.cos(a) * .085, q[i][1] + .05, q[i][2] + Math.sin(a) * .085, 0, -a, .35).ball(.085, .025, .045, 6, 4); } } } } return R3.mesh(g); });
  g = new Geo(); lilyWire(g, .62, seeded(6), 3); Models.mark = R3.mesh(g);
  const R = seeded(1); g = new Geo(); g.set(0xd3203a, 7).at(-.1, .08, 0, 0, 0, .3).ball(.14, .15, .1).at(.1, .08, 0, 0, 0, -.3).ball(.14, .15, .1).at(0, .06, 0, Math.PI).cyl(.17, .01, .3, 8); Models.d_heal = R3.mesh(g);
  g = new Geo(); for (const s of [-1, 1]) { g.at(0, 0, 0, 0, 0, s * .6).set(0xf3c04a, 7).box(.07, .62, .03, .4).set(0x7a3a12, 0).at(s * .15, -.24, 0, 0, 0, s * .6).box(.24, .05, .06); } Models.d_dmg = R3.mesh(g);
  g = new Geo(); g.set(0xd9c8f5, 7).at(0, .06, 0).ball(.17, .16, .16).at(0, -.1, .02).box(.18, .12, .16, 1.2).set(0x1a1024, 0).at(-.07, .06, .13).ball(.045).at(.07, .06, .13).ball(.045); Models.d_one = R3.mesh(g);
  g = new Geo(); g.at(0, -.05, 0, .5); lilyWire(g, 1.5, R, 6); Models.d_bloom = R3.mesh(g); g = new Geo(); g.set(0xcfe63a, 7).ball(.12); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.at(Math.cos(a) * .22, Math.sin(a) * .22, 0, 0, 0, a).set(i % 2 ? 0xc5243f : 0xe8606c, 7).ball(.13, .055, .04, 6, 4); } Models.d_nuke = R3.mesh(g);
  await say('Der Mond geht auf', 1); G.cap = G.touch ? 13 : 18; UI.fit(); UI.fit(); Meta.load(); Meta.look(); menuScene(); UI.show('menu'); Meta.sync(); requestAnimationFrame(frame);
}
