/* Figuren als weiche Körperformen (SDF) -> Netz mit Knochengewichten, dazu Schwert und Pixel-Texturen */
'use strict';
/* Knochen: 0 Hüfte 1 Brust 2 Kopf 3-5 rechter Arm 6-8 linker Arm 9-11 rechtes Bein 12-14 linkes Bein 15 Nackenhaar */
const PARENT = [-1, 0, 1, 1, 3, 4, 1, 6, 7, 0, 9, 10, 0, 12, 13, 2];
const NB = 16, ARM_BIND = .72;
const HERO_OFF = [[0, .98, 0], [0, .14, 0], [0, .475, .005], [-.205, .34, -.01], [0, -.29, 0], [0, -.27, 0], [.205, .34, -.01], [0, -.29, 0], [0, -.27, 0], [-.095, -.04, 0], [0, -.44, 0], [0, -.42, 0], [.095, -.04, 0], [0, -.44, 0], [0, -.42, 0], [0, .1, -.08]];
const FOE_OFF = HERO_OFF.map(a => [...a]); FOE_OFF[3][0] = -.165; FOE_OFF[6][0] = .165; FOE_OFF[9][0] = -.072; FOE_OFF[12][0] = .072; FOE_OFF[2][1] = .5;

function bindPose(off) {
  const w = [];
  for (let b = 0; b < NB; b++) {
    const l = M4.trs(...off[b], 0, 0, b === 3 ? -ARM_BIND : b === 6 ? ARM_BIND : 0);
    w[b] = PARENT[b] < 0 ? l : M4.mul(w[PARENT[b]], l);
  }
  return { w, inv: w.map(m => M4.invRigid(m)) };
}

/* Grundformen: E = Ellipsoid, C = verjüngte Kapsel. Punkte im Knochenraum. */
const E = (b, c, r, col, k = .03, m = 0) => ({ b, e: 1, c, r, col: hex(col), k, m });
const C = (b, a, e, r1, r2, col, k = .025, m = 0) => ({ b, e: 0, a, d: [e[0] - a[0], e[1] - a[1], e[2] - a[2]], r1, r2, col: hex(col), k, m });
const mir = (b, f) => [f(b[0], -1), f(b[1], 1)];

function sdfMesh(prims, bind, h, out) {
  if (HD) h *= prims.length > 60 && h < .017 && h > .012 ? .55 : .62;
  // je Knochen gruppieren, Hüllkugeln und Rasterbereich bestimmen
  const bones = []; const lo = [9, 9, 9], hi = [-9, -9, -9];
  prims.forEach(p => {
    (bones[p.b] || (bones[p.b] = { b: p.b, inv: bind.inv[p.b], ps: [], r: 0 })).ps.push(p);
    if (!p.e) p.dd = p.d[0] ** 2 + p.d[1] ** 2 + p.d[2] ** 2 || 1e-9;
    const pts = p.e ? [[p.c, Math.max(...p.r)]] : [[p.a, p.r1], [[p.a[0] + p.d[0], p.a[1] + p.d[1], p.a[2] + p.d[2]], p.r2]];
    for (const [q, r] of pts) { bones[p.b].r = Math.max(bones[p.b].r, Math.hypot(...q) + r); const w = M4.pt(bind.w[p.b], ...q); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], w[i] - r - h * 2.5); hi[i] = Math.max(hi[i], w[i] + r + h * 2.5); } }
  });
  const BL = bones.filter(Boolean); const best = new Float32Array(NB); let bestP = null;
  function sdf(x, y, z, full) {
    let d = 9, bp = 9; if (full) best.fill(9);
    for (const B of BL) {
      const m = B.inv, px = m[0] * x + m[4] * y + m[8] * z + m[12], py = m[1] * x + m[5] * y + m[9] * z + m[13], pz = m[2] * x + m[6] * y + m[10] * z + m[14];
      const q = Math.sqrt(px * px + py * py + pz * pz) - B.r; if (q > d + .06) continue;
      for (const p of B.ps) {
        let e;
        if (p.e) { const a = (px - p.c[0]) / p.r[0], b = (py - p.c[1]) / p.r[1], c = (pz - p.c[2]) / p.r[2], k0 = Math.sqrt(a * a + b * b + c * c), aa = a / p.r[0], bb = b / p.r[1], cc = c / p.r[2]; e = k0 < 1e-5 ? -Math.min(...p.r) : k0 * (k0 - 1) / Math.sqrt(aa * aa + bb * bb + cc * cc); }
        else { const a = px - p.a[0], b = py - p.a[1], c = pz - p.a[2]; let t = (a * p.d[0] + b * p.d[1] + c * p.d[2]) / p.dd; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = a - p.d[0] * t, v = b - p.d[1] * t, w = c - p.d[2] * t; e = Math.sqrt(u * u + v * v + w * w) - (p.r1 + (p.r2 - p.r1) * t); }
        if (full) { if (e < best[B.b]) best[B.b] = e; if (e < bp) { bp = e; bestP = p; } }
        const k = p.k, g = k - Math.abs(d - e); d = Math.min(d, e) - (g > 0 ? g * g / (4 * k) : 0);
      }
    }
    return d;
  }
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz), S = 4;
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
    const c = sdf(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), far = Math.abs(c) > h * 5.5;
    for (let c2 = k; c2 < Math.min(k + S, nz); c2++) for (let b = j; b < Math.min(j + S, ny); b++) for (let a = i; a < Math.min(i + S, nx); a++)
      F[a + nx * (b + ny * c2)] = far ? c : sdf(lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h);
  }
  // Surface Nets
  const idx = new Int32Array(F.length).fill(-1), P = []; const o = out.p.length / 3;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const s = i + nx * (j + ny * k); let cx = 0, cy = 0, cz = 0, c = 0, neg = 0; const f = [];
    for (let q = 0; q < 8; q++) { f[q] = F[s + (q & 1) + (q >> 1 & 1) * nx + (q >> 2) * nx * ny]; if (f[q] < 0) neg++; }
    if (!neg || neg === 8) continue;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const A = f[a], B = f[a | b]; if (A < 0 !== B < 0) { const t = A / (A - B); cx += (a & 1) + (b === 1 ? t : 0); cy += (a >> 1 & 1) + (b === 2 ? t : 0); cz += (a >> 2) + (b === 4 ? t : 0); c++; } }
    idx[s] = P.length / 3; P.push(lo[0] + (i + cx / c) * h, lo[1] + (j + cy / c) * h, lo[2] + (k + cz / c) * h);
  }
  const e = h * .45;
  for (let i = 0; i < P.length; i += 3) {
    let x = P[i], y = P[i + 1], z = P[i + 2];
    let nX = sdf(x + e, y, z) - sdf(x - e, y, z), nY = sdf(x, y + e, z) - sdf(x, y - e, z), nZ = sdf(x, y, z + e) - sdf(x, y, z - e); const l = Math.hypot(nX, nY, nZ) || 1; nX /= l; nY /= l; nZ /= l;
    const d0 = sdf(x, y, z, true); x -= nX * d0; y -= nY * d0; z -= nZ * d0;
    const w = []; let dm = 9; for (let b = 0; b < NB; b++) dm = Math.min(dm, best[b]);
    for (let b = 0; b < NB; b++) if (best[b] < 9) { const q = Math.exp(-(best[b] - dm) / .016); if (q > .02) w.push([b, q]); }
    w.sort((a, b) => b[1] - a[1]); w.length = Math.min(4, w.length); const sum = w.reduce((a, b) => a + b[1], 0);
    for (let q = 0; q < 4; q++) { out.bi.push(w[q] ? w[q][0] : 0); out.bw.push(w[q] ? w[q][1] / sum : 0); }
    const pr = bestP, a1 = sdf(x + nX * .018, y + nY * .018, z + nZ * .018) / .018, a2 = sdf(x + nX * .06, y + nY * .06, z + nZ * .06) / .06;
    const ao = clamp(clamp(a1, 0, 1) ** 1.6 * .6 + clamp(a2, 0, 1) * .4, .25, 1);
    out.p.push(x, y, z); out.n.push(nX, nY, nZ); out.c.push(...pr.col, ao); out.m.push(pr.m);
  }
  const Q = (a, b, c, d, fl) => { a = idx[a] + o; b = idx[b] + o; c = idx[c] + o; d = idx[d] + o; fl ? out.i.push(a, c, b, a, d, c) : out.i.push(a, b, c, a, c, d); };
  const X = 1, Y = nx, Z = nx * ny;
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = i + nx * (j + ny * k), a = F[s] < 0;
    if (a !== F[s + X] < 0) Q(s, s - Y, s - Y - Z, s - Z, a);
    if (a !== F[s + Y] < 0) Q(s, s - Z, s - Z - X, s - X, a);
    if (a !== F[s + Z] < 0) Q(s, s - X, s - X - Y, s - Y, a);
  }
}

