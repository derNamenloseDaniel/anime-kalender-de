/**
 * Direkte Tests für zehn Einzelfunktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil Q: ADN, AniList, Amazon):
 * `kandidatenZurSerie` (adn-anisearch), `ausreisserAusArchiv` (adn-ausreisser), `verwirfFranzoesische` (adn-sprachriegel),
 * `katalogMitNeuenZugeordnet` (adn-zuordnung-lauf), `woerterVon` (adn), `gehoertInKatalog`, `katalogEintragAus` und `istQuellenAusfall` (anilist),
 * `coverSchluessel` (anilist-cover-masse) und `gtiAus` (amazon-gti).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz, kein `public/data`: Dateien liegen in einer Wegwerf-Wurzel (`AK_ROOT`), die Titelliste von aniSearch ist eine eingespeiste Attrappe.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import type { AdnShow } from './lib/adn.ts'
import type { AsTitel } from './lib/anisearch-katalog-abgleich.ts'
import type { KatalogMedium } from './lib/anilist.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
/** JSON mit sichtbarem `undefined` (sonst wird es im Array zu `null` und ein Mutant „null statt undefined“ bliebe unbemerkt). */
const json = (v: unknown): string => JSON.stringify(v, (_k, x) => (x === undefined ? '«undefined»' : x))
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, json(ist) === json(soll), { ist, soll })
/** Führt `f` ohne Konsolenausgabe aus und gibt die geschriebenen Zeilen mit zurück. */
async function leise<T>(f: () => Promise<T> | T): Promise<{ wert: T; zeilen: string[] }> {
  const zeilen: string[] = []
  const alt = { log: console.log, warn: console.warn }
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  console.warn = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    return { wert: await f(), zeilen }
  } finally {
    console.log = alt.log
    console.warn = alt.warn
  }
}

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-q-'))
const DATEN = 'data'
mkdirSync(join(wurzel, DATEN), { recursive: true })
// `adn-zuordnung-lauf.ts` zieht beim Laden `bau/grundlagen.ts` nach, das diese Datei sofort liest: leere Kulisse.
writeFileSync(join(wurzel, DATEN, 'kino-ankuendigungen.yaml'), '[]\n')
process.env.AK_ROOT = wurzel
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { kandidatenZurSerie } = await import('./lib/adn-anisearch.ts')
const { wortIndex } = await import('./lib/anisearch-katalog-abgleich.ts')
const { ausreisserAusArchiv } = await import('./lib/adn-ausreisser.ts')
const { verwirfFranzoesische, verworfen } = await import('./lib/adn-sprachriegel.ts')
const { katalogMitNeuenZugeordnet } = await import('./lib/adn-zuordnung-lauf.ts')
const { woerterVon } = await import('./lib/adn.ts')
const { gehoertInKatalog, katalogEintragAus, istQuellenAusfall } = await import('./lib/anilist.ts')
const { coverSchluessel } = await import('./lib/anilist-cover-masse.ts')
const { gtiAus } = await import('./lib/amazon-gti.ts')

const COVER_BASIS = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/'

// ---------- adn-anisearch: kandidatenZurSerie ----------
const titelListe = (liste: AsTitel[]): Map<number, AsTitel> => new Map(liste.map((t) => [t.id, t]))
const kennungen = (k: { asId: number }[]): number[] => k.map((x) => x.asId)

