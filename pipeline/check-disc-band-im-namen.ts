/**
 * Zusicherungen zum Band im Namen automatischer Disc-Einträge (23.12.2026): „Black Butler: Emerald Witch Arc – Vol. 2 DVD & Blu-ray“ stand mitten in einer
 * Terminliste, der Eintrag hieß nur „Black Butler: Emerald Witch Arc“. Je Weg (Claude-Lesung, Feed-Meldung) der echte Bauer; der Band eines anderen
 * Titels derselben Liste darf nie an den Namen. Nur reine Funktionen, eigene Kennungen (9100xxx).
 */
import { bandZusatz } from './lib/anime2you-produktzusatz.ts'
import { uebernahmeAus } from './lib/anime2you-uebernahme.ts'
import { releasesAus } from './lib/meldungen.ts'
import type { Title } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — ${JSON.stringify({ ist, soll })}`)
}

const liste = 'Probe Alpha (Komplettbox) Blu-ray Probe Beta: Der Bogen – Vol. 2 DVD & Blu-ray Probe Gamma – Staffel 2 – Vol. 1 DVD & Blu-ray Probe Delta (Steelbook) Blu-ray'
pruefe('Liste: Band direkt hinter dem Titel', bandZusatz('Probe Beta: Der Bogen', liste), ' – Vol. 2')
pruefe('Liste: Band hinter „Staffel 2“', bandZusatz('Probe Gamma', liste), ' – Vol. 1')
pruefe('Liste: Titel ohne Band bekommt den des Nachbarn nicht', bandZusatz('Probe Alpha', liste), '')
pruefe('Liste: Titel ohne Band am Ende', bandZusatz('Probe Delta', liste), '')
pruefe('Titel der Lesung trägt den Band', bandZusatz('Probe Beta – Vol. 3 (Limited Edition)', liste), ' – Vol. 3')
pruefe('zwei Bände desselben Titels: keiner', bandZusatz('Probe Eta', 'Probe Eta – Vol. 1 Blu-ray Probe Eta – Vol. 2 Blu-ray'), '')
pruefe('Satz „Das erste Volume von »…«“', bandZusatz('Probe Zeta', 'Das erste Volume von »Probe Zeta« erscheint am 6. November 2026.'), ' – Vol. 1')
pruefe('Satz ohne den Titel in »…«: kein Band', bandZusatz('Probe Zeta', 'Das erste Volume von »Anderes« erscheint am 6. November 2026, Probe Zeta später.'), '')
pruefe('Satz mit zwei Bänden: keiner', bandZusatz('Probe Zeta', '»Probe Zeta«: das erste Volume am 19. März, das zweite Volume am 21. Mai.'), '')

const titel = (id: number, name: string): Title => ({ id, titleDe: name, format: 'TV', streams: [], watchLinks: [] }) as unknown as Title
const alle = [titel(9100011, 'Probe Alpha'), titel(9100012, 'Probe Beta: Der Bogen')]
const vorschlag = (name: string) => ({ titel: name, zitat: liste.replace(' – Staffel 2', ''), warnungen: [], art: 'disc', sprache: 'unklar', plattform: 'disc', datum: '2026-12-04', artikelId: '9100001', artikel: 'Releaseplan', quelle: 'https://www.anime2you.de/news/9100001/plan/', veroeffentlicht: '2026-12-02' })
const lesung = uebernahmeAus({ vorschlaege: [vorschlag('Probe Alpha'), vorschlag('Probe Beta: Der Bogen')] as never, titel: alle, vorhanden: [], heute: '2026-12-05' })
pruefe('Claude-Lesung: Namen der zwei Einträge', lesung.releases.map((r) => r.name).sort(), ['Probe Alpha', 'Probe Beta: Der Bogen – Vol. 2'])

const meldung = (id: number, name: string, context: string) => ({ articleTitle: `»${name}« erscheint auf Blu-ray`, articleUrl: `https://www.anime2you.de/news/${id}/probe/`, publishedAt: '2026-11-01', category: 'disc', platforms: ['disc'], dates: [{ iso: '2027-02-05', context }], dub: 'ja' })
const feed = releasesAus(
  [meldung(9100002, 'Probe Alpha', '»Probe Alpha« erscheint am 5. Februar 2027 als Blu-ray.'), meldung(9100003, 'Probe Beta: Der Bogen', 'Das erste Volume von »Probe Beta: Der Bogen« erscheint am 5. Februar 2027 als Blu-ray.')] as never,
  alle,
  [],
  '2026-11-02',
)
pruefe('Feed-Meldung: Namen der zwei Einträge', feed.map((r) => r.name).sort(), ['Probe Alpha', 'Probe Beta: Der Bogen – Vol. 1'])

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nBand im Namen automatischer Disc-Einträge: alle Zusicherungen erfüllt')
