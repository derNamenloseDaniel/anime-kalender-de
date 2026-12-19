/**
 * Zusicherungen: Die Sprache eines freenet-meinVOD-Films kommt aus `ajax/GetItem.json` (F166 A, 29.11.2026; die Filmseite selbst ist eine JS-Hülle).
 * Läuft in `check:logic`, kein Netz; die Antworten sind gekürzte echte Abrufe vom 29.11.2026 (Aura, Ghost in the Shell, Prinzessin Mononoke, Mushi-Shi S01).
 */
import type { Title } from '../shared/types.ts'
import { ABSTAND_MS, type Abruf, type FreenetBefund, type FreenetDatei, befundeAusAntwort, crawlDelaySekunden, freenetFilmKennung, freenetUrteil, holeFreenetItems, reihenfolge, setzeFreenetSprache, spracheAusItem } from './lib/freenet-sprache.ts'
import { kennzeichneFreenet, schwesterFehler } from './lib/schwester-shop.ts'
import { abstandMin, faelligeLaeufe } from '../shared/weckplan.ts'
import { urteilSchwesterShop } from '../shared/vermutung-beleg.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const ANTWORT = {
  items: [
    { id: 'mo42896013', name: 'Ghost in the Shell', lang: { deu: 'Deutsch' }, languages: ['Deutsch'], subtitles: null },
    { id: 'mo44885837', name: 'Prinzessin Mononoke', lang: { deu: 'Deutsch' }, languages: ['Deutsch'], subtitles: ['Deutsch für Hörgeschädigte'] },
    { id: 'se45148453', seriesId: 'sr45146487', name: 'Mushi-Shi S01', season: '1', numberOfEpisodes: '13' },
  ],
  Status: { Code: 0, Text: 'Ok' },
}
const b = befundeAusAntwort(ANTWORT, ['se45148453', 'mo42896013', 'mo44885837'], '2026-11-29')
pruefe('Film mit languages [Deutsch] → de', b.mo42896013?.sprache === 'de' && b.mo44885837?.sprache === 'de', b)
pruefe('angefragte Kennung ohne Sprache in der Antwort (Serienstaffel): Befund „offen“ mit Tag, damit sie nicht jeden Lauf zuerst kommt', b.se45148453?.sprache === 'offen' && b.se45148453.am === '2026-11-29', b.se45148453)
pruefe('angefragte Kennung ohne Item in der Antwort: Befund „offen“ mit Tag', befundeAusAntwort(ANTWORT, ['mo99'], '2026-11-29').mo99?.sprache === 'offen' && befundeAusAntwort(ANTWORT, ['mo99'], '2026-11-29').mo99.sprachen.length === 0)
pruefe('Untertitel „Deutsch für Hörgeschädigte“ ändern das Urteil nicht', b.mo44885837.sprachen.join() === 'Deutsch', b.mo44885837)
pruefe('Antwort mit Status ≠ 0: nichts', Object.keys(befundeAusAntwort({ ...ANTWORT, Status: { Code: 5 } }, ['mo42896013'], 'h')).length === 0)
pruefe('Antwort ohne items: nichts', Object.keys(befundeAusAntwort({ Status: { Code: 0 } }, ['mo1'], 'h')).length === 0)
pruefe('Item, das nicht angefragt wurde, zählt nicht', !('mo44885837' in befundeAusAntwort(ANTWORT, ['mo42896013'], 'h')))

for (const sprachen of [['Japanisch'], ['German'], ['de'], ['OV'], ['Englisch']]) pruefe(`nur ${sprachen[0]}: offen, nie ohne Deutsch geraten (nicht gemessen)`, spracheAusItem({ languages: sprachen }).sprache === 'offen', spracheAusItem({ languages: sprachen }))
pruefe('Englisch und Deutsch → de', spracheAusItem({ languages: ['Englisch', 'Deutsch'] }).sprache === 'de')
pruefe('leere Liste → offen', spracheAusItem({ languages: [] }).sprache === 'offen')
pruefe('fehlende Liste → offen', spracheAusItem({}).sprache === 'offen')
pruefe('„Deutsch (Audiodeskription)“ ohne reines Deutsch: offen, ', spracheAusItem({ languages: ['Deutsch (Audiodeskription)'] }).sprache === 'offen')

