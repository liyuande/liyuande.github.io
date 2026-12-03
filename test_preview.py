"""End-to-end checks for the private preview using temporary ports and data."""

import base64
import http.client
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from urllib.parse import urlsplit


class PreviewTest(unittest.TestCase):
    def start(self, data):
        server = subprocess.Popen(
            [sys.executable, str(Path(__file__).with_name("preview.py")), "--data-dir", str(data),
             "--site-port", "0", "--admin-port", "0"], stdout=subprocess.PIPE, text=True)
        self.addCleanup(server.stdout.close)
        self.addCleanup(server.wait, 10)
        self.addCleanup(server.terminate)
        ports = []
        for _ in range(2):
            ports.append(urlsplit(server.stdout.readline().split(maxsplit=1)[1].strip()).port)
        return server, *ports

    def request(self, port, path="/", method="GET", **headers):
        with closing(http.client.HTTPConnection("127.0.0.1", port, timeout=5)) as conn:
            conn.request(method, path, headers=headers)
            response = conn.getresponse()
            return response.status, response.read()

    def test_private_reports_and_counting(self):
        with tempfile.TemporaryDirectory() as directory:
            data = Path(directory)
            server, site, admin = self.start(data)
            password = (data / "admin-password.txt").read_text().strip()
            auth = {"Authorization": "Basic " + base64.b64encode(f"admin:{password}".encode()).decode()}
            self.assertEqual(self.request(admin)[0], 401)
            self.assertEqual(self.request(admin, Authorization="Basic wrong")[0], 401)
            self.assertEqual(self.request(admin, Host="other.invalid", **auth)[0], 403)
            for path in ("/admin", "/analytics.sqlite3", "/admin-password.txt", "/preview.py"):
                self.assertEqual(self.request(site, path)[0], 404)
            for path in ("/styles.css", "/assets/yuan-li.jpg", "/navigation.js"):
                self.assertEqual(self.request(site, path)[0], 200)
            self.assertEqual(self.request(site, method="HEAD")[0], 200)
            self.assertEqual(self.request(site, **{"User-Agent": "Googlebot/2.1"})[0], 200)
            with ThreadPoolExecutor(max_workers=4) as pool:
                visits = list(pool.map(lambda _: self.request(site, "/index.html?ref=test",
                                  **{"X-Forwarded-For": "192.0.2.10"}), range(8)))
            self.assertTrue(all(status == 200 for status, _ in visits))
            for _ in range(40):
                status, page = self.request(admin, **auth)
                if b"8 page views" in page:
                    break
                time.sleep(0.05)
            self.assertEqual(status, 200)
            self.assertIn(b"8 page views", page)
            self.assertEqual(page.count(b"<td>127.0.0.1</td>"), 8)
            self.assertNotIn(b"192.0.2.10", page)
            server.terminate()
            server.wait(10)
            with closing(sqlite3.connect(data / "analytics.sqlite3")) as db, db:
                db.execute("INSERT INTO visits VALUES (0, '192.0.2.1')")
            restarted, _, admin = self.start(data)
            status, page = self.request(admin, **auth)
            self.assertEqual(status, 200)
            self.assertIn(b"8 page views", page)
            with closing(sqlite3.connect(data / "analytics.sqlite3")) as db:
                self.assertEqual(db.execute("SELECT COUNT(*) FROM visits").fetchone()[0], 8)
            restarted.terminate()
            restarted.wait(10)


if __name__ == "__main__":
    unittest.main()
