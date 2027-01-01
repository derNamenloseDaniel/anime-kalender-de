## Prime-Seite mit mehreren Kanälen erbt das Deutsch ihres Anbieters (01.01.2027)

Die Regel „Ein Prime-Kanal ist so deutsch wie sein Anbieter“ (13.10.2026, `pipeline/bau/kanal-erbt-anbieter.ts`) las nur `kanal`. Seit dem 23.12.2026 tragen Seiten mit mehreren Kanälen stattdessen `kanaele` („RTL+“, „Crunchyroll“), und 21 Titel blieben auf „Sprache offen“, obwohl Crunchyroll oder ADN denselben Titel belegt deutsch führt (Spy × Family, Attack on Titan, Tokyo Revengers, Hell’s Paradise, Kaiju No. 8).

- `anbieterDerKanaele()` in `shared/kanal-anbieter.ts` nennt die Anbieter hinter einem Weg; ein Kanal mit belegtem Anbieter genügt. Bau, Anzeige („Deutsch“ statt „laut Anbieter“) und Folgenzahl fragen dort.
- Führt die Seite auch Prime selbst (`imPrimeAbo`), erbt sie nichts: Der Weg steht dann für Prime.
- Sagt der Prime-Termin „Synchro offen“, fällt auch dieses geerbte Ja (Demon Slayer Hashira Training, 166240). Ein eigenes Urteil der Seite fällt nicht.
- 19 Titel wechseln auf „Deutsch“, `news.json` bleibt gleich. Filme mit „Deutsch laut JustWatch“ (34 Wege) bleiben, wie sie sind: Dort ist die Seite selbst gemessen.
- Zählen: Prime-Wege mit `dub === undefined`, deren Kanal einen Anbieter-Weg mit `dub: true` hat. Ohne `dubQuelle` darf nur ein Weg übrig sein, dem ein Termin widerspricht.
