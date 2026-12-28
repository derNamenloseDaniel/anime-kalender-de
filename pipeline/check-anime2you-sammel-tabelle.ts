/**
 * Zusicherungen zu Sammelartikeln „… Blu-ray-Termine verschoben“ (N-801 / N-810, Artikel 1087082 vom 19.12.2026): Die Tabelle des Artikels wird schon im
 * Stundenlauf geholt, ihr neuer Tag darf vor dem Artikeltag liegen („11.12.“ → „18.12.“ im Artikel vom 19.12.“), und mit der Tabelle wandert der Handeintrag,
 * während die Claude-Lesung am neuen Tag entfällt. Fixtures mit eigenen Kennungen (9100xxx), je Rolle zwei Glieder.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { claudeDiscDoppelteEntfernen } from './bau/claude-termine.ts'
import { discSchluessel, leseVerschiebungstabelle, verschiebungenAnwenden, verschiebungenFaellig, type Verschiebung, type VerschiebungsStand } from './lib/disc-verschiebungen.ts'
import { vorschlaegeMitBestand } from './lib/proposals-bestand.ts'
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

console.log('Tabelle: vorgezogene Termine („07.05.“ → „05.03.“) bleiben in einem Jahr')
const jahre = (alt: string, neu: string, am: string): string => leseVerschiebungstabelle(tabelle([['Probe Epsilon', alt, neu]]), am).map((v) => `${v.alt} ${v.neu}`).join()
const faelle: [string, string, string, string, string][] = [
  ['alter Tag im Vorjahr gelesen', '07.05.', '05.03.', '2026-11-06', '2027-05-07 2027-03-05'],
  ['neuer Tag ins Folgejahr gerutscht', '05.03.', '05.02.', '2026-11-06', '2027-03-05 2027-02-05'],
  ['92 Tage vorgezogen', '07.05.', '04.02.', '2026-11-06', '2027-05-07 2027-02-04'],
  ['93 Tage: Verschiebung ins Folgejahr bleibt', '07.05.', '03.02.', '2026-11-06', '2026-05-07 2027-02-03'],
  ['neuer Tag läge vor dem Artikel: Folgejahr bleibt', '07.05.', '05.03.', '2027-03-10', '2027-05-07 2028-03-05'],
  ['neuer Tag am Artikeltag gilt', '07.05.', '05.03.', '2027-03-05', '2027-05-07 2027-03-05'],
  ['Jahreswechsel nach hinten', '18.12.', '15.01.', '2026-12-19', '2026-12-18 2027-01-15'],
  ['halbes Jahr später, alter Tag vergangen', '11.12.', '11.06.', '2026-12-19', '2026-12-11 2027-06-11'],
]
for (const [name, alt, neu, am, soll] of faelle) pruefe(name, jahre(alt, neu, am) === soll, jahre(alt, neu, am))
pruefe('„No.8“ der Tabelle ist „No. 8“ unseres Eintrags', discSchluessel('Probe No.8 – Staffel 2 (Komplettbox)') === discSchluessel('Probe No. 8 – Staffel 2'))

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

console.log('Zurückverlegt: die Ankündigungen vor der Kette bleiben gültig')
const reihe = (url: string, am: string, alt: string, neu: string) => ({ articleUrl: url, publishedAt: am, verschiebungen: [{ titel: 'Probe Alpha – Vol. 1', alt, neu }] })
const zurueck = [{ ...disc('probe-alpha-vol1', 'Probe Alpha – Vol. 1', 9100901, '2026-10-02'), sources: ['https://x/vorher'] } as Release]
const vorschlaege = [{ articleUrl: 'https://x/vorher', publishedAt: '2026-07-30' }, reihe('https://x/weg', '2026-08-18', '2026-10-02', '2027-01-31'), reihe('https://x/her', '2026-09-23', '2027-01-31', '2026-10-02')]
verschiebungenAnwenden(zurueck, vorschlaege, '2026-12-19', new Map())
pruefe('zurückverlegt: Tag 02.10., keine Quelle davor wird als überholt markiert', zurueck[0]?.schedule.firstEpisodeDate === '2026-10-02' && !zurueck[0]?.quellen?.some((q) => q.url === 'https://x/vorher' && q.stand === 'ueberholt'), zurueck[0]?.quellen)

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
  const vermerk = (nr: number) => (datei.proposals.find((p) => p.articleUrl.includes(`/${nr}/`)) as VerschiebungsStand | undefined)?.verschiebungenMitZusatz
  pruefe('Lauf: nur gelesene Tabellen gelten als vollständig', vermerk(9100001) === true && vermerk(9100002) === true && vermerk(9100003) === undefined, [vermerk(9100001), vermerk(9100003)])
  const gelesen = (datei.proposals.find((p) => p.articleUrl.includes('/9100003/')) as VerschiebungsStand | undefined)?.verschiebungenGelesen ?? ''
  pruefe('Lauf: der leere Versuch trägt den Tag des Laufs', /^20\d\d-\d\d-\d\d$/.test(gelesen), gelesen)
  pruefe('Lauf: Artikel 9100003 ohne Tabelle: gelesen, keine Zeilen', Array.isArray(von(9100003)) && von(9100003)!.length === 0, von(9100003))
  pruefe('Lauf: Artikel 9100004 ohne Tabelle: gelesen, keine Zeilen', Array.isArray(von(9100004)) && von(9100004)!.length === 0, von(9100004))
} finally {
  rmSync(ak, { recursive: true, force: true })
}

console.log('Leere Tabelle: der Sammelartikel wird begrenzt erneut geholt (N-822)')
const stand = (p: Partial<VerschiebungsStand> & { publishedAt: string }): VerschiebungsStand => ({ verschiebungen: [], ...p })
pruefe('Frist: ohne gespeicherte Liste fällig', verschiebungenFaellig({ publishedAt: '2026-12-19' }, '2026-12-20'))
pruefe('Frist: Liste mit Zeilen und Produktseiten nie fällig', !verschiebungenFaellig({ publishedAt: '2026-12-19', verschiebungen: [{}], verschiebungenMitZusatz: true }, '2026-12-20'))
pruefe('Frist: Liste aus der Zeit ohne Produktseiten einmal fällig, am 90. Tag noch, am 91. nicht', verschiebungenFaellig({ publishedAt: '2026-12-19', verschiebungen: [{}] }, '2027-03-19') && !verschiebungenFaellig({ publishedAt: '2026-12-19', verschiebungen: [{}] }, '2027-03-20'))
pruefe('Frist: leere Liste, ein Versuch, gleicher Tag fällig', verschiebungenFaellig(stand({ publishedAt: '2026-12-19', verschiebungenVersuche: 1, verschiebungenGelesen: '2026-12-20' }), '2026-12-20'))
pruefe('Frist: alte leere Liste ohne Zähler zählt als ein Versuch, fällig', verschiebungenFaellig(stand({ publishedAt: '2026-12-19' }), '2026-12-20'))
pruefe('Frist: nach drei Versuchen am selben Tag nicht fällig', !verschiebungenFaellig(stand({ publishedAt: '2026-12-19', verschiebungenVersuche: 3, verschiebungenGelesen: '2026-12-20' }), '2026-12-20'))
pruefe('Frist: nach drei Versuchen am nächsten Tag fällig', verschiebungenFaellig(stand({ publishedAt: '2026-12-19', verschiebungenVersuche: 3, verschiebungenGelesen: '2026-12-20' }), '2026-12-21'))
pruefe('Frist: siebter Versuch noch fällig, achter nicht', verschiebungenFaellig(stand({ publishedAt: '2026-12-19', verschiebungenVersuche: 7, verschiebungenGelesen: '2026-12-20' }), '2026-12-21') && !verschiebungenFaellig(stand({ publishedAt: '2026-12-19', verschiebungenVersuche: 8, verschiebungenGelesen: '2026-12-20' }), '2026-12-21'))
pruefe('Frist: am siebten Tag nach der Veröffentlichung fällig, am achten nicht', verschiebungenFaellig(stand({ publishedAt: '2026-12-19', verschiebungenVersuche: 4, verschiebungenGelesen: '2026-12-25' }), '2026-12-26') && !verschiebungenFaellig(stand({ publishedAt: '2026-12-19', verschiebungenVersuche: 4, verschiebungenGelesen: '2026-12-26' }), '2026-12-27'))
const vorher = [{ articleUrl: 'https://x/1', verschiebungen: [], verschiebungenVersuche: 2, verschiebungenGelesen: '2026-12-20' }]
const gemerged = vorschlaegeMitBestand<{ articleUrl: string; verschiebungen?: unknown[]; verschiebungenVersuche?: number; verschiebungenGelesen?: string }>(vorher, [{ articleUrl: 'https://x/1' }])[0]
pruefe('Bestand: Zähler und Tag überleben den frischen Feed-Treffer', gemerged?.verschiebungenVersuche === 2 && gemerged?.verschiebungenGelesen === '2026-12-20', gemerged)

console.log('Lauf: Seite erst beim zweiten Abruf mit Tabelle, und ohne Tabelle nie mehr als drei Abrufe am Tag')
/** Ein Stundenlauf in `ak` gegen die Attrappe; gibt die Zeilen des Artikels 9100005 und die Zahl aller Abrufe bisher zurück. */
function spaetLauf(ak: string, mitTabelle: boolean): { zeilen?: Verschiebung[]; abrufe: number; exit: number | null } {
  const r = spawnSync(process.execPath, [tsx, join(wurzel, 'pipeline/scrape-anime2you.ts'), '--leicht'], {
    cwd: ak,
    env: { ...process.env, AK_ROOT: ak, AK_A2Y_MODUS: 'sammel-spaet', AK_A2Y_TABELLE: mitTabelle ? '1' : '0', AK_A2Y_LOG: join(ak, 'abrufe.log'), NODE_OPTIONS: `--import ${mock}` },
    encoding: 'utf8',
    timeout: 120_000,
    windowsHide: true,
  })
  const datei = JSON.parse(readFileSync(join(ak, 'data/proposals/anime2you.json'), 'utf8')) as { proposals: { articleUrl: string; verschiebungen?: Verschiebung[] }[] }
  const abrufe = readFileSync(join(ak, 'abrufe.log'), 'utf8').split('\n').filter(Boolean).length
  return { zeilen: datei.proposals.find((p) => p.articleUrl.includes('/9100005/'))?.verschiebungen, abrufe, exit: r.status }
}
for (const [name, laeufe] of [['A', [false, false, true, true]], ['B', [false, false, false, false]]] as const) {
  const ak2 = mkdtempSync(join(tmpdir(), `a2y-leer-${name}-`))
  try {
    mkdirSync(join(ak2, 'data/curated'), { recursive: true })
    writeFileSync(join(ak2, 'abrufe.log'), '')
    const ergebnisse = laeufe.map((mit) => spaetLauf(ak2, mit))
    const kurz = ergebnisse.map((e) => `${e.abrufe}:${e.zeilen?.length}`).join(' ')
    pruefe(`Kulisse ${name}: alle vier Läufe Exit 0`, ergebnisse.every((e) => e.exit === 0), ergebnisse.map((e) => e.exit))
    if (name === 'A') {
      pruefe('Kulisse A: nach dem ersten Lauf leere Liste, ein Abruf', ergebnisse[0]?.zeilen?.length === 0 && ergebnisse[0]?.abrufe === 1, kurz)
      pruefe('Kulisse A: der zweite Lauf holt den Artikel erneut (kein Dauerstand „leer“)', ergebnisse[1]?.abrufe === 2, kurz)
      pruefe('Kulisse A: der dritte Lauf holt die inzwischen gelieferte Tabelle', ergebnisse[2]?.zeilen?.length === 1 && ergebnisse[2]?.abrufe === 3, kurz)
      pruefe('Kulisse A: mit Tabelle kein weiterer Abruf (Normalfall)', ergebnisse[3]?.abrufe === 3 && ergebnisse[3]?.zeilen?.length === 1, kurz)
    } else {
      pruefe('Kulisse B: ohne Tabelle höchstens drei Abrufe am selben Tag, kein Dauerholen', ergebnisse[3]?.abrufe === 3 && ergebnisse[2]?.abrufe === 3, kurz)
    }
  } finally {
    rmSync(ak2, { recursive: true, force: true })
  }
}

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAnime2You-Sammelartikel (Tabelle im Stundenlauf, neuer Tag vor dem Artikel): alle Zusicherungen erfüllt')
