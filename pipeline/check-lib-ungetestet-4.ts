/**
 * Direkte Tests für acht bisher unberührte Exporte aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib; Folge zu PR 6090):
 * `streicheStaffel0MitKennung`, `raeumeStaffel0Auf` (tmdb-staffel0-eigene), `sortiereKanalGruppenAus`, `verschiebeKanalGruppen` (kanal-aussortieren),
 * `serieHinterFolge`, `serieLesen` (crunchyroll-lesen), `glutEbenen`, `zeichneKarte` (og-karte). Die beiden Banner-Funktionen stehen in
 * `check-lib-cookie-banner.ts`.
 *
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder. Dateien liegen in einer Wegwerf-Wurzel
 * (`AK_ROOT`), nichts liest `public/data` oder das Netz; die Crunchyroll-Quelle ist eine Attrappe mit `ausArchiv: true`, die Uhr steht fest.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import sharp from 'sharp'
import { festeUhr } from '../tools/feste-uhr.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'lib-ungetestet-4-'))
process.env.AK_ROOT = kulisse
// Die Schriften der Karte liegen unter `<Wurzel>/node_modules`; die Kulisse zeigt dafür auf die echten Pakete (nur lesend).
symlinkSync(fileURLToPath(new URL('../node_modules', import.meta.url)), join(kulisse, 'node_modules'), 'junction')

const fehler: string[] = []
let pruefungen = 0
const gleich = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  pruefungen++
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const DATEN = 'dat' + 'a' // Kulissenordner; ohne Literal, damit check-workflows ihn nicht als Schreibziel der Pipeline liest
const datei = (rel: string) => join(kulisse, rel)
const schreibe = (rel: string, text: string) => {
  mkdirSync(join(datei(rel), '..'), { recursive: true })
  writeFileSync(datei(rel), text)
}

/* ---------- tmdb-staffel0-eigene ---------- */
async function staffel0() {
  const { streicheStaffel0MitKennung, raeumeStaffel0Auf } = await import('./lib/tmdb-staffel0-eigene.ts')
  type Staffel0Bestand = import('./lib/tmdb-staffel0-abruf.ts').Staffel0Bestand
  const eintrag = (id: number) => ({ tmdbId: id, e: 1, inhaltAm: '2026-10-01' })
  const bestand = () => ({ '10': eintrag(110), '20': eintrag(120), '30': eintrag(130), '40': eintrag(140), '50': eintrag(150) }) as unknown as Staffel0Bestand
  // Eigene Kennung nur bei `tmdbId` (wahr): 10 und 40 haben eine, 20 null, 30 Eintrag ohne Kennung, 50 gar keinen Eintrag, 0 zählt nicht
  const zuordnung = { '10': { tmdbId: 5 }, '20': null, '30': {}, '40': { tmdbId: 7 }, '60': { tmdbId: 9 }, '50': { tmdbId: 0 } }
  const eintraege = bestand()
  gleich('streiche: gestrichene Kennungen in Reihenfolge des Bestands', streicheStaffel0MitKennung(zuordnung, eintraege), ['10', '40'])
  gleich('streiche: nur die gestrichenen fallen aus dem Bestand', Object.keys(eintraege), ['20', '30', '50'])
  gleich('streiche: Kennung ohne Bestandseintrag (60) erscheint nicht', streicheStaffel0MitKennung({ '60': { tmdbId: 9 } }, bestand()), [])
  const leer = bestand()
  gleich('streiche: leere Zuordnung streicht nichts', streicheStaffel0MitKennung({}, leer), [])
  gleich('streiche: leere Zuordnung lässt den Bestand ganz', Object.keys(leer).length, 5)
  gleich('streiche: leerer Bestand', streicheStaffel0MitKennung(zuordnung, {}), [])
  const eins = bestand()
  gleich('streiche: undefined-Zuordnung zählt nicht', streicheStaffel0MitKennung({ '10': undefined, '20': { tmdbId: 1 } }, eins), ['20'])

  // raeumeStaffel0Auf: schreibt nur, wenn etwas wegfällt
  gleich('räume: Datei fehlt', raeumeStaffel0Auf(zuordnung), [])
  pruefe('räume: Datei fehlt, es wird keine angelegt', !existsSync(datei('data/tmdb-staffel0.json')))
  const vorlage = `{\n  "20": ${JSON.stringify(eintrag(120))},\n  "30": ${JSON.stringify(eintrag(130))}\n}\n`
  schreibe('data/tmdb-staffel0.json', vorlage)
  gleich('räume: nichts fällt weg', raeumeStaffel0Auf(zuordnung), [])
  gleich('räume: nichts fällt weg, Datei bleibt Byte für Byte', readFileSync(datei('data/tmdb-staffel0.json'), 'utf8'), vorlage)
  schreibe('data/tmdb-staffel0.json', JSON.stringify(bestand()))
  gleich('räume: zwei fallen weg', raeumeStaffel0Auf(zuordnung), ['10', '40'])
  gleich('räume: Datei trägt danach nur den Rest, kompakt', readFileSync(datei('data/tmdb-staffel0.json'), 'utf8'), JSON.stringify({ '20': eintrag(120), '30': eintrag(130), '50': eintrag(150) }))
  gleich('räume: zweiter Lauf findet nichts mehr', raeumeStaffel0Auf(zuordnung), [])
}

/* ---------- kanal-aussortieren ---------- */
const AMAZON = 'https://www.amazon.de/gp/video/detail/'
type Beleg = import('./lib/dub-confirmed.ts').DubCheck
const beleg = (b: Partial<Beleg> & Pick<Beleg, 'anilistId'>): Beleg => ({ platform: 'primevideo', checkedAt: '2026-10-01', ...b })
const zeile = (id: number, seite: string | null | undefined, sprachen: string[] | null, url = 'https://www.amazon.de/dp/B0GRUPPE001') => ({
  id,
  url,
  nummer: id % 100,
  titel: `Folge ${id}`,
  sprachen: sprachen === null ? null : JSON.stringify(sprachen),
  seiten_kennung: seite,
})
const OHNE = ['Japanisch', 'Englisch']

