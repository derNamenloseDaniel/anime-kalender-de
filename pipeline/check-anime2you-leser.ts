/**
 * Zusicherungen zu den Leser-Aussagen neben den Claude-Vorschlägen (Scheibe 3, 05.12.2026, `lib/anime2you-leser.ts`, `bau/claude-termine.ts`,
 * `lib/synchro-beleg-abgabe.ts`). Fälle sind gebaut nach echten Zeilen von `data/proposals/aussagen.json` (Artikel 1068059, Black Clover mit
 * 16:00 gegen 17:00, Durarara!! mit nein gegen deutsch+omu); die Dateien kommen über eine ersetzte `lies`-Funktion.
 */
import type { readJson } from './lib/util.ts'
import type { Title } from '../shared/types.ts'
import type { Aussage, AussageArt } from './lib/aussagen.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import { termineAusClaude, schreibeLeserSchatten } from './bau/claude-termine.ts'
import { ABNAHME_TAGE, abweichungen, ergaenzeProtokoll, FAELLE_JE_LAUF, gegenstueck, GRENZE_QUOTE, istScharf, leserBelegAussagen, leserFuerAbgabe, leserFuerBau, leserScharf, leserVorschlag, MIN_PAARE, schattenLauf, SCHALTER } from './lib/anime2you-leser.ts'
import { gibSynchroBelegeAb } from './lib/synchro-beleg-abgabe.ts'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let fehler = 0
let faelle = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  faelle++
  if (ok) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${ist === undefined ? '' : ` — gefunden: ${JSON.stringify(ist)}`}`)
}

const QUELLE = 'https://www.anime2you.de/news/1068059/prime-video-devils-crest-und-mehr/'
const aussage = (extra: Partial<Aussage> = {}): Aussage => ({
  quelle: { url: QUELLE, veroeffentlicht: '2026-11-06', leser: 'anime2you-sammel' },
  titel: 'Pet',
  art: 'start',
  plattformen: ['primevideo'],
  datum: '2026-11-06',
  datumBedeutung: 'genannt',
  deutsch: 'ja',
  konfidenz: 0.9,
  gruende: [],
  zitat: '»Pet«\nStart: 6. November 2026\nSprache: Deutsch\nStream: Prime Video',
  ...extra,
})
const claude = (extra: Partial<GespeicherterVorschlag> = {}): GespeicherterVorschlag => ({
  titel: 'Pet',
  zitat: '»Pet« ab 6. November Sprache: Deutsch Prime Video',
  art: 'start',
  sprache: 'deutsch',
  plattform: 'primevideo',
  datum: '2026-11-06',
  uhrzeit: null,
  anbieter: null,
  sender: null,
  wochentage: null,
  folgen: null,
  unsicher: null,
  wochentag: 'Freitag',
  warnungen: [],
  artikelId: '1068059',
  artikel: 'Prime Video',
  quelle: QUELLE,
  veroeffentlicht: '2026-11-06',
  gelesenAm: '2026-11-07',
  ...extra,
})
const titles = new Map<number, Title>([[101350, { id: 101350, titleDe: 'Pet', format: 'TV', jpYear: 2020 } as Title]])
const lies = (daten: Record<string, unknown>): typeof readJson => ((pfad: string, leer: unknown) => Object.entries(daten).find(([k]) => pfad.includes(k))?.[1] ?? leer) as typeof readJson
/** Die Mechanik wird mit allen Arten geprüft; welche davon scharf sind, prüft der Abschnitt „Scharfe Arten“. */
const ALLE: ReadonlySet<AussageArt> = new Set<AussageArt>(['start', 'disc', 'tv', 'omu-start', 'disc-verschoben', 'synchro-angekuendigt'])
const KEINE: ReadonlySet<AussageArt> = new Set()
const EXTRAKTION = 'anime2you-extraktion.json'
const AUSSAGEN = 'proposals/aussagen.json'
const welt = (c: GespeicherterVorschlag[], l: Aussage[]) => lies({ [EXTRAKTION]: { gelesen: {}, vorschlaege: c }, [AUSSAGEN]: { aussagen: l.map((ergebnis) => ({ ergebnis })) } })

console.log('\nBau: doppelte Quelle, Widerspruch, Schalter')
const doppelt = termineAusClaude(titles, [], welt([claude()], [aussage()]), ALLE)
pruefe('Leser und Claude sagen dasselbe: genau ein Termin', doppelt.releases.length === 1 && doppelt.releases[0]!.titleId === 101350, doppelt.releases.length)
pruefe('… und er ist Claudes (Herkunft nennt die Claude-Lesung), sources mit Artikeladresse', doppelt.releases[0]!.herkunft!.includes('Claude-Lesung') && doppelt.releases[0]!.sources![0] === QUELLE, doppelt.releases[0])
const widerspruch = termineAusClaude(titles, [], welt([claude()], [aussage({ datum: '2026-11-13' })]), ALLE)
pruefe('Leser und Claude widersprechen sich im Tag: kein Termin', widerspruch.releases.length === 0, widerspruch.releases)
pruefe('… eine gezählte Zeile „widerspruch“ mit Feld, Quelle „Leser gegen Claude“', widerspruch.nichtZugeordnet.length === 1 && widerspruch.nichtZugeordnet[0]!.grund!.startsWith('widerspruch:') && widerspruch.nichtZugeordnet[0]!.grund!.includes('datum') && widerspruch.nichtZugeordnet[0]!.quelle === 'Leser gegen Claude', widerspruch.nichtZugeordnet)
const nurLeser = termineAusClaude(titles, [], welt([], [aussage()]), ALLE)
pruefe('Nur der Leser sagt es, scharf: ein Termin, automatisch, sources = Artikel, Herkunft nennt den Leser', nurLeser.releases.length === 1 && nurLeser.releases[0]!.automatisch === true && nurLeser.releases[0]!.sources![0] === QUELLE && nurLeser.releases[0]!.herkunft!.includes('Leser'), nurLeser.releases)
const aus = termineAusClaude(titles, [], welt([], [aussage()]), KEINE)
pruefe('Nur der Leser sagt es, Schalter aus: kein Termin', aus.releases.length === 0, aus.releases)
const mitC = [claude(), claude({ titel: 'Pet', datum: '2026-11-20', artikelId: '999', quelle: 'https://www.anime2you.de/news/999/x/' })]
const ohneLeser = termineAusClaude(titles, [], welt(mitC, []), KEINE)
const mitLeserAus = termineAusClaude(titles, [], welt(mitC, [aussage(), aussage({ datum: '2026-11-13' }), aussage({ titel: 'Unbekannt', zitat: '»Unbekannt« 1.1.' })]), KEINE)
pruefe('Schalter aus: Termine und Verluste gleich wie ohne Leser', JSON.stringify([mitLeserAus.releases, mitLeserAus.nichtZugeordnet]) === JSON.stringify([ohneLeser.releases, ohneLeser.nichtZugeordnet]) && ohneLeser.releases.length === 1)
pruefe('… die Schattenzeile zählt trotzdem (3 Leser-Aussagen)', mitLeserAus.leser.leser === 3 && ohneLeser.leser.leser === 0, mitLeserAus.leser)

console.log('\nScharfe Arten')
pruefe('Vorgabe: genau „disc“ ist scharf, auch bei „1“ oder „ja“; „0“, „nein“, „false“, „aus“ schalten alles ab', [undefined, '', '1', 'ja'].every((w) => [...leserScharf({ [SCHALTER]: w })].join() === 'disc') && ['0', 'nein', 'false', 'aus', 'AUS'].every((w) => leserScharf({ [SCHALTER]: w }).size === 0))
const DISC_QUELLE = { url: QUELLE, veroeffentlicht: '2026-11-06', leser: 'anime2you-tabelle' as const }
const scheibe = (extra: Partial<Aussage> = {}): Aussage => aussage({ quelle: DISC_QUELLE, titel: 'Pet', zusatz: 'Komplettbox', art: 'disc', plattformen: ['disc'], datum: '2027-03-25', deutsch: 'unklar', zitat: 'Pet (Komplettbox) 25.03. Blu-ray', ...extra })
pruefe('istScharf: die Art entscheidet, nicht der Leser oder der Tag', istScharf(scheibe(), leserScharf({})) && istScharf(scheibe({ datum: undefined }), leserScharf({})) && !istScharf(aussage(), leserScharf({})) && !istScharf(scheibe({ art: 'disc-verschoben' }), leserScharf({})) && !istScharf(scheibe(), KEINE))
const vorgabe = termineAusClaude(titles, [], welt([], [scheibe(), aussage({ datum: '2026-11-20' })]))
pruefe('ohne Angabe des Aufrufers: die Disc wird ein Termin, der Start bleibt im Schatten', vorgabe.releases.length === 1 && vorgabe.releases[0]!.platform === 'disc' && vorgabe.releases[0]!.schedule.firstEpisodeDate === '2027-03-25', vorgabe.releases)
pruefe('… und der Start ist als `leserSchatten: start` gezählt', (() => { const z = leserFuerBau([scheibe(), aussage()], []).gezaehlt; return z['leserSchatten: start'] === 1 && z.leserNeu === 1 })())
pruefe('ein Start im Schatten sperrt keinen Vorschlag von Claude, auch wenn er widerspricht', termineAusClaude(titles, [], welt([claude()], [aussage({ datum: '2026-11-13' })])).releases.length === 1)
const name = leserVorschlag(scheibe({ titel: 'Infinite Stratos', zusatz: 'Staffel 2 (Komplettbox)', zitat: 'Infinite Stratos – Staffel 2 (Komplettbox) 29.01. Blu-ray' }))
pruefe('eine Ausgabe heißt wie in der Tabelle, mit Staffel (sonst hinge Staffel 2 an Staffel 1)', 'v' in name && name.v.titel === 'Infinite Stratos – Staffel 2 (Komplettbox)', name)
pruefe('ein Start behält seinen Titel, auch wenn ein Tag im Zitat steht', (() => { const o = leserVorschlag(aussage({ zitat: 'Ab 12.10.: »Pet« (Dub)' })); return 'v' in o && o.v.titel === 'Pet' })())
const band = (n: number, tag: string) => scheibe({ titel: 'Sakamoto Days', zusatz: `Vol. ${n} (Limited Edition)`, datum: tag, zitat: `Sakamoto Days – Vol. ${n} (Limited Edition) x` })
const band1 = claude({ titel: 'Sakamoto Days – Vol. 1 (Limited Edition)', art: 'disc', plattform: 'disc', datum: '2026-12-18' })
pruefe('Band 2 widerspricht Claudes Band 1 nicht: zwei Ausgaben, Claudes Zeile bleibt', (() => { const e = leserFuerBau([band(2, '2027-01-15')], [band1]); return e.gesperrt.size === 0 && e.neu.length === 1 && !e.gezaehlt.widerspruch })())
pruefe('derselbe Band an einem anderen Tag ist ein Widerspruch', leserFuerBau([band(1, '2027-01-15')], [band1]).gesperrt.size === 1)
pruefe('nennt Claude keinen Band, bleibt es ein Gegenstück', gegenstueck(band(2, '2026-12-18'), [claude({ titel: 'Sakamoto Days', art: 'disc', plattform: 'disc', datum: '2026-12-18' })]) !== undefined)
pruefe('auch in der Verschiebungsliste sind zwei Bände zwei Ausgaben', gegenstueck({ ...band(2, '2027-01-15'), art: 'disc-verschoben' }, [band1]) === undefined)
const selbst = schattenLauf('2026-12-22', [scheibe()], [claude({ titel: 'Pet (Komplettbox)', art: 'disc', plattform: 'disc', datum: '2027-03-25', leser: true })])
pruefe('ein Artikel, den der Leser statt Claude gelesen hat, zählt im Schattenvergleich nicht (sonst vergliche er sich mit sich selbst)', selbst.leser === 0 && selbst.verglichen === 0 && selbst.nurClaude === 0, selbst)

console.log('\nBelastbar: nur genannte Tage')
const grund = (a: Aussage) => ('grund' in leserVorschlag(a) ? (leserVorschlag(a) as { grund: string }).grund : undefined)
pruefe('abgeleitet-kw (TV-Guide) ist nie ein Termin', grund(aussage({ datumBedeutung: 'abgeleitet-kw' }))?.includes('abgeleitet-kw') === true, grund(aussage({ datumBedeutung: 'abgeleitet-kw' })))
pruefe('tag-der-meldung („ab sofort“) ist nie ein Termin', grund(aussage({ datumBedeutung: 'tag-der-meldung' }))?.includes('tag-der-meldung') === true)
pruefe('ein Monat ohne Tag ist kein Termin', grund(aussage({ datum: '2026-11' })) === 'kein genauer Tag')
pruefe('omu-start, Disc-Verschiebung und angekündigte Synchro sind kein Termin', ['omu-start', 'disc-verschoben', 'synchro-angekuendigt'].every((art) => grund(aussage({ art: art as Aussage['art'] }))?.startsWith('Art ') === true))
pruefe('zwei Anbieter: kein Termin (nie geraten)', grund(aussage({ plattformen: ['primevideo', 'crunchyroll'] })) === 'Anbieter nicht eindeutig')
pruefe('Fernsehen ohne Sender: kein Termin', grund(aussage({ art: 'tv', plattformen: [] })) === 'Fernsehen ohne Sender')
pruefe('Crunchyroll-Leser zählt nicht', grund(aussage({ quelle: { url: QUELLE, veroeffentlicht: '2026-11-06', leser: 'crunchyroll-lineup' } })) === 'Leser nicht Anime2You')
pruefe('abgeleiteter Tag bleibt auch scharf ohne Termin', termineAusClaude(titles, [], welt([], [aussage({ datumBedeutung: 'abgeleitet-kw' })]), ALLE).releases.length === 0)
const vorb = termineAusClaude(titles, [], lies({ [EXTRAKTION]: { gelesen: {}, vorschlaege: [] }, [AUSSAGEN]: { aussagen: [{ ergebnis: { ...aussage(), zuordnung: { vorbehalt: 'Zusatz nicht aufgelöst' } } }] } }), ALLE)
pruefe('Vorbehalt der Zuordnung: kein Termin (Riegel „unbelastbar“ gezählt)', vorb.releases.length === 0)
const uhr = leserVorschlag(aussage({ zeit: '17:00' }))
pruefe('Uhrzeit nur, wo das Zitat sie nennt', 'v' in uhr && uhr.v.uhrzeit === null && (() => { const o = leserVorschlag(aussage({ zeit: '17:00', zitat: 'Start 17:00 Uhr Sprache: Deutsch' })); return 'v' in o && o.v.uhrzeit === '17:00' })())
pruefe('Disc bekommt nie eine Uhrzeit, auch wenn das Zitat eine nennt', (() => { const o = leserVorschlag(aussage({ art: 'disc', plattformen: [], zeit: '17:00', zitat: 'Pet 06.11. 17:00 Blu-ray' })); return 'v' in o && o.v.uhrzeit === null && o.v.plattform === 'disc' })())
pruefe('Für den Beleg ohne Tag bleibt der Tag leer (Monat, „ab sofort“), nie geraten', (['2026-11', '2026-11-06'] as const).every((d) => { const o = leserVorschlag(aussage({ datum: d, datumBedeutung: d === '2026-11' ? 'genannt' : 'tag-der-meldung' }), true); return 'v' in o && o.v.datum === null }))
const kaputt = termineAusClaude(titles, [], lies({ [EXTRAKTION]: { gelesen: {}, vorschlaege: [] }, [AUSSAGEN]: { aussagen: 'kaputt' } }), ALLE)
const luecke = termineAusClaude(titles, [], lies({ [EXTRAKTION]: { gelesen: {}, vorschlaege: [] }, [AUSSAGEN]: { aussagen: [null, {}, { ergebnis: aussage() }] } }), ALLE)
pruefe('Kaputte Aussagen-Datei (kein Array) oder Einträge ohne Ergebnis stoppen den Bau nicht', kaputt.leser.leser === 0 && luecke.leser.leser === 1 && luecke.releases.length === 1)
pruefe('Riegel gilt auch für Leser: Termine über dem Höchstwert werden gelistet, nicht still gekappt', (() => {
  const viele = Array.from({ length: 122 }, (_, i) => aussage({ titel: `Serie ${i} Alpha`, zitat: `»Serie ${i} Alpha« Sprache: Deutsch` }))
  const t = new Map(viele.map((a, i) => [i + 1, { id: i + 1, titleDe: a.titel, format: 'TV', jpYear: 2020 } as Title]))
  const e = termineAusClaude(t, [], welt([], viele), ALLE)
  return e.releases.length === 120 && e.nichtZugeordnet.length === 2 && e.nichtZugeordnet.every((z) => z.grund!.startsWith('riegel') && z.quelle === 'Leser')
})())

console.log('\nSchatten: Abgleich gegen Claude')
const cl = [claude(), claude({ titel: 'Black Clover Second Season', uhrzeit: '17:00', datum: null }), claude({ titel: 'Nur bei Claude', datum: '2026-11-07' }), claude({ titel: 'Anderer Artikel', artikelId: '777' })]
const as = [
  aussage(),
  aussage({ titel: 'Black Clover Second Season', datum: undefined, datumBedeutung: undefined, zeit: '16:00' }),
  aussage({ titel: 'Nur der Leser', zitat: '»Nur der Leser«' }),
  aussage({ titel: 'Pet', datum: '2026-11-06', deutsch: 'nein' }),
]
const s = schattenLauf('2026-12-05', as, cl)
pruefe('Summen: 4 Leser, 3 verglichen (gleich 1, abweichend 2), nur Leser 1, nur Claude 1', s.leser === 4 && s.verglichen === 3 && s.gleich === 1 && s.abweichend === 2 && s.nurLeser === 1 && s.nurClaude === 1, s)
pruefe('Feld der Abweichung: uhrzeit bzw. deutsch', s.faelle.filter((f) => f.art === 'abweichend').map((f) => f.felder!.join()).sort().join('|') === 'deutsch|uhrzeit', s.faelle)
pruefe('Quote offen unter MIN_PAARE Paaren', s.quote === null && MIN_PAARE === 20)
const viele = Array.from({ length: 40 }, (_, i) => claude({ titel: `Titel ${i}`, artikelId: '1' }))
const leser40 = viele.map((c, i) => aussage({ titel: c.titel, quelle: { url: 'https://www.anime2you.de/news/1/x/', veroeffentlicht: '2026-11-06', leser: 'anime2you-sammel' }, ...(i === 0 ? { datum: '2026-11-09' } : {}) }))
const q = schattenLauf('2026-12-05', leser40, viele)
pruefe('Quote = abweichend / verglichen: 1 von 40 = 0,025', q.verglichen === 40 && q.abweichend === 1 && q.quote === 0.025, q)
pruefe('gleicher Artikel, Titel, anderer Tag am selben Weg: Abweichung „datum“; anderer Weg: kein Gegenstück', abweichungen(aussage({ datum: '2026-11-13' }), claude()).join() === 'datum' && gegenstueck(aussage({ plattformen: ['crunchyroll'] }), [claude()]) === undefined)
pruefe('Titel mit Zusatz („Staffel 2“) findet Claudes Zeile ohne Zusatz und umgekehrt', gegenstueck(aussage({ titel: 'Pet Staffel 2' }), [claude()]) !== undefined && gegenstueck(aussage(), [claude({ titel: 'Pet Staffel 2' })]) !== undefined)
const lang = schattenLauf('2026-12-05', Array.from({ length: FAELLE_JE_LAUF + 5 }, (_, i) => aussage({ titel: `Leser ${i}`, zitat: `»Leser ${i}«` })), [])
pruefe('Fälle sind gekappt, der Rest steht in faelleGekappt, die Zähler sind vollständig', lang.faelle.length === FAELLE_JE_LAUF && lang.faelleGekappt === 5 && lang.nurLeser === FAELLE_JE_LAUF + 5, lang)
const zwei = [claude({ datum: '2026-11-06' }), claude({ datum: '2026-11-20' })]
pruefe('zwei Zeilen Claudes zum selben Titel: der Tag der Aussage wählt die Zeile (gleich), ein dritter Tag ist Abweichung', abweichungen(aussage({ datum: '2026-11-20' }), gegenstueck(aussage({ datum: '2026-11-20' }), zwei)!).length === 0 && gegenstueck(aussage({ datum: '2026-11-20' }), zwei)!.datum === '2026-11-20')
const eins20 = (n: number) => schattenLauf('2026-12-05', viele.slice(0, n).map((c) => aussage({ titel: c.titel, quelle: { url: 'https://www.anime2you.de/news/1/x/', veroeffentlicht: '2026-11-06', leser: 'anime2you-sammel' } })), viele.slice(0, n))
pruefe('Quote erst ab MIN_PAARE: 19 Paare offen, 20 Paare 0', eins20(MIN_PAARE - 1).quote === null && eins20(MIN_PAARE).quote === 0)
pruefe('Plattform, Uhrzeit, Sender weichen einzeln ab', abweichungen(aussage({ plattformen: ['crunchyroll'] }), claude()).join() === 'plattform' && abweichungen(aussage({ zeit: '16:00' }), claude({ uhrzeit: '17:00' })).join() === 'uhrzeit' && abweichungen(aussage({ art: 'tv', plattformen: [], sender: 'RTL2' }), claude({ plattform: 'tv', sender: 'ProSieben' })).join() === 'sender' && abweichungen(aussage({ zeit: '16:00' }), claude({ uhrzeit: null })).length === 0)
pruefe('Ausgelassene Aussagen stehen mit Grund im Zähler', schattenLauf('2026-12-05', [aussage({ datumBedeutung: 'abgeleitet-kw' }), aussage({ plattformen: [] })], []).ausgelassen['Tag nicht genannt (abgeleitet-kw)'] === 1)

console.log('\nProtokoll: ein Lauf je Tag, Abnahme nach 14 Tagen')
const lauf = (am: string, quote: number | null) => ({ ...s, am, quote })
let p = ergaenzeProtokoll(null, lauf('2026-12-05', 0.01))
pruefe('ein Tag unter 3 %: Reihe 1, nicht erfüllt', p.tageUnterGrenze === 1 && !p.abnahmeErfuellt)
p = ergaenzeProtokoll(p, lauf('2026-12-05', 0.02))
pruefe('derselbe Tag ersetzt die Zeile', p.laeufe.length === 1 && p.laeufe[0]!.quote === 0.02)
for (let i = 1; i < ABNAHME_TAGE; i++) p = ergaenzeProtokoll(p, lauf(`2026-12-${String(5 + i).padStart(2, '0')}`, 0.01))
pruefe(`${ABNAHME_TAGE} Tage in Folge unter ${GRENZE_QUOTE * 100} %: Abnahme erfüllt`, p.tageUnterGrenze === ABNAHME_TAGE && p.abnahmeErfuellt, p.tageUnterGrenze)
const dreizehn = Array.from({ length: ABNAHME_TAGE - 1 }, (_, i) => i).reduce((acc: ReturnType<typeof ergaenzeProtokoll> | null, i) => ergaenzeProtokoll(acc, lauf(`2026-11-${String(10 + i).padStart(2, '0')}`, 0.01)), null)!
pruefe(`${ABNAHME_TAGE - 1} Tage in Folge reichen nicht`, dreizehn.tageUnterGrenze === ABNAHME_TAGE - 1 && !dreizehn.abnahmeErfuellt, dreizehn.tageUnterGrenze)
const genau = ergaenzeProtokoll(p, lauf('2026-12-19', GRENZE_QUOTE))
pruefe('genau 3 % ist nicht darunter: Reihe bricht', genau.tageUnterGrenze === 0 && !genau.abnahmeErfuellt)
const offen = ergaenzeProtokoll(p, lauf('2026-12-19', null))
pruefe('ein Tag ohne Quote (zu wenige Paare) bricht die Reihe', offen.tageUnterGrenze === 0)
pruefe('genau die letzten 30 Tage bleiben', Array.from({ length: 35 }, (_, i) => i).reduce((acc, i) => ergaenzeProtokoll(acc, lauf(`2027-02-${String(1 + i).padStart(2, '0')}`, 0.01)), ergaenzeProtokoll(null, lauf('2027-01-01', 0.01))).laeufe.length === 30)
const gespeichert: { pfad?: string; daten?: unknown } = {}
schreibeLeserSchatten(s, lies({}), ((pfad: string, daten: unknown) => void Object.assign(gespeichert, { pfad, daten })) as never)
pruefe('schreibeLeserSchatten schreibt nach data/proposals/anime2you-leser-schatten.json', gespeichert.pfad === 'data/proposals/anime2you-leser-schatten.json' && (gespeichert.daten as { laeufe: unknown[] }).laeufe.length === 1)
const quelltext08 = readFileSync(new URL('./bau/08-news-tv.ts', import.meta.url), 'utf8')
pruefe('Phase 08 schreibt die Schattenzeile nach dem Aufruf von termineAusClaude', quelltext08.indexOf('schreibeLeserSchatten(ausClaude.leser)') > quelltext08.indexOf('termineAusClaude(titles, releases)') && quelltext08.indexOf('termineAusClaude(titles, releases)') > 0)

const quelltextExtraktion = readFileSync(new URL('./anime2you-extraktion.ts', import.meta.url), 'utf8')
pruefe('Die Abgabe der Synchro-Belege in `belegeAbgeben` bekommt Leser-Aussagen und Schalter über `leserFuerAbgabe` (Aufrufer hängt an `process.argv`, daher am Quelltext)', quelltextExtraktion.includes("leser: leserFuerAbgabe(readJson<{ aussagen?: LeserEintrag[] }>('data/proposals/aussagen.json', {}), frisch),") && quelltextExtraktion.indexOf('leser: leserFuerAbgabe(') > quelltextExtraktion.indexOf('gibSynchroBelegeAb({') && quelltextExtraktion.indexOf('leser: leserFuerAbgabe(') < quelltextExtraktion.indexOf('gibSynchroAnkuendigungenAb({'))
const roh = { aussagen: [{ ergebnis: aussage({ quelle: { url: QUELLE, veroeffentlicht: '2026-11-01', leser: 'anime2you-sammel' } }) }, { ergebnis: aussage({ quelle: { url: QUELLE, veroeffentlicht: '2026-10-31', leser: 'anime2you-sammel' } }) }, {}, null] } as never
const abgabe = leserFuerAbgabe(roh, '2026-11-01', false)
pruefe('leserFuerAbgabe: genau die Aussagen ab dem Stichtag (Grenze eingeschlossen), Einträge ohne Ergebnis fallen weg, Schalter wird durchgereicht', abgabe.aussagen.length === 1 && abgabe.aussagen[0]!.quelle.veroeffentlicht === '2026-11-01' && abgabe.scharf === false && leserFuerAbgabe(roh, '2026-11-01', true).scharf === true && leserFuerAbgabe(roh, '2026-11-02', false).aussagen.length === 0)
pruefe('leserFuerAbgabe: fehlende oder kaputte Datei ergibt keine Aussagen, Schalter aus der Umgebung ohne Angabe aus', leserFuerAbgabe(undefined, '2026-11-01').aussagen.length === 0 && leserFuerAbgabe({ aussagen: 'x' as never }, '2026-11-01').aussagen.length === 0 && leserFuerAbgabe(roh, '2026-11-01').scharf === false)

console.log('\nSynchro-Beleg: nur scharf')
const bau = leserFuerBau([aussage(), aussage({ titel: 'Pet', datum: '2026-11-13' })], [claude()], ALLE)
pruefe('leserFuerBau: erste Zeile doppelt, zweite Widerspruch (Claudes Zeile gesperrt)', bau.gezaehlt.leserDoppelt === 1 && bau.gezaehlt.widerspruch === 1 && bau.gesperrt.size === 1 && bau.neu.length === 0, bau.gezaehlt)
const ohneTagA = aussage({ titel: 'Aoashi', datum: undefined, datumBedeutung: undefined, zitat: '»Aoashi« Sprache: Deutsch Stream: Prime Video' })
pruefe('Beleg-Kandidat ohne Tag: nur deutsch ja, nur start, nur ohne Claude-Gegenstück', leserBelegAussagen([ohneTagA, { ...ohneTagA, titel: 'Nein', deutsch: 'nein' }, { ...ohneTagA, titel: 'Scheibe', art: 'disc', plattformen: [] }, { ...ohneTagA, titel: 'Pet' }], [claude()], true).anzahl === 1)
pruefe('im Schatten zählt er, liefert aber nichts', (() => { const e = leserBelegAussagen([ohneTagA], [], false); return e.anzahl === 1 && e.vorschlaege.length === 0 })())
pruefe('scharf liefert den Vorschlag ohne erfundenen Tag, mit Artikel', (() => { const e = leserBelegAussagen([ohneTagA], [], true); return e.vorschlaege.length === 1 && e.vorschlaege[0]!.datum === null && e.vorschlaege[0]!.quelle === QUELLE })())
const wurzel = mkdtempSync(join(tmpdir(), 'leser-beleg-'))
const belegDatei = join(wurzel, 'dub.yaml')
const katalogDatei = join(wurzel, 'titles.json')
writeFileSync(katalogDatei, JSON.stringify([{ id: 900777, titleDe: 'Aoashi', streams: [{ platform: 'primevideo' }] }]))
const beleg = (scharf: boolean) => {
  writeFileSync(belegDatei, '# Handbelege\n')
  const zeilen: string[] = []
  const e = gibSynchroBelegeAb({ vorschlaege: [], belegDatei, katalogDateien: [katalogDatei], heute: '2026-11-07', log: (t) => void zeilen.push(t), warn: () => {}, leser: { aussagen: [ohneTagA], scharf } })
  return { e, zeilen, datei: readFileSync(belegDatei, 'utf8') }
}
const im = beleg(false)
pruefe('Synchro-Beleg im Schatten: kein Beleg, Datei unverändert, Log nennt die Zahl', im.e.belege.length === 0 && im.datei === '# Handbelege\n' && im.zeilen.some((z) => z.includes('Leser im Schatten: 1')), im)
const sc = beleg(true)
const mitClaude = gibSynchroBelegeAb({ vorschlaege: [claude({ titel: 'Aoashi', zitat: '»Aoashi« Sprache: Deutsch' })], belegDatei, katalogDateien: [katalogDatei], heute: '2026-11-07', log: (t) => void im.zeilen.push(t), warn: () => {}, leser: { aussagen: [ohneTagA], scharf: true } })
pruefe('Sagt Claude zum selben Artikel und Titel etwas, ist der Leser kein Beleg-Kandidat (0 Aussagen im Log)', im.zeilen.some((z) => z.includes('Leser scharf: 0 Aussagen')) && mitClaude.belege.length <= 1)
pruefe('Synchro-Beleg scharf: Beleg für Aoashi bei Prime Video, Artikel im Beleg', sc.e.belege.length === 1 && sc.e.belege[0]!.anilistId === 900777 && sc.e.belege[0]!.quelle === QUELLE, sc.e)

console.log(`\n${faelle - fehler}/${faelle} Zusicherungen erfüllt`)
if (fehler) process.exit(1)
