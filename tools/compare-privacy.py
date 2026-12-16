"""
RPBD INSIGHT – unabhängige Prüfung des Privacy-Filters (PRIV-FILTER-2, Policy v1.3, Nachträge N7 und N8; Fälle einer einzelnen Freigabe)
=================================================================================================
Implementiert die dokumentierten Regeln eigenständig in Python (Standardbibliothek, exakte Brüche, eigene Zusammenhangs-
prüfung über Breitensuche statt Union-Find) und vergleicht drei Quellen je Fall (tests/fixtures/privacy_cases.json):
  1. Erwartung von Hand  2. diese Python-Implementierung  3. TypeScript-Ergebnis (out/privacy_results.json)
Geprüft wird eine Freigabe ohne frühere Freigaben (Protokoll leer); Folgen von Freigaben prüfen die Eigenschaftstests.

Regeln: P-01 (n < k), P-02 (abhängige Werte), P-03 (1–2 Zu- oder Abgänge, nur dynamisch mit Einzeldaten), P-06
(Strukturbruch b mit a < b ≤ c), P-07 (Aggregat ohne Bestätigung), P-10 (kein geschützter Wert ableitbar; Kandidaten
in der Reihenfolge: benachbarte Δ jüngste zuerst, Intervall-Δ nach Spannweite und jüngere zuerst, Niveaus jüngstes
zuerst), P-12 (kaufmännische Rundung auf ganze Prozent bzw. Pp, Einstufung aus dem gerundeten Δ, 0 = unterhalb der
Auflösung). Feste Kohorte: Mitglieder < k → alle Werte unterdrückt.

Aufruf:  python3 tools/compare-privacy.py tests/fixtures/privacy_cases.json out/privacy_results.json
"""
import json
import sys
from fractions import Fraction as F


def rnd(x):
    """round(100·x), halbe Werte von null weg."""
    v = x * 100
    s = -1 if v < 0 else 1
    m = abs(v)
    return s * int((2 * m.numerator + m.denominator) // (2 * m.denominator))


def status(d, eps):
    if d == 0:
        return "BELOW_RESOLUTION"
    if d > eps:
        return "DIVERGENCE"
    if d < -eps:
        return "CONVERGENCE"
    return "STABLE"


def connected(edges, u, v):
    adj = {}
    for a, b in edges:
        adj.setdefault(a, []).append(b)
        adj.setdefault(b, []).append(a)
    seen, todo = {u}, [u]
    while todo:
        x = todo.pop()
        if x == v:
            return True
        for y in adj.get(x, []):
            if y not in seen:
                seen.add(y)
                todo.append(y)
    return False


def frac(s):
    return None if s is None else F(s)


def evaluate(case):
    cfg = case["config"]
    k, eps = cfg["k"], cfg["epsilonPp"]
    years = list(range(cfg["from"], cfg["to"] + 1))
    out = {}
    for g in case["groups"]:
        view = cfg["views"].get(g["key"], "dynamic") if case["mode"] == "individual" else "dynamic"
        facts = {}
        for y in years:
            if view == "dynamic":
                e = next((x for x in g["years"] if x["year"] == y), None)
                if e is None or e["rpbd"] is None:
                    facts[y] = None
                else:
                    facts[y] = (frac(e["rpbd"]), e["n"] >= k)
            else:
                f = g["fixed"]
                e = None if f is None else next((x for x in f["years"] if x["year"] == y), None)
                facts[y] = None if e is None or e["rpbd"] is None else (frac(e["rpbd"]), f["members"] >= k)
        prot, cand = [], []
        for y in years:
            if facts[y] is not None:
                if facts[y][1]:
                    cand.append((2, -y, 0, ("R", y), rnd(facts[y][0]), ("L", y)))
                else:
                    prot.append(("R", y))
        for i, a in enumerate(years):
            for b in years[i + 1:]:
                fa, fb = facts[a], facts[b]
                if fa is None or fb is None:
                    continue
                bad = not fa[1] or not fb[1]
                bad = bad or any(a < c <= b for c in g["breaks"])
                bad = bad or (case["mode"] == "aggregate" and g["key"] not in cfg["aggregateConfirmed"])
                if not bad and view == "dynamic" and case["mode"] == "individual":
                    p = next((x for x in g["pairs"] if x["from"] == a and x["to"] == b), None)
                    bad = p is None or 1 <= p["joined"] <= 2 or 1 <= p["left"] <= 2
                if bad:
                    prot.append((a, b))
                else:
                    adjacent = b == years[years.index(a) + 1]
                    cand.append((0 if adjacent else 1, b - a if not adjacent else 0, -b, (a, b), rnd(fb[0] - fa[0]), ("D", a, b)))
        cand.sort(key=lambda c: (c[0], c[1], c[2]))
        edges, released = [], {}
        for c in cand:
            u, v = c[3]
            trial = edges + [(u, v)]
            if any(connected(trial, p, q) for p, q in prot):
                continue
            edges = trial
            released[c[5]] = c[4]
        levels = {str(y): released.get(("L", y), "W") for y in years}
        deltas = {}
        for i, a in enumerate(years):
            for b in years[i + 1:]:
                v = released.get(("D", a, b))
                deltas[f"{a}-{b}"] = "W" if v is None else [v, status(v, eps)]
        out[g["key"]] = {"levels": levels, "deltas": deltas}
    return out


def main(cases_path, ts_path):
    cases = json.load(open(cases_path, encoding="utf-8"))["cases"]
    ts = {c["id"]: c for c in json.load(open(ts_path, encoding="utf-8"))["cases"]}
    rows, bad = [], 0
    for c in cases:
        py = evaluate(c)
        same = py == c["expected"] == ts[c["id"]]["groups"]
        bad += 0 if same else 1
        released = sum(1 for g in py.values() for v in list(g["levels"].values()) + list(g["deltas"].values()) if v != "W")
        total = sum(len(g["levels"]) + len(g["deltas"]) for g in py.values())
        rows.append((c["id"], c["title"], f"{released}/{total}", "OK" if same else f"ABWEICHUNG (Python {py}; TS {ts[c['id']]['groups']}; Erwartung {c['expected']})"))
    print("# Unabhängige Prüfung des Privacy-Filters (PRIV-FILTER-2)\n")
    print("| Fall | Beschreibung | freigegeben | Ergebnis |")
    print("|---|---|---|---|")
    for r in rows:
        print("| " + " | ".join(r) + " |")
    print(f"\n{len(rows)} Fälle, {len(rows) - bad} übereinstimmend (Erwartung = Python = TypeScript), {bad} Abweichungen")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], sys.argv[2]))
