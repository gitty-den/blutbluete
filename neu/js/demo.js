/* Vorführung: der Held zeigt im Garten die gewählte Attacke auf der freien Fläche neben dem Menü */
'use strict';
const Demo = (() => {
  // Aufstellung der Gegner: seitlich, nach vorn. Dazu Länge der Schleife und Zeitpunkt der Attacke
  const FAN = [[-1.6, 4.2], [0, 3.4], [1.5, 4.4], [-.7, 6], [.9, 6.4]], RING = [[-1.9, .9], [1.8, 1.2], [.2, 2.3], [-1.3, -1.6], [1.5, -1.5]], LINE = [[.2, 2.6], [-.3, 4.4], [.3, 6.2], [0, 8]], WIDE = [[-3.4, 5], [0, 4.2], [3.2, 5.4], [-1.8, 7.6], [1.9, 8], [0, 10]];
  const SHOW = { u1: [LINE, 3.4], u2: [[[0, 8], [-1.1, 8.8], [1.2, 8.6]], 3.6], u3: [RING, 5], x1: [RING, 4.6], x2: [LINE, 5], x3: [LINE, 4.2], x4: [RING, 4.6], x5: [WIDE, 8], u4: [RING, 4.4], u5: [LINE, 3.6], s2a: [RING, 4.4], s3a: [RING, 3.8], s4a: [WIDE, 9], s4b: [WIDE, 9.5], q4a: [WIDE, 7], q4b: [WIDE, 8] };
  let id = null, t = 0, did = 0, loops = 0, O = null, yaw = 0, D = null;
  function arena() { // größte freie Fläche der Szene, mit Platz nach vorn und für die Kamera
    let b = null, bs = 1e9; for (let i = 0; i < 260; i++) { const c = World.nav.q[Math.random() * World.nav.n | 0], x = c % HN - 64, z = (c / HN | 0) - 64; if (World.wk(x, z) > -2.5) continue; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + i, at = (d, s) => World.wk(x + Math.sin(a) * d + Math.cos(a) * s, z + Math.cos(a) * d - Math.sin(a) * s); let q = 0; for (const [d, s, w] of [[0, 0, 1], [3, 0, 1], [6, 0, 1], [9, 0, 1], [6, 3, 1], [6, -3, 1], [-4, 1, .6], [-7, 2, .6]]) q += Math.max(-3, at(d, s)) * w + Math.abs(World.gy(x + Math.sin(a) * d, z + Math.cos(a) * d) - World.gy(x, z)) * .8; for (const o of World.obstacles) { const l = Math.hypot(o.x - x, o.z - z); if (l < 9) q += (9 - l) * .5; } if (q < bs) { bs = q; b = [x, z, a]; } } }
    O = [b[0], b[1]]; yaw = b[2];
  }
  function reset() {
    t = 0; did = 0; const h = hero; if (loops) { petals(h.x, .8, h.z, 16, .8); ghost(.3); } Object.assign(h, { x: O[0], z: O[1], yaw, py: yaw, vx: 0, vz: 0, st: 'move', t: 0, combo: 0, inv: 9, y: 0, coc: 0, boost: 0 }); run.sh = 0; booms = []; h.cd = { s1: 0, s2: 0, s3: 0, s4: 0, dodge: 0 }; h.hp = maxHp() * (id === 'u3' || D.s && /heil/.test(D.s) ? .5 : 1); run.storm = null; run.sky = null; run.moonT = 0; run.w = {}; I.buf = {};
    for (const f of foes) f.gone = 1; foes = []; const L = (SHOW[id] || [FAN])[0]; L.forEach(([s, d], i) => { const x = O[0] + Math.sin(yaw) * d + Math.cos(yaw) * s, z = O[1] + Math.cos(yaw) * d - Math.sin(yaw) * s; if (World.wk(x, z) > -.3) return; const f = spawn('wander', i & 1, x, z, 'chase'); f.dis = 1; f.yaw = yaw + Math.PI; f.hp = f.max = 70; if (id === 'x1') { f.bleed = i & 1 ? 3 : 1; f.bleedT = 9; } });
  }
  function start(k) {
    D = ATT[k]; const w = D.w || UI.buildArm(); if (!run) { arena(); G.shake = 0; } id = k; loops = 0;
    run = { demo: 1, D: 1, mt: 0, drain: 0, garden: null, stage: 1, path: [], arm: w, aki: false, w: {}, alt: {}, lo: D.ut ? ['', '', '', k] : [k, '', '', ''], sum: 0, tp: '', ch: 0, need: 0, prompt: '', kills: 0, ess: 0, lvl: 1, xp: 0, sk: { f1: 1 }, rk: { s1: 1, s4: 1 }, wp: 0, sg: {}, opened: 0, left: 99, phase: 'open', t: 0, items: {}, moon: 0, moonT: 0, time: 0, dealt: 0, planted: 0 };
    hero = newHero(); clearAll(); G.state = 'demo'; G.free = true; G.slow = 1; cam.yaw = yaw; reset(); World.flood(O[0], O[1]);
  }
  function stop() { if (!run || !run.demo) return; run = null; id = null; G.free = false; G.quiet = 0; G.slow = 1; G.shake = 0; R3.red = 0; hero.flash = 0; menuScene(SC.i); G.wear = 1; }
  function step(dt) {
    t += dt; cam.yaw = yaw; cam.man = 9; G.quiet = loops ? 1 : 0; hero.inv = 9; hero.flash = 0; for (const f of foes) { f.cd = 9; f.slow = Math.max(f.slow || 0, .1); if (f.st === 'chase') { f.dis = Math.max(0, f.dis - dt * 2.6); if (!did) f.root = .1; } }
    if (!did && t > .95 && hero.st === 'move') { did = 1; castSlot(D.ut ? 's4' : 's1'); } if (t > (SHOW[id] || [0, 4.2])[1]) { loops++; reset(); }
    stepStorm(dt); stepWater(dt); if (booms.length) { const L = booms; booms = []; for (const b of L) { ring(b.x, b.z, 3, .35, [1, .5, .25, 1], .4); star(b.x, 1, b.z, 2.6, [1, .5, .25]); petals(b.x, .8, b.z, 20, 1.4); for (const f of foes) if (alive(f) && Math.hypot(f.x - b.x, f.z - b.z) < 3.2) hurtFoe(f, b.d, { brk: 1 }); } } if (run.moonT > 0) run.moonT -= dt; stepSky(dt); R3.red += ((run.moonT > 0 ? .55 : 0) - R3.red) * (1 - Math.exp(-dt * 2.2));
  }
  function look(S, asp) { // Blick schräg von hinten, der Held steht im freien Teil rechts
    const far = (SHOW[id] || [FAN])[0] === WIDE || /^(u1|u2|u5|x3|s2b|s3b|q2a)$/.test(id), a = yaw + .38, d = far ? 10.5 : 8.6, y = gy(O[0], O[1]), sx = Math.sin(a), cz = Math.cos(a), mx = O[0] + Math.sin(yaw) * (far ? 4 : 2.4), mz = O[1] + Math.cos(yaw) * (far ? 4 : 2.4), side = clamp(asp, 1.2, 2.2) * (far ? 2 : 1.6), q = G.shake * .12;
    S.fov = .84; S.cam = [mx - sx * d + cz * side + rnd(-q, q), y + 4.3 + rnd(-q, q), mz - cz * d - sx * side]; S.cam[1] = Math.max(S.cam[1], gy(S.cam[0], S.cam[2]) + .6); S.target = [mx + cz * side, y + .25, mz - sx * side]; S.focus = [hero.x, gy(hero.x, hero.z), hero.z]; S.shR = 14;
  }
  return { start, stop, step, look, get id() { return run && run.demo ? id : null; } };
})();
