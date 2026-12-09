/**
 * Zusicherungen: Die Sprache eines Akibapass-Wegs kommt aus der Produktseite (Daniel, 28.11.2026, Call of the Night S1: „Sprache offen“,
 * die Seite sagt „mit deutscher Synchronisation. Sprache: Deutsch / Untertitel: keine“; S2 ist OmU und bleibt es). Läuft in `check:logic`, kein Netz.
 */
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { schreibeKostenlosAuskunft } from './bau/10-termine.ts'
import { kostenloseFolgen, kostenlosEtikett, terminKostenlos } from '../shared/kostenlos.ts'
import { istDeutschBelegt } from './lib/deutsch-belegt.ts'
import { dubVorschauDeutsch, istAkibapassDubVorschau } from '../shared/akibapass-vorschau.ts'
import { type Abruf, folgenAusSeite, holeAkibapassSeiten, robotsAusAntwort, robotsErlaubt, setzeAkibapassSprache, spracheAusSeite, spracheAusWeg } from './lib/akibapass-sprache.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const SEITE_DE = '<html><head><style>.a{}</style></head><body><p>Die Nacht ruft, <b>mit deutscher Synchronisation</b>.</p><ul><li>Sprache: Deutsch / Untertitel: keine</li></ul></body></html>'
const SEITE_OMU = '<body><p>Sprache: Japanisch / Untertitel: Deutsch</p></body>'
pruefe('Seite „Sprache: Deutsch / Untertitel: keine“ → de', spracheAusSeite(SEITE_DE) === 'de', spracheAusSeite(SEITE_DE))
pruefe('Seite „Sprache: Japanisch / Untertitel: Deutsch“ → omu, nicht de', spracheAusSeite(SEITE_OMU) === 'omu', spracheAusSeite(SEITE_OMU))
pruefe('Seite ohne Sprachangabe → offen', spracheAusSeite('<body>Staffel 1, 12 Folgen</body>') === 'offen')
pruefe('Deutsch nur als Untertitel zählt nicht', spracheAusSeite('<li>Sprache: Japanisch / Untertitel: Deutsch</li>') !== 'de')

/* Echte Textausschnitte (Dirigent, 28.11.2026, curl) */
const ECHT: [string, string, string][] = [
  ['call-of-the-night-de-season-1', 'Sprache: Deutsch / Untertitel: keine', 'de'],
  ['fruits-basket-omu-season-1-1', 'Sprache: Japanisch / Untertitel: Deutsch', 'omu'],
  ['beelzebub-omu-season-1-5', 'Sprache: Japanisch / Untertitel: Deutsch', 'omu'],
  ['wolf-s-rain-de-season-1-2', 'Sprache: Deutsch / Untertitel: Keine', 'de'],
  ['sword-of-the-stranger-de', 'Sprache: Deutsch / Untertitel: keine', 'de'],
]
for (const [seite, text, soll] of ECHT) {
  const ist = spracheAusSeite(`<div class="meta"><p>${text}</p></div>`)
  pruefe(`echte Seite ${seite} → ${soll}`, ist === soll, ist)
}

const cotn = (id: number, url: string, episodes = 13): Title =>
  ({ id, episodes, watchLinks: [{ name: 'Akibapass', url, kind: 'stream', zugang: 'abo' }] }) as unknown as Title
