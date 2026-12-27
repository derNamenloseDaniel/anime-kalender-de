/**
 * Zusicherung: **Eine Prime-Meldung belegt nur die Seite, auf der sie gelesen wurde** (26.12.2026, `lib/prime-gelesene-seite.ts`).
 * Teil 1 prüft das Urteil je Meldung und Adresse, Teil 2 fährt die Prime-Phase (`09-3-0-prime-meldungen.ts`) gegen eine Kulisse
 * (`AK_ROOT`): Häkchen nur an der gelesenen Seite; Umleitung und gleiche gti behalten es. Eine Meldung von der Suche oder einer gti-Adresse
 * verweist auf die gelesene Seite; taugt die nicht, bleibt der Weg auf der ersten Folge der Liste. Steht eine reine Kanal-Seite schon am Titel,
 * entsteht kein zweiter Weg (27.12.2026).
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

/** Eine lange Seitenkennung (26 Zeichen), wie Prime sie neben der ASIN führt. */
const LANG = '0LANGEKENNUNG0000000000001'

interface PhasenFall {
  id: number
  name: string
  /** Aufgerufene Adresse, gelesene Seite, unsere Folgennummern. */
  meldungen: [string, string | undefined, (number | null)[]][]
  /** Erste Folge der Liste, sonst B0FOLGE001; `null`: die Meldung kennt keine. */
  folge?: string | null
  kanalSeite?: string
  /** Was die Notizen zur Kanal-Seite über Abos und Zugang sagen, je Beleg eine; `titel` für einen anderen Titel, `belegt`: mit zweiter Quelle. */
  angebot?: { notiz: string; titel?: number; belegt?: true }[]
  /** Prime-Wege vor der Phase: Kennung oder ganze Adresse. */
  vorher?: string[]
  /** Seite, die schon als Bezugsweg mit Kanalnamen am Titel steht. */
  bezugsweg?: string
  /** Weitere Handbelege: Adresse und was sie sagen; `titel` für einen anderen Titel. */
  belege?: { url: string; titel?: number; dub?: boolean }[]
  tot?: string
  erwartet: string[]
}

