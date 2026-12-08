import copy
import unittest
from datetime import datetime, timedelta, timezone

from tracker.analytics import INDEX_MEMBERS, memory_index

BASE_TIME = datetime(2026, 8, 1, 12, tzinfo=timezone.utc)


def fixture():
    return [{"id": str(i), "name": name, "source": "dramexchange", "category": "DRAM",
             "currency": "USD", "unit": "chip", "last_seen": BASE_TIME.isoformat(),
             "history": [{"observed_at": BASE_TIME.isoformat(), "published_at": BASE_TIME.isoformat(),
                          "price": price}]} for i, (name, price) in enumerate(zip(INDEX_MEMBERS, [10., 40., 20., 5.]))]


def add_period(metrics, day, multipliers):
    stamp = (BASE_TIME + timedelta(days=day)).isoformat()
    for m, factor in zip(metrics, multipliers):
        if factor is not None:
            m["history"].append({"observed_at": stamp, "published_at": stamp, "price": m["history"][0]["price"] * factor})
            m["last_seen"] = stamp


class IndexTests(unittest.TestCase):
    def test_base_is_100_with_explicit_fixed_weights(self):
        result = memory_index(fixture(), BASE_TIME)
        self.assertEqual(result["latest"]["value"], 100)
        self.assertEqual(sum(m["weight"] for m in result["members"]), 1)
        self.assertEqual(result["coverage"], 4)
        self.assertEqual(result["base_at"], BASE_TIME.isoformat())
        self.assertIsNone(result["change_previous"])
        self.assertIsNone(result["change_7d"])
        self.assertIsNone(result["change_30d"])

    def test_normalized_returns_not_raw_dollar_average(self):
        low_price_moves, high_price_moves = fixture(), fixture()
        add_period(low_price_moves, 7, [1, 1, 1, 1.1])
        add_period(high_price_moves, 7, [1, 1.1, 1, 1])
        for metrics in [low_price_moves, high_price_moves]:
            index = memory_index(metrics, BASE_TIME + timedelta(days=7))
            self.assertAlmostEqual(index["latest"]["value"], 102.5)
            self.assertAlmostEqual(index["change_7d"], 2.5)
            self.assertAlmostEqual(index["change_previous"], 2.5)
            self.assertAlmostEqual(sum(m["contribution"] for m in index["members"]), 102.5)

    def test_empty_or_missing_member_never_reweights_remaining_prices(self):
        for metrics in [[], fixture()[:3]]:
            index = memory_index(metrics, BASE_TIME)
            self.assertIsNone(index["latest"])
            self.assertEqual(index["history"], [])
            self.assertFalse(index["complete"])
            self.assertEqual(index["status"], "incomplete")

    def test_mixed_source_dates_hold_last_index_until_all_align(self):
        metrics = fixture()
        add_period(metrics, 7, [1.1, 1.1, 1.1, None])
        result = memory_index(metrics, BASE_TIME + timedelta(days=7))
        self.assertFalse(result["complete"])
        self.assertEqual(result["coverage"], 3)
        self.assertEqual(len(result["history"]), 1)
        self.assertEqual(result["latest"]["value"], 100)
        # Fourth quote arrives later, but refers to the SAME publication instant.
        missing = metrics[3]
        missing["history"].append({"observed_at": (BASE_TIME + timedelta(days=7, hours=1)).isoformat(),
                                   "published_at": (BASE_TIME + timedelta(days=7)).isoformat(), "price": 5.5})
        result = memory_index(metrics, BASE_TIME + timedelta(days=7, hours=1))
        self.assertTrue(result["complete"])
        self.assertEqual(len(result["history"]), 2)
        self.assertAlmostEqual(result["latest"]["value"], 110)
        self.assertEqual(result["latest"]["observed_at"], missing["history"][-1]["observed_at"])

    def test_new_constituents_do_not_rewrite_history_or_base(self):
        metrics = fixture()
        original = memory_index(metrics, BASE_TIME)
        extra = copy.deepcopy(metrics[0])
        extra["name"] = "DDR5 16Gb (2Gx8) eTT"
        extra["history"][0]["price"] = 9999
        metrics.append(extra)
        add_period(metrics[:4], 30, [2, 2, 2, 2])
        result = memory_index(metrics, BASE_TIME + timedelta(days=30))
        self.assertEqual(result["history"][0], original["history"][0])
        self.assertEqual(result["latest"]["value"], 200)
        self.assertEqual(result["change_30d"], 100)
        self.assertEqual(result["base_at"], original["base_at"])

    def test_simultaneous_updates_emit_only_one_index_point(self):
        metrics = fixture()
        add_period(metrics, 1, [1.1, .9, 1.2, .8])
        result = memory_index(metrics, BASE_TIME + timedelta(days=1))
        self.assertEqual(len(result["history"]), 2)
        self.assertAlmostEqual(result["latest"]["value"], 100)

    def test_invalid_price_unknown_source_time_and_wrong_unit_excluded(self):
        for field, value in [("price", 0), ("price", float("nan")), ("published_at", None)]:
            metrics = fixture()
            metrics[0]["history"][0][field] = value
            self.assertIsNone(memory_index(metrics, BASE_TIME)["latest"])
        metrics = fixture()
        metrics[0]["unit"] = "module"
        self.assertIsNone(memory_index(metrics, BASE_TIME)["latest"])

    def test_stale_and_missing_collection_indicators(self):
        result = memory_index(fixture(), BASE_TIME + timedelta(days=5))
        self.assertTrue(result["stale"])
        self.assertTrue(result["collection_stale"])
        self.assertEqual(result["latest"]["value"], 100)


if __name__ == "__main__":
    unittest.main()