function pruefeKandidaten(): void {
  // Show „Alpha Beta Gamma“: drei Wörter ab vier Zeichen. Punkte = geteilte·2 − fremde − fehlende.
  const liste: AsTitel[] = [
    { id: 24, namen: ['Alpha-Beta Gamma!'] }, // gleicher Name nach Normalisierung, Punkte 6
    { id: 22, namen: ['Alpha Beta Gamma Epsilon'] }, // 6 − 1 = 5: genau die Untergrenze
    { id: 23, namen: ['Alpha Beta Gamma Delta Omega'] }, // 6 − 2 = 4: knapp darunter
    { id: 21, namen: ['Alpha Beta Gamma', 'Zweitname'], jahr: 2020 }, // gleicher Name, Punkte 6
    { id: 20, namen: ['Alpha Beta Gamma Delta'] }, // 5
    { id: 25, namen: ['Zweitname Kopie', 'Alpha Beta Gamma Delta'] }, // bester Name zählt: 5; nur einer der Namen passt
  ]
  const index = wortIndex(liste)
  const titel = titelListe(liste)
  const k = kandidatenZurSerie({ title: 'Alpha Beta Gamma' }, titel, index)
  gleich('kandidatenZurSerie: gleiche Namen zuerst (bei Gleichstand kleinere Kennung), dann Punkte; 4 Punkte fallen heraus', kennungen(k), [21, 24, 20, 22, 25])
  gleich('kandidatenZurSerie: Punkte je Kandidat (6, 6, 5, 5, 5)', k.map((x) => x.punkte), [6, 6, 5, 5, 5])
  gleich('kandidatenZurSerie: gleich-Marke je Kandidat', k.map((x) => x.gleich), [true, true, false, false, false])
  gleich(
    'kandidatenZurSerie: Name ist die erste Schreibweise, Jahr kommt aus der Titelliste',
    [k[0]!.name, k[0]!.jahr, k[1]!.jahr, k[4]!.name],
    ['Alpha Beta Gamma', 2020, undefined, 'Zweitname Kopie'],
  )

  // Gleicher Name mit 0 Punkten (zu kurze Wörter) zählt, kommt aber vor einem Nicht-Gleichen mit 5 Punkten.
  const liste2: AsTitel[] = [
    { id: 41, namen: ['Alpha Beta Gamma Delta'] },
    { id: 40, namen: ['Big O'] },
  ]
  const k2 = kandidatenZurSerie({ title: 'Big O', originalTitle: 'Alpha Beta Gamma' }, titelListe(liste2), wortIndex(liste2))
  gleich('kandidatenZurSerie: Originaltitel zählt als Name; gleicher Name mit 0 Punkten steht vor 5 Punkten ohne Namensgleichheit', kennungen(k2), [40, 41])
  gleich('kandidatenZurSerie: Punkte 0 und 5', k2.map((x) => x.punkte), [0, 5])

  // Höhere Punkte vor niedrigeren, auch wenn die Liste anders herum läuft.
  const liste3: AsTitel[] = [
    { id: 31, namen: ['Alpha Beta Gamma Delta Zeta Kappa'] }, // 8 − 2 = 6
    { id: 30, namen: ['Alpha Beta Gamma Delta Zeta'] }, // 8 − 1 = 7
    { id: 32, namen: ['Alpha Beta Gamma Zeta Kappa'] }, // 6 − 2 − 1 = 3: fällt heraus
  ]
  const k3 = kandidatenZurSerie({ title: 'Alpha Beta Gamma Delta' }, titelListe(liste3), wortIndex(liste3))
  gleich('kandidatenZurSerie: höhere Punkte zuerst, 3 Punkte fallen heraus', kennungen(k3), [30, 31])

  // Nur Werkwörter geteilt: passtZuSerie sagt nein, trotz 5 Punkten.
  const liste4: AsTitel[] = [{ id: 50, namen: ['Film Movie Season Part'] }]
  gleich('kandidatenZurSerie: nur Werkwörter geteilt (5 Punkte) reicht nicht', kennungen(kandidatenZurSerie({ title: 'Film Movie Season' }, titelListe(liste4), wortIndex(liste4))), [])

  // Kennung im Index, aber nicht in der Titelliste: übersprungen.
  const liste5: AsTitel[] = [
    { id: 61, namen: ['Alpha Beta Gamma'] },
    { id: 60, namen: ['Alpha Beta Gamma'] },
  ]
  const nur60 = titelListe([liste5[1]!])
  gleich('kandidatenZurSerie: Kennung ohne Eintrag in der Titelliste wird übersprungen', kennungen(kandidatenZurSerie({ title: 'Alpha Beta Gamma' }, nur60, wortIndex(liste5))), [60])
  gleich('kandidatenZurSerie: ohne Treffer in der Titelliste eine leere Liste', kandidatenZurSerie({ title: 'Omega Theta Iota' }, nur60, wortIndex(liste5)), [])
}

