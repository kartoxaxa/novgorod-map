import json
import os
import socket
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urlsplit(self.path)
        if parsed.path == '/api/rag':
            self.handle_rag(parsed)
            return
        super().do_GET()

    def handle_rag(self, parsed):
        name = (parse_qs(parsed.query).get('name') or [''])[0].strip()
        hint = (parse_qs(parsed.query).get('hint') or [''])[0].strip() or None
        lang = (parse_qs(parsed.query).get('lang') or ['ru'])[0].strip().lower()
        if not name:
            self.send_json(400, {'error': 'Не указано название населённого пункта'})
            return
        try:
            from rag.summarizer import summarize
            result = summarize(name, hint, lang)
            if not result or result.get('summary') is None:
                self.send_json(200, {
                    'summary': None,
                    'pages': [],
                    'message': 'В справочнике точных упоминаний не найдено',
                })
                return
            self.send_json(200, result)
        except Exception as error:
            # Фронтенд в этом случае покажет локальную выборку из ate.json.
            self.send_json(503, {'error': str(error)})


def local_ip():
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.connect(('8.8.8.8', 80))
        ip = sock.getsockname()[0]
        sock.close()
        return ip
    except OSError:
        return '127.0.0.1'


if __name__ == '__main__':
    host = '0.0.0.0'
    port = int(os.environ.get('PORT', '8000'))
    server = ThreadingHTTPServer((host, port), NoCacheHandler)
    print('Server: http://localhost:%d' % port)
    print('Phone (same Wi-Fi): http://%s:%d' % (local_ip(), port))
    print('Neural summary: /api/rag?name=...')
    server.serve_forever()
