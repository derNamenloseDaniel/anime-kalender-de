<!-- Fortsetzung von „„Wo läuft es" — ein Verweis ist keine Sprachangabe“ (Teil 11 von 12), Teil 1: wo-laeuft-es-ein-verweis-ist-keine-sprachangabe.md -->
Daniel am 24.08.2026: „prüft die extension wirklich ob jede einzelne folge eine deutsche
tonspur hat, oder liest sie nur aus dem audio feld auf der overview? die erste folge kann ich
als deutsch dort bestätigen, für die anderen brauch man die prime adn subscription."

Die Frage traf. Gemessen an „Kill Blue", das auf Prime nur über die Kanäle ADN, aniverse und
Crunchyroll läuft:

| Quelle | deutsche Folgen |
|---|---|
| **Amazon behauptet** | **12** |
| ADN direkt (Daniels Konto) | 4 |
| Netflix (am selben Tag) | 4 |
| Crunchyroll | 0 |

Zwei unabhängige Messungen sagen vier, Amazon sagt zwölf. Bei einem Kanal-Titel zeigt Amazon
offenbar die Sprachen, die der **Kanal** führt, nicht die der einzelnen Folge — die Angabe
steht je Folge im Quelltext, wiederholt aber dieselbe Auskunft.

**Bei „Digimon Tamers" stimmte sie**, und der Unterschied ist ablesbar: Dort stand „In Prime
enthalten". Deshalb prüft die Erweiterung seit dem 24.08.2026 das `benefitId`:

- `Prime` dabei → eigener Inhalt, die Angabe zählt
- nur Kanäle → der Knopf trägt **⚠ Kanal**, die Meldung das Feld `ueberKanal`, und die Notiz
  sagt es im Klartext
- Kauf- oder Leihtitel → zählt ebenfalls, denn was gekauft wird, hat seine eigene Tonspur

Die Meldung wird nicht unterdrückt — ein Hinweis bleibt ein Hinweis. Aber aus ihr darf kein
Beleg werden, und das ist dieselbe Trennung, die dieses Projekt bei Crunchyroll schon zieht.

**Und das gilt in beide Richtungen — auch für ein fehlendes Deutsch.** Daniel am 07.09.2026
an „7th Time Loop": „ich habe ihn gemeldet per extension, damit wäre bestätigt das er keine
deutsche synchro hat". Der Schluss liegt nahe und trägt trotzdem nicht: Bei einem Kanal-Titel
zeigt Amazon die Tonspuren, die dem **Betrachter** zugänglich sind, und ohne das Kanal-Abo
fehlt die deutsche.

Gemessen an unseren eigenen Daten: **45 Kanal-Meldungen ohne Deutsch, und bei 14 davon ist
Deutsch bei Prime anderweitig belegt** — JoJo (zweimal), Fruits Basket, Railgun S, Edens Zero
Staffel 2, The Irregular at Magic High School und weitere. Fast jedes dritte „kein Deutsch"
wäre ein Falschnegativ gewesen.

**Was trägt, ist ein zweiter unabhängiger Beleg.** Bei „7th Time Loop" nennt JustWatch für
beide Crunchyroll-Angebote `audio: ja, pt` und führt Deutsch ausschließlich unter
`subtitles` — dasselbe Muster wie bei Chiikawa, also untertitelt statt synchronisiert. Zwei
Quellen, die unabhängig voneinander kein Deutsch im **Ton** finden, ergeben zusammen ein
belegtes Nein; eine allein nicht.

**Und eine ausgelassene Meldung muss die Gegenprobe trotzdem erreichen.** Nukitashi stand am
15.09.2026 seit dem 28.08. auf der Prüfliste: `fetch-pruefungen.ts` lässt eine Kanal-Meldung
ohne Folgenbefund aus, wenn der Datensatz ihre Adresse schon kennt, und schreibt dann keinen
Beleg mit „Kanal" in der Notiz — genau die Zeilen, die `kanal-gegenprobe.ts` liest. Die zweite
Quelle (JustWatch: Aniverse-Kanal nur Ton ja) lag die ganze Zeit bereit, und eine erneute
Meldung wäre wieder ausgelassen worden. Die Gegenprobe liest deshalb zusätzlich
`data/prime-zugeordnet.json`: eine Adresse ohne jeden Beleg, deren gemeldete Folgen alle
Tonspuren tragen und keine davon Deutsch. **Prüffrage bei jedem Auslassen: Wer braucht die
Zeile, die jetzt nicht geschrieben wird?**

#### Die Merkliste `data/kanal-seiten.json` (19.10.2026, Issue #1601)

Der Kanal-Hinweis steht nur in der Notiz des Handbelegs. Stellt der Lauf „Neue Handbelege prüfen“ eine Meldung zurück, fehlt der Beleg im Bau, und die Rohfolgen derselben Seite brachten ein Ja zurück. Die Merkliste hält die Kanal-Seiten (Titel, Adresse, gelesene Seite in der Notiz) ohne eigenes Ja fest.
