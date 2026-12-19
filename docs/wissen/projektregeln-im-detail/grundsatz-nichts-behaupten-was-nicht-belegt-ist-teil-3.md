<!-- Fortsetzung von „Grundsatz: nichts behaupten, was nicht belegt ist“ (Teil 3 von 4), Teil 1: grundsatz-nichts-behaupten-was-nicht-belegt-ist.md -->
  `estimated`-Releases, 1 gelöst (Fool Night), die anderen 24 ohne Beleg am Starttag (11 Wochenserien, davon 10 mit beobachteten Folgen: dort
  schon je Folge gelöst; 9 Batch, 4 Filme). *Synchro angekündigt ohne Tag* (`synchroAnkuendigung`, angeschlossen 02.12.2026: `urteilSynchroAnkuendigung`):
  belegt, sobald ein Weg mit `dub: true`, eine deutsche Erstausgabe mit Synchro oder deutsche Sprecher (`hasVoices`) am Titel stehen; dann trägt der Bau
  (`mitAnkuendigung` in `pipeline/bau/grundlagen.ts`) das Feld nicht mehr, ein sicherer deutscher Termin löst Kasten und Kachel schon vorher ab; die alte
  News-Meldung bleibt als Aussage ihres Tages. **Inventur, noch nicht angeschlossen** (Stand 30.11.2026): `timeEstimated`/„≈“ an der Uhrzeit (3 Termine, alle
  Netflix-Eigenproduktion mit 08:00-UTC-Regel aus `logic.ts`, kein Marker am Release, Beleg: gemessene Uhrzeit), `sichtung`/`timeSighting`
  (3 Releases, 2 mit `observed`; Beleg: belegte Folgennummer), `episodeCountSource: 'anisearch'` (8 Releases, alle mit `episodeCountAssumed`
  und beobachteten Folgen; Beleg: AniList- oder Anbieter-Zahl), `kal.katalogAlleVermutlich`/`kal.katalogVermutlich*` in `i18n-kalender.ts` (folgen aus `katalog`),
  „voraussichtlich“/„Termin abgeleitet“ (folgen aus `estimated`). Neue Vermutungsmarker bekommen ihre Funktion in dieser Datei.
- **Keine Folgenzahl erfinden, auch nicht als Rückfall.** Ein einzelner Termin im
  Crunchyroll-Kalender ist kein Beleg für eine Wochenserie — dort stehen auch Specials,
  Filmpremieren und die Anime Awards. Ein `Math.max(12, …)` als Standardwert machte daraus neun
  zwölfteilige Reihen (10.08.2026), und der Kalender behauptete Woche für Woche eine Folge, die
  es nicht gibt. Ein Termin ohne belegte Stückzahl über eins ist ein Einzeltermin.
- **Ein Wochentakt muss gemessen sein, nicht angenommen.** „Nicht alles an einem Tag" heißt
  nicht „jede Woche eine Folge". ADN nahm Sword Art Online in zwei Wellen ins Angebot (11.06.
  und 17.07.2025, 49 und 47 Folgen); weil die Einstufung nur `dates.size === 1` prüfte, galt der
  Eintrag als Wochenserie, und der Kalender rechnete daraus 96 Termine bis 2027 — zusammen mit
  Sailor Moon **196 von 867 Terminen frei erfunden** (12.08.2026). Entscheidend sind der
  Abstand zwischen den Terminen **und** die Zahl der Folgen je Termin; beides prüft
  `bestimmeRhythmus()` in `pipeline/lib/adn.ts`.
- **Ein belegtes Ende schlägt jede Fortschreibung.** `expandEvents` bricht bei
  `schedule.lastEpisodeDate` ab. Vorher las nur `releaseStatus()` das Feld, `expandEvents` nicht
  — der Datensatz behauptete gleichzeitig „abgeschlossen seit Juli 2025" und „nächste Folge
  nächsten Mittwoch".
- **Eine Plattform-Serienkennung ist ein Franchise, keine Staffel.** ADN führt unter einer
  Kennung alle drei Staffeln von SAO, alle fünf von Sailor Moon, acht Blöcke von Haikyu!! —
  neun der 37 Serien. Zerlegt wird über das Feld `season` der Quelle
  (`staffelBloecke()`); die Zuordnung zur richtigen AniList-Staffel läuft über die
  **Folgenzahl**, nicht über den Namen: ADN-Staffel 3 von SAO hat 47 Folgen = Alicization 24 +
  War of Underworld 12 + Part 2 11. Geht die Summe nicht exakt auf, bleibt der Block lieber
  unzugeordnet, als einen fremden Titel mitzubringen.
- **Umgekehrt gilt es auch: ein Anime gehört genau einer Serienkennung.** ADN führt „To Love-Ru"
  unter 217 **und** 670, beide mit 26 Folgen. Die Namenssuche gibt für Fortsetzungen gern den
  Reihenkopf zurück, und `passtZuSerie` nimmt ihn an, sobald ein Wort geteilt wird — bei
  „To Love-Ru - Darkness" gegen „To Love Ru" ist das „love". Beide Kennungen beanspruchten
  AniList 3455, `pruefeErgebnis` meldete zu Recht „zusammen 52 Folgen bei 26 vorhandenen" und
  brach ab. **Drei Wochenläufe in Folge haben deshalb nichts geschrieben** (10.–17.08.2026): Der
  Abbruch schützt den Datensatz, aber er verwirft auch alles andere, was der Lauf geholt hat.
  Ist ein Treffer schon vergeben, wird deshalb die nächste Schreibweise probiert, nicht
  aufgegeben. Die Zusicherung dazu steht in `check-logic.ts` — wer den Melder weicher stellt, um
  einen grünen Lauf zu bekommen, bricht sie.
- **Es gewinnt der beste Treffer, nicht der erste — und kurze Wörter entscheiden.** Ein
  Namensabgleich, der Wörter unter vier Zeichen wegwirft, wirft genau die Kürzel weg, die eine
  Nebenausgabe von der Hauptserie trennen: `OVA`, `ONA`, `OAD`, `TV`. „Wolf's Rain OVA" (4 Folgen)
  sah dadurch wie „Wolf's Rain" aus und gewann gegen die Serie (26) — für eine ADN-Kennung mit 30
  Folgen, was den Build abbrach (17.08.2026). Diese vier Kürzel zählen deshalb mit; Füllwörter wie
