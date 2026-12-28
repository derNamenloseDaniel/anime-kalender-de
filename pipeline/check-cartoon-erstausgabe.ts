/**
 * Titelbeleg für westliche Serien ohne Weg (26.12.2026, Die Simpsons und South Park standen ohne Deutsch da): `deErstausgabe` aus
 * `data/erstausgabe-von-hand.yaml` belegt die Synchro, legt aber keinen Weg an und behauptet nie „Alle N Folgen“.
 */
import { setzeCartoonErstausgabe } from './bau/cartoon-belege.ts'
import { synchroBelegt } from '../shared/titles.ts'
import { seitenTitel } from '../shared/seiten-titel.ts'
import { erstausgabeIstDiscWeg } from '../shared/verlag-anbieter.ts'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'
import { antwortKopf } from '../web/src/components/detail/antwort-kopf.tsx'
import { deSeitQuelleSchluessel, erstausgabeAlsNeuigkeit } from '../web/src/components/detail/antwort-regeln.ts'
import { handErstausgabe } from './lib/erstausgabe-von-hand.ts'
import type { Title } from '../shared/types.ts'

let verletzt = 0
function erwarte(name: string, ok: boolean, info = ''): void {
  if (!ok) verletzt++
  console.log(`  ${ok ? '✓' : '✖'} ${name}${ok ? '' : ` — ${info}`}`)
}

const serie = (id: number, o: Partial<Title> = {}): Title => ({ id, slug: `s${id}`, titleEn: `Erfunden ${-id}`, format: 'TV', episodes: 100, streams: [], westlich: true, dubConfidence: 'low', genres: [], jpYear: 1990, ...o }) as Title
const wiki = 'https://de.wikipedia.org/wiki/Erfunden'
const fremd = 'https://example.org/beleg'
const titel = [serie(-1), serie(-2), serie(-3), serie(-4), serie(-5)]
const { gesetzt, uebersprungen } = setzeCartoonErstausgabe(titel, [
  { anilistId: -1, von: '1991-09-13', spaetestens: true, sources: [wiki] },
  { anilistId: -2, zeitraum: '1997', publisher: 'Nickelodeon', sources: [wiki] },
  { anilistId: -3, von: '1999-09-05', publisher: 'RTL', sources: [fremd] },
  { anilistId: -4, von: '1999-09-05', publisher: 'RTL', sources: [] },
  { anilistId: -99, von: '1999-09-05', sources: [wiki] },
  { anilistId: -5, sources: [wiki] },
  { anilistId: 7, von: '1999-09-05', sources: [wiki] },
])
const [a, b, c, d, e] = titel
erwarte('zählt nur Titel im Bestand mit Quelle und Datum', gesetzt === 3, String(gesetzt))
erwarte('„spätestens“ behält Tag und Marke, Quelle des Textes ist „beleg“', a.deErstausgabe?.von === '1991-09-13' && a.deErstausgabe.spaetestens === true && a.deErstausgabe.quelle === 'beleg' && a.deErstausgabe.synchro === true, JSON.stringify(a.deErstausgabe))
erwarte('Zeitraum bleibt Zeitraum, Sender und Wikipedia-Adresse stehen', b.deErstausgabe?.zeitraum === '1997' && b.deErstausgabe.publisher === 'Nickelodeon' && b.deErstausgabe.quelle === 'wikipedia' && b.deErstausgabe.beleg === wiki, JSON.stringify(b.deErstausgabe))
erwarte('andere Adresse heißt nicht Wikipedia', c.deErstausgabe?.quelle === undefined && c.deErstausgabe?.beleg === fremd, JSON.stringify(c.deErstausgabe))
erwarte('nennt jede übersprungene westliche Kennung, keine Anime', uebersprungen.join() === '-4,-99,-5', uebersprungen.join())
erwarte('ohne Quelle nichts', d.deErstausgabe === undefined && e.deErstausgabe === undefined)
erwarte('kein Weg angelegt', titel.every((t) => t.streams.length === 0))

erwarte('Erstausstrahlung belegt die Synchro', synchroBelegt(a) && synchroBelegt(b))
erwarte('ohne Beleg bleibt sie unbelegt', !synchroBelegt(d))

