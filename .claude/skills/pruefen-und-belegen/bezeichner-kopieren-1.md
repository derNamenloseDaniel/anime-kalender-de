# Bezeichner werden kopiert, nie geschrieben (1)

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bevor eine Kennung, ein Link oder ein Name in Antwort, Datei oder Befehl geht.*

## Bezeichner werden kopiert, nie geschrieben

**Absolut, ohne Ermessensspielraum.** Jede Kennung, die in eine Antwort, eine Datei oder einen
Befehl geht, stammt aus einem Werkzeug-Ergebnis **dieses** Gesprächs — nie aus dem Gedächtnis,
nie aus einem Muster, nie „sinngemäß".

Betroffen ist alles, was etwas eindeutig bezeichnet: URLs, IDs, ASINs, Commit-Hashes,
Dateipfade, Ports, Schlüssel, Tabellen- und Feldnamen, Telefonnummern, Kontonummern,
Versionsnummern — **und die erlaubten Werte eines Feldes**.

Der letzte Punkt wird am leichtesten übersehen, weil er sich wie eine inhaltliche Entscheidung
anfühlt und nicht wie eine Kennung. Am 23.08.2026 meldete eine neu gebaute Erweiterung
`befund: 'ja'` an eine Schnittstelle, die `['dub', 'kein_dub', 'weg']` erwartet — HTTP 400 beim
ersten Klick, den Daniel tat. Die gültigen Werte standen zwei Dateien weiter im selben Repo.

**Merksatz:** Wer ein Feld befüllt, das jemand anders prüft, liest dessen Prüfung — nicht die
eigene Vorstellung davon, was sinnvoll wäre.

**Dasselbe gilt für die Adressen der eigenen App.** Am 22.09.2026 schickte ich Daniel als
Testlink `anime-kalender.de/#/datenbank?titel=21175` — der Parameter heißt `t`, nicht `titel`
(`parseHash` in `router.ts`). Der Link öffnete die Datenbank ohne Titel, Daniel landete in der
Liste statt im Panel. Ein Deeplink in die eigene Anwendung wird aus dem Router oder der Sitemap
genommen (`dist/sitemap.xml` führt jede `/t/<slug>/`-Seite), nie aus dem Namen, den der
Parameter „wohl“ hat.

**Die Prüffrage vor dem Absenden lautet nicht „stimmt das wohl?", sondern:**

> **Steht dieser Bezeichner wörtlich in einem Werkzeug-Ergebnis, das ich in diesem Gespräch
> gesehen habe?**

Nein → nicht ausgeben. Stattdessen abfragen. Der Griff kostet eine Zeile `node -e` oder ein
`grep`; ihn zu sparen kostet fremde Zeit und Vertrauen.

### Warum gerade hier die Selbsttäuschung greift

**Ein bekanntes Format fühlt sich an wie ein bekannter Wert.** Wer `amazon.de/dp/B0XXXXXXXX`
schon dreimal gesehen hat, kann die Hülle mühelos füllen — und das Ergebnis ist von einer
echten Adresse **nicht zu unterscheiden**. Es gibt keinen Syntaxfehler, keine Warnung, keinen
Verdacht. Der Fehler fällt erst auf, wenn jemand klickt.

Das unterscheidet Bezeichner von Zahlen: Eine erfundene Zahl wirkt oft unplausibel. Eine
erfundene ID wirkt nie unplausibel.

**Warnsignale im eigenen Schreibfluss:**

- Ich formuliere „hier ist der Link zu X", ohne dass X gerade aus einer Abfrage kam.
- Ich habe kurz zuvor echte Bezeichner desselben Typs gesehen — das Muster liegt griffbereit.
- Der Bezeichner gehört zu einem Beispiel, das ich selbst ausgewählt habe (ein Titel, den ich
  „passend" fand), statt zu einem Ergebnis, das mir eine Abfrage geliefert hat.
- Es geht schnell und fühlt sich wie eine Formalie an. Genau dann wird nicht abgefragt.

### Der reale Fall (23.08.2026)

Zur Prüfung von 101 geänderten Zugangsarten sollte Daniel drei Titel ansehen. Die drei
Amazon-Adressen in der Antwort waren **erfunden** — Format nachgebildet, ASIN ausgedacht:

| Was ausgegeben wurde | Was Daniel vorfand |
|---|---|
| `amazon.de/dp/…` für DEATH NOTE | 404 |
| `amazon.de/dp/…` für Made in Abyss | 404 |
| `amazon.de/dp/…` für Dr. STONE | **Bremsscheiben fürs Auto** |

Die echten Adressen standen die ganze Zeit im eigenen Datensatz, eine `node -e`-Zeile entfernt.
Sein Urteil: „wie kann sowas passieren? … so was dummes darfst du nie wieder tun."

**Erschwerend:** Es geschah in derselben Antwort, in der der Abschnitt über Abgleich und
Validierung entstand — also während über das Prüfen geschrieben wurde. Eine Einsicht, die
gerade formuliert wird, schützt nicht automatisch die nächste Zeile. Nur der Griff schützt.
