"""
RPBD INSIGHT – AP00 unabhängige Referenzrechnung
================================================

Bewusst unabhängig vom Legacy-Code (RPBD-Rechner.html) und von Excel geschrieben:
- exakte rationale Arithmetik (fractions.Fraction), keine Gleitkommazahlen in der Rechnung
- Geldbeträge als Integer-Cent
- Methodenversionen gemäß Spezifikation v1: RPBD-ORIGINAL-1, COHORT-1, RPBD-Q10-Q90-EXP-1

Aufruf:  python3 rpbd_reference.py  [--json expected_values.json]
Keine Abhängigkeiten außer der Python-Standardbibliothek (>= 3.9).
"""
from __future__ import annotations

import json
import math
import sys
from dataclasses import dataclass
from fractions import Fraction
from typing import Optional

METHOD_VERSION = "RPBD-ORIGINAL-1"

# ---------------------------------------------------------------- Kernfunktionen


def cents(eur: str | int) -> int:
    """Euro-Betrag (als String oder int, Punkt als Dezimaltrenner) exakt in Cent."""
    f = Fraction(str(eur))
    c = f * 100
    if c.denominator != 1:
        raise ValueError(f"Betrag {eur} hat mehr als 2 Nachkommastellen")
    return int(c)


def median(values: list[int]) -> Fraction:
    s = sorted(values)
    n = len(s)
    if n == 0:
        raise ValueError("leer")
    m = n // 2
    return Fraction(s[m]) if n % 2 else Fraction(s[m - 1] + s[m], 2)


@dataclass
class Stat:
    n: int
    min: Optional[int] = None
    max: Optional[int] = None
    med: Optional[Fraction] = None
    mean: Optional[Fraction] = None
    rpbd: Optional[Fraction] = None
    reason: Optional[str] = None  # reason code, wenn nicht berechenbar


def rpbd_stat(values_cents: list[int]) -> Stat:
    n = len(values_cents)
    if n < 2:
        return Stat(n=n, reason="INSUFFICIENT_N")
    if any(v <= 0 for v in values_cents):
        return Stat(n=n, reason="NON_POSITIVE_VALUE")
    mn, mx, md = min(values_cents), max(values_cents), median(values_cents)
    if md <= 0:
        return Stat(n=n, reason="NON_POSITIVE_MEDIAN")
    return Stat(n=n, min=mn, max=mx, med=md, mean=Fraction(sum(values_cents), n), rpbd=Fraction(mx - mn) / md)


def quantile_type7(values: list[int], p: Fraction) -> Fraction:
    """Hyndman/Fan Typ 7: h=(n-1)p, nullbasiert, lineare Interpolation."""
    s = sorted(values)
    h = (len(s) - 1) * p
    lo = math.floor(h)
    hi = math.ceil(h)
    return Fraction(s[lo]) + (h - lo) * (s[hi] - s[lo])


def rpbd_q(values_cents: list[int], min_n: int = 10) -> tuple[Optional[Fraction], Optional[str]]:
    if len(values_cents) < min_n:
        return None, "QUANTILE_N_TOO_SMALL"
    md = median(values_cents)
    return (quantile_type7(values_cents, Fraction(9, 10)) - quantile_type7(values_cents, Fraction(1, 10))) / md, None


def classify(delta: Fraction, eps: Fraction) -> str:
    """Exakter Vergleich: -eps <= delta <= eps ist stabil (Grenze inklusiv, Spez. M09)."""
    if delta > eps:
        return "DIVERGENCE"
    if delta < -eps:
        return "CONVERGENCE"
    return "STABLE"


# ---------------------------------------------------------------- Datenmodell

# Beobachtung: (gruppe, id, jahr, base_cents, z_cents | None)  – None = Zulage unbekannt


def pay(obs, basis: str) -> tuple[Optional[int], Optional[str]]:
    _, _, _, b, z = obs
    if b is None:
        return None, "MISSING_BASE"
    if basis == "BASE":
        return b, None
    if z is None:
        return None, "MISSING_COMPONENT"
    return b + z, None