const antwort = (t: Title) => berechneAntwort({ title: t, releases: [], today: '2026-12-26', jetzt: new Date('2026-12-26T12:00:00Z') })
erwarte('Premiere allein: nie „Alle 100 Folgen“', antwort(a)?.art === 'ohne', JSON.stringify(antwort(a)))
const mitWeg = { ...a, streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/1', dub: true }] } as Title
erwarte('mit Weg auf Deutsch zählt der Weg wie bisher', antwort(mitWeg)?.art === 'fertig', JSON.stringify(antwort(mitWeg)))
erwarte('Anime mit Erstausgabe bleibt „fertig“', antwort({ ...a, westlich: undefined } as Title)?.art === 'fertig')

const kopf = (t: Title) => antwortKopf({ antwort: { art: 'ohne' }, title: t, releases: [], T: (k: string) => k } as unknown as Parameters<typeof antwortKopf>[0])
const mitHinweis = { ...c, deErstausgabe: { von: '1999-09-05', publisher: 'RTL', synchro: true }, dubHinweis: { quelle: 'justwatch', anbieter: ['Netflix'] } } as Title
const k = kopf(mitHinweis)
erwarte('Kasten nennt die Premiere, Sender und Tag, ungedämpft', k.haupt === 'antwort.westlichPremiere' && k.neben === 'antwort.deSeitPublisher' && k.gedaempft === false, JSON.stringify(k))
const ohne = kopf({ ...d, dubHinweis: mitHinweis.dubHinweis, streams: mitWeg.streams } as Title)
erwarte('ohne Beleg bleibt „laut JustWatch“, gedämpft', ohne.haupt === 'antwort.westlichJw' && ohne.neben === 'antwort.westlichJwNeben' && ohne.gedaempft === true, JSON.stringify(ohne))

erwarte('Beleg ohne Quellenart nennt nicht aniSearch', k.nebenTitel === undefined, String(k.nebenTitel))
erwarte('Wikipedia-Beleg nennt Wikipedia', kopf(b).nebenTitel === 'antwort.deDatumWikipedia', String(kopf(b).nebenTitel))

const vermutet = { ...b, deErstausgabe: { ...b.deErstausgabe, spracheAngenommen: true } } as Title
const kv = kopf(vermutet)
erwarte('Annahme: keine Behauptung „erschienen“, gedämpft, Sprache als angenommen genannt', kv.haupt === 'antwort.westlichFassung' && kv.neben === 'antwort.deAngenommen' && kv.gedaempft === true, JSON.stringify(kv))
erwarte('Annahme: die Fassung bleibt belegt', synchroBelegt(vermutet))
const ks = kopf({ ...b, deErstausgabe: { ...b.deErstausgabe, spracheAngenommen: true, spaetestens: true } } as Title)
erwarte('Annahme mit „spätestens“: beides steht in der Zeile', ks.neben === 'antwort.deAngenommenSpaetestens', JSON.stringify(ks))
const tag = (o: Partial<NonNullable<Title['deErstausgabe']>>) => ({ deErstausgabe: { von: '1999-09-05', synchro: true, ...o } })
erwarte('Annahme: keine Neuigkeit „erscheint erstmals auf Deutsch“', !erstausgabeAlsNeuigkeit(tag({ spracheAngenommen: true }), '2026-12-26') && erstausgabeAlsNeuigkeit(tag({}), '2026-12-26'))
erwarte('Marke kommt aus der Handdatei', handErstausgabe({ von: '1999-09-05', spracheAngenommen: true }, a).spracheAngenommen === true && handErstausgabe({ von: '1999-09-05' }, a).spracheAngenommen === undefined)
erwarte('Anime-Episodenliste behält ihren Wortlaut, Cartoon nennt Datum laut Wikipedia', deSeitQuelleSchluessel('wikipedia') === 'antwort.deSeitWikipedia' && deSeitQuelleSchluessel('wikipedia', wiki) === 'antwort.deDatumWikipedia')

erwarte('Seitentitel ohne Weg verspricht kein Streaming', seitenTitel('Erfunden', a, false) === 'Erfunden auf Deutsch', seitenTitel('Erfunden', a, false))
erwarte('Seitentitel ohne Weg mit Termin', seitenTitel('Erfunden', a, true) === 'Erfunden auf Deutsch: Termine', seitenTitel('Erfunden', a, true))
erwarte('Seitentitel mit Weg nennt Streaming', seitenTitel('Erfunden', mitWeg, false) === 'Erfunden auf Deutsch: Streaming')

for (const sender of ['RTL', 'RTL II', 'RTLplus', 'Cartoon Network', 'MTV', 'Tele 5', 'Das Erste', 'Deutsches Fernsehen', 'kabel eins', 'Dritte Programme', 'KiKA', 'Comedy Central', 'K-Toon', 'Junior', 'Südwest 3', 'Disney XD', 'TVNOW', 'Premiere', 'Arte']) {
  erwarte(`Sender ${sender} ist kein Disc-Weg`, !erstausgabeIstDiscWeg({ publisher: sender }))
}
erwarte('ein Disc-Verlag bleibt Disc-Weg', erstausgabeIstDiscWeg({ publisher: 'Turtle Entertainment' }) && erstausgabeIstDiscWeg({ publisher: 'Universum Anime' }))

if (verletzt) process.exit(1)
