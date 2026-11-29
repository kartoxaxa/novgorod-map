from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

CSP = (
    "default-src 'self'; "
    "script-src 'self' https://evamaps.ru; "
    "style-src 'self' 'unsafe-inline' https://evamaps.ru; "
    "img-src 'self' data: blob: https:; "
    "connect-src 'self' https://evamaps.ru https://api.evamaps.ru "
    "https://tiles.evamaps.ru https://nominatim.openstreetmap.org; "
    "font-src 'self' https://evamaps.ru data:; "
    "worker-src 'self' blob:; "
    "object-src 'none'; base-uri 'self'; form-action 'self'; "
    "frame-src 'none'; frame-ancestors 'none'"
)

BLOCKED_PREFIXES = ('/.git', '/tools', '/source-maps')


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin')
        self.send_header('Permissions-Policy', 'geolocation=(), camera=(), microphone=()')
        self.send_header('Content-Security-Policy', CSP)
        super().end_headers()

    def send_head(self):
        path = urlsplit(self.path).path
        if any(path == prefix or path.startswith(prefix + '/') for prefix in BLOCKED_PREFIXES):
            self.send_error(404, 'Not Found')
            return None
        return super().send_head()


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 8000), NoCacheHandler)
    print('Server: http://localhost:8000')
    server.serve_forever()