const s1 = cotn(141391, 'https://www.akibapass.tv/products/call-of-the-night-de-season-1')
const s2 = cotn(175914, 'https://akibapassshop.de/products/25d006-omu-call-of-the-night-season2-digital')
const befund = { seiten: { [s1.watchLinks![0].url]: { sprache: 'de' as const, am: '2026-11-28' }, [s2.watchLinks![0].url]: { sprache: 'de' as const, am: '2026-11-28' } } }
const n = setzeAkibapassSprache([s1, s2], befund).gesetzt
pruefe('COTN S1: Akibapass trägt Deutsch für alle 13 Folgen', JSON.stringify(s1.watchLinks![0].dubRanges) === JSON.stringify([{ from: 1, to: 13, dub: true }]), s1.watchLinks![0])
pruefe('COTN S2 (OmU-Pfad): bleibt ohne Deutsch, auch bei fremdem Befund', !s2.watchLinks![0].dubRanges && n === 1, s2.watchLinks![0])
const ohne = cotn(1, 'https://www.akibapass.tv/products/x-de-season-1')
pruefe('ohne Befund in der Datei: kein Deutsch geraten (Slug ist nur Vorfilter)', setzeAkibapassSprache([ohne], { seiten: {} }).gesetzt === 0 && !ohne.watchLinks![0].dubRanges)
const omuBefund = cotn(2, 'https://www.akibapass.tv/products/y-de-season-1')
pruefe('Befund „omu“ setzt nichts', setzeAkibapassSprache([omuBefund], { seiten: { [omuBefund.watchLinks![0].url]: { sprache: 'omu', am: '2026-11-28' } } }).gesetzt === 0)
const eigene = cotn(3, 'https://www.akibapass.tv/products/z-de-season-1')
eigene.watchLinks![0].dubRanges = [{ from: 1, to: 2, dub: false }]
pruefe('eigene Angabe am Weg bleibt', setzeAkibapassSprache([eigene], { seiten: { [eigene.watchLinks![0].url]: { sprache: 'de', am: '2026-11-28' } } }).gesetzt === 0 && eigene.watchLinks![0].dubRanges![0].dub === false)

const ROBOTS = 'User-agent: *\nDisallow: /admin\nDisallow: /cart\nAllow: /admin/ok\n\nUser-agent: BadBot\nDisallow: /'
pruefe('robots: Produktseite erlaubt', robotsErlaubt(ROBOTS, '/products/a', 'anime-kalender-de'))
pruefe('robots: /admin gesperrt', !robotsErlaubt(ROBOTS, '/admin/x', 'anime-kalender-de'))
pruefe('robots: längere Allow-Regel gewinnt', robotsErlaubt(ROBOTS, '/admin/ok/1', 'anime-kalender-de'))
pruefe('robots: namentlicher Block eines anderen Bots gilt nicht für uns', robotsErlaubt(ROBOTS, '/products/a', 'anime-kalender-de'))
pruefe('robots: namentlicher Block für uns gilt', !robotsErlaubt('User-agent: anime-kalender-de\nDisallow: /', '/products/a', 'anime-kalender-de'))

pruefe('robots 200: Text bleibt', robotsAusAntwort(200, 'Disallow: /x', 'h') === 'Disallow: /x')
pruefe('robots 404: keine Datei, alles erlaubt', robotsAusAntwort(404, 'Not found', 'h') === '' && robotsErlaubt(robotsAusAntwort(404, 'x', 'h'), '/products/a', 'anime-kalender-de'))
for (const s of [403, 500, 503]) {
  let geworfen = false
  try { robotsAusAntwort(s, '', 'h') } catch { geworfen = true }
  pruefe(`robots ${s}: Fehler (Host wird nicht geholt), nicht „erlaubt“`, geworfen)
}
pruefe('Sprachwahl in der Navigation („Sprache: Englisch“ ohne Untertitel) zählt nicht', spracheAusSeite('<nav>Sprache: Deutsch</nav><p>Staffel 1</p>') === 'offen')
pruefe('abweichendes „Sprache:“ vor dem Produkttext: kein Urteil, Titel bleibt offen', spracheAusSeite('<nav>Sprache: Englisch / Untertitel: keine</nav><p>Sprache: Deutsch / Untertitel: keine</p>') === 'offen')
pruefe('abweichendes „Sprache:“ ohne „/ Untertitel“ davor: offen', spracheAusSeite('<nav>Sprache: Deutsch</nav><p>Sprache: Deutsch / Untertitel: keine</p>') === 'offen')

