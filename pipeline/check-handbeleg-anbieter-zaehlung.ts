/**
 * Zusicherung zu `lib/handbeleg-anbieter-zaehlung.ts` und zur Staffelliste ohne Staffel 1 (Beyblade X, 01.11.2026):
 * Netflix führte nur Staffel 2 (49 Folgen), der Handbeleg "Folgen 2–48" stand als unsere Zählung (richtig: 53–99).
 * Der Handbeleg ohne `url` trägt die Adresse nur über den Titel; die Staffel-Paarung darf eine Liste ab Staffel 2 nicht auf unseren ersten Titel legen.
 */
import { findeAnbieterZaehlung, findeHalbierteZaehlung, netflixKennungen, UMRECHNUNGS_VERMERK, type StaffelListen } from './lib/handbeleg-anbieter-zaehlung.ts'
import { nurHalbierteZaehlweisePasst } from './lib/maengel-staffel.ts'
import type { Title } from '../shared/types.ts'
import { folgenAuskunft } from '../web/src/components/detail/folgen-angabe.ts'
import { dubZeilenVon } from '../web/src/components/detail/dub-zeilen.ts'
import { ordneMeldungZu, ordneNachStaffelliste } from './lib/folgenbereiche.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info: unknown = ''): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} ${JSON.stringify(info)}`)
}

const listen: StaffelListen = {
  '81924739': { staffeln: [{ seq: 2, folgen: 49 }] },
  '80108159': { staffeln: [{ seq: 2, folgen: 8 }, { seq: 3, folgen: 8 }] },
  '70171942': { staffeln: [{ seq: 1, folgen: 10 }, { seq: 2, folgen: 13 }] },
  '99999999': { staffeln: [] },
}
const beyblade = { anilistId: 165159, title: 'Beyblade X', platform: 'netflix', dubRanges: [{ from: 2, to: 48, dub: true }] } as const
const adressen = (id: number): string[] => (id === 165159 ? ['81924739'] : id === 900002 ? ['70171942'] : id === 900003 ? ['70171942', '81924739'] : [])
const gefunden = (b: object, l = listen): string[] => findeAnbieterZaehlung([b as never], l, adressen)

const rot = gefunden(beyblade)
pruefe('Beyblade ohne url: Adresse über den Titel, Liste ab Staffel 2 -> Verstoß', rot.length === 1 && rot[0]!.includes('Netflix 81924739') && rot[0]!.includes('Staffel 2') && rot[0]!.includes('2–48'), rot)
pruefe('mit url statt Titeladresse: derselbe Verstoß', gefunden({ ...beyblade, anilistId: 1, url: 'https://www.netflix.com/title/81924739' }).length === 1)
pruefe('url zählt vor der Titeladresse (andere Adresse mit Staffel 1 -> kein Verstoß)', gefunden({ ...beyblade, url: 'https://www.netflix.com/de/title/70171942' }).length === 0)
pruefe('Umrechnungsvermerk in der note nimmt den Verstoß', gefunden({ ...beyblade, note: `Folgen 53–99 — ${UMRECHNUNGS_VERMERK} Staffel 2 beginnt bei Folge 52` }).length === 0)
pruefe('note ohne Vermerk bleibt Verstoß', gefunden({ ...beyblade, note: 'Folgen 2–48 mit deutschem Ton' }).length === 1)
pruefe('ohne Bereiche kein Verstoß', gefunden({ ...beyblade, dubRanges: undefined }).length === 0 && gefunden({ ...beyblade, dubRanges: [] }).length === 0)
pruefe('andere Plattform kein Verstoß', gefunden({ ...beyblade, platform: 'disneyplus' }).length === 0)
pruefe('Liste mit Staffel 1 kein Verstoß', gefunden({ ...beyblade, anilistId: 900002 }).length === 0)
pruefe('Liste ab Staffel 2 mit zwei Staffeln: Verstoß, nennt die erste', gefunden({ ...beyblade, anilistId: 5, url: 'https://www.netflix.com/title/80108159' })[0]?.includes('bei Staffel 2') === true)
pruefe('leere oder fehlende Liste kein Verstoß', gefunden({ ...beyblade, anilistId: 5, url: 'https://www.netflix.com/title/99999999' }).length === 0 && gefunden({ ...beyblade, anilistId: 5, url: 'https://www.netflix.com/title/1' }).length === 0)
pruefe('Titel mit zwei Adressen: nur die ohne Staffel 1 trifft', gefunden({ ...beyblade, anilistId: 900003 }).length === 1)
pruefe('Titel ohne Netflix-Adresse kein Verstoß', gefunden({ ...beyblade, anilistId: 777 }).length === 0)
pruefe('netflixKennungen liest nur Netflix-Verweise', netflixKennungen([{ platform: 'netflix', url: 'https://www.netflix.com/title/81924739' }, { platform: 'disneyplus', url: 'https://x/title/5' }, { platform: 'disneyplus', url: 'https://www.netflix.com/title/7' }, { platform: 'netflix', url: 'https://www.netflix.com/search?q=a' }]).join() === '81924739')

