# Makes js/districts.js, the outline of the 64 districts of Bangladesh, small enough to come with the app.
# Data: geoBoundaries gbOpen BGD ADM2 (Bangladesh Bureau of Statistics, OCHA), CC BY 3.0 IGO.
# Use: python tools/build-districts.py geoBoundaries-BGD-ADM2_simplified.geojson
import json, math, pathlib, sys
from collections import defaultdict

root = pathlib.Path(__file__).resolve().parent.parent
names = {"Barisal": "Barishal", "Bogra": "Bogura", "Brahamanbaria": "Brahmanbaria", "Chittagong": "Chattogram", "Comilla": "Cumilla", "Jessore": "Jashore", "Maulvibazar": "Moulvibazar", "Nawabganj": "Chapainawabganj", "Netrakona": "Netrokona"}
W, X0, Y0 = 450, 88.0, 26.65
K = W / (92.7 - X0)
KY = K / math.cos(math.radians(23.7))
data = json.load(open(sys.argv[1], encoding="utf-8"))
shape = {}
for f in data["features"]:
    g = f["geometry"]
    polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
    n = f["properties"]["shapeName"].strip()
    shape[names.get(n, n)] = [[(round(x, 5), round(y, 5)) for x, y, *_ in ring[:-1]] for p in polys for ring in p]
put = lambda p: ((p[0] - X0) * K, (Y0 - p[1]) * KY)


def area(r):
    q = [put(p) for p in r]
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1])) / 2


# Lines that two districts share are cut at the points where the neighbours change, and each is made simpler only once.
near = defaultdict(set)
for rings in shape.values():
    for r in rings:
        for a, b, c in zip(r[-1:] + r[:-1], r, r[1:] + r[:1]):
            near[b].update((a, c))
cuts = {p for p, n in near.items() if len(n) != 2}


def thin(l, e=0.55):
    q = [put(p) for p in l]
    keep, todo = {0, len(l) - 1}, [(0, len(l) - 1)]
    while todo:
        a, b = todo.pop()
        (x1, y1), (x2, y2) = q[a], q[b]
        d = math.hypot(x2 - x1, y2 - y1)
        far, at = 0, 0
        for i in range(a + 1, b):
            x, y = q[i]
            h = abs((x2 - x1) * (y1 - y) - (x1 - x) * (y2 - y1)) / d if d else math.hypot(x - x1, y - y1)
            if h > far:
                far, at = h, i
        if far > e:
            keep.add(at)
            todo += [(a, at), (at, b)]
    return [l[i] for i in sorted(keep)]


def simple(r):
    s = next((i for i, p in enumerate(r) if p in cuts), min(range(len(r)), key=lambda i: r[i]))
    r = r[s:] + r[:s] + [r[s]]
    out, part = [], [r[0]]
    for p in r[1:]:
        part.append(p)
        if p in cuts or p is r[-1]:
            turn = part[0] > part[-1] or part[0] == part[-1] and part[1] > part[-2]
            t = thin(part[::-1])[::-1] if turn else thin(part)
            out += t[:-1]
            part = [p]
    return out


out = {}
for n, rings in sorted(shape.items()):
    rings.sort(key=lambda r: -abs(area(r)))
    d = ""
    for i, r in enumerate(rings):
        if i and abs(area(r)) < 3:
            continue
        s = [tuple(round(v, 1) for v in put(p)) for p in simple(r)]
        s = [p for i, p in enumerate(s) if p != s[i - 1]]
        if len(s) > 2:
            d += "M" + "L".join(f"{x:g} {y:g}" for x, y in s) + "z"
    q = [put(p) for p in rings[0]]
    a = area(rings[0])
    cx = sum((u[0] + v[0]) * (u[0] * v[1] - v[0] * u[1]) for u, v in zip(q, q[1:] + q[:1])) / 6 / a
    cy = sum((u[1] + v[1]) * (u[0] * v[1] - v[0] * u[1]) for u, v in zip(q, q[1:] + q[:1])) / 6 / a
    out[n] = [d, round(cx), round(cy)]
H = math.ceil(max(put(p)[1] for rs in shape.values() for r in rs for p in r)) + 4
text = "// Made by tools/build-districts.py from geoBoundaries (Bangladesh Bureau of Statistics, OCHA), CC BY 3.0 IGO. Name: outline, middle.\n"
text += f"const BD_H={H},BD=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
(root / "js" / "districts.js").write_text(text, encoding="utf-8", newline="\n")
print(len(out), "districts", len(text) // 1024, "KB, height", H, [min(put(p)[0] for rs in shape.values() for r in rs for p in r), max(put(p)[0] for rs in shape.values() for r in rs for p in r)])
