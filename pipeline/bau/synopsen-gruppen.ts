import { existsSync, readdirSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { synopsenDatei } from '../../shared/synopsis-gruppe.ts'
import { log, ROOT, writeJson } from '../lib/util.ts'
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

  Anime und Cartoons haben eigene Dateien (`synopsenDatei`) und entstehen in
  zwei Schritten; jeder räumt nur die alten Dateien seiner Sorte weg.
*/
export function schreibeSynopsenGruppen(synopses: Record<number, SynopsisEintrag>, sorte: 'anime' | 'cartoons' = 'anime'): void {
  const gruppen = new Map<string, Record<number, SynopsisEintrag>>()
  for (const [id, wert] of Object.entries(synopses)) {
    const gruppe = synopsenDatei(Number(id))!
    const eintrag = gruppen.get(gruppe) ?? {}
    eintrag[Number(id)] = wert
    gruppen.set(gruppe, eintrag)
  }
  const ordner = resolve(ROOT, OUT, 'synopses')
  const alte = existsSync(ordner) ? readdirSync(ordner).filter((d) => d.startsWith('c') === (sorte === 'cartoons')) : []
  for (const datei of alte) rmSync(resolve(ordner, datei))
  for (const [gruppe, inhalt] of gruppen) writeJson(`${OUT}/synopses/${gruppe}.json`, inhalt)
  log(`Synopsen (${sorte}) in ${gruppen.size} Gruppen geschrieben, ${Object.keys(synopses).length} Einträge`)
}
