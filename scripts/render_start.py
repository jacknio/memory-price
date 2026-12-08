"""Seed an empty Render disk once, then launch the dashboard."""
import os
from pathlib import Path
import shutil
import sqlite3
import sys

ROOT = Path(__file__).resolve().parent.parent


def seed_data(destination):
    destination.mkdir(parents=True, exist_ok=True)
    seed = ROOT / "seed"
    target = destination / "prices.sqlite3"
    if target.exists() or not (seed / "prices.sqlite3").exists():
        return
    # Publish the database last: interrupted copies can be retried safely.
    if (seed / "raw").exists():
        shutil.copytree(seed / "raw", destination / "raw", dirs_exist_ok=True)
    temporary = destination / "seed.tmp"
    with sqlite3.connect(seed / "prices.sqlite3") as src:
        with sqlite3.connect(temporary) as dst:
            src.backup(dst)
    temporary.replace(target)


if __name__ == "__main__":
    seed_data(Path(os.environ.get("SILICON_DATA_DIR", ROOT / "data")))
    os.execv(sys.executable, [sys.executable, str(ROOT / "server.py"), *sys.argv[1:]])
