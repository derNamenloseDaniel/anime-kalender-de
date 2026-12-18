<!-- Fortsetzung von „„Wo läuft es" — ein Verweis ist keine Sprachangabe“ (Teil 4 von 12), Teil 1: wo-laeuft-es-ein-verweis-ist-keine-sprachangabe.md -->
  - **Der ältere CMS-Pfad führt je Tonspur eine eigene Staffel.** „Tower of God" hat dort 18
    Blöcke für zwei Staffeln, einen je Sprache. `hauptStaffeln()` legt sie über `original` in
    `versions` wieder zusammen und nimmt den **Originalblock** — nur an ihm hängt die
    vollständige Folgenliste. Am deutschen Block wäre jede Staffel zu 100 Prozent deutsch, und
    „15 von 17" ließe sich nie mehr ablesen.
  - **Der Namenszusatz „(German Dub)" ist die Kontrolle, nicht der Beleg — und er fehlt meistens.**
    Bei älteren Titeln trägt die Synchronfassung ihn („Fairy Tail (German Dub)", „Michiko &
    Hatchin (German Dub)"), bei neueren heißen alle neun Sprachblöcke gleich („Staffel 1").
    Sein Fehlen ist deshalb Schweigen und kein Widerspruch; nur die Gegenrichtung — Name nennt
    Deutsch, `versions` kennt es nicht — wird festgehalten, und dort gewinnt `versions`.
  - **„Kennt der deutsche Katalog nicht" ist nicht `nichtVerfuegbar`.** 25 der 60 Serien
    antworten mit HTTP 200 und `total: 0`; „Trigun", „Soul Eater" und „Spice and Wolf" gibt es
    hier schlicht nicht. Daraus einen Verweis zu **entfernen** verlangte einen zweiten Beleg,
    und der zweite Beleg wäre Crunchyrolls eigene Fehlerseite — die ein Cloud-Lauf weiterhin
    aus US-Sicht liest. Umgekehrt gilt dasselbe: „Flowers of Evil" und „Digimon Savers" stehen
    im Bestand als `nichtVerfuegbar`, weil die **US-Seite** das Banner zeigte; der deutsche
    Katalog führt beide, „Flowers of Evil" mit 13 deutschen Folgen. Wo eine Serienkennung
    bekannt ist, entscheidet deshalb der Katalog und nicht die Seite.
    **Der Bau hielt sich bis zum 17.09.2026 nicht daran:** 109 Serien trugen `nichtVerfuegbar`
    aus dem US-Lauf vom 21.08., 33 davon führt der deutsche Katalog mit deutscher Tonspur
    (u. a. Flowers of Evil, Kokoro Connect, UQ Holder). 14 davon waren nie mit deutschem Zugang
    geprüft; ihre Verweise wurden entfernt und kamen nie mehr zur Prüfung. Seitdem bleibt ein
    solcher Verweis offen (`usNeinWiderlegt()`). Gibt es unter anderer Schreibweise schon einen
    deutschen Befund (19 Fälle), entscheidet der — die breite erste Fassung kostete fünf „DE ✓".
  - **Und er kennt gar keine Filme.** Gemessen am 07.09.2026: Alle 1.589 Einträge in
    `data/cr-katalog-de.json` tragen `typ: "series"`. „Millennium Actress", „Okko und ihre
    Geisterfreunde", „Liz und der Blaue Vogel", „Sin: The Movie", „Cencoroll Connect" und
    „Street Fighter II" fehlen dort **alle** — nicht weil es sie nicht gäbe, sondern weil der
    Abruf nur Serien holt. Wer aus „nicht im Katalog" auf „gibt es nicht" schließt, streicht
    bei einem Film zuverlässig das Falsche. Für Filme antwortet allein
    `content/v2/discover/search` mit `type=movie_listing`.
- **Korrigiert 01.11.2026: Ohne Login zeigt die Titelseite `/de/title/<id>` die Sprachen doch** (Abschnitt „Titelseite ohne Login“ unten). Die Messung vom 22.08. galt der angemeldeten Seite.
- **Netflix gibt die Sprachen erst mit dem Player heraus — gemessen, nicht vermutet.** Am
  22.08.2026 auf einer offenen Titelseite mit zwei Konsolen-Skripten geprüft:
  `models.graphql.data` umfasst 6.797 Zeichen und enthält Profile und Benachrichtigungen, null
  Treffer für `audioLocale`, `de-DE` oder `Deutsch`; im übrigen Seitenzustand stehen nur
  Oberflächentexte. Erst beim Abspielen lädt Netflix ein Manifest
  (`/playapi/cadmium/manifest/1`, rund 198 KB) mit `audioTracks`, `language` und
  `languageDescription`.

  Daraus folgt der Ablauf in `daniel-zum-abarbeiten/listen/06-netflix-rest.md`: **Abspielen** verlinkt direkt auf
  `/watch/<reihe>`, der Player startet, die Erweiterung liest, ein Klick meldet.
