# Links aus Mustern; Abgleich ist keine Validierung

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: wenn eine fremde Aussage etwas auslösen soll.*

*Fortsetzung eines Abschnitts aus der alten SKILL.md.*

### Ein Link aus einem Muster ist auch ein Bezeichner

Der dritte Weg hinein, real am 21.09.2026: Ein Testlink an Daniel, `anime-kalender.de/r/<slug>/`,
den Slug aus dem Titelnamen „so, wie er aussehen wird" zusammengesetzt. HTTP 404 — der echte
Slug schreibt `jojo-s-…`, nicht `jojos-…`. Die Adresse eines anderen Titels im selben Atemzug war
eine Datenbank-Route mit bloßer Kennung und hätte gestimmt. **Vor jedem Link an Daniel:** entweder
eine Route mit nackter Kennung, deren Format ein Werkzeug im Repo benutzt, oder die Adresse aus
dem Datensatz kopieren und mit einem Abruf auf 200 prüfen.

## Abgleich ist keine Validierung — und der Unterschied kostet Daten

Der teuerste Fehlgriff dieses Skills ist nicht die fehlende Prüfung, sondern die **Prüfung, die
etwas anderes misst als sie zu messen vorgibt**. Sie fühlt sich vollständig an, sie hat Zahlen,
sie hat sogar eine Gegenprobe — und trägt trotzdem nichts.

**Die beiden Fragen, die verwechselt werden:**

| | Frage | Was es beweist |
|---|---|---|
| **Abgleich** | Stimmt die Quelle mit **unserem Bestand** überein? | Wo beide auseinandergehen — nicht, wer recht hat |
| **Validierung** | Stimmt die Quelle mit der **Wirklichkeit** überein? | Ob man ihr folgen darf |

Ein Abgleich findet Kandidaten. Er begründet **keine** Änderung. Wer aus „vier Titel, bei denen
die Quelle etwas anderes sagt als wir" ein „vier Fehler in unserem Bestand" macht, hat die
Beweislast stillschweigend umgedreht.

### Das Verfahren, bevor eine fremde Aussage etwas auslöst

1. **Was löst die Aussage aus?** Anzeige, Ergänzung, Änderung, **Löschung**. Je weiter unten,
   desto höher die Schwelle.
2. **Welcher Irrtum schadet — und fällt er auf?** Meist ist der Schaden asymmetrisch. Bei
   „nicht mehr verfügbar" ist der gefährliche Fall der **falsche Positivbefund**: Wir löschen
   einen funktionierenden Verweis, und **niemand bemerkt es je** — ein toter Link fällt auf,
   ein fehlender nicht.
3. **Genau diese Richtung prüfen**, an Fällen mit **offenem Ausgang**, mindestens drei. Nicht
   an Fällen, deren Antwort man schon kennt: Eine Gegenprobe, deren Ausgang feststeht, prüft
   nichts.
4. **Auch die Auflösung prüfen.** Gilt die Angabe der Serie, der Staffel oder der Folge? Eine
   Quelle kann auf einer Ebene recht haben und auf der anderen nicht — und beide Ebenen
   können sich widersprechen.
5. **Erst im eigenen Haus nachsehen.** Existierende Kontrollmessungen, Health-Dateien,
   frühere Notizen sagen oft längst, wie belastbar eine Quelle ist.
6. **Ist die Prüfung nicht möglich, wird gesammelt statt angewandt** — als Vorschlag, mit
   Datum und Quelle, nie als stille Änderung.

### Der reale Fall (23.08.2026)

Die Streaming Availability API meldete vier Anime als „bei Prime Video entfernt". Der Abgleich
ergab: Alle vier stehen bei uns noch als verfügbar. Daraus wurde „vier tote Verweise gefunden"
— und beinahe eine automatische Löschung.

Daniels Blick in sein eigenes Prime-Konto: **vier von vier Meldungen falsch.** Alle vier lagen
weiterhin im Abo, „Digimon Tamers" mit 51 deutschen Folgen. Sein Urteil: „du hast falsche
annahmen basierend auf falschen grundlagen gehabt, du hättest verweise gelöscht."

Was die vermeintliche Absicherung wert war:

- **„Dragonball Z ist bei der Quelle ohne Anbieter"** — ein Titel, von dem vorher bekannt war,
  dass er weg ist. Bestätigt nur, dass die Quelle einen bekannten Fall trifft. Schritt 3
  verletzt.
- **„Lycoris Recoil zeigt crunchyroll: deu"** — geprüft wurde, ob die Quelle *etwas* sagt,
  nicht ob es *stimmt*. Mit Folgenauflösung meldete dieselbe Quelle bei allen 13 Folgen `jpn`,
  richtig war keines von beidem. Schritt 4 verletzt.
- **`data/motn-messung.md` im eigenen Repo** zählte für Crunchyroll längst **96 von 99
  Vergleichen als „Quelle schweigt"**. Schritt 5 verletzt.

**Die Quelle war nicht das Problem** — für Prime-Video-Folgendaten liefert sie sauber. Falsch
war, eine Aussage über **Abwesenheit** genauso zu behandeln wie eine über Anwesenheit. Eine
Quelle belegt, was sie sieht. Dass sie etwas *nicht* sieht, ist erst dann ein Befund, wenn
geprüft ist, dass sie es sehen würde.
