# Projektregeln: anime-kalender-de

Kurzfassung. Volltext, Anlässe, Zahlen, Laufkennungen: [docs/wissen/projektregeln-im-detail.md](docs/wissen/projektregeln-im-detail.md) — bei Zweifeln dort nachlesen; neue Anlässe kommen dorthin, hier höchstens ein Halbsatz.

Alle Regeln: Wurzel `.claude/rules/00-wurzel.md` (immer geladen), Volltext in den Blättern unter `.claude/baum/`.

## Projektziel

Gesamtüberblick aller **Animation mit deutscher Synchronfassung** (nicht nur japanisch), erschienen und angekündigt: filterbar, durchsuchbar, als Kalendereintrag übernehmbar. Synchro ist nicht Untertitel; nichts behaupten, was nicht belegt ist; Unsicheres kennzeichnen statt weglassen (gestrichen wird nur, was eine Quelle widerlegt); nicht nur wann, auch wo; Nutzertexte aufs Wesentliche, kein Geschwafel (Skill `kurze-texte-fuer-nutzer`); rechtzeitig Bescheid geben (Kalender-Abo, ICS, Newsletter). Kein Ziel: Community, Bewertungen.

**Leitziel Mobile Performance** (Skill `web-best-practice`, [ZIELE.md](ZIELE.md)). **Nichtkommerziell, für immer:** keine Werbung, kein Tracking zu Werbezwecken.

## Wissen nach Thema (Einstiegsdatei lesen, dann nur den Teil)

Große Wissensdateien sind aufgeteilt: `docs/wissen/<datei>.md` ist nur der Einstieg (≤ 5 KB), die Teile liegen in `docs/wissen/<datei>/` (je ≤ 5 KB, ein `##`-Abschnitt je Datei, Verzeichnisse `verzeichnis-<n>.md`). Lesen: Einstieg → Verzeichnis → Teil; Suche `grep -rn "<Stichwort>" docs/wissen/<datei>/`. Aufgeteilt: [betrieb.md](docs/wissen/betrieb.md) · [quellen.md](docs/wissen/quellen.md) · [erweiterung.md](docs/wissen/erweiterung.md) · [datensatz.md](docs/wissen/datensatz.md) · [maengel.md](docs/wissen/maengel.md) · [projektregeln-im-detail.md](docs/wissen/projektregeln-im-detail.md) · [sitzung-2026-10-02-analyse-und-umstellung.md](docs/wissen/sitzung-2026-10-02-analyse-und-umstellung.md) · [synchro-recherche-2026-10-06.md](docs/wissen/synchro-recherche-2026-10-06.md) · [design-regeln.md](docs/wissen/design-regeln.md) · [news-plan.md](docs/wissen/news-plan.md) · [daten-detektiv.md](docs/wissen/daten-detektiv.md) · [sammelartikel-poc.md](docs/wissen/sammelartikel-poc.md) · [folgentitel-quellen.md](docs/wissen/folgentitel-quellen.md) · [plan-horizonte-staffel-eintraege.md](docs/wissen/plan-horizonte-staffel-eintraege.md). Noch ganz (`grep -n "^## " <datei>`): [karte.md](docs/wissen/karte.md) (Einstieg) · [meine-woche.md](docs/wissen/meine-woche.md) · [seo.md](docs/wissen/seo.md). Neue Erkenntnisse: in einer aufgeteilten Datei als neue Teildatei plus Zeile im jüngsten Verzeichnis, sonst als `##`-Abschnitt mit Datum. Aufteilen: `node tools/wissen-aufteilen.mjs <datei>` (Trockenlauf, `--schreiben`).