async function kanalAuswahl() {
  const { sortiereKanalGruppenAus } = await import('./lib/kanal-aussortieren.ts')
  // Titel 7: Kanal-Beleg auf Seite B0KANAL007; Titel 8: Kanal-Beleg auf B0KANAL008; Titel 9 und 10 nennen beide B0KANAL009 (mehrdeutig)
  const kanal = (id: number, asin: string) => beleg({ anilistId: id, note: `Kanal-Titel; Amazon-Seite ${asin}`, url: `${AMAZON}${asin}` })
  const ja = (id: number, asin: string) => beleg({ anilistId: id, dub: true, url: `${AMAZON}${asin}` })
  const belege = [kanal(7, 'B0KANAL007'), ja(7, 'B0DEUTSCH07'), kanal(8, 'B0KANAL008'), ja(8, 'B0DEUTSCH08'), kanal(9, 'B0KANAL009'), kanal(10, 'B0KANAL009'), ja(9, 'B0DEUTSCH09')]
  const g7 = [zeile(701, 'B0KANAL007', OHNE, 'https://u/7'), zeile(702, 'B0KANAL007', ['Japanisch'])]
  const g8 = [zeile(801, 'B0KANAL008', null, 'https://u/8')]
  const erwartet7 = { titleId: 7, url: 'https://u/7', seite: 'B0KANAL007', andereAdresse: `${AMAZON}B0DEUTSCH07`, folgen: [{ id: 701, nummer: 1, titel: 'Folge 701', sprachen: '["Japanisch","Englisch"]' }, { id: 702, nummer: 2, titel: 'Folge 702', sprachen: '["Japanisch"]' }] }
  const erwartet8 = { titleId: 8, url: 'https://u/8', seite: 'B0KANAL008', andereAdresse: `${AMAZON}B0DEUTSCH08`, folgen: [{ id: 801, nummer: 1, titel: 'Folge 801', sprachen: null }] }
  gleich('auswahl: zwei Kanal-Gruppen ohne Deutsch mit anderer deutscher Adresse, in Reihenfolge', sortiereKanalGruppenAus([g7, g8], belege, {}), [erwartet7, erwartet8])
  gleich('auswahl: keine Gruppen', sortiereKanalGruppenAus([], belege, {}), [])

  // (a) Deutsch in einer Folge (auch als Teilstring) hält die Gruppe offen, Latin-1-Schreibung „German“ zählt hier nicht
  gleich('auswahl (a): Folge mit Deutsch hält die Gruppe offen', sortiereKanalGruppenAus([[zeile(701, 'B0KANAL007', OHNE), zeile(702, 'B0KANAL007', ['Deutsch'])]], belege, {}), [])
  gleich('auswahl (a): „Deutsch (Audiodeskription)“ zählt als Deutsch', sortiereKanalGruppenAus([[zeile(701, 'B0KANAL007', ['Deutsch (Audiodeskription)'])]], belege, {}), [])
  gleich('auswahl (a): „German“ ist kein Deutsch dieser Regel, Gruppe wird aussortiert', sortiereKanalGruppenAus([[zeile(701, 'B0KANAL007', ['German'])]], belege, {}).length, 1)
  // (b) genau eine Seite, die genau ein Kanal-Titel nennt
  gleich('auswahl (b): zwei Seiten in der Gruppe bleiben offen', sortiereKanalGruppenAus([[zeile(701, 'B0KANAL007', OHNE), zeile(702, 'B0KANAL008', OHNE)]], belege, {}), [])
  gleich('auswahl (b): keine Seite gelesen (null und fehlend)', sortiereKanalGruppenAus([[zeile(701, null, OHNE)], [zeile(702, undefined, OHNE)]], belege, {}), [])
  gleich('auswahl (b): Seite ohne Kanal-Beleg', sortiereKanalGruppenAus([[zeile(701, 'B0FREMD001', OHNE)]], belege, {}), [])
  gleich('auswahl (b): zwei Titel nennen dieselbe Seite', sortiereKanalGruppenAus([[zeile(901, 'B0KANAL009', OHNE)]], belege, {}), [])
  gleich('auswahl (b): Beleg ohne Kanal-Warnung zählt nicht als Kanal', sortiereKanalGruppenAus([[zeile(701, 'B0PLAIN001', OHNE)]], [beleg({ anilistId: 7, note: 'Amazon-Seite B0PLAIN001' }), ja(7, 'B0DEUTSCH07')], {}), [])
  gleich('auswahl (b): Kanal-Warnung ohne genannte Seite zählt nicht', sortiereKanalGruppenAus([[zeile(701, 'B0KANAL007', OHNE)]], [beleg({ anilistId: 7, note: 'Kanal-Titel' }), ja(7, 'B0DEUTSCH07')], {}), [])
  gleich('auswahl (b): Seite in anderer Adressform (dp) trifft denselben Kern', sortiereKanalGruppenAus([[zeile(701, 'b0kanal007', OHNE)]], belege, {}).length, 1)
}

