/**
 * Verdrahtung der Abrufliste (PR 6186): `pipeline/fetch.ts` läuft als echter Prozess gegen eine Wegwerf-Wurzel (`AK_ROOT`) mit Netz-Attrappe.
 * `data/ankuendigungen.yaml` nennt zwei neue Kennungen (900101, 900102), zwei schon gecachte (900103, 900104), eine, die auch kuratiert ist (900105),
 * und einen Eintrag ohne Kennung, dazu zwei Handwege (900107 mit, 900108 ohne aniSearch-Eintrag); die Attrappe zählt, welche Kennungen AniList wirklich gefragt werden. Kein Netz. Aufruf: `check:logic`.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ohneGeheimnisse } from '../tools/bau-umgebung.mjs'

const wurzel = mkdtempSync(join(tmpdir(), 'ak-anilist-ankuendigungen-'))
mkdirSync(join(wurzel, 'data', 'cache'), { recursive: true })
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
for (const y of ['kino-ankuendigungen.yaml', 'anisearch-ids-hand.yaml']) writeFileSync(join(wurzel, 'data', y), '[]') // der Lauf liest sie beim Auflösen der Handwege
writeFileSync(join(wurzel, 'data', 'anisearch-ids-hand.yaml'), '900107: 4711\n900108: 4712\n') // Handweg: nur 900107 hat einen aniSearch-Eintrag, also nur er kommt in die Abrufliste
writeFileSync(join(wurzel, 'data', 'anisearch-eintraege.json'), JSON.stringify({ 4711: {} }))
const eintrag = (zeilen: string): string => `  - platform: crunchyroll\n    omuAb: 2026-10-07\n    synchro: offen\n    stand: 2026-09-15\n${zeilen}`
writeFileSync(
  join(wurzel, 'data', 'ankuendigungen.yaml'),
  `eintraege:\n${[900101, 900102, 900103, 900104, 900105].map((id) => eintrag(`    anilistId: ${id}\n`)).join('')}${eintrag('    titel: ohne Kennung\n')}`,
)
writeFileSync(join(wurzel, 'data', 'curated', 'kulisse.yaml'), '- { slug: kulisse-900105, anilistId: 900105 }\n- { slug: kulisse-900106, anilistId: 900106 }\n')
const protokoll = join(wurzel, 'abgefragt.json')
const attrappe = join(wurzel, 'attrappe.mjs')
writeFileSync(attrappe, `
import { appendFileSync } from 'node:fs'
const antwort = (daten, status = 200) => new Response(JSON.stringify(daten), { status, headers: { 'content-type': 'application/json', 'x-ratelimit-remaining': '90' } })
globalThis.fetch = async (url, init = {}) => {
  const adresse = String(url)
  if (adresse.includes('MyDubList')) return antwort({ dubbed: [] })
  if (adresse.includes('graphql.anilist.co')) {
    const { variables } = JSON.parse(init.body)
    if (variables.id) {
      appendFileSync(${JSON.stringify(protokoll)}, JSON.stringify(variables.id) + '\\n')
      return antwort({ data: { Media: { id: variables.id, status: 'FINISHED', countryOfOrigin: 'JP', stats: { scoreDistribution: [] }, averageScore: 71, meanScore: 71, studios: { nodes: [{ name: 'Neu', isAnimationStudio: true }] }, title: {} } } })
    }
    return antwort({ data: { Page: { media: [] } } })
  }
  return antwort({}, 404)
}
`)

const mitStudio = { nodes: [{ name: 'Alt', isAnimationStudio: true }] }
const gecacht = (id: number) => ({ id, status: 'FINISHED', countryOfOrigin: 'JP', stats: { scoreDistribution: [] }, averageScore: 60, meanScore: 60, studios: mitStudio, abgerufen: '2099-01-01' })
writeFileSync(join(wurzel, 'data', 'cache', 'anilist-by-id.json'), JSON.stringify({ 900103: gecacht(900103), 900104: gecacht(900104), 900105: gecacht(900105), 900106: gecacht(900106) }))

const lauf = spawnSync(process.execPath, ['--import', 'tsx', '--import', pathToFileURL(attrappe).href, 'pipeline/fetch.ts'], {
  env: { ...ohneGeheimnisse(), AK_ROOT: wurzel },
  encoding: 'utf8',
  timeout: 100_000,
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'pipe'],
})
let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
pruefe('Lauf endet mit Exit 0', lauf.status === 0, { status: lauf.status, stderr: (lauf.stderr ?? '').slice(-600), stdout: (lauf.stdout ?? '').slice(-600) })
const gefragt = (existsSync(protokoll) ? readFileSync(protokoll, 'utf8') : '').trim().split('\n').filter(Boolean).map(Number)
pruefe('gefragt werden der Handweg (900107) und die zwei neuen Ankündigungen, in dieser Reihenfolge; gecachte, kuratierte, der Handweg ohne aniSearch-Eintrag und der Eintrag ohne Kennung nicht', JSON.stringify(gefragt) === JSON.stringify([900107, 900101, 900102]), gefragt)
const nachId = JSON.parse(readFileSync(join(wurzel, 'data', 'cache', 'anilist-by-id.json'), 'utf8')) as Record<string, { abgerufen?: string }>
pruefe('die geholten Kennungen stehen im Cache, die gecachten sind unverändert', !!nachId[900101]?.abgerufen && !!nachId[900102]?.abgerufen && nachId[900103]?.abgerufen === '2099-01-01' && nachId[900105]?.abgerufen === '2099-01-01', Object.keys(nachId))
process.exit(verletzt ? 1 : 0)
