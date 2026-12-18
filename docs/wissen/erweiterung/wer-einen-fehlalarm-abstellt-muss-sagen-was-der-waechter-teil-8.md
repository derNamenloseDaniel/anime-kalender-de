<!-- Fortsetzung von „Wer einen Fehlalarm abstellt, muss sagen, was der Wächter noch fangen soll“ (Teil 8 von 10), Teil 1: wer-einen-fehlalarm-abstellt-muss-sagen-was-der-waechter.md -->
### Die Prüfliste kennt genau eine Wahrheit — den Briefkasten

Daniel am 09.09.2026: „mach das die prüfliste synchron ist … sodass du einträge
beliebig zur prüfung geben kannst, ich will keine console commands bei mir lokal
ausführen."

Die Regel dazu steht seit dem 28.08.2026 („single source of truth"), und eine
Zeile widersprach ihr:

    if (briefkastenSuchen) return briefkastenSuchen.has(url) || Boolean(suchErledigtFrisch(url))

Der lokale Vermerk war damit keine Überbrückung mehr, sondern zweite Wahrheit:
Wer eine Meldung serverseitig verwarf, um einen Titel erneut prüfen zu lassen,
sah den Eintrag in Daniels Browser trotzdem nicht wieder.

Seit 4.16.6 entscheidet der Briefkasten allein, sobald er geantwortet hat — und
der widerlegte Vermerk wird **weggeworfen**, nicht nur übergangen. Zurückgestellt
wird mit:

    LAUF_TOKEN=… node tools/pruefung-zurueckstellen.mjs --offen
    LAUF_TOKEN=… node tools/pruefung-zurueckstellen.mjs --zurueck <ids>

**Was das Werkzeug nicht tut:** einen bereits eingearbeiteten Handbeleg aus
`data/dub-confirmed.yaml` entfernen. Der wird von Hand zurückgenommen, mit
Begründung im Commit — es ist die teuerste Quelle des Projekts, und sie soll
nicht von einem Skript geräumt werden. Das Werkzeug zeigt an, wenn es einen
findet.

### Ein Auftrag gehört zu einer Suche — nicht zu „einer Suchseite"

Daniel am 09.09.2026: „polar bären als ‚nicht bei prime' gemeldet -> nächsten
eintrag in prüfliste gewählt -> extension wechselt inhalt der melde box zurück
zu polar bären nach <2sek". Über den Trefferkarten von „Ein Brief an Momo" stand
der Auftrag des vorigen Titels — samt Melde-Knopf, der unter dessen Suchadresse
gemeldet hätte.

Der gemerkte Auftrag im `sessionStorage` gilt zehn Minuten und ist für eine
**Weitersuche** da („Kürzer suchen", „Deutsch suchen"), deren Adresse in keiner
Liste steht. Er war an **keinen Suchbegriff** gebunden, und die Regel dafür
lautete wörtlich: „Auf einer Suchseite ist er die richtige Auskunft — dort gibt
es nichts anderes, worauf er sich beziehen könnte." Genau das ist falsch, sobald
die nächste Suche selbst ein Auftrag ist.

**Der Weg hinein ist eine Sekunde Verzug.** `suchliste` kommt aus
`chrome.storage`, also asynchron; beim ersten Takt ist sie leer, `offeneSuche()`
findet nichts — und in dieses Loch sprang der Merker. Er schrieb sich dabei mit
neuer Zeit zurück und hielt sich selbst am Leben.

Seit 4.16.5 trägt er die Begriffe, für die er gilt (`begriffeDesAuftrags()`),
und die Weitersuch-Knöpfe hängen ihren Zielbegriff an (`weitersuchen()`).

**Die allgemeine Form:** Ein Rückfallwert braucht eine Bedingung, unter der er
gilt — sonst füllt er jede Lücke, auch die, die eine Sekunde später von selbst
zugeht. Und ein Rückfall, der sich beim Benutzen erneuert, verfällt nie.

### Ein Auftrag mit zwei Ausgaben ist nach der ersten Meldung nicht fertig

Am selben Tag, an „Death Note: Relight" (ein Eintrag, zwei Kauftitel): Nach der
Meldung von `B0FVDZ286F` führte der Klick auf die zweite Zeile der Checkliste
auf eine Seite **ohne Kasten** — keine Checkliste, kein aniSearch-Verweis, und
statt des Auftragstitels stand dort „Chatverlauf", ein Textfund aus Amazons
eigener Seite.

`istGemeldet()` kennt die Erwartung seit dem 02.09.2026 und wartet auf **alle**
Ausgaben. Die **Aufräumarbeiten** nach der Meldung kannten sie nicht: Sie hakten
die Suchadresse ab (`suchAbhaken`) und vergaßen den Auftrag
(`suchauftragVergessen`). Ohne Auftrag findet die Zielseite nichts mehr, woran
sie hängen könnte.

Beides hängt seit 4.16.5 an `erwartungNochOffen()`. Dazu zählt die eigene Seite
sofort als gemeldet (`briefkastenSeiten`), damit die Checkliste ihren Haken
zeigt, bevor der Briefkasten antwortet — dieselbe Überbrückung wie bei
`briefkastenAdressen`.

**Die Prüffrage bei jedem „erledigt":** Erledigt *was* — diese Seite oder den
Auftrag? Wo ein Mensch angekreuzt hat, dass zwei Dinge zusammengehören, ist das
zwei verschiedene Fragen.
