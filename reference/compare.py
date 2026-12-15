"""
RPBD INSIGHT – unabhängige Gegenprüfung (AP01)
==============================================
Vergleicht die Engine-Ergebnisse (TypeScript, exakte Brüche) mit der unabhängig in Python
berechneten AP00-Referenz (reference/expected_values.json). Nur Python-Standardbibliothek.

Aufruf:  python3 reference/compare.py out/engine_results.json reference/expected_values.json
Exit-Code 0 = alle Vergleiche gleich, 1 = Abweichung.
"""
import json
import sys
from fractions import Fraction


def frac(s):
    return None if s is None else Fraction(s)


def f12(x):
    """Wie die Referenz formatiert: 12 Nachkommastellen aus float(Fraction)."""
    return None if x is None else f"{float(x):.12f}"


rows = []


def check(case, what, engine, reference, equal):
    rows.append((case, what, str(engine), str(reference), "OK" if equal else "ABWEICHUNG"))


def main(eng_path, ref_path):
    E = json.load(open(eng_path, encoding="utf-8"))
    R = json.load(open(ref_path, encoding="utf-8"))

    # Zeitreihen: exakter Bruchvergleich
    for ekey, rkey in [("T10_1_template_TOTAL", "T10_1_template_TOTAL"), ("T10_1_template_BASE", "T10_1_template_BASE"),
                       ("LEGACY_BLOCK_TOTAL", "T10_1_template_TOTAL"), ("PAPER_TOTAL", "PAPER_TOTAL")]:
        for g, years in R[rkey].items():
            for y, r in years.items():
                e = E[ekey][g][y]
                check(ekey, f"{g} {y} n", e["n"], r["n"], e["n"] == r["n"])
                check(ekey, f"{g} {y} Median (EUR)", e["median_eur"], r["median"], frac(e["median_eur"]) == Fraction(r["median"]))
                check(ekey, f"{g} {y} RPBD", e["rpbd"], r["rpbd_exact"], frac(e["rpbd"]) == Fraction(r["rpbd_exact"]))
                if r["delta_exact"] is not None:
                    check(ekey, f"{g} {y} ΔRPBD", e["delta"], r["delta_exact"], frac(e["delta"]) == Fraction(r["delta_exact"]))
                    check(ekey, f"{g} {y} Klasse (ε=0,01)", e["class"], r["class_eps_0.01"], e["class"] == r["class_eps_0.01"])

    # Feste Kohorte (Referenz mit 12 Nachkommastellen)
    for key in ["C01_fixed_cohort_A_2025_2027", "C01b_fixed_cohort_A_2026_2027"]:
        e, r = E[key], R[key]
        check(key, "Mitglieder", e["members"], r["members"], e["members"] == r["members"])
        for y, ry in r["years"].items():
            check(key, f"{y} RPBD", e["years"][y]["rpbd"], ry["rpbd"], f12(frac(e["years"][y]["rpbd"])) == ry["rpbd"])
            check(key, f"{y} n fest", e["years"][y]["n_fixed"], ry["n_fixed"], e["years"][y]["n_fixed"] == ry["n_fixed"])
        check(key, "kumulativ", e["cum"], r["cum_delta"], f12(frac(e["cum"])) == r["cum_delta"])

    # M-Tests
    M, RM = E["M"], R["M"]
    def m(case, field, rfield=None, conv=f12):
        ev, rv = M[case][field], RM[case][rfield or field]
        val = conv(frac(ev)) if conv else ev
        check(case, field, ev, rv, val == rv)
    m("M01", "rpbd"); m("M01", "median_eur", "median", lambda x: f"{float(x):.2f}")
    m("M02", "rpbd")
    check("M03", "eine Person", M["M03"]["one"], RM["M03"]["one"], M["M03"]["one"] == RM["M03"]["one"])
    check("M03", "kein Wert statt 0", M["M03"]["none_rpbd"], None, M["M03"]["none_rpbd"] is None)
    check("M04", "Vorjahres-Δ 2026", M["M04"]["delta_prev_2026"], RM["M04"]["delta_prev_2026"], M["M04"]["delta_prev_2026"] is None and RM["M04"]["delta_prev_2026"] is None)
    check("M04", "Grund", M["M04"]["delta_reason_2026"], RM["M04"]["delta_reason_2026"], M["M04"]["delta_reason_2026"] == RM["M04"]["delta_reason_2026"])
    m("M04", "interval_delta_2024_2026")
    m("M05", "BASE"); m("M05", "TOTAL")
    check("M06", "TOTAL blockiert", M["M06"]["TOTAL_blocked_by_default"], RM["M06"]["TOTAL_blocked_by_default"], M["M06"]["TOTAL_blocked_by_default"] == RM["M06"]["TOTAL_blocked_by_default"])
    m("M06", "TOTAL_partial_if_user_allows"); m("M06", "BASE_rpbd")
    for fld, rf in [("median_eur", "median"), ("P10_eur", "P10"), ("P90_eur", "P90")]:
        m("M07", fld, rf, lambda x: f"{float(x):.2f}")
    m("M07", "rpbd"); m("M07", "rpbd_q")
    check("M08", "Grund", M["M08"]["rpbd_q_reason"], RM["M08"]["rpbd_q_reason"], M["M08"]["rpbd_q_reason"] == RM["M08"]["rpbd_q_reason"])
    check("M09f", "exaktes Δ", M["M09_float_boundary"]["exact_delta"], RM["M09_float_boundary"]["exact_delta"], frac(M["M09_float_boundary"]["exact_delta"]) == Fraction(RM["M09_float_boundary"]["exact_delta"]))
    check("M09f", "Klasse", M["M09_float_boundary"]["class_exact"], RM["M09_float_boundary"]["class_exact"], M["M09_float_boundary"]["class_exact"] == RM["M09_float_boundary"]["class_exact"])
    m("M10", "rpbd_before"); m("M10", "rpbd_after")
    m("M11", "rpbd_year1"); m("M11", "rpbd_year2")

    bad = [r for r in rows if r[4] != "OK"]
    print("| Fall | Prüfung | Engine | Referenz | Ergebnis |")
    print("|---|---|---|---|---|")
    for r in rows:
        print("| " + " | ".join(r) + " |")
    print(f"\n{len(rows)} Vergleiche, {len(rows) - len(bad)} OK, {len(bad)} Abweichungen")
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], sys.argv[2]))
