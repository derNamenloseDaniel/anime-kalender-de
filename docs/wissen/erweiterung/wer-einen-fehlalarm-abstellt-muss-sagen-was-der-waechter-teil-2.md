<!-- Fortsetzung von „Wer einen Fehlalarm abstellt, muss sagen, was der Wächter noch fangen soll“ (Teil 2 von 10), Teil 1: wer-einen-fehlalarm-abstellt-muss-sagen-was-der-waechter.md -->
### Untertitel sind keine Tonspur — und ein Sammel-Set weiß nicht, welche es waren

Am 30.08.2026 meldete der Knopf für „Hell Mode" **„Deutsch · 12 Folgen"**. Auf
derselben Seite stand: **Wiedergabesprachen 日本語, Untertitel Deutsch.** Daniels
Gegenprobe bei ADN: den Titel gibt es dort nur mit Untertiteln.

Der Diagnosebericht zeigt den Widerspruch im Zählstand selbst:

| | |
|---|---|
| `jeFolge` (12 Folgen) | jede einzelne `["日本語"]` |
| `gesehen.sprachen` | `["日本語", "Deutsch"]` |

**Die Quelle ist ein Fund ohne Folgennummer.** Der Empfänger in `amazon.js`
trägt solche Funde nicht in `jeFolge` ein — ihre Sprachen aber ins Sammel-Set,
und der Kommentar dort sagt es ausdrücklich: „seine Sprache zählt, als Folge
zählt er nicht". Die Regel stammt aus der Zeit, als die Rückfallebene des
Mitlesers die einzige Quelle war. Heute liefert er Folgendaten, und ein
nummernloser Fund ist ein Kopf- oder Kanalwert — genau die Angabe, die bei einem
Kanal-Titel nichts belegt.

**Seit 4.0.14 entscheiden die Folgen**, wo es welche gibt; das Set bleibt nur für
Filme, die keine Folgenliste haben. Das ist dieselbe Regel, die dieses Projekt
bei Crunchyroll längst zieht — „der lauf muss jede folge individuell prüfen".

Zwei Meldungen zu Hell Mode (Staffel 1 und 2, beide `dub`) wurden aus dem
Briefkasten verworfen, ohne den Datensatz zu berühren.

**Und die allgemeine Form:** Ein Sammel-Set beantwortet die Frage „kam das
irgendwann vor?" — nicht „steht es an dieser Sache?". Wo es eine Liste je Einheit
gibt, ist sie die Antwort; das Set ist der Rückfall für den Fall, dass es keine
gibt.

### Die Adresse nennt die Staffel — die Meldung kann alt sein

Am 31.08.2026 meldeten drei Seiten hintereinander Staffel 1, obwohl Staffel 2
gewählt war: Shangri-La Frontier, Space Dandy und Sekirei (Berichte in
`docs/diagnose/`). Überall dasselbe Bild — Adresse `?ref_=atv_dp_season_select_s2`,
Auswahlfeld mit dem Staffel-2-Namen, `lage.staffelZahl: 2`, und am Knopf stand 1.

**Zwei Ursachen, und beide sind Umkehrungen einer Regel, die einmal richtig war.**

1. Seit 2.8 stand `gemeldeteStaffelNummer` **vor** der Adresse, weil Yu-Gi-Oh!
   ZEXAL zeigte, dass die Adresse Sortierschlüssel trägt (101 und 201 für die
   beiden Bände derselben Staffel). Dagegen gibt es aber schon die Grenze von
   fünfzig. Die Meldung hat dafür einen Nachteil, den die Adresse nicht hat: Sie
   entsteht beim Lesen des Seitenblocks, und **den tauscht Amazon beim Wechsel
   über das Auswahlfeld nicht aus**. Jetzt gilt: Adresse zuerst, solange ihre
   Zahl ≤ 50 ist.

2. Der Mitleser stempelte jede Antwort mit `location` **beim Senden**. Der
   Kommentar dort begründete das damit, dass `startAdresse` für den Skriptstart
   steht und nicht für den Abruf — richtig, nur ist der Sendezeitpunkt genauso
   falsch. Zwischen Abruf und Auswertung liegen Sekunden. Bei Space Dandy trug
   der Zählstand deshalb 26 Folgen aus Staffel 1 **unter der Adresse von Staffel
   2**, und der Empfänger sah keinen Grund zu leeren. Gestempelt wird jetzt beim
   **Abrufbeginn**.

**Die allgemeine Form:** Ein Zeitstempel oder eine Kennung sagt nur dann etwas
aus, wenn sie zu dem Zeitpunkt genommen wird, den sie beschreiben soll. „Jetzt"
ist beim Senden ein anderes Jetzt als beim Abrufen.