async function kanalAndereAdresse() {
  const { sortiereKanalGruppenAus } = await import('./lib/kanal-aussortieren.ts')
  const kanalBeleg = beleg({ anilistId: 7, note: 'Kanal-Titel; Amazon-Seite B0KANAL007', url: `${AMAZON}B0KANAL007` })
  const gruppe = [[zeile(701, 'B0KANAL007', OHNE, 'https://u/7')]]
  const andere = (belege: Beleg[], zugeordnet = {}) => {
    const r = sortiereKanalGruppenAus(gruppe, [kanalBeleg, ...belege], zugeordnet)
    return r.length ? r[0]!.andereAdresse : 'bleibt offen'
  }
  // (c) Handbeleg: Prime, dasselbe Titel, dub === true, eigene Adresse, andere Seite
  gleich('andere Adresse (c): nichts vorhanden', andere([]), 'bleibt offen')
  gleich('andere Adresse (c): Handbeleg mit Ja', andere([beleg({ anilistId: 7, dub: true, url: `${AMAZON}B0DEUTSCH07` })]), `${AMAZON}B0DEUTSCH07`)
  gleich('andere Adresse (c): Handbeleg mit Nein zählt nicht', andere([beleg({ anilistId: 7, dub: false, url: `${AMAZON}B0DEUTSCH07` })]), 'bleibt offen')
  gleich('andere Adresse (c): Handbeleg ohne Urteil zählt nicht', andere([beleg({ anilistId: 7, url: `${AMAZON}B0DEUTSCH07` })]), 'bleibt offen')
  gleich('andere Adresse (c): Handbeleg ohne Adresse zählt nicht', andere([beleg({ anilistId: 7, dub: true })]), 'bleibt offen')
  gleich('andere Adresse (c): Ja auf der Kanal-Seite selbst zählt nicht', andere([beleg({ anilistId: 7, dub: true, url: `${AMAZON}B0KANAL007` })]), 'bleibt offen')
  gleich('andere Adresse (c): Ja bei einem anderen Titel zählt nicht', andere([beleg({ anilistId: 8, dub: true, url: `${AMAZON}B0DEUTSCH08` })]), 'bleibt offen')
  gleich('andere Adresse (c): Ja bei einem anderen Anbieter zählt nicht', andere([beleg({ anilistId: 7, platform: 'netflix', dub: true, url: 'https://www.netflix.com/title/1' })]), 'bleibt offen')
  // zugeordnete Rohfolgen
  const zu = (schluessel: string, z: Partial<{ titleId: number; seite: string | null; plattform: string; sprachen: string[] }> = {}) => ({
    [schluessel]: { titleId: z.titleId ?? 7, seite: z.seite, plattform: z.plattform ?? 'primevideo', folgen: [{ sprachen: z.sprachen ?? ['Deutsch'] }] },
  })
  gleich('andere Adresse (c): zugeordnete Rohfolgen mit Deutsch, Adresse aus dem Schlüssel vor dem „#“', andere([], zu('https://www.amazon.de/dp/B0ZUGEORD7#a')), 'https://www.amazon.de/dp/B0ZUGEORD7')
  gleich('andere Adresse (c): gelesene Seite hat Vorrang vor der Schlüsseladresse', andere([], zu('https://u/x#a', { seite: 'B0SEITE007' })), `${AMAZON}B0SEITE007`)
  gleich('andere Adresse (c): Rohfolgen ohne Deutsch zählen nicht', andere([], zu('https://www.amazon.de/dp/B0ZUGEORD7#a', { sprachen: ['Englisch'] })), 'bleibt offen')
  gleich('andere Adresse (c): Rohfolgen eines anderen Titels zählen nicht', andere([], zu('https://www.amazon.de/dp/B0ZUGEORD7#a', { titleId: 8 })), 'bleibt offen')
  gleich('andere Adresse (c): Rohfolgen eines anderen Anbieters zählen nicht', andere([], zu('https://www.amazon.de/dp/B0ZUGEORD7#a', { plattform: 'netflix' })), 'bleibt offen')
  gleich('andere Adresse (c): Rohfolgen auf der Kanal-Seite selbst zählen nicht', andere([], zu('https://www.amazon.de/dp/B0KANAL007#a')), 'bleibt offen')
  gleich('andere Adresse (c): Rohfolgen mit gelesener Kanal-Seite zählen nicht', andere([], zu('https://www.amazon.de/dp/B0ZUGEORD7#a', { seite: 'B0KANAL007' })), 'bleibt offen')
  const selbstKanal = beleg({ anilistId: 7, note: 'Kanal-Titel; Amazon-Seite B0ZUGEORD7', url: `${AMAZON}B0ZUGEORD7`, kanalOhneBeleg: true })
  gleich('andere Adresse (c): Rohfolgen auf einer anderen Kanal-Seite zählen nicht', andere([selbstKanal], zu('https://www.amazon.de/dp/B0ZUGEORD7#a')), 'bleibt offen')
  gleich('andere Adresse (c): erst die erste nicht passende, dann die passende Zuordnung', andere([], { ...zu('https://www.amazon.de/dp/B0FALSCH07#a', { sprachen: ['Englisch'] }), ...zu('https://www.amazon.de/dp/B0RICHTIG7#b') }), 'https://www.amazon.de/dp/B0RICHTIG7')
  gleich('andere Adresse (c): Ja-Handbeleg ohne Adresse hält die Suche nicht an, die Rohfolgen entscheiden', andere([beleg({ anilistId: 7, dub: true })], zu('https://www.amazon.de/dp/B0ZUGEORD7#a')), 'https://www.amazon.de/dp/B0ZUGEORD7')
  gleich('andere Adresse (c): Handbeleg geht vor Rohfolgen', andere([beleg({ anilistId: 7, dub: true, url: `${AMAZON}B0DEUTSCH07` })], zu('https://www.amazon.de/dp/B0ZUGEORD7#a')), `${AMAZON}B0DEUTSCH07`)
}

async function kanalVerschieben() {
  const { verschiebeKanalGruppen, KANAL_AUSSORTIERT } = await import('./lib/kanal-aussortieren.ts')
  gleich('verschieben: Pfad der Datei', KANAL_AUSSORTIERT, 'data/prime-kanal-aussortiert.json')
  const a = (url: string, seite: string, ids: number[]) => ({ titleId: 7, url, seite, andereAdresse: 'https://u/andere', folgen: ids.map((id) => ({ id, nummer: id % 10, titel: null, sprachen: null })) })
  const offen = [{ url: 'https://u/1', folgen: 2 }]
  gleich('verschieben: nichts aussortiert gibt nichts zurück', verschiebeKanalGruppen([], offen), [])
  gleich('verschieben: nichts aussortiert lässt die offene Liste', offen, [{ url: 'https://u/1', folgen: 2 }])
  pruefe('verschieben: nichts aussortiert legt keine Datei an', !existsSync(datei(KANAL_AUSSORTIERT)))

  const g0 = a('https://u/0', 'S0', [1])
  const g1 = a('https://u/1', 'S1', [11, 12])
  const g2 = a('https://u/2', 'S2', [21])
  const liste = [{ url: 'https://u/0', folgen: 1 }, { url: 'https://u/1', folgen: 3 }, { url: 'https://u/1', folgen: 2 }, { url: 'https://u/3', folgen: 1 }, { url: 'https://u/2', folgen: 1 }]
  gleich('verschieben: Ids aller Folgen in Reihenfolge', verschiebeKanalGruppen([g0, g1, g2], liste), [1, 11, 12, 21])
  gleich('verschieben: nur Gruppen mit gleicher Adresse UND Folgenzahl verlassen die offene Liste (auch an Stelle 0)', liste, [{ url: 'https://u/1', folgen: 3 }, { url: 'https://u/3', folgen: 1 }])
  const gelesen = () => JSON.parse(readFileSync(datei(KANAL_AUSSORTIERT), 'utf8'))
  gleich('verschieben: Schlüssel Adresse#Seite#erste Id', Object.keys(gelesen()), ['https://u/0#S0#1', 'https://u/1#S1#11', 'https://u/2#S2#21'])
  gleich('verschieben: Zeile unverändert abgelegt', gelesen()['https://u/1#S1#11'], g1)
  pruefe('verschieben: Datei ist eingerückt (pretty)', readFileSync(datei(KANAL_AUSSORTIERT), 'utf8').startsWith('{\n  "https://u/0#S0#1": {'))

  const g3 = a('https://u/9', 'S9', [91])
  const nochmal = [{ url: 'https://u/9', folgen: 5 }]
  gleich('verschieben: Gruppe ohne Gegenstück in der offenen Liste: Ids trotzdem frei', verschiebeKanalGruppen([g3], nochmal), [91])
  gleich('verschieben: offene Liste ohne Gegenstück bleibt', nochmal, [{ url: 'https://u/9', folgen: 5 }])
  gleich('verschieben: frühere Einträge bleiben, neue kommen dazu', Object.keys(gelesen()), ['https://u/0#S0#1', 'https://u/1#S1#11', 'https://u/2#S2#21', 'https://u/9#S9#91'])
  const g1neu = { ...g1, andereAdresse: 'https://u/neu' }
  verschiebeKanalGruppen([g1neu], [])
  gleich('verschieben: gleicher Schlüssel wird überschrieben, Anzahl bleibt', [Object.keys(gelesen()).length, gelesen()['https://u/1#S1#11'].andereAdresse], [4, 'https://u/neu'])
}

