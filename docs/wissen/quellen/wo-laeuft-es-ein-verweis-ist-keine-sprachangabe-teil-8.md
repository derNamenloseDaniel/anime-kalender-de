<!-- Fortsetzung von „„Wo läuft es" — ein Verweis ist keine Sprachangabe“ (Teil 8 von 12), Teil 1: wo-laeuft-es-ein-verweis-ist-keine-sprachangabe.md -->
### Bei einem Kanal-Titel ist Amazons Sprachangabe kein Beleg

**Der Kopf einer Sammelseite ist kein Weg zu einer Staffel** (21.09.2026). Golden Wind trug zwei
Prime-Pillen, die identisch aussahen: B0G1ZD14D3 und B0CG7KDCTS. Daniels Klicktest: Auf
B0CG7KDCTS springt die Auswahl „Staffel 4" auf B0G1ZD14D3, dort bleibt die Kennung stehen.
B0CG7KDCTS ist also der Kopf der JoJo-Sammelseite, der die neueste Staffel vorwählt — eine
fünfte Staffel würde er morgen zeigen. Beide Diagnoseberichte trugen **dieselben Folgen-GTIs**
(`gtisImQuelltext`) in derselben Reihenfolge; das ist das eindeutige Merkmal, denn eine Folgen-GTI
gehört genau einer Folge. Die Kopfadresse kam aus aniSearch und trägt jetzt `available: false`.

**Eine generische Zusammenlegung über die Folgen-GTIs trägt derzeit nicht.** Gemessen am selben
Tag über `prime_folge` (GTI und `seiten_kennung` je gemeldeter Folge): Außer Golden Wind teilte
sich genau ein Seitenpaar Folgen, und das waren zwei Bögen mit zwei gemeinsamen Folgen, keine
doppelte Staffel. Doppelte Adressen entstehen aus Fremdquellen, deren Seite niemand meldet — dort
hat der Bau keine GTIs zum Vergleichen. Neu bewerten, sobald die Erweiterung auf einer Fremdseite
selbst meldet, dass sie dieselben Folgen zeigt wie eine schon gemeldete.

**Geändert am 17.09.2026 für das Ja:** Daniel: „Unsere Meldung per Extension sollte höchste
Confidence haben … bau es so, das wir direkt mitbekommen wenn die extension schuld ist."
Eine Kanal-Meldung **mit** deutschem Ton wird seitdem ein Beleg (`dub: true`, Notiz behält den
Kanal-Hinweis); ausgelassen wird nur noch das Nein. Sonst legte die Prüfliste dieselbe Seite
endlos wieder vor (Golden Kamuy). Fehler der Erweiterung sollen stattdessen auffallen:
`fetch-pruefungen.ts` schreibt Auffälligkeiten (Titel der Meldung passt nicht zur Staffel der
Seite, Folgenzahl höher als beim Titel) nach `data/meldungs-auffaelligkeiten.json` und macht bei neuen
Befunden den Bau gelb (Stand seit 19.10.2026: Abschnitt „Meldungs-Auffälligkeiten: Momentaufnahme“ unten). Der Rest dieses Abschnitts beschreibt, warum das Nein weiter zwei Quellen braucht.

**Zurückgenommen am 11.10.2026 für das Ja.** Daniel an Hell Mode: „Auf Deutsch, Prime Video ✓ Deutsch“ ist
falsch, bei ADN gibt es den Titel nur mit Untertiteln. Der Handbeleg vom 30.08. trug `dub: true` **und**
die eigene Warnung „Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg“ — der Widerspruch stand in
790 Belegen (832 mit Warnung). Seitdem gilt: Ein Kanal-Titel belegt keine Synchro, weder Ja noch Nein.
`loadDubChecks()` lässt `dub` und `dubRanges` solcher Zeilen weg (`lib/kanal-titel.ts`, außer mit
`zweiteQuelle`); die Zeile bleibt als Adressbeleg stehen, die Pille zeigt „🇩🇪 ?“. Dasselbe gilt für das
Urteil aus Stufe 3 (`bau/urteil-schliesst-luecken.ts`), das aus derselben Amazon-Angabe ein Ja machte.
Die Datei bleibt unverändert (die Erweiterung hängt weiter an), die Invariante D-25 hält jeden anderen
Weg zu. Ein Titel behält „Auf Deutsch“, wenn eine zweite Quelle es trägt (aniSearch, Crunchyroll, ADN,
Netflix, eine Erstausgabe mit Synchro, eine andere Prime-Ausgabe). Liste der betroffenen Titel:
`daniel-zum-abarbeiten/archiv/listen/2026-10/kanal-titel-belege.md`.

**Drei Wege führten zum selben Ja, alle sind zu** (Bau-Vergleich 12.10.2026): der Handbeleg (`lib/kanal-titel.ts`),
das Urteil aus Stufe 3 und die gemeldeten Folgen (`prime-zugeordnet.json`, `rohDeutsch()` in `pipeline/lib/kanal-titel.ts`,
aufgerufen aus `09-3-0-prime-meldungen.ts`: der Verweis wird weiter angelegt, nur das Häkchen entfällt). Der Schlüssel ist
„Titel|Adresse", weil eine Seite mehreren Titeln gehören kann (Stardust Crusaders und Battle in Egypt).
D-25 meldet nur, wo der Titel sonst nichts Deutsches trägt: Termin bei Prime, aniSearch „deutsch",
Erstausgabe, Sprecher oder ein anderer Weg mit Häkchen schlagen an (Pokémon, Attack on Titan). Gemessen
(Ersatz-Cache, Basis 6005eb2af): Prime-Häkchen 775 → 554, davon auf Kanal-Wegen 275 → 12; drei Titel
verlassen die Hauptliste (Hell Mode, Freezing OVA, Freezing Vibration OVAs — aniSearch führt Deutsch dort
als „geplant“ bzw. „nicht genannt“, der Kanal war die einzige Stütze); 110 Titel verlieren jedes Häkchen,
tragen „Auf Deutsch“ aber weiter über aniSearch, Erstausgabe, Sprecher oder Termin. JustWatch nennt bei 154
der 209 Titel mit verlorenem Häkchen `de` am Kanal-Angebot (Hell Mode: nur `ja`); dafür fehlt meist die
gti am Weg, die „Deutsch laut JustWatch“ (`lib/jw-vertrauen.ts`) verlangt — das Kennzeichen kommt, sobald
die Erweiterung die gti liest.
