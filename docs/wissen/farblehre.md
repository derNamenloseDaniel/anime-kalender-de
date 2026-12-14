# Farblehre — allgemein nutzbares Farbwissen (14.12.2026)

Langform zum Skill `.claude/skills/farbdesign/SKILL.md` (der Skill sagt **was** zu tun ist, hier steht **warum**). Projekt-Tokens und Rollen: [design-regeln.md](design-regeln.md) §2, Kontrasttabelle §3. Rechenwerkzeug: `tools/farbe-pruefen.mjs`.

**Beleglage 14.12.2026:** Die Sitzung konnte nur die Websuche nutzen; Seitenabrufe (w3.org, web.dev, MDN, Material, APCA-Seite) scheiterten am Netzwerk. Schwellen und Aussagen stammen aus Suchergebnissen der genannten Seiten, nicht aus gelesenem Volltext; was nur aus Fachwissen stammt, ist als „ungeprüft“ gekennzeichnet. Die Zahlen für die Projektfarben sind dagegen gerechnet (`tools/farbe-pruefen.mjs`).

## Hierarchie über Helligkeit und Sättigung, nicht über den Farbton (14.12.2026)
- Zwei Stufen derselben Bedeutung („heute“ stärker als „gestern“) trennt man über **Helligkeitsabstand zur Fläche**, Sättigung und Strichstärke; ein anderer Farbton allein trägt nicht (siehe Farbfehlsichtigkeit).
- Stärker hervorgehoben heißt: mehr Kontrast gegen die Fläche. Im dunklen Thema ist das heller und satter, im hellen Thema dunkler und satter. Die zurückgenommene Stufe liegt nah an der 3:1-Grenze und ist blasser (weniger Chroma).
- Redundante Merkmale zusätzlich zur Farbe: Ringstärke (2 px gegen 1 px), gefüllter gegen umrandeter Reiter, Wort („Heute“, „Gestern“).
- Quellen: Material Design Dark Theme (Hierarchie über Tonwert und Erhebung, gedämpfte Akzente) https://m2.material.io/design/color/dark-theme ; Esri zu Farbfehlsichtigkeit (Helligkeit statt Farbton) https://www.esri.com/arcgis-blog/products/arcgis-pro/mapping/designing-maps-for-colorblind-readability

## Kontrast nach WCAG 2.2 (14.12.2026)
- Text 4,5:1 (großer Text, ab 24 px oder 18,66 px fett, 3:1); Zeichen, Ränder, Symbole und Bedienelemente-Grenzen 3:1 gegen die **angrenzende** Farbe (SC 1.4.11). Das Gegenbeispiel der Spezifikation: Gelb `#FFF000` auf Weiß hat 1,2:1 und fällt durch. Gelb und Gold auf hellem Grund brauchen deshalb eine abgedunkelte Variante.
- Formel (relative Luminanz): L = 0,2126 R + 0,7152 G + 0,0722 B mit linearisierten Kanälen; Kontrast = (L1 + 0,05) / (L2 + 0,05). Die Schwellen sind harte Grenzen, 2,99 besteht nicht.
- Bei Karten auf einem Seitengrund grenzt der Rand an zwei Flächen: gegen beide prüfen (Projektregel: Fläche **und** Grund).
- Quellen (nur über Suchergebnisse belegt): https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast , https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum , https://webaim.org/articles/contrast/

## Farbe nie als einziges Merkmal (14.12.2026)
- SC 1.4.1 (Use of Color): Bedeutung braucht ein zweites Merkmal (Text, Form, Strichstärke, Symbol). Hier: Reiter mit Wort plus Ringstärke plus Vorlesetext (`sr-only`).
- https://www.w3.org/WAI/WCAG22/Understanding/use-of-color (ungeprüft, nicht abgerufen)

