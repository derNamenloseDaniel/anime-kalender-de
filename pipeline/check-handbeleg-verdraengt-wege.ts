/**
 * Ein Handbeleg darf keine anderen Wege kosten (N111, 26.12.2026). Legt ein Beleg den ersten Stream an, verlor der Titel Disc-Händler
 * (129610: Thalia, bücher.de) und den Amazon-Kanal desselben Dienstes (5000004: „RTL+ Max“, Videobuster). Die Wege kommen ohne Sprachangabe.
 * Lauf über die echten Bauschritte 09-2, `wendeCartoonBelegeAn` und `ergaenzeWegeOhneWeg` gegen eine Kulisse (`AK_ROOT`).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { StreamLink, Title } from '../shared/types.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'handbeleg-wege-'))
process.env.AK_ROOT = kulisse
let fehler = 0
let faelle = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  faelle++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const angebot = (anbieter: string, art: string, url: string, audio: string[] = []) => ({ anbieter, art, url, audio })
const jwAngebote = [
  angebot('Netflix', 'FLATRATE', 'https://www.netflix.com/title/80000001'),
  angebot('RTL+', 'FLATRATE', 'https://plus.rtl.de/x'),
  angebot('RTL+ Max Amazon Channel', 'FLATRATE', 'https://watch.amazon.de/detail?gti=kanal', ['de']),
  angebot('Videobuster', 'RENT', 'https://www.videobuster.de/x'),
  angebot('Thalia', 'BUY', 'https://www.thalia.de/x'),
]
const ALLE = ['Netflix', 'RTL+', 'RTL+ Max Amazon Channel', 'Videobuster']
const OHNE_RTL = ['Netflix', 'RTL+ Max Amazon Channel', 'Videobuster', 'Thalia']

try {
  mkdirSync(join(kulisse, 'data/curated'), { recursive: true })
  writeFileSync(join(kulisse, 'data/kino-ankuendigungen.yaml'), '[]\n')
  writeFileSync(join(kulisse, 'data/dub-confirmed.yaml'), '# leer\n')
  writeFileSync(join(kulisse, 'data/link-check.json'), '{}')
  const { werteLinkpruefungAus } = await import('./bau/09-2-linkpruefung.ts')
  const { wendeCartoonBelegeAn } = await import('./bau/cartoon-belege.ts')
  const { ergaenzeWegeOhneWeg } = await import('./bau/11-2-2-wege-ohne-weg.ts')

  const titel = (id: number, streams: Partial<StreamLink>[] = []) => ({ id, streams }) as unknown as Title
  const rtl = { platform: 'rtlplus', url: 'https://plus.rtl.de/x' } as const
  const wege = (t: Title, handNein = new Set<string>()) => {
    const vorher = (t.watchLinks ?? []).length
    ergaenzeWegeOhneWeg({ titles: new Map([[t.id, t]]), jw: { [t.id]: { angebote: jwAngebote } }, handNein, tmdbMehrdeutig: new Set(), istTot: () => false })
    return (t.watchLinks ?? []).slice(0, (t.watchLinks ?? []).length - vorher).map((w) => w.name)
  }
  /* 09-2 legt den Weg aus dem Handbeleg an: zwei Titel ohne Stream, einer mit Stream aus der Quelle. */
  const lege = (...titles: Title[]) => {
    const checks = new Map(titles.map((t) => [`${t.id}`, { anilistId: t.id, ...rtl, dub: true, checkedAt: '2026-12-26' }]))
    werteLinkpruefungAus({ ytKanal: {}, ytKauf: new Set(), titles: new Map(titles.map((t) => [t.id, t])), checksJePlattform: new Map(), youtubeBefunde: {}, belegFuer: () => undefined, vonHandBelegtAm: new Map(), checks: checks as never, vorherTitles: [] })
  }

  console.log('\nHandbeleg legt den ersten Stream an (09-2)')
  const a = titel(900401)
  const b = titel(900402)
  const gemischt = titel(900403, [{ platform: 'netflix', url: 'https://www.netflix.com/title/80000001' }])
  lege(a, b, gemischt)
  pruefe('Kulisse: der Beleg hat den Stream angelegt', [a.streams.length, b.streams.length, gemischt.streams.length], [1, 1, 2])
  /* RTL+ selbst bleibt beim Handbeleg: derselbe Anbieter, unsere Adresse. Thalia steht an fünfter Stelle, mit ihm wären es fünf. */
  pruefe('Kanal und Disc-Händler bleiben, derselbe Anbieter nicht doppelt', wege(a), OHNE_RTL)
  pruefe('zweiter Titel ebenso', wege(b), OHNE_RTL)
  pruefe('alle ohne Sprachangabe', (a.watchLinks ?? []).map((w) => w.dubRanges ?? null), [null, null, null, null])
  pruefe('Nein-Handbeleg zum Kanal-Dienst gilt weiter', wege(titel(900404, [{ ...rtl, herkunft: 'handbeleg' }]), new Set(['900404|rtlplus'])), ['Netflix', 'Videobuster', 'Thalia'])
  pruefe('Stream der Quelle daneben: keine Disc, der Kanal des Beleg-Dienstes bleibt', wege(gemischt), ['RTL+ Max Amazon Channel'])
  const beideQuelle = titel(900405, [{ platform: 'netflix', url: 'https://www.netflix.com/title/80000001' }, rtl])
  pruefe('Kontrolle: Streams der Quelle schließen Kanal und Disc wie bisher', wege(beideQuelle), [])

  console.log('\nTitel nur bei aniSearch (herkunft „handbeleg“) und Cartoons')
  pruefe('herkunft „handbeleg“ zählt nicht als eigener Weg', wege(titel(10000401, [{ ...rtl, herkunft: 'handbeleg' }])), OHNE_RTL)
  pruefe('Kontrolle: ohne jeden Stream alle vier', wege(titel(900406)), ALLE)
  const cartoon = titel(-401)
  const cartoonAlt = titel(-402, [{ platform: 'rtlplus', url: '' }])
  wendeCartoonBelegeAn([cartoon, cartoonAlt], [-401, -402].map((anilistId) => ({ anilistId, ...rtl, dub: true })))
  pruefe('Cartoon, Weg erst aus dem Beleg', wege(cartoon), OHNE_RTL)
  pruefe('Cartoon, Weg war schon da: nur der andere Anbieter', wege(cartoonAlt), ['Netflix'])

  console.log('\nMerker je Titel und Plattform')
  const { merkeHandWeg, nurVomHandbeleg } = await import('./lib/handbeleg-weg.ts')
  const zwei = titel(900407, [rtl, { platform: 'netflix', url: 'https://www.netflix.com/title/80000001' }])
  const anderer = titel(900408, [rtl])
  merkeHandWeg(zwei, 'rtlplus')
  pruefe('nur die gemerkte Plattform dieses Titels', [...zwei.streams, ...anderer.streams].map((s, i) => nurVomHandbeleg(i < 2 ? zwei : anderer, s)), [true, false, false])
  merkeHandWeg(zwei, 'netflix')
  pruefe('eine zweite Plattform verdrängt die erste nicht', zwei.streams.map((s) => nurVomHandbeleg(zwei, s)), [true, true])
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
if (fehler) {
  console.error(`\n${fehler} von ${faelle} Fällen rot`)
  process.exit(1)
}
console.log(`\ncheck-handbeleg-verdraengt-wege: ${faelle} Fälle ok`)
