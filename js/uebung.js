/* Boss-Übung in Stand 3: Boss, Runde und Bedingungen wählen, sofort kämpfen. Zählt für nichts */
'use strict';
const Ueb = (() => {
  const P = { b: 'garten0', r: 0, inv: 0, mob: 1 }; let msg = '';
  const RND = [{ st: 4, D: 4.4, lvl: 14, wp: 2, rk: [2, 2, 1, 1], sg: 2, it: 3 }, { st: 8, D: 8.5, lvl: 28, wp: 5, rk: [3, 3, 2, 2], sg: 5, it: 8 }, { st: 12, D: 13.5, lvl: 46, wp: 8, rk: [3, 3, 3, 3], sg: 8, it: 14 }];
  function start() {
    const Q = RND[P.r], th = THEMES.find(t => t.id === P.b.slice(0, -1)), i = +P.b.slice(-1); startRun('garten', th);
    Object.assign(run, { ueb: { i, t: 0, k: 0, end: 0 }, stage: Q.st, D: Q.D, lvl: Q.lvl, wp: Q.wp, tut: null, ess: 0 }); KITS.forEach((s, k) => { run.rk[s] = 0; for (let n = 0; n < Q.rk[k]; n++) giveSkill(s); });
    Object.keys(SEGEN).filter(k => k !== 'glas').sort(() => Math.random() - .5).slice(0, Q.sg).forEach(k => run.sg[k] = 1); for (let n = 0; n < Q.it; n++) { const k = pick(Object.keys(ITEMS)); run.items[k] = it(k) + 1; }
    World.pois = []; foes = []; const T = World.tp, a = T.f, h = hero; for (const L of [4.6, 3.8, 3]) { const x = T.x + Math.sin(a) * L, z = T.z + Math.cos(a) * L; if (World.wk(x, z) < -.6) { h.x = x; h.z = z; break; } } h.yaw = cam.yaw = a + Math.PI; cam.x = h.x; cam.z = h.z; cam.gy = gy(h.x, h.z); World.flood(h.x, h.z); h.hp = maxHp(); h.cd = {}; h.av = {}; run.phase = 'fight'; run.spawnT = 99; run.left = 150; UI.arm();
  }
  function step(dt) { // liefert true, sobald der Kampf vorbei ist
    const u = run.ueb; if (!u) return false; run.left = 150; run.hz = 9; if (P.inv) hero.inv = Math.max(hero.inv, .2); if (!P.mob) run.spawnT = 9; u.t += dt;
    if (!u.k && u.t > 1.4 && hero.st !== 'land') { u.k = 1; awaken(); run.ch = .6; run.called = true; run.need = 1; run.spawnT = 6; u.b = spawnBoss(u.i); u.t = 0; punch(1); }
    if (u.end && (u.end -= dt) <= 0) { u.end = 0; raus(); return true; } return false;
  }
  function won() { const u = run.ueb; if (u.end) return; u.end = 3.4; run.phase = 'open'; run.need = 0; msg = `Besiegt in ${Math.round(u.t)} Sekunden`; Sound.mode('calm'); Sound.play('level'); UI.banner(run.ueb.b.name, msg, 'i_boss'); for (const f of foes) if (alive(f)) kill(f, { flower: 1 }); }
  function lost() { const b = run.ueb.b; msg = `Du bist gefallen. Boss bei ${b ? Math.max(1, Math.ceil(b.hp / b.max * 100)) : 100} %`; raus(1); }
  function raus() { UI.wipe(() => { menuScene(); UI.go('ueb'); }); }
  return { P, start, step, won, lost, take: () => { const m = msg; msg = ''; return m; } };
})();