// ---------- adn-ausreisser: ausreisserAusArchiv ----------
type Video = { id: number; type: string; season: string; shortNumber: string; languages: string[] }
const folge = (id: number, nr: number, vde: boolean): Video => ({ id, type: 'EPS', season: '1', shortNumber: String(nr), languages: vde ? ['vde', 'vostde'] : ['vostde'] })
const archiv = (name: string, inhalt: unknown): void => {
  mkdirSync(join(wurzel, DATEN, 'adn-raw'), { recursive: true })
  writeFileSync(join(wurzel, DATEN, 'adn-raw', name), gzipSync(JSON.stringify(inhalt)))
}

function pruefeAusreisser(): void {
  gleich('ausreisserAusArchiv: ohne Ordner data/adn-raw keine Ausreißer', [...ausreisserAusArchiv(wurzel)], [])
  // 10: deutsch erst Folge 4 von 4 (drei ohne vde) → Ausreißer 104.
  archiv('10.json.gz', { showId: 10, videos: [folge(101, 1, false), folge(102, 2, false), folge(103, 3, false), folge(104, 4, true)] })
  // 11: deutsch beginnt mit Folge 1 → echte Vertonung, nichts.
  archiv('11.json.gz', { showId: 11, videos: [folge(201, 1, true), folge(202, 2, false), folge(203, 3, false), folge(204, 4, false)] })
  // 12: ein zweites Archiv mit Ausreißer → die Vereinigung beider.
  archiv('12.json.gz', { showId: 12, videos: [folge(401, 1, false), folge(402, 2, false), folge(403, 3, false), folge(404, 4, true)] })
  // 13: Archiv ohne `videos`; 14: kaputte Datei; 15: nicht auf `.json.gz` endend (würde 301 liefern).
  archiv('13.json.gz', { showId: 13 })
  writeFileSync(join(wurzel, DATEN, 'adn-raw', '14.json.gz'), 'kein gzip')
  archiv('15.json', { showId: 15, videos: [folge(301, 1, false), folge(302, 2, false), folge(303, 3, false), folge(304, 4, true)] })
  gleich(
    'ausreisserAusArchiv: Ausreißer aller Archive vereint; Staffel mit deutschem Anfang, fehlende Videos, kaputte und fremde Dateien zählen nicht',
    [...ausreisserAusArchiv(wurzel)].sort((a, b) => a - b),
    [104, 404],
  )
  gleich('ausreisserAusArchiv: ein anderer Ordner ohne adn-raw bleibt leer', [...ausreisserAusArchiv(join(wurzel, DATEN))], [])
}

