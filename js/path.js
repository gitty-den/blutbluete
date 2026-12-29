/* Ziele je Karte, Wegwahl, Ankunft und die Szenen im Hauptmenü */
'use strict';
const GOALS = {
  horde: { n: 'Töten', ic: 'g_horde', k: 'Kampf', s: g => `Besiege ${g.need} Gegner`, how: 'Jeder Besiegte füllt das Blutbad. Ist es voll, spring hinein.', win: ['segen', 'ess'] },
  rush: { n: 'Sammeln', ic: 'g_seed', k: 'Tempo', s: () => 'Drei Samen holen, dann durchs Tor', how: 'Drei Samen lassen die goldene Blume wachsen. Sie bringt dich weiter.', win: ['segen', 'zeit'] },
  jagd: { n: 'Jagen', ic: 'i_krone', k: 'Suche', s: () => 'Finde und besiege drei Gekrönte', how: 'Drei Gekrönte besiegen. Ihre Kronen wecken einen Schädel, der dich weiterbringt.', win: ['segen', 'fund'] },
  garten: { n: 'Boss', ic: 'i_boss', k: 'Boss', s: () => 'Wecke den Thron und besiege den Boss', how: 'Thron wecken, im Kreis kämpfen, Boss besiegen, hinsetzen.', win: ['segen', 'fund', 'herz'] }
};
const goalPay = (k, st) => Math.round({ horde: 40 }[k] * (1 + .4 * (st - 1)) || 0);
function options() { // nächste Etappe: Ernten und Rennen stehen immer zur Wahl, jede vierte ist der Boss
  const T = THEMES.filter(t => t !== World.th).sort(() => Math.random() - .5), st = run.stage + 1; if (st % 4 === 0) return [{ goal: 'garten', th: T[0], boss: 1 }]; return ['horde', 'rush', Math.random() < .5 ? 'jagd' : 'garten'].map((goal, i) => ({ goal, th: T[i] }));
}
/* Ab Karte 5 wiederholt sich der eigene Weg aus den ersten vier Karten */
function nextOpts() { const st = run.stage + 1; if (st <= 4) return options(); const q = run.path[(st - 1) % 4]; return [{ goal: q.goal, th: q.th, auto: 1 }]; }
function navDist(ax, az, bx, bz) { World.flood(ax, az); const i = Math.round(bz + 64) * HN + Math.round(bx + 64), d = World.nav.dist[i]; return d > 0 ? d : Math.hypot(ax - bx, az - bz) * 1.3; }
function farCells(n, avoid) { // weit verteilte, erreichbare Plätze
  const N = World.nav, R = []; World.flood(hero.x, hero.z); const C = []; for (let t = 0; t < 420; t++) { const s = N.q[Math.random() * N.n | 0], d = N.dist[s], x = s % HN - 64, z = (s / HN | 0) - 64; if (d > 16 && World.wk(x, z) < -1.4) C.push([x, z]); }
  while (R.length < n && C.length) { let b = null, bd = -1; for (const c of C) { const d = Math.min(...[...avoid, ...R].map(q => Math.hypot(q[0] - c[0], q[1] - c[1]))); if (d > bd) { bd = d; b = c; } } R.push(b); } return R;
}
function setGoal(k) {
  const g = run.goal = { k, n: 0, need: 0, done: false, t: 0, over: 0, next: 15 }, T = World.tp, st = run.stage; if (k === 'horde') g.need = 24 + st * 8; run.left = limitOf(k);
  if (k === 'rush') { g.seeds = farCells(3, [[hero.x, hero.z], [T.x, T.z]]).map(([x, z]) => ({ x, z, t: 0, got: false })); let p = [hero.x, hero.z], L = [...g.seeds], w = 0; while (L.length) { let b = null, bd = 1e9; for (const q of L) { const d = navDist(p[0], p[1], q.x, q.z); if (d < bd) { bd = d; b = q; } } w += bd; p = [b.x, b.z]; L.splice(L.indexOf(b), 1); } w += navDist(p[0], p[1], T.x, T.z); run.left = Math.round(clamp(w * 1.12 / 6.3 * 1.25 + 38, 65, 130) / 5) * 5 + (tz('uhr') ? 40 : 0); g.need = 3; run.t = 1.5; }
  if (k === 'jagd') { g.need = 3; const ty = st < 3 ? ['wander', 'sprint', 'wander'] : ['long', 'shade', 'shield']; farCells(3, [[hero.x, hero.z]]).forEach(([x, z], i) => { const f = spawn(ty[i], i & 1, x, z, 'chase', true); f.mark = 1; f.sleep = 1; f.hp = f.max *= 1.5; f.dis = 0; f.bt = 9; }); parts = []; decals = []; }
  World.flood(hero.x, hero.z); UI.mission(1);
}
/* Tor öffnet sich nach erfülltem Ziel, der Kampf darf weitergehen */
function winGoal() {
  const g = run.goal, T = World.tp; if (g.done) return; g.done = true; run.tp = 'open'; plotGarden(); growGarden(T.x, T.z, 1); plantHome(); Sound.play('bloom'); Sound.play('level'); G.flash = .25; shake(.4); punch(.8); beam(T.x, T.z, 1.8, 18, 1.6);
  if (g.lost) { UI.mission(1); return; } // zu spät: Weg frei, aber keine Belohnung
  goalDone(); if (g.k === 'horde') { const p = goalPay('horde', run.stage); run.ess += p; run.xpb = run.stage + 1; float(hero.x, 2.3, hero.z, '+' + p, '#ffe08a', 2); } if (g.k === 'rush') { heal(maxHp(), true, 1); addShield(.25); } if (g.k === 'jagd') freeBloom(); UI.mission(1);
}
function goalDone() { run.goal.done = true; if (!run.hurtN) qe('nohit'); if (run.left > 60) qe('fast');
  const c = 45 + (tz('uhr') ? 15 : 0), q = run.left - c; if (q > 3 && !tutHold()) { run.left = c; const e = Math.ceil(q / 4); run.ess += e; float(hero.x, 2.8, hero.z, 'Tempo +' + e, '#ffe08a', 2); } // Ziel geschafft: noch kurz einkaufen, gesparte Zeit wird Essenz
}
function goalKill(f) {
  const g = run.goal; if (!g || run.swarm && g.k !== 'horde' || tutHold()) return; g.n++; if (g.k === 'horde' && !g.done && g.n >= g.need) winGoal();
  if (g.k === 'jagd' && f.mark) { g.heads = (g.heads || 0) + 1; Sound.play('perfect'); if (g.heads >= 3 && !g.done) winGoal(); }
}
let guideT = 0;
function stepGoal(dt) {
  const g = run.goal, h = hero, T = World.tp; if (!g) return; let to = null;
  if (g.k === 'rush') { 
    let bd = 1e9; for (const s of g.seeds) { if (s.got) { s.t += dt; continue; } const d = Math.hypot(s.x - h.x, s.z - h.z); if (d < 1.9 && h.st !== 'dead') { s.got = true; g.n2 = (g.n2 || 0) + 1; Sound.play('learn'); star(s.x, 1.2, s.z, 3, [1, .85, .4]); petals(s.x, 1, s.z, 40, 1.5); beam(s.x, s.z, 1, 10, .8, [1, .85, .5]); swirl(s.x, s.z, 2.5, 30, 5); h.boost = 4; for (const f of foes) if (alive(f)) { const dx = f.x - h.x, dz = f.z - h.z, l = Math.hypot(dx, dz) || 1; if (l < 5) { f.kx += dx / l * 14; f.kz += dz / l * 14; f.st === 'chase' && (f.cd = Math.max(f.cd, 1)); } } if (g.n2 >= 3) winGoal(); continue; } if (d < bd) { bd = d; to = s; } } }
  if (run.tp === 'open' && !to) to = T; if (g.k === 'garten' && run.tp === 'idle') to = T; if (g.k === 'jagd' && !g.done) { let bd = 1e9; for (const f of foes) if (f.mark && alive(f)) { const d = Math.hypot(f.x - h.x, f.z - h.z); if (d < bd) { bd = d; to = f; } } }  if (run.tut && run.tut.to) to = run.tut.to;
  g.to = to; if (!to ) return; if ((guideT -= dt) > 0) return; guideT = g.k === 'rush' ? .12 : .3; // Blütenspur zum nächsten Ziel, rückwärts vom Ziel zum Helden verfolgt
  let x = to.x, z = to.z; const L = []; for (let i = 0; i < 170; i++) { const d = World.dirTo(x, z); if (!d) break; x = Math.round(x + d[0]); z = Math.round(z + d[1]); L.push([x, z]); if (Math.hypot(x - h.x, z - h.z) < 1.5) break; } const N = L.length; if (N < 3) return; G.gi = ((G.gi || 0) + 1) % 11; for (let k = G.gi + 2; k < 24 && k < N; k += 11) { const q = L[N - 1 - k]; for (let j = 0; j < 2; j++) part({ x: q[0] + rnd(-.25, .25), y: .12, z: q[1] + rnd(-.25, .25), vy: rnd(.3, .9), g: -.1, s: rnd(.07, .11), k: 1, c: g.k === 'rush' ? pick([[1, .85, .4], [1, .95, .75]]) : pick([[1, .4, .5], [1, .7, .7]]), l: 1.2, em: 1, asp: .6, vr: 3 }); }
}
function drawGoal(S) {
  const g = run.goal; if (!g) return; const col = (x, z, c, w = .4) => { const b = billboard(S, x, 9, z, w); S.fx.push({ mode: 8, m: new Float32Array([b[0], 0, b[2], 0, 0, 9, 0, 0, 0, 0, 1, 0, x, 9, z, 1]), c }); };
  if (g.seeds) for (const s of g.seeds) if (!s.got) { const y = 1.15 + Math.sin(G.time * 3 + s.x) * .14; S.models.push({ mesh: Models.d_item, m: M4.trs(s.x, y, s.z, .3, G.time * 2.4, 0, 3.4) }); S.fx.push({ mode: 3, m: billboard(S, s.x, y, s.z, 1.5), c: [1, .8, .35, .6] }, { mode: 1, m: M4.trs(s.x, .05, s.z, Math.PI / 2, 0, 0, 1.9), c: [1, .85, .45, .9], p: [.12, 0, 0, 0] }); col(s.x, s.z, [1, .82, .4, .65]); }
  if (g.k === 'jagd') for (const f of foes) if (f.mark && alive(f)) { col(f.x, f.z, [.75, .3, 1, .55], .3); S.fx.push({ mode: 1, m: M4.trs(f.x, .05, f.z, Math.PI / 2, 0, 0, 1.3), c: [.8, .4, 1, 1], p: [.14, 0, 0, 0] }); }
}
function sleepFoe(f, dt) { const d = Math.hypot(hero.x - f.x, hero.z - f.z); if (d < 9 || f.hp < f.max) { f.sleep = 0; Sound.play('roar'); ring(f.x, f.z, 3, .5, [.8, .4, 1, 1], .3); return false; } f.pose.set(Q.stand); f.pose[PO.hd + 2] = .2 + Math.sin(G.time * .9 + f.ph) * .2; f.yaw += dt * .25; f.rig.solve(f.pose, f.x, 0, f.z, f.yaw, f.sc); return true; }

