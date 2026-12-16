"""
RPBD INSIGHT – unabhängige Prüfung der Interpretationsregeln (RPBD-INSIGHT-RULES-2, AP04 F-13/F-14)
=================================================================================================
Implementiert die Regelbedingungen aus docs/INSIGHT_RULES.md eigenständig in Python (Standardbibliothek, exakte Brüche)
und vergleicht drei Quellen je synthetischem Fall (tests/fixtures/insight_cases.json):
  1. Erwartung von Hand  2. diese Python-Implementierung  3. TypeScript-Ergebnis (out/insight_results.json)

Aufruf:  python3 tools/compare-insight.py tests/fixtures/insight_cases.json out/insight_results.json
Exit-Code 0 = alle gleich, 1 = Abweichung.
"""
import json
import sys
from fractions import Fraction as F

SMALL_N = 10
QCTRL_RATIO = F(1, 2)
PARTS = ["observation", "relation", "explanation", "limitation"]
# (Regel, Teil, Geltungsbereich) in Dokumentationsreihenfolge
ORDER = [
    ("C-DIR", "observation", "both"), ("C-REL-DOWN", "relation", "analysis"), ("C-REL-UP", "relation", "analysis"),
    ("C-DECOMP", "relation", "both"), ("C-QDIFF", "observation", "both"), ("C-QMED", "relation", "both"),
    ("C-QEDGE", "explanation", "both"), ("C-QLIM", "limitation", "both"), ("C-QEXP", "limitation", "both"),
    ("C-SMALLN", "limitation", "both"), ("C-EXCL", "limitation", "both"), ("A-PROP", "relation", "analysis"),
    ("A-STAB", "relation", "analysis"),
    ("A-COMP", "explanation", "analysis"), ("A-COHORT-DIFF", "explanation", "analysis"), ("A-COHORT-SAME", "relation", "analysis"),
    ("A-FIXCOV", "limitation", "analysis"), ("A-MIXED", "observation", "analysis"), ("A-BREAK", "limitation", "analysis"),
    ("A-GAP", "limitation", "analysis"), ("A-AGG", "limitation", "analysis"), ("S-PCT", "relation", "scenario"),
    ("S-ABS", "relation", "scenario"), ("S-HIRE-OUT", "relation", "scenario"), ("S-HIRE-IN", "relation", "scenario"),
    ("S-SUM", "observation", "scenario"), ("S-FTE", "limitation", "scenario"),
]


def ok(j):
    return isinstance(j, dict) and "ok" in j


def val(j):
    v = j["ok"]
    return F(v) if isinstance(v, str) else v


def cls(d, eps):
    if d > eps:
        return "DIVERGENCE"
    if d < -eps:
        return "CONVERGENCE"
    return "STABLE"


