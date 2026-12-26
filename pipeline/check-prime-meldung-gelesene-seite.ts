/**
 * Zusicherung: **Eine Prime-Meldung belegt nur die Seite, auf der sie gelesen wurde** (26.12.2026, `lib/prime-gelesene-seite.ts`).
 * Teil 1 prüft das Urteil je Meldung und Adresse, Teil 2 fährt die Prime-Phase (`09-3-0-prime-meldungen.ts`) gegen eine Kulisse
 * (`AK_ROOT`): Häkchen nur an der gelesenen Seite; Umleitung, gleiche gti und die erste Folge einer Meldung von der Suche behalten es.
 * Läuft in `check:logic`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import type { Title } from '../shared/types.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'prime-gelesene-seite-'))
process.env.AK_ROOT = kulisse
const schreibe = (pfad: string, inhalt: string) => {
  mkdirSync(dirname(join(kulisse, pfad)), { recursive: true })
  writeFileSync(join(kulisse, pfad), inhalt)
}
const dp = (asin: string) => `https://www.amazon.de/dp/${asin}`
const gp = (asin: string) => `https://www.amazon.de/gp/video/detail/${asin}`
const suche = (wort: string) => `https://www.amazon.de/s?k=${wort}&i=instant-video`
const GTI = (n: number) => `amzn1.dv.gti.0000000${n}-0000-0000-0000-000000000000`
const gtiAdresse = (n: number) => `https://watch.amazon.de/detail?gti=${GTI(n)}`

const meldung = (seite: string | null | undefined, unsere: (number | null)[] = [1, 2], plattform = 'primevideo') => ({
  plattform,
  seite,
  folgen: unsere.map((u) => ({ unsere: u, sprachen: ['Deutsch', 'Japanisch'] })),
})
const beleg = (anilistId: number, url: string | undefined, seite?: string, platform = 'primevideo') =>
  ({ anilistId, platform, url, note: seite ? `Tonspuren: Deutsch — Amazon-Seite ${seite}: alle 12 Folgen geprüft` : 'x', checkedAt: '2026-12-01' }) as DubCheck

const fehler: string[] = []
let faelle = 0
function erwarte(name: string, ist: unknown, soll: unknown): void {
  faelle++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

/** Teil 1: das Urteil. */
async function pruefeUrteil(): Promise<void> {
  const { baueSeitenUrteil } = await import('./lib/prime-gelesene-seite.ts')
  const meldungen = {
    /* Adresse, die auch selbst gelesen wurde; darunter eine zweite Staffel (Monster Rancher). */
    [`${gp('B0SELBSTAA')}#0`]: meldung('B0SELBSTAA'),
    [`${gp('B0SELBSTAA')}#1`]: meldung('B0STAFFEL1'),
    /* Umgeleitet: unter ihr immer dieselbe andere Seite. */
    [`${dp('B0UMLEITAA')}#0`]: meldung('B0ZIELAAAA'),
    [`${gp('B0UMLEITAA')}#1`]: meldung('B0ZIELAAAA'),
    /* Zwei verschiedene andere Seiten. */
    [`${gp('B0MEHRFACH')}#0`]: meldung('B0TEILEINS'),
    [`${gp('B0MEHRFACH')}#1`]: meldung('B0TEILZWEI'),
    /* Nur ein Handbeleg weiß, dass die Adresse selbst eine Seite ist. */
    [`${gp('B0HANDSEIT')}#0`]: meldung('B0STAFFEL1'),
    /* Eine Meldung ohne Seite und eine anderer Anbieter zählen nicht als gelesen. */
    [`${gp('B0UMLEITBB')}#0`]: meldung(null),
    [`${gp('B0UMLEITBB')}#1`]: meldung('B0ANDERSWO', [1], 'adn'),
    [`${gp('B0UMLEITBB')}#2`]: meldung('B0ZIELBBBB'),
  }
  const belege = [
    beleg(900601, gp('B0HANDSEIT'), 'B0HANDSEIT'),
    beleg(900602, gp('B0UMLEITAA'), 'B0ZIELAAAA'),
    beleg(900603, gp('B0UMLEITBB'), 'B0UMLEITBB', 'netflix'),
    beleg(900604, gp('B0UMLEITBB')),
    beleg(900605, undefined, 'B0UMLEITBB'),
  ]
  const gti = { 'amazon:b0gleichaa': GTI(1), 'amazon:b0gleichbb': GTI(1), 'amazon:b0gleichcc': GTI(2) }
  const gilt = baueSeitenUrteil(meldungen, belege, gti)

  erwarte('die gelesene Seite selbst', gilt(meldung('B0SELBSTAA'), gp('B0SELBSTAA')), true)
  erwarte('die gelesene Seite in anderer Schreibweise', gilt(meldung('B0SELBSTAA'), dp('B0SELBSTAA')), true)
  erwarte('andere Staffel unter einer Adresse, die selbst gelesen wurde', gilt(meldung('B0STAFFEL1'), gp('B0SELBSTAA')), false)
  erwarte('Umleitung: immer dieselbe andere Seite', gilt(meldung('B0ZIELAAAA'), gp('B0UMLEITAA')), true)
  erwarte('Umleitung ohne zugeordnete Folge belegt nichts', gilt(meldung('B0ZIELAAAA', [null]), gp('B0UMLEITAA')), false)
  erwarte('Umleitung: eine zugeordnete Folge genügt', gilt(meldung('B0ZIELAAAA', [null, 4, null]), gp('B0UMLEITAA')), true)
  erwarte('Umleitung, aber diese Meldung las eine dritte Seite', gilt(meldung('B0DRITTESS'), gp('B0UMLEITAA')), false)
  erwarte('zwei andere Seiten: erste', gilt(meldung('B0TEILEINS'), gp('B0MEHRFACH')), false)
  erwarte('zwei andere Seiten: zweite', gilt(meldung('B0TEILZWEI'), gp('B0MEHRFACH')), false)
  erwarte('der Handbeleg nennt die Adresse als gelesene Seite', gilt(meldung('B0STAFFEL1'), gp('B0HANDSEIT')), false)
  erwarte('Meldung ohne Seite, anderer Anbieter und Beleg ohne Seite sind keine Lesung', gilt(meldung('B0ZIELBBBB'), gp('B0UMLEITBB')), true)
  erwarte('nie aufgerufene Adresse', gilt(meldung('B0ZIELAAAA'), gp('B0UNBEKANN')), false)
  erwarte('gleiche gti: zwei Adressen, eine Ausgabe', gilt(meldung('B0GLEICHAA', [null]), gp('B0GLEICHBB')), true)
  erwarte('verschiedene gti', gilt(meldung('B0GLEICHAA'), gp('B0GLEICHCC')), false)
  erwarte('gti nur an einer der beiden', [gilt(meldung('B0GLEICHAA'), gp('B0OHNEGTIA')), gilt(meldung('B0OHNEGTIA'), gp('B0GLEICHAA'))], [false, false])
  erwarte('gti in der Adresse, gleiche Ausgabe', gilt(meldung('B0GLEICHAA', [null]), gtiAdresse(1)), true)
  erwarte('gti in der Adresse, andere Ausgabe', gilt(meldung('B0GLEICHAA'), gtiAdresse(2)), false)
  erwarte('ohne gelesene Seite gilt die Adresse', [gilt(meldung(null), gp('B0SELBSTAA')), gilt(meldung(undefined), gp('B0SELBSTAA'))], [true, true])
  erwarte('anderer Anbieter bleibt unberührt', gilt(meldung('MOV', [1], 'adn'), 'https://animationdigitalnetwork.com/de/video/1'), true)
  erwarte('ohne Adresse gibt es nichts zu sperren', gilt(meldung('B0STAFFEL1'), null), true)
  const vonDerSuche = { ...meldung('B0ZIELAAAA', [null]), asin: 'B0FOLGE001' }
  erwarte('die erste Folge der gelesenen Liste', gilt(vonDerSuche, gp('B0FOLGE001')), true)
  erwarte('eine andere Folge nicht', gilt(vonDerSuche, gp('B0FOLGE002')), false)
}

