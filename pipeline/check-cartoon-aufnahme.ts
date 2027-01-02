/**
 * Zusicherung zu `hatAufnahmeBeleg` (`lib/cartoon-aufnahme.ts`): Eine Webserie oder ein Fanprojekt ohne deutschen Anbieter
 * erscheint nicht als Cartoon. Eingaben sind erfunden; der Bestandsteil steht in `check-cartoon-aufnahme-bestand.ts`.
 * Dazu die Handkorrekturen (`mitHandkorrekturen`): dieselbe Serie unter zwei Namen, Beschreibung einer anderen Serie.
 */
import { FALSCHE_BESCHREIBUNG, hatAufnahmeBeleg, mitHandkorrekturen, ohneTote, SERIE_VON_HAND } from './lib/cartoon-aufnahme.ts'
import type { CartoonEintrag } from './lib/cartoons.ts'
import { alteAdressen } from './lib/seiten-umleitungen.ts'
import { umzuegeDoppelter } from './bau/cartoon-zu-anime.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}`)
}
const e = (o: { anbieterDe?: string[]; netzwerk?: string; studios?: string[] }) => ({ anbieterDe: [], ...o })

console.log('Cartoon-Aufnahme:')
pruefe('Fanprojekt ohne Anbieter, Netzwerk und Studio: nicht aufgenommen', !hatAufnahmeBeleg(e({})))
pruefe('Webserie auf YouTube ohne Anbieter: nicht aufgenommen', !hatAufnahmeBeleg(e({ netzwerk: 'YouTube', studios: ['Irgendein Kanal'] })))
pruefe('Netzwerk Twitch zählt als Webkanal', !hatAufnahmeBeleg(e({ netzwerk: 'Twitch' })))
pruefe('Leere Studioliste zählt nicht als Beleg', !hatAufnahmeBeleg(e({ studios: [] })))
pruefe('Netzwerk TikTok zählt als Webkanal', !hatAufnahmeBeleg(e({ netzwerk: 'TikTok' })))
pruefe('Netzwerk Vimeo zählt als Webkanal', !hatAufnahmeBeleg(e({ netzwerk: 'Vimeo' })))
pruefe('Netzwerk Dailymotion zählt als Webkanal', !hatAufnahmeBeleg(e({ netzwerk: 'Dailymotion' })))
pruefe('Netzwerk „YouTube Premium“ zählt als Webkanal (Namensanfang, nicht Gleichheit)', !hatAufnahmeBeleg(e({ netzwerk: 'YouTube Premium' })))
pruefe('Netzwerk „YouTube Red“ zählt als Webkanal', !hatAufnahmeBeleg(e({ netzwerk: 'YouTube Red', studios: ['Irgendein Kanal'] })))
pruefe('Webkanal nur am Namensanfang: Sender mit „Vimeo“ im Namen zählt als Sender', hatAufnahmeBeleg(e({ netzwerk: 'Nickelodeon (Vimeo-Ableger)' })))
pruefe('YouTube Red mit deutschem Anbieter (Dallas & Robo): aufgenommen', hatAufnahmeBeleg(e({ anbieterDe: ['YouTube Premium'], netzwerk: 'YouTube Red' })))
pruefe('Studio „Independent“ ist kein Studio', !hatAufnahmeBeleg(e({ studios: ['Independent'] })))
pruefe('Sender als Netzwerk ohne Anbieter (angekündigt): aufgenommen', hatAufnahmeBeleg(e({ netzwerk: 'Netflix' })))
pruefe('Studio ohne Netzwerk (angekündigt): aufgenommen', hatAufnahmeBeleg(e({ studios: ['Beispielstudio'] })))
pruefe('Deutscher Anbieter genügt, auch bei YouTube-Netzwerk', hatAufnahmeBeleg(e({ anbieterDe: ['Netflix'], netzwerk: 'YouTube' })))

