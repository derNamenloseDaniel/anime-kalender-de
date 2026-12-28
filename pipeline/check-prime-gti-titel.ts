/**
 * Zusicherung: **Eine Prime-Meldung findet ihren Titel auch über die belegte gti ihrer Seite — nur bei genau einem Titel und nie gegen
 * Seite, Name, Handbeleg oder Kanal-Regel** (`pipeline/lib/prime-gti-titel.ts`, 28.12.2026). Reine Funktionen, dazu die Einbindung in den
 * Cartoon-Weg (`ordneCartoonsZu`) und die Titelwahl (`waehleTitel`). Kennungen, gti und Namen sind erfunden.
 */
import { KEIN_GTI_URTEIL, baueGtiLage, titelDerPruefung, titelUeberGti, type GtiMeldung } from './lib/prime-gti-titel.ts'
import { gtiDerAdresse } from './lib/amazon-gti.ts'
import { ohneKanalSprache } from './lib/kanal-titel.ts'
import { ordneCartoonsZu, type CartoonRohfolge } from './lib/rohfolgen-cartoons.ts'
import { offenOhneTitel, waehleTitel, type TitelKontext } from './lib/rohfolgen-titelwahl.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import type { Rohfolge } from './lib/rohfolgen-zeile.ts'
import type { Title } from '../shared/types.ts'

