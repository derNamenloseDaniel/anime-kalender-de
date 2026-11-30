# Bericht Auftrag 5496 (30.11.2026)

## Gemacht
- Banana Fish: Eintrag `banana-fish-netflix` (10.12.2026, `estimated`, 24 Folgen angenommen, `sprache: offen`).
- Fool Night: Eintrag `fool-night-netflix` ohne `estimated`; Handbeleg in `katalog-release-von-hand.yaml` umgezogen.

## Geprüft
- `npm run data:validate`: 333 kuratierte Einträge, keine Fehler (Hinweise zu Folgenverlust bei vier fremden Verweisen sind vorbestehend).
- `npm run check:handbelege`: 0 Verstöße.
- `npx tsc --noEmit -p .`: ohne Ausgabe (grün).

## Nicht geprüft
- Voller Bau (`data:build`) und Vorher/Nachher aus `public/data`: nicht möglich. `data/cache/` ist leer, `data:fetch` scheitert an `graphql.anilist.co` (ENOTFOUND, Cloud-Umgebung ohne Zugang). `public/data` blieb unangetastet.
- Vorher (committeter Stand): Banana Fish hat nur die zwei Disc-Termine (Vol. 1 21.08., Vol. 2 06.11.), keinen Netflix-Termin. Fool Night: `auto-10021751-netflix`, 26.11.2026, 12 Folgen, `estimated: true`, `automatisch: true`, Quelle Anime2You 1076269.
- Erwartet nachher (aus dem Code gelesen, nicht gemessen): Fool Night als `fool-night-netflix` ohne ≈, die Auto-Zeile entfällt (ihr Artikel 1076269 steht jetzt bei einem Handtermin des Titels). Banana Fish: Netflix-Termin 10.12. mit ≈. Bitte nach dem nächsten Bestandsbau gegen `public/data/releases.json` messen.

## dub-confirmed.yaml (Banana Fish, Zeile ~37361)
`available: false` (21.10., Netflix-Adresse 81218604, „leitet auf die Startseite um“) verwirft das neue Release nicht: `11-7-wege-aus-terminen.ts` nutzt es nur, um einen Netflix-Weg aus einem sicheren Termin (`istSichererTermin`) zu unterdrücken; ein `estimated`-Termin ist nie sicher. Die Prüfung „Erstveröffentlichung gegen Nein-Handbeleg“ ist grün. Folge: Der Termin bleibt als unsicher sichtbar, ohne Netflix-Link und ohne Synchro-Aussage. Der Eintrag bleibt stehen: Ein Nein vom 21.10. widerlegt keinen späteren Start. Sobald Netflix den Start bestätigt und eine Titelseite mit deutschem Ton existiert, sollte ein neuer Handbeleg `dub: true` den alten Nein-Eintrag ablösen (neueres `checkedAt`).

## Offen / Hinweis
- Der Tag 10.12. folgt der AT-App; die Netflix-Titelseiten nennen 9.12. (UTC). Die Quelle sagt „voraussichtlich ab 10. Dezember“, das steht so im Auftrag.
- Code-Fix für die Klasse (`shared/vermutung-beleg.ts`, Ablösung von `estimated` bei Sammelmeldungen mit `datumGeschaetzt`) nicht gebaut, eigener Auftrag.