console.log('\nHandkorrekturen:')
{
  const roh = (tmdbId: number, o: Partial<CartoonEintrag> = {}): CartoonEintrag => ({ id: -tmdbId, tmdbId, titleEn: `Erfunden ${tmdbId}`, genres: ['Animation'], anbieterDe: [], land: [], geholtAm: '2026-12-26', ...o })
  const datei = (...eintraege: CartoonEintrag[]) => Object.fromEntries(eintraege.map((x) => [String(x.id), x]))
  const alt = roh(900001, { titleDe: 'Meeresfahrt', beschreibungDe: 'Fünf Kinder tauchen.', start: '2002-09-22', jahr: 2002, studios: ['Seestudio'], anbieterDe: ['Netflix', 'WOW'], episodes: 30 })
  const neu = roh(900002, { titleEn: 'Ocean Tales', adnId: 7, studios: [], anbieterDe: ['Netflix', 'Disney Plus'], episodes: 26 })
  const paar = { [-900001]: -900002 }
  const eins = mitHandkorrekturen(datei(roh(900003), alt, neu), paar, {})
  const b = eins['-900002']!
  pruefe('Doppelt unter zwei Namen: nur der bleibende steht noch da, andere Titel unberührt', Object.keys(eins).sort().join() === '-900002,-900003')
  pruefe('… mit seinen eigenen Angaben (Kennung, Name, Folgen, ADN)', b.id === -900002 && b.tmdbId === 900002 && b.titleEn === 'Ocean Tales' && b.episodes === 26 && b.adnId === 7)
  pruefe('… ergänzt um deutschen Namen, Beschreibung, Start und Studio des anderen (leere Liste zählt als fehlend)', b.titleDe === 'Meeresfahrt' && b.beschreibungDe === 'Fünf Kinder tauchen.' && b.start === '2002-09-22' && b.jahr === 2002 && b.studios?.join() === 'Seestudio')
  pruefe('… mit den Anbietern beider, je einmal', b.anbieterDe.join() === 'Netflix,Disney Plus,WOW')
  pruefe('Der bleibende fehlt: der andere bleibt stehen', mitHandkorrekturen(datei(alt), paar, {})['-900001']?.titleDe === 'Meeresfahrt')
  pruefe('Der andere fehlt: der bleibende bleibt, wie er ist', mitHandkorrekturen(datei(neu), paar, {})['-900002'] === neu)
  const totNeu = datei(alt, { ...neu, adnId: undefined, tmdbTot: '2026-12-01' })
  pruefe('Der bleibende ist tot: beide bleiben, und ohneTote behält den lebenden', Object.keys(mitHandkorrekturen(totNeu, paar, {})).length === 2 && Object.keys(ohneTote(totNeu)).join() === '-900001')
  const totAdn = mitHandkorrekturen(datei(alt, { ...neu, tmdbTot: '2026-12-01' }), paar, {})
  pruefe('Der bleibende ist bei TMDB tot, aber durch ADN belegt: zusammengelegt', Object.keys(totAdn).join() === '-900002' && totAdn['-900002']!.titleDe === 'Meeresfahrt')
  const totAlt = mitHandkorrekturen(datei({ ...alt, tmdbTot: '2026-12-01' }, neu), paar, {})
  pruefe('Der weichende ist tot: er geht, seine Angaben kommen nicht mit', Object.keys(totAlt).join() === '-900002' && totAlt['-900002'] === neu)
  const falsch = { [-900004]: 'Ein Kobold' }
  const text = (beschreibungDe: string | undefined) => mitHandkorrekturen(datei(roh(900004, { beschreibungDe }), roh(900005, { beschreibungDe: 'Ein Kobold sucht Gold.' })), {}, falsch)
  pruefe('Beschreibung einer anderen Serie: entfällt, nur bei diesem Titel', text('Ein Kobold sucht Gold.')['-900004']!.beschreibungDe === undefined && text('Ein Kobold sucht Gold.')['-900005']!.beschreibungDe === 'Ein Kobold sucht Gold.')
  pruefe('TMDB hat den Text berichtigt: der neue gilt', text('Fred und sein Roboter.')['-900004']!.beschreibungDe === 'Fred und sein Roboter.' && text(undefined)['-900004']!.beschreibungDe === undefined)
  const handpaar = Object.entries(SERIE_VON_HAND)[0]!
  const echt = datei(roh(-Number(handpaar[0]), { titleDe: 'Alt' }), roh(-handpaar[1]))
  pruefe('ohneTote (News, ADN, Umzug) wendet die Handliste an', Object.keys(ohneTote(echt)).join() === String(handpaar[1]) && ohneTote(echt)[String(handpaar[1])]!.titleDe === 'Alt')
  const gleich = [[-127736, -103938], [-72119, -197065]].map(([weicht, bleibt]) => Object.keys(ohneTote(datei(roh(-weicht!), roh(-bleibt!)))).join() === String(bleibt))
  pruefe('Cousteau und Petit Poilu (Little Furry) stehen je nur einmal da', gleich.every(Boolean) && gleich.length === 2)
  const lucky = ohneTote(datei(roh(59429, { titleEn: 'Lucky Fred', beschreibungDe: 'Der vom Pech verfolgte Kobold Happy McSweeney erlebt das Abenteuer seines Lebens.' })))['-59429']!
  pruefe('Lucky Fred verliert nur die Beschreibung, sonst nichts', lucky.beschreibungDe === undefined && lucky.titleEn === 'Lucky Fred' && lucky.tmdbId === 59429)
  /* „Rubble & Crew“ stand bis 25.12.2026 unter beiden Kennungen mit eigener Seite; `ohneDoppelteSerie` nahm die zweite ohne Weiterleitung. */
  const rubble = (tmdbId: number, anbieterDe: string[]) => roh(tmdbId, { titleEn: 'Rubble & Crew', start: '2023-02-03', studios: ['Spin Master'], anbieterDe })
  const beide = datei(rubble(214875, ['WOW']), rubble(286277, ['Netflix']))
  const bleibt = ohneTote(beide)
  pruefe('Rubble & Crew: einmal, mit den Anbietern beider', Object.keys(bleibt).join() === '-214875' && bleibt['-214875']!.anbieterDe.join() === 'WOW,Netflix')
  const alte = alteAdressen({ zusammengefuehrt: [], cartoonsMitTermin: [], cartoonUmzug: umzuegeDoppelter([{ id: -214875 }]), cartoons: beide, fruehere: [], akVon: (id) => id })
  pruefe('… und die alte Seite der zweiten Kennung leitet auf die bleibende', alte.some((a) => a.von === 'rubble-crew-286277' && a.ak === -214875 && a.adresse === 'rubble-crew-214875'))
  pruefe('Die Paare der Handliste sind Cartoons, keiner steht auf beiden Seiten', Object.entries(SERIE_VON_HAND).every(([w, z]) => Number(w) < 0 && z < 0 && !(z in SERIE_VON_HAND)))
  pruefe('Jede falsche Beschreibung nennt genug Text, um nur sie zu treffen', Object.values(FALSCHE_BESCHREIBUNG).every((t) => t.length > 20))
}

if (verletzt) {
  console.error(`${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
