### Zu besprechen

| Aufgabe | SP | Notiz |
|---|---|---|
| **Warten auf Daniel (02.10.2026): Schnellfilter als Vorlieben im Browser — gebaut, auf der Live-Seite ansehen** | 1 | Daniel wählte „3": dauerhafte Vorlieben in `localStorage` (`web/src/lib/vorlieben.ts`), Suche, Datum, Sortierung, offener Titel und die Filter-Pillen (Plattform, Genre …) bleiben in der Adresse. **Alle Schnellfilter sind Vorlieben:** Nur Favoriten, Kostenlos, Nur bestätigte Termine, Disc ausblenden, Nur verfügbar (TV ausblenden war es schon, Schlüssel `tvAus`). Eine Adresse mit `fav=1` (Push) schaltet einmalig ein und wird nicht gemerkt; `buildHash` schreibt die fünf nicht mehr. Zusicherung `npm run check:vorlieben` (in `check:vor-commit`). **Nicht im Browser angesehen** (kein Server gestartet); „Aussehen prüfen" läuft beim Push. Später möglich: Abgleich über Geräte per Worker (`/prefs`, nur mit Abo). |
| **Zu besprechen (02.10.2026): vier offene Entscheidungen der Gesamtanalyse** | 1 | (1) Zählwort streng „belegt" mit zwei Zahlen oder die 115 Titel ohne Beleg aus dem Hauptbestand; (2) 917 westliche Serien im „Anime-Kalender"; (3) Einheit Werk (73) oder Staffel (36+37) — vorher Stichprobe an 30 Mehrstaffel-Serien; (4) MyDubList streichen oder herabstufen. Rechtsprüfung Datenschutzerklärung und Lizenzen (ODbL, MyDubList) ist nicht beauftragt. Stand: Sitzungsdoku §7. |

### Warten auf Feedback

| Aufgabe | SP | Notiz |
|---|---|---|
| **aniSearch: Token da (05.10.2026, unter Vorbehalt) — Folgearbeit** | 2 | Token liegt in `my_secrets.md` (noch nicht als GitHub-Secret). Bedingung von aniSearch: Quelle bei übernommenen Beschreibungen nennen und verlinken — seit 05.10.2026 steht „Quelle: aniSearch ↗" am Fuß der Handlung-Karte (immer sichtbar). Offen: (1) Dubs-Endpoint gemessen 05.10.2026 (`docs/wissen/quellen.md`, „aniSearch-Dubs-Endpoint gemessen"): nützlich als tägliche Prüfliste (5 + 297 + 72 Titel mit deutscher Synchro bei aniSearch, die bei uns fehlen; 161 Titel von uns, die aniSearch ohne Deutsch führt; 44 angekündigte), nicht als Ersatz für Belege; Einbau offen (Limit 1 Abruf je Stunde); (2) Antwort an Dominik: Daniel hat am 05.10. abgeschickt, Antwort abwarten; (3) Frage an Dominik, was „unter Vorbehalt" genau heißt; (4) Token als GitHub-Secret und Test der Database-API (Sitzungsdoku §8, Phase 1). |

### Beobachten (nicht im Footer)

Punkte, die nur bei Gelegenheit auftauchen und dann kurz geprüft werden. Daniel am 13.09.2026:
„dann versteck ihn vom footer und merk ihn anders."

| Was | Woran man es erkennt | Was dann zu tun ist |
|---|---|---|
| **Bereichsmelder auf Netflix** (seit 4.17.7 gebaut, nie gesehen) | Beim Prüfen einer Staffel erscheint im Kasten das Zahlenfeld „dt. bis Flg. ?“ mit „✓ melden“ — nur wenn die erste Folge deutsch ist und die letzte nicht | Daniel trägt die letzte deutsche Folge ein und meldet; ich prüfe im Briefkasten, dass zwei Bereiche angekommen sind. Konosuba S2 (13.09.2026) war durchgehend deutsch, das Feld kam deshalb nicht |
| **Westerwald-Pianoservice langsam aus Sicht des Wächters** (Befund 05.10.2026) | Wochenmail (jetzt mit Ø/max/Läufen der letzten 7 Tage je Seite, erste Mail Mo 12.10.2026 07:00) zeigt für Westerwald dauerhaft > 1 s, alle anderen 130–630 ms. Gemessen: Wächter 2367 ms (07:00), 1038 ms (11:00), 825 ms (12:00); von Daniels Rechner per curl (IPv4/IPv6, Wächter-User-Agent) 40–140 ms; Search Console Crawling-Statistik (Googlebot, 90 Tage bis 03.10.2026) Ø 319 ms, „Keine Probleme". Server lima-city. Verlauf liegt in `site_history` (60 Tage, Migration 044) | Bleibt der Ø > 1 s und der Googlebot-Wert unter 400 ms, liegt es am Weg Cloudflare → lima-city, nicht am Hoster: Besucher merken nichts, **kein Umzug**. Steigt auch die Googlebot-Zeit, Hoster-Wechsel prüfen. |

## Filterkonzept (22.11.2026)

- [ ] Filterkonzept-PR liegt (NICHT MERGEN vor Daniels Test des Mockups `filter-konzept`); danach S5 (aktive Chips, Zahlen an Chips, Handy-Leiste) und Beobachtung (erster Fall, ~5 Fälle, 1 Tag, 1 Woche). Migrationscode `vorlieben` (alter Schlüssel) entfernen frühestens 31.01.2027. Plan: `docs/konzept/filter/umsetzung.md`.
- [ ] Nebenbefund Daten: Releases `auto-544-disc`, `auto-142770-disc` haben `platform disc`, aber `releaseType movie` (der Filter zählt sie als Disc; Daten prüfen).
