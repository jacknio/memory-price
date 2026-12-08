import copy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import tracker.collect as collector
import tracker.store as store
from tracker.collectors import parse_dramexchange, parse_lambda
from bs4 import BeautifulSoup

FIXTURES = Path(__file__).parent / "fixtures"


class ParserTests(unittest.TestCase):
    def test_memory_columns_timestamps_and_duplicate_tbody_ids(self):
        rows = parse_dramexchange((FIXTURES / "dramexchange.html").read_text())
        self.assertEqual(len(rows), 19)
        ddr5 = next(q for q in rows if q["name"] == "DDR5 16Gb (2Gx8) 4800/5600")
        self.assertEqual((ddr5["price"], ddr5["low"], ddr5["high"]), (57.667, 43, 68))
        self.assertEqual(ddr5["published_at"], "2026-09-24T18:10:00+08:00")
        ddr4 = next(q for q in rows if q["name"] == "DDR4 16Gb (2Gx8) 3200")
        self.assertEqual(ddr4["source_change"], -.7)
        # The publisher reuses a tbody id for module, GDDR and wafer tables.
        self.assertEqual({q["category"] for q in rows}, {"DRAM", "NAND", "GDDR", "MODULE"})
        wafer = next(q for q in rows if q["name"] == "512Gb TLC")
        self.assertEqual(wafer["unit"], "die")
        self.assertEqual(wafer["published_at"], "2026-09-14T14:40:00+08:00")

    def test_gpu_configurations_do_not_merge(self):
        rows = parse_lambda((FIXTURES / "lambda.html").read_text())
        self.assertEqual(len(rows), 22)
        self.assertEqual(len({q["id"] for q in rows}), 22)
        h100 = [q for q in rows if q["name"] == "H100 SXM · 80 GB"]
        self.assertEqual({q["variant"]: q["price"] for q in h100}, {
            "1 GPU 实例": 4.29, "2 GPU 实例": 4.19, "4 GPU 实例": 4.09, "8 GPU 实例": 3.99})
        self.assertTrue(all(q["published_at"] is None for q in rows))

    def test_block_or_structure_change_does_not_create_prices(self):
        for parser in (parse_dramexchange, parse_lambda):
            with self.assertRaises(ValueError):
                parser("<html>Please log in. Access denied.</html>")
        html = (FIXTURES / "dramexchange.html").read_text().replace("57.667", "99999.000")
        with self.assertRaises(ValueError):
            parse_dramexchange(html)
        html = (FIXTURES / "lambda.html").read_text().replace('role="tab"', 'role="unknown"').replace('id="tab-', 'id="changed-')
        with self.assertRaises(ValueError):
            parse_lambda(html)

    def test_empty_memory_section_and_reordered_columns_fail_closed(self):
        html = (FIXTURES / "dramexchange.html").read_text()
        soup = BeautifulSoup(html, "html.parser")
        for row in list(soup.select('a[href="/Price/GDDR_Spot"]')):
            parent = row.find_parent('tr')
            if parent and len(parent.find_all('td', recursive=False)) == 8:
                parent.decompose()
        with self.assertRaisesRegex(ValueError, "没有可读数据"):
            parse_dramexchange(str(soup))
        changed = html.replace('Session High', 'TEMP').replace('Session Low', 'Session High').replace('TEMP', 'Session Low')
        with self.assertRaisesRegex(ValueError, "列顺序变更"):
            parse_dramexchange(changed)


class StorageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.patch = patch.object(store, "DATA_DIR", Path(self.temp.name))
        self.patch.start()
        store.initialize()
        self.memory = parse_dramexchange((FIXTURES / "dramexchange.html").read_text())
        self.gpu = parse_lambda((FIXTURES / "lambda.html").read_text())

    def tearDown(self):
        self.patch.stop()
        self.temp.cleanup()

    def test_old_quote_rechecks_dont_manufacture_history(self):
        self.assertEqual(store.save_quotes("dramexchange", self.memory, "2026-09-26T12:00:00+00:00", "abc"), 19)
        self.assertEqual(store.save_quotes("dramexchange", self.memory, "2026-09-27T12:00:00+00:00", "abc"), 0)
        data = store.dashboard()
        self.assertEqual(data["snapshot_count"], 19)
        self.assertEqual(data["first_observed_at"], "2026-09-26T12:00:00+00:00")
        self.assertTrue(all(m["change_7d"] is None for m in data["metrics"]))
        self.assertTrue(all(m["last_seen"] == "2026-09-27T12:00:00+00:00" for m in data["metrics"]))

    def test_gpu_reobserved_daily_but_not_every_refresh(self):
        self.assertEqual(store.save_quotes("lambda", self.gpu, "2026-09-26T12:00:00+00:00", "abc"), 22)
        self.assertEqual(store.save_quotes("lambda", self.gpu, "2026-09-26T18:00:00+00:00", "abc"), 0)
        self.assertEqual(store.save_quotes("lambda", self.gpu, "2026-09-27T12:00:00+00:00", "abc"), 22)

    def test_changed_quote_is_new_observation_without_backdating(self):
        store.save_quotes("dramexchange", self.memory, "2026-09-26T12:00:00+00:00", "abc")
        changed = copy.deepcopy(self.memory)
        changed[0]["published_at"] = "2026-09-28T18:10:00+08:00"
        changed[0]["price"] = 58.1
        self.assertEqual(store.save_quotes("dramexchange", changed, "2026-09-29T12:00:00+00:00", "def"), 1)
        m = next(m for m in store.dashboard()["metrics"] if m["id"] == changed[0]["id"])
        self.assertEqual(m["latest"]["price"], 58.1)
        self.assertEqual(m["latest"]["observed_at"], "2026-09-29T12:00:00+00:00")

    def test_network_failure_preserves_data_and_records_error(self):
        store.save_quotes("dramexchange", self.memory, "2026-09-26T12:00:00+00:00", "abc")
        with patch("urllib.request.urlopen", side_effect=TimeoutError("network timeout")):
            result = collector.collect_source("dramexchange")
        self.assertEqual(result["status"], "error")
        data = store.dashboard()
        self.assertEqual(data["snapshot_count"], 19)
        self.assertEqual(data["sources"][0]["latest_run"]["status"], "error")
        self.assertIsNotNone(data["sources"][0]["last_success"])

    def test_missing_baseline_is_not_zero_and_stale_baseline_is_not_used(self):
        history = [{"observed_at": "2026-09-01T12:00:00+00:00", "price": 10},
                   {"observed_at": "2026-09-08T12:00:00+00:00", "price": 12}]
        self.assertEqual(store.change_over_days(history, 7), 20)
        self.assertIsNone(store.change_over_days(history, 30))
        history.append({"observed_at": "2026-09-26T12:00:00+00:00", "price": 9})
        self.assertIsNone(store.change_over_days(history, 7))

    def test_invalid_source_transaction_does_not_partially_commit(self):
        broken = copy.deepcopy(self.memory)
        broken[-1]["price"] = -1
        with self.assertRaises(Exception):
            store.save_quotes("dramexchange", broken, "2026-09-26T12:00:00+00:00", "bad")
        self.assertEqual(store.dashboard()["snapshot_count"], 0)

    def test_source_correction_can_return_to_previous_value(self):
        row = self.memory[:1]
        store.save_quotes("dramexchange", row, "2026-09-26T12:00:00+00:00", "a")
        corrected = copy.deepcopy(row)
        corrected[0]["price"] = 58
        store.save_quotes("dramexchange", corrected, "2026-09-26T18:00:00+00:00", "b")
        self.assertEqual(store.save_quotes("dramexchange", row, "2026-09-26T19:00:00+00:00", "c"), 1)
        self.assertEqual(store.save_quotes("dramexchange", row, "2026-09-26T20:00:00+00:00", "c"), 0)
        self.assertEqual(store.dashboard()["metrics"][0]["latest"]["price"], 57.667)

    def test_cached_older_publication_cannot_replace_newer_quote(self):
        row = self.memory[:1]
        store.save_quotes("dramexchange", row, "2026-09-26T12:00:00+00:00", "a")
        older = copy.deepcopy(row)
        older[0]["published_at"] = "2026-09-23T18:10:00+08:00"
        older[0]["price"] = 40
        self.assertEqual(store.save_quotes("dramexchange", older, "2026-09-26T18:00:00+00:00", "b"), 0)
        self.assertEqual(store.dashboard()["metrics"][0]["latest"]["price"], 57.667)
        self.assertEqual(store.dashboard()["metrics"][0]["last_seen"], "2026-09-26T12:00:00+00:00")

    def test_source_health_not_lost_outside_recent_log_window(self):
        store.save_quotes("dramexchange", self.memory, "2026-09-26T12:00:00+00:00", "abc")
        for i in range(85):
            store.save_failure("lambda", "2026-09-26T13:00:00+00:00", "network error")
        data = store.dashboard()
        self.assertEqual(len(data["runs"]), 80)
        self.assertEqual(data["sources"][0]["latest_run"]["status"], "ok")
        self.assertIsNotNone(data["sources"][0]["last_success"])

    def test_composite_is_derived_without_adding_fake_snapshots(self):
        store.save_quotes("dramexchange", self.memory, "2026-09-26T12:00:00+00:00", "abc")
        data = store.dashboard()
        self.assertEqual(data["memory_index"]["latest"]["value"], 100)
        self.assertEqual(data["snapshot_count"], 19)


if __name__ == "__main__":
    unittest.main()