// ---------- adn-sprachriegel: verwirfFranzoesische ----------
async function pruefeVerwirf(): Promise<void> {
  const vorher = verworfen.length
  const deutsch = [
    { languages: ['vostde', 'vde'], url: 'https://animationdigitalnetwork.com/de/video/1-a/10-f1' },
    { languages: ['vostde'], url: 'https://animationdigitalnetwork.com/de/video/1-a/11-f2' },
  ]
  const a = await leise(() => verwirfFranzoesische(71, deutsch))
  gleich('verwirfFranzoesische: deutsche Sprachen und /de/-Adressen → nicht verworfen', a.wert, false)
  gleich('verwirfFranzoesische: nichts gezählt, keine Warnung', [verworfen.length - vorher, a.zeilen], [0, []])

  const sicht = [
    { languages: ['vostf', 'vf'], url: 'https://animationdigitalnetwork.com/de/video/1-a/10-f1' },
    { languages: ['vostf'], url: 'https://animationdigitalnetwork.com/de/video/1-a/11-f2' },
  ]
  const b = await leise(() => verwirfFranzoesische(72, sicht))
  gleich('verwirfFranzoesische: nur französische Kürzel → verworfen', b.wert, true)
  gleich('verwirfFranzoesische: Kennung gezählt', verworfen.slice(vorher), [72])
  gleich(
    'verwirfFranzoesische: Warnzeile nennt Serie und Grund',
    b.zeilen,
    ['⚠  ADN 72: Antwort trägt französische Sprachkürzel (vostf/vf) oder Adressen ohne /de/ — verworfen, alter Stand bleibt.'],
  )

  const seite = [
    { languages: ['vostde'], url: 'https://animationdigitalnetwork.com/de/video/1-a/10-f1' },
    { languages: ['vostde'], url: 'https://animationdigitalnetwork.com/fr/video/1-a/11-f2' },
  ]
  const c = await leise(() => verwirfFranzoesische(73, seite))
  gleich('verwirfFranzoesische: deutsche Kürzel, aber eine Adresse ohne /de/ → verworfen', c.wert, true)
  gleich('verwirfFranzoesische: auch dieser Verwurf gezählt', verworfen.slice(vorher), [72, 73])

  const gemischt = [
    { languages: ['vostde'], url: 'https://animationdigitalnetwork.com/de/video/1-a/10-f1' },
    { languages: ['vostf'], url: 'https://animationdigitalnetwork.com/de/video/1-a/11-f2' },
  ]
  const d = await leise(() => verwirfFranzoesische(74, gemischt))
  gleich('verwirfFranzoesische: gemischte Kürzel (auch deutsche) mit /de/-Adressen → nicht verworfen', [d.wert, verworfen.length - vorher], [false, 2])
  const e = await leise(() => verwirfFranzoesische(75, []))
  gleich('verwirfFranzoesische: keine Videos → nicht verworfen', [e.wert, verworfen.length - vorher], [false, 2])
}

// ---------- adn-zuordnung-lauf: katalogMitNeuenZugeordnet ----------
const adnShow = (showId: number, title: string, anisearchId?: number): AdnShow =>
  ({
    showId,
    title,
    url: `https://example.org/${showId}`,
    episodes: [],
    batch: false,
    anisearchId,
  }) as unknown as AdnShow
const lies = <T>(datei: string): T => JSON.parse(readFileSync(datei, 'utf8')) as T

