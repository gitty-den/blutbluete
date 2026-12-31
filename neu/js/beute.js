/* Einmalige Items auf 1, 2, 3, Schild, Schätze vom Boss und die Plage je Runde */
'use strict';
const BEUTE = {
  heal: { n: 'Frisches Herz', s: 'Heilt die Hälfte deines Lebens' }, dmg: { n: 'Doppelte Klinge', s: '10 Sekunden doppelter Schaden' }, one: { n: 'Todeskuss', s: 'Deine nächsten 5 Treffer töten sofort' },
  nuke: { n: 'Blütenbombe', s: 'Verletzt alle um dich und stößt sie weg' }, schild: { n: 'Rindentrank', s: 'Schild für ein Fünftel deines Lebens' }
};
const BAGMAX = 3;
function bagAdd(k) { const B = run.bag; let i = B.findIndex(q => q && q.k === k && q.n < BAGMAX); if (i >= 0) { B[i].n++; return true; } if (B.some(q => q && q.k === k)) return false; i = B.findIndex(q => !q); if (i < 0) return false; B[i] = { k, n: 1 }; if (!B[run.bsel]) run.bsel = i; return true; }
function bagStep(d) { if (!run || !run.bag) return; const B = run.bag; for (let i = 1; i <= 3; i++) { const j = (run.bsel + d * i + 9) % 3; if (B[j]) { if (j !== run.bsel) Sound.play('tick'); run.bsel = j; return; } } }
function useItem(i) {
  const h = hero, q = run && run.bag && run.bag[i]; if (G.state !== 'play' || ['dead', 'home', 'exit', 'land'].includes(h.st) || (run.bagT || 0) > G.time) return; if (!q) { UI.deny('bag'); return; }
  if (q.k === 'heal' && h.hp >= maxHp()) { UI.deny('bag'); UI.toast('Du hast volles Leben'); return; } run.bagT = G.time + .35; qe('item'); if (--q.n <= 0) { run.bag[i] = null; if (run.bsel === i) bagStep(1); }
  const c = DROPC[q.k]; Sound.play('pick'); ring(h.x, h.z, 2.6, .45, [...c, 1], .3); beam(h.x, h.z, .7, 7, .6, c); petals(h.x, 1, h.z, 18, 1); punch(.4);
  if (q.k === 'heal') heal(maxHp() * .5, true, 1); if (q.k === 'dmg') { h.buff.dmg = 10; Sound.play('blade'); } if (q.k === 'one') { h.kiss = 5; Sound.play('moon'); } if (q.k === 'schild') addShield(.2);
  if (q.k === 'nuke') { Sound.play('slam'); Sound.play('bloom'); shake(.8); punch(1.3); G.flash = .25; lily(h.x, h.z, 8, 1); crack(h.x, h.z, 7, 1.6); petals(h.x, 1, h.z, 60, 2.2); for (const f of foes) if (alive(f)) { const dx = f.x - h.x, dz = f.z - h.z, l = Math.hypot(dx, dz) || 1; if (l < 8) hurtFoe(f, 80 * dmgMul(), { dx: dx / l, dz: dz / l, kb: 15, brk: 1, echo: 1, chain: 1 }); } }
}
/* Schild: eine Schicht vor dem Leben, zerbricht und ist dann weg */
function addShield(f) { const h = hero; run.sh = Math.max(run.sh || 0, Math.round(maxHp() * f)); Sound.play('perfect'); ring(h.x, h.z, 2.6, .6, [1, .8, .4, 1], .3); star(h.x, 1.2, h.z, 2.6, [1, .85, .45]); }
function shieldHit(d) { if (!(run.sh > 0)) return d; const a = Math.min(run.sh, d); run.sh -= a; Sound.play('blade'); sparks(hero.x, 1.2, hero.z, 14, [1, .8, .4]); if (run.sh < 1) { run.sh = 0; Sound.play('crit'); Sound.play('slam'); shake(.4); ring(hero.x, hero.z, 4, .5, [1, .75, .3, 1], .35); for (let i = 0; i < 26; i++) { const q = rnd(TAU); part({ x: hero.x, y: rnd(.5, 1.7), z: hero.z, vx: Math.cos(q) * rnd(2, 6), vy: rnd(1, 5), vz: Math.sin(q) * rnd(2, 6), g: 11, s: rnd(.05, .11), l: .9, c: pick([[.75, .5, .25], [1, .8, .4]]), em: 0 }); } } return d - a; }
function drawShield(S) { if (!(run.sh > 0) || hero.hid) return; const h = hero, t = G.time; for (let i = 0; i < 5; i++) { const a = t * 1.7 + i / 5 * TAU; S.models.push({ mesh: Models.it_rinde, m: M4.trs(h.x + Math.sin(a) * .95, 1 + Math.sin(t * 2 + i * 2) * .12 + (h.y || 0), h.z + Math.cos(a) * .95, 0, a, 0, .85) }); } S.fx.push({ mode: 1, m: M4.trs(h.x, .07, h.z, Math.PI / 2, 0, 0, 1.15), c: [1, .8, .4, .8], p: [.1, 0, 0, 0] }); }
/* Schätze: nur der Boss gibt sie. r: ab dieser Runde */
const SCHATZ = {
  herz: { t: ['+40 %', 'Leben'], n: 'Herz des Waldes', s: 'Du hast 40 % mehr Leben. Unter einem Drittel heilst du dich schnell von selbst.', ic: 'b3', r: 0 },
  mond: { t: ['3', 'Schwerter'], n: 'Mondsplitter', s: 'Jede Attacke lässt zusätzlich 3 Schwerter vom Himmel auf Gegner fallen.', ic: 'k5', r: 0 },
  echo: { t: ['35 %', 'Gratis'], n: 'Echoblüte', s: 'Bei 35 % deiner Attacken entfällt die Ladezeit.', ic: 'f2', r: 0 },
  krone: { t: ['+60 %', 'auf Bosse'], n: 'Königsmörder', s: 'Du machst 60 % mehr Schaden an Bossen, Gekrönten und Riesen.', ic: 'i_krone', r: 0 },
  kelch: { t: ['30', 'Seelen'], n: 'Seelenkelch', s: 'Nach je 30 besiegten Gegnern bricht eine Welle aus dir heraus und gibt dir einen kleinen Schild.', ic: 'it_kelch', r: 0 },
  uhr: { t: ['+40 s', 'Zeit'], n: 'Ewige Sanduhr', s: 'Auf jeder Karte hast du 40 Sekunden länger, bevor der Schwarm kommt.', ic: 'g_rush', r: 0 },
  haut: { t: ['25 %', 'Schild'], n: 'Zweite Haut', s: 'Du startest jede Karte mit einem Schild für 25 % deines Lebens.', ic: 'd_schild', r: 0 },
  auge: { t: ['+30 %', 'Krits'], n: 'Auge des Blutmonds', s: 'Deine Treffer sind 30 % öfter kritisch, und jeder kritische Treffer heilt dich.', ic: 'g_auge', r: 1 },
  seuche: { t: ['+1', 'je 8 Siege'], n: 'Herz der Seuche', s: 'Je 8 besiegte Gegner bekommst du dauerhaft 1 Leben dazu, ohne Grenze.', ic: 'b2', r: 1 },
  ewig: { t: ['+1', 'Leben'], n: 'Ewige Blüte', s: 'Stirbst du, stehst du mit 60 % Leben wieder auf. Einmal pro Karte.', ic: 'b5', r: 1 }
};
const tz = k => !!(run && run.tz && run.tz[k]), runde = () => run ? Math.floor((run.stage - 1) / 4) : 0;
function giveSchatz(k) { run.tz[k] = 1; const h = hero; if (k === 'herz') h.hp = Math.min(maxHp(), h.hp * 1.4); if (k === 'haut') addShield(.25); Sound.play('bloom'); Sound.play('level'); G.flash = .35; punch(1.4); shake(.6); beam(h.x, h.z, 2.2, 17, 1.5, [1, .8, .35]); lily(h.x, h.z, 8, 1.3, [1, .75, .3]); swirl(h.x, h.z, 3, 70, 7); }
function soulKill(f) { // Seelenkelch und Herz der Seuche zählen mit
  if (tz('seuche') && (run.pest = (run.pest || 0) + 1) % 8 === 0) hero.hp++; if (!tz('kelch') || (run.soul = (run.soul || 0) + 1) < 30) return; run.soul = 0; booms.push({ x: hero.x, z: hero.z, d: 70 * dmgMul(), r: 8 }); addShield(.1); lily(hero.x, hero.z, 8, 1, [1, .8, .4]);
}
/* Ab Karte 5: jede Runde kommt eine Regel dazu und bleibt */
const PLAGE = [null, ['Die Brut teilt sich', 'Aus manchen Besiegten kriecht ein kleinerer Gegner'], ['Der Boden brennt', 'Überall brechen gefährliche Stellen auf'], ['Die Hetze', 'Alle Gegner sind 20 % schneller'], ['Zähe Haut', 'Alle Gegner halten 40 % mehr aus']];
const plage = n => !!run && !run.demo && runde() >= n, BOSSN = [['Der Braune', 'Der Blonde'], ['Die Seuche', 'Die Seuche'], ['Der Schnitter', 'Der Schnitter']];
/* Dreck statt Blüten: so kriecht die Plage aus dem Boden */
const DIRT = [[.13, .1, .09], [.2, .15, .11], [.09, .07, .08], [.3, .36, .1]];
function dirt(x, z, n, f = 1) { for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(.4, 2.2) * f; part({ x: x + Math.cos(a) * .3, y: rnd(.05, .3), z: z + Math.sin(a) * .3, vx: Math.cos(a) * s, vy: rnd(1.5, 4.5) * f, vz: Math.sin(a) * s, g: 11, s: rnd(.04, .11), l: rnd(.5, .9), c: pick(DIRT) }); } }
function beuteModels() {
  let g = new Geo(); g.set(0x8a5a32, 0).at(0, 0, 0).cyl(.17, .15, .3, 8).set(0xd8b070, 5).at(0, .12, 0).cyl(.185, .185, .04, 8).at(0, -.12, 0).cyl(.17, .17, .04, 8).set(0xffd36a, 7).at(0, .17, 0).cyl(.14, .14, .02, 8).set(0x4d7a2e, 0).at(.1, .22, 0, 0, 0, -.6).ball(.11, .03, .06, 6, 4); Models.d_schild = R3.mesh(g);
  const R = seeded(31); g = new Geo(); for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + R() * .3, r = .42 + R() * .25; g.set(i % 4 ? i & 1 ? 0x241c1c : 0x33281f : 0x4a5520, 4).at(Math.cos(a) * r, R() * .07, Math.sin(a) * r, R() * 2, a, R()).box(.18 + R() * .16, .13 + R() * .12, .16 + R() * .12, .8); } g.set(0x0c0a0c, 0).at(0, .012, 0).cyl(.44, .44, .012, 10); Models.mound = R3.mesh(g);
}
