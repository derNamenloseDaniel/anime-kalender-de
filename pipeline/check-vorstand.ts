/**
 * Zusicherungen zu `pipeline/lib/vorstand.ts` an einer Kulisse (`AK_ROOT`, Temp-Ordner — nie der echte Bestand): vorhandene Datei
 * kommt geparst zurück (Liste wie Objekt), fehlende Datei ist `[]`. Läuft in `check:logic`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const kulisse = mkdtempSync(join(tmpdir(), 'vorstand-'))
process.env.AK_ROOT = kulisse
mkdirSync(join(kulisse, 'public/data'), { recursive: true })

let fehler = 0
function pruefe(text: string, ist: unknown, soll: unknown) {
  const a = JSON.stringify(ist)
  const b = JSON.stringify(soll)
  if (a !== b) {
    fehler++
    console.error(`FEHLER ${text}:\n  ist  ${a}\n  soll ${b}`)
  }
}

try {
  const { ladeVorstand } = await import('./lib/vorstand.ts')
  writeFileSync(join(kulisse, 'public/data/titles.json'), JSON.stringify([{ id: 1 }, { id: 2 }]))
  writeFileSync(join(kulisse, 'public/data/andere.json'), JSON.stringify({ '7': { id: 7 } }))
  pruefe('Liste', ladeVorstand('public/data/titles.json'), [{ id: 1 }, { id: 2 }])
  pruefe('Objekt nach Kennung', ladeVorstand('public/data/andere.json'), { '7': { id: 7 } })
  pruefe('fehlende Datei: leere Liste', ladeVorstand('public/data/gibt-es-nicht.json'), [])
  const { ladeVorstandVerzeichnis } = await import('./lib/vorstand.ts')
  const voices = join(kulisse, 'public/data/voices')
  pruefe('fehlender Ordner: keine Dateien', ladeVorstandVerzeichnis(voices), [])
  mkdirSync(voices)
  writeFileSync(join(voices, '5.json'), '{"titleId":5}')
  writeFileSync(join(voices, '9.json'), '{"titleId":9}')
  writeFileSync(join(voices, 'notiz.txt'), 'kein Json')
  const dateien = ladeVorstandVerzeichnis(voices)
  pruefe('Ordner: nur .json, Namen', dateien.map((d) => d.name).sort(), ['5.json', '9.json'])
  pruefe('Ordner: Text der Datei', dateien.find((d) => d.name === '9.json')?.text(), '{"titleId":9}')
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
if (fehler) process.exit(1)
console.log('✓ vorstand: 6 Zusicherungen')
