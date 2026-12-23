/**
 * Die Marke „Synchronisiert“ im aniSearch-Sprachblock (`dubbed`) kommt über den echten Bau (`uebernehmeAnisearchErstausgabe`) an den Titel und
 * gilt danach in `discBonusAnwenden` (Bauphase 09-5-0, später als die Übernahme) als eigene deutsche Marke: ein Bonus neben anderem Inhalt
 * auf einer deutschen Disc wird nicht verworfen. Ohne `dubbed` bleibt er verworfen. Aufruf: `npm run check:logic`.
 * Läuft gegen einen Wegwerf-Ordner (`AK_ROOT`); der Sprachblock ist Kulisse, die Marke wird nicht von Hand gesetzt.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'disc-bonus-marke-'))
process.env.AK_ROOT = wurzel

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const block = (dubbed: boolean) => ({ info: { languages: [{ language: 'Deutsch', released: '10.01.2020', publisher: ['Kazé'], ...(dubbed ? { dubbed: true } : {}) }, { language: 'Japanisch', released: '05.01.2019' }] } })

try {
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  // Titel 900701 hat im Sprachblock „dubbed“, 900702 nicht, 900703 ist die Serie auf derselben Ausgabe.
  writeFileSync(join(wurzel, 'data', 'anisearch.json'), JSON.stringify({ 900701: block(true), 900702: block(false), 900703: block(false) }))
  writeFileSync(join(wurzel, 'data', 'anisearch-ids-hand.yaml'), '')
  writeFileSync(join(wurzel, 'data', 'disc-ausgaben.json'), JSON.stringify({ 900701: [{ edition: 'Reihe - Box', datum: '2020-01-10', url: 'https://www.anisearch.de/article/666,box' }] }))
  writeFileSync(join(wurzel, 'data', 'anisearch-artikel.json'), JSON.stringify({
    '666': {
      audio: ['Deutsch (Dolby Digital 5.1)', 'Japanisch'],
      publisher: 'Kazé',
      enthalten: [
        { anisearchId: 7001, typ: 'Bonus' },
        { anisearchId: 7002, typ: 'Bonus' },
        { anisearchId: 7003, typ: 'TV-Serie' },
      ],
    },
  }))
  const { uebernehmeAnisearchErstausgabe } = await import('./bau/09-5-0-erstausgabe.ts')
  const { discBonusAnwenden } = await import('./lib/disc-bonus.ts')
  const titel = (id: number, anisearchId: number) => ({ id, anisearchId, jpYear: 2019, format: 'OVA', streams: [], keywords: [], genres: [] })
  const titles = new Map([[900701, titel(900701, 7001)], [900702, titel(900702, 7002)], [900703, titel(900703, 7003)]])
  uebernehmeAnisearchErstausgabe({ releases: [], titles: titles as never })
  const marke = (id: number) => titles.get(id) as unknown as { deErstausgabe?: { synchro?: boolean; quelle?: string } }
  pruefe('Sprachblock „dubbed“: Übernahme setzt synchro ohne Quelle „disc“', marke(900701).deErstausgabe?.synchro === true && marke(900701).deErstausgabe?.quelle !== 'disc', marke(900701).deErstausgabe)
  pruefe('Sprachblock ohne „dubbed“: keine Marke aus der Übernahme', marke(900702).deErstausgabe?.synchro !== true, marke(900702).deErstausgabe)
  const beleg = discBonusAnwenden(titles as never)
  pruefe('danach: der Bonus mit eigener Marke wird nicht verworfen, der ohne steht in `nebenbei`', beleg.nebenbei.join() === '900702', beleg)
  pruefe('der Bonus ohne Marke bekommt keinen Disc-Beleg', marke(900702).deErstausgabe?.quelle !== 'disc', marke(900702).deErstausgabe)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(verletzt ? `\nDisc-Bonus-Marke: ${verletzt} Fälle rot` : '\nDisc-Bonus-Marke: alle Fälle grün')
if (verletzt) process.exit(1)
