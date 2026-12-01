"""Read-only load test against the isolated loopback staging frontend."""
import argparse
import concurrent.futures
import json
import math
import time
from urllib.request import urlopen

PATHS = ("/", "/api/zodiac", "/api/moon/current", "/api/catalog", "/api/research",
         "/chambers/moon.glb", "/chambers/moon-albedo.ktx2")


def fetch(index):
    path = PATHS[index % len(PATHS)]
    start = time.monotonic()
    try:
        with urlopen("http://127.0.0.1:4180" + path, timeout=10) as response:
            body = response.read()
            if not body or response.status != 200:
                raise ValueError(f"unexpected HTTP {response.status} or empty response")
            if path.startswith("/api/"):
                json.loads(body)
        return path, (time.monotonic() - start) * 1000, None
    except (OSError, ValueError) as error:
        return path, (time.monotonic() - start) * 1000, str(error)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--users", type=int, default=20, choices=range(1, 51), metavar="1..50")
    parser.add_argument("--requests", type=int, default=350, choices=range(7, 3501), metavar="7..3500")
    args = parser.parse_args()

    start = time.monotonic()
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.users) as pool:
        results = list(pool.map(fetch, range(args.requests)))
    elapsed = time.monotonic() - start
    failed = 0
    for path in PATHS:
        entries = [entry for entry in results if entry[0] == path]
        durations = sorted(entry[1] for entry in entries)
        errors = [entry[2] for entry in entries if entry[2]]
        failed += len(errors)
        print(f"{path} n={len(entries)} errors={len(errors)} p95_ms={durations[math.ceil(len(durations)*.95)-1]:.1f}")
        if errors:
            print("  first error:", errors[0])
    print(f"parallel_clients={args.users} total={args.requests} failures={failed} requests_per_second={args.requests/elapsed:.1f}")
    return int(bool(failed))


if __name__ == "__main__":
    raise SystemExit(main())
