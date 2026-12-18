<!-- Fortsetzung von „Eine Serie ist bei Crunchyroll kein Block — und ein Block ist kein Beleg über die Serie“ (Teil 4 von 7), Teil 1: eine-serie-ist-bei-crunchyroll-kein-block-und-ein-block-ist.md -->
### Disney+ beantwortet mit einem POST, wofür Netflix einen Player braucht

Gemessen am 26.08.2026 an Jujutsu Kaisen, nachdem der Netflix-Weg zehn Tage
gekostet hatte. Der Unterschied ist nicht graduell:

```
POST https://disney.playback.edge.bamgrid.com/v7/playback/ctr-regular
     { playback: {…}, playbackId: "<resourceId der Folge>" }
  -> stream.renditions.audio[] = [{ language: "de", name: "German" }, …]
```

**Acht Tonspuren im Klartext, ohne Player, ohne Wiedergabe, ohne DRM, ohne ein
einziges Videosegment.** Bei Netflix steht dieselbe Angabe nur an einem
laufenden Player, und das Manifest ist MSL-verschlüsselt.

Drei Einzelheiten, die den Weg tragen:

- **Die `playbackId` steht offen in der Folgenliste.** Sie ist wörtlich die
  `resourceId`, die `/explore/v1.18/page/` und `/season/` je Folge mitliefern —
  base64 über `{mediaId, availId, availVersion, sourceId, contentType}`. Dazu
  `visuals.seasonNumber` und `visuals.episodeNumber` im Klartext. Der
  Seitenaufruf allein bringt schon 15 Folgen mit; ein Staffelwechsel ist für die
  erste Staffel nicht nötig.
- **Der zweite Weg wird nicht gebraucht.** `stream.sources[].complete.url` führt
  auf eine HLS-Master-Playlist, und die ist **unverschlüsselt**:
  `#EXT-X-MEDIA:TYPE=AUDIO,NAME="German",LANGUAGE="de"`. Sie ist signiert und
  ohne Token abrufbar. Für die Sprachfrage genügt aber schon die Antwort selbst.
- **Kein Base64-Feld der Seite trägt Sprachinformation.** Über den ganzen
  Mitschnitt geprüft: 1.265 Kandidaten, 422 entschlüsselbar, davon 202
  Telemetrie-`infoBlock`s und der Rest JWTs der Zustimmungsverwaltung — **null
  mit Sprachbezug**. Gegenprobe: dieselbe Schleife findet 95 Felder mit
  `mediaId`, die Dekodierung funktioniert also. Die Sprachen stehen
  ausschließlich hinter dem Playback-Aufruf.

**Der POST erzeugt keinen Eintrag unter „Weiterschauen" — gemessen am
01.09.2026.** Die Frage stand seit dem 26.08. offen: Nach dem ersten Durchlauf
stand dort „Jujutsu Kaisen, Noch 23 Min., S2:F1" — nur hatte Daniel dieselbe
Folge kurz zuvor selbst abgespielt, um den Playback-Aufruf mitzuschneiden. Der
Eintrag belegte also nichts. Seine Rückfrage: „du machst voreilige schlüsse, ich
hab doch selbst auch die episode aufgemacht."

**Entschieden hat es eine Gegenprobe an einer nie geöffneten Serie** — derselbe
Griff, der schon bei `getVideoMetadataByVideoId` den Unterschied gemacht hat.
`tools/disney-gegenprobe.js` fragt genau **eine** Folge ab und spricht dafür den
Mitleser an, nicht Disney direkt; es läuft deshalb auch auf einem Titel, der
nicht auf der Prüfliste steht.

| | |
|---|---|
| Serie | „Cat's Eye: Ein Supertrio", Serienseite mit **ABSPIELEN** statt „WEITER" |
| Abruf | eine Folge, Antwort `de, en, es-419, es-ES, fr-FR, it, ja, pt-BR` |
| „Weiterschauen" davor | Undead Unluck · Inept Villainess · Dragon Ball Super · TENGOKU-DAIMAKYO · Jujutsu Kaisen |
| „Weiterschauen" danach | dieselben — **Cat's Eye fehlt** |

**Der Fortschrittsbalken ist dabei der Prüfstein für den Kandidaten.** Der erste
Versuch lief auf „Go, Go, Loser Ranger!", und die Seite zeigte „S1:F7 … Noch 25
Min." mit „WEITER" — angefangen, also als Gegenprobe wertlos. Auf der Startseite
stand die Serie trotzdem nicht; die Reihe „Weiterschauen" zeigt nicht alles.
**Wer prüft, ob eine Serie unangetastet ist, sieht auf der Serienseite nach, nicht
auf der Startseite.**

**Damit darf die Erweiterung bei Disney+ selbsttätig durchgehen.** Für Netflix
folgt daraus **nichts**: Dort ist es keine Anfrage, sondern eine echte
Wiedergabesitzung samt Lizenzabruf (siehe oben, 3,1 s je Folge) — die landet in
„Weiter ansehen", und das ist eine andere Entscheidung.

**Und die Lehre über dem Einzelfall:** Der Fund kam aus einer Frage, die ich beim
ersten Durchgang nicht gestellt hatte. Ich hatte den Mitschnitt nach
Klartext-Sprachfeldern durchsucht und „nichts gefunden" gemeldet; Daniels
Rückfrage lautete: „was ist mit den ganzen anderen base64, hast du alle
dekodiert und geprüft?" Die Antwort war nein. Ein Befund „nichts gefunden"
beantwortet nicht, **wonach** gesucht wurde — und kodierte Felder sind für eine
Textsuche unsichtbar.