const SKIN = 0xe0a27c, SKIN2 = 0xd8956f, SKIN3 = 0xc97f63;
function heroFein() { // Körper für den klaren Stil: weiche Übergänge, Finger, Zehen, Nase, Kiefer
  const p = [], S = SKIN, A = (b, f) => p.push(...mir(b, f));
  p.push(E(0, [0, -.02, 0], [.15, .115, .112], S, .03, 1), E(0, [0, .1, .0], [.130, .13, .098], S, .05, 0)); A([0, 0], (b, s) => E(b, [s * .068, -.075, -.062], [.083, .09, .08], S, .025, 1));
  p.push(E(1, [0, .06, 0], [.126, .16, .096], S, .05), E(1, [0, .245, -.008], [.178, .165, .116], S, .05));
  A([1, 1], (b, s) => E(b, [s * .083, .292, .078], [.098, .062, .040], S, .016)); A([1, 1], (b, s) => E(b, [s * .125, .318, .055], [.07, .05, .042], S, .03)); // Brust
  A([1, 1], (b, s) => E(b, [s * .140, .2, -.035], [.058, .15, .076], S, .04)); A([1, 1], (b, s) => E(b, [s * .085, .25, -.086], [.075, .1, .040], S, .026)); A([1, 1], (b, s) => E(b, [s * .034, .04, -.088], [.027, .16, .030], S, .02)); // Rücken
  A([1, 1], (b, s) => C(b, [s * .15, .365, -.03], [s * .04, .44, -.02], .05, .05, S, .035)); A([1, 1], (b, s) => C(b, [s * .035, .378, .050], [s * .150, .395, .012], .014, .013, S, .026)); // Kapuzenmuskel, Schlüsselbein
  for (const [y, r] of [[.134, .029], [.074, .029], [.014, .030]]) A([1, 1], (b, s) => E(b, [s * .033, y, .0805], [.0315, r, .0215], S, .0075)); A([1, 1], (b, s) => E(b, [s * .034, -.05, .080], [.030, .042, .018], S, .012)); // Bauch
  A([1, 1], (b, s) => E(b, [s * .092, .03, .046], [.034, .10, .044], S, .022)); for (const i of [0, 1, 2]) A([1, 1], (b, s) => E(b, [s * (.118 - i * .004), .165 - i * .036, .052 - i * .003], [.026, .015, .018], S, .022)); // Flanken, Sägemuskel
  p.push(C(1, [0, .36, -.01], [0, .5, .0], .062, .056, S, .03)); A([1, 1], (b, s) => C(b, [s * .018, .375, .052], [s * .046, .50, -.012], .012, .014, S, .02)); A([1, 1], (b, s) => E(b, [s * .098, .262, .1155], [.010, .009, .0055], 0xb5654f, .003));
  // Kopf
  p.push(E(2, [0, .145, -.008], [.09, .112, .105], S, .02, -1), E(2, [0, .062, .028], [.062, .060, .062], S, .045, -1), E(2, [0, .024, .066], [.030, .020, .026], S, .022, -1)); A([2, 2], (b, s) => C(b, [s * .070, .085, .004], [s * .034, .028, .052], .018, .017, S, .03, -1)); A([2, 2], (b, s) => E(b, [s * .055, .108, .066], [.026, .017, .020], S, .024, -1));
  p.push(C(2, [0, .152, .095], [0, .106, .117], .0085, .0125, S, .014, -1)); A([2, 2], (b, s) => E(b, [s * .011, .099, .108], [.0085, .0075, .011], S, .006, -1)); p.push(E(2, [0, .070, .087], [.026, .013, .012], S, .014, -1));
  A([2, 2], (b, s) => E(b, [s * .092, .115, -.008], [.013, .032, .021], SKIN2, .008)); A([2, 2], (b, s) => E(b, [s * .101, .117, .001], [.007, .020, .011], SKIN3, .003)); A([2, 2], (b, s) => E(b, [s * .034, .166, .090], [.031, .011, .014], S, .013, -1));
  // Arme
  A([3, 6], (b, s) => E(b, [s * .012, -.03, 0], [.081, .1, .082], S, .026)); A([3, 6], b => C(b, [0, -.02, 0], [0, -.29, 0], .050, .042, S, .03)); A([3, 6], b => E(b, [0, -.17, .029], [.048, .088, .043], S, .013)); A([3, 6], (b, s) => E(b, [s * .012, -.145, -.030], [.045, .098, .040], S, .015));
  A([4, 7], b => C(b, [0, 0, 0], [0, -.25, 0], .045, .029, S, .025)); A([4, 7], (b, s) => E(b, [s * .015, -.072, .008], [.042, .095, .044], S, .016)); A([4, 7], (b, s) => E(b, [-s * .012, -.085, -.014], [.032, .09, .034], S, .016));
  A([5, 8], (b, s) => E(b, [s * .003, -.045, .002], [.025, .046, .042], SKIN2, .022)); // Hände: rechts Faust um den Griff, links locker
  for (const [i, z] of [-.031, -.0105, .0105, .031].entries()) { const l = [.88, 1, .97, .84][i]; let q = [[-.016, -.078, z], [.012, -.094, z], [.032, -.072, z], [.026, -.044, z]]; for (let k = 0; k < 3; k++) p.push(C(5, q[k], q[k + 1], .0135, .0125, SKIN2, k ? .006 : .010)); q = [[.004, -.078, z], [.004, -.078 - .038 * l, z * 1.12], [-.006, -.078 - .068 * l, z * 1.15], [-.020, -.078 - .090 * l, z * 1.12]]; for (let k = 0; k < 3; k++) p.push(C(8, q[k], q[k + 1], .0132 - k * .0006, .0124 - k * .001, SKIN2, k ? .006 : .010)); }
  p.push(C(5, [.012, -.024, .034], [.030, -.054, .046], .0155, .0135, SKIN2, .012), C(5, [.030, -.054, .046], [.030, -.082, .030], .0135, .012, SKIN2, .006), C(8, [-.010, -.024, .034], [-.018, -.060, .054], .0155, .0135, SKIN2, .012), C(8, [-.018, -.060, .054], [-.022, -.090, .058], .0132, .011, SKIN2, .006));
  // Beine
  A([9, 12], b => C(b, [0, 0, 0], [0, -.42, 0], .09, .055, S, .012, 1)); A([9, 12], b => C(b, [0, .0, 0], [0, -.155, .004], .107, .103, 0xffffff, .012, 1)); A([9, 12], b => E(b, [0, -.24, .034], [.064, .13, .050], S, .018, 1)); A([9, 12], (b, s) => E(b, [-s * .030, -.352, .028], [.031, .052, .034], S, .016, 1)); A([9, 12], (b, s) => E(b, [s * .034, -.318, .024], [.030, .068, .034], S, .016, 1)); A([9, 12], b => E(b, [0, -.26, -.036], [.058, .14, .044], S, .018, 1));
  A([10, 13], b => E(b, [0, .004, .022], [.036, .042, .036], S, .02)); A([10, 13], b => C(b, [0, 0, 0], [0, -.4, 0], .049, .031, S, .02)); A([10, 13], (b, s) => E(b, [s * .020, -.115, -.030], [.036, .095, .042], S, .018)); A([10, 13], (b, s) => E(b, [-s * .018, -.125, -.028], [.034, .11, .042], S, .018)); A([10, 13], b => C(b, [0, -.05, .034], [0, -.32, .020], .016, .012, S, .024)); A([10, 13], (b, s) => E(b, [s * .034, -.395, -.004], [.012, .016, .015], S, .012));
  A([11, 14], b => C(b, [0, -.032, -.030], [0, -.044, .085], .036, .034, SKIN2, .02)); A([11, 14], (b, s) => E(b, [0, -.055, .112], [.044, .021, .035], SKIN2, .02)); for (let i = 0; i < 5; i++) A([11, 14], (b, s) => C(b, [s * (-.027 + i * .0148), -.060, .130], [s * (-.029 + i * .0162), -.066, (i ? .166 - i * .0062 : .172)], i ? .0098 : .0145, i ? .0090 : .0140, SKIN2, .004));
  p.push(E(0, [0, -.075, .075], [.06, .075, .05], 0xffffff, .03, 1)); return p;
}
function heroPrims() {
  if (HD) return heroFein(); const p = [];
  // Rumpf
  p.push(E(0, [0, -.02, 0], [.15, .115, .112], SKIN, .03, 1), E(0, [0, .1, .0], [.133, .13, .1], SKIN, .05, 0));
  p.push(...mir([0, 0], (b, s) => E(b, [s * .068, -.075, -.062], [.083, .09, .08], SKIN, .025, 1)));
  p.push(E(1, [0, .06, 0], [.128, .16, .098], SKIN, .05), E(1, [0, .245, -.008], [.182, .165, .118], SKIN, .05));
  p.push(...mir([1, 1], (b, s) => E(b, [s * .088, .29, .083], [.1, .066, .04], SKIN, .01)));       // Brustmuskeln
  p.push(...mir([1, 1], (b, s) => E(b, [s * .142, .2, -.035], [.062, .15, .08], SKIN, .025)));         // Latissimus
  p.push(...mir([1, 1], (b, s) => E(b, [s * .085, .25, -.092], [.075, .1, .042], SKIN, .014)));       // Schulterblätter
  p.push(...mir([1, 1], (b, s) => E(b, [s * .034, .04, -.092], [.026, .16, .032], SKIN, .012)));      // Rückenstrecker
  p.push(...mir([1, 1], (b, s) => C(b, [s * .15, .365, -.03], [s * .04, .44, -.02], .05, .05, SKIN, .035)));
  for (const y of [.125, .058, -.008]) p.push(...mir([1, 1], (b, s) => E(b, [s * .036, y, .088], [.034, .031, .024], SKIN, .004)));
  p.push(...mir([1, 1], (b, s) => E(b, [s * .094, .04, .05], [.032, .09, .042], SKIN, .014)));
  p.push(C(1, [0, .36, -.01], [0, .5, .0], .064, .058, SKIN, .03), E(1, [0, .3, .1], [.004, .004, .004], SKIN3, .004));
  p.push(...mir([1, 1], (b, s) => E(b, [s * .1, .262, .121], [.01, .009, .006], 0xb5654f, .003)));
  // Kopf
  p.push(E(2, [0, .145, -.008], [.09, .112, .105], SKIN, .02, -1), E(2, [0, .062, .03], [.064, .062, .064], SKIN, .045, -1), E(2, [0, .028, .068], [.03, .022, .026], SKIN, .02, -1));
  p.push(C(2, [0, .135, .098], [0, .098, .118], .01, .017, SKIN, .014, -1), ...mir([2, 2], (b, s) => E(b, [s * .092, .115, -.008], [.014, .032, .021], SKIN2, .008)));
  p.push(...mir([2, 2], (b, s) => E(b, [s * .034, .165, .092], [.03, .011, .014], SKIN, .012, -1)));
  // Arme
  p.push(...mir([3, 6], (b, s) => E(b, [s * .012, -.03, 0], [.082, .1, .083], SKIN, .022)));
  p.push(...mir([3, 6], (b) => C(b, [0, -.02, 0], [0, -.29, 0], .052, .043, SKIN, .03)));
  p.push(...mir([3, 6], (b) => E(b, [0, -.17, .03], [.05, .092, .044], SKIN, .012)), ...mir([3, 6], (b, s) => E(b, [s * .01, -.16, -.03], [.048, .105, .042], SKIN, .012)));
  p.push(...mir([4, 7], (b) => C(b, [0, 0, 0], [0, -.25, 0], .046, .032, SKIN, .025)), ...mir([4, 7], (b, s) => E(b, [s * .014, -.075, .006], [.045, .095, .047], SKIN, .014)));
  p.push(...mir([5, 8], (b) => E(b, [0, -.045, .005], [.038, .05, .046], SKIN2, .02)), ...mir([5, 8], (b, s) => C(b, [-s * .02, -.03, .03], [-s * .012, -.07, .046], .015, .013, SKIN2, .008)));
  // Beine
  p.push(...mir([9, 12], (b) => C(b, [0, 0, 0], [0, -.42, 0], .09, .057, SKIN, .012, 1)));
  p.push(...mir([9, 12], (b) => C(b, [0, .0, 0], [0, -.155, .004], .107, .103, 0xffffff, .012, 1)));      // Stoff der Unterhose
  p.push(...mir([9, 12], (b) => E(b, [0, -.24, .036], [.066, .13, .052], SKIN, .014, 1)), ...mir([9, 12], (b, s) => E(b, [-s * .03, -.355, .03], [.034, .055, .036], SKIN, .012, 1)), ...mir([9, 12], (b, s) => E(b, [s * .034, -.32, .026], [.032, .07, .036], SKIN, .012, 1)));
  p.push(...mir([9, 12], (b) => E(b, [0, -.26, -.036], [.06, .14, .045], SKIN, .014, 1)));
  p.push(...mir([10, 13], (b) => E(b, [0, 0, .016], [.046, .05, .046], SKIN, .015)), ...mir([10, 13], (b) => C(b, [0, 0, 0], [0, -.4, 0], .05, .033, SKIN, .02)));
  p.push(...mir([10, 13], (b, s) => E(b, [s * .012, -.125, -.03], [.05, .11, .05], SKIN, .014)));
  p.push(...mir([11, 14], (b) => C(b, [0, -.035, -.025], [0, -.045, .1], .038, .036, SKIN2, .02)), ...mir([11, 14], (b) => E(b, [0, -.055, .135], [.042, .022, .045], SKIN2, .02)));
  p.push(E(0, [0, -.075, .075], [.06, .075, .05], 0xffffff, .03, 1));
  return p;
}
function mullet() {
  const p = [], T = [0xdcb04c, 0xc08c32, 0xecd07c, 0x96682a, 0xe2bc58], R = seeded(5), k = .007;
  p.push(E(2, [0, .172, -.024], [.099, .1, .106], 0xc9963a, .02), E(2, [0, .1, -.062], [.086, .1, .062], 0xb98435, .02));
  // Pony und Oberkopf, zur Seite geworfen
  for (let i = 0; i < 9; i++) { const x = -.075 + i * .019; p.push(C(2, [x * .55 - .01, .272 - Math.abs(x) * .35, -.0], [x * 1.12 + .02, .212 - Math.abs(x + .02) * .22 - (i % 3) * .008, .098 - Math.abs(x) * .42], .024, .009, T[i % 5], k)); }
  for (let i = 0; i < 7; i++) { const x = -.06 + i * .02; p.push(C(2, [x, .268 - Math.abs(x) * .3, .02], [x * 1.25, .245 - Math.abs(x) * .5, -.105], .023, .02, T[(i + 2) % 5], k)); }
  // Seiten kurz
  p.push(...mir([2, 2], (b, s) => C(b, [s * .088, .2, .035], [s * .1, .135, .03], .02, .008, T[1], k)), ...mir([2, 2], (b, s) => C(b, [s * .09, .2, -.01], [s * .102, .13, -.035], .022, .013, T[3], k)));
  // Fukuhila: hinten lang bis auf die Schultern
  for (let l = 0; l < 2; l++) for (let i = 0; i < 8 - l; i++) {
    const n = 7 - l, a = (i / n - .5) * (l ? 1.5 : 2.15), x = Math.sin(a), z = -Math.cos(a), len = -.165 - R() * .06 - (l ? .045 : 0), fl = 1 + (l ? .1 : .28);
    const mid = [x * .092, -.02, z * .082 + .062], end = [x * .098 * fl + (R() - .5) * .02, len + Math.abs(a) * .06, z * .1 * fl + .045 - (l ? .02 : 0)];
    p.push(C(15, [x * .08, .09, z * .055 + .05], mid, .027, .026, T[(i * 2 + l) % 5], k), C(15, mid, end, .026, .008, T[(i * 2 + l) % 5], k));
  }
  return p;
}
function glasses(g, bind) {
  const K = 0x0b0a10, y = .138, z = .117; const q = new Geo(); q.mat = 0; q.set(K);
  const W = bind.w[2]; const put = (x, yy, zz, w, h, d, ry = 0) => { q.at(W[12] + x, W[13] + yy, W[14] + zz, 0, ry, 0).box(w, h, d); };
  for (const s of [-1, 1]) { const x = s * .037; put(x, y + .025, z, .07, .013, .012); put(x, y - .024, z, .062, .009, .012); put(x - .031, y, z, .01, .05, .012); put(x + .031, y, z, .01, .05, .012); put(s * .078, y + .02, z - .054, .009, .013, .12, s * .13); }
  put(0, y + .01, z + .002, .016, .009, .012);
  // Lichtkante auf den Gläsern
  q.set(0xbfd4e8, 7); for (const s of [-1, 1]) put(s * .037 - .014, y + .012, z + .002, .008, .008, .006);
  g.append(q, 2);
}

