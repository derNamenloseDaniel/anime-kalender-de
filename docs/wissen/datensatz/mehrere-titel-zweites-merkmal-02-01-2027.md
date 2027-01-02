## Der Name passt auf mehrere Titel: ein zweites Merkmal entscheidet (02.01.2027)

Ursachen „Mehrere Titel passen zu …“ und „Nur ein ähnlicher Name zu …“. Der Name schlägt nur vor; zugeordnet wird in `pipeline/lib/titel-unter-mehreren.ts` erst, wenn ein zweites Merkmal der Meldung genau einen Ausgang zulässt:

- **Netflix-Staffelliste:** ab Staffel 1 haben zwei oder mehr genau unsere Folgenzahl, und die Titel heißen wörtlich gleich (Oshi no Ko, 11 und 13).
- **ADN-Staffel:** `data/adn-staffelzuordnung.yaml` kennt den Titel, die Folgenzahl stimmt (Demon Slave, 12 und 12).
- **Folgensumme ab dem genannten Titel:** Der Name steht wörtlich an genau einem Titel, und nur ab ihm ergeben zwei oder mehr Glieder der Reihe die Zahl der Seite (Captain Tsubasa (2018), 91 = 52 + 39).
- **Nummerierte Teile** (`staffel-nach-teilen.ts`): Amazon verkauft Miraculous in 24 Teilen. Der Reihe nach gelegt treffen sie jede Staffelgrenze genau (8+6+6+6 = 26, 1 = Weihnachts-Special, 6+6+6+7 = 25 …). Teil 1 muss schon an unserer Staffel 1 stehen.
- **Werk ohne Synchro mit genau diesem Namen:** Die ähnlich benannten Titel haben auch zusammen weniger Folgen (Rilakkuma, 31 gegen 13 + 8).

**Ein einzelner Titel mit passender Folgenzahl genügt nicht.** Gegenprobe an rund 1715 belegten Prime-Seiten, jede noch einmal unter den Namen ihrer Reihe: Mit einzelnen Titeln waren 26 von 241 Antworten falsch (Zero no Tsukaima, Maidragon: 12 oder 13 Folgen haben viele, und Amazon nennt spätere Staffeln wie die erste). Ab zwei Gliedern stimmten 20 von 20, darunter die JoJo-Seite B0CJC149XP, deren falschen Beleg #8848 berichtigt hat.

**Reihenfolge in Amazons Teilen:** Die Bereiche „Folgen 7–12“ zählen in Amazons Reihenfolge. Einzelne Folgen liegen bei uns auf einem anderen Platz (Optigami: bei Amazon 7, bei uns 10). Solange alle Teile einer Staffel dasselbe sagen, ändert das nichts.

**Offen bleibt:** Fairy Tail (24 von 175 Folgen, zwei Serien dieses Namens), Miraculous Teil 19 bis 24 (Staffel 5 und 6 führen wir nicht), jede Gruppe mit „nicht verfügbar“, Seiten aus dem Kasten „Nicht auf der Prüfliste“ (`unbekannt=1`).