## Farbfehlsichtigkeit (14.12.2026)
- Rot-Grün-Schwächen (Protanopie, Deuteranopie) sind häufig; Gelb/Gold bleibt gut erkennbar, Grün/Gelb und Rot/Braun/Orange werden verwechselt (Esri). Gelb gegen Blau trägt bei beiden, Gelb gegen Orange nicht zuverlässig (ungeprüft).
- Regel: zwei Stufen müssen schon unter Simulation einen Abstand haben. Prüfung: `node tools/farbe-pruefen.mjs <a> <b> --paar` rechnet den OKLab-Abstand (ΔE×100) je Sicht; unter etwa 4 sind zwei Flächen kaum unterscheidbar (Faustwert, ungeprüft), wir fordern mindestens 8 und zusätzlich ein zweites Merkmal.
- Simulation: Matrizen nach Machado, Oliveira, Fernandes (IEEE TVCG 2009), Stärke 1,0, im linearen RGB (Zeilensummen 1 geprüft, Grau bleibt Grau; die Zahlen selbst aus dem Gedächtnis, nicht gegen das Paper verglichen).
- Quellen: https://data.europa.eu/apps/data-visualisation-guide/accessible-colour-palettes (Paletten mit Helligkeitsstufen); Esri-Blog (oben)

## Dunkles und helles Thema (14.12.2026)
- Dunkel: gedämpfte, hellere Töne statt voll gesättigter (gesättigte Farben flimmern auf dunklem Grund); Fläche dunkelgrau statt Schwarz. Hell: dieselbe Rolle braucht einen **dunkleren** Wert, damit 3:1 bzw. 4,5:1 halten. Ein Token pro Rolle und Thema, nie ein Wert für beide.
- Gold im hellen Thema wird zu Ocker/Braungold (`#8f5f00`); wer „leuchtend“ will, nimmt den Reiter mit Füllung und Wort.
- Quelle: https://m2.material.io/design/color/dark-theme