pruefe('Kennung Film', freenetFilmKennung('https://freenet-video.meinvod.de/aura-koga-maryuins-last-war-mo43752638') === 'mo43752638')
pruefe('Kennung bei shop.freenet-video.de', freenetFilmKennung('https://shop.freenet-video.de/aura-koga-maryuins-last-war-mo43752638') === 'mo43752638')
pruefe('Serie hat keine Filmkennung', freenetFilmKennung('https://freenet-video.meinvod.de/mushi-shi-s01-se45148453') === undefined)
pruefe('Kennung mit Schrägstrich am Ende', freenetFilmKennung('https://freenet-video.meinvod.de/aura-mo43752638/') === 'mo43752638')
pruefe('Kennung mit Suchteil in der Adresse', freenetFilmKennung('https://freenet-video.meinvod.de/aura-mo43752638?x=1') === 'mo43752638')
pruefe('Sprachen bleiben am Befund (nur Japanisch)', JSON.stringify(spracheAusItem({ languages: ['Japanisch'] })) === JSON.stringify({ sprache: 'offen', sprachen: ['Japanisch'] }))
pruefe('offen trägt die gelesenen Sprachen', JSON.stringify(spracheAusItem({ languages: ['Deutsch (Audiodeskription)'] }).sprachen) === JSON.stringify(['Deutsch (Audiodeskription)']))
pruefe('Leerstrings und Nicht-Strings fallen heraus, Leerraum um „Deutsch“ stört nicht', JSON.stringify(spracheAusItem({ languages: ['', 3, ' Deutsch '] })) === JSON.stringify({ sprache: 'de', sprachen: [' Deutsch '] }))
pruefe('nur Leerraum → offen', spracheAusItem({ languages: ['  '] }).sprache === 'offen')
pruefe('languages als Text statt Liste → offen', spracheAusItem({ languages: 'Deutsch' }).sprache === 'offen')
pruefe('Befund trägt Datum und Sprachen', JSON.stringify(b.mo42896013) === JSON.stringify({ sprache: 'de', sprachen: ['Deutsch'], am: '2026-11-29' }), b.mo42896013)
pruefe('Abstand zwischen Abrufen: 300 s laut robots.txt (Crawl-delay)', ABSTAND_MS === 300_000)
pruefe('Wecker: Samstag 22 UTC startet den Sammler', faelligeLaeufe(new Date('2026-11-28T22:00:00Z')).includes('freenet-sprache.yml'))
pruefe('Wecker: Freitag 22 UTC und Samstag 21 UTC nicht', !faelligeLaeufe(new Date('2026-11-27T22:00:00Z')).includes('freenet-sprache.yml') && !faelligeLaeufe(new Date('2026-11-28T21:00:00Z')).includes('freenet-sprache.yml'))
pruefe('Wecker: Mindestabstand 3 Tage', abstandMin('freenet-sprache.yml') === 4320)
pruefe('keine Adresse: keine Kennung, kein Absturz', freenetFilmKennung('kein-url-mo123') === undefined)
pruefe('TMDB-Adresse hat keine', freenetFilmKennung('https://www.themoviedb.org/movie/227268/watch?locale=DE') === undefined)

const film = (id: number, url: string, episodes = 1, extra: object = {}): Title =>
  ({ id, episodes, watchLinks: [{ name: 'freenet meinVOD', url, kind: 'buy', ...extra }, { name: 'maxdome', url: 'https://x.example/m', kind: 'buy', dubRanges: [{ from: 1, to: 1, dub: true }] }] }) as unknown as Title
const URL_A = 'https://freenet-video.meinvod.de/aura-koga-maryuins-last-war-mo43752638'
const URL_B = 'https://freenet-video.meinvod.de/ghost-in-the-shell-mo42896013'
const URL_C = 'https://freenet-video.meinvod.de/prinzessin-mononoke-mo44885837'
const heute = '2026-11-29'
const datei = (items: Record<string, Partial<FreenetBefund>>): FreenetDatei => ({ items: Object.fromEntries(Object.entries(items).map(([k, v]) => [k, { sprache: 'de', am: heute, sprachen: [], ...v }])) })