// Halbierte Zählweise (Titipo, 04.12.2026): Netflix zählt 13 + 13, bei uns 26 + 26 — ein Bereich in Netflix-Nummern stünde neben "26".
const titel = (id: number, episodes: number, format = 'TV_SHORT'): Title => ({ id, episodes, format }) as unknown as Title
const an = (gruppe: Record<string, Title[]>) => (kennung: string): Title[] => gruppe[kennung] ?? []
const halb: StaffelListen = {
  '81099976': { staffeln: [{ seq: 1, folgen: 13 }, { seq: 2, folgen: 13 }] }, // Titipo
  '80000001': { staffeln: [{ seq: 1, folgen: 26 }, { seq: 2, folgen: 26 }] }, // Kurzserie, Netflix zählt wie wir
  '80000002': { staffeln: [{ seq: 1, folgen: 13 }, { seq: 2, folgen: 13 }] }, // Reihe aus Kurzserie und Serie
  '80000003': { staffeln: [{ seq: 1, folgen: 12 }, { seq: 2, folgen: 12 }] }, // 24-Folgen-Serie in zwei Staffeln, Netflix zählt wie wir
}
const gruppen = {
  '81099976': [titel(188066, 26), titel(188067, 26)], // gemischt 1: Titipo
  '80000001': [titel(900101, 26), titel(900102, 26)], // einheitlich 1: Katalog passt
  '80000002': [titel(900201, 26), titel(900202, 12, 'TV')], // einheitlich 2: eine Serie dabei, keine halbierte Zählung
  '80000003': [titel(900301, 12, 'TV'), titel(900302, 12, 'TV')], // einheitlich 3
  '80000004': [titel(900401, 26), titel(900402, 26)], // gemischt 2: andere Kurzserie, Liste 13 + 13
}
const halb2: StaffelListen = { ...halb, '80000004': { staffeln: [{ seq: 1, folgen: 13 }, { seq: 2, folgen: 13 }] } }
const titipo = { anilistId: 188066, title: 'Titipo Titipo', platform: 'netflix', url: 'https://www.netflix.com/title/81099976', dubRanges: [{ from: 1, to: 13, dub: true }] }
const halbGefunden = (b: object, l: StaffelListen = halb2): string[] => findeHalbierteZaehlung([b as never], l, () => [], an(gruppen))
const titipoTreffer = halbGefunden(titipo)
pruefe('Titipo: Bereich 1–13 in Netflix-Zählung neben 26 + 26 -> Verstoß mit Bereich und Liste', titipoTreffer.length === 1 && titipoTreffer[0]!.includes('1–13') && titipoTreffer[0]!.includes('13 + 13'), titipoTreffer)
pruefe('zweite Kurzserie mit Liste 13 + 13 -> Verstoß', halbGefunden({ ...titipo, anilistId: 900401, url: 'https://www.netflix.com/title/80000004' }).length === 1)
pruefe('Umrechnungsvermerk nimmt den Verstoß', halbGefunden({ ...titipo, note: `Folgen 1–26 — ${UMRECHNUNGS_VERMERK} Netflix zählt 13 Folgen` }).length === 0)
pruefe('Kurzserie, Liste 26 + 26 (Netflix zählt wie wir): kein Verstoß', halbGefunden({ ...titipo, url: 'https://www.netflix.com/title/80000001' }).length === 0)
pruefe('Kurzserie mit Serie an derselben Adresse: kein Verstoß', halbGefunden({ ...titipo, url: 'https://www.netflix.com/title/80000002' }).length === 0)
pruefe('Serie 12 + 12 gegen Liste 12 + 12: kein Verstoß', halbGefunden({ ...titipo, url: 'https://www.netflix.com/title/80000003' }).length === 0)
pruefe('halbierte Zählweise, ohne Bereiche kein Verstoß', halbGefunden({ ...titipo, dubRanges: undefined }).length === 0)
pruefe('andere Plattform kein Verstoß', halbGefunden({ ...titipo, platform: 'primevideo' }).length === 0)
pruefe('Adresse über den Titel, wenn der Beleg keine url trägt', findeHalbierteZaehlung([{ ...titipo, url: undefined } as never], halb2, (id) => (id === 188066 ? ['81099976'] : []), an(gruppen)).length === 1)
pruefe('Mehrere Bereiche stehen mit Komma getrennt in der Meldung', halbGefunden({ ...titipo, dubRanges: [{ from: 1, to: 5, dub: true }, { from: 7, to: 13, dub: true }] })[0]?.includes('1–5, 7–13') === true)
pruefe('Adresse ohne Titel oder ohne Liste: kein Verstoß', halbGefunden({ ...titipo, url: 'https://www.netflix.com/title/1' }).length === 0 && halbGefunden(titipo, {}).length === 0)
pruefe('Titel ohne Folgenzahl: kein Verstoß', findeHalbierteZaehlung([titipo as never], halb2, () => [], () => [titel(1, 26), { id: 2, format: 'TV_SHORT' } as unknown as Title]).length === 0)
pruefe('nurHalbierteZaehlweisePasst: ungerade Zahl wird aufgerundet (25 gegen 13 passt, gegen 12 nicht, gegen 25 passt der Katalog)', nurHalbierteZaehlweisePasst([titel(1, 25)], [13]) && !nurHalbierteZaehlweisePasst([titel(1, 25)], [12]) && !nurHalbierteZaehlweisePasst([titel(1, 25)], [25]))
pruefe('nurHalbierteZaehlweisePasst: passt auch die halbierte Zahl nicht (26 + 26 gegen 5 + 5), ist es kein Fall der Netflix-Zählung', !nurHalbierteZaehlweisePasst([titel(1, 26), titel(2, 26)], [5, 5]) && nurHalbierteZaehlweisePasst([titel(1, 26), titel(2, 26)], [13, 13]))
pruefe('nurHalbierteZaehlweisePasst: leere Liste und leere Gruppe sind kein Fall', !nurHalbierteZaehlweisePasst([titel(1, 26)], []) && !nurHalbierteZaehlweisePasst([], [13]))

