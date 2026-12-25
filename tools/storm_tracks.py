#!/usr/bin/env python3
"""Makes "My website/data/storms.json" for the page of hurricanes near your town (tools/storms.py).

Once a year, usually in spring, the National Hurricane Center adds the past season to its track file (HURDAT2):
  1. Download the newest Atlantic file from https://www.nhc.noaa.gov/data/ (section "Best Track Data").
  2. python3 tools/storm_tracks.py hurdat2-1851-....txt
  3. Change EDITION below if the file name changed, and run python3 tools/build_blog.py

For every town: the storms whose center passed within FAR miles while it was a tropical storm or hurricane.
The path between two positions of the file (6 hours, or less) is taken as a straight line at a steady speed, and
the wind changes evenly along it. "Closest" is the nearest point of that path, with the wind it had there."""
import datetime as dt
import json
import math
import pathlib
import sys

EDITION = "1851-2025"
FAR = 100  # miles
ALIVE = {"TS", "HU", "SS"}  # tropical or subtropical storm, or hurricane
MIN_KT = 34
AREAS = {
    "rgv": {"utc": -6, "box": (-100.6, 22.4, -90.6, 29.4), "towns": [
        ("Brownsville", 25.9017, -97.4975), ("Harlingen", 26.1906, -97.6961), ("McAllen", 26.2034, -98.23), ("Raymondville", 26.4815, -97.7831),
        ("Rio Grande City", 26.3798, -98.8203), ("South Padre Island", 26.1118, -97.1681), ("Weslaco", 26.1595, -97.9908)]},
    "pr": {"utc": -4, "box": (-71.6, 15.2, -61.2, 21.6), "towns": [
        ("Aguadilla", 18.4274, -67.1541), ("Arecibo", 18.4724, -66.7157), ("Caguas", 18.2341, -66.0485), ("Culebra", 18.303, -65.301),
        ("Fajardo", 18.3258, -65.6524), ("Guayama", 17.9841, -66.1138), ("Humacao", 18.1497, -65.8274), ("Mayagüez", 18.2011, -67.1396),
        ("Ponce", 18.0111, -66.6141), ("San Juan", 18.4655, -66.1057), ("Vieques", 18.1263, -65.4401)]},
}
# Storms from before the lists of names, as they are known in Puerto Rico (U.S. Weather Bureau, San Juan, 1932); and Betsy
SAINTS = {"1851-08-18": "Santa Elena", "1867-10-29": "San Narciso", "1876-09-13": "San Felipe", "1899-08-08": "San Ciriaco",
          "1928-09-13": "San Felipe II", "1931-09-10": "San Nicolás", "1932-09-27": "San Ciprián", "1956-08-12": "Santa Clara"}


def miles(la1, lo1, la2, lo2):
    a, b, d = math.radians(la1), math.radians(la2), math.radians(lo2 - lo1)
    h = math.sin((b - a) / 2) ** 2 + math.cos(a) * math.cos(b) * math.sin(d / 2) ** 2
    return 3958.76 * 2 * math.asin(math.sqrt(h))


def read(path):
    storms, now = [], None
    for line in open(path, encoding="utf-8"):
        f = [x.strip() for x in line.split(",")]
        if f[0].startswith("AL"):
            now = {"id": f[0], "name": f[1].title(), "at": []}
            storms.append(now)
        elif len(f) > 6:
            lat, lon = float(f[4][:-1]) * (1 if f[4][-1] == "N" else -1), float(f[5][:-1]) * (-1 if f[5][-1] == "W" else 1)
            now["at"].append((dt.datetime.strptime(f[0] + f[1], "%Y%m%d%H%M"), f[3], lat, lon, int(f[6])))
    return storms


def steps(at):
    """The path in small steps: (time, lat, lon, wind) while it was a tropical storm or hurricane."""
    alive = lambda p: p[1] in ALIVE and p[4] >= MIN_KT
    for a, b in zip(at, at[1:]):
        if not (alive(a) and alive(b)):
            if alive(a):
                yield a[0], a[2], a[3], a[4]
            continue
        n = 60
        for i in range(n):
            k = i / n
            yield a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k, a[4] + (b[4] - a[4]) * k
    if at and alive(at[-1]):
        yield at[-1][0], at[-1][2], at[-1][3], at[-1][4]


def main(path):
    out = {"edition": EDITION, "areas": {}}
    storms = read(path)
    for area, a in AREAS.items():
        west, south, east, north = a["box"]
        kept, towns = {}, []
        for name, la, lo in a["towns"]:
            near = []
            for s in storms:
                if not any(abs(p[2] - la) < 8 and abs(p[3] - lo) < 9 for p in s["at"]):
                    continue
                best = min(((miles(la, lo, p[1], p[2]), p) for p in steps(s["at"])), default=None, key=lambda x: x[0])
                if not best or best[0] > FAR:
                    continue
                far, (when, _, _, kt) = best
                day = (when + dt.timedelta(hours=a["utc"])).date().isoformat()
                near.append([s["id"], round(far), day, round(kt)])
                kept[s["id"]] = s
            towns.append({"name": name, "lat": la, "lon": lo, "near": sorted(near, key=lambda n: n[2], reverse=True)})
        paths = {}
        for i, s in kept.items():
            inside = [k for k, p in enumerate(s["at"]) if west - 4 < p[3] < east + 4 and south - 4 < p[2] < north + 4]
            pts = s["at"][max(0, inside[0] - 1):inside[-1] + 2]
            entry = {"name": "" if s["name"] == "Unnamed" else s["name"], "at": [[round(p[3], 1), round(p[2], 1), p[4] if p[1] in ALIVE else 0] for p in pts]}
            if area == "pr":
                days = {(p[0] + dt.timedelta(hours=-4)).date().isoformat() for p in s["at"]}
                saint = [v for d, v in SAINTS.items() if d in days and any(n[0] == i and n[2] in (d, (dt.date.fromisoformat(d) - dt.timedelta(1)).isoformat()) for t in towns for n in t["near"])]
                if saint:
                    entry["saint"] = saint[0]
            paths[i] = entry
        out["areas"][area] = {"box": a["box"], "towns": towns, "storms": paths}
        print(area, len(paths), "storms;", *(f"{t['name']} {len(t['near'])}" for t in towns))
        print("  saints:", [(i, p["saint"]) for i, p in paths.items() if "saint" in p])
    dest = pathlib.Path(__file__).resolve().parent.parent / "My website" / "data" / "storms.json"
    dest.parent.mkdir(exist_ok=True)
    dest.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(dest.stat().st_size, "bytes")


if __name__ == "__main__":
    main(sys.argv[1])