async function pruefeKatalogZugeordnet(): Promise<void> {
  const titelliste: AsTitel[] = [
    { id: 21, namen: ['Alpha Beta Gamma'], jahr: 2020 },
    { id: 31, namen: ['Delta Zeta Kappa Sigma'] },
  ]
  const offenDatei = join(wurzel, DATEN, 'q-offen.json')
  const seitDatei = join(wurzel, DATEN, 'q-seit.json')
  const katalog = [adnShow(1, 'Alpha Beta Gamma', 999)]
  const neu = [adnShow(2, 'Delta Zeta Kappa Sigma'), adnShow(3, 'Omega Theta Iota'), adnShow(1, 'Ersatztitel')]
  const lauf = await leise(() => katalogMitNeuenZugeordnet(katalog, neu, { titelliste: async () => titelListe(titelliste), offenDatei, seitDatei, heute: '2026-12-08' }))
  const alle = lauf.wert
  gleich('katalogMitNeuenZugeordnet: Katalog zuerst, dann die neuen ohne Doppelte (Kennung 1 bleibt der alte Eintrag)', alle.map((s) => [s.showId, s.title]), [[1, 'Alpha Beta Gamma'], [2, 'Delta Zeta Kappa Sigma'], [3, 'Omega Theta Iota']])
  gleich('katalogMitNeuenZugeordnet: mit Titelliste bekommen alter und neuer Eintrag die aniSearch-Kennung, die ohne Kandidat keine', alle.map((s) => s.anisearchId ?? null), [21, 31, null])
  const offen = lies<{ anzahl: number; serien: { showId: number; grund: string; kandidaten: unknown[] }[] }>(offenDatei)
  gleich('katalogMitNeuenZugeordnet: die Liste der offenen trägt genau die Serie ohne Kandidaten', [offen.anzahl, offen.serien.map((s) => [s.showId, s.grund, s.kandidaten.length])], [1, [[3, 'kein-kandidat', 0]]])
  gleich('katalogMitNeuenZugeordnet: „offen seit“ trägt das heutige Datum der offenen Serie', lies<Record<string, string>>(seitDatei), { '3': '2026-12-08' })
  pruefe('katalogMitNeuenZugeordnet: Log nennt die Bilanz', lauf.zeilen.some((z) => z.includes('2 von 3 einem aniSearch-Eintrag zugeordnet')), lauf.zeilen)

  // Ohne Titelliste: Zuordnung des Vortags bleibt, neue Serien stehen als „titelliste-fehlt“, die alte offene Zeile bleibt.
  const offen2 = join(wurzel, DATEN, 'q-offen-2.json')
  const seit2 = join(wurzel, DATEN, 'q-seit-2.json')
  writeFileSync(offen2, JSON.stringify({ anzahl: 1, serien: [{ showId: 5, title: 'Altlast Serie', grund: 'mehrdeutig', kandidaten: [] }] }))
  const katalog2 = [adnShow(1, 'Alpha Beta Gamma', 21), adnShow(5, 'Altlast Serie')]
  const ohne = await leise(() => katalogMitNeuenZugeordnet(katalog2, [adnShow(2, 'Neue Serie Hier')], { titelliste: async () => undefined, offenDatei: offen2, seitDatei: seit2, heute: '2026-12-08' }))
  gleich('katalogMitNeuenZugeordnet: ohne Titelliste bleibt die bisherige Kennung, neue und unzugeordnete haben keine', ohne.wert.map((s) => [s.showId, s.anisearchId ?? null]), [[1, 21], [5, null], [2, null]])
  const offenOhne = lies<{ serien: { showId: number; grund: string }[] }>(offen2)
  gleich('katalogMitNeuenZugeordnet: ohne Titelliste: neue Serie „titelliste-fehlt“, alte offene Zeile bleibt, nach Kennung sortiert', offenOhne.serien.map((s) => [s.showId, s.grund]), [[2, 'titelliste-fehlt'], [5, 'mehrdeutig']])
  pruefe('katalogMitNeuenZugeordnet: ohne Titelliste warnt der Lauf', ohne.zeilen.some((z) => z.includes('keine aniSearch-Titelliste')), ohne.zeilen)
}

// ---------- adn: woerterVon ----------
const woerter = (s: string): string[] => [...woerterVon(s)].sort()

function pruefeWoerter(): void {
  gleich('woerterVon: klein geschrieben, an Nicht-Buchstaben getrennt', woerter('Wolfs-Rain: Der FILM'), ['film', 'rain', 'wolfs'])
  gleich('woerterVon: Wörter unter vier Zeichen fallen weg (the, no, to), genau vier bleiben', woerter('The Rain no To Abc Fire'), ['fire', 'rain'])
  gleich('woerterVon: die Werktypen ova, ona, oad, tv bleiben trotz Kürze, auch groß geschrieben', woerter('Alpha OVA ONA OAD TV'), ['alpha', 'oad', 'ona', 'ova', 'tv'])
  gleich('woerterVon: andere Dreier wie oav oder web fallen weg', woerter('Beta OAV web'), ['beta'])
  gleich('woerterVon: Akzente werden abgezogen', woerter('Café Zürich Éclair'), ['cafe', 'eclair', 'zurich'])
  gleich('woerterVon: Ziffern zählen, Wiederholungen nur einmal', woerter('Gen 2026 Gen 2026 3rd'), ['2026'])
  gleich('woerterVon: leerer Text und reine Satzzeichen ergeben nichts', [woerter(''), woerter('--- !!!')], [[], []])
  gleich('woerterVon: japanische Zeichen fallen weg', woerter('進撃の巨人 Titan'), ['titan'])
}

