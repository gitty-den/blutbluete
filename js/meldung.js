/* Fehler mitschreiben und Feedback einsammeln */
'use strict';
const VERSION = 'Alpha 1', FB_REPO = 'https://github.com/gitty-den/blutbluete/issues/new';
const Report = (() => {
  let L = [], bad = 0, shown = 0; try { L = JSON.parse(localStorage.getItem('blutbluete-fehler') || '[]').slice(-8); if (!Array.isArray(L)) L = []; } catch (e) { L = []; }
  const wo = () => { try { return typeof run !== 'undefined' && run ? `Karte ${run.stage} ${World.th.id}/${run.goal ? run.goal.k : '-'}, ${run.arm}, Stufe ${run.lvl}, ${run.time | 0}s${run.ueb ? ', Übung' : ''}` : 'Menü'; } catch (e) { return '?'; } };
  function log(m, st) { const k = String(m).slice(0, 180), s = String(st || '').split('\n').slice(0, 4).map(x => x.trim().replace(/https?:\/\/[^ )]*\/(js\/)?/g, '')).join(' < ').slice(0, 420), o = L.find(q => q.k === k && q.s === s); if (o) o.n++; else { L.push({ k, s, n: 1, w: wo(), v: VERSION, t: new Date().toISOString().slice(0, 16) }); if (L.length > 8) L.shift(); } if (!o || o.n < 4 || o.n % 200 === 0) { try { localStorage.setItem('blutbluete-fehler', JSON.stringify(L)); } catch (e) { } } }
  addEventListener('error', e => { if (e.message && !/ResizeObserver/.test(e.message)) log(e.message, e.error && e.error.stack || (e.filename || '').split('/').pop() + ':' + e.lineno); });
  addEventListener('unhandledrejection', e => { const r = e.reason; if (r && r.name === 'NotAllowedError') return; log('Promise: ' + (r && r.message || r), r && r.stack); });
  function crash(e) { log(e && e.message || e, e && e.stack); if (++bad > 25 && !shown) { shown = 1; bad = 0; try { UI.crash(); } catch (x) { } } } // hängt das Spiel fest, erscheint der Hinweis einmal
  const good = () => { if (bad) bad -= .5; };
  function info() { let g = ''; try { const gl = R3.gl, x = gl.getExtension('WEBGL_debug_renderer_info'); g = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { } const r = document.getElementById('root'); return [`${VERSION}, ${Lang.en ? 'en' : 'de'}, Stand ${Meta.no + 1}, ${G.touch ? 'Touch' : 'Tastatur/Controller'}`, `${r.clientWidth}x${r.clientHeight} @${(devicePixelRatio || 1).toFixed(1)}, ${Math.round(1000 / Math.max(1, fAvg))} FPS`, String(navigator.userAgent).slice(0, 170), String(g).slice(0, 90), 'Ort: ' + (Report.at || wo()), ...(L.length ? ['Fehler:', ...L.slice(-4).map(q => `- ${q.n}x ${q.k} | ${q.w} | ${q.s}`)] : [])].filter(Boolean).join('\n'); }
  const body = (art, tx) => `[${art}] ${tx.trim()}\n\n---\n${info()}`;
  const url = (art, tx) => FB_REPO + '?title=' + encodeURIComponent(`[${art}] ` + tx.trim().split('\n')[0].slice(0, 70)) + '&body=' + encodeURIComponent(body(art, tx).slice(0, 3500));
  async function send(art, tx) { const c = window.claude; if (!c || !c.use) return false; try { const [db, user] = await Promise.all([c.use('db'), c.use('user')]), id = await user.id(); if (!db || !id) return false; await db.doc('data/users/' + id + '/fb' + Date.now().toString(36)).set({ art, tx: tx.slice(0, 3000), info: info().slice(0, 3000), at: new Date().toISOString() }); return true; } catch (e) { log('Feedback: ' + e.message, e.stack); return false; } }
  return { log, crash, good, body, url, send, wo, get list() { return L; }, here: () => !!(window.claude && window.claude.use) };
})();