function foePrims(kind) {
  const PALE = 0xcdbcb0, PAL2 = 0xb7a398, br = kind === 0;
  const top = br ? 0x3d5a4c : 0xb9a98c, top2 = br ? 0x2f473d : 0x9c8b70, leg = br ? 0x4a4450 : 0x37344a, shoe = 0x1d1920, in1 = br ? 0xa59a8c : 0x37344a;
  const p = [];
  p.push(E(0, [0, -.01, 0], [.112, .1, .085], leg, .03), E(0, [0, .09, 0], [.1, .11, .075], top, .02));
  p.push(C(1, [0, -.02, 0], [0, .16, 0], .088, .1, top, .04), E(1, [0, .22, 0], [.142, .15, .09], top, .05), C(1, [-.11, .35, -.01], [.11, .35, -.01], .05, .05, top, .04));
  p.push(C(1, [0, .36, 0], [0, .52, .012], .043, .04, PALE, .02));
  if (br) { // Jacke, offen, mit Kapuze
    p.push(...mir([1, 1], (b, s) => C(b, [s * .055, .34, .07], [s * .075, -.1, .085], .032, .042, top2, .012)), E(1, [0, .16, .082], [.035, .19, .022], in1, .006));
    p.push(E(1, [0, .38, -.075], [.1, .06, .06], top2, .02), C(1, [-.07, .42, .0], [.07, .42, .0], .03, .03, top2, .02), ...mir([0, 0], (b, s) => C(b, [s * .09, .06, 0], [s * .1, -.07, .0], .06, .065, top2, .02)));
  } else { // Hemd mit Hosenträgern
    p.push(...mir([1, 1], (b, s) => C(b, [s * .06, .37, .06], [s * .055, -.02, .09], .012, .012, in1, .003)), ...mir([1, 1], (b, s) => C(b, [s * .06, .37, -.06], [s * .02, .0, -.09], .012, .012, in1, .003)));
    p.push(...mir([1, 1], (b, s) => C(b, [s * .05, .4, .03], [s * .012, .37, .072], .02, .015, 0xd6c9ad, .008)), E(0, [0, .035, 0], [.112, .025, .09], 0x1d1920, .006));
  }
  // schmaler, langer Kopf
  p.push(E(2, [0, .145, -.008], [.079, .115, .096], PALE, .02, -1), E(2, [0, .05, .03], [.05, .068, .056], PALE, .05, -1), E(2, [0, .008, .062], [.024, .024, .024], PALE, .02, -1), C(2, [0, .13, .088], [0, .09, .106], .009, .013, PALE, .014, -1));
  p.push(...mir([2, 2], (b, s) => E(b, [s * .08, .11, -.008], [.012, .03, .019], PAL2, .008)));
  // dünne lange Arme, Spinnenfinger
  p.push(...mir([3, 6], b => C(b, [0, -.01, 0], [0, -.29, 0], .05, .037, top, .025)), ...mir([4, 7], b => C(b, [0, 0, 0], [0, -.19, 0], .037, .034, top, .02)), ...mir([4, 7], b => C(b, [0, -.18, 0], [0, -.27, 0], .021, .018, PALE, .005)));
  p.push(...mir([5, 8], b => E(b, [0, -.04, 0], [.024, .045, .032], PALE, .012)));
  for (const [z, l] of [[-.024, .15], [-.008, .175], [.009, .17], [.025, .14]]) p.push(...mir([5, 8], (b, s) => C(b, [0, -.07, z], [-s * .022, -l, z * 1.7], .0165, .0125, PAL2, .003)));
  p.push(...mir([5, 8], (b, s) => C(b, [0, -.03, .03], [-s * .02, -.09, .055], .012, .008, PAL2, .003)));
  // Beine
  p.push(...mir([9, 12], b => C(b, [0, 0, 0], [0, -.44, 0], .066, .046, leg, .015)), ...mir([10, 13], b => C(b, [0, 0, 0], [0, -.38, 0], .048, .042, leg, .02)));
  p.push(...mir([11, 14], b => C(b, [0, -.035, -.03], [0, -.045, .13], .04, .034, shoe, .01)));
  return p;
}
function foeHair(kind) {
  const p = [], R = seeded(kind + 11), k = .007;
  if (kind === 0) { // braun: dicht, verwuschelt
    const T = [0x4b2c1a, 0x5f3a21, 0x774a2a, 0x3b2114]; p.push(E(2, [0, .175, -.02], [.092, .098, .102], T[0], .015));
    for (let i = 0; i < 30; i++) { const a = R() * TAU, e = .25 + R() * 1.1, x = Math.cos(a) * Math.cos(e), z = Math.sin(a) * Math.cos(e), y = Math.sin(e); if (z > .5 && y < .55) continue; const q = [x * .082, .175 + y * .085, z * .092 - .015]; p.push(C(2, q, [q[0] * 1.3 + (R() - .5) * .03, q[1] + .012 + (R() - .3) * .022, q[2] * 1.28 + .012], .026, .01, T[i % 4], k)); }
    for (let i = 0; i < 5; i++) p.push(C(2, [-.05 + i * .025, .255, .05], [-.062 + i * .031, .205 - (i % 2) * .014, .096], .022, .008, T[(i + 1) % 4], k));
  } else { // blond: Mittelscheitel, Vorhangsträhnen
    const T = [0xd9b45e, 0xe9cc7c, 0xbf9444, 0xf2dda0]; p.push(E(2, [0, .172, -.022], [.09, .098, .102], T[2], .015), E(2, [0, .1, -.055], [.08, .08, .055], T[2], .02));
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = .065 - i * .03; p.push(C(2, [s * .006, .27 - Math.abs(z) * .15, z], [s * .076, .235, z * 1.1], .022, .021, T[i % 4], k), C(2, [s * .076, .235, z * 1.1], [s * (.1 - (i === 0 ? .012 : 0)), .12 + (i % 2) * .02, z * 1.2 - .004], .021, .008, T[(i + 1) % 4], k)); }
  }
  return p;
}
function buildHero() { const bind = bindPose(HERO_OFF), g = new Geo(); g.bi = []; g.bw = []; sdfMesh(heroPrims(), bind, .0165, g); const h0 = g.p.length / 3; sdfMesh(mullet(), bind, .0105, g); const h1 = g.p.length / 3; glasses(g, bind); return { g, hair: [h0, h1], bind, off: HERO_OFF, fbox: [0, bind.w[2][13] + .125, .078, .11] }; }
function buildFoe(kind) { const bind = bindPose(FOE_OFF), g = new Geo(); g.bi = []; g.bw = []; sdfMesh(foePrims(kind), bind, .021, g); sdfMesh(foeHair(kind), bind, .015, g); return { g, bind, off: FOE_OFF, fbox: [0, bind.w[2][13] + .115, .07, .12] }; }