def series(observations, group: str, basis: str, eps: Fraction = Fraction(1, 100)):
    """Dynamische Kohorte: je Jahr alle gültigen Beobachtungen. Δ nur zu benachbartem Kalenderjahr."""
    years = sorted({o[2] for o in observations if o[0] == group})
    out = {}
    for y in years:
        vals, excluded = [], []
        for o in observations:
            if o[0] == group and o[2] == y:
                v, why = pay(o, basis)
                (vals.append(v) if v is not None else excluded.append((o[1], why)))
        st = rpbd_stat(vals)
        row = {"stat": st, "excluded": excluded, "ids": sorted(o[1] for o in observations if o[0] == group and o[2] == y and pay(o, basis)[0] is not None)}
        prev = out.get(y - 1)
        if prev is None:
            row["delta_reason"] = "YEAR_GAP" if any(py < y for py in out) else "FIRST_PERIOD"
        elif prev["stat"].rpbd is None or st.rpbd is None:
            row["delta_reason"] = "INSUFFICIENT_N"
        else:
            row["delta"] = st.rpbd - prev["stat"].rpbd
            row["class"] = classify(row["delta"], eps)
            joined = set(row["ids"]) - set(prev["ids"])
            left = set(prev["ids"]) - set(row["ids"])
            row["joined"], row["left"] = len(joined), len(left)
        out[y] = row
    return out


def fixed_cohort(observations, group: str, years: list[int], basis: str):
    """COHORT-1: Schnittmenge der IDs mit gültigem Wert in JEDEM gewählten Jahr."""
    per_year = {}
    for y in years:
        ids = {}
        for o in observations:
            if o[0] == group and o[2] == y:
                v, _ = pay(o, basis)
                if v is not None:
                    ids[o[1]] = v
        if not ids:
            return {"reason": "COHORT_NOT_COMPARABLE", "missing_year": y}
        per_year[y] = ids
    members = set.intersection(*(set(d) for d in per_year.values()))
    res = {"members": sorted(members), "years": {}}
    for y in years:
        st = rpbd_stat([per_year[y][i] for i in members])
        res["years"][y] = {"n_fixed": len(members), "n_dynamic": len(per_year[y]), "stat": st}
    a, b = years[0], years[-1]
    ra, rb = res["years"][a]["stat"].rpbd, res["years"][b]["stat"].rpbd
    res["cum_delta"] = (rb - ra) if ra is not None and rb is not None else None
    return res


# ---------------------------------------------------------------- Fixtures

def obs_from_table(group, rows):
    """rows: (id, jahr, base_eur, z_eur|None)"""
    return [(group, i, y, cents(b), None if z is None else cents(z)) for (i, y, b, z) in rows]


# 10.1: vorhandene Eingabevorlage (Gruppen umbenannt: A = 'PS-Senior Consultants', B = 'R&D-UX')
TEMPLATE = obs_from_table("A", [
    ("MA1", 2025, 10000, 0), ("MA2", 2025, 7000, 0),
    ("MA1", 2026, 10000, 0), ("MA2", 2026, 7000, 0), ("MA3", 2026, 20000, 0),
    ("MA1", 2027, 80000, 0), ("MA2", 2027, 60000, 0), ("MA3", 2027, 55000, 5000),
]) + obs_from_table("B", [
    ("MA1", 2025, 55000, 0), ("MA2", 2025, 58500, 0), ("MA3", 2025, 62000, 0),
    ("MA1", 2026, 57000, 0), ("MA2", 2026, 59000, 0), ("MA3", 2026, 62000, 0),
    ("MA1", 2027, 60000, 2000), ("MA2", 2027, 60000, 2000), ("MA3", 2027, 63000, 2000),
])

# Paper (Logara 2026), Tabellen 3 und 4: Gesamt = Gehalt + geldwerte Leistung; "–" als 0 gelesen
PAPER = obs_from_table("A", [
    ("1", 2023, 70000, 0), ("2", 2023, 50000, 0),
    ("1", 2024, 77000, 0), ("2", 2024, 55000, 0), ("3", 2024, 53000, 5000),
    ("1", 2025, 80000, 0), ("2", 2025, 60000, 0), ("3", 2025, 55000, 5000),
]) + obs_from_table("B", [
    ("4", 2023, 55000, 0), ("5", 2023, 58500, 0), ("6", 2023, 62000, 0),
    ("4", 2024, 57000, 0), ("5", 2024, 59000, 0), ("6", 2024, 62000, 0),
    ("4", 2025, 60000, 2000), ("5", 2025, 60000, 2000), ("6", 2025, 63000, 2000),
])


def R(x: Optional[Fraction]) -> Optional[str]:
    """Ausgabe: 12 signifikante Nachkommastellen, rundet nur in der Ausgabe."""
    return None if x is None else f"{float(x):.12f}"


