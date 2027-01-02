## Prime-Teile einer Staffel: je Seite ein Weg mit ihren Folgen (02.01.2027, N258)

Amazon verkauft viele Staffeln in Teilen (Nana: 12 + 12 + 12 + 11). Anlass und Zählung: [mehrere-prime-seiten-je-titel-02-01-2027.md](../maengel/mehrere-prime-seiten-je-titel-02-01-2027.md). Gegenstück, eine Seite für mehrere Titel: [prime-seite-mit-mehreren-staffeln-02-01-2027.md](prime-seite-mit-mehreren-staffeln-02-01-2027.md).

**Woher die Folgen kommen** (`pipeline/lib/prime-teile-folgen.ts`): `data/folgen-zuordnung.json` führt jede gemeldete Folge in der Reihenfolge der Seite, auch die ohne Treffer, alle mit demselben Zeitpunkt. `data/prime-zugeordnet.json` nennt zu jeder Seite die erste Folge (`asin`) und die Treffer. Zusammen steht fest, die wievielte Folge der Seite welche von unseren ist. Cartoons stehen nur in der zweiten Datei.

**Was als belegt gilt** (`pipeline/lib/prime-teile.ts`):

1. jeder Treffer über Folgentitel oder Sendetag,
2. was zwischen zwei gleich weit auseinanderliegenden Treffern liegt. Fehlt Amazon eine Folge, bleibt die Lücke (Pokémon Advanced Generation: 119, dann 121),
3. der Rand nur bis zur nächsten Seite oder zum Anfang oder Ende des Titels (Hyouka: Die dreizehnte Folge der ersten Seite ist die OVA),
4. wenn die Seiten genau die Folgenzahl ergeben: der Platz in der belegten Reihenfolge. Nanas letzte Seite zählt nach den Titeln 36–46, nach der Summe 37–47; so hat Captain Tsubasa schon ein Mensch zugeordnet.

Amazons eigene Nummer („Staffel 2“) zählt nie. JustWatch hilft nicht: Keine der Seiten trägt dort ihre gti an einer Staffel.

**Gegenprobe:** Seiten mit Treffern an jeder Stelle sind die Wahrheit, dann 20-mal je 30, 50 und 70 % der Treffer gelöscht. Von 5.500 Ergebnissen nennt keines eine falsche Folge, ausgenommen Nanas Folge 47 (Punkt 4). Gegen Handbelege an Anime: sechs gleich, eins enger, keins falsch. Belege an Cartoons taugen dafür nicht, sie zählen je Seite ab 1 (Blaze).

**Im Bau** (`pipeline/bau/13-1-prime-teile.ts`): Ab zwei Teilen mit deutschem Weg bekommt jede Seite einen, mit ihren Folgen als `dubRanges`; bei Cartoons dazu `teilBereich`, wo der Teil genau eine belegte Staffel ist (nicht auf der Prüfliste), dann nennt das Panel sie. Ein vorhandener Weg nennt jetzt seine Folgen. Deutsch gilt an der Seite selbst, bei einem Kanal-Titel nur mit zweiter Quelle oder geerbt vom Anbieter. Der Schritt läuft **nach** den Terminadressen: `adresseDesWegs` gibt einem Termin nur die Adresse eines einzigen Weges. Jede Seite, die draußen bleibt, steht mit Grund im Bauprotokoll („Prime-Teile ohne Weg“).
