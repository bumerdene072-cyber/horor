"""Verify exact report order preservation across two isolated SQLite snapshots."""
import argparse
from contextlib import closing
from itertools import zip_longest
from pathlib import Path
import sqlite3

COLUMNS = ("id", "access_hash", "tier", "amount", "created_at",
           "report_json", "wire_intent", "paid_at")


def snapshot(path):
    return sqlite3.connect(Path(path).resolve().as_uri() + "?mode=ro", uri=True)


def compare(before, after):
    with closing(snapshot(before)) as left, closing(snapshot(after)) as right:
        sql = f"SELECT {', '.join(COLUMNS)} FROM report_orders ORDER BY id"
        for db in (left, right):
            if db.execute("PRAGMA quick_check").fetchall() != [("ok",)]:
                raise ValueError("SQLite integrity check failed")
        count = 0
        for count, (old, new) in enumerate(zip_longest(left.execute(sql), right.execute(sql)), 1):
            if old != new:
                raise ValueError(f"order data mismatch at sorted row {count}")
    return count


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before")
    parser.add_argument("after")
    args = parser.parse_args()
    print(f"Verified report orders: {compare(args.before, args.after)}")