/* Echter HTML-Ausschnitt: https://www.akibapass.tv/products/call-of-the-night-de-season-1, Dirigent, 28.11.2026 11:31, curl, HTTP 200, 151 kB; „Sprache:“ steht dort 17-mal, hier drei der Stellen (Meta-Tag, Beschreibung, Kasten). */
const SEITE_ECHT = `  <meta name="description" content="Enthält alle 13 Episoden der Season 1 mit deutscher Synchronisation.
Sprache: Deutsch / Untertitel: keine / Laufzeit: ca. 24 Minuten pro Episode
...
      <p>Enthält alle 13 Episoden der Season 1 mit deutscher Synchronisation.
<br>Sprache: Deutsch / Untertitel: keine / Laufzeit: ca. 24 Minuten pro Episode
<br>---
...
        <div class="transparent padding-top-medium">
          <p>Sprache: Deutsch / Untertitel: keine / Laufzeit: ca. 24 Minuten</p>`
pruefe('echte Seite COTN S1 → de', spracheAusSeite(SEITE_ECHT) === 'de', spracheAusSeite(SEITE_ECHT))
pruefe('echte Seite COTN S1: Folgenzahl 13 aus „Enthält alle 13 Episoden“', folgenAusSeite(SEITE_ECHT) === 13, folgenAusSeite(SEITE_ECHT))
pruefe('Seite ohne „Enthält alle N Episoden“: keine Zahl', folgenAusSeite('<p>Sprache: Deutsch / Untertitel: keine</p>') === undefined)

const ohneZahl = cotn(5, 'https://www.akibapass.tv/products/q-de-season-1', 0)
const beide = { seiten: { [ohneZahl.watchLinks![0].url]: { sprache: 'de' as const, am: '2026-11-28' } } }
pruefe('fehlende Folgenzahl: kein dubRanges erfunden', setzeAkibapassSprache([ohneZahl], beide).gesetzt === 0 && !ohneZahl.watchLinks![0].dubRanges)

const mitSeite = (id: number, url: string, episodes: number | undefined, episoden: number | undefined) => {
  const t = cotn(id, url, episodes ?? 0)
  return { t, datei: { seiten: { [url]: { sprache: 'de' as const, am: '2026-11-28', ...(episoden ? { episoden } : {}) } } } }
}
const seiteZahl = mitSeite(7, 'https://www.akibapass.tv/products/s-de-season-1', undefined, 13)
const z1 = setzeAkibapassSprache([seiteZahl.t], seiteZahl.datei)
pruefe('Seite nennt 13 Folgen, Titel keine Zahl: Folgen 1–13 aus der Seite', z1.gesetzt === 1 && JSON.stringify(seiteZahl.t.watchLinks![0].dubRanges) === JSON.stringify([{ from: 1, to: 13, dub: true }]), z1)
const abweichend = mitSeite(8, 'https://www.akibapass.tv/products/t-de-season-1-2', 24, 12)
const z2 = setzeAkibapassSprache([abweichend.t], abweichend.datei)
pruefe('Seite nennt 12, Titel 24: offen, gezählt (Teil einer Staffel)', z2.abweichend === 1 && z2.gesetzt === 0 && !abweichend.t.watchLinks![0].dubRanges, z2)
const keine = mitSeite(9, 'https://www.akibapass.tv/products/u-de-season-1', undefined, undefined)
pruefe('weder Seite noch Titel nennen eine Zahl: offen, in der Zählzeile', setzeAkibapassSprache([keine.t], keine.datei).ohneFolgenzahl === 1)

for (const [name, fehlerText] of [['5xx', 'robots.txt von x: HTTP 503'], ['Timeout', 'The operation was aborted due to timeout']] as const) {
  const robotsAufrufe: string[] = []
  const geholt: string[] = []
  const warnungen: string[] = []
  const abrufR: Abruf = {
    holeRobots: async (h) => { robotsAufrufe.push(h); if (h === 'kaputt.example') throw new Error(fehlerText); return '' },
    holeSeite: async (u) => { geholt.push(u); return { status: 200, text: async () => '<p>Sprache: Deutsch / Untertitel: keine</p>' } },
    pause: async () => {},
  }
  const r = await holeAkibapassSeiten(['https://kaputt.example/a', 'https://kaputt.example/b', 'https://gut.example/c'], abrufR, '2026-11-28', (t) => warnungen.push(t))
  pruefe(`robots ${name}: Host ruht, anderer Host läuft weiter`, !geholt.some((u) => u.includes('kaputt')) && geholt.includes('https://gut.example/c') && Object.keys(r.seiten).length === 1, { geholt, r })
  pruefe(`robots ${name}: Fehler wird je Host nur einmal abgerufen (auch der Fehler ist gecacht)`, robotsAufrufe.filter((h) => h === 'kaputt.example').length === 1, robotsAufrufe)
  pruefe(`robots ${name}: Warnzeile`, warnungen.some((w) => w.includes('kaputt.example') && w.includes('nicht lesbar')), warnungen)
}

