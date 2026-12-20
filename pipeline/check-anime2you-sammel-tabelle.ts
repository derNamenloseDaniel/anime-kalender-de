/**
 * Zusicherungen zu Sammelartikeln „… Blu-ray-Termine verschoben“ (N-801 / N-810, Artikel 1087082 vom 19.12.2026): Die Tabelle des Artikels wird schon im
 * Stundenlauf geholt, ihr neuer Tag darf vor dem Artikeltag liegen („11.12.“ → „18.12.“ im Artikel vom 19.12.“), und mit der Tabelle wandert der Handeintrag,
 * während die Claude-Lesung am neuen Tag entfällt. Fixtures mit eigenen Kennungen (9100xxx), je Rolle zwei Glieder.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { claudeDiscDoppelteEntfernen } from './bau/claude-termine.ts'
import { leseVerschiebungstabelle, verschiebungenAnwenden, type Verschiebung } from './lib/disc-verschiebungen.ts'
import type { Release } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

console.log('Tabelle: der neue Tag darf vor dem Artikeltag liegen')
const tabelle = (zeilen: string[][]): string =>
  `<table>${[['Titel', 'Alt', 'Neu'], ...zeilen].map((z) => `<tr>${z.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`
const z1 = leseVerschiebungstabelle(tabelle([['Probe Alpha – Vol. 1', '11.12.', '18.12.'], ['Probe Beta', '10.12.', '17.12.']]), '2026-12-19')
pruefe('Artikel 19.12.: 11.12. → 18.12. bleibt im selben Jahr', z1[0]?.alt === '2026-12-11' && z1[0]?.neu === '2026-12-18', z1[0])
pruefe('Artikel 19.12.: 10.12. → 17.12. bleibt im selben Jahr', z1[1]?.alt === '2026-12-10' && z1[1]?.neu === '2026-12-17', z1[1])
const z2 = leseVerschiebungstabelle(tabelle([['Probe Gamma', '18.12.', '15.01.'], ['Probe Delta', '20.11.', '05.03.']]), '2026-12-19')
pruefe('Artikel 19.12.: 18.12. → 15.01. liegt im Folgejahr', z2[0]?.alt === '2026-12-18' && z2[0]?.neu === '2027-01-15', z2[0])
pruefe('Artikel 19.12.: 20.11. → 05.03. liegt im Folgejahr', z2[1]?.alt === '2026-11-20' && z2[1]?.neu === '2027-03-05', z2[1])

console.log('Kette: mit Tabelle wandert der Handeintrag und die Lesung entfällt, ohne Tabelle bleibt alles')
const disc = (slug: string, name: string, titleId: number, tag: string): Release =>
  ({ slug, titleId, name, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: tag }, year: Number(tag.slice(0, 4)), sources: ['https://x/'] }) as unknown as Release
const bestand = (): Release[] => [
  disc('probe-alpha-vol1', 'Probe Alpha – Vol. 1', 9100901, '2026-12-11'),
  disc('auto-a2y-9100901-disc-2026-12-18', 'Probe Alpha', 9100901, '2026-12-18'),
  disc('probe-beta-film', 'Probe Beta Film', 9100902, '2027-02-05'),
  disc('auto-a2y-9100902-disc-2027-03-05', 'Probe Beta', 9100902, '2027-03-05'),
]
const artikel = (verschiebungen?: Verschiebung[]) => ({ articleUrl: 'https://www.anime2you.de/news/9100000/probe/', publishedAt: '2026-12-19', ...(verschiebungen ? { verschiebungen } : {}) })
const mitTabelle = bestand()
const tag = (rs: Release[], slug: string): string | undefined => rs.find((r) => r.slug === slug)?.schedule.firstEpisodeDate
const zeilen = [...leseVerschiebungstabelle(tabelle([['Probe Alpha – Vol. 1 (Limited Edition)', '11.12.', '18.12.']]), '2026-12-19'), ...leseVerschiebungstabelle(tabelle([['Probe Beta Film', '05.02.', '05.03.']]), '2026-12-19')]
verschiebungenAnwenden(mitTabelle, [artikel(zeilen)], '2026-12-19', new Map())
const entfernt = claudeDiscDoppelteEntfernen(mitTabelle).map((r) => r.slug)
pruefe('mit Tabelle: Probe Alpha (Handeintrag) liegt am 18.12.', tag(mitTabelle, 'probe-alpha-vol1') === '2026-12-18', tag(mitTabelle, 'probe-alpha-vol1'))
pruefe('mit Tabelle: Probe Beta (Handeintrag) liegt am 05.03.2027', tag(mitTabelle, 'probe-beta-film') === '2027-03-05', tag(mitTabelle, 'probe-beta-film'))
pruefe('mit Tabelle: beide Lesungen entfallen', entfernt.join() === 'auto-a2y-9100902-disc-2027-03-05,auto-a2y-9100901-disc-2026-12-18' && mitTabelle.length === 2, entfernt)
const ohneTabelle = bestand()
verschiebungenAnwenden(ohneTabelle, [artikel()], '2026-12-19', new Map())
const ohneEntfernt = claudeDiscDoppelteEntfernen(ohneTabelle)
pruefe('ohne Tabelle: die Handeinträge bleiben auf dem alten Tag', tag(ohneTabelle, 'probe-alpha-vol1') === '2026-12-11' && tag(ohneTabelle, 'probe-beta-film') === '2027-02-05')
pruefe('ohne Tabelle: nichts entfällt, vier Einträge', ohneEntfernt.length === 0 && ohneTabelle.length === 4, ohneEntfernt.length)

console.log('Lauf: der Stundenlauf (--leicht) holt die Tabelle eines neuen Sammelartikels')
const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const mock = pathToFileURL(join(wurzel, 'tools/anime2you-abruf-mock.mjs')).href
const ak = mkdtempSync(join(tmpdir(), 'a2y-sammel-'))
try {
  mkdirSync(join(ak, 'data/curated'), { recursive: true })
  const r = spawnSync(process.execPath, [tsx, join(wurzel, 'pipeline/scrape-anime2you.ts'), '--leicht'], {
    cwd: ak,
    env: { ...process.env, AK_ROOT: ak, AK_A2Y_MODUS: 'sammel-tabelle', NODE_OPTIONS: `--import ${mock}` },
    encoding: 'utf8',
    timeout: 120_000,
    windowsHide: true,
  })
  pruefe('Lauf: Exit 0', r.status === 0, r.stderr)
  const datei = JSON.parse(readFileSync(join(ak, 'data/proposals/anime2you.json'), 'utf8')) as { proposals: { articleUrl: string; verschiebungen?: Verschiebung[] }[] }
  const von = (nr: number) => datei.proposals.find((p) => p.articleUrl.includes(`/${nr}/`))?.verschiebungen
  const kurz = (v?: Verschiebung[]) => (v ?? []).map((x) => `${x.alt}>${x.neu}`).join()
  pruefe('Lauf: Artikel 9100001 trägt seine zwei Zeilen', kurz(von(9100001)) === '2026-12-11>2026-12-18,2026-12-18>2027-01-15', von(9100001))
  pruefe('Lauf: Artikel 9100002 trägt seine zwei Zeilen', kurz(von(9100002)) === '2026-11-20>2026-12-11,2027-02-05>2027-03-05', von(9100002))
  pruefe('Lauf: Artikel 9100003 ohne Tabelle: gelesen, keine Zeilen', Array.isArray(von(9100003)) && von(9100003)!.length === 0, von(9100003))
  pruefe('Lauf: Artikel 9100004 ohne Tabelle: gelesen, keine Zeilen', Array.isArray(von(9100004)) && von(9100004)!.length === 0, von(9100004))
} finally {
  rmSync(ak, { recursive: true, force: true })
}

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAnime2You-Sammelartikel (Tabelle im Stundenlauf, neuer Tag vor dem Artikel): alle Zusicherungen erfüllt')