/* ---------- Skelett zur Laufzeit ----------
   Pose-Vektor: h3 c3 hd3 ar3 er1 wr3 al3 el1 wl3 tr3 kr1 fr1 tl3 kl1 fl1 pos3 sr1 yaw1 */
const PO = { h: 0, c: 3, hd: 6, ar: 9, er: 12, wr: 13, al: 16, el: 19, wl: 20, tr: 23, kr: 26, fr: 27, tl: 28, kl: 31, fl: 32, pos: 33, sr: 36, yaw: 37 }, PN = 38;
const REST = { ar: [0, 0, -.18], al: [0, 0, .18], tr: [0, 0, -.05], tl: [0, 0, .05] };
function mk(o, base) {
  const v = base ? new Float32Array(base) : new Float32Array(PN); if (!base) for (const k in REST) v.set(REST[k], PO[k]);
  for (const k in o) if (k !== 'se') { if (typeof o[k] === 'number') v[PO[k]] = o[k]; else v.set(o[k], PO[k]); }
  if (o.se !== undefined) v[PO.wr] = -(v[PO.ar] + v[PO.er] + v[PO.c] + v[PO.h]) - o.se; // Schwertneigung über dem Horizont
  return v;
}
const mix = (a, b, t, o = new Float32Array(PN)) => { for (let i = 0; i < PN; i++) o[i] = a[i] + (b[i] - a[i]) * t; return o; };
class Rig {
  constructor(model, L = {}) {
    this.m = model; this.L = Object.assign({ arm: 1, leg: 1, torso: 1, head: 1, thin: 1 }, L); this.B = new Float32Array(192);
    this.w = Array.from({ length: NB }, () => new Float32Array(16)); this.l = new Float32Array(16); this.t = new Float32Array(16); this.hair = [0, 0];
  }
  solve(p, x, y, z, yaw, sc) {
    const L = this.L, off = this.m.off, w = this.w, root = M4.trs(x + (Math.sin(yaw) * p[35] + Math.cos(yaw) * p[33]) * sc, y + p[34] * sc, z + (Math.cos(yaw) * p[35] - Math.sin(yaw) * p[33]) * sc, 0, yaw + p[37], 0, sc);
    const R = (b, i, one) => { const o = off[b]; let ox = o[0], oy = o[1], oz = o[2]; const pa = PARENT[b];
      if (b === 0) oy = off[0][1] + (L.leg - 1) * .9; else if (pa === 1) { oy *= L.torso; ox *= L.torso > 1.05 ? 1.08 : 1; } else if (pa === 3 || pa === 4 || pa === 6 || pa === 7) oy *= L.arm; else if (pa >= 9 && pa !== 2) oy *= L.leg;
      M4.trs(ox, oy, oz, i < 0 ? 0 : p[i], i < 0 || one ? 0 : p[i + 1], i < 0 || one ? 0 : p[i + 2], 1, 1, 1, this.l); M4.mul(b ? w[pa] : root, this.l, w[b]); };
    R(0, 0); R(1, 3); R(2, 6); R(3, 9); R(4, 12, 1); R(5, 13); R(6, 16); R(7, 19, 1); R(8, 20); R(9, 23); R(10, 26, 1); R(11, 27, 1); R(12, 28); R(13, 31, 1); R(14, 32, 1);
    M4.trs(...off[15], this.hair[0], 0, this.hair[1], 1, 1, 1, this.l); M4.mul(w[2], this.l, w[15]);
    for (let b = 0; b < NB; b++) {
      let sy = 1, sx = L.thin; if (b === 1) { sy = L.torso; sx = 1; } else if (b === 0 || b === 5 || b === 8 || b === 11 || b === 14) sx = 1; else if (b === 2 || b === 15) sx = sy = L.head; else if (b < 9) sy = L.arm; else sy = L.leg;
      const m = w[b], S = this.t; for (let i = 0; i < 4; i++) { S[i] = m[i] * sx; S[4 + i] = m[4 + i] * sy; S[8 + i] = m[8 + i] * sx; S[12 + i] = m[12 + i]; }
      const q = M4.mul(S, this.m.bind.inv[b], this.l); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) this.B[b * 12 + r * 4 + c] = q[c * 4 + r];
    }
  }
  swordMat(p, sc) { const m = M4.mul(this.w[5], M4.trs(0, -.05, .012, 0, 0, p[36], sc)); return m; }
}

