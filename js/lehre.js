/* Geführte erste Runde: ein Schritt nach dem anderen, alles im echten Spiel */
'use strict';
const LEHRE = [
  { k: 'lauf', t: 'Lauf zum Licht', key: ['move'], ic: 'i_run' }, { k: 'cam', t: 'Dreh die Kamera', key: ['look'], ic: 'i_cam' }, { k: 'hieb', t: 'Geh nah ran', s: 'Du greifst von selbst an', key: [], ic: 'k1' }, { k: 'salto', t: 'Weich aus', s: 'Mach zwei Saltos', key: ['s4'], ic: 'k3' },
  { k: 'karte', t: 'Öffne die Karte', s: 'Sie zeigt dir jeden Ort', key: ['karte'], ic: 'i_karte' }, { k: 'altar', t: 'Hol dir eine Attacke', s: 'Folge der Blütenspur', key: ['use'], ic: 'p_skill' }, { k: 'skill', t: 'Setz sie ein', s: 'Triff die Gruppe', key: ['s1'], ic: 'b1' }, { k: 'forge', t: 'Verbessere deine Waffe', s: 'Folge der Blütenspur', key: ['use'], ic: 'p_forge' },
  { k: 'ziel', t: 'Jetzt zählt es', s: 'Schaff das Ziel vor Ablauf der Zeit', key: [], ic: 'g_rush', free: 1 }, { k: 'tor', t: 'Spring ins Blutbad', s: 'So kommst du auf die nächste Karte', key: [], ic: 'i_gate', free: 1 }
];
let tutAsk = false; // aus dem Menü gewünscht
const tutWanted = () => tutAsk || G.set.tut !== 1 && !Meta.all(Meta.no).b.s, tutHold = () => !!(run && run.tut && !LEHRE[run.tut.s].free);
const tutLock = q => tutHold() && run.tut.to !== q; // bis zur Schmiede ist nur der gezeigte Ort benutzbar, sonst fehlt die Essenz
function startTut() { tutAsk = false; run.tut = { s: -1, t: 0, ok: 0, to: null }; run.left = 150; tutStep(0); }
const tutSpot = d => { let b = null, bd = -99; for (let i = 0; i < 24; i++) { const a = cam.yaw + (i & 1 ? 1 : -1) * (i >> 1) * .26, x = hero.x + Math.sin(a) * d, z = hero.z + Math.cos(a) * d; if (World.wk(x, z) < -.9 && World.clear(hero.x, hero.z, x, z)) { const v = -Math.abs(angDiff(cam.yaw, a)); if (v > bd) { bd = v; b = { x, z }; } } } return b; };
function tutFoes(n, t = 'wander') { for (let i = 0; i < n; i++) { const p = tutSpot(5.5 + i * .5) || { x: hero.x, z: hero.z - 4 }, a = rnd(TAU), x = p.x + Math.cos(a) * i * .5, z = p.z + Math.sin(a) * i * .5, ok = World.wk(x, z) < -.4, f = spawn(t, i & 1, ok ? x : p.x, ok ? z : p.z); f.dmg *= .4; f.tut = 1; } }
function tutStep(s) {
  const T = run.tut, q = LEHRE[s]; if (!q) return endTut(); Object.assign(T, { s, t: 0, ok: 0, n: 0, to: null, da: 0, y0: cam.yaw, st: hero.st }); const near = k => World.pois.filter(p => p.k === k).sort((a, b) => Math.hypot(a.x - hero.x, a.z - hero.z) - Math.hypot(b.x - hero.x, b.z - hero.z))[0];
  if (q.k === 'lauf') T.to = tutSpot(8) || tutSpot(5) || tutSpot(3); if (q.k === 'hieb') tutFoes(2); if (q.k === 'salto') tutFoes(1); if (q.k === 'karte') Karte.toggle(false); if (q.k === 'altar') { const p = near('skill'); T.to = p; run.ess = Math.max(run.ess, skillCost()); } if (q.k === 'skill') { T.slot = Object.keys(SLOTID).find(k => rk(k)) || 's1'; tutFoes(4); }
  if (q.k === 'forge') { const p = near('forge'); T.to = p; run.ess = Math.max(run.ess, forgeCost()); } if (q.k === 'ziel') { const g = run.goal; if (g.done) return tutStep(s + 1); g.need = 12; g.n = 0; run.left = 120; run.phase = 'fight'; run.spawnT = .5; Sound.mode('fight'); Sound.play('round'); UI.mission(1); }
  UI.tut(q, T);
}
function endTut() { if (!run || !run.tut) return; run.tut = null; G.set.tut = 1; UI.save(); UI.tut(null); }
function skipTut() { const h = tutHold(); endTut(); if (h) { run.left = 150; run.phase = 'fight'; run.spawnT = 1; UI.mission(1); } }
function stepTut(dt) { // liefert true, solange die Runde noch wartet
  const T = run.tut, q = LEHRE[T.s], h = hero; T.t += dt; if (h.st === 'dead') { run.tut = null; UI.tut(null); return false; } if (!q.free) { run.phase = 'break'; run.t = 1; }
  if (T.ok > 0) { T.ok -= dt; if (T.ok <= 0) tutStep(T.s + 1); return tutHold(); } if (h.st === 'land') { T.y0 = cam.yaw; return true; } let ok = false; const live = foes.some(f => alive(f));
  if (q.k === 'lauf') { ok = !T.to || Math.hypot(T.to.x - h.x, T.to.z - h.z) < 1.7; } else if (q.k === 'cam') { T.n += Math.abs(angDiff(T.y0, cam.yaw)); T.y0 = cam.yaw; ok = T.n > 1.5; } else if (q.k === 'hieb') ok = !live && T.t > 1.5;
  else if (q.k === 'salto') { if (h.st === 'dodge' && T.st !== 'dodge') { T.n++; UI.tut(q, T); } ok = T.n >= 2 && h.st !== 'dodge'; if (!live && !ok && T.t > 1.5) { T.t = 0; tutFoes(1); } } else if (q.k === 'karte') { if (!T.n && Karte.on) { T.n = 1; T.t = 0; UI.tut(q, T); } ok = T.n && !Karte.on; } else if (q.k === 'altar') ok = Object.values(run.rk).some(v => v); else if (q.k === 'skill') { if (h.st === 'cast' && T.st !== 'cast') T.n++; ok = T.n >= 1 && h.st !== 'cast'; if (!live && !ok && T.t > 1.5) { T.t = 0; tutFoes(3); if (T.slot === 'bloom') h.gauge = 100; } }
  else if (q.k === 'forge') ok = run.wp > 0; else if (q.k === 'ziel') { ok = run.goal.done; if (run.swarm) { endTut(); return false; } } else if (q.k === 'tor') { if (run.stage > 1 || h.st === 'home') { endTut(); return false; } } T.st = h.st;
  if (q.key[0] === 'use' && !ok) { const da = run.near && run.near === T.to ? 1 : 0; if (da !== T.da) { T.da = da; if (da) Sound.play('ui'); UI.tut(q, T); } }
  if (ok) { T.ok = q.k === 'ziel' ? .1 : .95; T.to = null; if (q.k !== 'ziel') { Sound.play('learn'); star(h.x, 2.1, h.z, 1.8, [.85, 1, .4]); petals(h.x, 1.4, h.z, 16, 1); } if (q.k === 'ziel') G.set.tut = 1; UI.tut(q, T); } return tutHold();
}
function drawTut(S) { const T = run && run.tut; if (!T || !T.to || LEHRE[T.s].k !== 'lauf') return; const { x, z } = T.to, b = billboard(S, x, 7, z, .55), c = [.85, 1, .4]; S.fx.push({ mode: 8, m: new Float32Array([b[0], 0, b[2], 0, 0, 7, 0, 0, 0, 0, 1, 0, x, 7, z, 1]), c: [...c, .9] }, { mode: 1, m: M4.trs(x, .06, z, Math.PI / 2, 0, 0, 1.5 + Math.sin(G.time * 4) * .12), c: [...c, 1], p: [.14, 0, 0, 0] }, { mode: 9, m: M4.trs(x, .05, z, Math.PI / 2, 0, G.time, 1.2), c: [...c, .9], p: [1, 0, 0, 0] }); }
