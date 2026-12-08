import csv
import unittest
from unittest.mock import Mock, patch

import server


class CollectionConcurrencyTests(unittest.TestCase):
    def setUp(self):
        self.handler = object.__new__(server.Handler)
        self.handler.path = "/api/collect"
        self.handler.headers = {"Host": "localhost:8931", "Content-Type": "application/json"}
        self.handler.send_json = Mock()

    def tearDown(self):
        if server.COLLECTING.locked():
            server.COLLECTING.release()

    def test_manual_request_reserves_lock_before_worker_starts(self):
        with patch("server.threading.Thread") as thread:
            self.handler.do_POST()
            self.assertTrue(server.COLLECTING.locked())
            self.handler.send_json.assert_called_with({"status": "started"}, 202)
            # Worker is deliberately not started yet; a second request must be busy.
            self.handler.do_POST()
            self.handler.send_json.assert_called_with({"status": "busy"})
            self.assertEqual(thread.call_count, 1)
            with patch("server.collect_all", return_value={"status": "cached"}) as collect:
                server.run_collection(force=True, lock_acquired=True)
                collect.assert_called_once_with(force=True)
            self.assertFalse(server.COLLECTING.locked())

    def test_worker_start_failure_releases_lock(self):
        with patch("server.threading.Thread") as thread:
            thread.return_value.start.side_effect = RuntimeError("cannot start worker")
            with self.assertRaises(RuntimeError):
                self.handler.do_POST()
            self.assertFalse(server.COLLECTING.locked())


class CsvExportTests(unittest.TestCase):
    def setUp(self):
        self.handler = object.__new__(server.Handler)
        self.handler.headers = {"Host": "localhost:8931"}
        self.handler.send_csv = Mock()
        self.dashboard = {
            "metrics": [{"id": "gpu-1", "name": "H100 SXM · 80 GB", "category": "GPU",
                         "variant": "1 GPU 实例", "currency": "USD", "unit": "gpu_hour",
                         "basis": "按需挂牌价（税前）", "source_url": "https://example.com",
                         "history": [{"observed_at": "2026-10-14T12:00:00+00:00", "published_at": None,
                                      "price": 3.5, "low": None, "high": None, "source_change": None,
                                      "change_period": None, "raw_hash": "abc"}]},
                        {"id": "dram-1", "name": "DDR5 16Gb", "category": "DRAM",
                         "variant": "", "currency": "USD", "unit": "chip", "basis": "现货均价",
                         "source_url": "https://example.com",
                         "history": [{"observed_at": "2026-10-14T12:00:00+00:00", "published_at": None,
                                      "price": 6.0, "low": 5.0, "high": 7.0, "source_change": 1.0,
                                      "change_period": "session", "raw_hash": "def"}]}],
            "memory_index": {"id": "sw-dram-ew-v1", "base_at": "2026-10-14T12:00:00+00:00",
                             "members": [{"name": "DDR5 16Gb", "weight": .25}],
                             "history": [{"observed_at": "2026-10-14T12:00:00+00:00",
                                          "published_at": "2026-10-14T10:00:00+00:00", "value": 100.0}]}}

    def export(self, path):
        self.handler.path = path
        with patch("server.dashboard", return_value=self.dashboard):
            self.handler.do_GET()
        out, filename, language = self.handler.send_csv.call_args.args
        return list(csv.reader(out.getvalue().splitlines())), filename, language

    def test_english_full_and_single_metric_exports(self):
        rows, filename, language = self.export("/api/export?lang=en")
        self.assertEqual((filename, language), ("silicon-watch-prices-en.csv", "en"))
        self.assertEqual(rows[0][0], "metric_id")
        self.assertEqual(rows[1][3], "1 GPU instance")
        self.assertEqual(rows[1][6], "On-demand list price (pre-tax)")
        self.assertEqual(rows[2][6], "Spot average")
        self.assertNotRegex(str(rows), "[\u4e00-\u9fff]")
        rows, _, _ = self.export("/api/export?metric=gpu-1&lang=en")
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[1][0], "gpu-1")

    def test_index_and_original_language_exports(self):
        rows, filename, language = self.export("/api/export?index=memory&lang=en")
        self.assertEqual((filename, language), ("silicon-watch-memory-index-en.csv", "en"))
        self.assertEqual(rows[1][-1], "DDR5 16Gb: 0.25")
        rows, filename, language = self.export("/api/export")
        self.assertEqual((filename, language), ("silicon-watch-prices.csv", "zh-CN"))
        self.assertEqual(rows[1][3], "1 GPU 实例")
        self.assertEqual(rows[1][6], "按需挂牌价（税前）")

if __name__ == "__main__":
    unittest.main()
