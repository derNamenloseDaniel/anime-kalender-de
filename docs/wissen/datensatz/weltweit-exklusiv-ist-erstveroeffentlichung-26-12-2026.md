## „Weltweit exklusiv“ ist eine Erstveröffentlichung, kein „Neu bei“ (26.12.2026, GROTESQQQUE)

Anlass (Daniel): GROTESQQQUE (178972, Netflix, 24.12.2026) trug „Neu bei Netflix“, obwohl der Film vorher nirgends auf Deutsch lief, nur in japanischen Kinos ab 06.11.2026.

**Ursache:** `expandEvents` setzte `imAngebot` an jeden Streaming-Film ohne `erstausgabe` (Regel vom 20.12.2026, MHA „Heroes Rising“). `istErstausgabe` fragte aber nur Releases mit `dateMeaning: 'available-from'` und nur nach dem aniSearch-Tag. Ein Film aus einer Meldung hat kein `dateMeaning`, konnte die Marke also nie verlieren.

**Jetzt:**

- `istErstausgabe` prüft auch Filme mit Starttag bei einem Streaming-Anbieter nach der alten Regel (aniSearch-Tag und belegte Synchro).
- **Zweiter Beleg** (`markiereExklusiv`, `pipeline/bau/exklusiv-markieren.ts`, direkt nach `markiereErstausgabe`): Die Quelle nennt den Start „weltweit exklusiv“ (`exklusivLaut`, `pipeline/lib/weltweit-exklusiv.ts`, aus dem Zitat in `anime2you-extraktion.json`), und eine Prüfung fand am Tag oder einen Tag danach deutschen Ton (`synchroAmTagGeprueft`). Artikel, Anbieter, Tag und Titel müssen übereinstimmen; „exklusiv“ allein genügt nicht.
- **Was widerspricht** (`exklusivBelegFuer`): ein früherer Termin (auch Disc), ein anderer Streaming-Anbieter bis zu diesem Tag, ein deutscher Weg woanders, eine frühere deutsche Ausgabe laut aniSearch, eine Prüfung ab dem Tag ohne deutschen Ton. Bleach „The Calamity“ (Nein am 20.08., Ja ab 08.10.) bliebe deshalb auch mit so einem Zitat „Neu bei“.
- **Weltweit exklusiv, Synchro noch nicht gemessen:** keine der beiden Fahnen. „Neu bei“ behauptet, der Titel sei vorher woanders gewesen, „Erstveröffentlichung“ eine deutsche Fassung, die noch niemand gesehen hat.
- `Release.exklusivBeleg` trägt den Artikel. `check-angebot-bestand.ts` lässt eine Erstveröffentlichung nur mit aniSearch-Tag oder mit diesem Artikel unter den `sources` zu.
- Der Hinweistext heißt „Erster Tag der deutschen Fassung.“, ohne „laut aniSearch“: Die Quelle ist nicht mehr immer aniSearch.

**Haltbarkeit:** Claudes Lesungen verfallen nach 90 Tagen. Bis dahin führt aniSearch den Tag, dann trägt er die Marke. Führt aniSearch ihn nicht, fällt der Termin auf „Neu bei“ zurück.

**Gemessen** (Stand 26.12.2026): Von 48 Filmterminen mit „Neu bei“ wechselt einer die Fahne, `auto-178972-netflix`. „Weltweit exklusiv“ steht in zwei gelesenen Startmeldungen, die zweite ist Fool Night (Netflix, 26.11.2026), eine Serie mit eigenem Starttag und ohne eine der beiden Fahnen.

Prüfung: `pipeline/check-erstausgabe-exklusiv.ts`, `pipeline/check-erstausgabe.ts`; Mutanten: `tools/mutationen/erstausgabe-exklusiv.json`. Grundregel: [„Erstveröffentlichung“ statt „Neu bei“](erstveroeffentlichung-statt-neu-bei-14-10-2026-f9.md).
