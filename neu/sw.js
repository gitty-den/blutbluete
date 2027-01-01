// Das Spiel liegt jetzt eine Ebene höher: dieser alte Helfer meldet sich selbst ab
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(registration.unregister()));
