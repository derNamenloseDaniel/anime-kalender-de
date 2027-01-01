import { gzipSync } from 'node:zlib'
import { duenneAus, pruefeDuenneListe } from '../../shared/titel-rest.ts'
import type { Title } from '../../shared/types.ts'
import { brichAbBeiWiderspruch } from './bau-widerspruch.ts'
import { log, writeJson } from './util.ts'

const kb = (liste: unknown): string => (gzipSync(JSON.stringify(liste)).length / 1024).toFixed(0)

/** Schreibt jede Liste mit dünnen Zeilen für die Titel des Kerns (`shared/titel-rest.ts`). Erst alle prüfen, dann schreiben: Ein Widerspruch lässt keine Datei halb. */
export function schreibeDuenneListen(ordner: string, listen: readonly (readonly [name: string, voll: Title[]])[], kern: Title[]): void {
  const duenne = listen.map(([name, voll]) => {
    const liste = duenneAus(voll, kern)
    brichAbBeiWiderspruch(pruefeDuenneListe(liste, voll, kern), `Widerspruch/Widersprüche in ${name}.json — Bau abgebrochen.`)
    return { name, voll, liste }
  })
  for (const { name, voll, liste } of duenne) {
    writeJson(`${ordner}/${name}.json`, liste)
    log(`${name}.json: ${voll.length} Titel, ${kb(liste)} KB gzip statt ${kb(voll)} KB mit den Titeln des Kerns`)
  }
}
