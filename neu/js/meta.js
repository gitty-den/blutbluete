/* Dauerhafter Fortschritt: Perlen, Wurzeln, Aussehen. Lokal und, wenn möglich, im Konto gespeichert */
'use strict';
const UPS = { // v: Zuwachs je Stufe, tiefer wird er größer. Preis wächst je Stufe um den Faktor f
  herz: { n: 'Starkes Herz', t: '+# Leben', ic: 'b3', v: [8, 10, 12, 15, 25], p: 12, f: 1.75 }, stahl: { n: 'Alter Stahl', t: '+# % Waffenschaden', ic: 'k1', v: [4, 5, 6, 8, 12], p: 14, f: 1.75 }, saat: { n: 'Tiefe Saat', t: '+# % Attackenschaden', ic: 'f3', v: [5, 6, 7, 9, 13], p: 14, f: 1.75 },
  schritt: { n: 'Leichter Schritt', t: '+# % Lauftempo', ic: 'it_feder', v: [3, 3, 5], p: 18, f: 2 }, beutel: { n: 'Saatbeutel', t: '+# Essenz zum Start', ic: 'it_pollen', v: [35, 45, 70], p: 10, f: 2 }, wurzel: { n: 'Feste Wurzel', t: 'Beim Tod bleiben # % mehr Perlen', ic: 'f1', v: [4, 5, 8], p: 20, f: 2 },
  erbe: { n: 'Erbstück', t: 'Start mit # Fund', ic: 'p_chest', v: [1, 1], p: 65, f: 2.6 }, knospe: { n: 'Frühe Knospe', t: 'Start mit der ersten Attacke', ic: 'f2', v: [1], p: 90, f: 1 }, fruehling: { n: 'Zweiter Frühling', t: 'Einmal pro Lauf wieder aufstehen', ic: 'b5', v: [1], p: 240, f: 1 }
};
for (const k in UPS) UPS[k].max = UPS[k].v.length;
/* Wurzelwerk: [Art, Stufe, x, y in % der Schnittansicht, davor nötig] */
const ROOTS = [
  ['herz', 0, 30, 31], ['herz', 1, 20, 43], ['herz', 2, 11, 56], ['herz', 3, 17, 69], ['herz', 4, 8, 82], ['fruehling', 0, 19, 93, 'herz4'],
  ['stahl', 0, 42, 33], ['stahl', 1, 35, 46], ['stahl', 2, 28, 59], ['stahl', 3, 35, 72], ['stahl', 4, 29, 85],
  ['saat', 0, 53, 35], ['saat', 1, 49, 49], ['saat', 2, 45, 62], ['saat', 3, 50, 75], ['saat', 4, 44, 89], ['knospe', 0, 59, 85, 'saat3'],
  ['wurzel', 0, 65, 32], ['wurzel', 1, 61, 46], ['wurzel', 2, 60, 61], ['schritt', 0, 74, 43, 'wurzel0'], ['schritt', 1, 72, 57], ['schritt', 2, 70, 73],
  ['beutel', 0, 82, 31], ['beutel', 1, 89, 43], ['beutel', 2, 84, 56], ['erbe', 0, 91, 69, 'beutel2'], ['erbe', 1, 83, 83]
].map(([k, i, x, y, r]) => ({ id: k + i, k, i, x, y, req: r || (i ? k + (i - 1) : null) }));
const SKINS = { // Aussehen kommt nur über Nebenquests, p bleibt 0
  hose: { n: 'Hose', L: { avocado: { n: 'Avocado', p: 0, c: ['#d3ea34', '#3f8a2a', '#8c4725'] }, kirsche: { n: 'Kirsche', p: 0, c: ['#f6bccb', '#c5203c', '#4c7a3a'] }, melone: { n: 'Melone', p: 0, c: ['#a9e0c4', '#e5455c', '#2f7a44'] }, zitrone: { n: 'Zitrone', p: 0, c: ['#5fb4d8', '#f8dc3e', '#5a9a34'] }, schaedel: { n: 'Schädel', p: 0, c: ['#1d1a28', '#e9e0d2', '#c5203c'] } } },
  klinge: { n: 'Schnitter-Waffe', L: { rubin: { n: 'Blutklinge', p: 0 }, axt: { n: 'Aderaxt', p: 0 }, sense: { n: 'Dornensense', p: 0 }, hammer: { n: 'Knospenhammer', p: 0 }, katana: { n: 'Blütenkatana', p: 0 } } },
  pistole: { n: 'Schützen-Waffe', L: { kakao: { n: 'Wasserpistole', p: 0 }, kanne: { n: 'Gießkanne', p: 0 }, spritze: { n: 'Riesenspritze', p: 0 }, flasche: { n: 'Sektflasche', p: 0 } } },
  magier: { n: 'Magier-Waffe', L: { dorn: { n: 'Rosenstab', p: 0 }, buch: { n: 'Herbarium', p: 0 }, laterne: { n: 'Blumenlaterne', p: 0 } } },
  haar: { n: 'Frisur', L: { blond: { n: 'Vokuhila', p: 0 }, iro: { n: 'Irokese', p: 0 }, zopf: { n: 'Zopf', p: 0 }, dutt: { n: 'Dutt', p: 0 }, afro: { n: 'Lockenkopf', p: 0 } } }
};
for (const k in COSTUME) COSTUME[k].p = 0;
for (const [i, w] of ['w1', 'w2', 'w3'].entries()) SKINS[w] = { n: ['Stufe 10 bis 19', 'Stufe 20 bis 49', 'Stufe 50 bis 100'][i], L: COSTUME, tier: i + 1 };
const Meta = (() => {
  // Drei Speicherstände. Zusammenführbar ohne Verluste: verdiente Essenz je Gerät zählt nur hoch, Ausgaben ergeben sich aus dem Besitz. g zählt Löschungen
  const DW = { arm: 'klinge', s1: 0, s2: 0, s3: 0, s4: 0, q1: 0, q2: 0, q3: 0, q4: 0, klingeK: '', pistoleK: '', magierK: '', q: 'klinge:axt', qn: 0 }, blank = (g = 0) => ({ v: 2, g, e: {}, p: {}, u: {}, s: {}, a: {}, b: { s: 0, t: 0, k: 0, r: 0 }, w: { hose: 'avocado', klinge: 'rubin', haar: 'blond', pistole: 'kakao', magier: 'dorn', w1: 'hotdog', w2: 'ritter', w3: 'drache', ...DW, t: 0 } });
  const all = [blank(), blank(), blank()], sy = [0, 1, 2].map(() => ({ doc: null, ready: false, busy: false, dirty: false, last: '' })), KEY = i => 'blutneu-garten' + (i ? '-' + (i + 1) : ''); let no = 0, D = all[0], dev = 'd' + Math.random().toString(36).slice(2, 10), pv = {}, dq = false;
  const int = (v, m = 1e9) => Number.isFinite(+v) ? clamp(Math.floor(+v), 0, m) : 0, own0 = k => /^alt_([sq][1-4]a?|[uxm][1-9])$/.test(k);
  function merge(i, o) {
    if (!o || typeof o !== 'object') return; const g = int(o.g); if (g < all[i].g) return; if (g > all[i].g) { all[i] = blank(g); if (i === no) D = all[i]; } const D1 = all[i];
    for (const k in o.e || {}) if (/^d[a-z0-9]{1,12}$/.test(k)) D1.e[k] = Math.max(D1.e[k] || 0, int(o.e[k])); for (const k in o.p || {}) if (/^d[a-z0-9]{1,12}$/.test(k)) D1.p[k] = Math.max(D1.p[k] || 0, int(o.p[k])); for (const k in UPS) { const v = Math.max(D1.u[k] || 0, int((o.u || {})[k], UPS[k].max)); if (v) D1.u[k] = v; } for (const k in WEAPONS) { const v = Math.max(D1.a[k] || 0, int((o.a || {})[k], WMAX - 1)); if (v) D1.a[k] = v; }
    for (const g1 in SKINS) for (const k in SKINS[g1].L) if ((o.s || {})[skey(g1, k)]) D1.s[skey(g1, k)] = 1; for (const k in o.s || {}) if (own0(k)) D1.s[k] = Math.max(D1.s[k] || 0, int(o.s[k], 2) || 1);
    if (int(o.v) < 2 && (int((o.b || {}).r) || int((o.w || {}).t, 1e14))) for (const k of ['alt_s4a', 'alt_x1', 'alt_q4a']) D1.s[k] = 2; D1.v = 2; // früher gratis: alte Spielstände behalten sie
    const b = o.b || {}; if (int(b.s) > D1.b.s || int(b.s) === D1.b.s && int(b.t) > D1.b.t) { D1.b.s = int(b.s); D1.b.t = int(b.t); } D1.b.k = Math.max(D1.b.k, int(b.k)); D1.b.r = Math.max(D1.b.r, int(b.r));
    if (o.w && int(o.w.t, 1e14) > D1.w.t) { for (const g1 in SKINS) if (SKINS[g1].L[o.w[g1]]) D1.w[g1] = o.w[g1]; if (WEAPONS[o.w.arm]) D1.w.arm = o.w.arm; if (QUEST[o.w.q]) { D1.w.q = o.w.q; D1.w.qn = int(o.w.qn, 1e6); } for (const s in ABIL) D1.w[s] = o.w[s] ? 1 : 0; for (const k in WEAPONS) D1.w[k + 'K'] = readKit(k, o.w[k + 'K']).join(); D1.w.t = int(o.w.t, 1e14); }
  }
  const skey = (g, k) => SKINS[g].tier ? 'c_' + k : g === 'pistole' ? 'p_' + k : g === 'magier' ? 'm_' + k : k; // Kirsche und Gold gibt es in mehreren Gruppen
  const cost = (k, l) => Math.round(UPS[k].p * UPS[k].f ** l), lvl = k => D.u[k] || 0, own = (g, k) => !QUEST[qid(g, k)] || !!D.s[skey(g, k)], ownA = id => !ATT[id].own || !!D.s[ATT[id].own];
  function ess(q = D) { let n = 0; for (const k in q.e) n += q.e[k]; n = Math.floor(n / 10); for (const k in q.p) n += q.p[k]; for (const k in q.u) for (let i = 0; i < q.u[k]; i++) n -= cost(k, i); for (const k in ATT) if (ATT[k].own && q.s[ATT[k].own] === 1) n -= ATT[k].p; return Math.max(0, n); }
  const so = o => Object.entries(o || {}).sort((a, b) => a[0] < b[0] ? -1 : 1), str = q => JSON.stringify([q.g || 0, so(q.e), so(q.p), so(q.u), so(q.s), so(q.a), so(q.b), so(q.w)]), used = q => q.g || q.w.t || q.b.r || Object.keys(q.e).length || Object.keys(q.p || {}).length;
  function local(i) { try { localStorage.setItem(KEY(i), JSON.stringify({ ...all[i], dev })); localStorage.setItem('blutneu-stand', no); } catch (e) { } }
  function save(i = no) { local(i); push(i); }
  async function push(i) { const y = sy[i]; if (!y.ready || !y.doc || !used(all[i])) return; if (y.busy) { y.dirty = true; return; } const s = str(all[i]); if (s === y.last) return; y.busy = true; try { await y.doc.set(JSON.parse(JSON.stringify(all[i]))); y.last = s; } catch (e) { } y.busy = false; if (y.dirty) { y.dirty = false; push(i); } }
  function load() {
    for (let i = 0; i < 3; i++) try { const o = JSON.parse(localStorage.getItem(KEY(i)) || 'null'); if (o) { if (/^d[a-z0-9]{1,12}$/.test(o.dev)) dev = o.dev; merge(i, o); } } catch (e) { }
    max3(); try { no = int(localStorage.getItem('blutneu-stand'), 2); } catch (e) { } D = all[no]; try { if (no === 2 || /[?&]alles\b/.test(location.search)) localStorage.setItem('blutneu-alles', '1'); } catch (e) { } const b = all[0].b; if (!b.s && G.best.stage && !all[0].g) Object.assign(b, { s: G.best.stage, t: Math.floor(G.best.time), k: G.best.kills, r: 1 });
  }
  async function sync() {
    try {
      const c = window.claude; if (!c || !c.use) return; const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return;
      for (let i = 0; i < 3; i++) { const y = sy[i]; y.doc = db.doc('data/users/' + id + '/stand' + (i ? i + 1 : '')); y.doc.onSnapshot(q => { if (q.metadata && q.metadata.fromCache && !q.exists) return; const w0 = JSON.stringify(all[i].w); if (q.exists) merge(i, q.data()); if (i === 2) max3(); y.ready = true; y.last = q.exists ? str(q.data()) : ''; if (i === no && JSON.stringify(D.w) !== w0 && !run) look(); local(i); push(i); UI.refresh(); }, () => { }); }
    } catch (e) { }
  }
  function max3() { // Stand 3 ist zum Ausprobieren da: alles frei, immer
    const q = all[2]; for (const k in UPS) q.u[k] = UPS[k].max; for (const k in WEAPONS) q.a[k] = WMAX - 1; for (const g in SKINS) for (const k in SKINS[g].L) q.s[skey(g, k)] = 1; for (const k in ATT) if (ATT[k].own) q.s[ATT[k].own] = 2; q.p.dmaxed = 99999; q.b.s = Math.max(1, q.b.s); q.b.r = Math.max(1, q.b.r); q.v = 2;
  }
  /* Stand 3 sieht nur, wer ihn nutzt, mit ?alles kommt oder in Claude spielt. Neu ist, wer noch keinen Lauf beendet hat */
  const offen = () => { try { return no === 2 || !!window.claude || localStorage.getItem('blutneu-alles') === '1' || /[?&]alles\b/.test(location.search); } catch (e) { return no === 2; } }, neu = () => no !== 2 && !used(all[0]) && !used(all[1]) && !all[0].b.s;
  const worn = g => pv[g] !== undefined ? pv[g] : D.w[g], stamp1 = () => { D.w.t = Math.max(D.w.t + 1, Date.now()); };
  let lk = '';
  function look() { // Aussehen auf Held und Waffen anwenden
    if (!HM || !HM.g || !Models.homeB) return; const id = ['hose', 'klinge', 'haar', 'pistole', 'magier'].map(worn), o = lk.split(','); if (lk === id.join()) return; lk = id.join(); const gl = R3.gl;
    if (o[0] !== id[0]) { gl.deleteTexture(R3.texs.trunk); R3.texs.trunk = R3.tex(texTrunk(id[0]), true, true); gl.deleteTexture(R3.texs.atlas); R3.texs.atlas = R3.tex(texAtlas(id[0], null)); }
    if (o[2] !== id[2] && (o[2] || id[2] !== 'blond')) { const old = HM.mesh, n = heroMesh(id[2]); Object.assign(HM, n); HM.mesh = R3.mesh(HM.g); if (old) R3.free(old); }
    const sw = (i, key, B) => { if (o[i] === id[i]) return; const a = Models[key]; Models[key] = R3.mesh((B[id[i]] || Object.values(B)[0])()); if (a) R3.free(a); }; sw(1, 'sword', MELEE); sw(3, 'gun', RANGE); sw(4, 'staff', MAGIE); R3.trailC = [.78, .05, .16];
  }
  return {
    load, sync, offen, neu, look, save, cost, lvl, own, ownA, ess: () => ess(), worn, has: g => D.w[g], get no() { return no; }, all: i => ({ ...all[i], ess: ess(all[i]), used: used(all[i]) }),
    use(i) { no = i; D = all[i]; pv = {}; look(); local(i); }, wipe(i) { all[i] = blank(all[i].g + 1); if (i === 2) max3(); if (i === no) { D = all[i]; pv = {}; look(); } save(i); },
    bank(n, r) { D.p[dev] = (D.p[dev] || 0) + Math.max(0, Math.round(n)); if (r) { const b = D.b, t = Math.floor(r.time); if (r.stage > b.s || r.stage === b.s && t > b.t) { b.s = r.stage; b.t = t; } b.k = Math.max(b.k, r.kills); b.r++; } stamp1(); save(); },
    buy(k) { const l = lvl(k); if (l >= UPS[k].max || ess() < cost(k, l)) return false; D.u[k] = l + 1; save(); return true; },
    preview(g, k) { pv = g ? { ...pv, [g]: k } : {}; look(); }, prev: () => pv,
    quest: () => D.w.q, setQuest(id) { if (D.w.q !== id) D.w.qn = 0; D.w.q = id; stamp1(); save(); }, qn: () => D.w.qn || 0, qprog(n) { D.w.qn = n; dq = true; }, qsave() { if (dq) { dq = false; stamp1(); save(); } }, unlock(id) { const [g, k] = qSkin(id); D.s[skey(g, k)] = 1; save(); },
    wear(g, k) { if (!own(g, k)) return false; D.w[g] = k; delete pv[g]; stamp1(); look(); save(); return true; },
    arm(k) { D.w.arm = k; delete pv.arm; stamp1(); save(); }, buyA(id) { if (ownA(id)) return true; if (ess() < ATT[id].p) return false; D.s[ATT[id].own] = 1; save(); return true; },
    kit: w => readKit(w, D.w[w + 'K']).map((id, i) => ownA(id) ? id : KIT0[w][i]), setKit(w, i, id) { const L = this.kit(w), j = L.indexOf(id); if (!ownA(id) || !fitsKit(id, w, i)) return false; if (j >= 0) L[j] = L[i]; L[i] = id; D.w[w + 'K'] = L.join(); stamp1(); save(); return true; }
  };
})();
const U = k => Meta.lvl(k), UB = k => UPS[k].v.slice(0, Meta.lvl(k)).reduce((a, b) => a + b, 0);
/* Umrechnung am Ende des Laufs: Essenz aus dem Lauf wird zu Perlen für den Garten */
const RATE = 100, harvest = () => Math.min(3, 1 + .5 * (Math.floor(run.stage / 4) - 1)), keepRate = () => .5 + UB('wurzel') / 100;
function tallyEss() { const d = run.ess - (run.ess0 === undefined ? run.ess : run.ess0); if (d > 0) run.sum += d; run.ess0 = run.ess; }
const pearls = home => Math.floor(run.sum / RATE * (home ? harvest() : keepRate()));