const a = film(1, URL_A)
const n = setzeFreenetSprache([a], datei({ mo43752638: {} }))
pruefe('Aura: Deutsch belegt, Folge 1', JSON.stringify(a.watchLinks![0].dubRanges) === JSON.stringify([{ from: 1, to: 1, dub: true }]) && n.de === 1, a.watchLinks![0])
pruefe('Aura: danach keine Schwester-Shop-Ableitung mehr', kennzeichneFreenet(a.watchLinks!) === 0 && !a.watchLinks![0].dubAbgeleitet, a.watchLinks![0])
const abgeleitet = film(2, URL_B, 1, { dubAbgeleitet: 'schwester-shop' })
setzeFreenetSprache([abgeleitet], datei({ mo42896013: {} }))
pruefe('eigener Beleg löst „laut Schwester-Shop“ ab', !abgeleitet.watchLinks![0].dubAbgeleitet && abgeleitet.watchLinks![0].dubRanges?.[0].dub === true, abgeleitet.watchLinks![0])
const ohne = film(3, URL_C)
setzeFreenetSprache([ohne], datei({ mo44885837: { sprache: 'offen', sprachen: ['Japanisch'] } }))
pruefe('Befund „offen“ (nur Japanisch): kein dub false, kein Marker-Eingriff', !ohne.watchLinks![0].dubRanges, ohne.watchLinks![0])
const kein = film(4, URL_A)
setzeFreenetSprache([kein], datei({}))
pruefe('kein Befund in der Datei: Weg bleibt unverändert', !kein.watchLinks![0].dubRanges && !kein.watchLinks![0].dubAbgeleitet)
const eigene = film(5, URL_A, 1, { dubRanges: [{ from: 1, to: 1, dub: false }] })
setzeFreenetSprache([eigene], datei({ mo43752638: {} }))
pruefe('eigene Angabe am Weg bleibt', eigene.watchLinks![0].dubRanges![0].dub === false)
const drei = film(6, URL_A, 3)
const nm = setzeFreenetSprache([drei], datei({ mo43752638: {} }))
pruefe('Titel mit 3 Folgen: Film-Weg belegt keine Folgen, offen und mit Titel-ID und Kennung gezählt', !drei.watchLinks![0].dubRanges && nm.mehrfolgig.join() === 'Anime 6 (mo43752638)', nm)
const dreiMarker = film(10, URL_A, 3, { dubAbgeleitet: 'schwester-shop' })
setzeFreenetSprache([dreiMarker], datei({ mo43752638: {} }))
pruefe('Titel mit 3 Folgen und Befund: Marker abgelöst, kein dubRanges', !dreiMarker.watchLinks![0].dubAbgeleitet && !dreiMarker.watchLinks![0].dubRanges, dreiMarker.watchLinks![0])
const dreiGesperrt = film(11, URL_A, 3)
kennzeichneFreenet(dreiGesperrt.watchLinks!, (w) => freenetUrteil(w, datei({ mo43752638: {} })))
pruefe('Marker trotz Befund: kennzeichneFreenet setzt ihn bei Befund auch ohne dubRanges nicht', !dreiGesperrt.watchLinks![0].dubAbgeleitet, dreiGesperrt.watchLinks![0])
const dreiOffen = film(12, URL_A, 3)
kennzeichneFreenet(dreiOffen.watchLinks!, (w) => freenetUrteil(w, datei({ mo43752638: { sprache: 'offen' } })))
pruefe('Befund „offen“ sperrt den Marker nicht', dreiOffen.watchLinks![0].dubAbgeleitet === 'schwester-shop', dreiOffen.watchLinks![0])
pruefe('Urteil Schwester-Shop: de belegt, offen/ohne Befund bleibt', urteilSchwesterShop('de') === 'belegt' && urteilSchwesterShop('offen') === 'bleibt' && urteilSchwesterShop(undefined) === 'bleibt')
pruefe('freenetUrteil: Weg ohne Kennung → bleibt', freenetUrteil({ name: 'freenet meinVOD', url: 'https://x.example/serie-se1', kind: 'buy' }, datei({ se1: {} })) === 'bleibt')
const markiert = film(13, URL_A, 3, { dubAbgeleitet: 'schwester-shop' })
pruefe('Wächter: Marker trotz Katalogbefund wird gemeldet, ohne Befund nicht', schwesterFehler([markiert], (w) => freenetUrteil(w, datei({ mo43752638: {} }))).some((f) => f.includes('Marker trotz Befund')) && schwesterFehler([markiert], (w) => freenetUrteil(w, datei({}))).length === 0)
const serie = film(7, 'https://freenet-video.meinvod.de/mushi-shi-s01-se45148453')
setzeFreenetSprache([serie], datei({ se45148453: {} }))
pruefe('Serienwege bleiben unberührt', !serie.watchLinks![0].dubRanges)
const fremd = film(8, URL_A)
fremd.watchLinks![0].name = 'maxdome'
setzeFreenetSprache([fremd], datei({ mo43752638: {} }))
pruefe('nur freenet-Wege werden berührt', fremd.watchLinks![0].dubRanges === undefined)
const nur = film(9, URL_A)
setzeFreenetSprache([nur], datei({ mo43752638: { sprache: 'offen' } }))
pruefe('Befund „offen“ setzt nichts', !nur.watchLinks![0].dubRanges)

