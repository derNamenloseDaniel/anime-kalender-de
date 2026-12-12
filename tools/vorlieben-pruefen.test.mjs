/**
 * Test von `tools/vorlieben-pruefen.mts` (`npm run check:vorlieben`): Das Werkzeug ist selbst eine Zusicherung („Schnellfilter sind Vorlieben im Browser, keine
 * Adress-Parameter“) und endet mit Exit 0 oder 1. Der Test fährt es erstens als Kind gegen den echten Code von `web/src/lib/router.ts` und `vorlieben.ts` und erwartet
 * Exit 0, neun bestandene Zusicherungen und keine gerissene. Zweitens fährt er eine Kopie in einer Wegwerf-Wurzel gegen Attrappen der beiden Module, deren
 * `vorliebenNachfuehren` nichts speichert: das Werkzeug muss dann Exit 1 melden und genau die drei Zusicherungen reißen, die ein Speichern voraussetzen
 * (Disc-Ausblenden, Schnellfilter der Datenbank, Kostenlos nach Push-Link). Kein Browser, kein Netz.
 * Aufruf: node tools/vorlieben-pruefen.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const TSX = import.meta.resolve('tsx')
const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}
const lauf = (skript, cwd) => spawnSync(process.execPath, ['--import', TSX, skript], { cwd, encoding: 'utf8', timeout: 120000, windowsHide: true })
const zaehle = (text, zeichen) => text.split('\n').filter((z) => z.startsWith(zeichen)).length

// ---- 1. echter Code ----
const echt = lauf(join(hier, 'vorlieben-pruefen.mts'), join(hier, '..'))
pruefe('echter Code: Exit 0', echt.status === 0, [echt.status, echt.stderr, echt.stdout])
pruefe('echter Code: neun Zusicherungen bestanden, keine gerissen', zaehle(echt.stdout, '✓ ') === 9 && zaehle(echt.stdout, '✗ ') === 0, echt.stdout)
pruefe('echter Code: Schlusszeile „alles ok“', echt.stdout.trim().split('\n').pop() === 'alles ok', echt.stdout)

// ---- 2. Attrappe, die nichts speichert ----
const wurzel = mkdtempSync(join(tmpdir(), 'vorlieben-pruefen-'))
try {
  mkdirSync(join(wurzel, 'tools'))
  mkdirSync(join(wurzel, 'web/src/lib'), { recursive: true })
  copyFileSync(join(hier, 'vorlieben-pruefen.mts'), join(wurzel, 'tools/vorlieben-pruefen.mts'))
  writeFileSync(
    join(wurzel, 'web/src/lib/router.ts'),
    `const standard = (hash: string) => ({ view: 'woche', filters: { favoritesOnly: hash.includes('fav=1'), kostenlosOnly: false, availableOnly: false, excluded: { releaseTypes: [] as string[] } } })
export const parseHash = (hash: string) => standard(hash)
export const buildHash = (_zustand: unknown) => '#/woche'
`,
  )
  writeFileSync(join(wurzel, 'web/src/lib/vorlieben.ts'), 'export const vorliebenNachfuehren = (_ansicht: string, _alt: unknown, _neu: unknown) => undefined\n')
  const kaputt = lauf(join(wurzel, 'tools/vorlieben-pruefen.mts'), wurzel)
  pruefe('Attrappe ohne Speichern: Exit 1', kaputt.status === 1, [kaputt.status, kaputt.stderr])
  pruefe('Attrappe: genau drei Zusicherungen gerissen, sechs bestanden', zaehle(kaputt.stdout, '✗ ') === 3 && zaehle(kaputt.stdout, '✓ ') === 6, kaputt.stdout)
  const gerissen = kaputt.stdout.split('\n').filter((z) => z.startsWith('✗ '))
  pruefe('Attrappe: gerissen sind Disc-Ausblenden, Schnellfilter der Datenbank und Kostenlos nach Push-Link', gerissen.length === 3 && gerissen[0].includes('Disc-Ausblenden bleibt nach dem Neuladen') && gerissen[1].includes('alle Schnellfilter der Datenbank bleiben') && gerissen[2].includes('Kostenlos schon'), gerissen)
  pruefe('Attrappe: Schlusszeile nennt „3 Fehler“', kaputt.stdout.trim().split('\n').pop() === '3 Fehler', kaputt.stdout)

  // Zweite Attrappe: schreibt in den Speicher, den die Prüfung am Ende sperrt — die Zusicherung „gesperrter Speicher wirft nicht“ muss reißen.
  writeFileSync(join(wurzel, 'web/src/lib/vorlieben.ts'), "export const vorliebenNachfuehren = (_ansicht: string, _alt: unknown, _neu: unknown) => { localStorage.setItem('vorlieben', '1') }\n")
  const wirft = lauf(join(wurzel, 'tools/vorlieben-pruefen.mts'), wurzel)
  const gerissenZwei = wirft.stdout.split('\n').filter((z) => z.startsWith('✗ '))
  pruefe('Attrappe, die in den gesperrten Speicher schreibt: Exit 1, vier Zusicherungen gerissen, die letzte ist „gesperrter Speicher wirft nicht“', wirft.status === 1 && gerissenZwei.length === 4 && gerissenZwei[3].includes('gesperrter Speicher wirft nicht'), [wirft.status, wirft.stdout, wirft.stderr])
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`${fehler.length} Prüfung(en) gerissen.`)
  process.exit(1)
}
console.log('vorlieben-pruefen: ok')
