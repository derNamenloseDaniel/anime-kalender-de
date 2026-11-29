#!/usr/bin/env node
/**
 * Fund-Paket (Plan „weniger GitHub-Aktivität“, Schritt 6, 29.11.2026): packt den Fund eines Sammel-Laufs — die Dateien aus `tools/quellen-liste.sh`, die der Lauf
 * geändert hat, so wie `quellen_aufsetzen` sie in `FUND_DIR` ablegt (`files/…`, `geloescht.txt`) — in ein einziges `fund.tar.gz` mit `manifest.json`.
 * Nur Node-Bordmittel (Workflows rufen es ohne `npm ci`). Hochgeladen wird hier nichts; die Route `/stand` für R2 folgt in Schritt 2.
 *
 * Aufruf: node tools/fund-paket.mjs --fund <FUND_DIR> --ziel <Ordner> --lauf <Nr> --workflow <Name> --job <Name> --nachricht <Text> --basis <Sha> --zeit <ISO>
 *
 * Archiv: `manifest.json` zuerst, danach `files/<Pfad>` je Datei (sortiert, Zeitstempel 0, also bei gleichem Fund byte-gleich vor dem Gzip).
 * Manifest (`format: 1`): lauf, workflow, job, nachricht, basis, zeit, dateien [{pfad, sha256, bytes}], geloescht [Pfad].
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'

export const FORMAT = 1

const sha256 = (inhalt) => createHash('sha256').update(inhalt).digest('hex')

/** Alle Dateien unter `wurzel` als relative Pfade mit `/`, sortiert. */
export function dateienUnter(wurzel) {
  const aus = []
  const gehe = (rel) => {
    for (const e of readdirSync(join(wurzel, rel), { withFileTypes: true })) {
      const p = rel ? `${rel}/${e.name}` : e.name
      if (e.isDirectory()) gehe(p)
      else aus.push(p)
    }
  }
  if (existsSync(wurzel) && statSync(wurzel).isDirectory()) gehe('')
  return aus.sort()
}

/** Das Manifest aus Dateiinhalten; `dateien` = [{ pfad, inhalt: Buffer }]. Reine Funktion. */
export function manifestBauen({ dateien, geloescht, lauf, workflow, job, nachricht, basis, zeit }) {
  return {
    format: FORMAT,
    lauf: String(lauf),
    workflow,
    job,
    nachricht,
    basis,
    zeit,
    dateien: [...dateien]
      .sort((a, b) => (a.pfad < b.pfad ? -1 : a.pfad > b.pfad ? 1 : 0))
      .map((d) => ({ pfad: d.pfad, sha256: sha256(d.inhalt), bytes: d.inhalt.length })),
    geloescht: [...geloescht].sort(),
  }
}

function oktal(zahl, laenge) {
  return zahl.toString(8).padStart(laenge - 1, '0') + '\0'
}

/** Teilt einen Pfad für das ustar-Feld `prefix` (155) und `name` (100) an einem `/`. */
function ustarName(pfad) {
  if (Buffer.byteLength(pfad) <= 100) return { prefix: '', name: pfad }
  for (let i = pfad.indexOf('/'); i !== -1; i = pfad.indexOf('/', i + 1)) {
    const prefix = pfad.slice(0, i)
    const name = pfad.slice(i + 1)
    if (Buffer.byteLength(prefix) <= 155 && Buffer.byteLength(name) <= 100) return { prefix, name }
  }
  throw new Error(`Pfad zu lang für ustar: ${pfad}`)
}

function tarKopf(pfad, groesse) {
  const kopf = Buffer.alloc(512)
  const { prefix, name } = ustarName(pfad)
  kopf.write(name, 0, 'utf8')
  kopf.write(oktal(0o644, 8), 100, 'ascii')
  kopf.write(oktal(0, 8), 108, 'ascii')
  kopf.write(oktal(0, 8), 116, 'ascii')
  kopf.write(oktal(groesse, 12), 124, 'ascii')
  kopf.write(oktal(0, 12), 136, 'ascii')
  kopf.write('        ', 148, 'ascii')
  kopf.write('0', 156, 'ascii')
  kopf.write('ustar\0', 257, 'ascii')
  kopf.write('00', 263, 'ascii')
  kopf.write(prefix, 345, 'utf8')
  let summe = 0
  for (const b of kopf) summe += b
  kopf.write(`${summe.toString(8).padStart(6, '0')}\0 `, 148, 'ascii')
  return kopf
}

/** ustar-Archiv aus [{ pfad, inhalt: Buffer }] in der gegebenen Reihenfolge, ohne Kompression. */
export function tarBauen(eintraege) {
  const teile = []
  for (const { pfad, inhalt } of eintraege) {
    teile.push(tarKopf(pfad, inhalt.length), inhalt)
    const rest = inhalt.length % 512
    if (rest) teile.push(Buffer.alloc(512 - rest))
  }
  teile.push(Buffer.alloc(1024))
  return Buffer.concat(teile)
}

/** Liest `fundDir`, schreibt `<ziel>/fund.tar.gz` und gibt das Manifest zurück. */
export function paketSchreiben({ fundDir, ziel, ...kopf }) {
  if (!existsSync(fundDir)) throw new Error(`Fund-Ordner fehlt: ${fundDir}`)
  const pfade = dateienUnter(join(fundDir, 'files'))
  const dateien = pfade.map((pfad) => ({ pfad, inhalt: readFileSync(join(fundDir, 'files', pfad)) }))
  const gl = join(fundDir, 'geloescht.txt')
  const geloescht = existsSync(gl) ? readFileSync(gl, 'utf8').split('\n').filter(Boolean) : []
  const manifest = manifestBauen({ dateien, geloescht, ...kopf })
  const eintraege = [
    { pfad: 'manifest.json', inhalt: Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`) },
    ...dateien.map((d) => ({ pfad: `files/${d.pfad}`, inhalt: d.inhalt })),
  ]
  mkdirSync(ziel, { recursive: true })
  writeFileSync(join(ziel, 'fund.tar.gz'), gzipSync(tarBauen(eintraege)))
  return manifest
}

const PFLICHT = ['fund', 'ziel', 'lauf', 'workflow', 'job', 'nachricht', 'basis', 'zeit']

/** Argumente `--name wert` → Objekt; fehlende Pflichtangabe wirft. */
export function argumente(argv) {
  const a = {}
  for (let i = 0; i < argv.length; i += 2) a[argv[i].replace(/^--/, '')] = argv[i + 1]
  for (const n of PFLICHT) if (!a[n]) throw new Error(`--${n} fehlt`)
  return a
}

function main() {
  const a = argumente(process.argv.slice(2))
  const m = paketSchreiben({ fundDir: a.fund, ziel: a.ziel, lauf: a.lauf, workflow: a.workflow, job: a.job, nachricht: a.nachricht, basis: a.basis, zeit: a.zeit })
  console.log(`Fund-Paket: ${join(a.ziel, 'fund.tar.gz')} (${m.dateien.length} Datei(en), ${m.geloescht.length} gelöscht, Basis ${m.basis})`)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main()
  } catch (e) {
    console.error(`✖ fund-paket: ${e.message}`)
    process.exit(1)
  }
}