const NUR_KANAL = 'Abos: crunchyrollde, zugang=abo, gti=x'
const OHNE_ANGEBOT: NonNullable<PhasenFall['angebot']> = [{ notiz: '' }]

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
  { id: 900704, name: 'Meldung von der Suche: der Weg zeigt auf die gelesene Seite, nicht auf die erste Folge', meldungen: [[suche('eins'), 'B0SEITEDDD', [1, 2]]], erwartet: ['B0SEITEDDD:de'] },
  { id: 900705, name: 'Meldung von der gti-Adresse: ebenso', meldungen: [[gtiAdresse(3), 'B0SEITEEEE', [1, 2]]], erwartet: ['B0SEITEEEE:de'] },
  { id: 900709, name: 'lange Seitenkennung (26 Zeichen): ebenso', meldungen: [[gtiAdresse(4), LANG, [null]]], erwartet: [`${LANG}:de`] },
  { id: 900710, name: 'zwei Staffeln unter einer gti-Adresse: zwei gelesene Seiten', meldungen: [[gtiAdresse(5), 'B0STAFFELA', [1, 2]], [gtiAdresse(5), 'B0STAFFELB', [3, 4]]], erwartet: ['B0STAFFELA:de', 'B0STAFFELB:de'] },
  { id: 900711, name: 'die gelesene Seite ist schon ein Weg: kein zweiter auf die erste Folge (Sankarea)', vorher: ['B0ANDERERW', 'B0SCHONDAA'], meldungen: [[gtiAdresse(6), 'B0SCHONDAA', [1, 2]]], erwartet: ['B0ANDERERW:-', 'B0SCHONDAA:de'] },
  { id: 900712, name: 'abgeschnittene Kennung ist keine Seite: erste Folge', meldungen: [[gtiAdresse(7), 'amzn1.dv.gti.234d22cb-bca3-4855-b0f7-04a', [1]]], erwartet: ['B0FOLGE001:de'] },
  { id: 900713, name: 'Kennung mit elf Zeichen ist keine Seite: erste Folge', meldungen: [[suche('elf'), 'B0ELFZEICHE', [1]]], erwartet: ['B0FOLGE001:de'] },
  { id: 900714, name: 'Kanal-Seite ohne zweite Quelle: erste Folge, damit der Titel sein Deutsch nicht verliert (Haikyu!!)', meldungen: [[gtiAdresse(8), 'B0KANALSEI', [1, 2]]], kanalSeite: 'B0KANALSEI', erwartet: ['B0FOLGE001:-'] },
  { id: 900715, name: 'die Seite steht laut Handbeleg auch bei einem anderen Titel: erste Folge (Attack on Titan Staffel 3)', meldungen: [[gtiAdresse(9), 'B0GETEILTT', [1, 2]]], belege: [{ url: 'B0GETEILTT' }, { url: 'B0GETEILTT', titel: 900799 }], erwartet: ['B0FOLGE001:de'] },
  { id: 900716, name: 'ein Handbeleg verneint die Seite: erste Folge', meldungen: [[suche('nein'), 'B0VERNEINT', [1, 2]]], belege: [{ url: 'B0VERNEINT', dub: false }], erwartet: ['B0FOLGE001:de'] },
  { id: 900717, name: 'die Seite ist tot: erste Folge', meldungen: [[suche('tot'), 'B0TOTESEIT', [1, 2]]], tot: 'B0TOTESEIT', erwartet: ['B0FOLGE001:de'] },
  { id: 900720, name: 'die Seite steht schon als Bezugsweg mit Kanalnamen da: erste Folge (Ikki Tousen)', meldungen: [[suche('bezug'), 'B0BEZUGSWE', [1, 2]]], bezugsweg: 'B0BEZUGSWE', erwartet: ['B0FOLGE001:de'] },
  { id: 900721, name: 'ein Bezugsweg auf eine andere Seite stört nicht', meldungen: [[suche('andere'), 'B0EIGENESE', [1, 2]]], bezugsweg: 'B0ANDEREBE', erwartet: ['B0EIGENESE:de'] },
  { id: 900718, name: 'die erste Folge ist gesperrt: die Seite legt keinen zusätzlichen Weg an', vorher: ['B0SCHONDAB'], folge: 'B0FOLGE718', meldungen: [[suche('zu'), 'B0NEUESEIT', [1, 2]]], belege: [{ url: 'B0FOLGE718', dub: false }], erwartet: ['B0SCHONDAB:-'] },
  { id: 900724, name: 'reine Kanal-Seite, ihre gti-Adresse ist schon ein Weg: kein zweiter auf die erste Folge (The Detective Is Already Dead Staffel 2)', vorher: [gtiAdresse(11)], meldungen: [[gtiAdresse(11), 'B0KANALGTI', [1, 2]]], kanalSeite: 'B0KANALGTI', angebot: [{ notiz: NUR_KANAL }], erwartet: [`detail?gti=${GTI(11)}:-`] },
  { id: 900725, name: 'reine Kanal-Seite ist selbst schon ein Weg: ebenso (Black Butler Public School Arc)', vorher: ['B0KANALWEG'], meldungen: [[gtiAdresse(12), 'B0KANALWEG', [1, 2]]], kanalSeite: 'B0KANALWEG', angebot: [{ notiz: NUR_KANAL }, { notiz: 'Abos: animedigitalde, crunchyrollde, zugang=abo' }], erwartet: ['B0KANALWEG:-'] },
  { id: 900726, name: 'die Kanal-Seite ist auch zu kaufen: der zweite Weg steht für den Kauf (NieR:Automata)', vorher: ['B0KANALKAU'], meldungen: [[gtiAdresse(13), 'B0KANALKAU', [1, 2]]], kanalSeite: 'B0KANALKAU', angebot: [{ notiz: NUR_KANAL }, { notiz: 'Abos: crunchyrollde, zugang=abo_und_kauf, gti=x' }], erwartet: ['B0KANALKAU:-', 'B0FOLGE001:-'] },
  { id: 900727, name: 'der Titel läuft auch im Prime-Abo: der zweite Weg bleibt', vorher: ['B0AUCHPRIM'], meldungen: [[gtiAdresse(14), 'B0AUCHPRIM', [1, 2]]], kanalSeite: 'B0AUCHPRIM', angebot: [{ notiz: 'Abos: crunchyrollde, Prime, zugang=abo' }], erwartet: ['B0AUCHPRIM:-', 'B0FOLGE001:-'] },
  { id: 900728, name: 'der Titel läuft kostenlos mit Werbung (FVOD): der zweite Weg bleibt', vorher: ['B0AUCHFVOD'], meldungen: [[gtiAdresse(15), 'B0AUCHFVOD', [1, 2]]], kanalSeite: 'B0AUCHFVOD', angebot: [{ notiz: 'Abos: FVOD, crunchyrollde, zugang=abo' }], erwartet: ['B0AUCHFVOD:-', 'B0FOLGE001:-'] },
  { id: 900729, name: 'die Notiz nennt kein Abo: nicht gewusst, der zweite Weg bleibt', vorher: ['B0OHNEABOS'], meldungen: [[gtiAdresse(16), 'B0OHNEABOS', [1, 2]]], kanalSeite: 'B0OHNEABOS', angebot: [{ notiz: 'Abos: keine Angabe, zugang=abo' }], erwartet: ['B0OHNEABOS:-', 'B0FOLGE001:-'] },
  { id: 900730, name: 'die Notiz nennt keinen Zugang: nicht gewusst, der zweite Weg bleibt', vorher: ['B0OHNEZUGA'], meldungen: [[gtiAdresse(17), 'B0OHNEZUGA', [1, 2]]], kanalSeite: 'B0OHNEZUGA', angebot: [{ notiz: 'Abos: crunchyrollde' }], erwartet: ['B0OHNEZUGA:-', 'B0FOLGE001:-'] },
  { id: 900731, name: 'weder Seite noch aufgerufene Adresse stehen am Titel: die erste Folge bleibt sein Prime-Weg', vorher: ['B0ANDERERB'], meldungen: [[gtiAdresse(18), 'B0KANALNEU', [1, 2]]], kanalSeite: 'B0KANALNEU', angebot: [{ notiz: NUR_KANAL }], erwartet: ['B0ANDERERB:-', 'B0FOLGE001:-'] },
  { id: 900732, name: 'nur ein anderer Titel kennt die Seite als reine Kanal-Seite: der zweite Weg bleibt', vorher: ['B0FREMDKAN'], meldungen: [[gtiAdresse(19), 'B0FREMDKAN', [null]]], kanalSeite: 'B0FREMDKAN', angebot: [{ notiz: NUR_KANAL, titel: 900799 }], erwartet: ['B0FREMDKAN:-', 'B0FOLGE001:de'] },
  { id: 900733, name: 'von einer Titelseite gemeldet: die aufgerufene Adresse bleibt ein eigener Weg', vorher: ['B0KANALTIT'], meldungen: [[gp('B0AUFGERUG'), 'B0KANALTIT', [1, 2]]], kanalSeite: 'B0KANALTIT', angebot: [{ notiz: NUR_KANAL }], erwartet: ['B0KANALTIT:-', 'B0AUFGERUG:-'] },
  { id: 900734, name: 'Kanal-Seite mit zweiter Quelle: der neue Weg zeigt auf sie und bleibt (To Love-Ru: Trouble)', vorher: [gtiAdresse(20)], meldungen: [[gtiAdresse(20), 'B0KANALBEL', [1, 2]]], kanalSeite: 'B0KANALBEL', angebot: [{ notiz: NUR_KANAL, belegt: true }], erwartet: [`detail?gti=${GTI(20)}:-`, 'B0KANALBEL:de'] },
  { id: 900722, name: 'Meldung ohne erste Folge legt weiter keinen Weg an', meldungen: [[suche('ohne'), 'B0OHNEFOLG', [1, 2]]], folge: null, erwartet: [] },
  { id: 900723, name: 'die Seite trägt nur einen Handbeleg dieses Titels: der Weg zeigt auf sie', meldungen: [[suche('eigen'), 'B0EIGENHAN', [1, 2]]], belege: [{ url: 'B0EIGENHAN' }], erwartet: ['B0EIGENHAN:de'] },
  { id: 900719, name: 'aufgerufene Titelseite: es bleibt die aufgerufene Adresse', meldungen: [[dp('B0AUFGERUF'), 'B0GELESENN', [1, 2]]], erwartet: ['B0AUFGERUF:de'] },
  { id: 900706, name: 'Suche ohne gelesene Seite (Altbestand): wie bisher', meldungen: [[suche('zwei'), undefined, [1, 2]]], erwartet: ['B0FOLGE001:de'] },
  { id: 900707, name: 'zwei andere Staffeln unter einer Adresse: kein Häkchen', meldungen: [[gp('B0MEHRFACC'), 'B0TEILEINS', [1, 2]], [gp('B0MEHRFACC'), 'B0TEILZWEI', [3, 4]]], erwartet: ['B0MEHRFACC:-'] },
] as PhasenFall[]