const antwort = (status: number, text = '<p>Sprache: Deutsch / Untertitel: keine</p>') => ({ status, text: async () => text })
const abgerufen: string[] = []
const abrufA: Abruf = {
  holeRobots: async () => '',
  holeSeite: async (u) => { abgerufen.push(u); return antwort(u.includes('shop.example') ? 429 : 200) },
  pause: async () => {},
}
const lauf = await holeAkibapassSeiten(['https://shop.example/a', 'https://shop.example/b', 'https://tv.example/c', 'https://tv.example/d'], abrufA, '2026-11-28', () => {})
pruefe('429 auf Host A: Host B wird weiter abgerufen', Object.keys(lauf.seiten).join() === 'https://tv.example/c,https://tv.example/d', lauf.seiten)
pruefe('429 auf Host A: weitere Adressen von A übersprungen, nicht abgerufen', !abgerufen.includes('https://shop.example/b') && lauf.hosts['shop.example'].uebersprungen === 1 && lauf.hosts['shop.example'].gesperrt === 1, lauf.hosts)
pruefe('Zählung je Host', lauf.hosts['tv.example'].geholt === 2, lauf.hosts)

const abrufG: Abruf = {
  holeRobots: async () => '',
  holeSeite: async (u) => antwort(u.includes('geo.example') ? 404 : 200),
  pause: async () => {},
}
const warnG: string[] = []
const geo = await holeAkibapassSeiten(['https://geo.example/a', 'https://geo.example/b', 'https://tv.example/c'], abrufG, '2026-11-28', (t) => warnG.push(t))
pruefe('404 auf Host: eigene Zählung geo-gesperrt, Host läuft weiter (alle Adressen versucht)', geo.hosts['geo.example'].geoGesperrt === 2 && geo.hosts['geo.example'].gesperrt === 0 && geo.hosts['tv.example'].geoGesperrt === 0, geo.hosts)
pruefe('404-Seiten landen nicht in den Befunden', Object.keys(geo.seiten).join() === 'https://tv.example/c', geo.seiten)
pruefe('Host nur mit 404: eine Sammelwarnung „geo-gesperrt“ statt stiller Einzelwarnung', warnG.filter((w) => w.includes('geo-gesperrt') && w.includes('geo.example')).length === 1, warnG)
pruefe('Host mit Treffern: keine Geo-Warnung', !warnG.some((w) => w.includes('tv.example') && w.includes('geo-gesperrt')), warnG)

/* Dub-Vorschau (Daniel, 09.12.2026, Banana Fish): Titel „Banana Fish - S1E01 - Ein idealer Tag für Bananenfische (DE)“, „Exklusive Dub-Previews –
   Jetzt kostenlos schauen!“; keine Zeile „Sprache: … / Untertitel: …“. Am 28.11.2026 stand der Befund deshalb auf „offen“. */
