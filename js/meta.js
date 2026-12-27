/* Dauerhafter Fortschritt: Perlen, Wurzeln, Aussehen. Lokal und, wenn möglich, im Konto gespeichert */
'use strict';
const UPS = { // Preis wächst je Stufe um den Faktor f
  herz: { n: 'Starkes Herz', s: '+10 Leben', ic: 'b3', max: 5, p: 12, f: 1.75 }, stahl: { n: 'Alter Stahl', s: 'Klinge +5 %', ic: 'k1', max: 5, p: 14, f: 1.75 }, saat: { n: 'Tiefe Saat', s: 'Fähigkeiten +6 %', ic: 'f3', max: 5, p: 14, f: 1.75 },
  schritt: { n: 'Leichter Schritt', s: '+3 % Lauftempo', ic: 'it_feder', max: 3, p: 18, f: 2 }, beutel: { n: 'Saatbeutel', s: 'Start mit +40 Essenz', ic: 'it_pollen', max: 3, p: 10, f: 2 }, wurzel: { n: 'Feste Wurzel', s: 'Beim Tod bleiben 5 % mehr', ic: 'f1', max: 3, p: 20, f: 2 },
  erbe: { n: 'Erbstück', s: 'Start mit einem Fund', ic: 'p_chest', max: 2, p: 65, f: 2.6 }, knospe: { n: 'Frühe Knospe', s: 'Start mit der ersten Attacke', ic: 'f2', max: 1, p: 90, f: 1 }, fruehling: { n: 'Zweiter Frühling', s: 'Einmal pro Lauf wieder aufstehen', ic: 'b5', max: 1, p: 240, f: 1 }
};
const SKINS = {
  hose: { n: 'Hose', L: { avocado: { n: 'Avocado', p: 0, c: ['#d3ea34', '#3f8a2a', '#8c4725'] }, kirsche: { n: 'Kirsche', p: 25, c: ['#f6bccb', '#c5203c', '#4c7a3a'] }, melone: { n: 'Melone', p: 40, c: ['#a9e0c4', '#e5455c', '#2f7a44'] }, zitrone: { n: 'Zitrone', p: 60, c: ['#5fb4d8', '#f8dc3e', '#5a9a34'] }, schaedel: { n: 'Schädel', p: 120, c: ['#1d1a28', '#e9e0d2', '#c5203c'] } } },
  klinge: { n: 'Klinge', L: { rubin: { n: 'Bordeaux', p: 0, c: [0x5f0a1b, 0x741226, 0x6d0d20, 0x74101f], t: [.78, .05, .16] }, schnee: { n: 'Schnee', p: 50, c: [0xc9d2e2, 0xe8edf6, 0xf3c04a, 0x8a96ac], t: [.62, .72, .92] }, nacht: { n: 'Nacht', p: 80, c: [0x3f1c86, 0x5a2cb4, 0xb07cff, 0x2c1460], t: [.45, .2, .95] }, gift: { n: 'Gift', p: 110, c: [0x3f7a16, 0x62a81e, 0xd3ea34, 0x2a5212], t: [.42, .75, .1] }, gold: { n: 'Gold', p: 200, c: [0xa86a12, 0xd8951e, 0xffe08a, 0x7a4a10], t: [.95, .6, .12] } } },
  pistole: { n: 'Gehäuse', L: { kakao: { n: 'Kakao', p: 0, c: [0x5a3c2c, 0xdcc48e, 0x16161e, 0xe8392e, 0x6fd0ff] }, minze: { n: 'Minze', p: 30, c: [0x5fb89a, 0xf2f0dc, 0x1f3a3a, 0xff8a5a, 0x9ff0ff] }, kirsche: { n: 'Kirsche', p: 50, c: [0xc22c48, 0xf8c4cf, 0x3a0c1a, 0xffe08a, 0xffb0c0] }, nacht: { n: 'Neon', p: 90, c: [0x2c2a5c, 0xb07cff, 0x14121d, 0x4af0e0, 0x4af0e0] }, gold: { n: 'Gold', p: 200, c: [0xd8951e, 0xfff0b8, 0x4a2a0c, 0xc5203c, 0x9fe8ff] } } },
  haar: { n: 'Haare', L: { blond: { n: 'Blond', p: 0, c: null, h: '#dcb04c' }, schwarz: { n: 'Schwarz', p: 20, c: 0x2c2a3c, h: '#2c2a3c' }, rot: { n: 'Rot', p: 35, c: 0xc04a1c, h: '#c04a1c' }, silber: { n: 'Silber', p: 70, c: 0xc6ccda, h: '#c6ccda' }, rosa: { n: 'Rosa', p: 100, c: 0xe8689c, h: '#e8689c' } } }
};
for (const [i, w] of ['w1', 'w2', 'w3'].entries()) SKINS[w] = { n: ['Stufe 10 bis 19', 'Stufe 20 bis 49', 'Stufe 50 bis 100'][i], L: COSTUME, tier: i + 1 };
const Meta = (() => {
  // Drei Speicherstände. Zusammenführbar ohne Verluste: verdiente Essenz je Gerät zählt nur hoch, Ausgaben ergeben sich aus dem Besitz. g zählt Löschungen
  const DW = { arm: 'klinge', s1: 0, s2: 0, s3: 0, s4: 0, q1: 0, q2: 0, q3: 0, q4: 0, klingeK: '', pistoleK: '' }, blank = (g = 0) => ({ g, e: {}, p: {}, u: {}, s: {}, a: {}, b: { s: 0, t: 0, k: 0, r: 0 }, w: { hose: 'avocado', klinge: 'rubin', haar: 'blond', pistole: 'kakao', w1: 'hotdog', w2: 'ritter', w3: 'drache', ...DW, t: 0 } });
  const all = [blank(), blank(), blank()], sy = [0, 1, 2].map(() => ({ doc: null, ready: false, busy: false, dirty: false, last: '' })), KEY = i => 'blutbluete-garten' + (i ? '-' + (i + 1) : ''); let no = 0, D = all[0], dev = 'd' + Math.random().toString(36).slice(2, 10), pv = {};
  const int = (v, m = 1e9) => Number.isFinite(+v) ? clamp(Math.floor(+v), 0, m) : 0, own0 = k => /^alt_([sq][1-4]|u[23])$/.test(k);
  function merge(i, o) {
    if (!o || typeof o !== 'object') return; const g = int(o.g); if (g < all[i].g) return; if (g > all[i].g) { all[i] = blank(g); if (i === no) D = all[i]; } const D1 = all[i];
    for (const k in o.e || {}) if (/^d[a-z0-9]{1,12}$/.test(k)) D1.e[k] = Math.max(D1.e[k] || 0, int(o.e[k])); for (const k in o.p || {}) if (/^d[a-z0-9]{1,12}$/.test(k)) D1.p[k] = Math.max(D1.p[k] || 0, int(o.p[k])); for (const k in UPS) { const v = Math.max(D1.u[k] || 0, int((o.u || {})[k], UPS[k].max)); if (v) D1.u[k] = v; } for (const k in WEAPONS) { const v = Math.max(D1.a[k] || 0, int((o.a || {})[k], WMAX - 1)); if (v) D1.a[k] = v; }
    for (const g1 in SKINS) for (const k in SKINS[g1].L) if ((o.s || {})[skey(g1, k)]) D1.s[skey(g1, k)] = 1; for (const k in o.s || {}) if (own0(k)) D1.s[k] = 1;
    const b = o.b || {}; if (int(b.s) > D1.b.s || int(b.s) === D1.b.s && int(b.t) > D1.b.t) { D1.b.s = int(b.s); D1.b.t = int(b.t); } D1.b.k = Math.max(D1.b.k, int(b.k)); D1.b.r = Math.max(D1.b.r, int(b.r));
    if (o.w && int(o.w.t, 1e14) > D1.w.t) { for (const g1 in SKINS) if (SKINS[g1].L[o.w[g1]]) D1.w[g1] = o.w[g1]; if (WEAPONS[o.w.arm]) D1.w.arm = o.w.arm; for (const s in ABIL) D1.w[s] = o.w[s] ? 1 : 0; for (const k in WEAPONS) D1.w[k + 'K'] = readKit(k, o.w[k + 'K']).join(); D1.w.t = int(o.w.t, 1e14); }
  }
  const skey = (g, k) => SKINS[g].tier ? 'c_' + k : g === 'pistole' ? 'p_' + k : k; // Kirsche und Gold gibt es in mehreren Gruppen
  const cost = (k, l) => Math.round(UPS[k].p * UPS[k].f ** l), lvl = k => D.u[k] || 0, wl = k => (D.a[k] || 0) + 1, own = (g, k) => !SKINS[g].L[k].p || !!D.s[skey(g, k)], ownA = id => !ATT[id].own || !!D.s[ATT[id].own];
  function ess(q = D) { let n = 0; for (const k in q.e) n += q.e[k]; n = Math.floor(n / 10); for (const k in q.p) n += q.p[k]; for (const k in q.u) for (let i = 0; i < q.u[k]; i++) n -= cost(k, i); for (const k in q.a) for (let i = 1; i <= q.a[k]; i++) n -= wcost(i); for (const g in SKINS) if (!(SKINS[g].tier > 1)) for (const k in SKINS[g].L) if (q.s[skey(g, k)]) n -= SKINS[g].L[k].p; for (const k in ATT) if (ATT[k].own && q.s[ATT[k].own]) n -= ATT[k].p; return Math.max(0, n); }
  const so = o => Object.entries(o || {}).sort((a, b) => a[0] < b[0] ? -1 : 1), str = q => JSON.stringify([q.g || 0, so(q.e), so(q.p), so(q.u), so(q.s), so(q.a), so(q.b), so(q.w)]), used = q => q.g || q.w.t || q.b.r || Object.keys(q.e).length || Object.keys(q.p || {}).length;
  function local(i) { try { localStorage.setItem(KEY(i), JSON.stringify({ ...all[i], dev })); localStorage.setItem('blutbluete-stand', no); } catch (e) { } }
  function save(i = no) { local(i); push(i); }
  async function push(i) { const y = sy[i]; if (!y.ready || !y.doc || !used(all[i])) return; if (y.busy) { y.dirty = true; return; } const s = str(all[i]); if (s === y.last) return; y.busy = true; try { await y.doc.set(JSON.parse(JSON.stringify(all[i]))); y.last = s; } catch (e) { } y.busy = false; if (y.dirty) { y.dirty = false; push(i); } }
  function load() {
    for (let i = 0; i < 3; i++) try { const o = JSON.parse(localStorage.getItem(KEY(i)) || 'null'); if (o) { if (/^d[a-z0-9]{1,12}$/.test(o.dev)) dev = o.dev; merge(i, o); } } catch (e) { }
    try { no = int(localStorage.getItem('blutbluete-stand'), 2); } catch (e) { } D = all[no]; const b = all[0].b; if (!b.s && G.best.stage && !all[0].g) Object.assign(b, { s: G.best.stage, t: Math.floor(G.best.time), k: G.best.kills, r: 1 });
  }
  async function sync() {
    try {
      const c = window.claude; if (!c || !c.use) return; const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return;
      for (let i = 0; i < 3; i++) { const y = sy[i]; y.doc = db.doc('data/users/' + id + '/stand' + (i ? i + 1 : '')); y.doc.onSnapshot(q => { if (q.metadata && q.metadata.fromCache && !q.exists) return; const w0 = JSON.stringify(all[i].w); if (q.exists) merge(i, q.data()); y.ready = true; y.last = q.exists ? str(q.data()) : ''; if (i === no && JSON.stringify(D.w) !== w0 && !run) look(); local(i); push(i); UI.refresh(); }, () => { }); }
    } catch (e) { }
  }
  const worn = g => pv[g] !== undefined ? pv[g] : D.w[g], stamp1 = () => { D.w.t = Math.max(D.w.t + 1, Date.now()); };
  let lk = '';
  function look() { // Aussehen auf Held und Waffen anwenden
    if (!HM || !HM.g || !Models.homeB) return; const id = ['hose', 'klinge', 'haar', 'pistole'].map(worn), o = lk.split(','); if (lk === id.join()) return; lk = id.join(); const h = SKINS.hose.L[id[0]], k = SKINS.klinge.L[id[1]], r = SKINS.haar.L[id[2]], p = SKINS.pistole.L[id[3]], gl = R3.gl, hr = r.c === null ? null : r.h;
    if (o[0] !== id[0]) { gl.deleteTexture(R3.texs.trunk); R3.texs.trunk = R3.tex(texTrunk(id[0]), true, true); } if (o[0] !== id[0] || o[2] !== id[2]) { gl.deleteTexture(R3.texs.atlas); R3.texs.atlas = R3.tex(texAtlas(id[0], hr)); }
    if (o[2] !== id[2]) { const g = HM.g, c = g.c0 || (g.c0 = g.c.slice()); g.c = c.slice(); if (hr) { const t = hex(r.c); for (let i = HM.hair[0]; i < HM.hair[1]; i++) { const l = (c[i * 4] * .3 + c[i * 4 + 1] * .6 + c[i * 4 + 2] * .1) / .62; for (let j = 0; j < 3; j++) g.c[i * 4 + j] = Math.min(1, t[j] * l + (l > 1.1 ? .05 : 0)); } } const old = HM.mesh; HM.mesh = R3.mesh(g); if (old) R3.free(old); UI.face(hr); }
    if (o[1] !== id[1]) { SWC = k.c; const o2 = Models.sword; Models.sword = R3.mesh(buildSword()); SWC = SKINS.klinge.L.rubin.c; if (o2) R3.free(o2); R3.trailC = k.t; } if (o[3] !== id[3]) { const o3 = Models.gun; Models.gun = R3.mesh(buildGun(p.c)); if (o3) R3.free(o3); }
  }
  return {
    load, sync, look, save, cost, lvl, wl, own, ownA, ess: () => ess(), worn, has: g => D.w[g], get no() { return no; }, all: i => ({ ...all[i], ess: ess(all[i]), used: used(all[i]) }),
    use(i) { no = i; D = all[i]; pv = {}; look(); local(i); }, wipe(i) { all[i] = blank(all[i].g + 1); if (i === no) { D = all[i]; pv = {}; look(); } save(i); },
    bank(n, r) { D.p[dev] = (D.p[dev] || 0) + Math.max(0, Math.round(n)); if (r) { const b = D.b, t = Math.floor(r.time); if (r.stage > b.s || r.stage === b.s && t > b.t) { b.s = r.stage; b.t = t; } b.k = Math.max(b.k, r.kills); b.r++; } save(); },
    buy(k) { const l = lvl(k); if (l >= UPS[k].max || ess() < cost(k, l)) return false; D.u[k] = l + 1; save(); return true; },
    upArm(k) { const l = wl(k); if (l >= WMAX || ess() < wcost(l)) return false; D.a[k] = l; save(); return true; },
    preview(g, k) { pv = g ? { ...pv, [g]: k } : {}; look(); }, prev: () => pv,
    wear(g, k) { if (!own(g, k)) { if (ess() < SKINS[g].L[k].p) return false; D.s[skey(g, k)] = 1; } D.w[g] = k; delete pv[g]; stamp1(); look(); save(); return true; },
    arm(k) { D.w.arm = k; delete pv.arm; stamp1(); save(); }, buyA(id) { if (ownA(id)) return true; if (ess() < ATT[id].p) return false; D.s[ATT[id].own] = 1; save(); return true; },
    kit: w => readKit(w, D.w[w + 'K']).map((id, i) => ownA(id) ? id : KIT0[w][i]), setKit(w, i, id) { const L = this.kit(w), j = L.indexOf(id); if (!ownA(id) || !fitsKit(id, w, i)) return false; if (j >= 0) L[j] = L[i]; L[i] = id; D.w[w + 'K'] = L.join(); stamp1(); save(); return true; }
  };
})();
const U = k => Meta.lvl(k);
/* Umrechnung am Ende des Laufs: Essenz aus dem Lauf wird zu Perlen für den Garten */
const RATE = 100, harvest = () => Math.min(3, 1 + .5 * (Math.floor(run.stage / 4) - 1)), keepRate = () => .5 + .05 * U('wurzel');
function tallyEss() { const d = run.ess - (run.ess0 === undefined ? run.ess : run.ess0); if (d > 0) run.sum += d; run.ess0 = run.ess; }
const pearls = home => Math.floor(run.sum / RATE * (home ? harvest() : keepRate()));
