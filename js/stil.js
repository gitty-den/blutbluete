/* Grafikstil: "klar" (feine Details) oder "pixel" (der bisherige Look). Wird einmal beim Start gelesen. */
'use strict';
const STIL = (() => { let v = null; try { v = localStorage.getItem('blutbluete-stil'); } catch (e) { } if (/stil=pixel/.test(location.hash)) v = 'pixel'; else if (/stil=klar/.test(location.hash)) v = 'klar'; return v === 'pixel' ? 'pixel' : 'klar'; })();
const HD = STIL === 'klar';
document.documentElement.classList.toggle('hd', HD);
function setStil(v) { let ok = false; try { localStorage.setItem('blutbluete-stil', v); ok = localStorage.getItem('blutbluete-stil') === v; } catch (e) { } if (ok) { if (location.hash) history.replaceState(null, '', location.pathname + location.search); } else location.hash = 'stil=' + v; location.reload(); }