// ---------- anilist: gehoertInKatalog, katalogEintragAus, istQuellenAusfall ----------
function pruefeGehoert(): void {
  for (const f of ['TV', 'TV_SHORT', 'MOVIE', 'SPECIAL', 'OVA', 'ONA']) gleich(`gehoertInKatalog: ${f} gehört hinein`, gehoertInKatalog(f, 'FINISHED'), true)
  gleich('gehoertInKatalog: Musikvideo (MUSIC) gehört nicht hinein', gehoertInKatalog('MUSIC', 'FINISHED'), false)
  gleich('gehoertInKatalog: ein anderes Format bleibt draußen, auch wenn es angekündigt ist', gehoertInKatalog('MUSIC', 'NOT_YET_RELEASED'), false)
  gleich('gehoertInKatalog: ohne Format und noch nicht erschienen → hinein', [gehoertInKatalog(null, 'NOT_YET_RELEASED'), gehoertInKatalog(undefined, 'NOT_YET_RELEASED'), gehoertInKatalog('', 'NOT_YET_RELEASED')], [true, true, true])
  gleich('gehoertInKatalog: ohne Format und schon erschienen oder ohne Status → draußen', [gehoertInKatalog(null, 'FINISHED'), gehoertInKatalog(null, 'RELEASING'), gehoertInKatalog(null, null), gehoertInKatalog(undefined, undefined)], [false, false, false, false])
}

const medium = (zusatz: Partial<KatalogMedium>): KatalogMedium =>
  ({
    id: 101,
    idMal: null,
    title: { romaji: null, english: null, native: null },
    format: null,
    episodes: null,
    seasonYear: null,
    averageScore: null,
    genres: [],
    coverImage: { large: null },
    ...zusatz,
  }) as KatalogMedium