/* ---------- Das Schwert (nach den Fotos) ---------- */
let SWC = [0x5f0a1b, 0x741226, 0x6d0d20, 0x74101f];
const SW = { base: .1, tip: 1.3 };
function lilyWire(g, scale, R, stamen = 6) { // Blüte aus Biegeplüsch, Achse = lokales +Y
  const T0 = g.T;
  const RED = SWC[0], R2 = SWC[1];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + R() * .3, el = .28 + R() * .3, len = .115 * scale * (.9 + R() * .25), w = .0155 * scale, c = Math.cos(a), s = Math.sin(a);
    const P = (t, side) => { const y = Math.sin(el) * len * t - .035 * scale * t * t * t; const r = Math.cos(el) * len * t; return [c * r - s * side, y + .006, s * r + c * side]; };
    g.set(i % 2 ? RED : R2, 6);
    g.tube([P(.05, w * .3), P(.35, w), P(.75, w * 1.05), P(.96, w * .65), P(1.04, 0), P(.96, -w * .65), P(.75, -w * 1.05), P(.35, -w), P(.05, -w * .3)], .0105 * scale, 5);
    g.tube([P(.1, 0), P(.5, 0), P(.93, 0)], .009 * scale, 4);
  }
  for (let i = 0; i < stamen; i++) {
    const a = i / stamen * TAU + R() * .7, sp = .35 + R() * .55, len = (.17 + R() * .06) * scale, c = Math.cos(a), s = Math.sin(a);
    const P = t => { const r = Math.sin(sp * (.5 + t * .6)) * len * t, y = Math.cos(sp * (.5 + t * .6)) * len * t; return [c * r, y, s * r]; };
    g.set(0x2a1218, 0).tube([P(0), P(.33), P(.66), P(1)], .0032 * scale, 3);
    const e = P(1), d = P(.8), k = 1.0; g.set(SWC[2], 6).tube([e, [e[0] + (e[0] - d[0]) * k + c * .008, e[1] + (e[1] - d[1]) * k, e[2] + (e[2] - d[2]) * k + s * .008]], .0095 * scale, 5);
    g.tube([e, e.map((v, j) => v + (e[j] - d[j]) * .02)], .009 * scale, 5);
  }
  g.T = T0;
}
function buildSword() {
  const g = new Geo(), R = seeded(21), K = 0x0d0c12, U = (SW.tip - SW.base) / 1325, Z = h => SW.base + h * U;
  // Klinge: gerader Rücken links, schräge Spitze rechts
  const st = [[0, -.041, .041], [300, -.04, .041], [700, -.039, .039], [1150, -.037, .036], [1225, -.036, .035], [1262, -.036, .024], [1290, -.036, .006], [1312, -.034, -.012], [1325, -.03, -.018]];
  g.set(K, 5); const rows = st.map(([h, a, b]) => { const z = Z(h), m = (a + b) / 2, t = .017; return [[a, 0, -1, 0], [a * .75 + m * .25, t, -.3, 1], [b * .75 + m * .25, t, .3, 1], [b, 0, 1, 0], [b * .75 + m * .25, -t, .3, -1], [a * .75 + m * .25, -t, -.3, -1], [a, 0, -1, 0]].map(q => g.v(q[0], q[1], z, q[2], q[3], 0)); });
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < 6; k++) g.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
  const e = rows[rows.length - 1]; for (let k = 1; k < 5; k++) g.i.push(e[0], e[k], e[k + 1]);
  // Parierstange und Griff
  g.at(0, 0, SW.base).box(.52, .046, .05); g.at(0, 0, SW.base - .175, 0, 0, 0).box(.062, .05, .33); g.at();
  // Ranke mit exakt nachgezeichnetem Verlauf
  const pt = (x, h, y) => [x * U * 1.02, y, Z(h)], d = .024;
  const V = [pt(43, 150, d), pt(105, 240, .012), pt(133, 340, 0), pt(125, 390, 0), pt(82, 460, 0), pt(52, 520, .012), pt(48, 560, .03), pt(5, 572, .034), pt(-32, 620, .03), pt(-58, 710, .012), pt(-78, 795, 0), pt(-53, 870, .012), pt(-22, 920, d), pt(30, 960, d), pt(46, 985, .004), pt(12, 1000, -.026), pt(-40, 1008, 0), pt(-24, 1040, d), pt(8, 1056, d), pt(-5, 1080, d), pt(-16, 1096, .018)];
  const cr = []; for (let i = 0; i < V.length - 1; i++) for (let k = 0; k < 3; k++) { const t = k / 3, a = V[Math.max(0, i - 1)], b = V[i], c = V[i + 1], q = V[Math.min(V.length - 1, i + 2)]; cr.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - q[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + q[j]) * t * t * t))); } cr.push(V[V.length - 1]);
  g.set(SWC[3], 6).tube(cr, .0095, 5);
  // kleine Blüte an der Klinge, großes Büschel an der Parierstange (beidseitig)
  g.at(48 * U, .03, Z(560), .1, 0, -.5); lilyWire(g, .55, R, 2);
  for (const s of [1, -1]) for (const [x, z, tx, tz, sc] of [[-.085, .0, .1, .5, 1.06], [.09, .012, -.05, -.5, 1.08], [.0, -.035, -.45, 0, 1.12], [.012, .06, .5, -.1, .95]]) { g.at(x, s * .026, SW.base + z, s > 0 ? tx : Math.PI - tx, 0, tz * s); lilyWire(g, sc, R, 6); }
  g.at(); return g;
}