const BF = 'https://www.akibapass.tv/exklusive-dub-previews/videos/banana-fish-s1e01-ein-idealer-tag-fur-bananenfische-de'
const BF_SEITE = '<html><head><title>Banana Fish - S1E01 - Ein idealer Tag für Bananenfische (DE)</title></head><body><p>Exklusive Dub-Previews – Jetzt kostenlos schauen!</p><p>22 min</p></body></html>'
pruefe('Vorschauseite allein (ohne Sprachzeile) bleibt offen', spracheAusSeite(BF_SEITE) === 'offen')
pruefe('Dub-Vorschau mit „-de“ am Adressende → de', spracheAusWeg(BF, BF_SEITE) === 'de', spracheAusWeg(BF, BF_SEITE))
pruefe('Dub-Vorschau ohne „-de“, aber „(DE)“ im Seitentitel → de', spracheAusWeg('https://www.akibapass.tv/exklusive-dub-previews/videos/x-s1e01', BF_SEITE) === 'de')
pruefe('Dub-Vorschau ohne „-de“ und ohne „(DE)“ → offen', spracheAusWeg('https://www.akibapass.tv/exklusive-dub-previews/videos/x-s1e01', '<title>X - S1E01</title>') === 'offen')
pruefe('„(DE)“ nur im Fließtext, nicht im Titel → offen', spracheAusWeg('https://www.akibapass.tv/exklusive-dub-previews/videos/x-s1e01', '<title>X</title><p>(DE)</p>') === 'offen')
pruefe('Produktseite mit „-de“ ohne Sprachzeile bleibt offen (Regel gilt nur für Dub-Vorschauen)', spracheAusWeg('https://www.akibapass.tv/products/x-de', '<title>X (DE)</title>') === 'offen')
pruefe('Seite sagt OmU, Vorschau-Adresse mit „-de“: Seite gewinnt', spracheAusWeg(BF, SEITE_OMU) === 'omu')
pruefe('istAkibapassDubVorschau: Vorschau-Pfad ja, Produktseite nein, kaputte Adresse nein', istAkibapassDubVorschau(BF) && !istAkibapassDubVorschau('https://www.akibapass.tv/products/x-de') && !istAkibapassDubVorschau('kein url') && !istAkibapassDubVorschau(undefined))
pruefe('dubVorschauDeutsch: „-de“ mit Schrägstrich am Ende, ohne Seite', dubVorschauDeutsch(`${BF}/`) && !dubVorschauDeutsch('https://www.akibapass.tv/exklusive-dub-previews/videos/x-omu'))
const geholtBF = await holeAkibapassSeiten([BF], { holeRobots: async () => '', holeSeite: async () => ({ status: 200, text: async () => BF_SEITE }), pause: async () => {} }, '2026-12-09', () => {})
pruefe('Sammler: Vorschauseite landet als de in der Datei, mit Abrufdatum', geholtBF.seiten[BF]?.sprache === 'de' && geholtBF.seiten[BF]?.am === '2026-12-09' && !('episoden' in geholtBF.seiten[BF]), geholtBF.seiten)
const OHNE_DE = 'https://www.akibapass.tv/exklusive-dub-previews/videos/x-s1e01'
const geholtTitel = await holeAkibapassSeiten([OHNE_DE], { holeRobots: async () => '', holeSeite: async () => ({ status: 200, text: async () => `${BF_SEITE}<p>Enthält alle 24 Episoden</p>` }), pause: async () => {} }, '2026-12-09', () => {})
pruefe('Sammler: Vorschau ohne „-de“, „(DE)“ im Seitentitel → de, Folgenzahl der Seite bleibt', geholtTitel.seiten[OHNE_DE]?.sprache === 'de' && geholtTitel.seiten[OHNE_DE]?.episoden === 24, geholtTitel.seiten)
pruefe('„(DE)“ nur in einer <h1> → de', spracheAusWeg(OHNE_DE, '<h1 class="t"><span>X (DE)</span></h1>') === 'de')
pruefe('Vorschau ohne „-de“ und ohne Seite: nein, ohne Absturz', !dubVorschauDeutsch(OHNE_DE))

