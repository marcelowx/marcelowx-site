"""Makes the two map data files of the weather app (My website/app/data/).
  python3 tools/app_data.py <us-atlas counties-10m.json> <Natural Earth ne_10m_populated_places_simple.geojson>
counties.json: county lines, U.S. Census Bureau by way of us-atlas (ISC). places.json: Natural Earth (public domain),
plus every town in the forecast lists of the home page."""
import json, re, sys, pathlib, math
ROOT = pathlib.Path(__file__).resolve().parent.parent / "My website"
t = json.load(open(sys.argv[1]))
(ROOT / "app/data/counties.json").write_text(json.dumps({"transform": t["transform"], "arcs": t["arcs"]}, separators=(",", ":")))
home = (ROOT / "index.html").read_text()
own = []
for area, block in re.findall(r'data-tz="America/(\w+)".*?<select[^>]*>(.*?)</select>', home, re.S):
    for at, name in re.findall(r'<option value="([^"]+)"[^>]*>([^<]+)<', block):
        lat, lon = map(float, at.split(","))
        own.append([name.strip(), lon, lat, "PR" if area == "Puerto_Rico" else "TX"])
EXTRA = """Mission,26.2159,-98.3253|Edinburg,26.3017,-98.1633|Pharr,26.1948,-98.1836|San Benito,26.1326,-97.6311|Raymondville,26.4815,-97.7831|Port Isabel,26.0734,-97.2086|Roma,26.4056,-99.0159|Los Fresnos,26.0717,-97.4764
Arecibo,18.4725,-66.7157|Fajardo,18.3258,-65.6524|Vieques,18.1263,-65.4418|Culebra,18.31,-65.3|Humacao,18.1497,-65.8275|Aguadilla,18.4274,-67.1541|Bayamón,18.3985,-66.1557|Carolina,18.3808,-65.9574|Guayama,17.9841,-66.1138|Utuado,18.2655,-66.7005|Yauco,18.035,-66.8499|Cabo Rojo,18.0866,-67.1457"""
have = {(n, s) for n, _, _, s in own}
for s, line in zip(("TX", "PR"), EXTRA.split("\n")):
    for one in line.split("|"):
        n, lat, lon = one.split(",")
        if (n, s) not in have: own.append([n, float(lon), float(lat), s])
MAIN = {"Harlingen": 5.2, "McAllen": 5, "Brownsville": 5, "San Juan": 4, "Ponce": 5, "Mayagüez": 5.6, "Arecibo": 6, "Caguas": 6.4, "South Padre Island": 6.2, "Rio Grande City": 6.4, "Weslaco": 7, "Vieques": 6.6, "Culebra": 6.6, "Fajardo": 7}
places = [[n, round(x, 3), round(y, 3), 1, MAIN.get(n, 7.6), s] for n, x, y, s in own]
AB = {}
for f in json.load(open(sys.argv[2]))["features"]:
    p = f["properties"]; x, y = f["geometry"]["coordinates"]
    if not (-179 < x < -52 and 6 < y < 71.5): continue
    if any(math.hypot((x - q[1]) * math.cos(math.radians(y)), y - q[2]) < 0.09 for q in places if q[3] == 1): continue
    us = p["adm0_a3"] in ("USA", "PRI", "VIR")
    z = max(3, p["min_zoom"] - (0.6 if us else 0))
    if not us and p["min_zoom"] > 6.7: continue
    places.append([re.sub(r"\s+", " ", p["name"]), round(x, 3), round(y, 3), int(us), round(z, 1), (p["adm1name"] or "") if us else p["adm0name"]])
places.sort(key=lambda q: q[4])
(ROOT / "app/data/places.json").write_text(json.dumps(places, ensure_ascii=False, separators=(",", ":")))
print(len(own), "towns from the home page,", len(places), "in all,", sum(q[3] for q in places), "in the U.S.")

if len(sys.argv) > 3:  # radar sites: Py-ART's nexrad_common.py (BSD), each named for the nearest town of some size
    NAMES = dict(x.split("=") for x in "TJUA=Puerto Rico|KBRO=Brownsville|KFWS=Dallas-Fort Worth|KHDC=New Orleans|KJKL=Jackson|KHGX=Houston|KLOT=Chicago|KDTX=Detroit|KLSX=St. Louis|KLWX=Washington|KMKX=Milwaukee|KMUX=San Francisco|KNKX=San Diego|KSOX=Santa Ana|KVTX=Los Angeles|KOKX=New York|KDIX=Philadelphia|KBOX=Boston|KAMX=Miami|KEWX=San Antonio|KRTX=Portland|KATX=Seattle|KIWA=Phoenix|KESX=Las Vegas|KMTX=Salt Lake City|KAKQ=Norfolk|KMHX=Morehead City|KIWX=Fort Wayne|KILN=Cincinnati|KDVN=Davenport|KEAX=Kansas City|PAHG=Anchorage|KMAF=Midland|KBHX=Eureka|KAPX=Gaylord|KHPX=Fort Campbell".split("|"))
    out = []
    for i, lat, lon in re.findall(r'"([KPT]\w{3})": \{"lat": ([-\d.]+), "lon": ([-\d.]+)', open(sys.argv[3]).read()):
        lat, lon = float(lat), float(lon)
        if i[0] == "T" and i != "TJUA" or lon > 0 or i in ("KOUN", "KLIX", "KCRI"): continue
        near = min((q for q in places if q[3]), key=lambda q: math.hypot((lon - q[1]) * math.cos(math.radians(lat)), lat - q[2]) * 111 + 14 * max(0, q[4] - 5))
        out.append([i.lower(), NAMES.get(i, near[0]), near[5], round(lon, 4), round(lat, 4)])
    (ROOT / "app/data/radars.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print(len(out), "radars", [o[:3] for o in out][::12])
