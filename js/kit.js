/* Ausrüstung: drei Attacken und eine Utility je Waffe, dazu die Bewegungs-Attacken */
'use strict';
const UTIL = { s2b: 1, s3b: 1, q2a: 1 }, ATT = {};
for (const s in ABIL) ABIL[s].L.forEach((q, i) => { const id = s + 'ab'[i]; ATT[id] = { ...q, id, w: ABIL[s].w, f: ABIL[s].slot, v: i, ut: !!UTIL[id], own: q.p ? 'alt_' + s : '' }; });
Object.assign(ATT, {
  x1: { id: 'x1', f: 'bloom', v: 0, ut: false, n: 'Erblühen', s: 'Blüten platzen rund um dich. Stark markierte Gegner werden zu Blumen', ic: 'f2', p: 0, own: '' },
  u1: { id: 'u1', f: 'u1', v: 0, ut: true, n: 'Windschritt', s: 'Blitzschneller Sprint durch alles hindurch', ic: 'u_wind', p: 0, own: '' },
  u2: { id: 'u2', f: 'u2', v: 0, ut: true, n: 'Rankenhaken', s: 'Zieht dich zum Ziel und schlägt ein', ic: 'u_haken', p: 14, own: 'alt_u2' },
  u3: { id: 'u3', f: 'u3', v: 0, ut: true, n: 'Blütenkokon', s: 'Kurz unverwundbar, heilt dich', ic: 'u_kokon', p: 22, own: 'alt_u3' }
});
const KITS = ['s1', 's2', 's3', 's4'], KIT0 = { klinge: ['s1a', 's2a', 's3a', 'u1'], pistole: ['q1a', 'q3a', 'q4a', 'u1'] };
const fitsKit = (id, w, i) => !!ATT[id] && (!ATT[id].w || ATT[id].w === w) && ATT[id].ut === (i === 3), attOf = (w, i) => Object.keys(ATT).filter(id => fitsKit(id, w, i));
function readKit(w, str) { const L = String(str || '').split(','), D = KIT0[w], R = []; for (let i = 0; i < 4; i++) { let id = fitsKit(L[i], w, i) && !R.includes(L[i]) ? L[i] : null; if (!id) id = [D[i], ...attOf(w, i)].find(q => !R.includes(q) && !L.slice(i + 1).includes(q) && !ATT[q].p); R.push(id || D[i]); } return R; }
const slotQ = s => ATT[run.lo[KITS.indexOf(s)]];
const UCD = { u1: 5, u2: 8, u3: 17, bloom: 26 }, UDUR = { u1: .34, u2: .75, u3: .55, bloom: 1.25 };
function castSlot(s) { // liefert true, wenn die Attacke startet
  const h = hero, q = slotQ(s), f = q.f; if (!rk(s) || h.cd[s] > 0 || !q.ut && f !== 's2' && !armed()) { UI.deny(s); return false; }
  run.alt[f] = q.v; run.sk.b4 = f === 's1' && rk(s) >= RK ? 1 : 0; const u = f[0] === 'u'; h.cd[s] = (UCD[f] ? UCD[f] : (isGun() ? GCD : CDS)[f]()) * .9 ** it('pollen') * .85 ** Math.max(0, rk(s) - 1) * (sg('eile') ? .5 : 1);
  h.cs = s; cast(f, UDUR[f] ? UDUR[f] : isGun() ? GDUR[f][q.v] : { s1: .55, s2: .8, s3: 1.15, s4: 1.1 }[f]); if (u) { const i = inputDir(); h.dir = i ? Math.atan2(i.x, i.z) : f === 'u2' && h.bt && !G.free ? Math.atan2(h.bt.x - h.x, h.bt.z - h.z) : G.free ? cam.yaw : h.yaw; h.yaw = h.dir; } return true;
}
function utilCast(h, u, dt, d) {
  const sx = Math.sin(h.dir), cz = Math.cos(h.dir);
  if (h.ck === 'u1') { h.inv = Math.max(h.inv, .3); h.vx = sx * 25; h.vz = cz * 25; if (!h.did) { h.did = 1; h.cut = new Set(); Sound.play('dodge'); Sound.play('swing', 1.3); punch(.6); ring(h.x, h.z, 2.4, .3, [.7, 1, .8, 1], .3); }
    if (ghosts.length < 14) ghosts.push({ y: gy(h.x, h.z), B: new Float32Array(h.rig.B), t: 0, l: .35, c: [.45, .9, .6] }); for (let i = 0; i < 3; i++) part({ x: h.x + rnd(-.5, .5), y: rnd(.3, 1.8), z: h.z + rnd(-.5, .5), vx: -sx * 4, vz: -cz * 4, g: 0, s: .09, k: 1, c: pick([[.6, 1, .7], [.9, 1, .9], [1, .6, .65]]), em: 1, l: .5, asp: .5, vr: 7 });
    for (const f of foes) if (alive(f) && !h.cut.has(f) && Math.hypot(f.x - h.x, f.z - h.z) < 1.5 + f.rad) { h.cut.add(f); const s = (f.x - h.x) * cz - (f.z - h.z) * sx > 0 ? 1 : -1; hurtFoe(f, 16 * skMul(), { dx: cz * s, dz: -sx * s, kb: 6, bleed: 1 }); }
    if (u > .85) { h.boost = 2; h.vx *= .4; h.vz *= .4; } }
  if (h.ck === 'u2') { if (!h.did) { h.did = 1; let b = null, bs = 1e9; for (const f of foes) if (alive(f) && f.dis < .7) { const l = Math.hypot(f.x - h.x, f.z - h.z), a = Math.abs(angDiff(h.dir, Math.atan2(f.x - h.x, f.z - h.z))); if (l < 14 && l > 1 && a < .55 && l + a * 9 < bs && World.clear(h.x, h.z, f.x, f.z)) { bs = l + a * 9; b = f; } } let L = 1; if (!b) for (; L < 9; L += .5) if (World.wk(h.x + sx * L, h.z + cz * L) > -.7) break; h.hk = b || { x: h.x + sx * (L - .5), z: h.z + cz * (L - .5), pt: 1 }; h.hf = 0; h.hd = 0; Sound.play('vine'); if (b) { f0(b); } }
    const q = h.hk, dx = q.x - h.x, dz = q.z - h.z, l = Math.hypot(dx, dz) || 1; h.hf = Math.min(1, h.hf + dt * 7); if (h.hf >= 1 && !h.hd) { h.inv = Math.max(h.inv, .25); h.dir = h.yaw = Math.atan2(dx, dz); const stop = q.pt ? .7 : 1.1 + (q.rad || .4); if (l > stop) { const v = Math.min(30, l / dt); h.vx = dx / l * v; h.vz = dz / l * v; if (Math.random() < .6) ghost(.25); } if (l <= stop + .4 || u > .9) { h.hd = 1; h.vx *= .15; h.vz *= .15; shake(.4); punch(.5); Sound.play('slam'); ring(h.x, h.z, 3.2, .4, [.6, 1, .5, 1], .35); petals(h.x, .4, h.z, 20, 1.3); for (const f of foes) if (alive(f)) { const ex = f.x - h.x, ez = f.z - h.z, m = Math.hypot(ex, ez) || 1; if (m < 2.7 + f.rad) hurtFoe(f, 26 * skMul(), { dx: ex / m, dz: ez / m, kb: 5, brk: 1, bleed: 1 }); } h.t = Math.max(h.t, h.cdur * .86); } } }
  if (h.ck === 'u3' && u > .3 && !h.did) { h.did = 1; h.coc = 2.4 + .4 * rk(h.cs); h.inv = Math.max(h.inv, h.coc); heal(maxHp() * (.14 + .06 * rk(h.cs)), true); Sound.play('bloom'); Sound.play('petal'); ring(h.x, h.z, 4, .5, [1, .6, .7, 1], .3); swirl(h.x, h.z, 2, 40, 5); for (const f of foes) if (alive(f)) { const dx = f.x - h.x, dz = f.z - h.z, l = Math.hypot(dx, dz) || 1; if (l < 4.2) { hurtFoe(f, 10 * skMul(), { dx: dx / l, dz: dz / l, kb: 12, brk: 1 }); } } }
}
const f0 = f => { if (f.type !== 'boss') f.root = Math.max(f.root || 0, .8); star(f.x, 1.1 * f.sc, f.z, 1.4, [.6, 1, .5]); };
function utilPose(o, h, u) {
  if (h.ck === 'u1') { o.set(P.idle); o[PO.h] = .5; o[PO.c] = .35; o[PO.hd] = -.5; o[PO.ar] = .9; o[PO.al] = 1; o[PO.er] = -.2; o[PO.el] = -.2; o[PO.tr] = -1.2; o[PO.kr] = 1; o[PO.tl] = .7; o[PO.kl] = .5; o[PO.pos + 1] = -.12; }
  else if (h.ck === 'u2') { o.set(P.idle); const p = h.hf >= 1; o[PO.al] = -1.55; o[PO.el] = -.05; o[PO.al + 1] = -.1; o[PO.c] = p ? .3 : -.05; if (p) { o[PO.h] = .35; o[PO.tr] = -.9; o[PO.kr] = 1.3; o[PO.tl] = .6; o[PO.kl] = .9; o[PO.pos + 1] = .18; } }
  else mix(P.plant, P.up, ease(clamp((u - .25) / .2, 0, 1)), o);
}
function drawUtil(S) {
  const h = hero; if (!run) return; if (h.st === 'cast' && h.ck === 'u2' && h.hk && !h.hd) { const q = h.hk, a = Math.atan2(q.x - h.x, q.z - h.z), L = Math.hypot(q.x - h.x, q.z - h.z) * h.hf; lineFx(S, h.x, h.z, a, L, 1.3, .07, [.45, .85, .3, 1]); for (let i = 0; i < L / .8; i++) S.models.push({ mesh: Models.mark, m: M4.trs(h.x + Math.sin(a) * i * .8, 1.3 + Math.sin(i * 1.3 + G.time * 20) * .07, h.z + Math.cos(a) * i * .8, i, a, i * .7, 1.1) }); }
  if (h.coc > 0) { const k = clamp(h.coc / .3, 0, 1), t = G.time; for (let i = 0; i < 10; i++) { const inn = i > 5, a = (inn ? (i - 6) / 4 : i / 6) * TAU + t * (inn ? -1.4 : 1.1), r = inn ? .62 : .8; S.models.push({ mesh: Models.bud, m: M4.mul(M4.trs(h.x, .02 + (h.y || 0), h.z, 0, a), M4.trs(0, 0, r * k, .02 + (1 - k) * 1.2, 0, 0, inn ? 1.25 : 1.42)), tint: [1, .55, .66, .5], dis: inn ? .45 : .35 }); } S.fx.push({ mode: 3, m: billboard(S, h.x, 1.1, h.z, 1.5), c: [1, .5, .6, .35 * k] }); }
}
/* Waffen-Altar: jede Stufe bringt Schaden, Tempo und kritische Treffer */
const wpStat = (n, w) => { const b = w === 'pistole' ? 9.5 : 22; return { dmg: Math.round(b * (1 + n * .16) * 10) / 10, spd: Math.round(100 + n * 3), crit: Math.round(10 + n * 2) }; };
/* Knospen-Truhe: schwillt an, platzt auf und wirft den Fund heraus */
function stepPods(dt) { if (run.pays) { for (const q of run.pays) { q.t -= dt; if (q.t <= 0) { run.ess += q.g; Sound.play('pick'); Sound.play('level'); float(hero.x, 2.5, hero.z, '+' + q.g, '#ffe08a', 2); ring(hero.x, hero.z, 2.4, .5, [1, .8, .35, 1], .3); petals(hero.x, 1, hero.z, 18, 1); UI.gain(q.g); } } run.pays = run.pays.filter(q => q.t > 0); }
  for (const q of World.pois) if (q.k === 'chest' && q.op !== undefined) { const o = q.op; q.op += dt; if (o < .75 && Math.random() < .5) { const a = rnd(TAU); part({ x: q.x + Math.cos(a) * 1.6, y: rnd(.2, 1.6), z: q.z + Math.sin(a) * 1.6, vx: -Math.cos(a) * 2.4, vz: -Math.sin(a) * 2.4, g: 0, s: .06, l: .5, c: [1, .8, .35], em: 1 }); } if (o < .35 && q.op >= .35) Sound.play('vine');
  if (o < .75 && q.op >= .75) { q.st = 'used'; Sound.play('bloom'); Sound.play('petal'); shake(.35); punch(.5); star(q.x, 1.2, q.z, 3.4, [1, .8, .35]); ring(q.x, q.z, 3.2, .5, [1, .75, .3, 1], .3); beam(q.x, q.z, .8, 9, .8, [1, .82, .4]); petals(q.x, 1, q.z, 44, 1.7); for (let i = 0; i < 26; i++) { const a = rnd(TAU); part({ x: q.x, y: 1.1, z: q.z, vx: Math.cos(a) * rnd(1, 4), vy: rnd(3, 7), vz: Math.sin(a) * rnd(1, 4), g: 9, s: .06, l: 1, c: pick([[1, .8, .35], [1, .95, .7]]), em: 1 }); } dropItem(q.x + Math.sin(q.f) * 2.2, q.z + Math.cos(q.f) * 2.2, q); } } }
