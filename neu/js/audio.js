/* Klang: alles wird live erzeugt – düstere Musik in d-Moll/Hirajoshi, Kampfgeräusche, Wind */
'use strict';
const Sound = (() => {
  let ac, bus = {}, rev, noiseBuf, song = null, mode = 'menu', step = 0, next = 0, timer, heat = 0;
  const vol = { master: .8, music: .7, sfx: .85, amb: .6, ui: .7 };
  const N = m => 440 * 2 ** ((m - 69) / 12);
  function init() {
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => { }); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ac.destination);
    bus.master = ac.createGain(); bus.master.connect(comp);
    for (const k of ['music', 'sfx', 'amb', 'ui']) { bus[k] = ac.createGain(); bus[k].connect(bus.master); }
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    rev = ac.createConvolver(); const L = ac.sampleRate * 3.2 | 0, ir = ac.createBuffer(2, L, ac.sampleRate); for (let c = 0; c < 2; c++) { const e = ir.getChannelData(c); let lp = 0; for (let i = 0; i < L; i++) { lp += ((Math.random() * 2 - 1) - lp) * (.55 - .45 * i / L); e[i] = lp * (1 - i / L) ** 2.6; } } rev.buffer = ir;
    bus.revM = ac.createGain(); bus.revM.gain.value = .9; bus.revM.connect(rev); bus.revO = ac.createGain(); rev.connect(bus.revO); bus.revO.connect(bus.music);
    bus.revS = ac.createConvolver(); bus.revS.buffer = ir; const rs = ac.createGain(); rs.gain.value = .35; bus.revS.connect(rs); rs.connect(bus.sfx);
    song = newSong();
    for (const k in vol) set(k, vol[k]); wind(); next = ac.currentTime + .1; timer = setInterval(sched, 40);
  }
  /* Jedes Lied hat eigene Ausgänge. Beim Wechsel blendet das alte ganz aus, erst dann beginnt das neue */
  function newSong() { const d = ac.createGain(), r = ac.createGain(), ds = ac.createWaveShaper(), cv = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; cv[i] = Math.tanh(x * 6); } ds.curve = cv; const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.frequency.value = 1900; g.gain.value = .16; ds.connect(f); f.connect(g); g.connect(d); g.connect(r); d.connect(bus.music); r.connect(bus.revM); return { d, r, ds }; }
  function change(fast) { const t = ac.currentTime, o = song, L = fast ? .28 : .7; for (const n of [o.d, o.r]) { n.gain.setValueAtTime(1, t); n.gain.linearRampToValueAtTime(0, t + L); } const g = bus.revO.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + L + .1); g.setValueAtTime(1, t + L + .22); setTimeout(() => { o.d.disconnect(); o.r.disconnect(); }, (L + .3) * 1000 + 200); song = newSong(); next = t + L + .24; step = 0; }
  function set(k, v) { vol[k] = v; if (ac) bus[k].gain.setTargetAtTime(v * v * (k === 'music' ? 2.3 : k === 'amb' ? 1.4 : 1.2), ac.currentTime, .03); }
  function wind() {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = .9; const g = ac.createGain(); g.gain.value = .16;
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = .07; lg.gain.value = 170; l.connect(lg); lg.connect(f.frequency); const l2 = ac.createOscillator(), l2g = ac.createGain(); l2.frequency.value = .11; l2g.gain.value = .08; l2.connect(l2g); l2g.connect(g.gain);
    s.connect(f); f.connect(g); g.connect(bus.amb); s.start(); l.start(); l2.start();
    for (const [n, v] of [[26, .1], [38.1, .035]]) { const o = ac.createOscillator(), q = ac.createGain(); o.type = 'sine'; o.frequency.value = N(n); q.gain.value = v; o.connect(q); q.connect(bus.amb); o.start(); }
  }
  /* Bausteine */
  function tone(ty, f0, f1, t, d, v, out, o = {}) {
    const a = ac.createOscillator(), g = ac.createGain(); a.type = ty; a.frequency.setValueAtTime(f0, t); if (f1 !== f0) a.frequency.exponentialRampToValueAtTime(Math.max(12, f1), t + (o.slide || d)); if (o.det) a.detune.value = o.det;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .004)); if (o.hold) g.gain.setValueAtTime(v, t + o.hold); g.gain.exponentialRampToValueAtTime(.0004, t + d);
    let n = a; if (o.lp) { const f = ac.createBiquadFilter(); f.type = o.ft || 'lowpass'; f.Q.value = o.q || .8; f.frequency.setValueAtTime(o.lp, t); if (o.lp1) f.frequency.exponentialRampToValueAtTime(o.lp1, t + (o.ld || d)); n.connect(f); n = f; }
    n.connect(g); for (const x of [].concat(out)) g.connect(x); a.start(t); a.stop(t + d + .05);
  }
  function noise(ft, f0, f1, q, t, d, v, out, a = .003) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = ft; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + d); s.connect(f); f.connect(g); for (const x of [].concat(out)) g.connect(x); s.start(t, Math.random()); s.stop(t + d + .05);
  }
  /* Instrumente */
  const M = () => [song.d, song.r];
  const taiko = (t, v, f = 78) => { tone('sine', f * 1.9, f * .55, t, .55, v, M(), { slide: .16 }); noise('lowpass', 900, 120, .7, t, .12, v * .5, M()); };
  const rim = (t, v) => { noise('bandpass', 1700, 900, 3, t, .06, v, M()); tone('triangle', 420, 210, t, .07, v * .6, song.d); };
  const metal = (t, v) => { noise('highpass', 6500, 5200, .8, t, .09, v, M()); };
  const pluck = (t, m, v) => { const f = N(m); tone('triangle', f, f * .997, t, 1.5, v, M(), { a: .002 }); tone('sawtooth', f, f, t, .45, v * .5, M(), { lp: 3400, lp1: 300, a: .002 }); tone('square', f * 2.003, f * 2, t, .13, v * .16, song.d); };
  const bell = (t, m, v) => { const f = N(m);[[1, 1, 6], [2.01, .5, 4], [2.74, .42, 3.2], [3.76, .22, 2], [5.4, .14, 1.2]].forEach(([r, g, d]) => tone('sine', f * r, f * r * .998, t, d, v * g, M(), { a: .006 })); };
  const pad = (t, ms, d, v, lp = 520) => ms.forEach(m => [-8, 7].forEach(c => tone('sawtooth', N(m), N(m), t, d, v, song.r, { a: d * .35, hold: d * .6, lp, lp1: lp * 1.7, ld: d * .6, det: c })));
  const choir = (t, ms, d, v) => ms.forEach(m => [[640, 5], [1080, 7]].forEach(([f, q], i) => tone('sawtooth', N(m), N(m) * 1.002, t, d, v * (i ? .6 : 1), M(), { a: .16, hold: d * .7, lp: f, ft: 'bandpass', q, det: i * 9 - 4 })));
  const bass = (t, m, d, v) => { tone('sawtooth', N(m), N(m), t, d, v, song.d, { lp: 700, lp1: 110, q: 4 }); tone('sine', N(m), N(m), t, d * 1.2, v * 1.1, song.d); };
  const power = (t, m, d, v) => [0, 7, 12].forEach((k, i) => tone('sawtooth', N(m + k), N(m + k), t, d, v, song.ds, { det: i * 5 - 5, a: .003, hold: d * .5 }));
  const HIR = [50, 52, 53, 57, 58, 62, 64, 65, 69, 70, 74, 76];
  const CH = [[38, [50, 57, 62, 65]], [34, [50, 53, 58, 65]], [31, [50, 55, 58, 62]], [33, [49, 52, 57, 64]]], CB = [[38, [50, 57, 62, 65]], [39, [51, 55, 58, 63]], [38, [50, 53, 57, 62]], [33, [49, 52, 57, 61]]];
  const MEL = [[9, -1, -1, 8, -1, -1, 7, -1, 5, -1, -1, -1, 4, -1, 5, -1], [7, -1, -1, -1, 5, -1, 4, -1, 3, -1, -1, -1, -1, -1, 1, 2], [8, -1, 9, -1, 10, -1, -1, 9, -1, 8, -1, -1, 7, -1, -1, -1], [6, -1, -1, 7, -1, -1, 6, -1, 3, -1, -1, -1, -1, -1, -1, -1]];
  const MAJ = { 34: 1, 33: 1, 39: 1 }; // Dur-Akkorde: Terz, Quinte und Durchgang anpassen, sonst reibt der Bass
  const MELB = [[74, -1, -1, -1, 77, -1, 76, -1, 74, -1, -1, -1, 69, -1, -1, -1], [75, -1, -1, -1, 79, -1, 77, -1, 75, -1, -1, -1, 70, -1, -1, -1], [74, -1, -1, -1, 77, -1, 81, -1, 79, -1, 77, -1, 74, -1, -1, -1], [73, -1, -1, -1, 76, -1, -1, -1, 73, -1, -1, -1, 69, -1, 70, -1]];
  const OST = [0, 0, -9, 0, 12, 0, -9, 0, 1, 0, -9, 0, 8, -9, 7, 1];
  function sched() {
    if (!ac || ac.state !== 'running') return; if (next < ac.currentTime - .3) next = ac.currentTime + .05;
    while (next < ac.currentTime + .16) { tick(next, step); const bpm = { menu: 70, calm: 78, fight: 116, boss: 138, over: 56 }[mode]; next += 60 / bpm / 4; step++; }
  }
  function tick(t, s) {
    const b = s & 15, bar = s >> 4, bpm = { menu: 70, calm: 78, fight: 116, boss: 138, over: 56 }[mode], S = 60 / bpm / 4, B = S * 16, T = mode === 'boss' ? CB : CH, [r, ch] = T[(bar >> 1) & 3], hum = (Math.random() - .5) * .006;
    if (mode === 'menu' || mode === 'calm' || mode === 'over') {
      if (b === 0 && !(bar & 1)) { pad(t, ch, B * 2.1, .035, mode === 'over' ? 340 : 520); bass(t, r, B * 1.6, .16); }
      if (b === 0 && !(bar & 3)) bell(t, 50, .09);
      const m = MEL[bar & 3][b]; if (m >= 0 && mode !== 'over' && (bar & 7) > 1) pluck(t + hum, HIR[m] + (bar & 8 ? 12 : 0), .075 + (b ? 0 : .03));
      if (mode === 'over' && b === 0 && bar & 1) pluck(t, HIR[[7, 5, 4, 3][bar >> 1 & 3]], .1);
      if ((bar & 7) > 3 && (b === 0 || b === 10 || b === 11)) taiko(t, b ? .13 : .26, 62);
      if (mode === 'menu' && b === 8 && (bar & 3) === 3) choir(t, [ch[1] + 12, ch[3]], B * .9, .02);
    } else {
      const X = mode === 'boss', h = heat;
      if (b === 0 && !(bar & 1)) { pad(t, ch, B * 2, .026, 700); if (X || (bar & 7) > 3) choir(t, [ch[1], ch[2], ch[3] + (X ? 12 : 0)], B * 1.8, X ? .035 : .022); }
      let o = OST[b]; if (MAJ[r]) o = o === -9 ? -8 : o === 8 ? 7 : o === 1 && r !== 33 ? 2 : o; if (o > -10) bass(t, r + o, S * 1.5, b % 4 ? .14 : .2);
      if (b === 0 || b === 6 || b === 10 || (X && b === 3)) taiko(t, b ? .34 : .5, 80); if (b === 4 || b === 12) { taiko(t, .26, 128); noise('bandpass', 2300, 1300, .8, t, .16, .16, M()); }
      if (b % 2 === 0) metal(t, b % 4 ? .035 : .06); else if (h > .4 || X) metal(t, .025); if ((bar & 3) === 3 && b > 11) taiko(t, .22 + (b - 12) * .06, 150 - (b - 12) * 18); if (b === 14 || b === 7) rim(t, .11);
      if (X) { const m = MELB[(bar >> 1) & 3][b]; if (m > 0 && bar > 1) pluck(t + hum, m, .07); } else { const m = MEL[(bar >> 1) & 3][b]; if (m >= 0 && (bar & 7) > 1) pluck(t + hum, HIR[m] + 12, .06); }
      if (X || h > .6) { if (b % 8 === 0) power(t, r + 12, S * 7, .3); else if (X && (b === 6 || b === 11 || b === 14)) power(t, r + 12, S * 1.6, .28); }
      if (b === 0 && !(bar & 7)) bell(t, 38, .12);
    }
  }
  /* Geräusche */
  const last = {};
  const FX = {
    swing: (t, p = 1) => { noise('bandpass', 700 * p, 2600 * p, 1.3, t, .17, .34, bus.sfx, .05); noise('bandpass', 300, 900, 1, t, .2, .15, bus.sfx, .06); },
    heavy: t => { noise('bandpass', 300, 1700, 1.1, t, .34, .5, [bus.sfx, bus.revS], .12); tone('sawtooth', 90, 45, t, .3, .1, bus.sfx, { lp: 400 }); },
    hit: t => { noise('lowpass', 3800, 300, 1, t, .13, .5, bus.sfx); tone('sine', 190, 55, t, .14, .4, bus.sfx); noise('bandpass', 5200, 2400, 4, t, .07, .22, [bus.sfx, bus.revS]); },
    crit: t => { FX.hit(t); tone('triangle', 1250, 620, t, .25, .12, [bus.sfx, bus.revS]); noise('lowpass', 900, 90, 1, t, .3, .5, bus.sfx); },
    kill: t => { noise('lowpass', 1600, 120, 2, t, .4, .45, [bus.sfx, bus.revS]); tone('sine', 130, 34, t, .4, .45, bus.sfx); tone('sawtooth', 210, 70, t, .45, .07, bus.revS, { lp: 800, ft: 'bandpass', q: 3 }); },
    bloom: t => { [62, 65, 69, 70, 74, 77, 81].forEach((m, i) => { tone('sine', N(m + 12), N(m + 12), t + i * .05, 1.4, .1, [bus.sfx, bus.revS], { a: .01 }); tone('triangle', N(m), N(m), t + i * .05, .8, .06, bus.revS); }); noise('highpass', 2500, 7000, .7, t, .9, .12, [bus.sfx, bus.revS], .3); tone('sine', 70, 36, t, .9, .5, bus.sfx); },
    petal: t => { const m = pick([74, 77, 81, 82, 86]); tone('sine', N(m), N(m), t, .7, .09, [bus.sfx, bus.revS], { a: .01 }); noise('highpass', 3000, 6000, .7, t, .25, .09, bus.sfx, .06); },
    squirt: (t, p = 1) => { noise('bandpass', 2600 * p, 900 * p, 2.2, t, .1, .2, bus.sfx, .005); tone('sine', 620 * p, 240 * p, t, .07, .07, bus.sfx); }, splash: t => { noise('lowpass', 2800, 400, .8, t, .26, .3, [bus.sfx, bus.revS]); tone('sine', 420, 120, t, .14, .12, bus.sfx); }, pump: t => { noise('bandpass', 700, 1500, 3, t, .09, .28, bus.sfx, .02); tone('triangle', 240, 340, t, .08, .08, bus.sfx); }, tick: t => tone('square', 880, 880, t, .05, .035, bus.sfx, { lp: 2400 }),
    orb: t => { tone('sine', 520, 210, t, .16, .12, bus.sfx); tone('triangle', 1040, 420, t, .1, .05, [bus.sfx, bus.revS]); }, holo: t => { [62, 69, 74, 81].forEach((m, i) => tone('sine', N(m + 12), N(m + 12), t + i * .035, .35, .05, [bus.sfx, bus.revS])); noise('bandpass', 1800, 5200, 2, t, .25, .06, bus.sfx, .08); },
    dodge: t => noise('bandpass', 500, 1500, .8, t, .24, .3, bus.sfx, .05),
    perfect: t => { tone('sine', N(86), N(86), t, 1, .14, [bus.sfx, bus.revS]); tone('sine', N(93), N(93), t + .05, 1, .1, [bus.sfx, bus.revS]); noise('lowpass', 500, 80, 1, t, .7, .3, bus.sfx, .2); },
    hurt: t => { tone('sawtooth', 170, 80, t, .22, .24, bus.sfx, { lp: 900 }); noise('lowpass', 1100, 150, 1, t, .2, .5, bus.sfx); },
    growl: t => { const f = rnd(62, 105); tone('sawtooth', f, f * .62, t, rnd(.5, .9), .1, [bus.sfx, bus.revS], { lp: rnd(420, 800), ft: 'bandpass', q: 4, a: .09 }); },
    roar: t => { for (let i = 0; i < 4; i++) tone('sawtooth', 58 + i * 17, 30 + i * 6, t, 1.7, .2, [bus.sfx, bus.revS], { lp: 420 + i * 260, ft: 'bandpass', q: 3, a: .15 }); noise('lowpass', 900, 80, 1, t, 1.6, .4, [bus.sfx, bus.revS], .1); },
    dig: t => { noise('lowpass', 340, 120, .6, t, .3, .1, bus.sfx); noise('bandpass', 1500, 600, .7, t + .05, .16, .02, bus.sfx); },
    donner: t => { noise('highpass', 5200, 900, .5, t, .13, .42, [bus.sfx, bus.revS]); noise('lowpass', 900, 70, .7, t + .03, .55, .5, [bus.sfx, bus.revS]); tone('sine', 150, 34, t, .42, .55, bus.sfx); tone('triangle', 1760, 520, t, .16, .1, [bus.sfx, bus.revS]); },
    slam: t => { tone('sine', 110, 26, t, .8, .8, bus.sfx); noise('lowpass', 1400, 60, .8, t, .6, .7, [bus.sfx, bus.revS]); },
    warn: t => { tone('square', 620, 580, t, .1, .05, bus.sfx, { lp: 1500 }); },
    throw: t => noise('bandpass', 1300, 500, 2, t, .2, .25, bus.sfx, .03),
    vine: t => { for (let i = 0; i < 5; i++) noise('bandpass', 260 + i * 130, 800, 5, t + i * .05, .14, .3, [bus.sfx, bus.revS]); tone('sine', 90, 45, t, .4, .4, bus.sfx); },
    drain: t => { noise('bandpass', 400, 2800, 1.4, t, .4, .5, [bus.sfx, bus.revS], .14); tone('sawtooth', N(50), N(62), t, .5, .12, [bus.sfx, bus.revS], { lp: 1200 }); },
    spin: t => { for (let i = 0; i < 4; i++) noise('bandpass', 500, 1900, 1.4, t + i * .15, .2, .32, bus.sfx, .07); },
    moon: t => { bell(t, 38, .3); choirS(t); tone('sine', 50, 24, t, 2.2, .7, bus.sfx); },
    blade: t => { noise('bandpass', 4200, 900, 3, t, .16, .3, [bus.sfx, bus.revS]); tone('sine', 140, 50, t, .2, .35, bus.sfx); },
    pick: t => [69, 74, 77, 81].forEach((m, i) => tone('triangle', N(m), N(m), t + i * .06, .4, .15, [bus.sfx, bus.revS])),
    level: t => [62, 65, 69, 74].forEach((m, i) => { tone('triangle', N(m), N(m), t + i * .09, 1, .14, [bus.sfx, bus.revS]); tone('sine', N(m + 12), N(m + 12), t + i * .09, 1.2, .08, bus.revS); }),
    round: t => { bell(t, 33, .4); bell(t + .02, 45, .2);[0, .5, 1].forEach(d => { tone('sine', 150, 40, t + d, .6, .5, [bus.sfx, bus.revS], { slide: .18 }); }); },
    heal: t => [74, 81].forEach((m, i) => tone('sine', N(m), N(m), t + i * .07, .5, .07, [bus.sfx, bus.revS], { a: .02 })),
    step: t => noise('lowpass', 420, 150, .8, t, .07, .09, bus.sfx),
    dead: t => { bell(t, 26, .5); tone('sawtooth', 120, 30, t, 2.4, .2, [bus.sfx, bus.revS], { lp: 500 }); },
    ui: t => { tone('triangle', N(69), N(69), t, .09, .16, bus.ui); }, ok: t => { tone('triangle', N(62), N(62), t, .1, .2, bus.ui); tone('triangle', N(69), N(69), t + .06, .22, .18, bus.ui); }, no: t => tone('square', 110, 90, t, .14, .1, bus.ui, { lp: 700 }),
    learn: t => { [50, 57, 62, 65, 69].forEach((m, i) => { tone('triangle', N(m + 12), N(m + 12), t + i * .06, 1.1, .13, bus.ui); tone('sine', N(m + 24), N(m + 24), t + i * .06, .9, .05, bus.ui); }); }
  };
  const choirS = t => [50, 57, 62, 65].forEach(m => tone('sawtooth', N(m), N(m), t, 2.4, .05, [bus.sfx, bus.revS], { a: .2, lp: 760, ft: 'bandpass', q: 5 }));
  return {
    init, set, vol, play(n, p) { if (G.quiet && n !== 'ui' && n !== 'learn' && n !== 'no' && n !== 'ok' && n !== 'tick') return; if (!ac || ac.state !== 'running') return; const t = ac.currentTime; if (t - (last[n] || 0) < (n === 'growl' ? .7 : .035)) return; last[n] = t; FX[n](t + .001, p); },
    mode(m) { if (m === mode) return; mode = m; if (ac && song) change(m === 'boss' || m === 'fight'); else step = 0; }, heat(h) { heat = h; },
    pause(p) { if (!ac) return; p ? ac.suspend() : ac.resume(); }, get on() { return !!ac && ac.state === 'running'; }, FX, get ctx() { return ac; }
  };
})();