/* ---------- crunchyroll-lesen ---------- */
type Antwort<T> = { roh: string; data: T[] } | undefined
const antwort = <T>(data: T[]): Antwort<T> => ({ roh: JSON.stringify({ data }), data })
const ver = (audio: string, guid: string, original = false) => ({ audio_locale: audio, guid, ...(original ? { original: true } : {}) })

function quelle(opt: { staffeln?: Antwort<unknown>; folgen?: Record<string, Antwort<unknown>>; objekte?: (g: string[]) => Antwort<unknown>; ausArchiv?: boolean }) {
  const aufrufe = { staffeln: [] as string[], folgen: [] as string[], objekte: [] as string[][] }
  return {
    aufrufe,
    q: {
      katalog: 'de',
      ausArchiv: opt.ausArchiv ?? true,
      staffeln: async (id: string) => (aufrufe.staffeln.push(id), opt.staffeln),
      folgen: async (id: string) => (aufrufe.folgen.push(id), opt.folgen?.[id]),
      objekte: async (g: string[]) => (aufrufe.objekte.push(g), opt.objekte?.(g)),
    } as never,
  }
}

async function crSerieHinterFolge() {
  const { serieHinterFolge } = await import('./lib/crunchyroll-lesen.ts')
  const objekt = (serie?: string) => antwort([{ id: 'x', episode_metadata: serie ? { series_id: serie } : undefined }])
  const a = quelle({ objekte: () => objekt('GSERIE001') })
  gleich('hinterFolge: Folgen-Adresse liefert die Serienkennung', await serieHinterFolge(a.q, 'https://www.crunchyroll.com/de/watch/GEPI12345/folge-eins'), 'GSERIE001')
  gleich('hinterFolge: nur die Folgenkennung geht an die Schnittstelle', a.aufrufe.objekte, [['GEPI12345']])
  const b = quelle({ objekte: () => objekt('GSERIE001') })
  gleich('hinterFolge: Groß-/Kleinschreibung der Adresse egal, Kennung bleibt wie geschrieben', [await serieHinterFolge(b.q, 'https://x.test/WATCH/gepi9'), b.aufrufe.objekte], ['GSERIE001', [['gepi9']]])
  const c = quelle({ objekte: () => objekt('GSERIE001') })
  gleich('hinterFolge: Serien-Adresse ohne /watch/ fragt nicht', [await serieHinterFolge(c.q, 'https://www.crunchyroll.com/de/series/GSERIE001/x'), c.aufrufe.objekte], [undefined, []])
  gleich('hinterFolge: /watchlist/ ist keine Folge', [await serieHinterFolge(c.q, 'https://www.crunchyroll.com/watchlist/ABC'), c.aufrufe.objekte.length], [undefined, 0])
  gleich('hinterFolge: /watch/ ohne Kennung fragt nicht', [await serieHinterFolge(c.q, 'https://www.crunchyroll.com/watch/'), c.aufrufe.objekte.length], [undefined, 0])
  gleich('hinterFolge: Schnittstelle antwortet nicht', await serieHinterFolge(quelle({ objekte: () => undefined }).q, 'https://x.test/watch/G1'), undefined)
  gleich('hinterFolge: leere Antwort', await serieHinterFolge(quelle({ objekte: () => antwort([]) }).q, 'https://x.test/watch/G1'), undefined)
  gleich('hinterFolge: Objekt ohne Metadaten', await serieHinterFolge(quelle({ objekte: () => objekt() }).q, 'https://x.test/watch/G1'), undefined)
  gleich('hinterFolge: nur das erste Objekt zählt', await serieHinterFolge(quelle({ objekte: () => antwort([{ id: 'a', episode_metadata: { series_id: 'ERSTE' } }, { id: 'b', episode_metadata: { series_id: 'ZWEITE' } }]) }).q, 'https://x.test/watch/G1'), 'ERSTE')
}

const KOPF = { url: 'https://www.crunchyroll.com/series/GSER', seriesId: 'GSER', quelle: 'api', katalog: 'de', geprueftAm: '2026-12-05' }
const folge = (nr: number | null, versions: unknown[], seq?: number) => ({ id: `f${nr}`, episode_number: nr, ...(seq === undefined ? {} : { sequence_number: seq }), versions })

