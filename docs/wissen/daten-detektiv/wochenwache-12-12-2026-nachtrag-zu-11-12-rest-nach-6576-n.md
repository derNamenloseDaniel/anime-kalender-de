## Wochenwache 12.12.2026 (Nachtrag zu 11.12.): Rest nach #6576 (N-299, 13.12.2026)

Die 17 Funde der Wochenwache (12.12. 14:33) stammen vom Stand vor #6576 (gemergt 12.12. 16:58). `npm run detektiv -- --nur DD-10,DD-02,DD-16,DD-19` am Stand `origin/zug` (13.12.2026) zeigt DD-10 4, DD-02 10, DD-16 52, DD-19 0 Treffer; `--wache` meldet davon nur 4 neue Schlüssel (alle DD-16) und 3 tote Schlüssel der Liste. Die Bekannt-Liste hat danach 85 Schlüssel (DD-10 4, DD-02 10, DD-24 19, DD-16 52; gezählt über alle Regeln der Datei).

| Fund | Beurteilung | Folge |
|---|---|---|
| DD-10 Marronniers, Tank Chair, Tokyo Revengers S3, Space Mercenary | schon bekannt (#6576); Marronniers: Quelle AniList 11.12.2026 (RELEASING, Folge 11 am 12.12., Finale 13.02.2027), nicht neu abgerufen | keine Änderung |
| DD-02 Wolf Girl & Black Prince (13 statt 12) | schon bekannt (#6576), Beurteilung dort | keine Änderung |
| DD-16 Inazuma Eleven S1 | Doppel schon in #6576 behoben; der Fund `inazuma-eleven-s1-box` ist keine neue Meldung von `--wache` | keine Änderung |
| DD-16 4 neue Namenssuchen: `koenigin-der-tausend-jahre-komplettbox` (handgepflegt, löst den toten Schlüssel `auto-a2y-1548-disc-2027-01-28` ab), Shin-chan 29.01., Sakamoto Days 11.12., Bocchi the Rock! 15.01. | gleiche Klasse wie die 51 bekannten: Namenssuche ohne eindeutige EAN, im Panel als Suche beschriftet; ein Handlink ohne EAN zählt in die Ratsche (entfernt 17.12.2026); amazon.de wird nicht abgerufen | Bekannt (90 Tage) |
| 3 tote Schlüssel (`auto-a2y-1548-disc-2027-01-28`, `auto-a2y-154965-disc-2026-11-06`, `auto-a2y-813-disc-2027-01-15`) | schlagen im Bestand nicht mehr an: Yamada-kun Vol. 1 trägt 20.11., Dragon Ball Z 15.01. steht als Filmbox Movies Vol. 2 (`releases.json`, 13.12.2026); die zwei als „OFFEN“ geführten Fälle sind damit im Bestand erledigt, die Ursache im Bau habe ich nicht untersucht | aus der Liste entfernt (`--bekannt-schreiben` räumt tote Schlüssel selbst) |
