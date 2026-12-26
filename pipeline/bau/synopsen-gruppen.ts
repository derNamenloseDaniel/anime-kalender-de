import { SYNOPSIS_GROUPS } from '../../shared/types.ts'
import { clearDir, log, writeJson } from '../lib/util.ts'
import type { SynopsisEintrag } from './13-1-anreichern.ts'
import { OUT } from './grundlagen.ts'

/*
  Synopsen in Gruppen statt in einer Datei.

  Vorher lag alles in `synopses.json`: 3,8 MB, die beim ersten Öffnen eines
  Detail-Panels über die Leitung gingen — für **eine** Beschreibung wurden
  2.753 geladen. Bei 32 Gruppen sind es rund 120 KB, und die Gruppe deckt
  beim Durchklickeln oft gleich mehrere weitere Titel mit ab.

  Die Gruppe ergibt sich aus der AniList-ID, nicht aus einer laufenden
  Nummer: So bleibt sie über Datenläufe hinweg dieselbe, und ein gecachter
  Abruf verfällt nicht, nur weil ein Titel dazukam.
*/
export function schreibeSynopsenGruppen(synopses: Record<number, SynopsisEintrag>): void {
  const gruppen = new Map<number, Record<number, SynopsisEintrag>>()
  for (const [id, wert] of Object.entries(synopses)) {
    const gruppe = Number(id) % SYNOPSIS_GROUPS
    const eintrag = gruppen.get(gruppe) ?? {}
    eintrag[Number(id)] = wert
    gruppen.set(gruppe, eintrag)
  }
  clearDir(`${OUT}/synopses`)
  for (const [gruppe, inhalt] of gruppen) writeJson(`${OUT}/synopses/${gruppe}.json`, inhalt)
  log(`Synopsen in ${gruppen.size} Gruppen geschrieben (vorher eine Datei mit ${Object.keys(synopses).length} Einträgen)`)
}