def evaluate(c):
    a, b, ctx, eps = c["a"], c["b"], c["context"], F(c["epsilon"])
    kind = ctx["kind"]
    # Gate
    core = [b["rpbd"]] + ([a["rpbd"]] if a is not None else [])
    if not all(ok(x) for x in core):
        reasons = []
        for x in core:
            if isinstance(x, dict) and "na" in x:
                reasons += x["na"]
        if any(x == "sup" for x in core):
            reasons.append("PRIVACY_SUPPRESSED")
        return {"interpretable": False, "statements": ["NA"], "reasons": list(dict.fromkeys(reasons)), "general": []}
    if a is None:
        out = ["L-LEVEL"]
        if ok(b["n"]) and val(b["n"]) < SMALL_N:
            out.append("L-SMALLN")
        if ok(b["excluded"]) and val(b["excluded"]) > 0:
            out.append("L-EXCL")
        return {"interpretable": True, "statements": out, "reasons": [], "general": general(kind)}
    have = lambda *xs: all(ok(x) for x in xs)
    rA, rB = val(a["rpbd"]), val(b["rpbd"])
    d = rB - rA
    shape = have(a["range"], b["range"], a["median"], b["median"])
    fired = set()
    fired.add("C-DIR")
    if kind == "analysis" and shape and d < 0 and val(b["range"]) >= val(a["range"]):
        fired.add("C-REL-DOWN")
    if kind == "analysis" and shape and d > 0 and val(b["range"]) <= val(a["range"]):
        fired.add("C-REL-UP")
    if shape and d != 0 and val(a["median"]) > 0:
        fired.add("C-DECOMP")
    if have(a["quantile"], b["quantile"]):
        fired.add("C-QEXP")
        dq = val(b["quantile"]) - val(a["quantile"])
        c1, c2 = cls(d, eps), cls(dq, eps)
        if c1 != "STABLE" and (c2 == "STABLE" or c2 != c1 or abs(dq) < QCTRL_RATIO * abs(d)):
            # F-13: zunächst nur Beobachtung und Grenze; Erklärung nur nach rechnerischer Zerlegung
            fired.update(["C-QDIFF", "C-QLIM"])
            if shape and val(a["median"]) > 0:
                cf = val(b["range"]) / val(a["median"])
                range_eff, median_eff = cf - rA, rB - cf
                fired.add("C-QMED" if abs(median_eff) >= abs(range_eff) else "C-QEDGE")
    if have(a["n"], b["n"]) and min(val(a["n"]), val(b["n"])) < SMALL_N:
        fired.add("C-SMALLN")
    if have(a["excluded"], b["excluded"]) and val(a["excluded"]) + val(b["excluded"]) > 0:
        fired.add("C-EXCL")
    if kind == "analysis":
        if shape and val(a["median"]) > 0:
            exact_prop = d == 0 and val(a["range"]) != val(b["range"]) and val(a["range"]) > 0
            if exact_prop:
                fired.add("A-PROP")  # F-14: nur bei rechnerisch exakter Proportionalität
            elif cls(d, eps) == "STABLE" and (val(a["range"]) != val(b["range"]) or val(a["median"]) != val(b["median"])):
                fired.add("A-STAB")
        if ctx["cohort"] == "dynamic" and have(ctx["joined"], ctx["left"]) and val(ctx["joined"]) + val(ctx["left"]) > 0:
            fired.add("A-COMP")
        if ctx["cohort"] != "aggregate" and ok(ctx["otherCohortDelta"]):
            same = cls(d, eps) == cls(val(ctx["otherCohortDelta"]), eps)
            fired.add("A-COHORT-SAME" if same else "A-COHORT-DIFF")
        if ctx["cohort"] == "fixed" and ok(ctx["fixedMembers"]) and ctx["fixedLowCoverage"]:
            fired.add("A-FIXCOV")
        steps = ctx["yearSteps"]
        if "CONVERGENCE" in steps and "DIVERGENCE" in steps:
            fired.add("A-MIXED")
        if ctx["breaks"]:
            fired.add("A-BREAK")
        if ctx["missingYears"]:
            fired.add("A-GAP")
        if ctx["cohort"] == "aggregate":
            fired.add("A-AGG")
    else:
        rule = ctx["rule"]["kind"]
        if rule == "percent" and ctx["hires"] == 0:
            fired.add("S-PCT")
        if rule == "absolute" and ctx["hires"] == 0 and shape and val(a["range"]) == val(b["range"]) and val(a["range"]) > 0:
            fired.add("S-ABS")
        hb, ha = ctx["hiresBelow"], ctx["hiresAbove"]
        if have(a["range"], b["range"], hb, ha) and val(hb) + val(ha) > 0:
            fired.add("S-HIRE-OUT")
        if have(a["median"], b["median"], hb, ha) and ctx["hires"] > 0 and val(hb) + val(ha) == 0:
            fired.add("S-HIRE-IN")
        if have(ctx["sumA"], ctx["sumB"]):
            if val(ctx["sumA"]) > 0:
                fired.add("S-SUM")
            fired.add("S-FTE")
    ordered = [r for p in PARTS for (r, part, _scope) in ORDER if part == p and r in fired]
    return {"interpretable": True, "statements": ordered, "reasons": [], "general": general(kind)}


def general(kind):
    return ["G-FAIR", "G-HYP"] + (["G-SCEN"] if kind == "scenario" else [])


def main(cases_path, ts_path):
    cases = json.load(open(cases_path, encoding="utf-8"))["cases"]
    ts = {c["id"]: c for c in json.load(open(ts_path, encoding="utf-8"))["cases"]}
    rows, bad = [], 0
    for c in cases:
        py = evaluate(c["comparison"])
        exp = c["expected"]
        t = ts[c["id"]]
        same = (py["statements"] == exp["statements"] == t["statements"] and py["general"] == exp["general"] == t["general"]
                and py["interpretable"] == exp.get("interpretable", True) == t["interpretable"]
                and (exp.get("interpretable", True) or py["reasons"] == exp["reasons"] == t["reasons"]))
        bad += 0 if same else 1
        rows.append((c["id"], c["title"], " ".join(py["statements"]), "OK" if same else f"ABWEICHUNG (TS: {' '.join(t['statements'])}; Erwartung: {' '.join(exp['statements'])})"))
    print("# Unabhängige Prüfung der Interpretationsregeln (RPBD-INSIGHT-RULES-2)\n")
    print("| Fall | Beschreibung | Aussagen (Python) | Ergebnis |")
    print("|---|---|---|---|")
    for r in rows:
        print("| " + " | ".join(r) + " |")
    print(f"\n{len(rows)} Fälle, {len(rows) - bad} übereinstimmend (Erwartung = Python = TypeScript), {bad} Abweichungen")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], sys.argv[2]))