// Anzeige: gemischte Zählweise (Netflix 1–13 neben 26) behauptet eine Lücke, die es nicht gibt; in unserer Zählung (1–26) steht nichts davon da.
const tt = (key: string, params?: Record<string, string | number>): string => (params ? `${key}${JSON.stringify(params)}` : key)
const kurzTitel = { id: 188066, format: 'TV_SHORT', episodes: 26, jpYear: 2018, jpEnd: '2018-03-27', streams: [] } as unknown as Title
const netflixWeg = (bis: number) => ({ platform: 'netflix', url: 'https://www.netflix.com/title/81099976', dub: true, dubRanges: [{ from: 1, to: bis, dub: true }] }) as never
const zeigen = (bis: number, folgen = 26) => {
  const titelMit = { ...kurzTitel, episodes: folgen } as Title
  const pille = folgenAuskunft({ releases: [], title: titelMit, t: tt as never, releaseJePlattform: new Map(), today: '2026-12-04' })(netflixWeg(bis))
  const zeilen = dubZeilenVon({ title: titelMit, t: tt as never, releases: [], today: '2026-12-04' })(netflixWeg(bis))
  return { pille, zeilen }
}
const gemischt = zeigen(13)
pruefe('Anzeige gemischt (Netflix 1–13, Titel 26): behauptet „Nicht im Angebot: 14–26“', gemischt.zeilen.join().includes('14–26'), gemischt)
const einheitlich = zeigen(26)
pruefe('Anzeige einheitlich (unsere Zählung 1–26, Titel 26): Pille 1–26, keine Lücke', einheitlich.pille.includes('1–26') && einheitlich.zeilen.length === 0, einheitlich)
const einheitlich2 = zeigen(12, 12)
pruefe('Anzeige einheitlich, zweite Serie (1–12 bei 12): Pille 1–12, keine Lücke', einheitlich2.pille.includes('1–12') && einheitlich2.zeilen.length === 0, einheitlich2)

// Schreibweg: Liste ab Staffel 2 wird keinem Titel zugeordnet, auch nicht dem einzigen.
const unsere = [{ id: 165159, titel: 'Beyblade X', folgen: 100 }]
const ab2 = [{ seq: 2, name: '', folgen: 49, erste: 1 }]
const z = ordneNachStaffelliste(ab2, unsere)
pruefe('Liste ab Staffel 2: keine Paare, Begründung genannt', z.paare.length === 0 && z.ohneEntsprechung.length === 0 && /Staffel 2/.test(z.problem ?? ''), z)
pruefe('Meldung Staffel 2 Folge 2 landet nirgends', ordneMeldungZu({ folge: 2, staffel: 2 }, unsere, ab2) === null)
const ab1 = [{ seq: 1, name: '', folgen: 100, erste: 1 }]
pruefe('Kontrolle: Liste ab Staffel 1 ordnet weiter zu', ordneMeldungZu({ folge: 2, staffel: 1 }, unsere, ab1)?.folgeInStaffel === 2)
pruefe('Kontrolle: Liste 1 und 3 (Lücke) geht den bisherigen Weg, nicht die neue Sperre', !/beginnt bei Staffel/.test(ordneNachStaffelliste([{ seq: 3, name: '', folgen: 5, erste: 1 }, { seq: 1, name: '', folgen: 5, erste: 1 }], unsere).problem ?? ''))
pruefe('leere Liste: keine Paare und keine Begründung der Sperre', ordneNachStaffelliste([], unsere).paare.length === 0 && ordneNachStaffelliste([], unsere).problem === undefined)

if (fehler) {
  console.error(`FEHL check-handbeleg-anbieter-zaehlung: ${fehler}`)
  process.exit(1)
}
console.log('check-handbeleg-anbieter-zaehlung: Bereiche an Netflix-Listen ab Staffel 2 brauchen die Umrechnung; die Paarung ordnet sie nicht still zu.')
