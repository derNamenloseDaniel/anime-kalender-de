## Anime2You-Lesungen bleiben bis zu ihrem Termin (27.12.2026)

Aus zwei Speichern macht der Bau Termine, beide hatten nur eine feste Frist: Claudes Lesungen (`data/proposals/anime2you-extraktion.json`, 90 Tage ab dem Lesen) und die Aussagen des Sammelartikel-Lesers (`data/proposals/aussagen.json`, 60 Tage ab dem Artikel). Der Termin entsteht bei jedem Bau neu aus der Lesung und verschwand deshalb mit ihr, auch vor seinem Tag.

**Regel** (`pipeline/lib/aufbewahrung.ts`, `bleibtBisZumTermin`): Neben der festen Frist bleibt eine Lesung, solange ihr Tag kommt oder höchstens 60 Tage zurückliegt. Nach 540 Tagen fällt sie immer. Ohne vollen Tag gilt nur die feste Frist.

**Warum 60 Tage Nachfrist:** Eine verschobene Disc hängt an der Lesung mit dem alten Tag. Von 138 gemeldeten Verschiebungen sind 123 höchstens 60 Tage weit.

**Gezählt am 27.12.2026** (Bau aus den Lesungen für jeden Tag bis 31.12.2027 wiederholt, 30 künftige Termine): Ohne die Regel fielen drei Disc-Termine vor ihrem Tag weg (128715 und 125206 am 18.02., Termin 19.02.; 176276 am 17.03., Termin 21.05.), mit ihr keiner. 125206 hat inzwischen einen Handeintrag. Größe: am 27.12. unverändert 1294 Lesungen und 501 Aussagen, im Verlauf höchstens rund 160 Lesungen (115 KB) mehr als vorher.

**Andere Speicher mit künftigen Terminen** haben die Lücke nicht: `anime2you.json` hält jede Meldung, bis ihr Tag vorbei ist (`bleibtImVorrat`); `nicht-zugeordnet.json` entsteht bei jedem Bau neu; Ankündigungen (`ankuendigungen.yaml`, `synchro-ankuendigungen.yaml`) löscht kein Lauf, ohne Jahr gelten sie 365 Tage.

Prüfung: `pipeline/check-lesung-bis-zum-termin.ts`; Mutanten: `tools/mutationen/lesung-bis-zum-termin.json`.
