/**
 * Zusicherungen zu den Wegen je Staffel bei Cartoons (`lib/cartoon-wege.ts`, `bau/cartoon-wege.ts`): die Teilbereiche eines
 * Anbieters ergeben genau die Staffelsumme, ein Häkchen gibt es nur aus einem Handbeleg mit Folgenbereichen, JustWatchs Ton
 * je Staffel bleibt Hinweis. Läuft in `check:logic`; der Bestandsteil steht in `check-cartoon-wege-bestand.ts`.
 */
import { nurGefuehrteStaffeln, staffelBereiche, verteileWeg } from './lib/cartoon-wege.ts'
import { verteileWege } from './bau/cartoon-wege.ts'
import type { StreamLink, Title } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info = ''): void {
  if (!ok) {
    fehler++
    console.error(`FEHLER: ${name} ${info}`)
  }
}

const bereiche = (...folgen: number[]) => staffelBereiche(folgen.map((f, i) => ({ nr: i + 1, folgen: f })))
const ohneUrteil: StreamLink = { platform: 'primevideo', url: 'https://watch.amazon.de/detail?gti=x' }
const teile = (ws: StreamLink[]) => ws.map((w) => `${w.teilBereich?.von}-${w.teilBereich?.bis}`).join()

pruefe('Bereiche zählen durchlaufend', bereiche(13, 10).map((b) => `${b.von}-${b.bis}`).join() === '1-13,14-23')

// Niko: Ohne Haken und ohne JustWatch-Hinweis trägt keine Staffel etwas Eigenes, der Weg bleibt ganz (sonst 44 Pillen bei American Dad).
const niko = verteileWeg(ohneUrteil, bereiche(13, 10))
pruefe('ohne Haken und Hinweis: Weg bleibt ganz', niko.length === 1 && !niko[0].teilBereich && niko[0] === ohneUrteil)
const nikoHinweis = verteileWeg(ohneUrteil, bereiche(13, 10), () => '2026-10-11')
pruefe('mit Hinweis: ein Weg je Staffel, lückenlos', teile(nikoHinweis) === '1-13,14-23', teile(nikoHinweis))
pruefe('mit Hinweis: kein dub, keine Bereiche', nikoHinweis.every((w) => w.dub === undefined && !w.dubRanges))
pruefe('Adresse bleibt an jedem Weg', nikoHinweis.every((w) => w.url === ohneUrteil.url))

// Jack: Handbeleg mit Bereichen gibt jeder Staffel ihr Häkchen, in durchlaufender Zählung.
const jack = verteileWeg({ platform: 'netflix', url: 'x', dub: true, dubRanges: [{ from: 1, to: 21, dub: true }] }, bereiche(1, 10, 10))
pruefe('Handbeleg: Häkchen je Staffel', teile(jack) === '1-1,2-11,12-21' && jack.every((w) => w.dub === true), teile(jack))
pruefe('Handbeleg: Bereiche auf die Staffel beschnitten', jack[1].dubRanges?.[0].from === 2 && jack[1].dubRanges?.[0].to === 11)

// Lücke im Beleg: keine Staffel ohne Aussage bekommt ein Häkchen; eine Staffel nur mit Nein bekommt kein Ja.
const luecke = verteileWeg(
  { platform: 'netflix', url: 'x', dub: true, dubRanges: [{ from: 1, to: 5, dub: true }, { from: 11, to: 15, dub: false }] },
  bereiche(10, 10, 10),
)
pruefe('Beleg mit Lücke: Staffel ohne Aussage bleibt ohne Urteil', luecke[2].dub === undefined && !luecke[2].dubRanges)
pruefe('Beleg mit Lücke: Staffel mit Teilbeleg behält ihn', luecke[0].dub === true && luecke[0].dubRanges?.length === 1)
pruefe('Beleg mit Nein: Staffel bekommt Nein, kein Ja', luecke[1].dub === false)