function pruefeEintrag(): void {
  const knoten = (id: number, type: string, romaji?: string) => ({ id, type, title: { romaji: romaji ?? null, english: null } })
  const voll = katalogEintragAus(
    medium({
      id: 100,
      idMal: 200,
      title: { romaji: 'Alpha Beta Gamma', english: null, native: 'アルファ' },
      synonyms: ['Lord Synonym One', 'Lord Synonym', ' Short ', 'ドラゴン', 's5', 's6', 's7', 's8', 's9', 's10'],
      countryOfOrigin: 'CN',
      format: 'ONA',
      episodes: 12,
      seasonYear: 2025,
      status: 'RELEASING',
      startDate: { year: 2026, month: 3, day: 5 },
      averageScore: 77,
      genres: ['Action'],
      coverImage: { large: `${COVER_BASIS}large/bx100-abc.png` },
      relations: {
        edges: [
          { relationType: 'PARENT', node: knoten(1, 'ANIME') },
          { relationType: 'SEQUEL', node: knoten(2, 'ANIME') },
          { relationType: 'SEQUEL', node: knoten(3, 'MANGA') },
          { relationType: 'PARENT', node: knoten(4, 'MANGA') },
          { relationType: 'ADAPTATION', node: knoten(5, 'ANIME', 'Alpha Beta Gamma Film') },
          { relationType: 'OTHER', node: knoten(6, 'ANIME', 'Alpha Beta Gamma Film') },
          { relationType: 'OTHER', node: knoten(7, 'ANIME', 'Omega Sigma') },
          { relationType: 'PARENT', node: knoten(8, 'ANIME') },
        ],
      },
    }),
  )
  gleich('katalogEintragAus: Kennung, MAL-Kennung, Titel in Reihenfolge Romaji/Englisch/Japanisch', [voll.id, voll.mal, voll.t], [100, 200, ['Alpha Beta Gamma', null, 'アルファ']])
  gleich('katalogEintragAus: Format, Folgen, Status, Wertung, Genres', [voll.format, voll.folgen, voll.status, voll.score, voll.genres], ['ONA', 12, 'RELEASING', 77, ['Action']])
  gleich('katalogEintragAus: Saisonjahr geht dem Startjahr vor; Start als voller Tag', [voll.jahr, voll.start], [2025, '2026-03-05'])
  gleich('katalogEintragAus: Herkunftsland CN bleibt, der längste taugliche Zweitname wird „latein“', [voll.land, voll.latein], ['CN', 'Lord Synonym One'])
  gleich('katalogEintragAus: höchstens acht Synonyme, unverändert', voll.synonyme, ['Lord Synonym One', 'Lord Synonym', ' Short ', 'ドラゴン', 's5', 's6', 's7', 's8'])
  gleich('katalogEintragAus: der AniList-Adressvorsatz des Covers fällt weg', voll.cover, 'large/bx100-abc.png')
  gleich('katalogEintragAus: Eltern sind nur ANIME-Knoten mit PARENT (zwei Eltern = Crossover bleibt sichtbar)', voll.eltern, [1, 8])
  gleich('katalogEintragAus: Reihenkanten: Franchise-Arten und OTHER mit passendem Namen, nur ANIME; ADAPTATION und fremder OTHER-Name nicht', voll.rel, [1, 2, 6, 8])

  // `genres` fehlt hier ganz (AniList liefert es mitunter nicht): die Vorgabe von `medium` soll nicht einspringen.
  const leer = katalogEintragAus(medium({ genres: undefined }))
  gleich('katalogEintragAus: Minimaleintrag: Kennung, ohne MAL-Kennung, Titel alle null', [leer.id, leer.mal, leer.t], [101, undefined, [null, null, null]])
  gleich('katalogEintragAus: Minimaleintrag: Jahr, Start, Status, Cover null; Genres, Eltern, Reihe leer', [leer.jahr, leer.start, leer.status, leer.cover, leer.genres, leer.eltern, leer.rel], [null, null, null, null, [], [], []])
  gleich('katalogEintragAus: Minimaleintrag: kein Land, kein Zweitname, keine Synonyme', [leer.land, leer.latein, leer.synonyme], [undefined, null, undefined])

  const start = (s: KatalogMedium['startDate']) => katalogEintragAus(medium({ startDate: s }))
  gleich('katalogEintragAus: Start nur mit Jahr bleibt „2026“, mit Monat „2026-03“', [start({ year: 2026, month: null, day: null }).start, start({ year: 2026, month: 3, day: null }).start], ['2026', '2026-03'])
  gleich('katalogEintragAus: Start mit Monat und Tag zweistellig aufgefüllt', start({ year: 2026, month: 11, day: 2 }).start, '2026-11-02')
  gleich('katalogEintragAus: Start ohne Jahr (nur Monat und Tag) ist null', start({ year: null, month: 3, day: 4 }).start, null)
  gleich('katalogEintragAus: Jahr fällt ohne Saisonjahr auf das Startjahr zurück', start({ year: 2024, month: 5, day: 1 }).jahr, 2024)
  const land = (c: string | null, englisch: string | null) => katalogEintragAus(medium({ countryOfOrigin: c, title: { romaji: 'X', english: englisch, native: null }, synonyms: ['Lord Synonym One'] }))
  gleich('katalogEintragAus: Land JP wird weggelassen und liefert keinen Zweitnamen', [land('JP', null).land, land('JP', null).latein], [undefined, null])
  gleich('katalogEintragAus: mit englischem Titel kein Zweitname', land('CN', 'Some English').latein, null)
  gleich('katalogEintragAus: ohne Land gar kein Land', land(null, null).land, undefined)
  const syn = (n: number) => katalogEintragAus(medium({ synonyms: Array.from({ length: n }, (_, i) => `syn${i}`) })).synonyme?.length
  gleich('katalogEintragAus: Synonyme: leer → keine, 8 → 8, 9 → 8', [syn(0), syn(8), syn(9)], [undefined, 8, 8])
  const cover = (c: string | null) => katalogEintragAus(medium({ coverImage: { large: c } })).cover
  gleich('katalogEintragAus: fremde Cover-Adresse bleibt ganz, der Vorsatz fällt nur am Anfang weg', [cover('https://example.org/c.jpg'), cover(`${COVER_BASIS}medium/365.jpg`)], ['https://example.org/c.jpg', 'medium/365.jpg'])
}

