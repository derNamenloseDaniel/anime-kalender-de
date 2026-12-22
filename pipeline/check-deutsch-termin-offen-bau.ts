/**
 * „Deutsch (Termin offen)“ durch den echten Bauschritt `ergaenzeTermineAusNewsUndTv`: Die gespeicherte Sammelzeile kennt den Zusatz noch nicht, das Zitat
 * in `aussagen.json` nennt ihn. Es entsteht kein Termin und kein „nicht zugeordnet“, die Nachbarzeilen bleiben Termine, das Protokoll nennt den Titel.
 * Die Regeln selbst prüft `check-deutsch-termin-offen.ts`. Läuft in einer Wegwerf-Wurzel, Kennungen ab 900000 erfunden.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'deutsch-termin-offen-'))
process.env.AK_ROOT = wurzel
const vorschlaege = join(wurzel, 'data', 'proposals')
mkdirSync(vorschlaege, { recursive: true })
writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]')
/* Erst nach dem Setzen von AK_ROOT laden, sonst schriebe der Bau ins Repo. */
const { ergaenzeTermineAusNewsUndTv } = await import('./bau/08-news-tv.ts')

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const URL = 'https://www.anime2you.de/news/1086054/crunchyroll-winter-2027-simulcasts/'
const NAMEN = ['Titel A', 'Dengeki Daisy', 'Titel F']
const titles = new Map(NAMEN.map((titleDe, i) => [900001 + i, { id: 900001 + i, titleDe, titleRomaji: titleDe, franchiseId: 900001 + i, format: 'TV', jpYear: 2027, streams: [] }]))
const sammel = NAMEN.map((titel, i) => ({ titel, deutsch: true, woechentlich: false, stream: [], datum: `2027-01-0${7 + i}` }))
const artikel = { articleTitle: 'Simulcasts', articleUrl: URL, publishedAt: '2026-12-15', category: 'streaming', platforms: ['crunchyroll'], dates: [], dub: 'unklar', sammel }
/* Geschütztes Leerzeichen wie in der echten Aussage: So fielen sechs der elf Titel zuerst durch. */
const lesung = { titel: 'Dengeki\u00a0Daisy', zitat: 'Start: 8. Januar 2027\nSprache: Japanisch (UT), Deutsch (Termin offen)', quelle: { url: URL, veroeffentlicht: '2026-12-15', leser: 'anime2you-sammel' } }
writeFileSync(join(vorschlaege, 'anime2you.json'), JSON.stringify({ proposals: [artikel] }))

/** Ein Baulauf mit den gegebenen Aussagen: Termine und Protokollzeilen. */
function bau(aussagen: unknown[]): { ids: string; zeilen: string[] } {
  writeFileSync(join(vorschlaege, 'aussagen.json'), JSON.stringify({ aussagen }))
  const releases: Release[] = []
  const zeilen: string[] = []
  const alt = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    ergaenzeTermineAusNewsUndTv({ titles, releases } as never)
  } finally {
    console.log = alt
  }
  return { ids: releases.map((r) => r.titleId).join(), zeilen }
}

try {
  const ohne = bau([])
  pruefe('Ohne offene Aussage bleiben alle drei Zeilen Termine', ohne.ids === '900001,900002,900003', ohne.ids)
  const mit = bau([{ ergebnis: lesung }])
  pruefe('Der offene Termin entsteht nicht, die Nachbarn bleiben', mit.ids === '900001,900003', mit.ids)
  pruefe('Das Protokoll nennt ihn', mit.zeilen.some((z) => z.includes('1 Sammelzeilen nennen den deutschen Termin offen') && z.includes('»Dengeki Daisy«')), mit.zeilen.filter((z) => z.includes('Sammelzeilen')))
  const offen = readFileSync(join(vorschlaege, 'nicht-zugeordnet.json'), 'utf8')
  pruefe('Er steht nicht als „nicht zugeordnet“ auf der Liste', !offen.includes('Dengeki Daisy'), offen)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler) {
  console.error(`${fehler} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log('check-deutsch-termin-offen-bau: ok')
