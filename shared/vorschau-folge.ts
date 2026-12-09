/**
 * **Eine Vorschaufolge ist kein Angebot im Stream** (Daniel, 09.12.2026, Banana Fish: „preview folgen (die folge 1 auf akibapass)
 * sollen nicht zählen als bereits im stream“). Ein Weg mit `nurFolge` führt zu genau einer Folge; er bleibt als Weg sichtbar,
 * macht den Titel aber weder im Kasten noch im Filter „verfügbar“ zu „schon im Stream“.
 */
export const istVorschauFolge = (w: { nurFolge?: number }): boolean => w.nurFolge != null
