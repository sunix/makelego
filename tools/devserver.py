#!/usr/bin/env python3
"""Serveur de développement MakeLego : sert site/ avec rechargement automatique.

- aucun cache HTTP (chaque requête relit le fichier sur disque) ;
- le service worker est désactivé en local (sinon il servirait d'anciennes versions) ;
- dès qu'un fichier de site/ change, les pages ouvertes se rechargent.

Usage : python3 tools/devserver.py [port]   (Ctrl-C pour arrêter)
"""
import http.server, os, socketserver, sys, threading, time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site')
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765

# Injecté dans les pages HTML : coupe le service worker et écoute les changements.
SNIPPET = b"""<script>
(async () => {
  if ('serviceWorker' in navigator) {
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    for (const k of await caches.keys()) await caches.delete(k);
  }
  const es = new EventSource('/__live');
  es.onmessage = (e) => { if (e.data === 'reload') location.reload(); };
})();
</script>"""

# Remplace sw.js : un service worker qui se désinstalle tout seul.
KILL_SW = b"""self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  await self.registration.unregister();
});
"""


def snapshot():
    state = {}
    for d, _, files in os.walk(ROOT):
        for f in files:
            p = os.path.join(d, f)
            try:
                state[p] = os.stat(p).st_mtime_ns
            except OSError:
                pass
    return state


version = 0
cond = threading.Condition()


def watch():
    global version
    last = snapshot()
    while True:
        time.sleep(0.5)
        cur = snapshot()
        if cur != last:
            changed = sorted({os.path.relpath(p, ROOT) for p in set(cur) ^ set(last) | {p for p in cur if last.get(p) != cur[p]}})
            print('↻ modifié :', ', '.join(changed[:5]) + (' …' if len(changed) > 5 else ''), flush=True)
            last = cur
            with cond:
                version += 1
                cond.notify_all()


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, fmt, *args):
        if args and str(args[1]) not in ('200', '304'):
            super().log_message(fmt, *args)

    def send_bytes(self, body, ctype):
        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split('?')[0].split('#')[0]
        if path == '/__live':
            return self.live()
        if path.endswith('/sw.js'):
            return self.send_bytes(KILL_SW, 'text/javascript')
        if path.endswith('/') or path.endswith('.html'):
            fs = self.translate_path(path)
            if os.path.isdir(fs):
                fs = os.path.join(fs, 'index.html')
            if os.path.isfile(fs):
                with open(fs, 'rb') as f:
                    html = f.read()
                html = html.replace(b'</body>', SNIPPET + b'</body>', 1) if b'</body>' in html else html + SNIPPET
                return self.send_bytes(html, 'text/html; charset=utf-8')
        return super().do_GET()

    def live(self):
        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream')
        self.end_headers()
        seen = version
        try:
            while True:
                with cond:
                    cond.wait(timeout=15)
                    v = version
                if v != seen:
                    seen = v
                    self.wfile.write(b'data: reload\n\n')
                else:
                    self.wfile.write(b': ping\n\n')
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            pass


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == '__main__':
    threading.Thread(target=watch, daemon=True).start()
    with Server(('127.0.0.1', PORT), Handler) as srv:
        print(f'MakeLego en local → http://127.0.0.1:{PORT}/   (rechargement auto, Ctrl-C pour arrêter)', flush=True)
        try:
            srv.serve_forever()
        except KeyboardInterrupt:
            print('\nServeur arrêté.')