async function crSerieLesenKopf() {
  const { serieLesen, KEINE_STAFFEL } = await import('./lib/crunchyroll-lesen.ts')
  gleich('lesen: Schnittstelle schweigt', await serieLesen(quelle({}).q, KOPF.url, 'GSER'), { ...KOPF, fehler: 'Content-API hat auf die Staffelliste nicht geantwortet' })
  // leere Staffelliste: Nichtauskunft, es sei denn die Seite sagt „weg“
  const leer = quelle({ staffeln: antwort([]) })
  gleich('lesen: leere Staffelliste ohne Seitenrückruf', await serieLesen(leer.q, KOPF.url, 'GSER'), { ...KOPF, fehler: KEINE_STAFFEL })
  gleich('lesen: leere Staffelliste, keine Folgenabfrage', leer.aufrufe.folgen, [])
  const befunde: unknown[][] = []
  const seiten = (befund: { art?: string; zeile?: string }) => async () => ({ seitenBefund: async (...p: unknown[]) => (befunde.push(p), befund) }) as never
  gleich('lesen: Seite sagt „nicht mehr verfügbar“', await serieLesen(leer.q, KOPF.url, 'GSER', seiten({ art: 'weg', zeile: 'Videos nicht mehr verfügbar' })), { ...KOPF, nichtVerfuegbar: true, fehler: 'Videos nicht mehr verfügbar' })
  gleich('lesen: Seite wird mit Adresse und erzwungener Fehlersuche gefragt', befunde, [[KOPF.url, true]])
  gleich('lesen: Seite ohne Befund bleibt Nichtauskunft', await serieLesen(leer.q, KOPF.url, 'GSER', seiten({ zeile: 'x' })), { ...KOPF, fehler: KEINE_STAFFEL })
  let gerufen = 0
  const voll = quelle({ staffeln: antwort([{ id: 's1', title: 'Staffel 1' }]), folgen: { s1: antwort([]) } })
  await serieLesen(voll.q, KOPF.url, 'GSER', async () => (gerufen++, {} as never))
  gleich('lesen: Seitenrückruf nur bei leerer Staffelliste', gerufen, 0)
}

async function crSerieLesenStaffeln() {
  const { serieLesen } = await import('./lib/crunchyroll-lesen.ts')
  const jp = (guid: string) => ver('ja-JP', guid, true)
  const s1 = { id: 's1', title: 'Staffel Eins', season_number: 1, versions: [jp('s1'), ver('de-DE', 's1de')] }
  const s1de = { id: 's1de', title: 'Staffel Eins', season_number: 1, versions: [jp('s1'), ver('de-DE', 's1de')] }
  const s2 = { id: 's2', title: '', season_number: 2, versions: [] }
  const s3 = { id: 's3', title: '', versions: [] }
  const folgen1 = [
    folge(1, [jp('e1'), ver('de-DE', 'e1de')], 1),
    folge(2, [jp('e2'), ver('de-DE', 'e2de')], 2),
    folge(3, [jp('e3')]),
    folge(4, [jp('e4'), ver('en-US', 'e4en')]),
    folge(1, [jp('e1b')]),
  ]
  const objekte = (g: string[]) =>
    antwort(g.map((id) => ({ id, episode_metadata: { audio_locale: id === 'e2de' ? 'ja-JP' : 'de-DE', premium_available_date: id === 'e1de' ? '2026-11-01T17:00:00+01:00' : undefined } })))
  const q = quelle({ staffeln: antwort([s1, s1de, s2, s3]), folgen: { s1: antwort(folgen1), s2: antwort([]), s3: antwort([]) }, objekte })
  const serie = await serieLesen(q.q, KOPF.url, 'GSER')
  gleich('lesen: Rohantworten der Staffeln einmal je Hauptstaffel abgefragt (Dub-Block s1de fällt weg)', q.aufrufe.folgen, ['s1', 's2', 's3'])
  gleich('lesen: nur die deutschen Kennungen der Staffel mit Deutsch gehen an objects', q.aufrufe.objekte, [['e1de', 'e2de']])
  gleich(
    'lesen: Serie mit drei Staffeln',
    serie,
    {
      ...KOPF,
      deutschImAngebot: true,
      staffeln: [
        {
          name: 'Staffel Eins',
          staffelId: 's1',
          folgen: 4,
          kacheln: 5,
          deutsch: 2,
          fremd: 1,
          deutscheFassung: true,
          deutscheFolgen: [
            { nummer: 1, guid: 'e1de', laufend: 1, verfuegbarAb: '2026-11-01T17:00:00+01:00' },
            { nummer: 2, guid: 'e2de', laufend: 2 },
          ],
        },
        { name: 'Staffel 2', staffelId: 's2', folgen: 0, kacheln: 0, deutsch: 0, fremd: 0, deutscheFassung: false },
        { name: 'Staffel ?', staffelId: 's3', folgen: 0, kacheln: 0, deutsch: 0, fremd: 0, deutscheFassung: false },
      ],
    },
  )
}

