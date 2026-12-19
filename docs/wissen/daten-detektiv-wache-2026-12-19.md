# Wochenwache 19.12.2026 (N-653): 0 neue Funde, 4 tote Schlüssel, `--wache` kennt die offene Disc-Liste

Eigene Datei, damit die Teile `daten-detektiv/wochenwache-11-12-2026-24-neue-funde-dd-10-dd-02-dd-16-dd-19.md` und `daten-detektiv/wochenwache-12-12-2026-nachtrag-zu-11-12-rest-nach-6576-n.md` nicht wachsen (je ≤ 5 KB, `tools/md-groesse.mjs`); Vorgänger: die Abschnitte „Wochenwache 11.12.2026“ und „12.12.2026“ dort, die Tabelle „Regel-Tabelle“ trägt den Stand 18.12.

`npm run detektiv -- --heute 2026-12-19` und `--wache` am Stand `origin/zug` vom 19.12.2026. Datenstand laut Werkzeug: `public/data` vom 18.12.2026 23:13 UTC, jüngste Handdaten 19.12. 00:21 (ÄLTER: Funde können schon behoben sein); der Bau wurde nicht neu gefahren.

## Zahlen je Regel (Treffer / geprüft)

| Regel | 19.12. | 18.12. (Tabelle) | Verbleib |
|---|---|---|---|
| DD-24 ohne jeden Beleg | 19 / 2941 | 19 / 2941 | 19 bekannt, keine Änderung |
| DD-02 Release-Folgen über Titel-Folgen | 9 / 643 | 11 / 641 | 9 bekannt (adn-1143, adn-22, concrete-revolutio-primevideo, 6 weitere in `data/detektiv-bekannt.json`); `auto-384-primevideo` (Gantz) schlägt nicht mehr an, Eintrag gestrichen |
| DD-16 Disc ohne Produktseite | 236 / 270 | 63 / 271 | 63 beim Detektiv bekannt, 173 in der offenen Liste (siehe unten), 0 neu |
| DD-10 „läuft“ ohne Lebenszeichen | 4 / 27 | 4 / 27 | bekannt (Ablauf 2027), keine Änderung |
| DD-03 Weg 404 | 1 / 1643 | 1 / 1643 | Joyn-Weg Detektiv Conan 1-Million-Dollar-Pentagramm, bekannt |
| DD-22, DD-09, DD-18 (Kennzahlen) | 39 / 2051, 62 / 196, 51 / 2567 | 39 / 2050, 62 / 196, 51 / 2566 | nicht Teil der Wache |
| DD-01, 04, 05, 06, 07, 08, 11, 12, 13, 14, 15, 17, 19, 20, 21, 23, 25 | je 0 | je 0 | keine Funde |

Echte neue Funde seit der Wache vom 12.12.: **0**. Die Wache vom 18.12. (#7236) hatte die DD-16- und DD-02-Funde dieser Woche schon einzeln eingeordnet.

## Fehlalarm der Wache: 173 „neue“ DD-16-Funde (Regelschärfung)

`--wache` meldete 173 DD-16-Schlüssel als neu. Ursache: Seit #7146 (Daniel 17.12.2026: nirgends eine Suchadresse, auch nicht die EAN-Suche) hat jede Disc ohne ASIN keinen Kaufweg; die Bestandsprüfung `pipeline/check-disc-ohne-produktseite-bestand.ts` führt sie in `tools/disc-ohne-produktseite-offen.json` (Schlüssel = Slug, Grund einheitlich „Kein Kaufweg seit PR 7146 … ASIN zur EAN in `data/disc-asin.json` eintragen“) und gibt „236 von 270 Discs, alle bekannt (63 beim Detektiv, 173 offen), keine neue“ aus. Die Wache kannte diese Liste nicht und hätte jede Woche 173 Funde gemeldet, hinter denen ein echter neuer verschwindet.

Regel jetzt: `neueFunde` nimmt Schlüssel aus, die eine andere Ratsche als offen führt (`ladeOffen` in `tools/daten-detektiv/wache.ts`; heute nur DD-16 aus der offenen Disc-Liste, nur für diese Regel). `--wache` am Stand zug: 173 neu, danach 0 neu und 0 Mängel. Test gegen Soll-Literale in `tools/daten-detektiv-wache.test.mjs`, `tools/daten-detektiv-wache-lauf.test.mjs` und (echtes Skript mit Wegwerf-Wurzel) `tools/daten-detektiv-datenstand.test.mjs`; Basisbeleg: gegen die Quellen von zug rot (Lauf-Test: Assertion, Wache-Test: fehlender Export); Mutationsprobe `tools/mutationen/detektiv-bekannt-liste.json` 58 von 58 rot (6 neue Mutanten), `tools/mutationen/detektiv-datenstand.json` 14 von 14 rot (1 neuer). Die Bekannt-Liste bleibt unverändert streng: ein Fund außerhalb von Bekannt-Liste und offener Liste meldet sich weiter.

## Datenkorrekturen dieser Wache

Keine am Datensatz. Aufgeräumt wurden Listen, die nur sinken dürfen:

- Bekannt-Liste, 4 tote Schlüssel gestrichen (`--bekannt-schreiben` ohne `--neue-aufnehmen`): `auto-384-primevideo` (DD-02); `auto-a2y-109-disc-2027-03-25`, `auto-a2y-179950-disc-2027-03-25`, `auto-a2y-196144-disc-2027-03-25` (DD-16; Burst Angel, Petals of Reincarnation, Snowball Earth heißen im Bestand jetzt `auto-109-disc`, `auto-179950-disc`, `auto-196144-disc`, 25.03.2027, ohne Kaufweg und stehen in der offenen Liste). Die Bekannt-Liste hat danach 96 Schlüssel (DD-02 9, DD-03 1, DD-10 4, DD-16 63, DD-24 19).
- Offene Disc-Liste: `auto-11757-disc` gestrichen (Warnung der Bestandsprüfung; die Preisaktion zu Sword Art Online wird seit #7236 kein Disc-Termin mehr, im Bestand gibt es zu 11757 nur noch `adn-442-s1-20250611`). Die Liste hat danach 187 Einträge.

## Offen, Beleg fehlt (Regel c): 173 Discs ohne Kaufweg

Kennung: Slug in `tools/disc-ohne-produktseite-offen.json` (173 mit „Kein Kaufweg seit PR 7146“; die 14 „Amazon-Namenssuche“-Einträge stehen zugleich in der Bekannt-Liste). Grund aller 173: Die ASIN zur EAN fehlt in `data/disc-asin.json` (3 Einträge) und `data/disc-asin-offen.json` (3 Einträge); sie ließe sich nur über amazon.de ermitteln, das hier nicht abgerufen wird. Kein Eintrag ohne Beleg, keine Korrektur möglich; Abbau über den lokalen Lauf, den die offene Liste nennt.