// Ohne Folgenbereiche (Barbie: 12 von 110 Folgen) bleibt der Weg ganz — sonst bekäme jede Staffel ein unbelegtes Häkchen.
const barbie = verteileWeg({ platform: 'netflix', url: 'x', dub: true }, bereiche(23, 20, 16))
pruefe('Handbeleg ohne Bereiche: Weg bleibt ganz', barbie.length === 1 && !barbie[0].teilBereich && barbie[0].dub === true)
pruefe('Weg mit Ausschnitt bleibt unberührt', verteileWeg({ ...ohneUrteil, teilBereich: { von: 3, bis: 9 } }, bereiche(5, 5)).length === 1)
pruefe('eine Staffel: nichts zu verteilen', verteileWeg(ohneUrteil, bereiche(23)).length === 1)

// JustWatch je Staffel: nur Hinweis mit Datum, nie dub.
const mitHinweis = verteileWeg(ohneUrteil, bereiche(13, 10), (nr) => (nr === 1 ? '2026-10-11' : undefined))
pruefe('JustWatch: Hinweis nur an der genannten Staffel', mitHinweis[0].dubQuelle === 'justwatch' && mitHinweis[0].dubStand === '2026-10-11' && !mitHinweis[1].dubQuelle)
pruefe('JustWatch: schreibt nie dub', mitHinweis.every((w) => w.dub === undefined))
pruefe('JustWatch: ein Handbeleg-Weg trägt keine Kennzeichnung', jack.every((w) => !w.dubQuelle))

// Vampirina: Disney+ führt nur Staffel 1, der ganze Weg hieß verteilt „Staffel 2 bei Disney+, Sprache offen“ (01.01.2027).
const nurErste = (nr: number) => nr > 1
const gefuehrt = (weg: StreamLink, ...folgen: number[]) => nurGefuehrteStaffeln(verteileWeg(weg, bereiche(...folgen)), bereiche(...folgen), nurErste)
const vampirina = gefuehrt({ platform: 'disneyplus', url: 'x', dub: true, dubRanges: [{ from: 1, to: 49, dub: true }] }, 49, 49, 49)
pruefe('Staffel, die der Anbieter nicht führt: kein Weg', teile(vampirina) === '1-49', teile(vampirina))
const gemessen = gefuehrt({ platform: 'netflix', url: 'x', dub: true, dubRanges: [{ from: 1, to: 10, dub: true }, { from: 11, to: 20, dub: false }] }, 10, 10, 10)
pruefe('Eine gemessene Staffel bleibt (Ja wie Nein), auch wenn JustWatch sie auslässt', teile(gemessen) === '1-10,11-20' && gemessen[1].dub === false, teile(gemessen))
pruefe('Ohne Haken und Hinweis bleibt der Weg ganz, auch wenn eine Staffel fehlt', nurGefuehrteStaffeln([ohneUrteil], bereiche(10, 10), () => true)[0] === ohneUrteil)

// Der Bau: JustWatchs Staffelnummern gelten nur bei JustWatch-Staffeln; was auf der Prüfliste steht, bleibt ganz.
const jwBefund = {
  geprueftAm: '2026-10-11',
  staffeln: [
    { nr: 1, folgen: 13, angebote: [{ anbieter: 'Amazon Prime Video', art: 'FLATRATE', audio: ['de'] }] },
    { nr: 2, folgen: 10, angebote: [{ anbieter: 'Amazon Prime Video', art: 'FLATRATE', audio: ['ja'] }] },
  ],
}
const titel = (id: number, quelle: 'justwatch' | 'tmdb'): Title =>
  ({ id, streams: [{ ...ohneUrteil }], staffeln: [{ nr: 1, folgen: 13 }, { nr: 2, folgen: 10 }], staffelnQuelle: quelle }) as unknown as Title