const alt = (tage: number): string => new Date(Date.parse(heute) - tage * 864e5).toISOString().slice(0, 10)
const d = datei({ mo2: { am: alt(40) }, mo3: { am: alt(10) }, mo4: { am: alt(90) } })
pruefe('Reihenfolge: nie gelesen zuerst, dann älteste; frische bleiben draußen', reihenfolge(['mo3', 'mo2', 'mo1', 'mo4'], d, heute).join() === 'mo1,mo4,mo2', reihenfolge(['mo3', 'mo2', 'mo1', 'mo4'], d, heute))
const d2 = datei({ mo2: { am: alt(40) }, mo4: { am: alt(90) }, mo6: { am: alt(60) }, mo8: { am: alt(35) } })
pruefe('Reihenfolge: ältere vor jüngeren, nie gelesene vorn', reihenfolge(['mo2', 'mo8', 'mo4', 'mo6', 'mo1'], d2, heute).join() === 'mo1,mo4,mo6,mo2,mo8', reihenfolge(['mo2', 'mo8', 'mo4', 'mo6', 'mo1'], d2, heute))
pruefe('Reihenfolge: auch umgekehrt eingegeben', reihenfolge(['mo1', 'mo6', 'mo4', 'mo8', 'mo2'], d2, heute).join() === 'mo1,mo4,mo6,mo2,mo8')
pruefe('Grenze: genau 28 Tage alt ist noch frisch, 29 nicht', reihenfolge(['mo5'], datei({ mo5: { am: alt(28) } }), heute).length === 0 && reihenfolge(['mo5'], datei({ mo5: { am: alt(29) } }), heute).length === 1)

pruefe('Crawl-delay aus der robots.txt (Gruppe *)', crawlDelaySekunden('User-agent: *\nCrawl-delay: 300\n', 'anime-kalender-de') === 300)
pruefe('Crawl-delay einer fremden Gruppe zählt nicht', crawlDelaySekunden('User-agent: BadBot\nCrawl-delay: 900\n', 'anime-kalender-de') === undefined)
pruefe('Crawl-delay: eigene Gruppe und *, das größte', crawlDelaySekunden('User-agent: *\nCrawl-delay: 300\n\nUser-agent: anime-kalender-de\nCrawl-delay: 600 # eigener\n', 'anime-kalender-de') === 600)
pruefe('Crawl-delay: zwei Agent-Zeilen, die zweite trifft → die Gruppe gilt', crawlDelaySekunden('User-agent: BadBot\nUser-agent: anime-kalender-de\nCrawl-delay: 900\n', 'anime-kalender-de') === 900)
pruefe('Crawl-delay: zwei Agent-Zeilen, nur die erste trifft → die Gruppe gilt', crawlDelaySekunden('User-agent: anime-kalender-de\nUser-agent: BadBot\nCrawl-delay: 900\n', 'anime-kalender-de') === 900)
pruefe('Crawl-delay: eine neue Gruppe nach einer Regelzeile beginnt neu', crawlDelaySekunden('User-agent: anime-kalender-de\nCrawl-delay: 5\nUser-agent: Other\nCrawl-delay: 900\n', 'anime-kalender-de') === 5)
pruefe('Crawl-delay ohne Zahl: ignoriert', crawlDelaySekunden('User-agent: *\nCrawl-delay: bald\nCrawl-delay:\n', 'anime-kalender-de') === undefined)
/* Das größte gilt auch, wenn es zuerst steht (nicht die zuletzt gelesene Zahl), und 0 bleibt 0 (nicht 1 als Anfangswert). */
pruefe('Crawl-delay: zwei Angaben, die größere zuerst (900, dann 5) → 900', crawlDelaySekunden('User-agent: *\nCrawl-delay: 900\nCrawl-delay: 5\n', 'anime-kalender-de') === 900)
pruefe('Crawl-delay: zwei Angaben, die kleinere zuerst (5, dann 900) → 900', crawlDelaySekunden('User-agent: *\nCrawl-delay: 5\nCrawl-delay: 900\n', 'anime-kalender-de') === 900)
pruefe('Crawl-delay: 0 bleibt 0', crawlDelaySekunden('User-agent: *\nCrawl-delay: 0\n', 'anime-kalender-de') === 0)