/* Vorschau zählt nicht als Stream: nurFolge 1 belegt Deutsch nur für Folge 1, nicht für die 24 Folgen des Titels. */
const banana = (): Title => ({ id: 100388, episodes: 24, streams: [], watchLinks: [{ name: 'Akibapass', url: BF, kind: 'stream', nurFolge: 1, zugang: 'kostenlos' }] }) as unknown as Title
const bf = banana()
const zBF = setzeAkibapassSprache([bf], { seiten: { [BF]: { sprache: 'offen', am: '2026-11-28' } } })
pruefe('alter Befund „offen“ an „-de“-Vorschau: Bau setzt Deutsch', zBF.gesetzt === 1, zBF)
pruefe('nurFolge 1: Deutsch nur für Folge 1, nicht 1–24', JSON.stringify(bf.watchLinks![0].dubRanges) === JSON.stringify([{ from: 1, to: 1, dub: true }]), bf.watchLinks![0])
pruefe('nurFolge: keine Stream-Angabe am Titel entsteht', bf.streams.length === 0, bf.streams)
const kf = kostenloseFolgen(bf, '2026-12-09T12:00')
pruefe('kostenlos: genau 1 freie Folge', kf?.frei === 1 && !kf.unbekannt, kf)
pruefe('kostenlos-Etikett bei 24 Folgen: „teilweise“, nicht „ganz“', kostenlosEtikett(kf, 24) === 'teil', kostenlosEtikett(kf, 24))
const bfSeite = banana()
setzeAkibapassSprache([bfSeite], { seiten: { [BF]: { sprache: 'de', am: '2026-12-09', episoden: 24 } } })
pruefe('nurFolge schlägt eine Folgenzahl der Seite', JSON.stringify(bfSeite.watchLinks![0].dubRanges) === JSON.stringify([{ from: 1, to: 1, dub: true }]), bfSeite.watchLinks![0])
const bfOmu = banana()
pruefe('Befund „omu“ an „-de“-Vorschau: Bau übernimmt die Seite, kein Deutsch', setzeAkibapassSprache([bfOmu], { seiten: { [BF]: { sprache: 'omu', am: '2026-12-09' } } }).gesetzt === 0 && !bfOmu.watchLinks![0].dubRanges)
const andereOffen = cotn(10, 'https://www.akibapass.tv/products/v-de-season-1')
pruefe('Befund „offen“ an Produktseite mit „-de“: bleibt offen', setzeAkibapassSprache([andereOffen], { seiten: { [andereOffen.watchLinks![0].url]: { sprache: 'offen', am: '2026-11-28' } } }).gesetzt === 0 && !andereOffen.watchLinks![0].dubRanges)
const ohneBefundBF = banana()
pruefe('Vorschau ohne Befund in der Datei: nichts gesetzt (Seite nie geholt)', setzeAkibapassSprache([ohneBefundBF], { seiten: {} }).gesetzt === 0 && !ohneBefundBF.watchLinks![0].dubRanges)

/* Der Netflix-Termin (Synchro offen) wird durch den Akibapass-Vorschauweg nicht geklärt: belegt wird nur am Weg desselben Anbieters. */
const netflix = { slug: 'banana-fish-netflix', titleId: 100388, platform: 'netflix', releaseType: 'batch', sprache: 'offen', sources: ['https://x'] } as unknown as Release
pruefe('Netflix-Termin bleibt „Synchro offen“ trotz deutscher Vorschau bei Akibapass', !istDeutschBelegt(netflix, bf), netflix)

/* „Heute kostenlos“ nur am Termin, dessen Anbieter und Folge der freie Weg selbst abdeckt (Prüfer-Auflage PR 6371, Dirigent 09.12.2026). */
const HEUTE = '2026-12-10'
const echteUhr = festeUhr(`${HEUTE}T10:00:00Z`)
const termin = (platform: string, episode?: number, sender?: string): ReleaseEvent =>
  ({ id: `e-${platform}-${episode}`, releaseSlug: 'r', titleId: 1, date: HEUTE, releaseType: 'weekly', platform, sender, episode, name: 'X' }) as unknown as ReleaseEvent