/** Teil 2: die Phase. `erwartet` sind die Prime-Wege danach als „Kennung:Häkchen“. */
const phasenFaelle = [
  {
    id: 900701,
    name: 'Kanal-Seite selbst gelesen, darunter eine andere Staffel: der Weg bleibt, ohne Häkchen (Monster Rancher)',
    meldungen: [[gp('B0EIGENEAA'), 'B0EIGENEAA', [1, 2]], [gp('B0EIGENEAA'), 'B0STAFFEL1', [null]]],
    kanalSeite: 'B0EIGENEAA',
    erwartet: ['B0EIGENEAA:-'],
  },
  {
    id: 900708,
    name: 'nur der Handbeleg hat die Adresse selbst gelesen: kein Häkchen von der einen anderen Seite (A Wild Last Boss Appeared! Staffel 2)',
    meldungen: [[gp('B0EIGENEBB'), 'B0STAFFEL1', [1]]],
    kanalSeite: 'B0EIGENEBB',
    erwartet: ['B0EIGENEBB:-'],
  },
  { id: 900702, name: 'umgeleitete Adresse behält Deutsch', meldungen: [[gp('B0UMLEITCC'), 'B0ZIELCCCC', [1, 2]]], erwartet: ['B0UMLEITCC:de'] },
  { id: 900703, name: 'gleiche gti behält Deutsch, auch ohne zugeordnete Folge', meldungen: [[gp('B0GLEICHBB'), 'B0GLEICHAA', [null]]], erwartet: ['B0GLEICHBB:de'] },
  { id: 900704, name: 'Meldung von der Suche: die erste Folge der gelesenen Liste behält Deutsch', meldungen: [[suche('eins'), 'B0SEITEDDD', [1, 2]]], erwartet: ['B0FOLGE001:de'] },
  { id: 900705, name: 'Meldung von der gti-Adresse: ebenso', meldungen: [[gtiAdresse(3), 'B0SEITEEEE', [1, 2]]], erwartet: ['B0FOLGE001:de'] },
  { id: 900706, name: 'Suche ohne gelesene Seite (Altbestand): wie bisher', meldungen: [[suche('zwei'), undefined, [1, 2]]], erwartet: ['B0FOLGE001:de'] },
  { id: 900707, name: 'zwei andere Staffeln unter einer Adresse: kein Häkchen', meldungen: [[gp('B0MEHRFACC'), 'B0TEILEINS', [1, 2]], [gp('B0MEHRFACC'), 'B0TEILZWEI', [3, 4]]], erwartet: ['B0MEHRFACC:-'] },
] as { id: number; name: string; meldungen: [string, string | undefined, (number | null)[]][]; kanalSeite?: string; erwartet: string[] }[]