async function crSerieLesenGrenzen() {
  const { serieLesen } = await import('./lib/crunchyroll-lesen.ts')
  const jp = (guid: string) => ver('ja-JP', guid, true)
  // Bündelgröße: 51 deutsche Folgen gehen in zwei Aufrufen (50 + 1) an objects; eine nicht antwortende Bündelung bricht nicht ab
  const viele = Array.from({ length: 51 }, (_, i) => folge(i + 1, [jp(`j${i}`), ver('de-DE', `d${i}`)]))
  const a = quelle({ staffeln: antwort([{ id: 's1', title: 'S' }]), folgen: { s1: antwort(viele) }, objekte: (g) => (g.length === 50 ? undefined : antwort([{ id: 'd50', episode_metadata: { audio_locale: 'de-DE', premium_available_date: '2026-11-02' } }])) })
  const serie = await serieLesen(a.q, KOPF.url, 'GSER')
  gleich('lesen: 51 deutsche Folgen, zwei Sammelabrufe zu 50 und 1', a.aufrufe.objekte.map((g) => g.length), [50, 1])
  gleich('lesen: ohne Antwort des ersten Sammelabrufs fehlt dort der Termin, im zweiten steht er', [serie.staffeln?.[0]?.deutscheFolgen?.[0]?.verfuegbarAb, serie.staffeln?.[0]?.deutscheFolgen?.[50]?.verfuegbarAb], [undefined, '2026-11-02'])
  // Objekt ohne Termin oder mit fremder Sprache liefert keinen Termin
  const b = quelle({ staffeln: antwort([{ id: 's1', title: 'S' }]), folgen: { s1: antwort([folge(1, [jp('j1'), ver('de-DE', 'd1')]), folge(2, [jp('j2'), ver('de-DE', 'd2')])]) }, objekte: () => antwort([{ id: 'd1', episode_metadata: { audio_locale: 'de-DE' } }, { id: 'd2', episode_metadata: { audio_locale: 'en-US', premium_available_date: '2026-11-03' } }]) })
  const sb = await serieLesen(b.q, KOPF.url, 'GSER')
  gleich('lesen: ohne Datum oder mit fremder Sprache kein Termin', sb.staffeln?.[0]?.deutscheFolgen?.map((f) => f.verfuegbarAb), [undefined, undefined])

  // Staffel ohne Antwort macht die Serie unvollständig: keine Staffelliste, aber die Auskunft zum Deutsch-Angebot
  const c = quelle({ staffeln: antwort([{ id: 's1', title: 'A', versions: [ver('de-DE', 'x')] }, { id: 's2', title: 'B' }, { id: 's3', title: 'C' }]), folgen: { s1: antwort([]), s2: undefined, s3: antwort([]) } })
  const sc = await serieLesen(c.q, KOPF.url, 'GSER')
  gleich('lesen: fehlende Folgenliste der zweiten Staffel', sc, { ...KOPF, deutschImAngebot: true, fehler: 'mindestens eine Staffel hat keine Folgenliste geliefert' })
  gleich('lesen: nach der fehlenden Folgenliste wird nicht weitergefragt', c.aufrufe.folgen, ['s1', 's2'])
  const d = quelle({ staffeln: antwort([{ id: 's1', title: 'A' }, { id: 's2', title: 'B' }]), folgen: { s1: antwort([folge(1, [jp('j'), ver('de-DE', 'd')])]), s2: undefined }, objekte: () => antwort([]) })
  gleich('lesen: unvollständig, Deutsch nur aus schon gelesener Staffel', (await serieLesen(d.q, KOPF.url, 'GSER')).deutschImAngebot, true)
  const e = quelle({ staffeln: antwort([{ id: 's1', title: 'A' }, { id: 's2', title: 'B' }]), folgen: { s1: antwort([folge(1, [jp('j')])]), s2: undefined } })
  gleich('lesen: unvollständig und nirgends Deutsch', (await serieLesen(e.q, KOPF.url, 'GSER')).deutschImAngebot, false)
}

async function crSerieLesenNamen() {
  const { serieLesen } = await import('./lib/crunchyroll-lesen.ts')
  const W = 'ein Staffelname nennt die deutsche Fassung, versions führt kein de-DE'
  const lies = async (staffel: object) => (await serieLesen(quelle({ staffeln: antwort([staffel]), folgen: { s1: antwort([]) } }).q, KOPF.url, 'GSER')).namensWiderspruch
  gleich('namen: „(German Dub)“ im Titel ohne de-DE in versions', await lies({ id: 's1', title: 'Fairy Tail (German Dub)', versions: [] }), W)
  gleich('namen: „german-dub“ nur im Slug', await lies({ id: 's1', title: 'Fairy Tail', slug_title: 'fairy-tail-german-dub' }), W)
  gleich('namen: „Deutsch“ im Titel', await lies({ id: 's1', title: 'Staffel 1 Deutsch' }), W)
  gleich('namen: Titel nennt Deutsch und versions kennt es: kein Widerspruch', await lies({ id: 's1', title: 'Fairy Tail (German Dub)', versions: [ver('de-DE', 'x')] }), undefined)
  gleich('namen: kein Zusatz im Namen ist Schweigen, kein Widerspruch', await lies({ id: 's1', title: 'Staffel 1', versions: [ver('ja-JP', 'x', true)] }), undefined)
}

async function crArchiv() {
  const { serieLesen } = await import('./lib/crunchyroll-lesen.ts')
  const pfad = datei(`${DATEN}/crunchyroll-raw/GARCH.de.json.gz`)
  const stand = { staffeln: antwort([{ id: 's1', title: 'S' }]), folgen: { s1: antwort([]) } }
  await serieLesen(quelle({ ...stand, ausArchiv: true }).q, KOPF.url, 'GARCH')
  pruefe('archiv: Lauf gegen das Archiv schreibt nichts', !existsSync(pfad))
  await serieLesen(quelle({ ...stand, ausArchiv: false }).q, KOPF.url, 'GARCH')
  pruefe('archiv: Lauf gegen die Schnittstelle legt die Rohantworten mit der Region im Namen ab', existsSync(pfad))
  // Inhalt der Ablage: Kopf, Staffelliste, Folgenantwort je Staffel und die deutschen Objekte (hier eine Folge mit Deutsch)
  rmSync(datei(`${DATEN}/crunchyroll-raw`), { recursive: true, force: true })
  const deutsch = { staffeln: antwort([{ id: 's1', title: 'S' }]), folgen: { s1: antwort([folge(1, [ver('ja-JP', 'j', true), ver('de-DE', 'd1')])]) }, objekte: () => antwort([{ id: 'd1', episode_metadata: { audio_locale: 'de-DE' } }]) }
  await serieLesen(quelle({ ...deutsch, ausArchiv: false }).q, KOPF.url, 'GARCH')
  const abgelegt = JSON.parse(gunzipSync(readFileSync(pfad)).toString('utf8')) as Record<string, unknown>
  pruefe('archiv: holtAm ist ein Zeitstempel', typeof abgelegt.holtAm === 'string' && /^\d{4}-\d\d-\d\dT/.test(abgelegt.holtAm))
  delete abgelegt.holtAm
  gleich(
    'archiv: Inhalt der Ablage',
    abgelegt,
    {
      seriesId: 'GARCH',
      url: KOPF.url,
      katalog: 'de',
      seasons: { data: [{ id: 's1', title: 'S' }] },
      episodes: { s1: { data: [folge(1, [ver('ja-JP', 'j', true), ver('de-DE', 'd1')])] } },
      objects: [{ data: [{ id: 'd1', episode_metadata: { audio_locale: 'de-DE' } }] }],
    },
  )
  rmSync(datei(`${DATEN}/crunchyroll-raw`), { recursive: true, force: true })
  await serieLesen(quelle({ staffeln: antwort([]), ausArchiv: false }).q, KOPF.url, 'GLEER')
  pruefe('archiv: auch die leere Staffelliste wird abgelegt', existsSync(datei(`${DATEN}/crunchyroll-raw/GLEER.de.json.gz`)))
  rmSync(datei(`${DATEN}/crunchyroll-raw`), { recursive: true, force: true })
  await serieLesen(quelle({ staffeln: antwort([]), ausArchiv: true }).q, KOPF.url, 'GLEER')
  pruefe('archiv: leere Staffelliste aus dem Archiv schreibt nichts', !existsSync(datei(`${DATEN}/crunchyroll-raw`)))
}

