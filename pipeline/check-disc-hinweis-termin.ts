/**
 * N-215: Die aniSearch-Ausgabe eines Disc-Termins kommt aus dem Zitat dieses einen Termins, nicht aus der Artikeladresse. Trägt ein Artikel
 * mehrere Termine („…box-5-termin“: Box 5 am 19.02., Filmkollektion am 15.01.), erbten bisher alle die Ausgabe aus der Adresse (N-209).
 * Läuft den echten Bauschritt `ergaenzeDiscUndZugang` gegen einen Wegwerf-Ordner (`AK_ROOT`); Ausgaben sind Kulisse (Kennungen ab 900000).
 * Rollen mit je zwei Gliedern: Artikel mit einem Termin, Artikel mit mehreren Terminen und verschiedenen Ausgaben, Zitat ohne Ausgabe.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { discHinweiseFuerTermin, discNummerImZitat, termineJeArtikel } from './lib/disc-termin.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'disc-hinweis-termin-'))
process.env.AK_ROOT = wurzel

let verletzt = 0
let gesamt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  gesamt++
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

console.log('\nZitat → Ausgabe (discNummerImZitat):')
pruefe('„Box 5“ im Zitat', discNummerImZitat('Dragon Ball Z Box 5 erscheint am 19.02.') === 'Box 5')
pruefe('„Vol. 2“ im Zitat', discNummerImZitat('Bocchi the Rock! – Vol. 2 (Limited Edition)') === 'Vol 2')
pruefe('„fünfte Volume“', discNummerImZitat('Das fünfte Volume von »Dragon Ball Z« erscheint voraussichtlich am 19. Februar 2027.') === 'Vol 5')
pruefe('„vierte »…«-Box“', discNummerImZitat('die vierte »Dragon Ball Z«-Box mit den Episoden 108 bis 138') === 'Box 4')
pruefe('gebeugte Ordnungszahl: „der ersten Box“', discNummerImZitat('Mit der ersten Box startet die Reihe am 20.11.') === 'Box 1')
pruefe('keine Nummer: null', discNummerImZitat('Detektiv Conan: Der 28. Film erscheint am 11.12. auf Blu-ray.') === null)
pruefe('zwei verschiedene Nummern: null', discNummerImZitat('Box 4 und Box 5 erscheinen am 12.02.') === null)
pruefe('dieselbe Nummer zweimal (Ziffer und Wort): gilt', discNummerImZitat('Box 5, die fünfte Box, erscheint am 19.02.') === 'Box 5')
pruefe('Ordnungszahl über einen Satzpunkt hinweg zählt nicht', discNummerImZitat('Die vierte Staffel läuft. Box kommt später.') === null)

console.log('\nTermine je Artikel (termineJeArtikel):')
const jeA = termineJeArtikel([{ sources: ['a', 'a'] }, { sources: ['a', 'b'] }, { sources: [] }, {}])
pruefe('zwei Termine an Adresse a (eine Adresse doppelt in sources zählt einmal), einer an b', jeA.get('a') === 2 && jeA.get('b') === 1 && jeA.size === 2, [...jeA])

console.log('\nHinweise je Termin (discHinweiseFuerTermin):')
const zwei = new Map([['u', 2], ['v', 1]])
const q = (h?: string) => [{ ausgabeHinweis: h }]
pruefe('Hinweis aus dem Zitat gewinnt, auch bei einem Termin je Artikel', discHinweiseFuerTermin({ sources: ['v'], herkunft: 'h', quellen: q('Vol 2') }, zwei).join() === 'Vol 2')
pruefe('ohne Zitat-Hinweis, ein Termin: Adresse und Herkunft', discHinweiseFuerTermin({ sources: ['v'], herkunft: 'h', quellen: q() }, zwei).join() === 'v,h')
pruefe('ohne Zitat-Hinweis, zwei Termine: keine Hinweise', discHinweiseFuerTermin({ sources: ['u'], herkunft: 'h', quellen: q() }, zwei).length === 0)
pruefe('ohne Adresse (kein Artikel bekannt): nur die Herkunft', discHinweiseFuerTermin({ herkunft: 'Box 1 laut Meldung' }, zwei).join() === 'Box 1 laut Meldung')

const TAG = '2027-02-19'
const ausgabe = (kurz: string, id: number) => ({ datum: TAG, url: `https://www.anisearch.de/article/${id},x`, format: 'Blu-ray', kurz, edition: `${kurz} Blu-ray` })
// 900601: Box 3, 4, 5; 900602: Box 6, 7.
const ausgaben = {
  '900601': [ausgabe('Box 3', 1), ausgabe('Box 4', 2), ausgabe('Box 5', 3)],
  '900602': [ausgabe('Box 6', 4), ausgabe('Box 7', 5)],
}
const A = (nr: number): string => `https://www.anime2you.de/news/${900000 + nr}/dragon-ball-z-box-${nr}-termin/`
const rel = (slug: string, titleId: number, url: string, hinweis?: string) => ({
  slug,
  titleId,
  name: slug,
  platform: 'disc',
  releaseType: 'disc',
  automatisch: true,
  schedule: { firstEpisodeDate: TAG },
  year: 2027,
  sources: [url],
  herkunft: `Automatisch übernommen aus Claude-Lesung von „${url}“.`,
  quellen: [{ url, name: 'anime2you.de', gesehenAm: TAG, sagt: TAG, stand: 'aktuell', ...(hinweis ? { ausgabeHinweis: hinweis } : {}) }],
})

try {
  mkdirSync(join(wurzel, 'data'))
  writeFileSync(join(wurzel, 'data', 'disc-ausgaben.json'), JSON.stringify(ausgaben))
  writeFileSync(join(wurzel, 'data', 'anisearch-artikel.json'), '{}')
  const { ergaenzeDiscUndZugang } = await import('./bau/11-1-disc-und-zugang.ts')
  const releases = [
    // Rolle 1: Artikel mit genau einem Termin, Zitat ohne Ausgabe → die Adresse gilt.
    rel('einzel-a', 900601, A(3)),
    rel('einzel-b', 900602, A(6)),
    // Rolle 2: Artikel mit mehreren Terminen, jeder mit der Ausgabe aus seinem Zitat (die Adresse nennt Box 5 für alle).
    rel('mehr-a-box5', 900601, A(5), 'Box 5'),
    rel('mehr-a-box4', 900601, A(5), 'Box 4'),
    rel('mehr-b-box7', 900602, A(7), 'Box 7'),
    rel('mehr-b-box6', 900602, A(7), 'Box 6'),
    // Rolle 3: Zitat ohne Ausgabe in einem Artikel mit mehreren Terminen → ohne Ausgabe, nie die der Adresse.
    rel('ohne-a', 900601, A(5)),
    rel('ohne-b', 900602, A(7)),
    // Genau zwei Termine ohne Nummer im Zitat (Grenze der Adressregel): ebenfalls keine Ausgabe.
    rel('zwei-a', 900601, A(4)),
    rel('zwei-b', 900601, A(4)),
  ]
  ergaenzeDiscUndZugang({ titles: new Map(), anisearch: {}, releases: releases as never, zugangJeAdresse: new Map() })
  const von = (slug: string) => (releases.find((r) => r.slug === slug) as { edition?: string; platformUrl?: string }).edition

  console.log('\nBau (ergaenzeDiscUndZugang):')
  pruefe('Artikel mit einem Termin: Ausgabe aus der Adresse (Box 3)', von('einzel-a') === 'Box 3 · Blu-ray', von('einzel-a'))
  pruefe('Artikel mit einem Termin, anderer Titel: Ausgabe aus der Adresse (Box 6)', von('einzel-b') === 'Box 6 · Blu-ray', von('einzel-b'))
  pruefe('Mehrere Termine: Box 5 aus dem eigenen Zitat', von('mehr-a-box5') === 'Box 5 · Blu-ray', von('mehr-a-box5'))
  pruefe('Mehrere Termine: Box 4 aus dem eigenen Zitat, nicht die der Adresse', von('mehr-a-box4') === 'Box 4 · Blu-ray', von('mehr-a-box4'))
  pruefe('Mehrere Termine, anderer Titel: Box 7 aus dem eigenen Zitat', von('mehr-b-box7') === 'Box 7 · Blu-ray', von('mehr-b-box7'))
  pruefe('Mehrere Termine, anderer Titel: Box 6 aus dem eigenen Zitat, nicht die der Adresse', von('mehr-b-box6') === 'Box 6 · Blu-ray', von('mehr-b-box6'))
  pruefe('Zitat ohne Ausgabe, Artikel mit mehreren Terminen: keine Ausgabe (nicht Box 5 aus der Adresse)', von('ohne-a') === undefined, von('ohne-a'))
  pruefe('Zitat ohne Ausgabe, anderer Titel: keine Ausgabe', von('ohne-b') === undefined, von('ohne-b'))
  pruefe('genau zwei Termine ohne Nummer im Zitat: keine Ausgabe (nicht Box 4 aus der Adresse)', von('zwei-a') === undefined && von('zwei-b') === undefined, [von('zwei-a'), von('zwei-b')])
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(`\nDisc-Hinweis je Termin: ${verletzt ? `${verletzt} verletzt` : `${gesamt} Prüfungen bestanden`}`)
if (verletzt) process.exit(1)
