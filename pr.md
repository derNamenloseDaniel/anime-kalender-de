<!-- titel: Reihenliste: Teile mit deutscher Synchro zuerst -->
Basis: zug

In jeder Gruppe der Reihenliste außer Hauptserie und Neuverfilmung (eigene Serien, Filme, Specials) stehen Teile mit deutscher Synchro (`ohneSynchro` fehlt) vor denen ohne; innerhalb jedes Blocks bleibt die Ordnung (künftig, dann Jahr). Die Übersicht großer Reihen nutzt dieselben `o.gruppen`, die Sortierung gilt dort also mit.

Geänderte Dateien:
- `web/src/components/detail/reihen-gruppen.ts`: neue Funktion `synchroZuerst`, in `reihenGruppen` für drei Gruppen eingesetzt
- `tools/reihen-synchro-zuerst.test.ts`: Test auf der echten Gundam-Reihe (Gruppe Specials: 26 Titel); gegen origin/zug rot, nachher grün
- `data/patchnotes/reihe-zeigt-teile-mit-synchro-zuerst.yaml`: Patch Note
