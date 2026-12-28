/**
 * Zusicherungen zur Anzeige in der Neujahrsnacht (N191, 28.12.2026), mit fester Uhr und erfundenen Titeln:
 * 1. Saison: Der Satz über der Liste zählt als „mit deutscher Fassung oder Ankündigung“ nur solche Serien, auch wenn die Datei vom Vortag alle Japan-Starts trägt.
 * 2. Reihe im Panel: Ein Teil, der erst im neuen Jahr startet, behält am 01.01. sein „ab <Tag>“ und seinen Platz hinter den erschienenen.
 * 3. Kopf der Woche: KW 53 gehört zu 2026, KW 1 beginnt am 04.01.2027; „diese“ und „letzte Woche“ wechseln am Montag um 0 Uhr in Berlin.
 * Aufruf: `tsx pipeline/check-jahreswechsel-anzeige.ts`
 */
import { isDeepStrictEqual } from 'node:util'
import type { FranchiseMember, Release, Title } from '../shared/types.ts'
import { saisonVon } from '../shared/saison.ts'
import { todayIso } from '../shared/time.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { reihenOrdnung } from '../web/src/components/detail/reihen-inhalt.tsx'
import { angabenZeile } from '../web/src/components/detail/reihen-teil.ts'
import { wochenSpanne, wochenTitel } from '../web/src/components/kalender/KalenderKopf.tsx'
import { translate } from '../web/src/lib/i18n.tsx'
import '../web/src/lib/i18n-spaet.ts'
import { saisonHinweis, zeilenDerSaison, type SaisonKatalogTitel } from '../web/src/lib/saison.ts'

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (isDeepStrictEqual(ist, soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}
/** Rechnet `f` mit der Uhr auf `iso`. */
function um<T>(iso: string, f: () => T): T {
  const zurueck = festeUhr(iso)
  try {
    return f()
  } finally {
    zurueck()
  }
}
const SILVESTER = '2026-12-31T22:59:00Z' // 23:59 in Berlin
const NEUJAHR = '2026-12-31T23:30:00Z' // 00:30 in Berlin, UTC noch 2026

console.log('Saison: der Satz über der Liste')
const serie = (id: number, mehr: Partial<Title>): Title => ({ id, slug: `t${id}`, format: 'TV', streams: [], watchLinks: [], ...mehr }) as unknown as Title
const katalog = (id: number, jpStart: string, mehr: Partial<SaisonKatalogTitel> = {}): SaisonKatalogTitel => ({ id, jpStart, ...mehr })
const netflix = [{ platform: 'netflix', url: 'https://www.netflix.com/title/1', dub: true }] as Title['streams']
const titel = [serie(900101, { jpYear: 2026, jpSeason: 'FALL', streams: netflix }), serie(900102, { jpYear: 2027, jpSeason: 'WINTER', streams: netflix }), serie(900103, { jpYear: 2026, jpSeason: 'FALL', streams: netflix })]
const vomVortag = { jp: {}, katalog: [katalog(900111, '2027-01-05'), katalog(900112, '2027-01-08', { angekuendigt: true }), katalog(900113, '2027-01-02'), katalog(900114, '2027-02-01')] }
const satz = (reiter: 'jetzt' | 'zuletzt') => {
  const heute = todayIso() // uhr-echt: die Uhr steht über festeUhr (um)
  const jetzt = saisonVon(heute)
  const saison = reiter === 'jetzt' ? jetzt : ({ jahr: 2026, saison: 'FALL' } as const)
  return saisonHinweis(zeilenDerSaison(titel, new Map<number, Release[]>(), saison, vomVortag, heute), reiter, translate)
}
pruefe('Silvester, 23:59: Herbst 2026, nichts offen', um(SILVESTER, () => satz('jetzt')), '2 Serien dieser Saison mit deutscher Fassung oder Ankündigung, 2 davon schon auf Deutsch.')
pruefe('Neujahr, 00:30: Winter 2027 zählt die offenen getrennt', um(NEUJAHR, () => satz('jetzt')), '2 Serien dieser Saison mit deutscher Fassung oder Ankündigung, 1 davon schon auf Deutsch. Noch offen: 3. Dort kennen wir noch keine deutsche Fassung.')
pruefe('Neujahr, 00:30: der Herbst ist die letzte Saison', um(NEUJAHR, () => satz('zuletzt')), 'Letzte Saison: 2 Serien mit deutscher Fassung oder Ankündigung, 2 davon schon auf Deutsch.')
const nur = (n: number) => zeilenDerSaison([], new Map<number, Release[]>(), { jahr: 2027, saison: 'WINTER' }, { jp: {}, katalog: vomVortag.katalog.slice(0, n) }, '2027-01-01')
pruefe('eine angekündigte neben einer offenen: Einzahl', saisonHinweis(nur(2), 'jetzt', translate), 'Eine Serie dieser Saison mit deutscher Fassung oder Ankündigung. Noch offen: 1. Dort kennen wir noch keine deutsche Fassung.')

console.log('Reihe: künftige Teile')
const teil = (id: number, mehr: Partial<FranchiseMember>): FranchiseMember => ({ id, name: `Teil ${id}`, format: 'TV', episodes: 12, ...mehr }) as FranchiseMember
const reihe = [
  teil(900203, { jpYear: 2027, jpStart: '2027-02-04', deStart: '2027-02-04' }),
  teil(900201, { jpYear: 1999, jpStart: '1999-10-20', jpStatus: 'FINISHED' }),
  teil(900202, { jpYear: 2027, jpStart: '2027-01-01', deStart: '2027-01-01' }),
]
const liste = () => {
  const o = reihenOrdnung(reihe, 'Reihe', translate)
  return o.gruppen.flatMap((g) => g.teile.map((m) => `${m.id} ${angabenZeile(m, o.kuenftig(m), translate)}`))
}
pruefe('Silvester: beide Teile tragen ihren Tag', um(SILVESTER, liste), ['900201 1999 · 12 Fg.', '900202 ab 01.01.2027 · 12 Fg.', '900203 ab 04.02.2027 · 12 Fg.'])
for (const [name, zeit] of [['00:30', NEUJAHR], ['12:00', '2027-01-01T11:00:00Z']] as const) {
  pruefe(`Neujahr, ${name}: nur der heute gestartete verliert ihn`, um(zeit, liste), ['900201 1999 · 12 Fg.', '900202 2027 · 12 Fg.', '900203 ab 04.02.2027 · 12 Fg.'])
}

console.log('Kopf der Woche')
const kopf = (tag: string) => () => [wochenTitel(tag, translate), wochenSpanne(tag)]
pruefe('von Mitte Januar gesehen heißt die Silvesterwoche KW 53', um('2027-01-13T12:00:00Z', kopf('2027-01-01')), ['KW 53', '28. Dezember 2026 – 3. Januar 2027'])
pruefe('von Mitte Dezember gesehen heißt die erste Januarwoche KW 1', um('2026-12-16T12:00:00Z', kopf('2027-01-04')), ['KW 1', '4.–10. Januar 2027'])
pruefe('Sonntag, 23:59 in Berlin: noch diese Woche', um('2027-01-03T22:59:00Z', kopf('2026-12-28'))[0], 'Diese Woche')
pruefe('Montag, 00:30 in Berlin: schon letzte Woche', um('2027-01-03T23:30:00Z', kopf('2026-12-28'))[0], 'Letzte Woche')

if (verletzt) {
  console.error(`\n✖ ${verletzt} Verletzung(en)`)
  process.exit(1)
}
console.log('\n✓ Die Anzeige übersteht den Jahreswechsel')
