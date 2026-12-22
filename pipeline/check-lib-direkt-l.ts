/**
 * Direkte Tests für zwölf Exporte aus `pipeline/lib/`, die bisher nur mittelbar über ihre Aufrufer liefen (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil L: Meldungen und Kanäle):
 * `begannVor`, `omuTitelAusKatalog` (news-omu), `felderVon`, `meldungsKennung` (news-felder-fest), `haltPremiereFest`, `traegtFestgehaltenesWeiterer` (news-einfrieren),
 * `netflixFolgenliste`, `menuelaengeAusText` (netflix-staffeln), `merkEintraege`, `ladeMerkliste` (kanal-merkliste), `eigentuemer`, `fehlDoppelungen` (gleiche-adresse).
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling); je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz, kein `public/data`: Dateien liegen in einem Wegwerf-Ordner unter `os.tmpdir()`, den der Test am Ende wieder entfernt.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'
import type { NewsMeldung } from '../shared/news-typen.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import type { NewsHistorie } from './lib/news.ts'
import { begannVor, omuTitelAusKatalog } from './lib/news-omu.ts'
import { felderVon, meldungsKennung } from './lib/news-felder-fest.ts'
import { haltPremiereFest, traegtFestgehaltenesWeiterer } from './lib/news-einfrieren.ts'
import { menuelaengeAusText, netflixFolgenliste } from './lib/netflix-staffeln.ts'
import { ladeMerkliste, merkEintraege } from './lib/kanal-merkliste.ts'
import { eigentuemer, fehlDoppelungen } from './lib/gleiche-adresse.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

// ---------------------------------------------------------------------------------------------------------------------
// begannVor: mit beiden Starttagen zählt der Tag, sonst das Jahr (jpYear vor jpStart), ohne Angabe nie
// ---------------------------------------------------------------------------------------------------------------------
pruefe('begannVor: beide Tage, u früher', begannVor({ jpStart: '2026-01-01' }, { jpStart: '2026-04-01' }))
pruefe('begannVor: beide Tage, u später', !begannVor({ jpStart: '2026-04-01' }, { jpStart: '2026-01-01' }))
pruefe('begannVor: beide Tage gleich', !begannVor({ jpStart: '2026-04-01' }, { jpStart: '2026-04-01' }))
pruefe('begannVor: Tag zählt vor dem Jahr (u später im Tag, aber größeres jpYear)', begannVor({ jpStart: '2021-01-01', jpYear: 2025 }, { jpStart: '2021-06-01', jpYear: 2020 }))
pruefe('begannVor: Tag zählt vor dem Jahr (u früheres jpYear, aber späterer Tag)', !begannVor({ jpStart: '2021-06-01', jpYear: 2019 }, { jpStart: '2021-01-01', jpYear: 2024 }))
pruefe('begannVor: nur Jahre, u früher', begannVor({ jpYear: 2020 }, { jpYear: 2022 }))
pruefe('begannVor: nur Jahre, u später', !begannVor({ jpYear: 2022 }, { jpYear: 2020 }))
pruefe('begannVor: gleiches Jahr ohne Tage ist nicht früher', !begannVor({ jpYear: 2021 }, { jpYear: 2021 }))
pruefe('begannVor: Tag gegen Jahr, u früheres Jahr', begannVor({ jpStart: '2019-05-05' }, { jpYear: 2021 }))
pruefe('begannVor: Jahr gegen Tag, u früheres Jahr', begannVor({ jpYear: 2018 }, { jpStart: '2019-01-01' }))
pruefe('begannVor: Tag gegen Jahr, gleiches Jahr', !begannVor({ jpStart: '2021-01-01' }, { jpYear: 2021 }))
pruefe('begannVor: jpYear geht vor jpStart (u zählt 2023, nicht 2020)', !begannVor({ jpStart: '2020-01-01', jpYear: 2023 }, { jpYear: 2022 }))
pruefe('begannVor: ohne Angabe bei u', !begannVor({}, { jpYear: 2022 }))
pruefe('begannVor: ohne Angabe bei t', !begannVor({ jpYear: 2020 }, {}))
pruefe('begannVor: ohne Angabe bei beiden', !begannVor({}, {}))

// ---------------------------------------------------------------------------------------------------------------------
// omuTitelAusKatalog: liest `<out>/ohne-synchro.json`; nur Titel mit `ankuendigung` (Synchro angekündigt oder offen) oder `synchroAnkuendigung` (ohne Tag), Rest nachgerüstet
// ---------------------------------------------------------------------------------------------------------------------
const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-l-'))
try {
  const ank = (synchro: 'angekuendigt' | 'offen') => ({ platform: 'crunchyroll', omuAb: '2026-12-10', synchro, quellen: ['https://example.org/q'], stand: '2026-12-01' })
  const katalog = join(wurzel, 'katalog')
  mkdirSync(katalog, { recursive: true })
  writeFileSync(
    join(katalog, 'ohne-synchro.json'),
    JSON.stringify([
      { id: 101, titleEn: 'Show One', titleRomaji: 'Shou Wan', ankuendigung: ank('angekuendigt'), coverImage: 'abc.jpg' },
      { id: 102, titleRomaji: 'Zwei Ä', ankuendigung: ank('offen'), streams: [{ platform: 'crunchyroll', url: 'https://x.example/s' }], slug: 'eigener-slug', coverImage: 'https://cdn.example/y.jpg' },
      { id: 103, ankuendigung: ank('angekuendigt') },
      { id: 104, titleEn: 'Ohne Ankündigung' },
      { id: 105, titleEn: 'Auch ohne', ankuendigung: null },
      { id: 106, titleEn: 'Offen Zwei', ankuendigung: ank('offen'), coverImage: 'http://alt.example/c.jpg' },
      { id: 109, titleEn: 'Ohne Tag', synchroAnkuendigung: { quelle: 'https://example.org/q', stand: '2026-12-15', anbieter: 'Crunchyroll' } },
    ]),
  )
  const raus = omuTitelAusKatalog(katalog)
  gleich('omuTitelAusKatalog: nur Titel mit Ankündigung, Reihenfolge der Datei', raus.map((t) => t.id), [101, 102, 103, 106, 109])
  gleich('omuTitelAusKatalog: Synchro angekündigt und offen bleiben beide erhalten (kein Filter auf Synchro)', raus.map((t) => t.ankuendigung?.synchro), ['angekuendigt', 'offen', 'angekuendigt', 'offen', undefined])
  gleich('omuTitelAusKatalog: Kennung-Slug aus titleEn vor Romaji', raus[0]!.slug, 'show-one-101')
  gleich('omuTitelAusKatalog: Slug aus Romaji mit Umlaut', raus[1]!.slug, 'eigener-slug')
  gleich('omuTitelAusKatalog: Slug ohne Namen aus der Kennung', raus[2]!.slug, '103-103')
  gleich('omuTitelAusKatalog: Slug aus titleEn', raus[3]!.slug, 'offen-zwei-106')
  gleich('omuTitelAusKatalog: Cover ohne http bekommt die AniList-Basis', raus[0]!.coverImage, 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/abc.jpg')
  gleich('omuTitelAusKatalog: https-Cover bleibt', raus[1]!.coverImage, 'https://cdn.example/y.jpg')
  gleich('omuTitelAusKatalog: http-Cover bleibt', raus[3]!.coverImage, 'http://alt.example/c.jpg')
  pruefe('omuTitelAusKatalog: Titel ohne Cover bleibt ohne Cover', raus[2]!.coverImage === undefined)
  gleich('omuTitelAusKatalog: fehlende Anbieter-Liste wird leer', [raus[0]!.streams, raus[2]!.streams, raus[3]!.streams], [[], [], []])
  gleich('omuTitelAusKatalog: vorhandene Anbieter-Liste bleibt', raus[1]!.streams, [{ platform: 'crunchyroll', url: 'https://x.example/s' }])
  const romaji: Partial<Title> = { id: 107, titleRomaji: 'Zwei Ä', ankuendigung: ank('offen') as Title['ankuendigung'] }
  const kat2 = join(wurzel, 'katalog2')
  mkdirSync(kat2, { recursive: true })
  writeFileSync(join(kat2, 'ohne-synchro.json'), JSON.stringify([romaji, { id: 108, titleRomaji: 'Über Ström', ankuendigung: ank('angekuendigt') }]))
  gleich('omuTitelAusKatalog: Slug aus Romaji, Umlaute ausgeschrieben', omuTitelAusKatalog(kat2).map((t) => t.slug), ['zwei-ae-107', 'ueber-stroem-108'])
  gleich('omuTitelAusKatalog: keine Datei, keine Titel', omuTitelAusKatalog(join(wurzel, 'gibt-es-nicht')), [])
  writeFileSync(join(katalog, 'ohne-synchro.json'), '[]')
  gleich('omuTitelAusKatalog: leere Liste', omuTitelAusKatalog(katalog), [])

  // -------------------------------------------------------------------------------------------------------------------
  // ladeMerkliste: Datei `data/kanal-seiten.json` unter der übergebenen Wurzel; fehlt sie, ist die Liste leer
  // -------------------------------------------------------------------------------------------------------------------
  const leer = join(wurzel, 'leer')
  mkdirSync(leer, { recursive: true })
  gleich('ladeMerkliste: ohne Datei leer', ladeMerkliste(leer), [])
  const mitDatei = join(wurzel, 'mit')
  mkdirSync(join(mitDatei, 'data'), { recursive: true })
  const zwei = [
    { anilistId: 7, platform: 'primevideo', url: 'https://www.amazon.de/dp/B0AAAAAAA1', checkedAt: '', note: 'a', kanalOhneBeleg: true },
    { anilistId: 3, platform: 'primevideo', url: 'https://www.amazon.de/dp/B0BBBBBBB2', checkedAt: '', note: 'b', kanalOhneBeleg: true },
  ]
  writeFileSync(join(mitDatei, 'data', 'kanal-seiten.json'), JSON.stringify(zwei))
  gleich('ladeMerkliste: zwei Einträge in Dateireihenfolge, unsortiert', ladeMerkliste(mitDatei), zwei)
  writeFileSync(join(mitDatei, 'data', 'kanal-seiten.json'), '[]')
  gleich('ladeMerkliste: leere Datei', ladeMerkliste(mitDatei), [])
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------------------------------------------------
// felderVon / meldungsKennung
// ---------------------------------------------------------------------------------------------------------------------
const meldung = (m: Partial<NewsMeldung>): NewsMeldung => ({ art: 'neu', ...m })
gleich(
  'felderVon: alle acht Felder in der Reihenfolge von FESTE_FELDER, nicht des Eingangs',
  felderVon(meldung({ schonKaufbar: true, omu: 'synchro-offen', discSeitText: '4 Monaten', jahre: 6, geschaetzt: true, kanal: 'Aniverse', anbieter: 'Prime Video', hinweis: 'h' } as Partial<NewsMeldung>)),
  { hinweis: 'h', anbieter: 'Prime Video', kanal: 'Aniverse', geschaetzt: true, jahre: 6, discSeitText: '4 Monaten', omu: 'synchro-offen', schonKaufbar: true },
)
gleich('felderVon: Reihenfolge der Schlüssel im Ergebnis', Object.keys(felderVon(meldung({ schonKaufbar: false, anbieter: 'A' }))), ['anbieter', 'schonKaufbar'])
gleich('felderVon: nicht festgehaltene Felder fallen weg (weiterer, teil, quelle, datum, release)', felderVon(meldung({ weiterer: true, teil: 'T', quelle: 'q', datum: '2026-12-01', release: 'r', kanal: 'K' })), { kanal: 'K' })
gleich('felderVon: falsche Werte bleiben (false, 0, leerer Text)', felderVon(meldung({ schonKaufbar: false, jahre: 0, hinweis: '' })), { hinweis: '', jahre: 0, schonKaufbar: false })
gleich('felderVon: Meldung ohne feste Felder', felderVon(meldung({ weiterer: true })), {})
gleich('felderVon: Meldung nur mit Art', felderVon(meldung({})), {})
const k = (am: string, id: number, m: Pick<NewsMeldung, 'art' | 'platform' | 'release' | 'datum'>) => meldungsKennung(am, id, m)
gleich('meldungsKennung: alle sechs Teile', k('2026-12-01', 42, { art: 'angekuendigt', platform: 'netflix', release: 'auto-1-netflix', datum: '2026-12-05' }), '2026-12-01|42|angekuendigt|netflix|auto-1-netflix|2026-12-05')
gleich('meldungsKennung: fehlende Teile bleiben leer', k('2026-12-02', 7, { art: 'disc' }), '2026-12-02|7|disc|||')
gleich('meldungsKennung: nur der Termin fehlt', k('2026-12-02', 7, { art: 'neu', platform: 'crunchyroll', release: 'r' }), '2026-12-02|7|neu|crunchyroll|r|')
gleich('meldungsKennung: nur die Plattform fehlt', k('2026-12-02', 7, { art: 'neu', release: 'r', datum: '2026-12-09' }), '2026-12-02|7|neu||r|2026-12-09')
pruefe('meldungsKennung: anderer Tag, andere Kennung', k('2026-12-01', 7, { art: 'neu' }) !== k('2026-12-02', 7, { art: 'neu' }))
pruefe('meldungsKennung: andere Titel-Kennung, andere Kennung', k('2026-12-01', 7, { art: 'neu' }) !== k('2026-12-01', 8, { art: 'neu' }))
pruefe('meldungsKennung: andere Art, andere Kennung', k('2026-12-01', 7, { art: 'neu' }) !== k('2026-12-01', 7, { art: 'disc' }))

// ---------------------------------------------------------------------------------------------------------------------
// haltPremiereFest: Marke gilt nur für Meldungen, die dieser Bau neu erzeugt (Schlüssel noch nicht in `zuerst`)
// ---------------------------------------------------------------------------------------------------------------------
type MitMarke = { schluessel: string; premiere?: boolean; text: string }
const historie = (zuerst: Record<string, string>, premiere?: Record<string, boolean>): NewsHistorie => ({ zuerst, ...(premiere ? { premiere } : {}) }) as unknown as NewsHistorie
{
  const ohneMarke: MitMarke = { schluessel: 'a', text: 'x' }
  const h1 = historie({ a: '2026-12-01' })
  const r1 = haltPremiereFest(h1, [ohneMarke])
  pruefe('haltPremiereFest: Meldung ohne Marke bleibt dasselbe Objekt', r1[0] === ohneMarke)
  pruefe('haltPremiereFest: Meldung ohne Marke legt nichts an', h1.premiere === undefined)

  const neu1: MitMarke = { schluessel: 'neu1', premiere: true, text: 'n1' }
  const neu2: MitMarke = { schluessel: 'neu2', premiere: true, text: 'n2' }
  const h2 = historie({ alt: '2026-12-01' })
  const r2 = haltPremiereFest(h2, [neu1, neu2])
  pruefe('haltPremiereFest: neue Meldungen behalten die Marke (dasselbe Objekt)', r2[0] === neu1 && r2[1] === neu2)
  gleich('haltPremiereFest: neue Meldungen merken sich die Marke', h2.premiere, { neu1: true, neu2: true })

  const schonDa1: MitMarke = { schluessel: 'dA1', premiere: true, text: 'd1' }
  const schonDa2: MitMarke = { schluessel: 'dA2', premiere: true, text: 'd2' }
  const h3 = historie({ dA1: '2026-12-01', dA2: '2026-12-02' })
  const r3 = haltPremiereFest(h3, [schonDa1, schonDa2])
  gleich('haltPremiereFest: schon ausgelieferte Meldung verliert die Marke', r3, [{ schluessel: 'dA1', text: 'd1' }, { schluessel: 'dA2', text: 'd2' }])
  pruefe('haltPremiereFest: Marke fällt am Objekt, nicht am Eingang (Eingang unverändert)', schonDa1.premiere === true && schonDa2.premiere === true)
  pruefe('haltPremiereFest: schon ausgelieferte Meldung legt keine Marke an', h3.premiere === undefined || Object.keys(h3.premiere).length === 0)

  const fest1: MitMarke = { schluessel: 'f1', premiere: true, text: 'f1' }
  const fest2: MitMarke = { schluessel: 'f2', premiere: true, text: 'f2' }
  const h4 = historie({ f1: '2026-12-01', f2: '2026-12-02' }, { f1: true })
  const r4 = haltPremiereFest(h4, [fest1, fest2])
  pruefe('haltPremiereFest: früher festgehaltene Marke bleibt (dasselbe Objekt)', r4[0] === fest1)
  gleich('haltPremiereFest: ohne festgehaltene Marke fällt sie', r4[1], { schluessel: 'f2', text: 'f2' })

  const h5 = historie({})
  haltPremiereFest(h5, [{ schluessel: 'n', premiere: true, text: '1' }])
  h5.zuerst.n = '2026-12-01' // nach dem ersten Bau steht die Meldung in `zuerst`
  gleich('haltPremiereFest: Folgebau hält die Marke der ersten Meldung', haltPremiereFest(h5, [{ schluessel: 'n', premiere: true, text: '2' }]), [{ schluessel: 'n', premiere: true, text: '2' }])
  gleich('haltPremiereFest: leere Liste', haltPremiereFest(historie({}), []), [])
}

// ---------------------------------------------------------------------------------------------------------------------
// traegtFestgehaltenesWeiterer: Schlüssel `angekuendigt:<release>:<datum>` in `fest`; nur dann kommt `weiterer: true` dazu
// ---------------------------------------------------------------------------------------------------------------------
{
  type M = { art: string; release?: string; datum?: string; weiterer?: boolean; text?: string }
  const fest = { 'angekuendigt:r1:2026-12-05': true, 'angekuendigt:r2:2026-12-06': false }
  const ohne: M = { art: 'angekuendigt', release: 'r1', datum: '2026-12-05', text: 'a' }
  const r = traegtFestgehaltenesWeiterer(fest, ohne)
  gleich('traegtFestgehaltenesWeiterer: festgehaltenes true wird gesetzt', r, { art: 'angekuendigt', release: 'r1', datum: '2026-12-05', text: 'a', weiterer: true })
  pruefe('traegtFestgehaltenesWeiterer: setzt auf einer Kopie, Eingang bleibt', ohne.weiterer === undefined && r !== ohne)
  const mitFalse: M = { art: 'angekuendigt', release: 'r1', datum: '2026-12-05', weiterer: false }
  gleich('traegtFestgehaltenesWeiterer: ausdrückliches false wird überschrieben', traegtFestgehaltenesWeiterer(fest, mitFalse).weiterer, true)
  const schonTrue: M = { art: 'angekuendigt', release: 'r1', datum: '2026-12-05', weiterer: true }
  pruefe('traegtFestgehaltenesWeiterer: schon true bleibt dasselbe Objekt', traegtFestgehaltenesWeiterer(fest, schonTrue) === schonTrue)
  const festFalse: M = { art: 'angekuendigt', release: 'r2', datum: '2026-12-06' }
  pruefe('traegtFestgehaltenesWeiterer: festgehaltenes false setzt nichts', traegtFestgehaltenesWeiterer(fest, festFalse) === festFalse)
  const unbekannt: M = { art: 'angekuendigt', release: 'r3', datum: '2026-12-07' }
  pruefe('traegtFestgehaltenesWeiterer: kein Eintrag setzt nichts', traegtFestgehaltenesWeiterer(fest, unbekannt) === unbekannt)
  pruefe('traegtFestgehaltenesWeiterer: ohne Gedächtnis setzt nichts', traegtFestgehaltenesWeiterer(undefined, ohne) === ohne)
  const andereArt: M = { art: 'neu', release: 'r1', datum: '2026-12-05' }
  pruefe('traegtFestgehaltenesWeiterer: andere Art setzt nichts', traegtFestgehaltenesWeiterer(fest, andereArt) === andereArt)
  const andereArt2: M = { art: 'disc', release: 'r1', datum: '2026-12-05' }
  pruefe('traegtFestgehaltenesWeiterer: noch eine andere Art setzt nichts', traegtFestgehaltenesWeiterer(fest, andereArt2) === andereArt2)
  const ohneRelease: M = { art: 'angekuendigt', datum: '2026-12-05' }
  pruefe('traegtFestgehaltenesWeiterer: ohne Release setzt nichts', traegtFestgehaltenesWeiterer({ 'angekuendigt:undefined:2026-12-05': true }, ohneRelease) === ohneRelease)
  const ohneDatum: M = { art: 'angekuendigt', release: 'r1' }
  pruefe('traegtFestgehaltenesWeiterer: ohne Datum setzt nichts', traegtFestgehaltenesWeiterer({ 'angekuendigt:r1:undefined': true }, ohneDatum) === ohneDatum)
  const andererTag: M = { art: 'angekuendigt', release: 'r1', datum: '2026-12-06' }
  pruefe('traegtFestgehaltenesWeiterer: anderer Termin derselben Release setzt nichts', traegtFestgehaltenesWeiterer(fest, andererTag) === andererTag)
}

// ---------------------------------------------------------------------------------------------------------------------
// netflixFolgenliste / menuelaengeAusText
// ---------------------------------------------------------------------------------------------------------------------
{
  const listen = {
    '81': { staffeln: [{ seq: 2, folgen: 8 }, { seq: 1, folgen: 12 }, { seq: 3, folgen: 10 }] },
    '82': { staffeln: [{ seq: 1, folgen: 24 }] },
    '83': { staffeln: [{ seq: 1, folgen: 12 }, { seq: 3, folgen: 12 }] },
    '84': { staffeln: [{ seq: 2, folgen: 12 }, { seq: 3, folgen: 12 }] },
    '85': { staffeln: [{ seq: 1, folgen: 12 }, { seq: 1, folgen: 13 }] },
    '86': { staffeln: [] },
    '87': {},
    '88': undefined,
  }
  gleich('netflixFolgenliste: sortiert nach seq, Folgen in Staffelreihenfolge', netflixFolgenliste('https://www.netflix.com/title/81', listen), [12, 8, 10])
  gleich('netflixFolgenliste: eine Staffel', netflixFolgenliste('https://www.netflix.com/title/82', listen), [24])
  gleich('netflixFolgenliste: Länderpfad de', netflixFolgenliste('https://www.netflix.com/de/title/81', listen), [12, 8, 10])
  gleich('netflixFolgenliste: Länderpfad de-en, Großschreibung', netflixFolgenliste('https://WWW.Netflix.com/de-en/Title/82', listen), [24])
  gleich('netflixFolgenliste: Lücke in der Zählung', netflixFolgenliste('https://www.netflix.com/title/83', listen), null)
  gleich('netflixFolgenliste: Zählung beginnt nicht bei 1', netflixFolgenliste('https://www.netflix.com/title/84', listen), null)
  gleich('netflixFolgenliste: doppelte Nummer', netflixFolgenliste('https://www.netflix.com/title/85', listen), null)
  gleich('netflixFolgenliste: leere Staffelliste', netflixFolgenliste('https://www.netflix.com/title/86', listen), null)
  gleich('netflixFolgenliste: Eintrag ohne Staffeln', netflixFolgenliste('https://www.netflix.com/title/87', listen), null)
  gleich('netflixFolgenliste: Eintrag undefined', netflixFolgenliste('https://www.netflix.com/title/88', listen), null)
  gleich('netflixFolgenliste: Kennung nicht in der Liste', netflixFolgenliste('https://www.netflix.com/title/999', listen), null)
  gleich('netflixFolgenliste: andere Adresse als Netflix-Titel', netflixFolgenliste('https://www.amazon.de/dp/B0AAAAAAA1', listen), null)
  gleich('netflixFolgenliste: Netflix ohne Titel-Kennung', netflixFolgenliste('https://www.netflix.com/browse', listen), null)
  gleich('netflixFolgenliste: fremder Anbieter mit Titel-Pfad und bekannter Kennung', netflixFolgenliste('https://www.example.org/title/81', listen), null)
  gleich('netflixFolgenliste: leere Adresse', netflixFolgenliste('', listen), null)
  gleich('netflixFolgenliste: Eingabeliste bleibt unsortiert', listen['81']!.staffeln.map((s) => s.seq), [2, 1, 3])

  gleich('menuelaengeAusText: Staffel mit Folgen und Länge', menuelaengeAusText('Staffel 2 (13 Folgen) · von 7'), 7)
  gleich('menuelaengeAusText: zweistellige Länge', menuelaengeAusText('Staffel 1 · von 12'), 12)
  gleich('menuelaengeAusText: Leerraum am Ende', menuelaengeAusText('Staffel 1 · von 5  '), 5)
  gleich('menuelaengeAusText: ohne Zusatz', menuelaengeAusText('Staffel 2 (13 Folgen)'), null)
  gleich('menuelaengeAusText: Zahl nicht am Ende', menuelaengeAusText('Staffel 1 · von 7 Staffeln'), null)
  gleich('menuelaengeAusText: ohne Mittelpunkt', menuelaengeAusText('Staffel 1 von 7'), null)
  gleich('menuelaengeAusText: null', menuelaengeAusText(null), null)
  gleich('menuelaengeAusText: leerer Text', menuelaengeAusText(''), null)
}

// ---------------------------------------------------------------------------------------------------------------------
// merkEintraege: Kanal-Seiten ohne eigenes Ja, nur Titel, Adresse, Seite; sortiert (Titel, Notiz, Adresse)
// ---------------------------------------------------------------------------------------------------------------------
{
  const beleg = (c: Partial<DubCheck>): DubCheck => ({ anilistId: 1, platform: 'primevideo', checkedAt: '2026-10-01', ...c })
  const eingang: DubCheck[] = [
    beleg({ anilistId: 30, url: 'https://www.amazon.de/dp/B0BBBBBBB2', note: 'Amazon-Seite B0BBBBBBB2 gelesen', kanalOhneBeleg: true, title: 'Zweiter' }),
    beleg({ anilistId: 10, url: 'https://www.amazon.de/dp/B0CCCCCCC3', note: 'nur ein Hinweis', kanalOhneBeleg: true, dub: false }),
    beleg({ anilistId: 30, url: 'https://www.amazon.de/dp/B0AAAAAAA1', note: 'Amazon-Seite B0AAAAAAA1 gelesen', kanalOhneBeleg: true }),
    beleg({ anilistId: 20, url: 'https://www.amazon.de/dp/B0EEEEEEE5', note: 'Amazon-Seite B0EEEEEEE5', kanalOhneBeleg: true }),
    beleg({ anilistId: 20, url: 'https://www.amazon.de/dp/B0DDDDDDD4', note: 'Amazon-Seite B0EEEEEEE5', kanalOhneBeleg: true }),
    beleg({ anilistId: 50, url: 'https://www.amazon.de/dp/B0LLLLLLL2', note: 'Amazon-Seite B0AAAAAAA1 gelesen', kanalOhneBeleg: true }),
    beleg({ anilistId: 50, url: 'https://www.amazon.de/dp/B0MMMMMMM3', kanalOhneBeleg: true }),
    beleg({ anilistId: 40, url: 'https://www.amazon.de/dp/B0FFFFFFF6', kanalOhneBeleg: true, dub: true }),
    beleg({ anilistId: 41, url: 'https://www.amazon.de/dp/B0GGGGGGG7', dub: false }),
    beleg({ anilistId: 42, kanalOhneBeleg: true, note: 'Amazon-Seite B0HHHHHHH8' }),
    beleg({ anilistId: 43, url: 'https://www.amazon.de/dp/B0IIIIIII9', kanalOhneBeleg: false }),
  ]
  const kopie = JSON.stringify(eingang)
  const e = (anilistId: number, url: string, note: string): DubCheck => ({ anilistId, platform: 'primevideo', url, checkedAt: '', note, kanalOhneBeleg: true })
  gleich('merkEintraege: Auswahl, Notiztext, Sortierung nach Titel, Notiz, Adresse', merkEintraege(eingang), [
    e(10, 'https://www.amazon.de/dp/B0CCCCCCC3', 'ACHTUNG: Kanal-Titel'),
    e(20, 'https://www.amazon.de/dp/B0DDDDDDD4', 'Amazon-Seite B0EEEEEEE5 — ACHTUNG: Kanal-Titel'),
    e(20, 'https://www.amazon.de/dp/B0EEEEEEE5', 'Amazon-Seite B0EEEEEEE5 — ACHTUNG: Kanal-Titel'),
    e(30, 'https://www.amazon.de/dp/B0AAAAAAA1', 'Amazon-Seite B0AAAAAAA1 — ACHTUNG: Kanal-Titel'),
    e(30, 'https://www.amazon.de/dp/B0BBBBBBB2', 'Amazon-Seite B0BBBBBBB2 — ACHTUNG: Kanal-Titel'),
    e(50, 'https://www.amazon.de/dp/B0MMMMMMM3', 'ACHTUNG: Kanal-Titel'), // Notiz „ACHTUNG“ vor „Amazon“, obwohl die Adresse später kommt
    e(50, 'https://www.amazon.de/dp/B0LLLLLLL2', 'Amazon-Seite B0AAAAAAA1 — ACHTUNG: Kanal-Titel'),
  ])
  gleich('merkEintraege: Eingang bleibt unverändert', JSON.stringify(eingang), kopie)
  gleich('merkEintraege: kein Beleg, keine Einträge', merkEintraege([]), [])
  gleich('merkEintraege: nur Belege ohne Kanal-Marke, keine Einträge', merkEintraege([beleg({ url: 'https://www.amazon.de/dp/B0AAAAAAA1' }), beleg({ anilistId: 2, url: 'https://www.amazon.de/dp/B0BBBBBBB2', dub: true })]), [])
  gleich('merkEintraege: kein Titel und keine Zusatzfelder im Eintrag', Object.keys(merkEintraege([eingang[0]!])[0]!), ['anilistId', 'platform', 'url', 'checkedAt', 'note', 'kanalOhneBeleg'])
  gleich('merkEintraege: gleiche Notiz und Titel, Sortierung nach Adresse', merkEintraege([
    beleg({ anilistId: 5, url: 'https://www.amazon.de/dp/B0ZZZZZZZ9', kanalOhneBeleg: true }),
    beleg({ anilistId: 5, url: 'https://www.amazon.de/dp/B0YYYYYYY8', kanalOhneBeleg: true }),
  ]).map((x) => x.url), ['https://www.amazon.de/dp/B0YYYYYYY8', 'https://www.amazon.de/dp/B0ZZZZZZZ9'])
}

// ---------------------------------------------------------------------------------------------------------------------
// eigentuemer / fehlDoppelungen: Amazon-Seiten (Adresskern `amazon:<asin klein>`), Eigentümer laut Zuordnung
// ---------------------------------------------------------------------------------------------------------------------
{
  const zuordnung = {
    'https://www.amazon.de/dp/B0AAAAAAA1': { titleId: 1 },
    'https://www.amazon.de/dp/B0AAAAAAA1?ref=x': { titleId: 3 },
    'https://www.amazon.de/gp/video/detail/B0BBBBBBB2': { titleId: 2, seite: 'B0CCCCCCC3' },
    'https://www.netflix.com/title/81': { titleId: 4, seite: 'B0DDDDDDD4' },
    'https://www.amazon.de/dp/B0EEEEEEE5': {},
    'https://www.amazon.de/dp/B0FFFFFFF6': { titleId: 5 },
    'https://www.netflix.com/title/82': { titleId: 6 },
  }
  const karte = eigentuemer(zuordnung)
  gleich(
    'eigentuemer: Schlüssel und seite, kleingeschrieben, nur Amazon, nur mit Kennung',
    [...karte].map(([kern, ids]) => [kern, [...ids].sort((a, b) => a - b)]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    [
      ['amazon:b0aaaaaaa1', [1, 3]],
      ['amazon:b0bbbbbbb2', [2]],
      ['amazon:b0ccccccc3', [2]],
      ['amazon:b0ddddddd4', [4]],
      ['amazon:b0fffffff6', [5]],
    ],
  )
  gleich('eigentuemer: leere Zuordnung', [...eigentuemer({})], [])
  gleich('eigentuemer: nur Netflix, kein Eigentümer', [...eigentuemer({ 'https://www.netflix.com/title/82': { titleId: 6 } })], [])
  gleich('eigentuemer: Eintrag ohne Titel-Kennung, aber mit Seite', [...eigentuemer({ 'https://www.netflix.com/title/83': { seite: 'B0JJJJJJJ0' } })], [])

  const beleg = (anilistId: number | undefined, url: string | undefined, available?: boolean) => ({ anilistId, url, available })
  const zu = {
    'https://www.amazon.de/dp/B0XXXXXXX1': { titleId: 1 }, // Eigentümer 1
    'https://www.amazon.de/dp/B0YYYYYYY2': { titleId: 3 }, // Eigentümer 3 und 4
    'https://www.amazon.de/dp/B0YYYYYYY2?tag=b': { titleId: 4 },
    'https://www.amazon.de/dp/B0ZZZZZZZ3': { titleId: 6 }, // Eigentümer 6
    'https://www.amazon.de/dp/B0VVVVVVV4': { titleId: 9 }, // Eigentümer 9
    'https://www.amazon.de/dp/B0UUUUUUU5': { titleId: 11 }, // Eigentümer 11
    'https://www.amazon.de/dp/B0AAAAAAA0': { titleId: 20 }, // Eigentümer 20, kommt vor B0X.. im Alphabet
  }
  const belege = [
    beleg(1, 'https://www.amazon.de/dp/B0XXXXXXX1'), // Seite X: 1 (Eigentümer) und 2 -> Fehlbeleg
    beleg(2, 'https://www.amazon.de/dp/B0XXXXXXX1?ref=sr'),
    beleg(3, 'https://www.amazon.de/dp/B0YYYYYYY2'), // Seite Y: beide Eigentümer -> kein Fehlbeleg
    beleg(4, 'https://www.amazon.de/dp/B0YYYYYYY2'),
    beleg(5, 'https://www.amazon.de/dp/B0ZZZZZZZ3'), // Seite Z: nur ein Titel (kein Eigentümer) -> kein Fehlbeleg
    beleg(9, 'https://www.amazon.de/dp/B0VVVVVVV4'), // Seite V: zweiter Beleg ist ein „kein Weg“ -> kein Fehlbeleg
    beleg(10, 'https://www.amazon.de/dp/B0VVVVVVV4', false),
    beleg(11, 'https://www.amazon.de/dp/B0UUUUUUU5'), // Seite U: Eigentümer 11 und 12 (Beleg ohne Entscheidung) -> Fehlbeleg
    beleg(12, 'https://www.amazon.de/dp/B0UUUUUUU5', true),
    beleg(13, 'https://www.amazon.de/dp/B0AAAAAAA0'), // Seite A0: Eigentümer 20 fehlt unter den Belegen, 13 und 14 sind fremd -> Fehlbeleg, steht vor X
    beleg(14, 'https://www.amazon.de/dp/B0AAAAAAA0'),
    beleg(7, 'https://www.amazon.de/dp/B0NNNNNNN9'), // Seite ohne Eigentümer: nie Fehlbeleg
    beleg(8, 'https://www.amazon.de/dp/B0NNNNNNN9'),
    beleg(15, 'https://www.netflix.com/title/81'), // Netflix-Serienseite: zwei Staffeln, kein Fehlbeleg
    beleg(16, 'https://www.netflix.com/title/81'),
    beleg(17, undefined), // ohne Adresse
    beleg(undefined, 'https://www.amazon.de/dp/B0XXXXXXX1'), // ohne Titel
  ]
  gleich('fehlDoppelungen: Fehlbelege sortiert, Rest bleibt', fehlDoppelungen(belege, zu), ['amazon:b0aaaaaaa0', 'amazon:b0uuuuuuu5', 'amazon:b0xxxxxxx1'])
  gleich('fehlDoppelungen: Beleg ohne Titel-Kennung zählt nicht als zweiter Titel', fehlDoppelungen([beleg(1, 'https://www.amazon.de/dp/B0XXXXXXX1'), beleg(undefined, 'https://www.amazon.de/dp/B0XXXXXXX1')], zu), [])
  gleich('fehlDoppelungen: keine Belege', fehlDoppelungen([], zu), [])
  gleich('fehlDoppelungen: keine Zuordnung, keine Eigentümer', fehlDoppelungen(belege, {}), [])
  gleich('fehlDoppelungen: derselbe Titel zweimal an einer Seite ist keine Doppelung', fehlDoppelungen([beleg(1, 'https://www.amazon.de/dp/B0XXXXXXX1'), beleg(1, 'https://www.amazon.de/dp/B0XXXXXXX1?x=1')], zu), [])
  gleich('fehlDoppelungen: ohne Entscheidung zählt wie ein Ja', fehlDoppelungen([beleg(1, 'https://www.amazon.de/dp/B0XXXXXXX1', undefined), beleg(2, 'https://www.amazon.de/dp/B0XXXXXXX1', true)], zu), ['amazon:b0xxxxxxx1'])
  gleich('fehlDoppelungen: beide Belege „kein Weg“ zählen nicht', fehlDoppelungen([beleg(1, 'https://www.amazon.de/dp/B0XXXXXXX1', false), beleg(2, 'https://www.amazon.de/dp/B0XXXXXXX1', false)], zu), [])
  gleich('fehlDoppelungen: Kennung 0 ist eine Kennung', fehlDoppelungen([beleg(1, 'https://www.amazon.de/dp/B0XXXXXXX1'), beleg(0, 'https://www.amazon.de/dp/B0XXXXXXX1')], zu), ['amazon:b0xxxxxxx1'])
}

if (fehler.length) {
  console.error(`check-lib-direkt-l: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log('check-lib-direkt-l: begannVor, omuTitelAusKatalog, felderVon, meldungsKennung, haltPremiereFest, traegtFestgehaltenesWeiterer, netflixFolgenliste, menuelaengeAusText, merkEintraege, ladeMerkliste, eigentuemer, fehlDoppelungen.')
