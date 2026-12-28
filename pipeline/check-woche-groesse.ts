/** Einheitenfälle für `lib/woche-groesse.ts` an der erfundenen Woche aus `lib/wochen-kulisse.ts`. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { packeKachel } from '../shared/wochen-packen.ts'
import { bewerteWocheGroesse } from './lib/woche-groesse.ts'
import { wochenKulisse } from './lib/wochen-kulisse.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'woche-groesse-'))
const datei = (name: string, inhalt: string): string => {
  const pfad = join(wurzel, name)
  writeFileSync(pfad, inhalt)
  return pfad
}
const woche = (jeTag: number): string => datei(`w${jeTag}.json`, JSON.stringify(packeKachel(wochenKulisse(jeTag))))
try {
  const leicht = bewerteWocheGroesse(woche(2))
  assert.deepEqual([leicht.code, /^Startdatei der Woche (\d\.\d) bis \1 KB gzip je nach Wochentag, Grenze 10\.0 KB$/.test(leicht.text)], [0, true], leicht.text)
  const voll = bewerteWocheGroesse(woche(24))
  assert.equal(voll.code, 0, 'doppelt so voll wie die Woche vom 27.12.2026, und trotzdem grün')
  assert.match(voll.text, /^Startdatei der Woche [34]\.\d bis (9\.\d|10\.0) KB/, 'sonntags der kleinste, sonst nah an der Grenze')
  const riesig = bewerteWocheGroesse(woche(90))
  assert.equal(riesig.code, 0, 'ein einzelner Tag über der Grenze ist nicht rot')
  assert.match(riesig.text, /^⚠ WARNUNG Startdatei der Woche .*allein zu groß: 2026-12-21, 2026-12-22, 2026-12-23, /, 'aber er wird gemeldet, mit jedem Tag')
  assert.doesNotMatch(voll.text, /WARNUNG/)
  assert.match(bewerteWocheGroesse(woche(24), 100).text, /^Startdatei der Woche am 2026-12-21: \d+ Byte gzip, erlaubt 100$/, 'unter die Hülle allein passt nichts: rot statt still darüber')
  assert.equal(bewerteWocheGroesse(woche(24), 100).code, 1)
  for (const pfad of [join(wurzel, 'fehlt.json'), datei('leer.json', ''), datei('halb.json', '{"von":"2026-12-21"')]) {
    const r = bewerteWocheGroesse(pfad)
    assert.deepEqual([r.code, r.text], [1, `woche-kacheln.json nicht lesbar: ${pfad}`])
  }

  const skript = fileURLToPath(new URL('./check-woche-groesse-bestand.ts', import.meta.url))
  const lauf = (pfad: string) => spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), skript, pfad], { encoding: 'utf8', windowsHide: true, timeout: 60_000 })
  const gut = lauf(woche(24))
  assert.equal(gut.status, 0, 'Prozess meldet Exit 0 bei einer vollen Woche')
  assert.match(gut.stdout, /^check-woche-groesse-bestand: ok – Startdatei der Woche .*\nVERSTÖSSE: 0$/m)
  const warnt = lauf(woche(90))
  assert.equal(warnt.status, 0, 'Prozess: Warnung ist Exit 0')
  assert.match(warnt.stdout, /^ {2}⚠ WARNUNG Startdatei der Woche/m, 'Prozess: Zeile mit ⚠ WARNUNG für commit-data.sh')
  const fehlt = lauf(join(wurzel, 'fehlt.json'))
  assert.equal(fehlt.status, 1, 'Prozess: fehlende Datei ist rot')
  assert.match(fehlt.stderr, /nicht lesbar/)
  console.log('check-woche-groesse: ok (leichte, volle und übervolle Woche, zu kleine Grenze, unlesbar, Prozess gut/Warnung/fehlt)')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