async function pruefePhase(): Promise<void> {
  schreibe(join('data', 'dub-confirmed.yaml'), '# leer\n')
  const zugeordnet = phasenFaelle.flatMap((f) =>
    f.meldungen.map(([url, seite, unsere], i) => [`${url}#${i}`, { ...meldung(seite, unsere), titleId: f.id, asin: f.folge === undefined ? 'B0FOLGE001' : f.folge }] as const),
  )
  schreibe(join('data', 'prime-zugeordnet.json'), JSON.stringify(Object.fromEntries(zugeordnet)))
  schreibe(join('data', 'amazon-gti-belegt.json'), JSON.stringify({ 'amazon:b0gleichaa': GTI(1), 'amazon:b0gleichbb': GTI(1) }))
  const { uebernehmePrimeMeldungen } = await import('./bau/09-3-0-prime-meldungen.ts')
  const { dubKey } = await import('./lib/dub-confirmed.ts')
  const kanal = phasenFaelle.filter((f) => f.kanalSeite).flatMap((f) =>
    (f.angebot ?? OHNE_ANGEBOT).map((a) => {
      const b = beleg(a.titel ?? f.id, gp(f.kanalSeite!), f.kanalSeite)
      return { ...b, note: `${b.note}, ${a.notiz} — ACHTUNG: Kanal-Titel`, ...(a.belegt ? {} : { kanalOhneBeleg: true as const }) }
    }),
  )
  /* Ein jüngerer Beleg zu einer anderen Seite, sonst überspringt die Phase die Adresse des letzten Belegs. */
  const juenger = phasenFaelle.filter((f) => f.kanalSeite || f.belege).map((f) => beleg(f.id, gp('B0ANDEREXX')))
  const weitere = phasenFaelle.flatMap((f) => (f.belege ?? []).map((b) => ({ ...beleg(b.titel ?? f.id, gp(b.url)), dub: b.dub ?? true })))
  const tot = new Set(phasenFaelle.flatMap((f) => (f.tot ? [gp(f.tot)] : [])))
  const wege = (f: PhasenFall) => (f.vorher ?? []).map((asin) => ({ platform: 'primevideo', url: asin.startsWith('https:') ? asin : gp(asin) }))
  const titles = new Map<number, Title>(phasenFaelle.map((f) => [f.id, { id: f.id, slug: `gelesen-${f.id}`, streams: wege(f), ...(f.bezugsweg ? { watchLinks: [{ name: 'Aniverse', url: 'https://aniverse.example/x', kind: 'stream' }, { name: 'Amazon Prime (Crunchyroll)', url: dp(f.bezugsweg), kind: 'stream' }] } : {}) } as unknown as Title]))
  uebernehmePrimeMeldungen({
    titles,
    checks: new Map(juenger.map((c) => [dubKey(c.anilistId, c.platform), c])),
    alleChecks: [...kanal, ...weitere, ...juenger],
    lautPruefungTot: (url) => tot.has(url),
    checksJePlattform: new Map(),
  })
  for (const f of phasenFaelle) {
    const danach = titles.get(f.id)!.streams.map((s) => `${s.url.split('/').pop()}:${s.dub === true ? 'de' : '-'}`)
    erwarte(f.name, danach, f.erwartet)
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
