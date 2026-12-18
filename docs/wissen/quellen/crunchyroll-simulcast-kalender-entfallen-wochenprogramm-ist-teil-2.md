<!-- Fortsetzung von „Crunchyroll-Simulcast-Kalender entfallen, Wochenprogramm ist die Quelle (27.10.2026)“ (Teil 2 von 3), Teil 1: crunchyroll-simulcast-kalender-entfallen-wochenprogramm-ist.md -->
- **Befund:** `/de/simulcastcalendar` antwortet seit ~21.10.2026 mit 302 auf `/de/simulcasts` (200, „Simulcasts durchstöbern", keine
  Challenge; Stundenlauf 40477608641, 27.10. 09:02 UTC, Diagnose aus PR 2161). Der Kalender-Abruf (`scrape-crunchyroll.ts`, heute gibt es nur `scrape-crunchyroll-dub.ts` und `scrape-crunchyroll-woche.ts`) und
  seine Workflow-Schritte (stündlich, täglich, wöchentlich) sind entfernt, ebenso die Quelle `crunchyroll` in `source-health.json`
  und `quellen-fristen.mjs`. Die Adresse wird nicht ersetzt: kein neuer Host, kein neuer Pfad, also keine neue robots-/AGB-Prüfung
  (das Wochenprogramm unter `/de/news/seasonal-lineup/…` las der Lauf schon; robots.txt sperrt `/news` nicht, gemessen 25.09.2026).
- **Messung (Wochenprogramm gegen Kalender, aus der Git-Historie, ohne Abruf):** Von 15 deutschen Kalender-Slots (12.–21.10.) stehen
  11 im Wochenprogramm derselben Woche mit gleichem Tag, gleicher Uhrzeit und enthaltener Folge (11/11 Übereinstimmung). Die 4 übrigen
  sind Abweichungen des Kalenders, keine Lücken: Appraisal S3 F1 (Vorab-Folge am 18.10., das Programm führt Synchro ab F2 am 25.10.),
  Re:ZERO S4 F15 (15.10., Programm F14 am 14.10. und F16–17 am 21.10.), Tomb Raider King F12 (Kalender 21.10., Programm 14.10.),
  Snowball Earth F13 (12.10., keine Programmzeile). Der Kalender führte nie deutsche Folgen in der Zukunft (letzter Synchro-Slot
  21.10., Fenster bis 01.11.); das Wochenprogramm reicht eine Woche voraus.
- **Echte Lücke:** Neue Serien. Das Wochenprogramm hängt Folgen nur an vorhandene Einträge; `ohneEintrag` führte am 27.10. zwei
  (Die Tagebücher der Apothekerin S3, A Wild Last Boss Appeared! S2). `lib/woche-neue-eintraege.ts` legt sie jetzt an (nur Synchro-Zeilen
  ab heute mit Kennung und Uhrzeit; ist die Kennung unter anderem Namen schon geführt, bleibt es bei der Meldung). Die Beobachtungen
  tragen `quelle: 'woche'` (Ankündigung, nicht gemessen). Beide Serien sind kuratiert (`last-boss-s2-crunchyroll`,
  `apothecary-diaries-s3-cour1`); das Anlegen ergänzt also vor allem Kalenderbeobachtungen, kein neues Release. Ein Einzeltermin einer
  wirklich neuen, unkuratierten Serie wird in `06-cr-simuldubs.ts` als Einzeltermin-Batch geführt (bekannte Grenze, nicht gebaut).
- **Beleglink:** `bau/cr-quelle.ts` (`crQuelleUrl`): Termine mit Wochenprogramm-Beobachtung verweisen auf den gelesenen Artikel
  (`artikel` in `crunchyroll-woche.json`), reine Kalendertermine behalten den historischen Link `/de/simulcastcalendar` (leitet auf
  `/de/simulcasts` um; kein besserer Beleg für damals gemessene Termine). Meldungslinks (`quelle`) und die Quellenseite verweisen seit dem Folge-PR auf die Übersicht `/de/news/seasonal-lineup` (stabil, der Wochenartikel wechselt je Woche); die Foto-Belege (`messBeleg`) behalten den Kalenderlink, sonst verschmölze das Entdoppeln sie mit dem Wochenartikel. Die Wochendatei liest `crQuelleUrl` einmal je Prozess. Früher nicht angefasst:
  `lib/news-verspaetung.ts` (`kalenderTag`, Meldungslink) und die Quellenseite in `web/src/components/StaticViews.tsx`.
- **Folge, Grenze:** `data/crunchyroll.json` `window.to` steht auf 21.10. (letzter gelesener Tag). Bis 14.11.2026 urteilte
  `termine-pruefen.ts` nur in diesem Fenster, die Verpasst-Erkennung für Crunchyroll stand also still (The Vermilion Mask Folge 3, 14.11.:
  angekündigt, nicht geliefert, ohne Vermerk). **Seit 14.11.2026 urteilt nach dem Fenster der Katalog** (`crunchyroll-neu.json`,
  `lib/verpasst-ankuendigung.ts`, `darfUrteilen`): nur wenn er nach der Frist geholt ist, die Frist höchstens 24 h zurückliegt (er liest nur
  die jüngsten 600 Folgen) und er die Serie in genau der gesuchten Staffel führt (Ascendance of a Bookworm steht dort als „Staffel 4“).
  **Eine Ankündigung zählt nie als Beobachtung:** Kalender-Einträge mit `quelle: 'woche'` und Folgentage in `schedule.observed`, die eine
  Wochenprogramm-Zeile wiedergeben, bestätigen keinen Termin. Wächter: `check-termine-katalog-lauf.ts`.
- **Uhrzeit: Katalogstempel statt Wochenprogramm (14.11.2026).** Der Anlass oben war keine fehlende Folge: The Vermilion Mask Folge 3
  (`GE00384365DEDE`, „Die Rauchmaske“) steht mit `verfuegbarAb` 10:30 UTC = 11:30 Berlin im Katalog (Abruf 12:01 UTC, der um 11:01 Berlin
  hatte sie noch nicht); das Wochenprogramm nannte 10:30, und so stand Folge 3 eine Stunde zu früh als erschienen da. Der Sendezeiten-Lauf
  danach strich den Vermerk zu Recht („die Folge kam am erwarteten Tag“). Messung über 37 Wochenprogramm-Zeilen seit 20.10.: der Stempel
  passte in 32 von 32 messbaren Fällen zum stündlichen Abruf, die Wochenprogramm-Zeit in 22 nicht (28.10.–01.11. 1 h zu spät, ab 02.11.
