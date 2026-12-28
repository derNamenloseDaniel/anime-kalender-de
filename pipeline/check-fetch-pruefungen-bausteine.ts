/**
 * Bausteine des Abholers `fetch-pruefungen.ts` nach der Zerlegung (N-204), einzeln mit festen Werten (die Verdrahtung am echten Aufrufer
 * belegt `check-fetch-pruefungen-nahtstellen.ts`). Dateien entstehen nur in einer Wegwerf-Wurzel (`AK_ROOT`).
 *  - ordneNachFolgentitel: Nebenausgabe nur bei genau einem Titel der Art, der nicht schon zugeordnet ist.
 *  - merkeAnbieterStruktur: eigene Staffeln des Anbieters gewinnen; ohne sie wird nur die Folgenzahl gemerkt und ein vorhandener Eintrag bleibt.
 *  - ordneNachAnbieterStaffeln: ein überzähliger Titel gilt als geführt, wenn der Anbieter genug Platz hat (Haikyu!! TO THE TOP, 10.09.2026).
 *  - sammleAmazonGti, ergaenzeVorschlagsAdressen, kopfZeilenDerGruppe, urteilsZeilenDerGruppe, berichteLauf: je ein Fall mit Zahl.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'fetch-pruefungen-bausteine-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data'), { recursive: true })
mkdirSync(join(wurzel, 'extension'), { recursive: true })
const fehler: string[] = []
const gleich = (was: string, ist: unknown, soll: unknown) => {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${was}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

try {
  const { ordneNachFolgentitel } = await import('./lib/folgentitel-nebenausgabe.ts')
  const { merkeAnbieterStruktur } = await import('./lib/anbieter-struktur-merken.ts')
  const { ordneNachAnbieterStaffeln } = await import('./lib/pruefungen-nicht-gefuehrt.ts')
  const { sammleAmazonGti } = await import('./lib/amazon-gti-sammeln.ts')
  const { ergaenzeVorschlagsAdressen } = await import('./lib/pruefungen-adressen-ergaenzen.ts')
  const { kopfZeilenDerGruppe } = await import('./lib/pruefungen-eintrag-kopf.ts')
  const { urteilsZeilenDerGruppe } = await import('./lib/pruefungen-eintrag.ts')
  const { berichteLauf } = await import('./lib/pruefungen-bericht.ts')
  const { schluesselAdresse } = await import('./lib/zuordnung.ts')
  const { neuerZaehler } = await import('./lib/unbekannte-seite.ts')
  type Pruefung = import('./lib/pruefungen-hilfen.ts').Pruefung

  const meldung = (extra: Partial<Pruefung> = {}): Pruefung => ({
    id: 1,
    plattform: 'netflix',
    url: 'https://www.netflix.com/title/81152346',
    sprachen: null,
    befund: 'dub',
    titel: null,
    folgen: 12,
    folge_nr: null,
    staffel: null,
    staffeln: null,
    serientitel: null,
    notiz: null,
    teil_von: null,
    teil_bis: null,
    gemeldet_am: '2026-10-18T10:00:00.000Z',
    ...extra,
  })

  /* ordneNachFolgentitel: Reihe aus TV, OVA und TV unter einer Adresse; drei Kandidaten, der richtige in der Mitte. */
  const liste = [
    { id: 1, titleDe: 'Reihe', format: 'TV' },
    { id: 2, titleDe: 'Reihe Nebenausgabe', format: 'OVA' },
    { id: 3, titleDe: 'Reihe 2', format: 'TV' },
  ]
  const nachUrl = new Map([[schluesselAdresse(meldung().url), [1, 2, 3]]])
  const ova = meldung({ folge: 'Reihe OVA' })
  gleich('Folgentitel OVA, Auftrag Titel 1', ordneNachFolgentitel([ova], ova, [1], liste, nachUrl), [2])
  gleich('Folgentitel OVA, Titel schon zugeordnet', ordneNachFolgentitel([ova], ova, [2], liste, nachUrl), undefined)
  gleich('Folgentitel ohne Art', ordneNachFolgentitel([meldung({ folge: 'Folge 26' })], ova, [1], liste, nachUrl), undefined)
  gleich('Folgentitel OVA ohne Kennungen', ordneNachFolgentitel([ova], ova, [], liste, nachUrl), undefined)
  const zweiOva = [...liste, { id: 4, titleDe: 'Reihe OVA 2', format: 'OVA' }]
  const nachUrl4 = new Map([[schluesselAdresse(meldung().url), [1, 2, 3, 4]]])
  gleich('Folgentitel OVA, zwei Kandidaten', ordneNachFolgentitel([ova], ova, [1], zweiOva, nachUrl4), undefined)

  /* merkeAnbieterStruktur */
  const staffeln = [{ seq: 1, name: 'Staffel 1', folgen: 25, erste: 1 }]
  const struktur: Record<string, unknown> = {}
  merkeAnbieterStruktur({ p: meldung(), anbieterStaffeln: undefined, anbieterStruktur: struktur, heute: '2026-12-12', gruppe: [meldung({ folgen: 9 }), meldung({ folgen: 36 })] })
  gleich('nur Folgenzahl', struktur['81152346'], { staffeln: [{ seq: 1, name: 'Staffel 1', folgen: 36, erste: 1 }], gemeldetAm: '2026-12-12', nurFolgenzahl: true })
  merkeAnbieterStruktur({ p: meldung(), anbieterStaffeln: undefined, anbieterStruktur: struktur, heute: '2026-12-13', gruppe: [meldung({ folgen: 5 })] })
  gleich('vorhandener Eintrag bleibt', (struktur['81152346'] as { gemeldetAm: string }).gemeldetAm, '2026-12-12')
  merkeAnbieterStruktur({ p: meldung(), anbieterStaffeln: staffeln, anbieterStruktur: struktur, heute: '2026-12-14', gruppe: [meldung()] })
  gleich('eigene Staffeln des Anbieters gewinnen', struktur['81152346'], { staffeln, gemeldetAm: '2026-12-14' })
  const leer: Record<string, unknown> = {}
  merkeAnbieterStruktur({ p: meldung({ url: 'https://www.amazon.de/dp/B0TESTSTAFF' }), anbieterStaffeln: staffeln, anbieterStruktur: leer, heute: '2026-12-14', gruppe: [meldung()] })
  gleich('Seite ohne Netflix-Kennung merkt nichts', leer, {})
  merkeAnbieterStruktur({ p: meldung(), anbieterStaffeln: undefined, anbieterStruktur: leer, heute: '2026-12-14', gruppe: [meldung({ folgen: null })] })
  gleich('ohne Folgenzahl merkt nichts', leer, {})

  /* ordneNachAnbieterStaffeln: der Anbieter führt eine Staffel; unsere drei Titel haben 25, 2 und 3 Folgen (zwei ohne Entsprechung). */
  const unsere = (a: number, b: number, c: number) => [{ id: 10, titel: 'A', folgen: a }, { id: 11, titel: 'B', folgen: b }, { id: 12, titel: 'C', folgen: c }]
  const staffelVon = (folgen: number) => [{ seq: 1, name: 'Staffel 4', folgen, erste: 1 }]
  gleich('Summe passt (30 gegen 25+2+3): Titel gelten als in der Staffel zusammengefasst, keiner fehlt', [...ordneNachAnbieterStaffeln({ anbieterStaffeln: staffelVon(30), staffeln: unsere(25, 2, 3) }).nichtGefuehrt], [])
  gleich('Anbieter 27 Folgen gegen 25+2+12: die zwei übrigen Titel führt er nicht', [...ordneNachAnbieterStaffeln({ anbieterStaffeln: staffelVon(27), staffeln: unsere(25, 2, 12) }).nichtGefuehrt].sort(), [11, 12])
  gleich('ohne Anbieterstaffeln', [...ordneNachAnbieterStaffeln({ anbieterStaffeln: undefined, staffeln: unsere(13, 2, 12) }).nichtGefuehrt], [])

  /* hatGemessenesJa: Disney+ -138503, Ja Folgen 1–10; ein Staffel-Nein ohne Adresse darf den Weg nicht löschen (Issue 7671). */
  const { hatGemessenesJa } = await import('./lib/beleg-nicht-gefuehrt.ts')
  const jaBelege = [{ anilistId: -138503, platform: 'disneyplus', dub: true, dubRanges: [{ dub: true }] }]
  gleich('Ja bei Disney+: gemessenes Ja gefunden', hatGemessenesJa(jaBelege, -138503, 'disneyplus'), true)
  gleich('Ja nur bei Disney+: anderer Anbieter zählt nicht', hatGemessenesJa(jaBelege, -138503, 'netflix'), false)
  gleich('Ja nur für diesen Titel', hatGemessenesJa(jaBelege, 5, 'disneyplus'), false)
  gleich('Nein oder Messung ohne Ja zählt nicht', hatGemessenesJa([{ anilistId: 5, platform: 'disneyplus', available: false }, { anilistId: 5, platform: 'disneyplus', dub: false }, { anilistId: 5, platform: 'disneyplus', dubRanges: [{ dub: false }] }], 5, 'disneyplus'), false)

  /* sammleAmazonGti */
  const GTI = 'amzn1.dv.gti.aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
  const prime = meldung({ plattform: 'primevideo', seiten_kennung: 'B0TESTSTAFF', notiz: `Amazon-Seite B0TESTSTAFF gti=${GTI}` })
  const gtiDatei = join(wurzel, 'data/amazon-gti-belegt.json')
  sammleAmazonGti({ pruefungen: [prime], TROCKEN: true })
  gleich('gti im Trockenlauf', existsSync(gtiDatei), false)
  sammleAmazonGti({ pruefungen: [meldung({ ...prime, plattform: 'netflix' }), meldung({ ...prime, seiten_kennung: 'kurz' }), meldung({ ...prime, notiz: 'ohne' })], TROCKEN: false })
  gleich('gti: keine Prime-Seite, keine Kennung, keine gti', existsSync(gtiDatei), false)
  sammleAmazonGti({ pruefungen: [prime], TROCKEN: false })
  gleich('gti gespeichert', Object.values(JSON.parse(readFileSync(gtiDatei, 'utf8'))), [GTI])

  /* ergaenzeVorschlagsAdressen */
  writeFileSync(join(wurzel, 'data/anbieter-vorschlaege.json'), JSON.stringify([{ id: 5, titel: 'Vorschlag', anbieter: ['primevideo'] }, { id: 6, titel: 'Anderer', anbieter: ['netflix'] }, { id: 0, titel: 'Ohne Kennung', anbieter: ['primevideo'] }]))
  writeFileSync(join(wurzel, 'extension/offene-amazon.js'), `globalThis.OFFENE = ${JSON.stringify({ a: { url: 'https://www.amazon.de/dp/B0OFFEN001', anilistId: 7, eintraege: [{ id: 8 }, { id: null }] }, b: { url: 'https://www.amazon.de/dp/B0OFFEN002' } })}\n`)
  const karte = new Map<string, number[]>()
  ergaenzeVorschlagsAdressen({ nachUrl: karte })
  gleich('Vorschläge und offene Amazon-Adressen', [...karte.entries()].sort(), [
    [schluesselAdresse('https://www.amazon.de/dp/B0OFFEN001'), [7, 8]],
    [schluesselAdresse('https://www.amazon.de/s?k=Vorschlag&i=instant-video'), [5]],
  ].sort())

  /* kopfZeilenDerGruppe und urteilsZeilenDerGruppe */
  const zeilen: string[] = []
  const teilMeldung = meldung({ plattform: 'primevideo', url: 'https://www.amazon.de/dp/B0TESTSTAFF', teil_von: 10, teil_bis: 12 })
  const alteTeilMeldung = meldung({ plattform: 'primevideo', url: 'https://www.amazon.de/dp/B0TESTSTAFF', teil_von: 3, teil_bis: 9 })
  const titel = { id: 5, titleDe: 'Vorschlag', episodes: 12 }
  kopfZeilenDerGruppe({ zeilen, id: 5, t: titel, p: teilMeldung, gruppe: [alteTeilMeldung, teilMeldung] })
  gleich('Kopfzeilen (der Teilbereich der neuesten Meldung gilt)', zeilen, ['', '- anilistId: 5', '  title: "Vorschlag"', '  platform: primevideo', '  url: https://www.amazon.de/dp/B0TESTSTAFF', '  teilBereich: { von: 10, bis: 12 }'])
  const urteil = (extra: Partial<Pruefung>, eigene: { von: number; bis: number; dub: boolean; belegt: number[] }[], weg?: Pruefung) => {
    const z: string[] = []
    const p = meldung(extra)
    urteilsZeilenDerGruppe({ gruppe: [p], eigene, p, weg, zeilen: z, t: titel, verteilbar: false, adnJeTitel: undefined, sprachen: ['Deutsch'], widerspruch: [], notizJeStaffel: new Map(), id: 5, summe: null })
    return z
  }
  gleich('Urteil: ganzes weg', urteil({ befund: 'weg' }, [], meldung({ befund: 'weg' }))[0], '  available: false')
  gleich('Urteil: ganze Staffel mit Ton', urteil({}, [{ von: 1, bis: 12, dub: true, belegt: [] }]).slice(0, 2), ['  dub: true', "  checkedAt: '2026-10-18'"])
  gleich('Urteil: Teilbereich', urteil({}, [{ von: 1, bis: 5, dub: true, belegt: [1, 5] }]).slice(0, 7), ['  dub: true', '  dubRanges:', '    - from: 1', '      to: 5', '      dub: true', '      checked: [1, 5]', "  checkedAt: '2026-10-18'"])
  gleich('Urteil: Kanal-Titel ohne Ton wird kein Nein', urteil({ befund: 'kein_dub', notiz: 'Kanal-Titel' }, [{ von: 1, bis: 12, dub: false, belegt: [] }]).filter((z) => z.includes('dub:') || z.includes('kanalMessung')), ['  kanalMessung: nein'])

  /* berichteLauf */
  const zaehler = neuerZaehler()
  const zuvor = console.log
  const ausgabe: string[] = []
  console.log = (...a: unknown[]) => void ausgabe.push(a.join(' '))
  try {
    berichteLauf({ pruefungen: [prime, prime, prime], uebernommen: 5, besitz: { verschoben: 2 } as never, ausMeldungZugeordnet: 3, selbstZugeordnet: 0, ueberFolgentitel: 1, ausSuchadresseZugeordnet: 0, ueberGti: 6, nachStaffelZugeordnet: 2, nachFolgentitelZugeordnet: 0, offenGeblieben: [], ausgelassenKanal: 4, unbekanntZaehler: zaehler, folgenUngeprueft: [], auffaellig: [], TROCKEN: true, reiheVon: new Map(), liste: [], heute: '2026-12-12' })
  } finally {
    console.log = zuvor
  }
  gleich('Schlusszeile', ausgabe[0], '[pipeline] 3 Prüfungen abgeholt, 3 Einträge geschrieben, 3 von der Meldung selbst benannt, 1 Folge(n) über den Folgentitel, 6 über die gti der Seite, 2 über die Staffelnummer an den Titel der Reihe, 2 Beleg(e) an der Adresse eines anderen Titels nicht geschrieben (Meldung bleibt liegen), 4 Kanal-Meldung(en) ohne Urteil ausgelassen (sie würden nur einen jüngeren Beleg verdecken)')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-fetch-pruefungen-bausteine:\n${fehler.join('\n')}`)
  process.exit(1)
}
console.log('check-fetch-pruefungen-bausteine: Folgentitel, Anbieterstruktur, Titel ohne Entsprechung, gti, Vorschlagsadressen, Kopf- und Urteilszeilen, Schlusszeile mit festen Werten.')
