# Was Daniel prüfen soll, wird vorher selbst geprüft — Regel, Prüffrage, Sonderfall Schnittstelle

Teil 1 von 3 des Skills `selbst-testen-vor-der-bitte`; Einstieg: [SKILL.md](SKILL.md).

# Was Daniel prüfen soll, wird vorher selbst geprüft

## Die Regel

**Bevor eine Bitte um Prüfung rausgeht, wird alles daran selbst geprüft, was ohne ihn prüfbar
ist.** Nicht die Sache, um die es geht — die kann er oft allein beantworten. Sondern
**die Bitte selbst**: Führt der Link irgendwohin? Läuft der Befehl? Kommt die Meldung an?

Der Grund ist nicht Höflichkeit. Es ist die **teuerste Art, einen Tippfehler zu finden**: Er
lädt eine Erweiterung neu, öffnet eine Seite, klickt — und stößt auf etwas, das eine einzige
eigene Zeile vorher gezeigt hätte. Danach ist nicht nur seine Zeit weg, sondern auch das
Zutrauen in die nächste Bitte.

## Auch die Wirkung einer Änderung wird selbst gemessen (Daniel, 06.10.2026)

Daniel hat einen Panel-Fix selbst geprüft und mich testen lassen, ohne das Ergebnis zu nennen; ich habe Deploy und Live-Seite
mit Playwright gemessen (Kartenhöhe gegen Scrollhöhe, Texte, Klickverhalten) und das Ergebnis richtig bestimmt. Seine Antwort:
„mach dieses selbstständige testen ab jetzt immer, sodass ich nicht mehr unnötige Daniel-Todos bekomme". Das gilt für **jede**
Änderung, die in der Seite, in Daten oder in einem Lauf sichtbar wird: nach dem Push einen **Hintergrundjob auf den Deploy bzw.
Lauf** starten (nie nur einen Wecker), danach auf der Live-Seite messen, Messwerte melden. Ein Daniel-Auftrag entsteht nur, wo
etwas wirklich nur er kann (Konto, Geld, Entscheidung, echtes Gerät).

Das Selbstprüfen darf an einen Prüfer-Subagenten gehen (Skill `delegieren-und-parallelisieren`); gemeldet wird erst, was ich anhand seines Berichts nachgesehen habe.

## Die Prüffrage

> **Was an dieser Bitte kann ich selbst zum Scheitern bringen, bevor er es tut?**

Und für alles, was diese Frage zutage fördert: erst selbst versuchen.

## Je nach Art der Bitte

| Bitte enthält | selbst prüfbar durch |
|---|---|
| einen Link | WebFetch auf die Adresse (Stand 16.12.2026; `curl` ist für Bauer verboten, `.claude/agents/bauer.md:13`) — führt er irgendwohin? |
| einen Bezeichner (ID, ASIN, Pfad) | steht er wörtlich in einer Werkzeugausgabe dieses Gesprächs? |
| einen Befehl | einmal selbst ausführen, wenn er nichts Fremdes verändert |
| eine neu gebaute Oberfläche | die Auswertung dahinter mit echten Daten durchrechnen |
| **eine Meldung an eine Schnittstelle** | **die Gegenseite lesen — siehe unten** |
| eine Zahl | aus den Daten holen, nicht erinnern |
| „ist dieses YouTube-Video deutsch?“ | Kanal und Videotitel per oEmbed lesen (`author_name`/`author_url`/`title`); steht der Kanal in `data/curated/youtube-kanaele-deutsch.yaml`, ist es deutsch belegt, keine Bitte; sonst ist ein offizieller DE-Kanal oder ein deutsches Label eine Spur, bei der der Videotitel entscheidet („(Dt.)“ gegen „OmU“) (Skill `synchro-belegen`, „Gelisteter Kanal“; 16.11.2026: E89 7–9 und 13) |
| „schalte X im Dashboard ein“ | Zustand per CLI/API messen (`wrangler r2 bucket list` u. ä.) — R2 lief am 11.10.2026 schon seit 10 Tagen, als ich darum bat |
| einen Lauf, der ein geteiltes Kontingent verbraucht (Erweiterungs-Durchgang → D1-Lesen/-Schreiben) | Tagesverbrauch messen (`wrangler d1 insights … --timePeriod 1d`) und erst freigeben, wenn Grundlast + Lauf unter dem Limit bleibt und ein Deckel den Lauf vorher anhält. Am 12.10.2026 gab ich drei Durchgänge frei, bevor der Lesehebel live war, und um 14:20 stand das ganze Konto bis 02:00 |

## Der Sonderfall: eine fremde Schnittstelle bedienen

**Wer ein Feld befüllt, das jemand anders prüft, liest dessen Prüfung.** Nicht die
Dokumentation, nicht die eigene Vorstellung davon, was sinnvoll wäre — den Code, der die
Annahme entscheidet.

Das gilt für Feldnamen, Wertebereiche, Pflichtfelder, Formate und Statuscodes. Diese Werte
fühlen sich wie inhaltliche Entscheidungen an und nicht wie Kennungen; genau deshalb rutschen
sie durch.

**Und die Kopplung gehört in eine Zusicherung**, nicht in einen Kommentar: Ein Test, der die
erlaubten Werte **aus der Gegenseite liest** und die eigene Seite dagegen hält. Eine im Test
fest eingetragene Liste wiederholt den Fehler nur — sie ist dieselbe Vermutung, zweimal
aufgeschrieben.

```js
// So, nicht mit einer eigenen Liste:
const worker = readFileSync('worker/src/index.ts', 'utf8')
const erlaubt = /\[([^\]]*)\]\.includes\(befund\)/.exec(worker)[1].split(',').map(…)
pruefe('gemeldete Befunde stehen in der Worker-Liste', benutzt.every((b) => erlaubt.includes(b)))
```