function drawPod(S, q) {
  const t = q.op, FY = gy(q.x, q.z); if (t === undefined) { const n = clamp((6 - Math.hypot(q.x - hero.x, q.z - hero.z)) / 3, 0, 1), w = G.time * (2.4 + n * 4) + q.x; S.models.push({ mesh: Models.chest, m: M4.trs(q.x, 0, q.z, Math.sin(w) * .02 * (1 + n * 2), q.f, Math.cos(w * .8) * .02 * (1 + n * 2), 1.08 + Math.sin(w) * (.02 + n * .025)) }); return; }
  const u = clamp(t / .75, 0, 1); if (t < .75) { const s = 1.08 * (1 + .3 * u * u + .05 * Math.sin(t * 46) * u); S.models.push({ mesh: Models.chest, m: M4.trs(q.x, 0, q.z, Math.sin(t * 50) * .07 * u, q.f, Math.cos(t * 43) * .07 * u, s), tint: [1, .85, .45, u * .45] }); S.fx.push({ mode: 3, m: billboard(S, q.x, 1.1, q.z, .6 + u * 1.5), c: [1, .75, .3, u] }); return; }
  const v = t - .75, e = 1 - (1 - clamp(v / .5, 0, 1)) ** 3, ov = 1 + .35 * Math.exp(-v * 6) * Math.sin(v * 18), fade = clamp((v - 5) / 2, 0, .35); S.models.push({ mesh: Models.chestO, m: M4.trs(q.x, 0, q.z, 0, q.f, 0, 1.08 * ov), dis: fade });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + q.f + .2; S.models.push({ mesh: Models.bud, y: FY, m: M4.mul(M4.trs(q.x, .16, q.z, 0, a), M4.trs(0, 0, .18 + .12 * e, .08 + 1.22 * e * ov, 0, 0, .95 + .25 * e)), dis: fade, tint: i & 1 ? [.95, .3, .35, .25] : null }); } if (v < 1.2) S.fx.push({ mode: 3, m: billboard(S, q.x, .8, q.z, 1.8 * (1 - v / 1.2)), c: [1, .8, .35, 1 - v / 1.2] });
}

