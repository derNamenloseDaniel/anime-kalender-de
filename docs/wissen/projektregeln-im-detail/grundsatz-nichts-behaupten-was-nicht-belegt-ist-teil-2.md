<!-- Fortsetzung von „Grundsatz: nichts behaupten, was nicht belegt ist“ (Teil 2 von 4), Teil 1: grundsatz-nichts-behaupten-was-nicht-belegt-ist.md -->
- **Kein Termin ohne `sources`.** `npm run data:validate` bricht sonst ab, und das ist Absicht.
- **Keine erfundenen Uhrzeiten.** Ist die Uhrzeit nicht belegt, bleibt `time` leer — die
  Oberfläche schreibt dann „Zeit offen". Das ist besser als eine plausible Falschangabe.
  **Einzige Ausnahme, auf Daniels Wunsch (25.09.2026): Netflix.** Netflix nennt für Katalogtitel
  keine Uhrzeit, veröffentlicht Anime aber um 17:00 JST = 08:00 UTC (Tudum zu Steel Ball Run;
  Daniel sah Folge 2 um 09:35 noch nicht, um 10:11 schon). `expandEvents` setzt diese Zeit dort,
  wo keine belegt ist, als `timeEstimated` — angezeigt mit „≈", ohne Countdown.
  **Zweite Ausnahme (18.10.2026, F39): Regeltermin aus einer eigenen Sichtung.** Fehlte eine Folge zu `notSeen`
  und war zu `seen` da, darf `schedule.time` ein Wert im Fenster sein und gilt als Regeltermin für **alle**
  Folgen der Serie (auch vergangene). Das Fenster steht als Beleg in `schedule.timeSighting` (`notSeen`, `seen`,
  `date`, `source`). **Fenster unter 60 min: belegt, kein `timeEstimated`; ab 60 min: `timeEstimated` (≈).**
  Beobachtet man später an einer Folge eine andere Zeit, steht sie als Abweichung in `schedule.zeiten`
  (Folge → Uhrzeit) und schlägt den Regeltermin. Es gibt keinen eigenen Leser: alle Stellen lesen wie bisher
  `schedule.time`/`zeiten`. `data:validate` (`pipeline/lib/sichtungsfenster.ts`) verlangt `schedule.time` im
  Fenster, vollständige Angaben, ein Datum nicht vor der ersten Folge und nicht in der Zukunft und das
  `timeEstimated`, das die Fensterbreite vorgibt; das Bau-Log hat die Zeile „N Regeltermin aus Sichtung: …".
  **Jede kuratierte `time` + `timeEstimated` braucht eine benannte Ausnahme:** `timeSighting` oder einen
  Eintrag in `FESTGELEGTE_ZEITEN` (seit 31.10.2026 leer: Altfall Avatar 11:00 entfernt, alle Folgen erschienen; ein Eintrag hat
  eine Frist `bis`, danach Fehler in PR-CI und lokal, im Deploy nur Warnung auf der Konsole, damit er nicht an der Frist stirbt).
- **Abgeleitetes kennzeichnen.** Datum aus dem Simulcast-Start übernommen statt aus einer
  Dub-Ankündigung? Dann `estimated: true`. Folgenzahl geraten? Setzt die Pipeline selbst als
  `episodeCountAssumed`. Beides erscheint im UI als `≈`.
  **Eine einmal belegte Uhrzeit gilt auch am fortgeschriebenen Termin, bis eine Quelle sie widerlegt**
  (Daniel, 21.11.2026: „einmal bestätigte uhrzeiten gelten als erwartete uhrzeiten bis andere quellen es
  widerlegen“). Sie steht dort ohne „≈“; der abgeleitete Tag bleibt gekennzeichnet („voraussichtlich“,
  „(Termin abgeleitet)“, Mail „geschätzt“, ICS „Geschätzter Termin“). „≈“ an der Uhrzeit nur bei `timeEstimated`
  (`zeitGeschaetzt()` in `shared/zeit-text.ts`, Test `tools/zeit-kennzeichnung.test.ts`).
- **Erschienen und belegt löst die Vermutung ab (Daniel, 27.11.2026, Fall Fool Night 213457: Kachel „Katalog-Release ≈“ trotz
  Browser-Meldung „Folgen 1–12 mit deutschem Ton“ am Starttag).** Jede Vermutung, die live landet, hat einen Auflösebeleg, und
  genau eine Stelle urteilt (`bleibt`/`belegt`/`widerlegt`): `shared/vermutung-beleg.ts`, Test `pipeline/check-vermutung-beleg.ts`.
  Im Bau angewendet: *Katalog-Release ≈* (`urteilKatalog`: Beobachtung am Starttag oder davor mit der letzten Folge → belegt, später
  gemessen → bleibt ≈; Beobachtung steht als `art: beobachtet` mit `gesehenAm` und `bisFolge` in `data/katalog-release-von-hand.yaml`)
  und *angenommene Folgenzahl* (`urteilFolgenzahl`: letzte Folge in `observed` und belegtes Ende `lastEpisodeDate` auf ihrem Tag →
  nicht mehr angenommen) und *„Deutsch laut Schwester-Shop“* am freenet-Weg (`urteilSchwesterShop`, 29.11.2026: der freenet-Katalogbefund
  `data/freenet-sprache.json` löst den Marker ab, **auch an mehrfolgigen Titeln, wo er keine Folge belegt**; Bau `11-8-schwester-shop.ts` setzt den Marker nie
  gegen einen Befund und bricht ab, Wächter „Marker trotz Befund“ in `schwesterFehler` und `check-schwester-shop-bestand.ts`; „kein Deutsch“ ist nie gemessen,
  also kein `dub: false`). Der Bau (`10-termine.ts`) warnt je Marker, dessen Beleg vorliegt. *Abgeleiteter Starttag* (`estimated` an Einzeltermin-Releases `batch`/`movie`,
  angeschlossen 30.11.2026: `urteilStarttag`/`loeseStarttagVermutungen`): belegt, wenn der Anbieter am Starttag oder davor eine Folge zeigte
  (`katalog-release-von-hand.yaml` mit `gesehenAm`, oder `observed` am Starttag oder davor); später gemessen bleibt ≈; `dub-confirmed.yaml` zählt nicht
  (`checkedAt` = Stichprobentag, sagt nichts über den Starttag); Wochenserien urteilt `terminGeschaetzt` je Folge. Messung 30.11.2026: 25 vergangene
