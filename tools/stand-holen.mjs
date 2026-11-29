/**
 * Holt eine Datei aus der Stand-Ablage des Workers und schreibt sie nach <ziel>; gibt die Marke (Bau-SHA, Zeit) aus.
 * Aufruf: `LAUF_TOKEN=… node tools/stand-holen.mjs <name> <ziel>`
 */
import { writeFileSync } from 'node:fs'
import { standAnfrage } from './stand-ablage.mjs'

const [name, ziel] = process.argv.slice(2)
if (!name || !ziel) {
  console.error('Aufruf: node tools/stand-holen.mjs <name> <ziel>')
  process.exit(2)
}
try {
  const { adresse, kopf } = standAnfrage(name)
  const r = await fetch(adresse, { headers: kopf })
  if (!r.ok) throw new Error(`GET ${adresse}: ${r.status} ${await r.text()}`)
  writeFileSync(ziel, Buffer.from(await r.arrayBuffer()))
  console.log(`Marke: sha=${r.headers.get('X-Stand-Sha') || '-'} zeit=${r.headers.get('X-Stand-Zeit') || '-'}`)
} catch (fehler) {
  console.error(fehler instanceof Error ? fehler.message : fehler)
  process.exit(1)
}