const fehler: string[] = []
let zahl = 0
const gleich = (name: string, ist: unknown, soll: unknown): void => {
  zahl++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const gti = (n: number): string => `amzn1.dv.gti.00000000-0000-4000-8000-0000000000${n}`
const gtiAdresse = (n: number): string => `https://watch.amazon.de/detail?gti=${gti(n)}`
const dp = (kennung: string): string => `https://www.amazon.de/dp/${kennung}`
const detail = (kennung: string): string => `https://www.amazon.de/gp/video/detail/${kennung}`
/** 26 Stellen wie `0HOCL58FFLG4A7XPIUN5EY4VKA`. */
const lang = (n: number): string => `0PROBEPROBEPROBEPROBEPRO${n}`
const titel = (id: number, titleDe: string, url?: string, mehr: object = {}): Title => ({ id, titleDe, streams: url ? [{ platform: 'primevideo', url, ...mehr }] : [] }) as unknown as Title
const beleg = (anilistId: number, url: string, mehr: object = {}): DubCheck => ohneKanalSprache({ anilistId, platform: 'primevideo', url, dub: true, checkedAt: '2026-12-01', ...mehr } as DubCheck)

const FILM = -100900001
const SERIE = -900002
const belegt = Object.fromEntries(
  ([[lang(11), 11], ['B0STAFFEL1', 21], ['B0STAFFEL2', 22], ['B0STAFF2ZW', 22], ['B0TEILEN01', 31], ['B0KANAL001', 41], ['B0KANAL002', 41], ['B0NEIN0001', 51], ['B0NEIN0002', 51], ['B0FREMD001', 61], ['B0SERIE0S3', 72]] as const)
    .map(([k, n]) => [`amazon:${k.toLowerCase()}`, gti(n)]),
)
const bestand = [
  titel(900100, 'Probe'),
  titel(900101, 'Probe', detail('B0STAFFEL1')),
  titel(900102, 'Probe 2', detail('B0STAFFEL2')),
  titel(900103, 'Geteilt A', gtiAdresse(31)),
  titel(900104, 'Geteilt B', gtiAdresse(31)),
  titel(900105, 'Kanaltitel', 'https://www.amazon.de/s?k=Kanaltitel'),
  titel(900106, 'Neintitel'),
  titel(900107, 'Brücke', gtiAdresse(81), { seite: detail('B0BRUECKE1') }),
  titel(FILM, 'Märchen', gtiAdresse(11)),
  titel(SERIE, 'Bärenserie', detail('B0SERIE0S3')),
]
const KANAL = '— ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg'
const belege = [
  beleg(900105, detail('B0KANAL001'), { note: `Amazon-Seite B0KANAL001: alle 12 Folgen geprüft ${KANAL}` }),
  beleg(900106, detail('B0NEIN0001'), { dub: false }),
  beleg(900199, detail('B0FREMD001')),
  { ...beleg(900100, 'https://www.netflix.com/title/1'), platform: 'netflix' as const },
]
const justwatch = {
  [String(SERIE)]: { angebote: [{ url: gtiAdresse(71) }, {}] },
  900101: { angebote: [{ url: gtiAdresse(91) }] },
}
const lage = (fuerRohfolgen: boolean, mehr: DubCheck[] = []) => baueGtiLage({ titel: bestand, belege: [...belege, ...mehr], justwatch, belegt, fuerRohfolgen })
const roh = lage(true)
const finde = (m: Partial<GtiMeldung> & { url: string }, l = roh): unknown => {
  const u = titelUeberGti({ deutsch: false, ...m }, l)
  return u.art === 'offen' ? u.grund : u.art === 'titel' ? u.id : null
}

/* --- Die gti einer Adresse --- */
gleich('gti aus dem Parameter', gtiDerAdresse(gtiAdresse(11), {}), gti(11))
gleich('gti im Pfad (…/dp/amzn1.dv.gti.…)', gtiDerAdresse(dp(gti(11)), {}), gti(11))
gleich('gti im Pfad mit Anhang', gtiDerAdresse(`${dp(gti(11))}?ref=x`, {}), gti(11))
gleich('abgeschnittene gti im Pfad zählt nicht', gtiDerAdresse(dp(gti(11).slice(0, 40)), {}), undefined)
gleich('gti über die Tabelle, dp und detail gleich', [gtiDerAdresse(dp(lang(11)), belegt), gtiDerAdresse(detail(lang(11)), belegt)], [gti(11), gti(11)])

/* --- Beide Richtungen, für Film, Serie und Anime --- */
gleich('Film: Auftrag mit gti, Meldung unter der 26-stelligen Kennung', finde({ url: dp(lang(11)) }), FILM)
gleich('Film: Meldung unter der gti selbst', finde({ url: gtiAdresse(11) }), FILM)
gleich('Anime: zweite Seite derselben Staffel', finde({ url: detail('B0STAFF2ZW') }), 900102)
gleich('Anime: Meldung mit gti, Weg mit Kennung', finde({ url: gtiAdresse(21) }), 900101)
gleich('Weg mit gti und Seite: beide zählen', finde({ url: gtiAdresse(81) }), 900107)
gleich('Serie: der Weg zeigt die Staffelseite, der Auftrag stand bei JustWatch', [finde({ url: gtiAdresse(71) }), finde({ url: gtiAdresse(72) })], [SERIE, SERIE])
gleich('Anime: JustWatchs Angabe zählt nicht', finde({ url: gtiAdresse(91) }), null)
gleich('Handbeleg ohne Weg zählt', finde({ url: gtiAdresse(51) }), 900106)
gleich('unbekannte Seite und unbekannte gti', [finde({ url: dp('B0UNBEKANN') }), finde({ url: gtiAdresse(99) })], [null, null])

/* --- Nur genau ein Titel, nur aus dem Bestand --- */
gleich('zwei Titel: offen mit Grund', finde({ url: dp('B0TEILEN01') }), '2 Titel teilen diese Ausgabe (gleiche gti): 900103, 900104')
gleich('Titel außerhalb des Bestands: offen', finde({ url: dp('B0FREMD001') }), 'gleiche gti wie Titel 900199, aber nicht im Bestand')

/* --- Seite und Name (nur Anime) --- */
const ANDERE = 'gleiche gti wie Titel 900101, aber gelesen wurde Seite B0STAFFEL2, eine andere Ausgabe'
gleich('gelesene Seite mit anderer gti: offen', finde({ url: detail('B0STAFFEL1'), seite: 'B0STAFFEL2' }), ANDERE)
gleich('gelesene Seite mit gleicher oder unbekannter gti', [finde({ url: detail('B0STAFFEL2'), seite: 'B0STAFF2ZW' }), finde({ url: detail('B0STAFFEL2'), seite: 'B0UNBEKANN' })], [900102, 900102])
gleich('Serie: eine andere Staffelseite gehört trotzdem ihr', finde({ url: gtiAdresse(71), seite: 'B0SERIE0S3' }), SERIE)
gleich('Name eines anderen Titels: offen', finde({ url: dp('B0STAFFEL1'), name: 'Probe 2' }), 'gleiche gti wie Titel 900101, aber der Name „Probe 2“ meint einen anderen Titel')
gleich('Name in der Form der Prüfliste: jede Hälfte zählt', [finde({ url: dp('B0STAFFEL2'), name: 'Probe 2 (Sample 2)' }), finde({ url: dp('B0STAFFEL1'), name: 'Etwas (Probe 2)' })].map((x) => typeof x), ['number', 'string'])
gleich('… eine passende Hälfte neben einer fremden genügt nicht', typeof finde({ url: dp('B0STAFFEL1'), name: 'Probe (Probe 2)' }), 'string')
gleich('… eine Lesart ohne bekannten Namen hebt den Widerspruch nicht auf', typeof finde({ url: dp('B0STAFFEL1'), name: 'Etwas (Cour 2) (Probe 2)' }), 'string')
gleich('Name, den mehrere Titel tragen, darunter dieser', finde({ url: dp('B0STAFFEL1'), name: 'Probe' }), 900101)
gleich('Name mit Klammer im Titel gilt im Ganzen', titelUeberGti({ url: gtiAdresse(12), name: 'Probe 2 (2018)', deutsch: false }, baueGtiLage({ titel: [titel(900201, 'Probe 2 (2018)', gtiAdresse(12)), titel(900202, 'Probe 2')], belege: [], justwatch: {}, belegt, fuerRohfolgen: true })), { art: 'titel', id: 900201 })
gleich('Klammer im deutschen Namen: die spätere Grenze zählt auch', titelUeberGti({ url: gtiAdresse(12), name: 'Neue Welt (Cour 2) (New World 2)', deutsch: false }, baueGtiLage({ titel: [titel(900203, 'Neue Welt (Cour 2)', gtiAdresse(12)), titel(900204, 'Neue Welt')], belege: [], justwatch: {}, belegt, fuerRohfolgen: true })), { art: 'titel', id: 900203 })
gleich('unbekannter Name widerspricht nicht', finde({ url: dp('B0STAFFEL1'), name: 'Amazons Name' }), 900101)
gleich('Film: ein gleichnamiger Titel hält ihn nicht auf', finde({ url: dp(lang(11)), name: 'Probe' }), FILM)

/* --- Kein falsches „deutsch“ --- */
for (const name of ['Märchen [OV]', 'Märchen [OmU]', 'Märchen (OmdU)', 'Märchen (German subtitles) [OV]', 'Märchen (German subtitles)']) {
  gleich(`${name}: Deutsch bleibt offen`, finde({ url: dp(lang(11)), name, deutsch: true }), `gleiche gti wie Titel ${FILM}, aber Amazon nennt Deutsch, der Name „${name}“ sagt Originalton`)
  gleich(`${name}: „kein Deutsch“ wird zugeordnet`, finde({ url: dp(lang(11)), name }), FILM)
}
gleich('„Movie“ und „Move“ sind keine Marke', finde({ url: dp(lang(11)), name: 'Märchen: The Movie (Move)', deutsch: true }), FILM)
gleich('Schwesterseite einer Kanal-Ausgabe mit Deutsch: offen', finde({ url: dp('B0KANAL002'), deutsch: true }), 'gleiche gti wie Titel 900105, aber Kanal-Ausgabe: Amazons Sprachangabe ist kein Beleg')
gleich('… ohne Deutsch: zugeordnet', finde({ url: dp('B0KANAL002') }), 900105)
gleich('… gelesen auf der bekannten Kanal-Seite: zugeordnet, `rohDeutsch` verneint dort', finde({ url: dp('B0KANAL002'), seite: 'B0KANAL001', deutsch: true }), 900105)
gleich('Handbeleg „kein Deutsch“ gegen Deutsch: offen', finde({ url: dp('B0NEIN0002'), deutsch: true }), 'gleiche gti wie Titel 900106, aber der Handbeleg sagt kein Deutsch, die Meldung nennt Deutsch (Widerspruch prüfen)')
gleich('… sagt ein zweiter Handbeleg zur Ausgabe Ja, gilt das Nein nicht', finde({ url: dp('B0NEIN0002'), deutsch: true }, lage(true, [beleg(900106, detail('B0NEIN0002'))])), 900106)
gleich('Prüfungen: Kanal und altes Nein halten nicht auf, ihre Regeln stehen im Einleser', [finde({ url: dp('B0KANAL002'), deutsch: true }, lage(false)), finde({ url: dp('B0NEIN0002'), deutsch: true }, lage(false))], [900105, 900106])

/* --- Prüfungen --- */
const pruefung = { plattform: 'primevideo', url: dp(lang(11)), befund: 'dub', seiten_kennung: lang(11), serientitel: null, titel: 'Märchen' }
gleich('Prüfung eines Films', titelDerPruefung(pruefung, lage(false)), { art: 'titel', id: FILM })
gleich('Prüfung: anderer Anbieter nie', titelDerPruefung({ ...pruefung, plattform: 'netflix' }, lage(false)), KEIN_GTI_URTEIL)
gleich('Prüfung: der Serienname geht vor dem Seitentitel', titelDerPruefung({ ...pruefung, serientitel: 'Märchen [OV]' }, lage(false)).art, 'offen')
gleich('Prüfung: nur „dub“ nennt Deutsch', titelDerPruefung({ ...pruefung, serientitel: 'Märchen [OV]', befund: 'kein_dub' }, lage(false)).art, 'titel')
gleich('Prüfung: die gelesene Seite zählt', titelDerPruefung({ ...pruefung, url: detail('B0STAFFEL1'), seiten_kennung: 'B0STAFFEL2', titel: null }, lage(false)).art, 'offen')

/* --- Einbindung: Cartoon-Weg --- */
const zeile = (url: string, mehr: Partial<CartoonRohfolge> = {}): CartoonRohfolge => ({ id: 1, url, asin: null, titel: 'Märchen', sprachen: '["English"]', plattform: 'primevideo', titel_id: null, ...mehr })
const urteil = (liste: CartoonRohfolge[]) => titelUeberGti({ url: liste[0]!.url, name: liste[0]!.serientitel, deutsch: false }, roh)
const cartoonLauf = (z: CartoonRohfolge, anime = false, gtiUrteil: typeof urteil | undefined = urteil) =>
  ordneCartoonsZu(new Map([['k', [z]]]), bestand.filter((t) => t.id < 0), new Map(), {}, () => anime, gtiUrteil)
gleich('Film über die gti zugeordnet und abgehakt', [cartoonLauf(zeile(dp(lang(11)))).zugeordnet.k?.titleId, cartoonLauf(zeile(dp(lang(11)))).erledigt], [FILM, [1]])
gleich('ohne den Weg bleibt er übrig', cartoonLauf(zeile(dp(lang(11))), false, () => KEIN_GTI_URTEIL).uebrig.size, 1)
gleich('gehört die Adresse einem Anime, fragt niemand die gti', cartoonLauf(zeile(dp(lang(11))), true).uebrig.size, 1)
gleich('eine gemeldete Kennung geht vor', cartoonLauf(zeile(dp(lang(11)), { titel_id: 900999 })).uebrig.size, 1)
gleich('Anime geht an den Anime-Weg', cartoonLauf(zeile(dp('B0STAFFEL1'))).uebrig.size, 1)
const offenFuer = (ids: number[]) => cartoonLauf(zeile(dp(lang(11))), false, () => ({ art: 'offen', ids, grund: 'Probegrund' }))
gleich('offene westliche Ausgabe bleibt mit Grund offen und geht nicht zum Namensabgleich', [offenFuer([900101, FILM]).offen.map((o) => o.grund), offenFuer([900101, FILM]).uebrig.size], [['Probegrund'], 0])
gleich('offene Anime-Ausgabe geht weiter', offenFuer([900101]).uebrig.size, 1)

/* --- Einbindung: Titelwahl --- */
const rohfolge = (url: string, mehr: Partial<Rohfolge> = {}): Rohfolge => ({ id: 1, url, titel: null, erschienen: null, titel_id: null, serientitel: null, ...mehr }) as unknown as Rohfolge
const kontext: TitelKontext = {
  titles: bestand.filter((t) => t.id > 0),
  suchZuTitel: new Map(),
  karten: { jeTitel: new Map(), nurAniSearch: new Map() },
  gtiUrteil: (liste) => titelUeberGti({ url: liste[0]!.url, name: liste[0]!.serientitel, deutsch: false }, roh),
}
const wahl = (url: string, mehr: Partial<Rohfolge> = {}, k = kontext) => {
  const w = waehleTitel([rohfolge(url, mehr)], k)
  return [w.treffer.map((t) => t.id), w.ausBestand, w.gtiGrund ?? null]
}
gleich('Anime über die gti, zählt wie eine Bestandsadresse', wahl(dp('B0STAFF2ZW')), [[900102], true, null])
gleich('ohne den Weg bleibt er offen', wahl(dp('B0STAFF2ZW'), {}, { ...kontext, gtiUrteil: undefined }), [[], false, null])
gleich('gemeldete Kennung ohne Titel: kein Rückfall auf die gti', wahl(dp('B0STAFF2ZW'), { titel_id: 999999 }), [[], false, null])
gleich('bekannte Adresse: die gti wird nicht gefragt', wahl(gtiAdresse(31)), [[900103, 900104], false, null])
const GETEILT = '2 Titel teilen diese Ausgabe (gleiche gti): 900103, 900104'
gleich('zwei Titel über die gti: offen mit Grund', wahl(dp('B0TEILEN01')), [[], false, GETEILT])
gleich('… ein eindeutiger Name entscheidet weiter wie bisher', wahl(dp('B0TEILEN01'), { serientitel: 'Geteilt B' })[0], [900104])
gleich('der Grund steht in der offenen Liste', offenOhneTitel([rohfolge(dp('B0TEILEN01'))], [], GETEILT).grund, GETEILT)
gleich('ohne Grund der alte Wortlaut', offenOhneTitel([rohfolge(dp('B0TEILEN01'))], []).grund, 'kein Titel zu dieser Adresse')

if (fehler.length) {
  console.error(`FEHL check-prime-gti-titel:\n  ${fehler.join('\n  ')}`)
  process.exit(1)
}
console.log(`check-prime-gti-titel: ${zahl} Zusicherungen halten.`)