/* Funde als kleine Modelle */
function itemModels() {
  const mk = f => { const g = new Geo(); f(g); return R3.mesh(g); }, I3 = {
    stein: g => { g.at(0, 0, 0, .15, 0, .35).set(0x7f8ea0, 4).box(.56, .13, .2, .94).at(0, .075, 0, .15, 0, .35).set(0xb9cad8, 5).box(.5, .04, .15).at(.2, .09, 0, .15, 0, .35).set(0x5a2a20, 0).box(.13, .16, .23); },
    dorn: g => { g.at(0, -.1, 0).set(0x4d7a2e, 0).ball(.13, .1, .13); [[0, 0, .5], [.12, -.7, .34], [-.12, .7, .34]].forEach(([x, r, h]) => g.at(x, -.06, 0, 0, 0, r).set(0xc23a4e, 5).cyl(.075, 0, h, 6)); g.at(0, -.06, .1, .7).set(0xc23a4e, 5).cyl(.06, 0, .3, 6); },
    feder: g => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.at(Math.cos(a) * .17, 0, Math.sin(a) * .17, 0, -a, .45).set(i & 1 ? 0xbfeef0 : 0x7fd2de, 7).ball(.17, .02, .08, 7, 4); } g.at(0, .03, 0).set(0xffe08a, 7).ball(.07); },
    klee: g => { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; g.at(Math.cos(a) * .15, .1 + Math.sin(a) * .15, 0).set(0x4fae3e, 0).ball(.135, .135, .04, 8, 5).at(Math.cos(a) * .12, .1 + Math.sin(a) * .12, .035).set(0x9be06a, 7).ball(.05, .05, .02, 6, 4); } g.at(.02, -.32, 0, 0, 0, -.12).set(0x3a7a30, 0).cyl(.025, .025, .34, 5); },
    flasche: g => { g.at(0, -.12, 0).set(0xef4a72, 7).ball(.2, .2, .2, 10, 8).at(0, .02, 0).set(0xf6c3cf, 5).cyl(.09, .065, .2, 8).at(0, .2, 0).set(0xf6c3cf, 5).cyl(.09, .09, .04, 8).at(0, .23, 0).set(0x9a6a3a, 0).cyl(.06, .05, .1, 7); },
    pollen: g => { g.at(0, -.08, 0).set(0xb9803a, 0).ball(.22, .2, .2, 10, 7).at(0, .09, 0).set(0x7a4a1e, 0).cyl(.1, .1, .05, 8).at(0, .13, 0).set(0xb9803a, 0).cyl(.07, .15, .1, 8); [[.1, .24, 0], [-.06, .27, .05], [0, .32, -.04]].forEach(p => g.at(...p).set(0xffd23a, 7).ball(.05)); },
    rinde: g => { g.at(0, 0, 0, Math.PI / 2).set(0x6a4028, 0).cyl(.27, .24, .08, 7).at(0, 0, .06, Math.PI / 2).set(0x9a6440, 0).cyl(.2, .17, .05, 7).at(0, 0, .11).set(0xd8b070, 5).ball(.08, .08, .05); for (const a of [.6, 2.1, 3.7, 5.2]) g.at(Math.cos(a) * .2, Math.sin(a) * .2, .09).set(0xd8b070, 5).ball(.03); },
    kelch: g => { g.at(0, -.28, 0).set(0xe0a030, 5).cyl(.16, .12, .05, 10).at(0, -.23, 0).set(0xe0a030, 5).cyl(.045, .045, .18, 7).at(0, -.06, 0).set(0xf3c04a, 5).cyl(.08, .2, .26, 10).at(0, .19, 0).set(0xd3203a, 7).cyl(.17, .17, .02, 10); for (const s of [-1, 1]) g.at(s * .2, .06, 0, 0, 0, s * .5).set(0xe0a030, 5).box(.04, .18, .04); },
    kette: g => { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.at(Math.cos(a) * .22, Math.sin(a) * .24, 0).set(i & 1 ? 0xffd23a : 0xe88a2a, 7).ball(i === 7 || i === 8 ? .075 : .055, undefined, undefined, 7, 5); } },
    stachel: g => { g.at(0, 0, 0).set(0x4a5a38, 5).ball(.17, .17, .17, 9, 7); for (let i = 0; i < 14; i++) { const y = 1 - (i + .5) / 7, r = Math.sqrt(1 - y * y), a = i * 2.4, x = Math.cos(a) * r, z = Math.sin(a) * r; g.at(x * .15, y * .15, z * .15, Math.acos(clamp(y, -1, 1)) * Math.cos(a - Math.PI / 2 + Math.PI), 0, -Math.acos(clamp(y, -1, 1)) * Math.cos(a)).set(0xe8dcc0, 5).cyl(.035, 0, .16, 5); } },
    samen: g => { for (const s of [-1, 1]) g.at(s * .12, -.03, 0, 0, 0, s * -.35).set(s < 0 ? 0xc5243f : 0xef7f86, 7).ball(.11, .19, .1, 8, 7).at(s * .07, .2, 0, 0, 0, s * -.6).set(0x6fae3a, 0).ball(.09, .035, .04, 6, 4); }
  }; for (const k in ITEMS) Models['it_' + k] = mk(I3[k]);
}
