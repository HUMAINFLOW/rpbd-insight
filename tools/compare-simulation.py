"""
RPBD INSIGHT – unabhängige Gegenprüfung der Simulation (AP03, Spez. §10.2 S01–S03)
==================================================================================
Vergleicht die exakten Ergebnisse der Simulationsschicht (TypeScript, Abschnitt "S" in out/engine_results.json,
erzeugt von tools/export-results.ts) mit den unabhängig in Python berechneten AP00-Referenzwerten
(reference/expected_values.json, Abschnitt "S"). Die Referenzdateien bleiben unverändert. Nur Standardbibliothek.

Aufruf:  python3 tools/compare-simulation.py out/engine_results.json reference/expected_values.json
Exit-Code 0 = alle Vergleiche gleich, 1 = Abweichung.
"""
import json
import sys
from fractions import Fraction


def f12(s):
    return f"{float(Fraction(s)):.12f}"


def e2(s):
    return f"{float(Fraction(s)):.2f}"


def main(eng_path, ref_path):
    E = json.load(open(eng_path, encoding="utf-8"))["S"]
    R = json.load(open(ref_path, encoding="utf-8"))["S"]
    rows = []

    def check(case, what, engine, reference):
        rows.append((case, what, engine, reference, "OK" if engine == reference else "ABWEICHUNG"))

    check("S01", "Werte [Min, Max] (EUR)", [e2(E["S01"]["min_eur"]), e2(E["S01"]["max_eur"])], R["S01"]["values"])
    check("S01", "RPBD", f12(E["S01"]["rpbd"]), R["S01"]["rpbd"])
    check("S01", "Modellsumme (EUR)", f'{e2(E["S01"]["sum_before_eur"])} -> {e2(E["S01"]["sum_after_eur"])}', R["S01"]["model_sum"])
    check("S02", "Median (EUR)", e2(E["S02"]["median_eur"]), R["S02"]["median"])
    check("S02", "RPBD", f12(E["S02"]["rpbd"]), R["S02"]["rpbd"])
    check("S02", "Modellsumme (EUR)", e2(E["S02"]["sum_after_eur"]), R["S02"]["model_sum"])
    check("S03", "n", E["S03"]["n"], R["S03"]["n"])
    check("S03", "Median (EUR)", e2(E["S03"]["median_eur"]), R["S03"]["median"])
    check("S03", "RPBD", f12(E["S03"]["rpbd"]), R["S03"]["rpbd"])
    check("S03", "Modellsumme (EUR)", e2(E["S03"]["sum_after_eur"]), R["S03"]["model_sum"])

    print("# Gegenprüfung Simulation (S01–S03) gegen die AP00-Referenz\n")
    print("| Fall | Größe | Engine | Referenz | Ergebnis |")
    print("|---|---|---|---|---|")
    for r in rows:
        print("| " + " | ".join(str(x) for x in r) + " |")
    bad = [r for r in rows if r[4] != "OK"]
    print(f"\n{len(rows)} Vergleiche, {len(rows) - len(bad)} OK, {len(bad)} Abweichungen")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], sys.argv[2]))
