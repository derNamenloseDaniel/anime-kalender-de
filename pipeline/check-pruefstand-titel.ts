/**
 * Zusicherungen zu `tools/pruefstand-titel.mjs`: zwei Prime-Seiten mit gleichem Titel („Call of the Night“, 05.12.2026)
 * sind in der Prüfliste unterscheidbar; einzelne Titel bleiben unverändert. Läuft in `check:logic`.
 */
import { unterscheideGleicheTitel } from '../tools/pruefstand-titel.mjs'

let fehler = 0
function pruefe(text: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) {
    fehler++
    console.error(`FEHLER ${text}:\n  ist  ${JSON.stringify(ist)}\n  soll ${JSON.stringify(soll)}`)
  }
}

const kennung = (u: string) => /\/detail\/([A-Z0-9]{10,32})/.exec(u)?.[1]
const z = (k: string, titel: string | null) => ({ url: `https://www.amazon.de/gp/video/detail/${k}`, titel })

pruefe(
  'gleicher Titel: Ende der Kennung angehängt, einzelner Titel unverändert',
  unterscheideGleicheTitel([z('0HGZCX1WR9YH6FJX0HXEO8182Y', 'Call of the Night'), z('B0B6FVJXST', 'Call of the Night'), z('B0AAAAAAAA', 'Bleach')], kennung).map((x) => x.titel),
  ['Call of the Night · …O8182Y', 'Call of the Night · …FVJXST', 'Bleach'],
)
pruefe('ohne Kennung bleibt der Titel', unterscheideGleicheTitel([{ url: 'x', titel: 'A' }, { url: 'y', titel: 'A' }], kennung).map((x) => x.titel), ['A', 'A'])
pruefe('ohne Titel (Suchadresse) unberührt', unterscheideGleicheTitel([z('B0AAAAAAAA', null), z('B0BBBBBBBB', null)], kennung).map((x) => x.titel), [null, null])

if (fehler) process.exit(1)
console.log('check-pruefstand-titel: ok')
