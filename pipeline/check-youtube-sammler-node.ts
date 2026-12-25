/**
 * Zusicherung: **Der YouTube-Sammler lädt unter reinem `node`** (Auflage Prüfer 6981). Der Wochenlauf fährt `node pipeline/check-youtube.mjs`
 * (package.json data:youtube:titel), nicht tsx; der Sammler importiert seit N-417 `youtube-kandidaten.ts` und `hand-youtube.ts` samt Kette
 * (curated, verweise-von-hand, dub-confirmed, kanal-titel …). Dieser Test fährt den Sammler als Kindprozess `node` gegen eine Kulisse
 * (`AK_ROOT`, Wegwerf-Ordner): leere titles.json, ein Handweg mit Befund (kein Kandidat) und einer ohne Befund (Kandidat; sein Abruf
 * scheitert an einem vorgeschalteten fetch, der sofort wirft: kein Netz). Erwartet: Exit 0, die Zeile „1/1“ des Handwegs (er kam aus
 * `handYoutubeWege` durch `youtubeKandidaten`), „0 Verweise geprüft“, der Bestand bleibt unverändert.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const kulisse = mkdtempSync(join(tmpdir(), 'youtube-sammler-node-'))
const fehler: string[] = []
let pruefungen = 0
const erwarte = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}
const mit = 'https://www.youtube.com/watch?v=handbefund01'
const ohne = 'https://www.youtube.com/watch?v=handohne001'
const KEIN_NETZ = 'data:text/javascript,globalThis.fetch=()=>Promise.reject(new Error("kein Netz"))'

try {
  mkdirSync(join(kulisse, 'public', 'data'), { recursive: true })
  mkdirSync(join(kulisse, 'data'), { recursive: true })
  writeFileSync(join(kulisse, 'public', 'data', 'titles.json'), '[]\n')
  writeFileSync(
    join(kulisse, 'data', 'watch-links.yaml'),
    [
      '- anilistId: 22',
      '  title: Hand mit Befund',
      '  streams:',
      '    - platform: youtube',
      `      url: ${mit}`,
      '- anilistId: 21',
      '  title: Hand ohne Befund',
      '  streams:',
      '    - platform: youtube',
      `      url: ${ohne}`,
      '',
    ].join('\n'),
  )
  const bestand = JSON.stringify({ [mit]: { lebt: true, kanal: 'X' } }, null, 1) + '\n'
  writeFileSync(join(kulisse, 'data', 'youtube-befunde.json'), bestand)

  // Reines node: kein tsx, keine Lade-Optionen für .ts (Typen entfernt Node selbst).
  const r = spawnSync(process.execPath, ['--import', KEIN_NETZ, join(process.cwd(), 'pipeline', 'check-youtube.mjs'), '--pause', '0', '--abrufen'], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 60000,
    env: { ...process.env, AK_ROOT: kulisse },
  })
  const aus = `${r.stdout}${r.stderr}`
  erwarte(`node check-youtube.mjs endet mit Exit 0 (Ausgabe: ${aus.slice(0, 300)})`, r.status, 0)
  erwarte('Der Handweg ohne Befund ist der einzige Kandidat (Zeile 1/1, Abruf scheitert am Netz)', /^ {2}1\/1 .* — kein Netz$/m.test(r.stdout), true)
  erwarte('Ausgabe meldet 0 geprüfte Verweise (Abruf scheiterte)', /^0 Verweise geprüft/m.test(r.stdout), true)
  erwarte('Bestand der Kulisse bleibt unverändert', readFileSync(join(kulisse, 'data', 'youtube-befunde.json'), 'utf8'), bestand)
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
if (fehler.length) {
  console.error(`FEHL check-youtube-sammler-node:\n  ${fehler.join('\n  ')}`)
  process.exit(1)
}
console.log(`check-youtube-sammler-node: ${pruefungen} Prüfungen ok.`)
