import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch
import sqlite3
import server
from scripts.render_start import seed_data


class PublicModeTests(unittest.TestCase):
    def test_public_health_and_read_only(self):
        handler = object.__new__(server.Handler)
        handler.headers = {"Host": "example.onrender.com"}
        handler.send_json = Mock()
        with patch.object(server, "PUBLIC_MODE", True):
            handler.path = "/api/health"
            handler.do_GET()
            handler.send_json.assert_called_with({"status": "ok"})
            for path in ("/api/collect", "/api/research", "/api/research/1/delete"):
                handler.path = path
                handler.do_POST()
                self.assertEqual(handler.send_json.call_args.args[1], 403)

    def test_local_mode_rejects_external_host(self):
        handler = object.__new__(server.Handler)
        handler.headers = {"Host": "example.onrender.com"}
        handler.path = "/api/dashboard"
        handler.send_json = Mock()
        with patch.object(server, "PUBLIC_MODE", False):
            handler.do_GET()
        self.assertEqual(handler.send_json.call_args.args[1], 403)

    def test_seed_does_not_overwrite_existing_database(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "seed/raw").mkdir(parents=True)
            (root / "seed/raw/proof.txt").write_text("archive")
            with sqlite3.connect(root / "seed/prices.sqlite3") as db:
                db.execute("CREATE TABLE proof(value)")
                db.execute("INSERT INTO proof VALUES(1)")
            target = root / "live"
            with patch("scripts.render_start.ROOT", root):
                seed_data(target)
                with sqlite3.connect(target / "prices.sqlite3") as db:
                    db.execute("INSERT INTO proof VALUES(2)")
                seed_data(target)
            with sqlite3.connect(target / "prices.sqlite3") as db:
                self.assertEqual(db.execute("SELECT value FROM proof").fetchall(), [(1,), (2,)])
            self.assertEqual((target / "raw/proof.txt").read_text(), "archive")