def eur(x) -> Optional[str]:
    return None if x is None else f"{float(Fraction(x) / 100):.2f}"


def dump_series(observations, basis):
    out = {}
    for g in sorted({o[0] for o in observations}):
        out[g] = {}
        for y, row in series(observations, g, basis).items():
            st = row["stat"]
            out[g][str(y)] = {
                "n": st.n, "min": eur(st.min), "max": eur(st.max), "median": eur(st.med), "mean": eur(st.mean),
                "range": eur(None if st.min is None else st.max - st.min),
                "rpbd": R(st.rpbd), "rpbd_exact": None if st.rpbd is None else str(st.rpbd), "reason": st.reason,
                "delta_prev": R(row.get("delta")), "delta_exact": None if row.get("delta") is None else str(row["delta"]),
                "class_eps_0.01": row.get("class"), "delta_reason": row.get("delta_reason"),
                "joined": row.get("joined"), "left": row.get("left"),
                "excluded": row["excluded"],
            }
    return out


def run() -> dict:
    E: dict = {"method_version": METHOD_VERSION, "generator": "rpbd_reference.py (Fraction, exakt)"}

    E["T10_1_template_TOTAL"] = dump_series(TEMPLATE, "TOTAL")
    E["T10_1_template_BASE"] = dump_series(TEMPLATE, "BASE")
    E["PAPER_TOTAL"] = dump_series(PAPER, "TOTAL")

    fc = fixed_cohort(TEMPLATE, "A", [2025, 2026, 2027], "TOTAL")
    E["C01_fixed_cohort_A_2025_2027"] = {
        "members": fc["members"],
        "years": {str(y): {"n_fixed": v["n_fixed"], "n_dynamic": v["n_dynamic"], "rpbd": R(v["stat"].rpbd)} for y, v in fc["years"].items()},
        "cum_delta": R(fc["cum_delta"]),
    }
    fc2 = fixed_cohort(TEMPLATE, "A", [2026, 2027], "TOTAL")
    E["C01b_fixed_cohort_A_2026_2027"] = {
        "members": fc2["members"],
        "years": {str(y): {"n_fixed": v["n_fixed"], "rpbd": R(v["stat"].rpbd)} for y, v in fc2["years"].items()},
        "cum_delta": R(fc2["cum_delta"]),
    }

    # Paper-Mehrperiodenmaße (Gl. 5, 6, 10, 12) – im Paper definiert, für das Beispiel nicht berechnet
    pa = series(PAPER, "A", "TOTAL"); pb = series(PAPER, "B", "TOTAL")
    def multi(s, a, b):
        ra, rb = s[a]["stat"].rpbd, s[b]["stat"].rpbd
        return {"eq5_cum": R(rb - ra), "eq6_avg_per_period": R((rb - ra) / (b - a)),
                "eq10_rel_last": R(s[b]["stat"].rpbd / s[b - 1]["stat"].rpbd - 1),
                "eq12_log": f"{math.log(float(rb / ra)):.12f}"}
    E["PAPER_multi_period"] = {"A_2023_2025": multi(pa, 2023, 2025), "B_2023_2025": multi(pb, 2023, 2025)}

    # Spez. 10.2 – M-Tests
    M = {}
    M["M01"] = {"rpbd": R(rpbd_stat([cents(50000), cents(70000)]).rpbd), "median": eur(rpbd_stat([cents(50000), cents(70000)]).med)}
    M["M02"] = {"rpbd": R(rpbd_stat([cents(50000)] * 3).rpbd)}
    M["M03"] = {"one": rpbd_stat([cents(50000)]).reason, "none": rpbd_stat([]).reason}
    gap = obs_from_table("G", [("1", 2024, 50000, 0), ("2", 2024, 70000, 0), ("1", 2026, 50000, 0), ("2", 2026, 80000, 0)])
    sg = series(gap, "G", "TOTAL")
    M["M04"] = {"delta_prev_2026": R(sg[2026].get("delta")), "delta_reason_2026": sg[2026].get("delta_reason"),
                "interval_delta_2024_2026": R(sg[2026]["stat"].rpbd - sg[2024]["stat"].rpbd)}
    m5 = obs_from_table("X", [("1", 2026, 55000, 5000), ("2", 2026, 60000, 0)])
    M["M05"] = {"BASE": R(series(m5, "X", "BASE")[2026]["stat"].rpbd), "TOTAL": R(series(m5, "X", "TOTAL")[2026]["stat"].rpbd)}
    m6 = obs_from_table("X", [("1", 2026, 55000, None), ("2", 2026, 60000, 0), ("3", 2026, 65000, 0)])
    s6t = series(m6, "X", "TOTAL")[2026]; s6b = series(m6, "X", "BASE")[2026]
    M["M06"] = {"TOTAL_blocked_by_default": bool(s6t["excluded"]), "TOTAL_excluded": s6t["excluded"],
                "TOTAL_partial_if_user_allows": R(s6t["stat"].rpbd), "BASE_rpbd": R(s6b["stat"].rpbd)}
    m7 = [cents(v * 1000) for v in (40, 45, 50, 55, 60, 65, 70, 75, 80, 85)]
    q, _ = rpbd_q(m7)
    M["M07"] = {"median": eur(median(m7)), "P10": eur(quantile_type7(m7, Fraction(1, 10))), "P90": eur(quantile_type7(m7, Fraction(9, 10))),
                "rpbd": R(rpbd_stat(m7).rpbd), "rpbd_q": R(q)}
    M["M08"] = {"rpbd_q_reason": rpbd_q(m7[:9])[1]}
    eps = Fraction(1, 100)
    M["M09"] = {"+0.01": classify(Fraction(1, 100), eps), "-0.01": classify(Fraction(-1, 100), eps),
                "+0.01001": classify(Fraction(1001, 100000), eps), "-0.01001": classify(Fraction(-1001, 100000), eps)}
    # M09-float: exakt Δ = +0,01 (0,30 -> 0,31); in IEEE-754 ergibt 0.31-0.30 = 0.010000000000000009
    a = rpbd_stat([cents(85), cents(100), cents(115)]).rpbd; b = rpbd_stat([cents("84.5"), cents(100), cents("115.5")]).rpbd
    M["M09_float_boundary"] = {"exact_delta": str(b - a), "class_exact": classify(b - a, eps),
                               "float_delta": repr((115.5 - 84.5) / 100 - (115 - 85) / 100)}
    M["M10"] = {"rpbd_before": R(rpbd_stat([cents(50000), cents(60000), cents(70000)]).rpbd),
                "rpbd_after": R(rpbd_stat([cents(52000), cents(62000), cents(72000)]).rpbd), "abs_range_before_after": "20000.00 / 20000.00"}
    M["M11"] = {"rpbd_year1": R(rpbd_stat([cents(v) for v in (50, 50, 60, 60)]).rpbd), "rpbd_year2": R(rpbd_stat([cents(v) for v in (50, 50, 60, 60)]).rpbd)}
    E["M"] = M

    # Spez. 10.2 – S-Tests (FTE-Modellsumme, kein Payroll-Aufwand)
    base = [cents(50000), cents(70000)]
    s1 = [v * 110 // 100 for v in base]
    s2 = [v + cents(5000) for v in base]
    s3 = base + [cents(90000)]
    E["S"] = {
        "S01": {"values": [eur(v) for v in s1], "rpbd": R(rpbd_stat(s1).rpbd), "model_sum": f"{eur(sum(base))} -> {eur(sum(s1))}"},
        "S02": {"median": eur(median(s2)), "rpbd": R(rpbd_stat(s2).rpbd), "model_sum": eur(sum(s2))},
        "S03": {"n": 3, "median": eur(median(s3)), "rpbd": R(rpbd_stat(s3).rpbd), "model_sum": eur(sum(s3))},
    }

    # Eigenschaften (Property-Checks, Spez. 10.2 Schluss)
    vals = [cents(v) for v in (51234, 48000, 61000, 75500, 59999)]
    r0 = rpbd_stat(vals).rpbd
    E["properties"] = {
        "permutation_invariant": rpbd_stat(list(reversed(vals))).rpbd == r0,
        "scale_invariant_x3": rpbd_stat([v * 3 for v in vals]).rpbd == r0,
        "non_negative": r0 >= 0,
        "identical_values_zero": rpbd_stat([cents(1000)] * 5).rpbd == 0,
    }
    return E


if __name__ == "__main__":
    E = run()
    if len(sys.argv) > 2 and sys.argv[1] == "--json":
        with open(sys.argv[2], "w", encoding="utf-8") as f:
            json.dump(E, f, ensure_ascii=False, indent=1, default=str)
    print(json.dumps(E, ensure_ascii=False, indent=1, default=str))