/* ---------- Ankunft: Held fällt vom Himmel ---------- */
function arrive() { hero.st = 'land'; hero.t = 0; hero.did = 0; hero.y = 11; hero.inv = 2; run.intro = 1.5; cam.pitch = .6; trail = []; trailL = []; }
function stepLand(h, dt) { const u = clamp(h.t / .52, 0, 1); h.y = 11 * (1 - u * u); h.vx = h.vz = 0; if (u < 1) part({ x: h.x + rnd(-.3, .3), y: h.y + rnd(.5, 2), z: h.z + rnd(-.3, .3), vy: 3, g: 0, s: .08, k: 1, c: pick(PE), l: .6, em: 1, asp: .6, vr: 6 });
  if (u >= 1 && !h.did) { h.did = 1; h.sq = 1; Sound.play('slam'); shake(.9); punch(1.2); G.flash = .18; ring(h.x, h.z, 8, .7, [1, .35, .45, 1], .22); crack(h.x, h.z, 6, 3); lily(h.x, h.z, 5, .9); petals(h.x, .3, h.z, 60, 2); swirl(h.x, h.z, 3, 40, 5); } if (h.t > 1.05) { h.st = 'move'; h.y = 0; } }

/* ---------- Szenen im Hauptmenü ---------- */
let SC = null;
const PS = {
  sit: () => mk({ h: [0, 0, 0], c: [.32, .08, 0], hd: [-.14, .18, .04], ar: [-.62, 0, -.3], er: -.9, wr: [.2, 0, 0], al: [-.95, .1, .16], el: -.55, tr: [-1.5, 0, -.22], kr: 1.42, tl: [-1.28, 0, .26], kl: 1.05, pos: [0, -.4, 0] }),
  lie: () => mk({ h: [-1.52, 0, 0], c: [-.04, 0, 0], hd: [.32, .2, 0], ar: [-2.55, 0, -.75], er: -2.05, al: [-2.55, 0, .75], el: -2.05, tr: [-.95, 0, -.1], kr: 1.7, tl: [-.05, 0, .12], kl: .12, pos: [0, -.8, 0] }),
  walk: () => mk({ c: [-.03, 0, 0], hd: [0, .1, 0], ar: [-.05, 0, -.5], er: -1.3, se: 1.4, wr: [0, -.95, 0], al: [.1, 0, .25], el: -.35 }),
  shoot: () => mk({ h: [0, 0, 0], c: [-.05, 0, .05], hd: [.04, .15, .06], al: [-.12, 0, 1.52], el: -.05, ar: [.12, 0, -.5], er: -1.5, tr: [-.05, 0, -.18], kr: .1, tl: [.05, 0, .16], kl: .16, pos: [0, -.02, 0] }),
  back: () => mk({ h: [0, 0, 0], c: [-.1, .1, 0], hd: [-.22, .1, 0], ar: [.1, 0, -.35], er: -.25, se: -1.2, al: [.1, 0, .5], el: -1.1, tr: [0, 0, -.2], kr: .08, tl: [0, 0, .2], kl: .08 })
};
// c: Abstand, Höhe, Blickhöhe, Winkel gegen die Mondachse, Versatz (Held steht rechts der Bildmitte), Drift
const SCENES = [
  { id: 'mond', th: 0, pose: () => P.menu, c: { d: 4.6, y: .62, l: 1.42, a: 0, x: 1.25 }, foes: 1, yaw: .34 },
  { id: 'gang', th: 2, pose: PS.walk, c: { d: 4.4, y: .9, l: 1.25, a: .25, x: 1.3 }, walk: 1.15, yaw: .12, foes: 2 },
  { id: 'rast', th: 1, pose: PS.sit, c: { d: 4.2, y: .95, l: .95, a: -.3, x: 1.2 }, seat: 1, yaw: .5, stuck: 1 },
  { id: 'wiese', th: 0, pose: PS.lie, c: { d: 3.1, y: 2.5, l: .25, a: .9, x: .95 }, yaw: 1.9, bed: 1, stuck: 1, arm: 0 },
  { id: 'schuss', th: 3, pose: PS.shoot, c: { d: 4.8, y: 1, l: 1.3, a: .1, x: .8 }, yaw: .1, gun: 1 },
  { id: 'regen', th: 4, pose: PS.back, c: { d: 5.2, y: .55, l: 1.55, a: 0, x: 1.3 }, yaw: Math.PI + .25, foes: 1 }
];
function menuScene(id) {
  let l = -1; try { l = +localStorage.getItem('blutbluete-szene'); } catch (e) { } let i = id === undefined ? Math.random() * SCENES.length | 0 : id; if (id === undefined && i === l) i = (i + 1) % SCENES.length; try { localStorage.setItem('blutbluete-szene', i); } catch (e) { }
  const s = SCENES[i]; run = null; clearAll(); if (!World || World.th !== THEMES[s.th] || World.altar) useMap(THEMES[s.th]); for (const b of World.beds) b.inst.n = 0; G.state = 'menu'; hero = newHero(); G.punch = 0; G.wear = 0; R3.red = 0; const m = Math.atan2(MOON[0], MOON[2]);
  let o = s.th ? [World.start[0], World.start[1]] : [0, 0]; if (s.th) { let b = 1e9; for (let t = 0; t < 700; t++) { const c = World.nav.q[Math.random() * World.nav.n | 0], x = c % HN - 64, z = (c / HN | 0) - 64; if (World.wk(x, z) > -3) continue; let q = 0; for (let d = 1.5; d < 7; d += 1.5) for (const e of [-.35, 0, .35]) if (World.wk(x - Math.sin(m + s.c.a + e) * d, z - Math.cos(m + s.c.a + e) * d) > -.6) q += 4; for (let d = 2; d < 16; d += 2) for (const e of [-.3, 0, .3]) q += Math.max(0, World.gy(x + Math.sin(m + s.c.a + e) * d, z + Math.cos(m + s.c.a + e) * d) - World.gy(x, z) - .4) + (World.wk(x + Math.sin(m + s.c.a + e) * d, z + Math.cos(m + s.c.a + e) * d) > 0 ? .5 : 0); for (const w of World.obstacles) { const D = Math.hypot(w.x - x, w.z - z); if (D < 7) q += (7 - D) * 1.2; } if (q < b) { b = q; o = [x, z]; } } }
  SC = { s, i, o, t: 0, m: m + s.c.a, x: o[0], z: o[1], shot: 1.2, foe: null }; hero.x = o[0]; hero.z = o[1]; const F = (sd, d, t, k) => { const x = o[0] + Math.sin(SC.m) * d + Math.cos(SC.m) * sd, z = o[1] + Math.cos(SC.m) * d - Math.sin(SC.m) * sd; if (World.wk(x, z) > -.3) return null; const f = spawn(t, k, x, z, 'chase'); f.dis = 0; return f; };
  if (s.foes) [[-2.6, 7, 'wander', 0], [2.9, 8, 'long', 1], [-5.2, 10, 'sprint', 1], [5.4, 11.5, 'long', 0], [.6, 12, 'shade', 0]].forEach(q => F(...q)); if (s.gun) { SC.foe = F(-2.7, .5, 'wander', 0); } Sound.mode('menu');
}
const clearAll = () => { foes = []; decals = []; fxs = []; shots = []; drops = []; blades = []; flowers = []; floats = []; trail = []; trailL = []; parts = []; ghosts = []; spikes = []; hazards = []; BZ = []; };
function drawMenu(S, asp) {
  const H = hero, s = SC.s, c = s.c, port = asp < .9, t = G.time, dt = Math.min(.05, Math.max(0, t - (SC.pt || t))); SC.pt = t; SC.t += dt; const wr = G.wear = lerp(G.wear || 0, UI.wearing(), .12), la = G.state === 'launch' ? G.lt : 0, arm = UI.viewArm();
  if (s.walk && wr < .3) { SC.x -= Math.sin(SC.m) * s.walk * dt; SC.z -= Math.cos(SC.m) * s.walk * dt; if (World.wk(SC.x, SC.z) > -1.2 || Math.hypot(SC.x - SC.o[0], SC.z - SC.o[1]) > 9) { SC.x = SC.o[0]; SC.z = SC.o[1]; } H.ph += dt * 3.9; }
  const X = SC.x, Z = SC.z, Y = gy(X, Z); S.focus = [X, Y, Z]; S.shR = 13; const drift = Math.sin(SC.t * .13) * .09, am = SC.m + drift * (1 - wr), d = lerp(c.d * (port ? 1.14 : 1), port ? 6.5 : 5.5, wr) + la * .4, ay = lerp(c.y, .75, wr), ly = lerp(c.l, 1 - (SC.md || 0) * .34, wr), mid = SC.md = lerp(SC.md || 0, UI.centered(), .14), sx = port ? 0 : lerp(c.x, 1.5, wr) * (1 - mid), aw = lerp(am, SC.m, wr);
  const cx = X - Math.sin(aw) * d, cz = Z - Math.cos(aw) * d; S.fov = port ? .84 : .72; S.cam = [cx, Math.max(Y + ay, gy(cx, cz) + .4), cz]; const up = la ? ease(clamp((la - .55) / .5, 0, 1)) * 5.5 : 0; S.target = [X + Math.cos(aw) * sx * .9, Y + ly + (port ? -wr * 1.1 - (s.bed ? .4 : 0) * (1 - wr) : 0) + up, Z - Math.sin(aw) * sx * .9];
  const face = Math.atan2(cx - X, cz - Z), p = typeof s.pose === 'function' ? SC.p || (SC.p = s.pose()) : P.menu, b = Math.sin(t * 1.7), o = tp; mix(p, P.menu, ease(wr), o);
  if (s.walk && wr < .95) { const q = new Float32Array(o); moveCycle(H.ph, runPose, P.idle, .42); for (const k of [PO.tr, PO.kr, PO.fr, PO.tl, PO.kl, PO.fl]) q[k] = runPose[k]; q[PO.al] = Math.sin(H.ph) * -.35; q[PO.pos + 1] = Math.abs(Math.cos(H.ph)) * .035; q[PO.c + 1] = Math.sin(H.ph) * .1; mix(q, o, wr, o); }
  o[PO.c] += b * .03; o[PO.ar] += b * .025; o[PO.hd + 1] += Math.sin(t * .5) * .12 * (s.bed ? .4 : 1);
  if (la) { const w = ease(clamp(la / .5, 0, 1)), q = new Float32Array(PN); mix(o, P.plant, w, q); q[PO.pos + 1] = lerp(o[PO.pos + 1], -.42, w); mix(q, P.up, ease(clamp((la - .5) / .12, 0, 1)), o); }
  const k = SC.fresh ? 1 - Math.exp(-dt * 14) : 1; SC.fresh = 1; mix(H.pose, o, la ? k : 1, H.pose); H.rig.hair[0] = -.05 + b * .05 + (la > .5 ? .7 : 0); H.rig.hair[1] = Math.sin(t * 1.1) * .07; const jump = la > .55 ? (la - .55) * 17 : 0, yaw = face + lerp(s.yaw, .34, wr) * (la ? 1 - clamp(la * 2, 0, 1) : 1);
  H.x = X; H.z = Z; H.rig.solve(H.pose, X, jump, Z, yaw, 1);
  if (la > .55 && !SC.leap) { SC.leap = 1; Sound.play('slam'); Sound.play('drain'); shake(.6); punch(1); ring(X, Z, 7, .6, [1, .4, .5, 1], .25); crack(X, Z, 4, 1); petals(X, .3, Z, 60, 2); swirl(X, Z, 3, 60, 8); beam(X, Z, 1.2, 14, .8); } if (la && la < .55 && Math.random() < .8) swirl(X, Z, 2.4, 3, 5);
  for (const f of foes) { if (f === SC.foe) { const q = SC; if (!UI.wearing()) q.shot -= dt; const tm = q.shot; if (tm < 0) { q.shot = 3.4; const dx = f.x - X, dz = f.z - Z, l = Math.hypot(dx, dz); SC.kick = 1; f.hitT = 1; for (let i = 0; i < 26; i++) { const u = i / 26; part({ x: lerp(X, f.x, u * .8 + .2), y: 1.45 + rnd(-.05, .05), z: lerp(Z, f.z, u * .8 + .2), vx: dx / l * 5, vz: dz / l * 5, vy: .3, g: 5, s: rnd(.03, .07), l: rnd(.2, .5), c: pick(WASSER), em: 1 }); } splash(f.x, 1.3, f.z, 24, 1.4); bloss(f.x, 1.2, f.z, 24); petals(f.x, 1, f.z, 26); Sound.play('squirt'); } if (f.hitT > 0) { f.hitT -= dt * .5; f.dis = clamp(f.hitT > .62 ? (1 - f.hitT) / .3 : f.hitT > .3 ? 1 : f.hitT / .3, 0, 1); f.flash = f.hitT > .9 ? 1 : 0; } }
    f.pose.set(Q.stand); f.pose[PO.hd + 2] = .2 + Math.sin(t * .9 + f.ph) * .25; f.pose[PO.c + 2] = Math.sin(t * .7 + f.ph) * .07; f.rig.solve(f.pose, f.x, 0, f.z, Math.atan2(X - f.x, Z - f.z), f.sc); }
  if (s.seat && wr < .98) S.models.push({ mesh: Models.seat, y: Y, m: M4.trs(X - Math.sin(yaw) * .12, 0, Z - Math.cos(yaw) * .12, 0, yaw, 0, 1 - wr * .98) });
  if (s.bed) for (let i = 0; i < 46; i++) { const a = i * 2.4, r = .75 + (i / 46) * 2.6, x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r; S.models.push({ mesh: i % 3 ? Models.mark : Models.d_bloom, y: gy(x, z), m: M4.trs(x, .16 + (i % 4) * .04, z, Math.sin(i) * .3, a, Math.cos(i * 1.7) * .3 + Math.sin(t + i) * .04, (i % 3 ? 2.1 : .8) + (i % 5) * .1) }); }
  if (s.stuck && wr < .5 && !la) { const gun = armKey() === 'pistole', x = X + Math.cos(aw) * -.95, z = Z + Math.sin(aw) * .95; S.models.push({ mesh: armMesh(armKey()), y: gy(x, z), m: gun ? M4.trs(x, .16, z, 0, yaw + 1.2, 1.45, GUNS) : M4.trs(x, 1.15, z, Math.PI / 2 + .12, yaw + .4, 0, SWS) }); SC.hide = 1; } else SC.hide = 0;
  if (s.gun && wr < .5 && !la) { SC.hide = 1; const q = H.rig.w[8], f = SC.foe || { x: X - Math.cos(aw) * 3, z: Z + Math.sin(aw) * 3 }; SC.kick = (SC.kick || 0) * Math.exp(-dt * 9); S.models.push({ mesh: Models.gun, y: Y, m: M4.trs(q[12], q[13], q[14], -SC.kick * .5, Math.atan2(f.x - q[12], f.z - q[14]), 0, GUNS) }); }
  { const k = UI.viewWear(); if (k !== SC.wk) { SC.wk = k; SC.wt = t; } if (k) drawWear(S, H, Y, k, clamp((t - SC.wt) / .4, 0, 1)); }
  if (arm) { SC.hide = 1; const gun = arm === 'pistole', two = false, a = t * .8; for (const q of two ? [-1, 1] : [0]) { const x = X - Math.cos(aw) * q * (gun ? .42 : .34), z = Z + Math.sin(aw) * q * (gun ? .42 : .34), bs = Math.sin(t * 1.6 + q) * .05; S.models.push({ mesh: armMesh(arm), y: Y, m: gun ? M4.mul(M4.trs(x, 1.05 + bs + q * .22, z, 0, a + 1.2, 0), M4.trs(0, -.2, -.35, 0, 0, 0, two ? 2.1 : 2.6)) : M4.mul(M4.trs(x, 1.12 + bs, z, 0, a + q * .4, .3 + q * -.12), M4.trs(0, -.72, 0, -Math.PI / 2, 0, 0, 1.3)) }); } S.fx.push({ mode: 3, m: billboard(S, X + Math.sin(aw) * 1.4, Y * 0 + 1.1, Z + Math.cos(aw) * 1.4, 2), c: [.9, .3, .4, .45] }, { mode: 1, m: M4.trs(X, .05, Z, Math.PI / 2, 0, 0, 1.3), c: [1, .4, .5, .9], p: [.1, 0, 0, 0] }); }
}
function launch() { if (G.state !== 'menu') return; Meta.preview(); G.state = 'launch'; G.lt = 0; Sound.play('ok'); Sound.play('spin'); UI.show(null); }