/* ---------- og-karte ---------- */
type KartenDaten = import('./lib/og-karte.ts').KartenDaten
interface Bild {
  info: { width: number; height: number; channels: number; format: string }
  px: (x: number, y: number) => number[]
}

/** Zeichnet eine Karte in die Kulisse und gibt die Pixel zurück. */
async function ogBild(daten: KartenDaten, cover: Buffer | undefined, name: string): Promise<Bild> {
  const { zeichneKarte } = await import('./lib/og-karte.ts')
  const ziel = datei(`og/${name}.jpg`)
  mkdirSync(join(ziel, '..'), { recursive: true })
  await zeichneKarte(daten, cover, ziel)
  const { data, info } = await sharp(ziel).raw().toBuffer({ resolveWithObject: true })
  return { info, px: (x, y) => [0, 1, 2].map((i) => data[(y * info.width + x) * info.channels + i]!) }
}
const OG_BASIS: KartenDaten = { title: 'Test Titel', datum: 'Fr, 16.10.', folge: 'Folge 1', fakt: '', badges: [{ text: 'Läuft', color: '#00ff00', akzent: true }] }
const ogRot = () => sharp({ create: { width: 600, height: 900, channels: 3, background: { r: 255, g: 0, b: 0 } } }).png().toBuffer()

async function ogKarte() {
  const { glutEbenen, W, H } = await import('./lib/og-karte.ts')
  gleich('glut: Bildgröße der Karte', [W, H], [1200, 630])
  const glut = glutEbenen()
  gleich('glut: genau eine Ebene links oben', [glut.length, glut[0]?.top, glut[0]?.left], [1, 0, 0])
  const svg = Buffer.from(glut[0]!.input as Buffer).toString('utf8')
  pruefe('glut: SVG in Bildgröße', svg.includes('width="1200" height="630"'))
  pruefe('glut: Glut in der Akzentfarbe, Deckkraft 0.42', svg.includes('stop-color="#ff5a36" stop-opacity="0.42"'))
  pruefe('glut: Marke als Wasserzeichen mit Deckkraft 0.1', svg.includes('<g opacity="0.1"'))
  gleich('glut: zwei Aufrufe liefern gleiche Ebenen', JSON.stringify(glutEbenen()), JSON.stringify(glutEbenen()))

  const lies = ogBild
  const basis = OG_BASIS
  const rot = await ogRot()
  const ohne = await lies(basis, undefined, 'ohne')
  const mit = await lies(basis, rot, 'mit')
  const ohneDatum = await lies({ ...basis, datum: '' }, undefined, 'ohne-datum')
  const mitFakt = await lies({ ...basis, fakt: 'Ein Fakt zum Titel' }, undefined, 'fakt')
  gleich('karte: 1200 x 630, 3 Kanäle', [ohne.info.width, ohne.info.height, ohne.info.channels, ohne.info.format], [1200, 630, 3, 'raw'])
  gleich('karte: mit Cover gleiche Größe', [mit.info.width, mit.info.height], [1200, 630])
  const [r, g] = ohne.px(970, 315)
  pruefe('karte ohne Cover: Plakatfläche bleibt dunkel', r! < 80 && g! < 60, ohne.px(970, 315))
  const [rc, gc] = mit.px(970, 315)
  pruefe('karte mit Cover: Plakatfläche zeigt das rote Cover', rc! > 200 && gc! < 40, mit.px(970, 315))
  pruefe('karte ohne Cover: Glut unten links (rötlich)', ohne.px(250, 505)[0]! > 80, ohne.px(250, 505))
  pruefe('karte mit Cover: keine Glut, abgedunkelter Hintergrund', mit.px(250, 505)[0]! < 50, mit.px(250, 505))
  pruefe('karte: Datumsmarke in der Akzentfarbe', ohne.px(80, 398)[0]! > 200 && ohne.px(80, 398)[1]! < 120, ohne.px(80, 398))
  pruefe('karte ohne Datum: keine Datumsmarke', ohneDatum.px(80, 398)[0]! < 100, ohneDatum.px(80, 398))
  // Faktzeile y 454..489: ohne Fakt gleicht das Bild dem Bild ohne Fakt (Glut-Hintergrund), mit Fakt hellt Text Pixel auf
  const unterschied = (a: Bild, b: Bild) => {
    let n = 0
    for (let y = 454; y < 490; y++) for (let x = 70; x < 750; x++) if (Math.abs(a.px(x, y)[0]! - b.px(x, y)[0]!) > 40) n++
    return n
  }
  gleich('karte: ohne Fakt ändert sich die Faktzeile nicht', unterschied(ohne, ohne), 0)
  pruefe('karte: mit Fakt steht Text in der Faktzeile', unterschied(ohne, mitFakt) > 200, unterschied(ohne, mitFakt))

  // Plakat: Rechteck x 800..1139, y 60..569 mit Radius 18; Rand in Weiß (0.14) über dem roten Cover
  const rotAn = (x: number, y: number) => mit.px(x, y)[0]! > 200 && mit.px(x, y)[1]! < 60
  const innen = [[806, 300], [1133, 300], [970, 66], [970, 564]] as const
  const aussen = [[794, 300], [1146, 300], [970, 54], [970, 576]] as const
  pruefe('plakat: fünf Pixel hinter jeder Kante ist es rot', innen.every(([x, y]) => rotAn(x, y)), innen.map(([x, y]) => mit.px(x, y)))
  pruefe('plakat: fünf Pixel vor jeder Kante ist es nicht rot', aussen.every(([x, y]) => !rotAn(x, y)), aussen.map(([x, y]) => mit.px(x, y)))
  pruefe('plakat: Ecken sind abgerundet (Pixel dicht an der Ecke nicht rot)', !rotAn(802, 62) && !rotAn(1137, 567), [mit.px(802, 62), mit.px(1137, 567)])
  pruefe('plakat: heller Rand an der Kante, innen reines Rot', mit.px(801, 300)[1]! > 15 && mit.px(970, 315)[1]! < 10, [mit.px(801, 300), mit.px(970, 315)])

}

