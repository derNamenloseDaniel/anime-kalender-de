## Prime: ein Zustand je Seite außerhalb der Prüfliste (01.01.2027)

Anlass: Daniel, 30.12.2026: Gemeldetes soll nicht noch einmal meldbar sein, außer es steht wieder auf der Liste; eine Seite, die wir nicht kennen, soll sofort auffallen. Bis dahin hieß beides „Nicht auf der Prüfliste“ mit Knopf.

- **Wer entscheidet:** `akPrimeSeiteEinordnen` (`extension/prime-bekannt.js`), eine Stelle für Knopf, Kopfzeile und Marke. Prüfliste und Durchgang gehen immer vor.
- **Zwei Quellen:** `prime-bekannt.json` auf der Webseite (jede Amazon-Seite des Bestands mit Stand, höchstens alle 6 Stunden geholt) und `/pruefung?seite=<Kennung>` im Worker (je gemeldet, ohne Zeitgrenze). Der Worker wird nur gefragt, wenn die Seite in der Datei fehlt.

| Was wir wissen | Anzeige | Knopf |
|---|---|---|
| weder Bestand noch Meldung | „Kennen wir nicht. Anime oder Cartoon? Dann melden:“, hervorgehoben | ja |
| schon gemeldet, noch ohne Titel | „✓ schon gemeldet, wird noch zugeordnet“ | nein |
| bei uns, Sprache stimmt mit der Seite überein | „✓ schon bei uns, deutsch: Titel“ oder „kein Deutsch“ | nein |
| bei uns, Sprache offen | „Bei uns fehlt noch die Sprache, bitte melden:“ | ja |
| bei uns steht „hier läuft nichts“ | „✓ schon geprüft, hier läuft nichts“ | nur, wenn Folgen da sind |
| Seite widerspricht unserem Stand | „Bei uns steht …, bitte neu melden:“ | ja |
| Datei, Worker oder Leser ohne Antwort | „Nicht auf der Prüfliste“ wie bisher | ja |

- **„Kennen wir nicht“ braucht drei Antworten** (Datei, Worker, Kennungen des Lesers). Fehlt eine, bleibt es beim alten Text: Ein falsches „kennen wir nicht“ lüde zur Doppelmeldung ein.
- **Falle:** Die Kopfzeile steht nur bei sichtbarem Knopf. Zustände ohne Knopf zeigen ihren Grund darum als Marke über dieselbe Anzeigestelle wie „gemeldet ✓“ (`durchFuerPfad`, `weiterText`); eine zweite Stelle ließe die Marke im Takt flackern.
