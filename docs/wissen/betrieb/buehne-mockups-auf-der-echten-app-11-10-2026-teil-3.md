<!-- Fortsetzung von „Bühne: Mockups auf der echten App, 11.10.2026“ (Teil 3 von 8), Teil 1: buehne-mockups-auf-der-echten-app-11-10-2026.md -->
### Bühne, Schritt 4: Navigator und Skill (11.10.2026)

- **Navigator** liegt im Repo `ticket-board` (`navigator/`; `mockups/index.html` hier ist nur die hochgeladene, unversionierte Kopie): Palette (Design-Menü) entfernt, Bühnen-Links mit Zustand (`buehne/buehne.html#reihen-box?v=A&fall=86&geraet=375&thema=dunkel`) und Knopf „Bühne“ — ticket-board PR 15. Ein Bühnen-Mockup steht wie jedes andere als Epic im Board; Alte Mockups bleiben im Verlauf (`archiv/`).
- **Übersicht der Bühne** (`buehne.html#`) führt je Mockup Links je Variante und je Fall (Gerät und Thema „beide“); `tools/buehne-seite.mjs` liest die Mockup-Namen aus `data-mockup`, nicht mehr aus der Adresse.
- **Skill `mockups`** (`.claude/skills/mockups/SKILL.md`): Ablauf Ausschnitt → Fälle → Ersatz → Bilder → Messung → Hochladen → Board-Eintrag, dazu die Auftragsvorlage für Fable-Entwürfe.
- **Offen:** `check:panel` (`tools/panel-bild.mjs`, 244 Zeilen) und `check:ansichten` (`tools/ansicht-bild.mjs`, 299 Zeilen) laufen noch gegen `dist/` mit beliebigen Titeln, nicht über die Bühne. Umstellen hieße: Zellen der Bühne statt eigener Seite, Titel nur aus den acht Fällen — Schätzung 0,5 bis 1 Tag, Nutzen gering, solange die Prüfung beliebige Titel braucht.
