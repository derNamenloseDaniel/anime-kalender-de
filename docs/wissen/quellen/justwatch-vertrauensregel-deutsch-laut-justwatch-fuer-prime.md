## JustWatch-Vertrauensregel „Deutsch laut JustWatch" für Prime (11.10.2026)

**Abgelöst am 16.10.2026** durch „JustWatch-Ton je Seite“ (unten); `justwatchDeutsch` gibt es nicht mehr.

Messung: `daniel-zum-abarbeiten/berichte/2026-10/justwatch-vertrauen-2026-10-11.md`. Prime (Prime Video, mit Werbung, Amazon-Kanäle), Film oder einzeln geführte Serie, `audio` enthält `de`: 465 von 468 richtig (99,4 %, Wilson 98,1–99,8). Mehrteiler (mehrere unserer Titel teilen eine JustWatch-Serie): 95,5 % — dort verwechselt JustWatch die Staffel, deshalb keine Kennzeichnung.

- **Regel** (`pipeline/lib/jw-vertrauen.ts`, Schritt `pipeline/bau/11-6-jw-vertrauen.ts` am Ende von `schliesseWegeAb`): Weg ohne Urteil (`dub` fehlt), Adresse ist die gti des JustWatch-Angebots mit `de`, Befund jünger als 28 Tage und ohne verfehlte Suche, Film oder Serie mit genau einem Titel je JustWatch-Kennung, kein Handbeleg- oder Urteils-Nein (auch „nicht verfügbar") bei Prime. Cartoons: nicht.
- **Ergebnis:** `dubQuelle: 'justwatch'` und `dubStand` (Datum des Befunds) am Weg. `dub` bleibt offen — kein Beleg; Handbeleg, Messurteil und Anbieter-API setzen `dub` und gehen vor. Panel: Umriss-Häkchen statt gefülltem, Hinweis „Deutsch laut JustWatch (Stand …)".
- **Wirkung am 11.10.2026:** 0 Wege. Im Hauptbestand tragen 778 von 780 Prime-Wegen schon ein Urteil, die 2 offenen haben keine gti-Adresse. Die Regel greift bei neuen Titeln. 12 Prime-Wege haben weder Handbeleg noch Messurteil; 10 davon tragen schon ein volles Häkchen (Quelle je Weg nicht gespeichert, u. a. aus der JustWatch-Runde in `11-2-justwatch.ts`), bei 6 hätte die Regel zugestimmt. Sie bleiben unverändert; Folgeschritt wäre, die Herkunft auch an den Setzstellen zu speichern.
- **Mehrteiler später:** Der Abruf speichert je Staffel `staffeln` (Nummer, Abo-Angebote mit `audio` und Adresse). Eine Regel für Mehrteiler erst, wenn eine Messung wie im Bericht ≥ 98 % bei n ≥ 50 zeigt.
