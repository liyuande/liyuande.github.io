"""Serve Yuan Li's homepage and its owner-only analytics on separate local ports."""

import argparse
import base64
import os
import re
import secrets
import sqlite3
import sys
import threading
import time
from contextlib import closing
from datetime import datetime, timedelta, timezone
from html import escape
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parent
BEIJING = timezone(timedelta(hours=8))
RETENTION = 30 * 86400
FILES = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/styles.css": ("styles.css", "text/css; charset=utf-8"),
    "/navigation.js": ("navigation.js", "text/javascript; charset=utf-8"),
    "/assets/yuan-li.jpg": ("assets/yuan-li.jpg", "image/jpeg"),
}
BOT = re.compile(r"bot\b|crawler|spider|slurp|bingpreview", re.I)


def prune(db, now):
    db.execute("DELETE FROM visits WHERE visited_at <= ?", (now - RETENTION,))


def initialize(database):
    with closing(sqlite3.connect(database)) as db, db:
        db.execute("PRAGMA secure_delete = ON")
        db.executescript("""
            CREATE TABLE IF NOT EXISTS daily (day TEXT PRIMARY KEY, views INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS visits (visited_at INTEGER NOT NULL, ip TEXT NOT NULL);
            CREATE INDEX IF NOT EXISTS visits_time ON visits(visited_at);
        """)
        prune(db, int(time.time()))


def record(database, ip):
    now = int(time.time())
    day = datetime.fromtimestamp(now, BEIJING).date().isoformat()
    with closing(sqlite3.connect(database)) as db, db:
        db.execute("INSERT INTO daily VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET views = views + 1", (day,))
        db.execute("INSERT INTO visits VALUES (?, ?)", (now, ip))


def owner_password(path):
    if not path.exists():
        key = secrets.token_urlsafe(24)
        with path.open("x", encoding="ascii") as stream:
            stream.write(key + "\n")
    password = path.read_text(encoding="ascii").strip()
    if not password:
        raise ValueError(f"Empty password file: {path}")
    return password


def dashboard(database):
    now = int(time.time())
    today = datetime.fromtimestamp(now, BEIJING).date()
    with closing(sqlite3.connect(database)) as db, db:
        prune(db, now)
        counts = dict(db.execute("SELECT day, views FROM daily WHERE day BETWEEN ? AND ?",
                                 ((today - timedelta(days=29)).isoformat(), today.isoformat())))
        visits = db.execute("SELECT visited_at, ip FROM visits ORDER BY visited_at DESC, rowid DESC LIMIT 100").fetchall()
    rows = []
    for offset in range(30):
        day = (today - timedelta(days=offset)).isoformat()
        rows.append(f"<tr><td>{day}</td><td>{counts.get(day, 0)}</td></tr>")
    recent = []
    for stamp, ip in visits:
        local = datetime.fromtimestamp(stamp, BEIJING).strftime("%Y-%m-%d %H:%M:%S")
        recent.append(f"<tr><td>{local}</td><td>{escape(ip)}</td></tr>")
    if not recent:
        recent.append('<tr><td colspan="2">No visits recorded yet.</td></tr>')
    return f"""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Homepage analytics</title>
<style>
* {{box-sizing:border-box}} body {{font:1rem/1.55 system-ui,sans-serif;color:#27313a;
max-width:64rem;margin:2.5rem auto;padding:0 1rem}} h1,h2 {{line-height:1.2}}
h2 {{font-size:1.2rem}} main {{display:grid;grid-template-columns:1fr 1.4fr;gap:2rem}}
table {{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}}
th,td {{text-align:left;padding:.35rem .5rem;border-bottom:1px solid #dae0e3;overflow-wrap:anywhere}}
th {{background:#edf2f5}} @media(max-width:44rem) {{main {{grid-template-columns:1fr}}}}
</style><h1>Homepage analytics</h1><p>Today: <strong>{counts.get(today.isoformat(), 0)} page views</strong>
 &middot; Beijing time (UTC+8)</p><main><section><h2>Daily views · last 30 days</h2>
<table><tr><th>Date</th><th>Views</th></tr>{''.join(rows)}</table></section>
<section><h2>Latest visits</h2><table><tr><th>Time</th><th>Source IP</th></tr>{''.join(recent)}
</table><p>Up to 100 visits from the past 30 days.</p></section></main></html>""".encode()


class LocalHandler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Keep raw request paths and IPs out of console logs.

    def respond(self, status, body=b"", content_type="text/plain", **headers):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        for name, value in headers.items():
            self.send_header(name, value)
        self.end_headers()
        if self.command != "HEAD" and body:
            self.wfile.write(body)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        port = self.server.server_port
        if self.headers.get("Host", "").lower() not in (f"127.0.0.1:{port}", f"localhost:{port}"):
            return self.respond(403)
        self.serve_path(urlsplit(self.path).path)


class Homepage(LocalHandler):
    def serve_path(self, path):
        if path not in FILES:
            return self.respond(404)
        filename, mime = FILES[path]
        body = (ROOT / filename).read_bytes()
        self.respond(200, body, mime)
        if self.command == "GET" and filename == "index.html" and not BOT.search(self.headers.get("User-Agent", "")):
            try:
                record(self.server.database, self.client_address[0])
            except sqlite3.Error as error:
                print(f"Page view could not be saved: {error}", file=sys.stderr, flush=True)


class Admin(LocalHandler):
    def serve_path(self, path):
        if not secrets.compare_digest(self.headers.get("Authorization", "").encode("latin-1"), self.server.auth):
            return self.respond(401, **{"WWW-Authenticate": 'Basic realm="Homepage analytics"'})
        if path != "/":
            return self.respond(404)
        self.respond(200, dashboard(self.server.database), "text/html; charset=utf-8",
                     **{"Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    default_dir = Path(os.getenv("LOCALAPPDATA") or Path.home() / ".local" / "share") / "YuanLiHomepage"
    parser.add_argument("--data-dir", type=Path, default=default_dir)
    parser.add_argument("--site-port", type=int, default=8765)
    parser.add_argument("--admin-port", type=int, default=8766)
    args = parser.parse_args()
    data = args.data_dir.resolve()
    if data.is_relative_to(ROOT):
        parser.error("Choose a private data directory outside the site checkout.")
    with ThreadingHTTPServer(("127.0.0.1", args.site_port), Homepage) as site, \
         ThreadingHTTPServer(("127.0.0.1", args.admin_port), Admin) as admin:
        data.mkdir(mode=0o700, parents=True, exist_ok=True)
        database = data / "analytics.sqlite3"
        initialize(database)
        password_file = data / "admin-password.txt"
        admin.auth = b"Basic " + base64.b64encode(("admin:" + owner_password(password_file)).encode())
        admin.database = site.database = database
        for server in (site, admin):
            threading.Thread(target=server.serve_forever, daemon=True).start()
        print(f"Homepage: http://127.0.0.1:{site.server_port}/\nAdmin: http://127.0.0.1:{admin.server_port}/"
              f"\nUsername: admin\nPassword file: {password_file}", flush=True)
        try:
            while True:
                time.sleep(3600)
                with closing(sqlite3.connect(database)) as db, db:
                    prune(db, int(time.time()))
        except KeyboardInterrupt:
            pass
        finally:
            for server in (site, admin):
                server.shutdown()


if __name__ == "__main__":
    main()
