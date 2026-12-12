#!/usr/bin/env python3
"""NEON BREACH 用の小さな静的サーバー（Python標準ライブラリのみ）。

使い方:
    python3 tools/server.py            # http://127.0.0.1:8080/
    python3 tools/server.py --port 9000
    python3 tools/server.py --host 0.0.0.0 --port 8080
"""
import argparse
import functools
import http.server
import socketserver
import sys
import threading
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript',
        '.mjs': 'text/javascript',
        '.json': 'application/json',
        '.woff2': 'font/woff2',
        '.css': 'text/css',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
    }

    def end_headers(self):
        # JSONやJSを編集したら、すぐに反映されるようにキャッシュを無効化
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def log_message(self, fmt, *args):
        if '--verbose' in sys.argv:
            super().log_message(fmt, *args)


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    parser = argparse.ArgumentParser(description='NEON BREACH local server')
    parser.add_argument('--port', type=int, default=8080)
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--no-open', action='store_true', help='ブラウザを自動で開かない')
    parser.add_argument('--verbose', action='store_true')
    parser.add_argument('--ready-file', default=None, help='起動完了後にポート番号を書き出すファイル')
    args = parser.parse_args()

    handler = functools.partial(Handler, directory=str(ROOT))
    try:
        httpd = Server((args.host, args.port), handler)
    except OSError as err:
        print(f'ポート {args.port} を開けませんでした: {err}')
        print('別のポートを試してください: python3 tools/server.py --port 8090')
        return 1

    ready_path = Path(args.ready_file) if args.ready_file else None
    if ready_path:
        try:
            ready_path.write_text(str(httpd.server_address[1]), encoding='utf-8')
        except OSError as err:
            print(f'起動通知ファイルを書き込めません: {err}')

    url = f'http://{"127.0.0.1" if args.host in ("0.0.0.0", "") else args.host}:{args.port}/'
    print('=' * 52)
    print('  NEON BREACH — ローカルサーバー起動')
    print(f'  {url}')
    print('  終了するには Ctrl+C')
    print('=' * 52)
    if not args.no_open:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print('\nサーバーを停止しました。')
    finally:
        httpd.server_close()
        if ready_path:
            try:
                ready_path.unlink()
            except OSError:
                pass
    return 0


if __name__ == '__main__':
    sys.exit(main())