const [vonJw, vonTmdb, geprueft] = [titel(-1, 'justwatch'), titel(-2, 'tmdb'), titel(-3, 'justwatch')]
verteileWege([vonJw, vonTmdb, geprueft], { '-1': jwBefund, '-2': jwBefund, '-3': jwBefund }, new Set([-3]))
pruefe('Bau: JustWatch-Staffeln tragen den Hinweis an der Staffel mit deutschem Ton', vonJw.streams[0].dubQuelle === 'justwatch' && !vonJw.streams[1].dubQuelle)
pruefe('Bau: TMDB-Staffeln bekommen keinen Hinweis (Nummern können abweichen)', vonTmdb.streams.length === 1 && !vonTmdb.streams[0].dubQuelle)
pruefe('Bau: Titel auf der Prüfliste behält den Weg ganz', geprueft.streams.length === 1)

// Der Bau liest die fehlenden Staffeln aus JustWatch: nur bei JustWatch-Staffeln, und nur wenn JustWatch den Anbieter bei einer anderen Staffel nennt.
const angebot = (...anbieter: string[]) => anbieter.map((a) => ({ anbieter: a, art: 'FLATRATE', audio: a === 'Netflix' ? [] : ['de'] }))
const nurStaffel1 = (erste: string) => ({ geprueftAm: '2027-01-01', staffeln: [{ nr: 1, folgen: 13, angebote: angebot(erste) }, { nr: 2, folgen: 10, angebote: angebot('Amazon Video') }] })
const disney = (quelle: 'justwatch' | 'tmdb'): Title => ({ ...titel(-9, quelle), streams: [{ platform: 'disneyplus', url: 'x', dub: true, dubRanges: [{ from: 1, to: 13, dub: true }] }] }) as unknown as Title
const nachBau = (t: Title, befund: ReturnType<typeof nurStaffel1>) => (verteileWege([t], { '-9': befund }, new Set()), teile(t.streams))
pruefe('Bau: JustWatch nennt Disney+ nur bei Staffel 1, Staffel 2 bekommt keinen Weg', nachBau(disney('justwatch'), nurStaffel1('Disney Plus')) === '1-13')
pruefe('Bau: JustWatch kennt Disney+ bei keiner Staffel, das Schweigen nimmt nichts weg', nachBau(disney('justwatch'), nurStaffel1('Netflix')) === '1-13,14-23')
const zweiStaffeln = (erste: string, zweite: string) => ({ geprueftAm: '2027-01-01', staffeln: [{ nr: 1, folgen: 13, angebote: angebot(erste) }, { nr: 2, folgen: 10, angebote: angebot(zweite) }] })
const prime = (kanal?: string): Title => ({ ...titel(-9, 'justwatch'), streams: [{ platform: 'primevideo', url: 'x', dub: true, ...(kanal ? { kanal } : {}), dubRanges: [{ from: 1, to: 13, dub: true }] }] }) as unknown as Title
pruefe('Bau: Die Amazon-Seite behält eine Staffel, die es dort nur über einen Kanal gibt', nachBau(prime(), zweiStaffeln('Amazon Prime Video', 'RTL+ Max Amazon Channel')) === '1-13,14-23')
pruefe('Bau: Die Amazon-Seite verliert eine Staffel, die nur ein anderer Anbieter führt', nachBau(prime(), zweiStaffeln('Amazon Prime Video', 'Netflix')) === '1-13')
pruefe('Bau: Ein Kanal-Weg zählt fremde Amazon-Angebote nicht mit', nachBau(prime('RTL+ Max'), zweiStaffeln('RTL+ Max Amazon Channel', 'Amazon Prime Video')) === '1-13')
pruefe('Bau: bei TMDB-Staffeln gelten JustWatchs Nummern nicht, beide Wege bleiben', nachBau(disney('tmdb'), nurStaffel1('Disney Plus')) === '1-13,14-23')

if (fehler) {
  console.error(`${fehler} Zusicherung(en) zu den Cartoon-Wegen verletzt`)
  process.exit(1)
}
console.log('Cartoon-Wege: Zusicherungen erfüllt')
