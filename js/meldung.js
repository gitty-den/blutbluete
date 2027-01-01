/* Fehler mitschreiben und Feedback einsammeln */
'use strict';
const VERSION = 'Alpha 1';
// Öffentlicher Schlüssel: darf nur die Funktion zum Einwerfen aufrufen, lesen kann damit niemand
const POST = { url: 'https://puztckumhkjonjhxgnpe.supabase.co/rest/v1/rpc/blut_feedback_senden', key: 'sb_publishable_VUwxdG9UZew58MqWMYSd_g_jbjfBzx6', box: 'blutneu-post' };
const Report = (() => {
  let L = [], bad = 0, shown = 0; try { L = JSON.parse(localStorage.getItem('blutneu-fehler') || '[]').slice(-8); if (!Array.isArray(L)) L = []; } catch (e) { L = []; }
  const wo = () => { try { return typeof run !== 'undefined' && run ? `Karte ${run.stage} ${World.th.id}/${run.goal ? run.goal.k : '-'}, ${run.arm}, Stufe ${run.lvl}, ${run.time | 0}s${run.ueb ? ', Übung' : ''}` : 'Menü'; } catch (e) { return '?'; } };
  function log(m, st) { const k = String(m).slice(0, 180), s = String(st || '').split('\n').slice(0, 4).map(x => x.trim().replace(/https?:\/\/[^ )]*\/(js\/)?/g, '')).join(' < ').slice(0, 420), o = L.find(q => q.k === k && q.s === s); if (o) o.n++; else { L.push({ k, s, n: 1, w: wo(), v: VERSION, t: new Date().toISOString().slice(0, 16) }); if (L.length > 8) L.shift(); } if (!o || o.n < 4 || o.n % 200 === 0) { try { localStorage.setItem('blutneu-fehler', JSON.stringify(L)); } catch (e) { } } }
  addEventListener('error', e => { if (e.message && !/ResizeObserver/.test(e.message)) log(e.message, e.error && e.error.stack || (e.filename || '').split('/').pop() + ':' + e.lineno); });
  addEventListener('unhandledrejection', e => { const r = e.reason; if (r && r.name === 'NotAllowedError') return; log('Promise: ' + (r && r.message || r), r && r.stack); });
  function crash(e) { log(e && e.message || e, e && e.stack); if (++bad > 25 && !shown) { shown = 1; bad = 0; try { UI.crash(); } catch (x) { } } } // hängt das Spiel fest, erscheint der Hinweis einmal
  const good = () => { if (bad) bad -= .5; };
  function info() { let g = ''; try { const gl = R3.gl, x = gl.getExtension('WEBGL_debug_renderer_info'); g = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { } const r = document.getElementById('root'); return [`${VERSION}, ${Lang.en ? 'en' : 'de'}, Stand ${Meta.no + 1}, ${G.touch ? 'Touch' : 'Tastatur/Controller'}`, `${r.clientWidth}x${r.clientHeight} @${(devicePixelRatio || 1).toFixed(1)}, ${Math.round(1000 / Math.max(1, fAvg))} FPS`, String(navigator.userAgent).slice(0, 170), String(g).slice(0, 90), 'Ort: ' + (Report.at || wo()), ...(L.length ? ['Fehler:', ...L.slice(-4).map(q => `- ${q.n}x ${q.k} | ${q.w} | ${q.s}`)] : [])].filter(Boolean).join('\n'); }
  /* Briefkasten: direkt senden, ohne Netz merken und beim nächsten Start nachreichen */
  const load = () => { try { const a = JSON.parse(localStorage.getItem(POST.box) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const save = a => { try { localStorage.setItem(POST.box, JSON.stringify(a.slice(-10))); return true; } catch (e) { return false; } };
  const neuId = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = [...b].map(x => x.toString(16).padStart(2, '0')).join(''); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); };
  async function raus(m) {
    const c = window.claude; if (c && c.use) { const [db, user] = await Promise.all([c.use('db'), c.use('user')]), id = user && await user.id(); if (!db || !id) throw Error('kein Zugang'); await db.doc('data/users/' + id + '/fb' + m.id).set(m); return; }
    const ab = new AbortController(), t = setTimeout(() => ab.abort(), 10000);
    try { const r = await fetch(POST.url, { method: 'POST', headers: { apikey: POST.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: m.id, p_art: m.art, p_text: m.tx, p_info: m.info }), signal: ab.signal, referrerPolicy: 'no-referrer' }); if (!r.ok) throw Error('Status ' + r.status); } finally { clearTimeout(t); }
  }
  // 'ok' angekommen, 'wartet' gemerkt, '' verloren (Text bleibt im Feld stehen)
  async function send(art, tx) { const m = { id: neuId(), art, tx: tx.trim().slice(0, 3000), info: info().slice(0, 3000), at: new Date().toISOString() }; try { await raus(m); return 'ok'; } catch (e) { return save([...load(), m]) ? 'wartet' : ''; } }
  let busy = false; async function nach() { if (busy) return; busy = true; try { for (const m of load()) { await raus(m); save(load().filter(x => x.id !== m.id)); } } catch (e) { } busy = false; }
  addEventListener('load', () => setTimeout(nach, 4000)); addEventListener('online', nach);
  return { log, crash, good, send, nach, wo, get list() { return L; } };
})();
