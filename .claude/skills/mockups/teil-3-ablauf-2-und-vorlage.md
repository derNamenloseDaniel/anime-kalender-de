# Mockups auf der Bühne (Konzept freigegeben von Daniel, 11.10.2026) — Ablauf (Fortsetzung), Nach dem Bau, Auftragsvorlage, Desktop-Rahmen

Teil 3 von 3 des Skills `mockups`; Einstieg: [SKILL.md](SKILL.md).

**Vorgabe ist der Freigabe-Commit, nicht die aktuelle Datei (Lehre 270, 24.11.2026):** Ein Bau-PR kann die Mockup-Datei schon umgeschrieben haben (PR 4896 verlegte die F157-Reiter und schrieb das Mockup mit). Vor jeder Aussage „das Mockup zeigt X“ `git log --follow` der Mockup-Datei lesen und den Commit der Freigabe ansehen (bzw. das Bild im Navigator); den Mockup-Teil eines freigegebenen Entwurfs ändert nur Daniel.

## Nach dem Bau

Der Mockup-PR wird vor dem Bau-PR gemergt (er hält die Entscheidung fest). Der Bau folgt dem Bild dieses Commits; ein Bau-PR leert höchstens `ersatz` auf `{}`, `titel` und `notiz` ändert nur Daniel (Wächter `tools/mockup-freigabe-pflicht.mjs`, Zeile „Mockup-Änderung freigegeben: <Zitat>“; Anlass PR 4896, 24.11.2026). Nachbau-Teile (`web/buehne/mockups/*-teile.tsx`), die nach dem Bau nur noch die echte Komponente nachbilden, werden im Bau-PR oder direkt danach gelöscht. Desktop-Standardgerät der Bühne ist „Desktop 512“ (512 px breit, `web/buehne/geraete.ts`).

## Auftragsvorlage für Fable-Entwürfe (Fable entwirft, Sonnet setzt um)

Ein Entwurfsauftrag nennt, was Fable nicht erraten kann, und verlangt als Ergebnis eine Bühnen-Datei, keinen HTML-Text. Auch eine neue Ansicht ohne Gegenstück in der App entsteht auf der Bühne (Ausschnitt `entwurf`, unten). Die frühere HTML-Ausnahme (Empfehlungen R3/R4, 19.10.2026) gilt seit 20.10.2026 nicht mehr (Daniel):

**Neue Ansichten ohne Gegenstück (Ausschnitt `entwurf`, seit 20.10.2026):** statt eigenständigem HTML eine Bühnen-Datei mit `Variante.entwurf` (Vorbild `mockups/empfehlung-reise.tsx`, Nutzerzustand über die Fälle `nutzer-neu`/`nutzer-aktiv`). Der Entwurf trennt Laden und Darstellung (`…Ansicht({ fall, data })` ohne Hook), damit der Render-Testrahmen `tools/buehne-entwurf-render.test.ts` ihn per `renderToString` prüft (Anzahl und Reihenfolge der Einträge, Kennzeichen wie ★, fehlende Einträge, Zuordnung Variante → Entwurf); jeder neue Entwurf bekommt dort seine Fälle.


```
Ziel: <ein Satz, welches Problem des Besuchers gelöst wird>
Ausschnitt: <detailpanel | filter | kachel | ganz | design | entwurf>
Fälle: <Schlüssel aus faelle.json, immer ein schwieriger dabei>
Varianten: <2–3, je eine Zeile Idee>; Vorher = echtes Bauteil
Ergebnis: web/buehne/mockups/<name>.tsx nach Vorbild mockups/reihen-box.tsx (+ eine .css, falls nötig); echte Bauteile, nur das Neue ersetzen; keine eigenen Schalter
Messlatte: Tippziele ≥ 44 px, Kontrast AA (npm run buehne:messen), kein Netz, Funktionen ≤ 80 / Dateien ≤ 800 Zeilen
Vorgehen: bauen mit npm run buehne:bauen, Bilder mit npm run buehne:bilder ansehen (hell und dunkel, Handy und Desktop), erst dann melden
Bericht: ≤ 10 Zeilen, Link-Form wie in Schritt 5
```

Beispiel: „Ziel: Beim Panel soll man auf einen Blick sehen, in welcher Staffel man ist. Ausschnitt: detailpanel. Fälle: tokyo-revengers, attack-on-titan, 86. Varianten: A Staffelzeile mit Sprung unter dem Titel, B Karte unter dem Kasten. Ergebnis: `web/buehne/mockups/reihen-box.tsx`. …"

## Desktop-Rahmen nie unter Gerätehöhe

Desktop-Rahmen der Bühne bekommen eine Mindesthöhe von der Gerätehöhe (`.zelle.desktop` in `web/buehne/rahmen.css`, bei „beide" mit Zoom ½ also 400 px); die Seite scrollt dann (Daniel, 22.11.2026: „Desktop-Mockups mit min-height versehen, die sind viel zu klein"). `tools/buehne-fenster-pruefen.mjs` meldet eine kleinere Desktop-Zelle rot.