const nfHeute = { ...termin('netflix', 1), titleId: 100388 }
schreibeKostenlosAuskunft([nfHeute], new Map([[100388, bf]]))
pruefe('Netflix-Abo-Termin heute bekommt kein „kostenlos“ durch die Akibapass-Vorschau (Folge 1)', nfHeute.kostenlos === undefined, nfHeute)
const yaiba = { id: 1, streams: [{ platform: 'joyn', url: 'https://www.joyn.de/serien/y', zugang: 'kostenlos', dub: true, dubRanges: [{ from: 1, to: 24, dub: true }] }] } as unknown as Title
const joyn23 = termin('joyn', 23)
const tv23 = termin('tv', 23, 'ProSieben MAXX')
const joyn25 = termin('joyn', 25)
schreibeKostenlosAuskunft([joyn23, tv23, joyn25], new Map([[1, yaiba]]))
pruefe('Termin des freien Weges im freien Bereich behält „kostenlos“', joyn23.kostenlos === true, joyn23)
pruefe('Termin eines anderen Anbieters (TV) bekommt kein „kostenlos“', tv23.kostenlos === undefined, tv23)
pruefe('Folge außerhalb des freien Bereichs bekommt kein „kostenlos“', joyn25.kostenlos === undefined, joyn25)
const ytEins = { id: 1, streams: [{ platform: 'youtube', url: 'https://www.youtube.com/watch?v=a', zugang: 'kostenlos', nurFolge: 1 }] } as unknown as Title
const yt1 = termin('youtube', 1)
const yt2 = termin('youtube', 2)
const ytOhne = termin('youtube')
schreibeKostenlosAuskunft([yt1, yt2, ytOhne], new Map([[1, ytEins]]))
pruefe('nurFolge 1: Folge 1 desselben Anbieters ist kostenlos', yt1.kostenlos === true, yt1)
pruefe('nurFolge 1: Folge 2 desselben Anbieters nicht', yt2.kostenlos === undefined, yt2)
pruefe('nurFolge 1: Termin ohne Folgennummer nicht (nicht belegt)', ytOhne.kostenlos === undefined, ytOhne)
const toggoZwei = { id: 1, watchLinks: [{ name: 'TOGGO', url: 'https://www.toggo.de/x', kind: 'stream', zugang: 'kostenlos', toggo: [{ staffel: 1, von: 1, bis: 2, ab: '2000-01-01T00:00', ende: '2100-01-01T00:00' }, { staffel: 2, von: 1, bis: 1, ab: '2000-01-01T00:00', ende: '2100-01-01T00:00' }] }] } as unknown as Title
pruefe('TOGGO mit zwei Staffeln: Staffel 2 Folge 1 (durchgezählt 137) ist frei', terminKostenlos(toggoZwei, { ...termin('tv', 137, 'TOGGO'), staffelFolge: [2, 1] }))
pruefe('TOGGO mit zwei Staffeln: Staffel 2 Folge 2 nicht', !terminKostenlos(toggoZwei, { ...termin('tv', 138, 'TOGGO'), staffelFolge: [2, 2] }))
const ytVideo = { id: 1, streams: [{ platform: 'youtube', url: 'https://www.youtube.com/watch?v=b', zugang: 'kostenlos' }] } as unknown as Title
pruefe('Einzelvideo ohne Nummer: Termin ohne Nummer ist frei, Folge 3 nicht', terminKostenlos(ytVideo, termin('youtube')) && !terminKostenlos(ytVideo, termin('youtube', 3)))
/* Aus 17f35e7, an die Regel des Dirigenten angepasst: ein freier YouTube-Weg macht den Netflix-Termin ebenso wenig frei. */
const bfMitYoutube = { ...bf, watchLinks: [...bf.watchLinks!, { name: 'YouTube', url: 'https://www.youtube.com/watch?v=abc', kind: 'stream', zugang: 'kostenlos' }] } as unknown as Title
const nfMitYoutube = { ...termin('netflix', 1), titleId: 100388 }
schreibeKostenlosAuskunft([nfMitYoutube], new Map([[100388, bfMitYoutube]]))
pruefe('Netflix-Termin heute: auch ein freier Weg eines anderen Anbieters setzt kein „kostenlos“', nfMitYoutube.kostenlos === undefined, nfMitYoutube)
echteUhr()
pruefe('Filter der Oberfläche zählt die Vorschau weiter als freie Folge', bf.watchLinks!.length === 1 && kostenloseFolgen(bf, `${HEUTE}T12:00`)?.frei === 1)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-akibapass-sprache: ok')
