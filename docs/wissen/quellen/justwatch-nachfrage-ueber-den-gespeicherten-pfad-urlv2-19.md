## JustWatch: Nachfrage über den gespeicherten Pfad (`urlV2`, 19.11.2026)

Verfehlt die Namenssuche einen Titel mit TMDB-Kennung (Top 20 liefern ihn nicht mehr, z. B. Rainbow Rangers, City Hunter: Magnum with Love and Fate, Golgo 13: The Professional), fragt der Lauf einmal über `jwPfad` nach (`pipeline/lib/jw-nachfrage.ts`, PR 4318): `urlV2(fullPath: $p) { node { … } }` gegen denselben GraphQL-Endpunkt. Gemessen 19.11.2026:
- **Fragment:** Nur `... on MovieOrShow` trägt `content` und `offers`; `Node` kennt nicht einmal `objectType`, `Title` kein `content` und kein `offers` (422 `GRAPHQL_VALIDATION_FAILED`). Staffeln kommen wie in der Suche über `... on Show { seasons … }`.
- **Leerer `fullPath`:** Bei Titeln ohne Angebote liefert `content.fullPath` einen leeren Text; der alte `jwPfad` bleibt deshalb erhalten.
- **Verneinung:** Unbekannte Adresse = Status 200 mit `errors[].extensions.code = "NOT_FOUND"` („URL not found“), `data: null`; nur das heißt „verfehlt“. 429 und jeder andere GraphQL-Fehler gelten nicht als Verneinung: der alte Befund bleibt, der Fehler wird gezählt.
- **Voraussetzung:** alter Befund mit gleicher TMDB-Kennung, `jwId` und Pfad vorhanden; der Knoten muss dieselbe TMDB-Kennung tragen. Ohne Angebote wird ein frischer Befund ohne Angebot verbucht, kein `verfehltAm`.