function pruefeAusfall(): void {
  const mitFlag = Object.assign(new Error('irgendwas'), { quelleAus: true })
  const ohneFlag = Object.assign(new Error('irgendwas'), { quelleAus: false })
  gleich('istQuellenAusfall: Fehler mit Marke quelleAus → Ausfall', istQuellenAusfall(mitFlag), true)
  gleich('istQuellenAusfall: Marke false und harmlose Meldung → kein Ausfall', istQuellenAusfall(ohneFlag), false)
  for (const text of ['AniList is temporarily disabled', 'API Stability Issues, try later', 'HTTP 503', 'HTTP 502 Bad Gateway', 'HTTP 504', 'read ECONNRESET', 'connect ETIMEDOUT 1.2.3.4']) {
    gleich(`istQuellenAusfall: „${text}“ → Ausfall`, istQuellenAusfall(new Error(text)), true)
  }
  for (const text of ['HTTP 500', 'HTTP 429', 'HTTP 404', 'Unexpected token < in JSON', 'GraphQL: Validation failed']) {
    gleich(`istQuellenAusfall: „${text}“ → eigener Fehler, kein Ausfall`, istQuellenAusfall(new Error(text)), false)
  }
  gleich('istQuellenAusfall: Nicht-Fehler (Text, Objekt mit Meldung, null, undefined) sind nie ein Ausfall', [istQuellenAusfall('HTTP 503'), istQuellenAusfall({ message: 'HTTP 503' }), istQuellenAusfall(null), istQuellenAusfall(undefined)], [false, false, false, false])
}

// ---------- anilist-cover-masse: coverSchluessel ----------
function pruefeCoverSchluessel(): void {
  gleich('coverSchluessel: Vorsatz anilist: vor der Datei', coverSchluessel('large/bx44-abc.png'), 'anilist:large/bx44-abc.png')
  gleich('coverSchluessel: auch für medium/ und gegen die TMDB-Pfade (/abc.jpg) abgegrenzt', [coverSchluessel('medium/365.jpg'), coverSchluessel('medium/365.jpg') === '/medium/365.jpg'], ['anilist:medium/365.jpg', false])
  gleich('coverSchluessel: leere Datei ergibt nur den Vorsatz', coverSchluessel(''), 'anilist:')
}

// ---------- amazon-gti: gtiAus ----------
function pruefeGti(): void {
  const gti = 'amzn1.dv.gti.0123abcd-4567-89ef-0123-456789abcdef'
  gleich('gtiAus: gti als erster Parameter', gtiAus(`https://www.amazon.de/dp/B0?gti=${gti}`), gti)
  gleich('gtiAus: gti als späterer Parameter (nach &)', gtiAus(`https://www.amazon.de/dp/B0?tag=x&gti=${gti}&ref=y`), gti)
  gleich('gtiAus: ohne Adresse oder ohne gti → undefined', [gtiAus(undefined), gtiAus(''), gtiAus('https://www.amazon.de/dp/B0?tag=x')], [undefined, undefined, undefined])
  gleich('gtiAus: gti im Pfad oder Fragment statt als Parameter zählt nicht', [gtiAus(`https://www.amazon.de/gti=${gti}`), gtiAus(`https://www.amazon.de/dp/B0#gti=${gti}`), gtiAus(`https://www.amazon.de/dp/B0?xgti=${gti}`)], [undefined, undefined, undefined])
  gleich('gtiAus: falsche Länge (35 statt 36 Zeichen) oder anderer Vorsatz → undefined', [gtiAus('https://a.de/?gti=amzn1.dv.gti.0123abcd-4567-89ef-0123-456789abcde'), gtiAus(`https://a.de/?gti=amzn1.dv.xyz.0123abcd-4567-89ef-0123-456789abcdef`)], [undefined, undefined])
  gleich('gtiAus: Großbuchstaben im Kern passen nicht (Kleinschreibung verlangt)', gtiAus('https://a.de/?gti=amzn1.dv.gti.0123ABCD-4567-89EF-0123-456789ABCDEF'), undefined)
}

try {
  pruefeKandidaten()
  pruefeAusreisser()
  await pruefeVerwirf()
  await pruefeKatalogZugeordnet()
  pruefeWoerter()
  pruefeGehoert()
  pruefeEintrag()
  pruefeAusfall()
  pruefeCoverSchluessel()
  pruefeGti()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-direkt-q: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-q: alle Prüfungen bestanden')
