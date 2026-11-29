/**
 * Legt eine Datei (meist das Archiv von `public/data`) unter einem Namen in der Stand-Ablage des Workers ab.
 * Aufruf: `LAUF_TOKEN=… node tools/stand-ablegen.mjs <datei> <name>`; die Bau-SHA kommt aus `GITHUB_SHA`, falls gesetzt.
 */
import { readFileSync } from 'node:fs'
import { standAnfrage } from './stand-ablage.mjs'

const [datei, name] = process.argv.slice(2)
if (!datei || !name) {
  console.error('Aufruf: node tools/stand-ablegen.mjs <datei> <name>')
  process.exit(2)
}
try {
  const { adresse, kopf } = standAnfrage(name)
  const sha = /^[0-9a-f]{7,40}$/.test(process.env.GITHUB_SHA ?? '') ? { 'X-Stand-Sha': process.env.GITHUB_SHA } : {}
  const r = await fetch(adresse, {
    method: 'PUT',
    headers: { ...kopf, ...sha, 'content-type': 'application/octet-stream' },
    body: readFileSync(datei),
  })
  const text = await r.text()
  if (!r.ok) throw new Error(`PUT ${adresse}: ${r.status} ${text}`)
  console.log(text)
} catch (fehler) {
  console.error(fehler instanceof Error ? fehler.message : fehler)
  process.exit(1)
}
