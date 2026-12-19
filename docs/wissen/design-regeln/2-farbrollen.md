## 2. Farbrollen

Farbwahl, neue Tokens, Hervorhebungen: Skill `farbdesign` (`.claude/skills/farbdesign/SKILL.md`), Hintergrund [farblehre.md](../farblehre.md).

| Rolle | Token | Verwendung |
|---|---|---|
| Grund | `ak-grund` | Seite |
| Fläche | `ak-flaeche` | Karten, Panel, Fenster, Eingabefelder |
| Fläche 2 | `ak-flaeche-2` | abgesetzte Flächen (Segmentgruppe, Chip-Grund), Hover auf Fläche |
| Fläche 3 | `ak-flaeche-3` | Hover auf Fläche 2, gedrückter Zustand neutraler Knöpfe |
| Anbieter-Pille | `ak-pille`, `ak-pille-hover` | Fläche der Anbieter-Pille und ihr Hover (dunkel 1,28:1 Unterschied, die graue Zeile `ak-leise` bleibt darauf ≥ 4,5:1; Paare in der Kontrasttabelle); Stellen: `detail/pille.tsx`, `pillen.tsx`, `merken-optik.ts` |
| Rand / Linie | `ak-rand`, `ak-linie` | Rahmen von Karten und Feldern / Trennlinien |
| Text | `ak-text`, `ak-leise`, `ak-sehr-leise` | Haupttext / Nebentext, Beschriftungen / Platzhalter, Zahlen in Chips |
| Akzent | `ak-akzent`, `ak-akzent-hover`, `ak-auf-akzent` | Primärknopf, gewähltes Segment, Heute, Läuft; Text darauf dunkel |
| Akzent als Text | `ak-akzent-text`, `ak-link` | Akzent in Schriftgröße (hell dunkler, 4,5:1); `ak-link` ist derselbe Wert mit Namen |
| Gewählt | `ak-gewaehlt`, `ak-auf-gewaehlt` | genau eins von n (Reiter, Segment, Navigation) — Alias auf Akzent, damit es einmal umstellbar bleibt |
| Fokus | `ak-fokus` | Fokusring, 2 px, 2 px Abstand (`outline`, nicht `ring`) |
| Gut | `ak-gut`, `ak-gut-text`, `ak-gut-grund`, `ak-auf-gut` | belegt, bestätigt, ✓ Deutsch, Erfolg, gewählte Filter-Pille (Rand); `ak-auf-gut` = Text auf der Füllung (hell weiß, dunkel dunkel; 4,5:1) |
| Fehler | `ak-fehler`, `ak-fehler-text`, `ak-fehler-grund`, `ak-auf-fehler` | Fehler, Abbrechen/Beenden, ausgeschlossene Filter-Pille (Rand); `ak-auf-fehler` = Text auf der Füllung; `.ak-immer-dunkel` gibt Flächen, die in beiden Themen dunkel sind (Beleg-Dialog, Trailer-Fenster), alle Rollen der Dunkelfassung, die ein Kind sonst hell erbt (Liste im Abschnitt Werkzeuge) |
| Warnung | `ak-warnung`, `ak-warnung-text`, `ak-warnung-grund` | Warnung, Hinweis mit Handlungsbedarf, Bugfix in den Patch Notes, **zeitlich begrenzte Preisaktion** (Aktionsbereich im Disc-Bereich mit Rahmen `border-ak-warnung` und Grund `bg-ak-warnung-grund`, Preisschild-Zeichen; News-Art `aktion`; Daniel 09.12.2026) |
| Info | `ak-info`, `ak-info-text`, `ak-info-grund` | erklärende Marke ohne Handlungsbedarf: Nachtrag, Schnellfilter-Band, Neuigkeiten-Marken, „ab 11.10.“-Pille unter „Demnächst“ (nur eine Auskunft über den Start, kein Handlungsbedarf, deshalb Info statt Warnung) |
| TV | `ak-tv`, `ak-tv-grund`, `ak-tv-rand` | nur lineares Fernsehen |
| Katalog | `ak-katalog`, `ak-katalog-text` | nur Katalog-Release |
| Favorit | `ak-favorit`, `ak-favorit-text`, `ak-favorit-rand` | Favoriten-Stern, Favoriten-Rand der Kachel (`ak-favorit-rand`: dunkel wie `ak-favorit`, hell #b07d00 für 3:1 gegen den Seitengrund, 17.10.2026) **und** Disc-Punkt der Neuigkeiten (Gold; die Liste „Was sich getan hat“ färbt Disc ebenfalls gelb; als Punkt `ak-favorit-text`, weil `ak-favorit` hell nur 1,6:1 hat). Die übrigen Punkte der Neuigkeiten und die Chips der News tragen dieselbe Kennfarbe je Art (`web/src/components/news-farben.ts`): neu, Folgen, nachgereicht `ak-gut`; angekündigt, offiziell `ak-info`; Kino, Rhythmus `ak-akzent`; verspätet, nachgetragen `ak-leise` |
| Verpasst heute / gestern | `ak-verpasst-heute`, `ak-auf-verpasst-heute`, `ak-verpasst-gestern`, `ak-verpasst-gestern-text` | Reiter „Verpasst?“ nach Berliner Kalendertag (14.12.2026): „Heute“ kräftig (Rand + Ring 2 px, gefüllter Reiter), „Gestern“ zurückgenommen (Rand 1 px, umrandeter Reiter); Goldfamilie, Rang über Helligkeit/Sättigung, Werte und Begründung in [farblehre.md](../farblehre.md) |
| Finale | `ak-finale`, `ak-finale-text` | Staffelfinale (Ring, Fahne, Punkt am Handy): Gelbgrün, Farbton ~98° — 35° neben Favorit-Gold, 60° neben dem Smaragd von `ak-gut` (17.10.2026) |
| Neutrale Marke | `ak-marke` | Fahne „Neu bei <Anbieter>“ (ohne Kennfarbe, in beiden Themen gleich hell); Text darauf `#0d0f14` |
| Heute | `ak-heute` | Grund der Heute-Spalte |

`-text` ist die Variante für Schrift (hell dunkler, dunkel heller), `-grund` die 10–12 % Tönung über `ak-flaeche` für Kästen und Pillen.
Ohne `-text` ist der Wert für Ränder, Punkte, Zeichen und Füllungen gedacht (3:1 gegen Fläche).
