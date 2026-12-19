# Sammelartikel selbst lesen — PoC (08.10.2026)

Fahrplan-Schritte 6 und 7 in [autonomie-plan.md](../autonomie-plan.md): Was heute ein Mensch aus
Sammelartikeln abschreibt (Crunchyrolls Season-Lineup, Anime2Yous Anbieter-Listen), soll ein Lauf selbst
in Termine, Ankündigungen und Synchro-Befunde übersetzen. Dieser PoC misst, wie weit ein regelbasierter
Weg trägt. **Nichts davon ist in den Bau eingehängt**; der Code liegt in `pipeline/sammelartikel-poc.ts`
und `pipeline/lib/aussagen*.ts`, die Zusicherungen in `pipeline/check-sammelartikel.ts`, die Ausgabe in
`data/proposals/aussagen.json` (ohne Handlungstexte, siehe Rechte).

**Aufbau:** Diese Datei ist nur der Einstieg. Der Inhalt liegt in `docs/wissen/sammelartikel-poc/`, ein `##`-Abschnitt je Datei (je ≤ 5 KB). Erst das passende Verzeichnis lesen, dann nur den Teil. Suche: `grep -rn "<Stichwort>" docs/wissen/sammelartikel-poc/`. Neue Erkenntnis: neue Teildatei plus eine Zeile im jüngsten Verzeichnis.

Dateikopf (Zweck, Wann lesen, Kurzlage im Rest): [einleitung](sammelartikel-poc/einleitung.md).

## Verzeichnisse

- [verzeichnis-1](sammelartikel-poc/verzeichnis-1.md) — 14 Abschnitte: Einleitung … Ablage der entschiedenen Aussagen und Ausschluss im…
