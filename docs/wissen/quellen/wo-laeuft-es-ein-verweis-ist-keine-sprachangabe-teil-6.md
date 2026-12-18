<!-- Fortsetzung von „„Wo läuft es" — ein Verweis ist keine Sprachangabe“ (Teil 6 von 12), Teil 1: wo-laeuft-es-ein-verweis-ist-keine-sprachangabe.md -->
| Zeichen | Bedeutung | wird zu |
|---|---|---|
| `1` | hat deutsche Synchro | `dub: true` |
| `0` | keine deutsche Synchro, nur Untertitel | `dub: false`, **und der Verweis wird entfernt** |
| `x` | kein Video: nicht verfügbar, tot, Weiterleitung | `available: false`, Verweis wird entfernt |

**Ein belegtes Nein entfernt den Verweis — seit dem 15.08.2026.** Bis dahin blieb er stehen
und trug ein rotes „🇩🇪 ✕"; die Begründung war, die Auskunft „dort nur Originalton" sei ja
brauchbar. Für diese Seite ist sie es nicht: Sie beantwortet **eine** Frage, und zwar wo ein
Anime auf Deutsch zu sehen ist (Daniel: „wir interessieren uns als app nur für deutsche
synchros, keine anderen synchron sprachen"). Die Stelle ist `build.ts`, direkt nach den
Anbieterrunden.

Deshalb steht im ausgelieferten Datensatz bei **keinem** Verweis ein `dub: false` — nicht,
weil keiner eins bekäme, sondern weil er danach nicht mehr da ist. Wer die Zahl der Urteile
aus dem Baulog gegen den Datensatz hält, findet dort zwangsläufig weniger und darf daraus
nicht auf einen Verlust schließen: Am 27.08.2026 meldete der Bau 625 Crunchyroll-Urteile,
im Datensatz standen 568 — die Differenz waren die entfernten Neins, kein Fehler.

**Ein unbeantwortetes `undefined` bleibt selbstverständlich stehen.** Es heißt „wir wissen es
nicht", nicht „dort gibt es keine".
Zwei Wendungen kommen so oft vor, dass Daniel sie am 20.08.2026 abgekürzt hat:

| Kurzform | Was er gesehen hat | wird zu |
|---|---|---|
| **„schief-Error"** | Der Treffer steht in der Suche, beim Klick kommt „Da ist etwas schief gelaufen" | `available: false` |
| **„404"** | Weiterleitung auf die Startseite des Anbieters, der Titel ist dort nicht zu finden — **kein echter** HTTP-404, aber als Rückmeldung kürzer | `available: false` |

Beide meinen dasselbe Ergebnis und unterscheiden sich nur darin, wie der Anbieter sein Nein
mitteilt. Festgehalten wird die Unterscheidung trotzdem in der `note`: Sie sagt, ob eine Adresse
kaputt ist oder ein Angebot verschwunden.

Mehrere Einträge in einer Zeile werden mit Punkt getrennt in derselben Reihenfolge beantwortet
(`1.0` = erster ja, zweiter nein). Eine einzelne Angabe gilt für alle Einträge der Zeile.
Beispiel für einen ganzen Batch: `1-x 2-1 3-1.0 4-x`.

### Prime-Verweise zeigen auf JustWatchs gti-Adresse (17.09.2026)

Amazon führt je Titel mehrere Kennungen: die ASIN im Link, eine interne `pageTitleId`, eine
26-stellige Adresse und die gti (`amzn1.dv.gti.…`), die im Hydration-Block als `catalogId`
steht. JustWatch nennt je Angebot `watch.amazon.de/detail?gti=…`. Gemessen in Daniels Sitzung
(`docs/poc-justwatch-amazon.md`): **8 von 8** lebenden Seiten tragen genau JustWatchs gti,
zweimal bei abweichender `pageTitleId`. Eine tote Seite (Afro Samurai) leitet über die alte gti
auf eine **neu angelegte** Seite mit neuer gti weiter. Verglichen wird deshalb nie über die ASIN,
und der haltbare Link ist JustWatchs Adresse selbst.

Der Bau stellt erst **am Ende** um (`pipeline/lib/amazon-gti.ts`, genau ein Prime-Weg und genau
eine gti), und **nur, wo die Erweiterung dieselbe gti auf unserer Seite abgelesen hat**
(`data/amazon-gti-belegt.json`, aus `gti=` in der Notiz seit 4.20.25). Grund: Daniels
Gegenprobe am selben Abend — JustWatch führt „Pokémon: Der Film – Weiß" richtig, sein
Amazon-Angebot trägt aber die gti von „Schwarz". Die erste Fassung stellte 198 Verweise
ungeprüft um und ersetzte 22 tote; beides ist zurückgenommen. Bis dahin rechnet er mit der ASIN. Sie bleibt als `seite` am Verweis, und alles, was
an ihr hängt, liest sie: Handbelege (`check:handbelege`), Import der Meldungen, Rohfolgen,
Prüfliste, Wiedervorlage, Linkprüfung. Der Ersatz toter Adressen entfällt (der frühere Schalter `ERSATZ_TOTER_AMAZON_LINKS` ist aus dem Code entfernt, Stand 10.12.2026): Ohne alte Seite gibt
es nichts, woran sich JustWatchs Zuordnung prüfen ließe. **Wer eine neue Stelle baut, die Prime-Adressen aus dem
Datensatz liest, nimmt `seite ?? url`.**