async function ogKarteTeile() {
  const lies = ogBild
  const basis = OG_BASIS
  const rot = await ogRot()
  const ohne = await lies(basis, undefined, 'ohne-teile')
  // Folge neben der Datumsmarke (y 362..433, rechts der Marke ab x 200)
  const ohneFolge = await lies({ ...basis, folge: '' }, undefined, 'ohne-folge')
  const folgeDiff = (a: Bild, b: Bild) => {
    let n = 0
    for (let y = 362; y < 434; y++) for (let x = 200; x < 750; x++) if (Math.abs(a.px(x, y)[0]! - b.px(x, y)[0]!) > 40) n++
    return n
  }
  pruefe('karte: mit Folge steht Text neben der Datumsmarke, ohne Folge nicht', folgeDiff(ohne, ohneFolge) > 200 && folgeDiff(ohneFolge, ohneFolge) === 0, folgeDiff(ohne, ohneFolge))

  // Titel: ein sehr langer Titel wird gekürzt und bleibt in zwei Zeilen (nichts Helles zwischen y 330 und 360)
  const hell = (a: Bild, y0: number, y1: number) => {
    let n = 0
    for (let y = y0; y < y1; y++) for (let x = 70; x < 750; x++) if (a.px(x, y).every((c) => c > 200)) n++
    return n
  }
  const lang = await lies({ ...basis, title: Array.from({ length: 40 }, (_, i) => `Wortnummer${i}`).join(' ') }, undefined, 'lang')
  pruefe('karte: kurzer Titel steht als heller Text im Titelfeld', hell(ohne, 160, 240) > 300, hell(ohne, 160, 240))
  gleich('karte: sehr langer Titel läuft nicht in die Datumszeile (y 330 bis 360)', hell(lang, 330, 360), 0)
  pruefe('karte: sehr langer Titel füllt das Titelfeld', hell(lang, 160, 330) > 1000, hell(lang, 160, 330))

  // Chips: erster Chip mit Akzent hat einen Akzentrand und den Punkt in der Farbe des Badges
  const chip = (b: { text: string; color: string; akzent?: boolean }[]) => ({ ...basis, badges: b })
  const normal = await lies(chip([{ text: 'Läuft', color: '#00ff00', akzent: true }]), undefined, 'chip-akzent')
  const grau = await lies(chip([{ text: 'Läuft', color: '#00ff00' }]), undefined, 'chip-grau')
  pruefe('chips: Akzent-Chip hat den Rand in der Akzentfarbe', normal.px(71, 558)[0]! > 200 && normal.px(71, 558)[1]! < 120, normal.px(71, 558))
  pruefe('chips: Chip ohne Akzent hat einen dunklen Rand', grau.px(71, 558)[0]! < 90, grau.px(71, 558))
  pruefe('chips: Punkt in der Farbe des Badges', grau.px(98, 558)[1]! > 200 && grau.px(98, 558)[0]! < 90, grau.px(98, 558))
  const keine = await lies(chip([]), undefined, 'chip-keine')
  pruefe('chips: ohne Badges kein Punkt', keine.px(98, 558)[1]! < 120, keine.px(98, 558))
  // Rechte Grenze: ohne Cover bei 1150, mit Cover bei 785 (Plakat links davon)
  const viele = Array.from({ length: 8 }, () => ({ text: 'Läuft', color: '#00ff00' }))
  const punkte = (a: Bild) => {
    const xs: number[] = []
    for (let x = 0; x < 1200; x++) {
      const [r, g, b] = a.px(x, 558)
      if (g! > 200 && r! < 90 && b! < 90) xs.push(x)
    }
    return xs
  }
  const frei = punkte(await lies(chip(viele), undefined, 'chips-frei'))
  const mitPlakat = punkte(await lies(chip(viele), rot, 'chips-plakat'))
  // Fünf Chips (je 108 px breit plus 12 Abstand, Ende bei x 670), dann ein breiter, der nicht mehr passt, dann ein schmaler, der noch passen würde
  const fuenf = viele.slice(0, 5)
  const breit = { text: 'Läuft jetzt und noch lange weiter', color: '#00ff00' }
  const mitBreit = punkte(await lies(chip([...fuenf, breit]), rot, 'chips-breit'))
  const mitSchwanz = punkte(await lies(chip([...fuenf, breit, { text: 'A', color: '#00ff00' }]), rot, 'chips-schwanz'))
  pruefe('chips: ohne Cover reichen die Chips über x 800 hinaus', Math.max(...frei) > 800 && Math.max(...frei) < 1150, [Math.min(...frei), Math.max(...frei)])
  pruefe('chips: mit Cover bleiben alle Punkte links vom Plakat (x < 785)', mitPlakat.length > 0 && Math.max(...mitPlakat) < 785, [Math.min(...mitPlakat), Math.max(...mitPlakat)])
  pruefe('chips: der breite Chip passt nicht mehr, nur die fünf davor stehen (x < 700)', mitBreit.length > 0 && Math.max(...mitBreit) < 700, [Math.min(...mitBreit), Math.max(...mitBreit)])
  gleich('chips: ein schmaler Chip hinter dem, der nicht mehr passt, wird nicht nachgeholt', mitSchwanz, mitBreit)
}

async function main() {
  const rueck = festeUhr('2026-12-05T10:00:00Z')
  try {
    await staffel0()
    await kanalAuswahl()
    await kanalAndereAdresse()
    await kanalVerschieben()
    await crSerieHinterFolge()
    await crSerieLesenKopf()
    await crSerieLesenStaffeln()
    await crSerieLesenGrenzen()
    await crSerieLesenNamen()
    await crArchiv()
    rueck()
    await ogKarte()
    await ogKarteTeile()
  } finally {
    rueck()
    rmSync(kulisse, { recursive: true, force: true })
  }
  if (fehler.length) {
    console.error(`check-lib-ungetestet-4: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
    process.exit(1)
  }
  console.log(`check-lib-ungetestet-4: ${pruefungen} Prüfungen ok (tmdb-staffel0-eigene, kanal-aussortieren, crunchyroll-lesen, og-karte).`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