## Zustands- und Statusfarben (14.12.2026)
- Jede Statusfarbe hat genau eine Bedeutung (Projekt: Gut grün, Fehler rot, Warnung bernstein, Info blau, Favorit Gold). Neue Hervorhebung nur dann in einer dieser Familien, wenn sie dasselbe meint; sonst eigenes Token mit anderer Strichart oder Zeichen.
- Zeitliche Nähe („heute“, „gestern“) ist eine Hervorhebung des Favoriten-Golds, keine Warnung: gleiche Farbfamilie wie `ak-favorit` (Farbton um 43–47°), aber gedämpfter als Warnung-Bernstein, und immer mit Wort.
- Nachbarschaft prüfen: `ak-warnung` (#fbbf24 dunkel) liegt nahe an Gold; Unterscheidung über Zeichen und Ort (Kasten mit ⚠ gegen Kartenrand mit Reiter).

## Fokus-Ring (14.12.2026)
- Ein Fokusring ist ein Zeichen: 3:1 gegen alle angrenzenden Flächen, mindestens 2 px, mit Abstand (`outline`, nicht `ring`); Hervorhebungsringe der Karten (`ring-*`) dürfen den Fokusring nie ersetzen oder mit ihm verwechselbar sein (anderer Farbton als `ak-fokus`).
- Quelle: SC 1.4.11 und Fokus-Beispiel (grauer Ring `#949494` auf Weiß = 3:1), https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast

## OKLCH für gleichmäßige Abstufungen (14.12.2026)
- OKLCH (`oklch(L C H)`) hat wahrnehmungsnahe Helligkeit: gleiche L-Schritte wirken gleich hell, anders als bei HSL; der Farbton bleibt beim Ändern von L stabil. Stufen derselben Rolle: H fest, L und C variieren; hover/aktiv ableitbar mit `color-mix(in oklch, …)`.
- Vorsicht: bei sehr hellem/dunklem L ist wenig Chroma erreichbar (Gamut); linear verteilte L-Schritte nicht blind übernehmen, Werte nachrechnen. Das Projekt hält Hex-Tokens in `styles.css`; OKLCH dient dem Entwerfen und dem Abstand (`abstandOklab` in `tools/farbe-pruefen.mjs`).
- Quellen: https://frontendchecklist.io/rules/css/color-oklch , https://hackernoon.com/why-hsl-is-broken-for-design-systems-and-how-oklch-fixes-it , https://flaviocopes.com/css-oklch-color-mix/

## APCA als Ausblick (14.12.2026)
- APCA (Lc-Wert, vorzeichenbehaftet, berücksichtigt Polarität und Schriftgröße) ist ein Kandidat für WCAG 3; der Stand ist ungeklärt (Adrian Roselli, April 2026: Algorithmus von WCAG 3 noch offen). **Pflicht bleibt WCAG 2.x**, weil Rechtsgrundlage und Werkzeuge daran hängen. Grobe Entsprechung nach Myndex: Lc 60 ≈ 4,5:1, Lc 45 ≈ 3:1 (nicht austauschbar).
- Quellen: https://adrianroselli.com/2026/04/wcag3-contrast-as-of-april-2026.html , https://github.com/Myndex/SAPC-APCA/blob/master/documentation/WhyAPCA.md

## Verpasst heute / gestern: gewählte Töne (14.12.2026)
Gerechnet mit `tools/farbe-pruefen.mjs` (Fläche dunkel `#151922`, Grund dunkel `#0d0f14`, Fläche hell `#ffffff`, Grund hell `#f5f4f0`):

| Rolle | Dunkel | Hell |
|---|---|---|
| Heute (Rand 2 px, Reiter gefüllt) | `#ffd23f` 12,2:1 auf Fläche | `#8f5f00` 5,5:1 auf Fläche, 5,0:1 auf Grund |
| Gestern (Rand 1 px, Reiter umrandet) | `#a8873a` 5,2:1 auf Fläche | `#a08a3a` 3,4:1 auf Fläche, 3,1:1 auf Grund; Text `#76662d` 5,7:1 |
| Heute gegen Gestern | 2,35:1, ΔE×100 24,7 / 24,3 / 25,0 / 21,9 (normal/Protan/Deutan/Tritan) | 1,6:1, ΔE×100 11,9 / 13,0 / 11,2 / 12,1 |

Warum: gleiche Farbfamilie (Gold, Farbton ~45°, nah an `ak-favorit`, weit weg vom Rot/Orange des Akzents), Rangfolge über Helligkeitsabstand und Sättigung; im hellen Thema liegt „Gestern“ knapp über der 3:1-Grenze, deshalb tragen dort Strichstärke und Füllung die Unterscheidung. Verworfen: Orange für „Gestern“ (nah an `ak-akzent` und `ak-warnung`, Orange/Gold bei Deuteranopie schwach trennbar).

## Audit der Webseite gegen den Skill (14.12.2026)
- Gerechnet: 54 Paare in `tools/design-kontrast.mjs` grün; Lücken zusätzlich gegen die tatsächlich genutzten Flächen geprüft. Gefunden und behoben: Aus-Spur der beiden Schalter (`bg-ak-rand` 1,4–1,5:1, `bg-ak-leise/40` 1,9–2,1:1 gegen die Fläche, Soll 3:1) und inaktive Symbole mit `text-ak-sehr-leise/70` (hell 2,66–2,97:1). Lehre: **Deckkraft-Suffixe auf Text- oder Zeichen-Tokens senken den Kontrast unter die gerechnete Zahl**; `/NN` bei `text-ak-…` und Spuren nur nach Rechnung.
- Offen bewusst: Finale-/Akzent-Chips der News (`/15`-Grund) halten hell nur auf Fläche und Grund (≥ 4,5:1), nicht auf `flaeche-2` (4,2:1); dort werden sie nicht genutzt.
- Nicht gerechnet beim Audit (14.12.2026): Farbsehschwäche-Abstand (ΔE) der Schalter-Aus-Spur; der Zustand trägt dort zusätzlich die Knopfposition und `aria-checked`. Beim nächsten Schalter-Umbau mit `--paar` nachholen.