async function pruefePhase(): Promise<void> {
  schreibe(join('data', 'dub-confirmed.yaml'), '# leer\n')
  const zugeordnet = phasenFaelle.flatMap((f) =>
    f.meldungen.map(([url, seite, unsere], i) => [`${url}#${i}`, { ...meldung(seite, unsere), titleId: f.id, asin: 'B0FOLGE001' }] as const),
  )
  schreibe(join('data', 'prime-zugeordnet.json'), JSON.stringify(Object.fromEntries(zugeordnet)))
  schreibe(join('data', 'amazon-gti-belegt.json'), JSON.stringify({ 'amazon:b0gleichaa': GTI(1), 'amazon:b0gleichbb': GTI(1) }))
  const { uebernehmePrimeMeldungen } = await import('./bau/09-3-0-prime-meldungen.ts')
  const { dubKey } = await import('./lib/dub-confirmed.ts')
  const kanal = phasenFaelle.filter((f) => f.kanalSeite).map((f) => ({ ...beleg(f.id, gp(f.kanalSeite!), f.kanalSeite), kanalOhneBeleg: true as const }))
  /* Ein jüngerer Beleg zu einer anderen Seite, sonst überspringt die Phase die Adresse des letzten Belegs. */
  const juenger = kanal.map((c) => beleg(c.anilistId, gp('B0ANDEREXX')))
  const titles = new Map<number, Title>(phasenFaelle.map((f) => [f.id, { id: f.id, slug: `gelesen-${f.id}`, streams: [] } as unknown as Title]))
  uebernehmePrimeMeldungen({
    titles,
    checks: new Map(juenger.map((c) => [dubKey(c.anilistId, c.platform), c])),
    alleChecks: [...kanal, ...juenger],
    lautPruefungTot: () => false,
    checksJePlattform: new Map(),
  })
  for (const f of phasenFaelle) {
    const wege = titles.get(f.id)!.streams.map((s) => `${s.url.split('/').pop()}:${s.dub === true ? 'de' : '-'}`)
    erwarte(f.name, wege, f.erwartet)
  }
}

try {
  await pruefeUrteil()
  await pruefePhase()
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
if (fehler.length) {
  console.error(`FEHL check-prime-meldung-gelesene-seite:\n  ${fehler.join('\n  ')}`)
  process.exit(1)
}
console.log(`check-prime-meldung-gelesene-seite: ${faelle} Fälle ok.`)