/* ---------- Pixel-Texturen ---------- */
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function avocado(ctx, cx, cy, rot, v, s = 1, img = 0) {
  const col = { rind: '#1f4a2c', dark: '#3f8a2a', skin: '#6dbb33', lite: '#9ad84a', flesh: '#e3f39a', in: '#f6fbc8', pit: '#8c4725', pit2: '#b8683a', hole: '#2f5b2a', k: '#17201a' };
  const c = Math.cos(rot), q = Math.sin(rot);
  for (let y = -16; y <= 16; y++) for (let x = -14; x <= 14; x++) {
    const u = (c * x + q * y) / s, w = (-q * x + c * y) / s;
    const f = (g) => { const t = clamp((w + 12) / 24, 0, 1), r = 5.2 + 4.3 * t * t * (3 - 2 * t); return Math.hypot(u / (r - g), w < 0 ? (w) / (12.5 - g) : w / (11 - g)); };
    if (f(0) > 1) continue; let k = 'rind';
    if (f(1) <= 1) k = u < -4 ? 'dark' : 'skin'; if (f(2) <= 1 && u > -5) k = 'lite'; if (f(3) <= 1) k = 'flesh'; if (f(5) <= 1 && u > 0) k = 'in';
    const pr = Math.hypot(u, w - 4.2); if (pr < 4.4) k = v === 2 ? 'hole' : pr < 4.2 && u < -.8 && w < 3.4 ? 'pit2' : 'pit';
    if (v === 1) { if (w > -6.3 && w < -2.4 && Math.abs(Math.abs(u) - 2.8) < 2.3 || w > -6.3 && w < -4.8 && Math.abs(u) < 5) k = 'k'; }
    else if (v === 2) { const a = Math.abs(Math.abs(u) - 2.7), b = Math.abs(w + 4.4); if (Math.abs(a - b) < .75 && a < 1.9) k = 'k'; }
    else { if (Math.abs(Math.abs(u) - 2.8) < .9 && Math.abs(w + 4.4) < 1) k = 'k'; if (Math.abs(u) < 1.6 && Math.abs(w + 1.8) < .55) k = 'k'; }
    ctx.fillStyle = col[k]; ctx.fillRect(((cx + x) % img + img) % img | 0, ((cy + y) % img + img) % img | 0, 1, 1);
  }
}
function stamp(ctx, cx, cy, rot, s, img, f) { const c = Math.cos(rot), q = Math.sin(rot); for (let y = -16; y <= 16; y++) for (let x = -16; x <= 16; x++) { const k = f((c * x + q * y) / s, (-q * x + c * y) / s); if (k) { ctx.fillStyle = k; ctx.fillRect(((cx + x) % img + img) % img | 0, ((cy + y) % img + img) % img | 0, 1, 1); } } }
const MOTIF = { // Stoffmuster: Grund, zwei Sprenkel, Motiv(u, v)
  kirsche: ['#f6bccb', '#fbd0da', '#eda6b8', (u, v) => { for (const [a, b] of [[-5, 5], [5, 6.5]]) { const d = Math.hypot(u - a, v - b); if (d < 5.2) return d > 4.3 ? '#7a0f24' : Math.hypot(u - a + 1.6, v - b + 1.8) < 1.3 ? '#ffd0d0' : u - a < -1 ? '#e2364e' : '#c5203c'; } if (v < 1 && v > -9) { const t = (v + 9) / 10; if (Math.abs(u + 5 * t) < .9 || Math.abs(u - 5 * t) < .9) return '#4c7a3a'; } if (Math.hypot((u - 4) / 4.4, (v + 9) / 2.2) < 1) return v < -9 ? '#7fbf4a' : '#4c8a34'; }],
  melone: ['#a9e0c4', '#bcecd2', '#93d2b2', (u, v) => { const d = Math.hypot(u, v + 5); if (v < -5 || d > 13) return; if (d > 11.6) return '#1f5a34'; if (d > 10) return '#5fae4a'; if (d > 9) return '#f0f6d0'; for (const [a, b] of [[-4.5, -1.5], [0, .5], [4.5, -1.5], [-2, -3.3], [2.4, -3.3]]) if (Math.hypot((u - a) / .9, (v - b) / 1.4) < 1) return '#2a1018'; return u < -3 ? '#f2697a' : '#e5455c'; }],
  zitrone: ['#5fb4d8', '#74c4e4', '#4da3c8', (u, v) => { const d = Math.hypot(u / 9.5, v / 7), tip = Math.abs(u) < 12 && Math.abs(u) > 8 && Math.abs(v) < 2.2; if (v < -5 && v > -10 && Math.hypot((u - 3) / 4.2, (v + 7.6) / 2) < 1) return '#5a9a34'; if (d > 1 && !tip) return; if (d > .88 || tip && Math.abs(u) > 10.8) return '#b88a10'; return u + v < -5 ? '#fff6a8' : v > 3 ? '#e6bc24' : '#f8dc3e'; }],
  schaedel: ['#1d1a28', '#272336', '#14121d', (u, v) => { const h = Math.hypot(u / 8.4, (v + 2) / 7.6) < 1, j = Math.abs(u) < 5 && v > 3 && v < 9.5; if (!h && !j) return; if (Math.hypot(Math.abs(u) - 3.6, v + .8) < 2.5) return Math.hypot(Math.abs(u) - 3.6, v + .8) < .9 ? '#c5203c' : '#14121d'; if (Math.abs(u) < 1.1 && v > 2 && v < 4.2) return '#14121d'; if (v > 5.6 && Math.abs(Math.abs(u) - 1.7) < .5 || v > 5.6 && Math.abs(u) > 4.4) return '#14121d'; return v > 2.5 || u > 5 ? '#b9ac9e' : '#e9e0d2'; }]
};
function texTrunk(kind = 'avocado') {
  if (HD) return FEIN.trunk(kind);
  if (MOTIF[kind]) { const c = canvas(128), x = c.getContext('2d'), R = seeded(4), [a, b, d, f] = MOTIF[kind]; x.fillStyle = a; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 500; i++) { x.fillStyle = i % 2 ? b : d; x.fillRect(R() * 128 | 0, R() * 128 | 0, 2, 1); } for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) stamp(x, i * 32 + 16 + (j % 2) * 14, j * 32 + 16, (R() - .5) * 1.1, 1.08, 128, f); return c; }

  const c = canvas(128), x = c.getContext('2d'), R = seeded(4); x.fillStyle = '#d3ea34'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 500; i++) { x.fillStyle = i % 2 ? '#dcf04a' : '#c9e02c'; x.fillRect(R() * 128 | 0, R() * 128 | 0, 2, 1); }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const X = i * 32 + 16 + (j % 2) * 14, Y = j * 32 + 16; avocado(x, X, Y, (R() - .5) * 1.7, [0, 1, 0, 2, 0, 0, 1][R() * 7 | 0], 1.08, 128);
    const a = (X + 16) % 128, b = (Y + 14) % 128; x.fillStyle = '#7a3c1e'; x.fillRect(a - 1, b - 2, 4, 5); x.fillRect(a - 2, b - 1, 6, 3); x.fillStyle = '#a45a30'; x.fillRect(a, b - 1, 1, 1); }
  return c;
}
function texAtlas(kind = 'avocado', hair = null) {
  if (HD) return FEIN.atlas(kind, hair);
  const c = canvas(128, 64), x = c.getContext('2d'); const px = (i, col, a) => { x.fillStyle = col; for (const [u, v, w = 1, h = 1] of a) x.fillRect(i * 32 + u, v, w, h); };
  // Held: blaue Augen, kräftige Brauen, Dreitagebart, entschlossener Mund
  px(0, '#c98a68', [[5, 23, 22, 6], [7, 29, 18, 2], [12, 21, 8, 2]]); px(0, '#b97a5c', [[7, 26, 2, 3], [23, 26, 2, 3], [11, 28, 10, 1], [14, 20, 1, 1], [17, 20, 1, 1]]);
  px(0, '#8f3f3c', [[12, 24, 8, 1]]); px(0, '#6d2c2e', [[12, 23, 1, 1], [19, 23, 1, 1], [13, 24, 6, 1]]); px(0, '#c26a5c', [[13, 25, 6, 1]]);
  px(0, hair || '#a8752c', [[5, 9, 8, 2], [19, 9, 8, 2], [11, 10, 3, 2], [18, 10, 3, 2]]);
  px(0, '#fbf6ee', [[6, 13, 6, 3], [20, 13, 6, 3]]); px(0, '#2f6fb4', [[8, 13, 3, 3], [21, 13, 3, 3]]); px(0, '#0f1b30', [[9, 14, 1, 1], [22, 14, 1, 1]]); px(0, '#3a1f1c', [[5, 12, 8, 1], [19, 12, 8, 1]]);
  px(0, '#f3bd98', [[15, 16, 2, 2]]);
  // Gegner: eingefallene Augen, leuchtende Pupillen, zu breites Grinsen
  for (const [i, br] of [[1, '#3b2114'], [2, '#a37c34']]) {
    px(i, '#6d5a66', [[4, 11, 9, 7], [19, 11, 9, 7], [5, 10, 7, 1], [20, 10, 7, 1]]); px(i, '#221722', [[5, 12, 7, 5], [20, 12, 7, 5]]); px(i, '#fff2c4', [[7, 13, 3, 3], [22, 13, 3, 3]]);
    px(i, br, [[4, 9, 7, 1], [21, 9, 7, 1], [10, 10, 3, 1], [19, 10, 3, 1]]);
    px(i, '#a08c86', [[6, 19, 2, 5], [24, 19, 2, 5], [15, 19, 2, 1]]); px(i, '#33141f', [[8, 23, 16, 3], [6, 22, 3, 1], [23, 22, 3, 1], [10, 26, 12, 1]]); px(i, '#ddd0ba', [[9, 24, 14, 1]]); px(i, '#33141f', [11, 13, 15, 17, 19, 21].map(u => [u, 24, 1, 1]));
    px(i, '#4a1c2a', [[7, 17, 1, 4], [24, 17, 1, 3]]);
  }
  // Bund der Unterhose
  const BA = { avocado: ['#1d3b2a', '#28503a', '#d9ec7a'], kirsche: ['#6d1226', '#8c1c34', '#ffd0d8'], melone: ['#1f5a34', '#2f7a44', '#f0f6d0'], zitrone: ['#1c4a66', '#2a6484', '#fff0a0'], schaedel: ['#5a0d1c', '#7a1228', '#f0e2d0'] }[kind]; x.fillStyle = BA[0]; x.fillRect(0, 32, 64, 10); x.fillStyle = BA[1]; x.fillRect(0, 33, 64, 1); x.fillStyle = BA[2];
  const G = { A: '010101111101101', V: '101101101101010', O: '111101101101111', C: '111100100100111', D: '110101101101110', K: '101101110101101', I: '111010010010111', R: '110101110101101', S: '111100111001111', H: '101101111101101', E: '111100110100111', M: '101111111101101', L: '100100100100111', N: '110101101101101', Z: '111001010100111', T: '111010010010010' }, WD = { avocado: 'AVOCADO', kirsche: 'KIRSCHE', melone: 'MELONE', zitrone: 'ZITRONE', schaedel: 'KNOCHEN' }[kind]; let o = 31 - WD.length * 2;
  for (const ch of WD) { [...G[ch]].forEach((b, i) => { if (b === '1') x.fillRect(o + i % 3, 35 + (i / 3 | 0), 1, 1); }); o += 4; }
  return c;
}
function texStone() {
  if (HD) return FEIN.stone();
  const c = canvas(64), x = c.getContext('2d'), R = seeded(9); x.fillStyle = '#7d7888'; x.fillRect(0, 0, 64, 64);
  for (let j = 0, y = 0; y < 64; j++, y += 16) for (let i = -1; i < 3; i++) { const w = 32, X = i * w + (j % 2) * 16, t = 104 + R() * 34 | 0; x.fillStyle = `rgb(${t},${t - 5},${t + 12})`; x.fillRect(X, y, w, 16); x.fillStyle = '#4a4656'; x.fillRect(X, y + 15, w, 1); x.fillRect(X + w - 1, y, 1, 16); x.fillStyle = 'rgba(255,250,255,.2)'; x.fillRect(X, y, w - 1, 1); x.fillRect(X, y, 1, 15); }
  for (let i = 0; i < 420; i++) { x.fillStyle = R() < .5 ? 'rgba(30,20,45,.22)' : 'rgba(220,215,235,.13)'; x.fillRect(R() * 64 | 0, R() * 64 | 0, 1 + R() * 3 | 0, 1); }
  for (let k = 0; k < 4; k++) { let a = R() * 64, b = R() * 64; x.fillStyle = '#3f3a4b'; for (let i = 0; i < 9; i++) { x.fillRect(a & 63, b & 63, 1, 1); a += R() * 3 - 1; b += 1; } }
  return c;
}
function texFloorD() { // 8 x 8 m Bruchsteinplatten
  if (HD) return FEIN.floor();
  const N = 256, c = canvas(N), x = c.getContext('2d'), R = seeded(31); x.fillStyle = '#37323f'; x.fillRect(0, 0, N, N);
  let y = 0; for (const h of [32, 38, 26, 34, 42, 28, 30, 26]) { let X = -(R() * 24 | 0); const first = X; const tiles = []; while (X < N + first) { let w = 26 + R() * 32 | 0; if (N + first - X - w < 20) w = N + first - X; tiles.push([X, w]); X += w; }
    for (const [a, w] of tiles) { const t = 98 + R() * 44, wa = R() < .2 ? 9 : 0; for (const o of [0, N]) {
      const S = seeded(a * 77 + y * 13 + 5), A = a + o; if (A > N) continue; x.fillStyle = `rgb(${t + wa | 0},${t - 6 | 0},${t + 14 - wa | 0})`; x.fillRect(A + 1, y + 1, w - 2, h - 2);
      x.fillStyle = 'rgba(255,250,255,.2)'; x.fillRect(A + 1, y + 1, w - 2, 1); x.fillRect(A + 1, y + 1, 1, h - 2); x.fillStyle = 'rgba(20,10,35,.34)'; x.fillRect(A + 1, y + h - 3, w - 2, 2); x.fillRect(A + w - 3, y + 1, 2, h - 2);
      for (let i = 0; i < w * h / 26; i++) { x.fillStyle = S() < .55 ? 'rgba(25,15,40,.2)' : 'rgba(235,230,250,.12)'; x.fillRect(A + 2 + S() * (w - 5) | 0, y + 2 + S() * (h - 5) | 0, 1 + S() * 3 | 0, 1); }
      if (S() < .4) { let p = A + 4 + S() * (w - 8), q = y + 1; const dx = S() - .5; for (let i = 0; i < h - 3; i++) { x.fillStyle = '#332e3d'; x.fillRect(p | 0, q + i, 1, 1); x.fillStyle = 'rgba(255,250,255,.12)'; x.fillRect((p | 0) + 1, q + i, 1, 1); p += dx + S() * 1.6 - .8; } }
      if (S() < .5) for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#4c5a45' : '#3d4a3d'; x.fillRect(A + S() * 9 | 0, y + h - 2 - S() * 5 | 0, 2, 1); }
    } } y += h; }
  return c;
}