/* Abrufe: Reihenfolge von Pause und Abruf, Gruppen, Sperre */
const ROBOTS = 'User-agent: *\nCrawl-delay: 300\nDisallow: /suche/\nDisallow: /admin/\n'
const antwortFuer = (ids: string[]) => ({ items: ids.map((id) => ({ id, languages: ['Deutsch'] })), Status: { Code: 0 } })
function kulisse(opt: { status?: (gruppe: string[]) => number; robots?: { status: number; text: string } } = {}) {
  const spur: string[] = []
  const pausen: number[] = []
  const abruf: Abruf = {
    holeRobots: async () => { spur.push('robots'); return opt.robots ?? { status: 200, text: ROBOTS } },
    holeItems: async (k) => { spur.push(`abruf ${k.join(',')}`); return { status: opt.status?.(k) ?? 201, json: async () => antwortFuer(k) } },
    pause: async (ms) => { spur.push('pause'); pausen.push(ms) },
  }
  return { spur, abruf, pausen }
}
{
  const k = kulisse()
  const lauf = await holeFreenetItems(['mo1', 'mo2', 'mo3', 'mo4', 'mo5', 'mo6'], k.abruf, heute, () => {}, () => {})
  pruefe('Pausen: mindestens 300 s (robots.txt ohne Crawl-delay)', k.pausen.length === 2 && k.pausen.every((ms) => ms === ABSTAND_MS) && lauf.abstandMs === ABSTAND_MS, k.pausen)
}
{
  const k = kulisse({ robots: { status: 200, text: 'User-agent: *\nDisallow: /suche/\n' } })
  const lauf = await holeFreenetItems(['mo1', 'mo2', 'mo3', 'mo4', 'mo5', 'mo6'], k.abruf, heute, () => {}, () => {})
  pruefe('robots.txt ohne Crawl-delay: Pausen 300 s', k.pausen.every((ms) => ms === ABSTAND_MS) && lauf.abstandMs === ABSTAND_MS, k.pausen)
  const gesperrt = await holeFreenetItems(['mo1'], kulisse({ robots: { status: 200, text: 'User-agent: *\nDisallow: /\n' } }).abruf, heute, () => {}, () => {})
  pruefe('robots sperrt: Lauf endet vor der Pause, Abstand bleibt 300 s', gesperrt.abrufe === 0 && gesperrt.abstandMs === ABSTAND_MS, gesperrt)
}
{
  const k = kulisse({ robots: { status: 200, text: 'User-agent: *\nCrawl-delay: 600\n' } })
  await holeFreenetItems(['mo1', 'mo2', 'mo3', 'mo4', 'mo5', 'mo6'], k.abruf, heute, () => {}, () => {})
  pruefe('Crawl-delay 600 der robots.txt gilt: Pausen 600 s', k.pausen.length === 2 && k.pausen.every((ms) => ms === 600_000), k.pausen)
}
{
  const k = kulisse({ robots: { status: 200, text: 'User-agent: *\nCrawl-delay: 10\n' } })
  await holeFreenetItems(['mo1', 'mo2', 'mo3', 'mo4', 'mo5', 'mo6'], k.abruf, heute, () => {}, () => {})
  pruefe('Crawl-delay unter 300 senkt den Abstand nie', k.pausen.every((ms) => ms === ABSTAND_MS), k.pausen)
}
{
  /* Die Gruppe unseres Namens (nicht nur `*`) wird mit dem Projektnamen gelesen: 600 s und 900 s statt 300 s. */
  for (const [robots, soll] of [['User-agent: anime-kalender-de\nCrawl-delay: 600\n', 600_000], ['User-agent: *\nCrawl-delay: 300\n\nUser-agent: anime-kalender-de\nCrawl-delay: 900\n', 900_000]] as const) {
    const k = kulisse({ robots: { status: 200, text: robots } })
    const lauf = await holeFreenetItems(['mo1', 'mo2', 'mo3', 'mo4', 'mo5', 'mo6'], k.abruf, heute, () => {}, () => {})
    pruefe(`Crawl-delay der eigenen Gruppe (${soll / 1000} s): Pausen und Abstand ${soll / 1000} s`, k.pausen.length === 2 && k.pausen.every((ms) => ms === soll) && lauf.abstandMs === soll, { pausen: k.pausen, abstandMs: lauf.abstandMs })
  }
}
const ids = ['mo1', 'mo2', 'mo3', 'mo4', 'mo5', 'mo6', 'mo7']
{
  const k = kulisse()
  const gelesen: string[] = []
  const lauf = await holeFreenetItems(ids, k.abruf, heute, () => {}, (x) => gelesen.push(...Object.keys(x)))
  pruefe('Ablauf: robots, Pause, Gruppe von 5, Pause, Rest; keine Pause am Ende', k.spur.join(' | ') === 'robots | pause | abruf mo1,mo2,mo3,mo4,mo5 | pause | abruf mo6,mo7', k.spur)
  pruefe('alle sieben gelesen, zwei Abrufe, nicht pausiert', lauf.abrufe === 2 && lauf.gelesen === 7 && gelesen.length === 7 && lauf.pausiert === false, lauf)
}
{
  const k = kulisse()
  const lauf = await holeFreenetItems(['mo1', 'mo2', 'mo3', 'mo4', 'mo5'], k.abruf, heute, () => {}, () => {})
  pruefe('genau eine volle Gruppe: ein Abruf, keine Pause danach', lauf.abrufe === 1 && k.spur.join(' | ') === 'robots | pause | abruf mo1,mo2,mo3,mo4,mo5', k.spur)
}
{
  const k = kulisse()
  const befunde: Record<string, FreenetBefund>[] = []
  await holeFreenetItems(['mo1', 'mo2'], k.abruf, '2026-11-29', () => {}, (x) => befunde.push(x))
  pruefe('Befund aus dem Abruf trägt das Datum des Laufs', befunde[0]?.mo1?.am === '2026-11-29' && befunde[0]?.mo2?.am === '2026-11-29', befunde)
}
for (const status of [199, 300, 500]) {
  const k = kulisse({ status: () => status })
  const warnungen: string[] = []
  const gelesen: string[] = []
  await holeFreenetItems(['mo1', 'mo2'], k.abruf, heute, (t) => warnungen.push(t), (x) => gelesen.push(...Object.keys(x)))
  pruefe(`HTTP ${status}: kein Befund, Warnzeile mit Status und Kennungen`, gelesen.length === 0 && warnungen.some((w) => w.includes(`HTTP ${status}`) && w.includes('mo1,mo2')), warnungen)
}
for (const status of [200, 201, 299]) {
  const k = kulisse({ status: () => status })
  const gelesen: string[] = []
  await holeFreenetItems(['mo1'], k.abruf, heute, () => {}, (x) => gelesen.push(...Object.keys(x)))
  pruefe(`HTTP ${status} gilt als Antwort`, gelesen.join() === 'mo1')
}
{
  const k = kulisse({ robots: { status: 404, text: 'User-agent: *\nDisallow: /' } })
  const lauf = await holeFreenetItems(['mo1'], k.abruf, heute, () => {}, () => {})
  pruefe('robots 404: keine Datei, der Text der Fehlerseite zählt nicht', lauf.abrufe === 1)
}
{
  const k = kulisse({ robots: { status: 200, text: 'User-agent: anime-kalender-de\nDisallow: /\n' } })
  const warnungen: string[] = []
  const lauf = await holeFreenetItems(['mo1'], k.abruf, heute, (t) => warnungen.push(t), () => {})
  pruefe('robots sperrt uns namentlich: kein Abruf, Warnzeile', lauf.abrufe === 0 && warnungen.some((w) => w.includes('robots.txt sperrt')), warnungen)
}
{
  const k = kulisse({ robots: { status: 200, text: 'User-agent: *\nDisallow: /ajax/Other\nDisallow: /suche/\n' } })
  const lauf = await holeFreenetItems(['mo1'], k.abruf, heute, () => {}, () => {})
  pruefe('robots sperrt nur einen anderen Pfad: Abruf läuft', lauf.abrufe === 1)
}
{
  const k = kulisse({ robots: { status: 200, text: 'User-agent: *\nDisallow: /ajax/GetItem\n' } })
  const lauf = await holeFreenetItems(['mo1'], k.abruf, heute, () => {}, () => {})
  pruefe('robots sperrt den Pfad GetItem: kein Abruf', lauf.abrufe === 0)
}
{
  const k = kulisse({ status: (g) => (g.includes('mo6') ? 429 : 200) })
  const warnungen: string[] = []
  const gelesen: string[] = []
  const lauf = await holeFreenetItems([...ids, 'mo8', 'mo9', 'mo10', 'mo11', 'mo12'], k.abruf, heute, (t) => warnungen.push(t), (x) => gelesen.push(...Object.keys(x)))
  pruefe('429: Lauf pausiert, kein weiterer Abruf, nichts aus der gesperrten Gruppe', lauf.pausiert && lauf.abrufe === 2 && gelesen.length === 5 && k.spur.filter((s) => s.startsWith('abruf')).length === 2, { lauf, spur: k.spur })
  pruefe('429: Warnzeile mit Status', warnungen.some((w) => w.includes('429')), warnungen)
}
{
  const k = kulisse({ status: () => 403 })
  const lauf = await holeFreenetItems(ids, k.abruf, heute, () => {}, () => { throw new Error('darf nichts schreiben') })
  pruefe('403 gleich beim ersten Abruf: Pause, nichts geschrieben', lauf.pausiert && lauf.gelesen === 0)
}
{
  const k = kulisse({ status: (g) => (g.includes('mo1') ? 500 : 200) })
  const gelesen: string[] = []
  const lauf = await holeFreenetItems(ids, k.abruf, heute, () => {}, (x) => gelesen.push(...Object.keys(x)))
  pruefe('500 bei einer Gruppe: übersprungen, nächste Gruppe läuft, kein Befund für die erste', !lauf.pausiert && gelesen.join() === 'mo6,mo7', gelesen)
}
{
  const k = kulisse()
  const wirft: Abruf = { ...k.abruf, holeItems: async (g) => { if (g.includes('mo1')) throw new Error('Timeout'); return { status: 201, json: async () => antwortFuer(g) } } }
  const warnungen: string[] = []
  const gelesen: string[] = []
  const lauf = await holeFreenetItems(ids, wirft, heute, (t) => warnungen.push(t), (x) => gelesen.push(...Object.keys(x)))
  pruefe('Netzfehler bei einer Gruppe: Warnung mit Ursache, nächste Gruppe läuft, kein Befund', warnungen.some((w) => w.includes('Timeout')) && gelesen.join() === 'mo6,mo7' && !lauf.pausiert, { warnungen, gelesen })
}
{
  const k = kulisse({ robots: { status: 503, text: '' } })
  const warnungen: string[] = []
  const lauf = await holeFreenetItems(ids, k.abruf, heute, (t) => warnungen.push(t), () => {})
  pruefe('robots 503: kein Abruf der Items', lauf.abrufe === 0 && !k.spur.some((s) => s.startsWith('abruf')), k.spur)
  pruefe('robots 503: Warnzeile mit Status', warnungen.some((w) => w.includes('nicht lesbar') && w.includes('503')), warnungen)
}
{
  const k = kulisse({ robots: { status: 200, text: 'User-agent: *\nDisallow: /ajax/\n' } })
  const lauf = await holeFreenetItems(ids, k.abruf, heute, () => {}, () => {})
  pruefe('robots sperrt /ajax/: kein Abruf', lauf.abrufe === 0)
}
{
  const k = kulisse()
  const viele = Array.from({ length: 400 }, (_, i) => `mo${i + 1}`)
  const lauf = await holeFreenetItems(viele, k.abruf, heute, () => {}, () => {})
  pruefe('höchstens 58 Abrufe je Lauf', lauf.abrufe === 58 && k.spur.filter((s) => s.startsWith('abruf')).length === 58, lauf.abrufe)
  pruefe('Pausen: nach robots und zwischen den Abrufen, keine nach dem letzten (58)', k.spur.filter((s) => s === 'pause').length === 58 && k.spur.at(-1)!.startsWith('abruf'), k.spur.slice(-3))
}
{
  const k = kulisse()
  const lauf = await holeFreenetItems([], k.abruf, heute, () => {}, () => {})
  pruefe('nichts dran: nicht einmal robots.txt', lauf.abrufe === 0 && k.spur.length === 0, k.spur)
}

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-freenet-sprache: ok')
