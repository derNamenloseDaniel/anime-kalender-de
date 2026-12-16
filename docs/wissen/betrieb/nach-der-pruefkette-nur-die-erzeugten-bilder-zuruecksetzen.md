## Nach der Prüfkette nur die erzeugten Bilder zurücksetzen, nicht ganz `docs/` (19.09.2026)

`check:vor-commit` schreibt keine Bilder; `check:panel` und `check:ansichten` schreiben seit 12.10.2026 nur mit `--docs` (`panel:bilder`, `ansichten:bilder`) nach `docs/*.png`, sonst in den Temp-Ordner. Andere Prüfwerkzeuge (`check:news`, `check:kasten` …) schreiben weiterhin nach `docs/`. Wer danach `git checkout -- docs` und `git clean -fq docs/` fährt, verwirft auch, was gerade von Hand in `docs/wissen/` ergänzt wurde oder als neue Datei unter `docs/` liegt — am 19.09.2026 zweimal passiert (ein Abschnitt in `quellen.md`, beinahe die Kandidatenliste). Zurückgesetzt wird nur `git checkout -- "docs/*.png"` und `git clean -fq docs/ -e wissen -e "*.md"`; Wissens-Einträge werden **vor** der Prüfkette committet.

### „Live" heißt: Deploy grün und im ausgelieferten Bundle nachgesehen (19.09.2026)

Nach einem Push auf `web/src` habe ich „live" gemeldet — der Deploy lief noch, Daniel sah die alte Fassung und fragte, wo das neue Etikett sei. Ein Push ist kein Deploy. Vor „live": `gh run watch` auf „Deploy auf GitHub Pages" für genau diesen Commit, dann das Bundle holen (`curl -s https://anime-kalender.de/ | grep -oE 'assets/index-[A-Za-z0-9_-]+\.js'`) und darin nach einem neuen Text suchen. Bei Daten-Änderungen genügt der grüne Bau plus Deploy.

### Teilen-Seiten gibt es für Termine (`/r/`) und für Titel (`/t/`) (19.09.2026)

Der Link-Knopf im Detail-Panel teilte `/r/<Titel-Slug>/` — eine Seite, die es für keinen Titel gab, denn unter `/r/` liegen nur Termine. Und ein offener Titel schrieb keinen Pfad in die Adressleiste, geteilt wurde `/#/woche?t=…` mit Startseiten-Vorschau (Hash erreicht keinen Crawler). Seitdem: `build-share-pages.ts` legt je Titel aus `titles.json` `dist/t/<slug>/index.html` an (2.774 Seiten, 26 MB in `dist`, nichts im Repo), Vorschaubild ist das AniList-Banner (große Karte), sonst das Cover (kleine Karte); eigene Bilder wären ~170 MB im Repo. Das Panel setzt den Pfad selbst (`syncSharePath`), weil nur es den Titel sicher hat. `404.html` leitet `/r|t/<…>-<id>/` auf `#/woche?t=<id>` um — für die toten Links, die schon geteilt wurden, und für Titel ohne Synchro (keine eigene Seite).

### `git commit -am` nimmt keine neuen Dateien mit (19.09.2026)

`web/src/lib/tv-angabe.ts` war neu, der Commit lief mit `-am` — importiert, aber nicht eingecheckt. Lokal grün (die Datei lag ja da), in der CI hätte der Bau am Import gescheitert; Deploy wurde vom Nachreich-Commit abgelöst, der schon angestoßene Bestandsbau musste abgebrochen werden. Griff: Vor jedem `-am` die `??`-Zeilen in `git status --short` ansehen — steht dort eine neue Datei, gehört sie mit `git add` dazu.

### Woher kommt ein Verweis? — `tools/streams-verfolgen.mjs`

`check:handbelege` meldet einen Weg, der laut Beleg gar nicht mehr da sein dürfte, und der Bau hat
über ein Dutzend Stellen, die `title.streams` anfassen. Statt die Ursache zu erraten, schreibt
`node tools/streams-verfolgen.mjs <AniList-Id> [Plattform]` jede Änderung an den Streams dieses
Titels mit Zeile in `build.ts` mit. Er baut lokal (mit altem Cache bricht der Bau am Ende ab, das
Protokoll entsteht vorher), setzt danach die Erzeugnisse zurück und verweigert den Start, wenn in
`public/data`, `data` oder `daniel-zum-abarbeiten` uncommittete Arbeit liegt.

Belegt am 21.09.2026 an Golden Wind: drei Vermutungen falsch, das Protokoll zeigte beim ersten
Lauf, dass eine Prime-Suche erst nach dem Belegfilter in die ausgetragene Adresse umgesetzt wurde
(`prime.url = echt`). Dieselbe Klasse Fehler wie am 26.08. und 17.09.2026: **Jede Zuweisung einer
Adresse fragt den Beleg zu genau dieser Adresse** — nicht nur der Hauptfilter.

### Wer einen Oberflächentext umbenennt, sucht ihn in `tools/` (21.09.2026)

Commit 077c99ed (19.09.2026) benannte „TV-Sendungen zeigen" in „TV-Ausstrahlungen anzeigen" um;
`tools/tv-schalter-pruefen.mjs` wartete weiter auf den alten Text. „Aussehen prüfen" war danach
**zwei Tage lang bei jedem Push rot** (19.09. 14:55 bis 21.09.) — rund zwanzig Fehlermails, und
keine Wachphase hat hingesehen. Die Playwright-Prüfungen suchen Knöpfe über ihren **Text**. Vor dem
Commit einer geänderten i18n-Zeile deshalb: `grep -rn "<alter Text>" tools/ pipeline/check-*`.
