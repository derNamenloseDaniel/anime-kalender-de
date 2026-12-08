/**
 * Direkte Tests für zehn Einzelfunktionen der Beleg-Logik aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil P):
 * `verneintSynchro` (belegstaerke), `abgeloesteBelege` (beleg-abgeloest), `kalenderZeilen` (beleg-api), `ladeBesitz` (beleg-fremd-zugeordnet),
 * `leseUndMerke` (beleg-lauf), `isoTag` (beleg-lesung), `schreibeOhneFundstelle` (beleg-ohne-fundstelle), `seiteninfo` (beleg-stoerung),
 * `roheHandbelege` (dub-confirmed) und `neinSchluessel` (ankuendigung-erwartet).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz, kein `public/data`: Dateien liegen in einer Wegwerf-Wurzel (`AK_ROOT`), Browser und Ablage sind eingespeiste Attrappen.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from 'playwright'
import type { Release } from '../shared/types.ts'
import type { BelegGedaechtnis, Lesung } from './lib/beleg-lesung.ts'
import type { Gruppe } from './lib/beleg-suche.ts'
import type { Beleg } from './lib/beleg-bild.ts'
import type { Gelesen, Leser, Lesekontext } from './lib/beleg-lauf.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })
/** Führt `f` ohne Konsolenausgabe aus und gibt die geschriebenen Zeilen mit zurück (der Lauf warnt auf `console.warn` und `console.log`). */
async function leise<T>(f: () => Promise<T>): Promise<{ wert: T | undefined; fehler: string | undefined; zeilen: string[] }> {
  const zeilen: string[] = []
  const alt = { log: console.log, warn: console.warn }
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  console.warn = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    return { wert: await f(), fehler: undefined, zeilen }
  } catch (e) {
    return { wert: undefined, fehler: String((e as Error).message), zeilen }
  } finally {
    console.log = alt.log
    console.warn = alt.warn
  }
}

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-p-'))
const DATEN = 'data'
mkdirSync(join(wurzel, DATEN), { recursive: true })
process.env.AK_ROOT = wurzel
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { verneintSynchro } = await import('./lib/belegstaerke.ts')
const { abgeloesteBelege } = await import('./lib/beleg-abgeloest.ts')
const { kalenderZeilen } = await import('./lib/beleg-api.ts')
const { ladeBesitz } = await import('./lib/beleg-fremd-zugeordnet.ts')
const { leseUndMerke } = await import('./lib/beleg-lauf.ts')
const { isoTag } = await import('./lib/beleg-lesung.ts')
const { schreibeOhneFundstelle } = await import('./lib/beleg-ohne-fundstelle.ts')
const { seiteninfo } = await import('./lib/beleg-stoerung.ts')
const { roheHandbelege } = await import('./lib/dub-confirmed.ts')
const { neinSchluessel } = await import('./lib/ankuendigung-erwartet.ts')

const datei = (...teile: string[]): string => join(wurzel, DATEN, ...teile)

// ---------- belegstaerke: verneintSynchro ----------
function pruefeVerneintSynchro(): void {
  gleich('verneintSynchro: dub false mit nichtImBestand ist die Verneinung der Synchro selbst', verneintSynchro({ dub: false, nichtImBestand: true }), true)
  gleich('verneintSynchro: dub false ohne das Feld sagt nur „auf dieser Plattform nicht“', verneintSynchro({ dub: false }), false)
  gleich('verneintSynchro: nichtImBestand ausdrücklich false verneint nichts', verneintSynchro({ dub: false, nichtImBestand: false }), false)
  gleich('verneintSynchro: ein Ja ist nie eine Verneinung, auch mit nichtImBestand', verneintSynchro({ dub: true, nichtImBestand: true }), false)
  gleich('verneintSynchro: ein Ja ohne das Feld ebenso nicht', verneintSynchro({ dub: true }), false)
  gleich('verneintSynchro: ohne Urteil (dub fehlt) zählt nichtImBestand allein nicht', verneintSynchro({ nichtImBestand: true }), false)
  gleich('verneintSynchro: leerer Befund', verneintSynchro({}), false)
}

// ---------- beleg-abgeloest: abgeloesteBelege ----------
type QuelleFall = { url: string; stand?: string; sagt?: string }
const termin = (titleId: number, tag: string, quellen?: QuelleFall[]): Release =>
  ({ titleId, name: `Titel ${titleId}`, platform: 'adn', schedule: { firstEpisodeDate: tag }, year: 2026, sources: [], quellen }) as unknown as Release

function pruefeAbgeloest(): void {
  const alt = 'https://example.org/alt'
  const neu = 'https://example.org/neu'
  const abgeloest = (r: Release[]): string[] => [...abgeloesteBelege(r)].sort()
  gleich(
    'abgeloesteBelege: überholte Quelle mit altem Tag, heutiger Tag anderswo bestätigt → abgelöst; die aktuelle Quelle selbst nicht',
    abgeloest([termin(1, '2026-11-10', [{ url: alt, stand: 'ueberholt', sagt: '2026-11-03' }, { url: neu, stand: 'aktuell', sagt: '2026-11-10' }])]),
    [`${alt}|1`],
  )
  gleich(
    'abgeloesteBelege: die aktuelle Quelle nennt einen anderen Tag als der Termin → nichts abgelöst',
    abgeloest([termin(2, '2026-11-10', [{ url: alt, stand: 'ueberholt', sagt: '2026-11-03' }, { url: neu, stand: 'aktuell', sagt: '2026-11-11' }])]),
    [],
  )
  gleich(
    'abgeloesteBelege: „aktuell“ ohne sagt bestätigt den Tag nicht',
    abgeloest([termin(3, '2026-11-10', [{ url: alt, stand: 'ueberholt', sagt: '2026-11-03' }, { url: neu, stand: 'aktuell' }])]),
    [],
  )
  gleich(
    'abgeloesteBelege: „vermutlich-ueberholt“ bleibt auf der Liste, auch mit heutigem Beleg daneben',
    abgeloest([termin(4, '2026-11-10', [{ url: alt, stand: 'vermutlich-ueberholt', sagt: '2026-11-03' }, { url: neu, stand: 'aktuell', sagt: '2026-11-10' }])]),
    [],
  )
  gleich(
    'abgeloesteBelege: überholt ohne sagt bleibt auf der Liste',
    abgeloest([termin(5, '2026-11-10', [{ url: alt, stand: 'ueberholt' }, { url: neu, stand: 'aktuell', sagt: '2026-11-10' }])]),
    [],
  )
  gleich(
    'abgeloesteBelege: überholt mit sagt ohne ISO-Tag („Anfang November“) bleibt auf der Liste',
    abgeloest([termin(6, '2026-11-10', [{ url: alt, stand: 'ueberholt', sagt: 'Anfang November' }, { url: neu, stand: 'aktuell', sagt: '2026-11-10' }])]),
    [],
  )
  gleich(
    'abgeloesteBelege: überholt, aber nichts Heutiges am Termin → nicht abgelöst',
    abgeloest([termin(7, '2026-11-10', [{ url: alt, stand: 'ueberholt', sagt: '2026-11-03' }])]),
    [],
  )
  gleich('abgeloesteBelege: Termin ohne Quellen und Eingabe ohne Termine', [abgeloest([termin(8, '2026-11-10')]), abgeloest([])], [[], []])
  // Dieselbe Adresse an zwei Terminen desselben Titels: abgelöst nur, wenn sie an allen abgelöst ist.
  const heutig = (t: string) => ({ url: neu, stand: 'aktuell', sagt: t })
  const ueberholt = { url: alt, stand: 'ueberholt', sagt: '2026-10-01' }
  gleich(
    'abgeloesteBelege: an einem von zwei Terminen noch nicht abgelöst → bleibt auf der Liste',
    abgeloest([termin(9, '2026-11-10', [ueberholt, heutig('2026-11-10')]), termin(9, '2026-11-17', [ueberholt])]),
    [],
  )
  gleich(
    'abgeloesteBelege: erst nicht abgelöst, am späteren Termin abgelöst → bleibt auf der Liste (Reihenfolge egal)',
    abgeloest([termin(9, '2026-11-10', [ueberholt]), termin(9, '2026-11-17', [ueberholt, heutig('2026-11-17')])]),
    [],
  )
  gleich(
    'abgeloesteBelege: an beiden Terminen abgelöst → abgelöst (einmal)',
    abgeloest([termin(9, '2026-11-10', [ueberholt, heutig('2026-11-10')]), termin(9, '2026-11-17', [ueberholt, heutig('2026-11-17')])]),
    [`${alt}|9`],
  )
  gleich(
    'abgeloesteBelege: derselbe Adressschlüssel bei zwei Titeln wird je Titel entschieden',
    abgeloest([termin(10, '2026-11-10', [ueberholt, heutig('2026-11-10')]), termin(11, '2026-11-10', [ueberholt])]),
    [`${alt}|10`],
  )
}

// ---------- beleg-api: kalenderZeilen ----------
const adnTermin = (name: string, s: Record<string, unknown> | undefined): Release => ({ titleId: 1, name, platform: 'adn', schedule: s, year: 2026, sources: [] }) as unknown as Release

function pruefeKalenderZeilen(): void {
  gleich(
    'kalenderZeilen: Nummern, Datum und Uhrzeit, wenn der Termin sie trägt',
    kalenderZeilen(adnTermin('Serie A', { firstEpisodeDate: '2026-12-05', time: '18:30', firstEpisodeNumber: 5, episodeCount: 3 })),
    ['Serie: Serie A', 'Folge 5 bis 7', 'Datum: 05.12.2026, 18:30 Uhr', 'Sprache: Deutsch'],
  )
  gleich(
    'kalenderZeilen: geschätzte Uhrzeit steht nicht da',
    kalenderZeilen(adnTermin('Serie A', { firstEpisodeDate: '2026-12-05', time: '18:30', estimated: true, episodeCount: 12 })),
    ['Serie: Serie A', '12 Folgen', 'Datum: 05.12.2026', 'Sprache: Deutsch'],
  )
  gleich(
    'kalenderZeilen: zwei Folgen ab Nummer 5 → „Folge 5 bis 6“',
    kalenderZeilen(adnTermin('S', { firstEpisodeDate: '2026-12-06', firstEpisodeNumber: 5, episodeCount: 2 }))[1],
    'Folge 5 bis 6',
  )
  gleich(
    'kalenderZeilen: ohne Uhrzeit nur der Tag; eine einzelne Folge in der Einzahl',
    kalenderZeilen(adnTermin('Serie B', { firstEpisodeDate: '2026-12-06', episodeCount: 1 })),
    ['Serie: Serie B', '1 Folge', 'Datum: 06.12.2026', 'Sprache: Deutsch'],
  )
  gleich(
    'kalenderZeilen: Startnummer mit einer Folge → „Folge 5“, ohne Zahl ebenso',
    [kalenderZeilen(adnTermin('S', { firstEpisodeDate: '2026-12-06', firstEpisodeNumber: 5, episodeCount: 1 }))[1], kalenderZeilen(adnTermin('S', { firstEpisodeDate: '2026-12-06', firstEpisodeNumber: 5 }))[1]],
    ['Folge 5', 'Folge 5'],
  )
  gleich(
    'kalenderZeilen: eine angenommene Folgenzahl steht nicht da, die Startnummer schon',
    kalenderZeilen(adnTermin('S', { firstEpisodeDate: '2026-12-06', firstEpisodeNumber: 5, episodeCount: 12, episodeCountAssumed: true })),
    ['Serie: S', 'Folge 5', 'Datum: 06.12.2026', 'Sprache: Deutsch'],
  )
  gleich(
    'kalenderZeilen: angenommene Zahl ohne Startnummer → keine Folgenzeile',
    kalenderZeilen(adnTermin('S', { firstEpisodeDate: '2026-12-06', episodeCount: 12, episodeCountAssumed: true })),
    ['Serie: S', 'Datum: 06.12.2026', 'Sprache: Deutsch'],
  )
  gleich('kalenderZeilen: Zahl 0 und fehlender Termin → nur Serie und Sprache', kalenderZeilen(adnTermin('S', { firstEpisodeDate: '', episodeCount: 0 })), ['Serie: S', 'Sprache: Deutsch'])
  gleich('kalenderZeilen: ganz ohne Termin-Angaben', kalenderZeilen(adnTermin('S', undefined)), ['Serie: S', 'Sprache: Deutsch'])
}

// ---------- ankuendigung-erwartet: neinSchluessel ----------
function pruefeNeinSchluessel(): void {
  gleich('neinSchluessel: Kennung und Anbieter mit Doppelpunkt', neinSchluessel(150654, 'netflix'), '150654:netflix')
  gleich('neinSchluessel: anderer Anbieter, andere Kennung', neinSchluessel(7, 'primevideo'), '7:primevideo')
  pruefe('neinSchluessel: „1“+„2x“ und „12“+„x“ unterscheiden sich', neinSchluessel(1, '2x') !== neinSchluessel(12, 'x'))
  gleich('neinSchluessel: Kennung vorn, Anbieter hinten (Reihenfolge)', neinSchluessel(3, 'crunchyroll').split(':'), ['3', 'crunchyroll'])
}

// ---------- beleg-lesung: isoTag ----------
function pruefeIsoTag(): void {
  gleich('isoTag: Zeitpunkt mit Offset → nur der Tag, nicht umgerechnet', isoTag('2026-10-01T23:30:00-05:00'), '2026-10-01')
  gleich('isoTag: Tag knapp vor Jahresende (UTC)', isoTag('2026-12-31T23:59:59Z'), '2026-12-31')
  gleich('isoTag: eine Sekunde später ist schon der nächste Tag', isoTag('2027-01-01T00:00:00Z'), '2027-01-01')
  gleich('isoTag: nur ein Datum bleibt unverändert', isoTag('2026-02-28'), '2026-02-28')
  gleich('isoTag: der Schalttag zählt', isoTag('2028-02-29T12:00:00+01:00'), '2028-02-29')
  gleich('isoTag: es wird nur die Form geprüft, kein Kalender („2026-02-30“)', isoTag('2026-02-30'), '2026-02-30')
  gleich('isoTag: undefined, null und leer → keiner', [isoTag(undefined), isoTag(null), isoTag('')], [undefined, undefined, undefined])
  gleich('isoTag: deutsche Schreibweise ist kein ISO-Tag', isoTag('01.10.2026'), undefined)
  gleich('isoTag: führendes Leerzeichen → keiner (Beginn gilt)', isoTag(' 2026-10-01'), undefined)
  gleich('isoTag: einstelliger Monat → keiner', isoTag('2026-1-01'), undefined)
  gleich('isoTag: einstelliger Tag → keiner', isoTag('2026-10-1'), undefined)
  gleich('isoTag: dreistelliges Jahr → keiner', isoTag('226-10-01'), undefined)
}

// ---------- beleg-stoerung: seiteninfo ----------
const seiteMit = (url: string, titel: string): Page => ({ url: () => url, title: async () => titel }) as unknown as Page

async function pruefeSeiteninfo(): Promise<void> {
  gleich('seiteninfo: Adresse und Seitentitel in Anführungszeichen', await seiteninfo(seiteMit('https://example.org/a', 'Zugriff verweigert')), 'https://example.org/a „Zugriff verweigert“')
  gleich('seiteninfo: leerer Seitentitel', await seiteninfo(seiteMit('https://example.org/b', '')), 'https://example.org/b „“')
  const t80 = 'x'.repeat(80)
  gleich('seiteninfo: 80 Zeichen bleiben ganz', await seiteninfo(seiteMit('https://example.org/c', t80)), `https://example.org/c „${t80}“`)
  gleich('seiteninfo: 81 Zeichen werden auf 80 gekürzt', await seiteninfo(seiteMit('https://example.org/c', `${t80}y`)), `https://example.org/c „${t80}“`)
  gleich('seiteninfo: die Adresse nach einer Weiterleitung steht da, wie die Seite sie meldet', await seiteninfo(seiteMit('https://example.org/consent?x=1', 'Einwilligung')), 'https://example.org/consent?x=1 „Einwilligung“')
}

// ---------- dub-confirmed: roheHandbelege ----------
function pruefeRoheHandbelege(): void {
  const ziel = datei('dub-confirmed.yaml')
  gleich('roheHandbelege: Datei fehlt → leere Liste', roheHandbelege(), [])
  writeFileSync(ziel, 'kein: liste\n')
  gleich('roheHandbelege: Datei ist kein Feld (Abbildung) → leere Liste', roheHandbelege(), [])
  writeFileSync(ziel, '')
  gleich('roheHandbelege: leere Datei → leere Liste', roheHandbelege(), [])
  writeFileSync(
    ziel,
    [
      '- anilistId: 1',
      '  platform: netflix',
      '  dub: true',
      "  checkedAt: '2026-10-01'",
      '- anilistId: 1',
      '  platform: netflix',
      '  dub: true',
      "  checkedAt: '2026-11-15'",
      '- anilistId: 2',
      '  platform: unbekannt-xyz',
      '  dub: false',
      "  checkedAt: '2026-11-16'",
      '- anilistId: 3',
      '  platform: primevideo',
      '  dub: false',
      '  nichtImBestand: true',
      '',
    ].join('\n'),
  )
  gleich('roheHandbelege: alle Zeilen unverschmolzen und ungefiltert in Dateireihenfolge (zwei Prüftage derselben Kennung, unbekannte Plattform, Zeile ohne Datum)', roheHandbelege(), [
    { anilistId: 1, platform: 'netflix', dub: true, checkedAt: '2026-10-01' },
    { anilistId: 1, platform: 'netflix', dub: true, checkedAt: '2026-11-15' },
    { anilistId: 2, platform: 'unbekannt-xyz', dub: false, checkedAt: '2026-11-16' },
    { anilistId: 3, platform: 'primevideo', dub: false, nichtImBestand: true },
  ])
  rmSync(ziel)
}

// ---------- beleg-fremd-zugeordnet: ladeBesitz ----------
function pruefeLadeBesitz(): void {
  const leer = mkdtempSync(join(tmpdir(), 'lib-direkt-p-leer-'))
  const mitBelegen = mkdtempSync(join(tmpdir(), 'lib-direkt-p-belege-'))
  mkdirSync(join(leer, DATEN), { recursive: true })
  mkdirSync(join(mitBelegen, DATEN), { recursive: true })
  const leerer = ladeBesitz(leer)
  gleich('ladeBesitz: ohne Dateien → leere Listen, nichts verschoben, keine Gruppen, keine Notizseiten', [leerer.zugeordnet, leerer.belege, leerer.verschoben, [...leerer.gruppen], leerer.notizseiten], [[], [], 0, [], undefined])

  const a1 = 'https://www.amazon.de/dp/B0AAAAAAA1'
  const b2 = 'https://www.amazon.de/dp/B0BBBBBBB2'
  const c3 = 'https://www.amazon.de/dp/B0CCCCCCC3'
  writeFileSync(
    datei('prime-zugeordnet.json'),
    JSON.stringify({ [a1]: { titleId: 10, seite: null }, [b2]: { titleId: 20, seite: null }, [c3]: { titleId: 30, seite: null } }),
  )
  writeFileSync(datei('belege-entfernt.yaml'), ['- anilistId: 20', `  url: ${b2}`, '  grund: Fremdseite', "  entferntAm: '2026-12-01'", ''].join('\n'))
  writeFileSync(join(mitBelegen, DATEN, 'dub-confirmed.yaml'), ['- anilistId: 10', `  url: ${a1}`, '  platform: primevideo', '  dub: true', '- anilistId: 40', '  url: https://example.org/x', '  platform: netflix', '  dub: false', ''].join('\n'))
  const b = ladeBesitz(mitBelegen)
  gleich('ladeBesitz: Zuordnung ohne die gesperrte Seite (Kennung 20 + Adresse), in Dateireihenfolge', b.zugeordnet.map(([k, e]) => [k, e.titleId]), [[a1, 10], [c3, 30]])
  gleich('ladeBesitz: die Belege kommen aus der Datei der übergebenen Wurzel, roh', b.belege, [
    { anilistId: 10, url: a1, platform: 'primevideo', dub: true },
    { anilistId: 40, url: 'https://example.org/x', platform: 'netflix', dub: false },
  ])
  gleich('ladeBesitz: Zähler und Gruppen beginnen leer, ohne Titelliste keine Notizseiten', [b.verschoben, b.gruppen.size, b.notizseiten], [0, 0, undefined])

  writeFileSync(join(mitBelegen, DATEN, 'dub-confirmed.yaml'), '')
  gleich('ladeBesitz: leere Beleg-Datei → keine Belege', ladeBesitz(mitBelegen).belege, [])

  const titel = [{ id: 10, streams: [{ platform: 'primevideo', url: a1 }] }] as unknown as Parameters<typeof ladeBesitz>[1]
  const n = ladeBesitz(mitBelegen, titel).notizseiten
  gleich('ladeBesitz: mit Titelliste → Besitz der Prime-Seiten aus Titeln und Zuordnung (gesperrte Seite fehlt)', [n && [...n.besitzer].map(([k, v]) => [k, [...v]]), n && [...n.geteilt]], [
    [['B0AAAAAAA1', [10]], ['B0CCCCCCC3', [30]]],
    [],
  ])
  const nurZuordnung = ladeBesitz(mitBelegen, []).notizseiten
  gleich('ladeBesitz: eine leere Titelliste ist eine Titelliste → Besitz nur aus der Zuordnung', nurZuordnung && [...nurZuordnung.besitzer].map(([k, v]) => [k, [...v]]), [['B0AAAAAAA1', [10]], ['B0CCCCCCC3', [30]]])
  rmSync(datei('prime-zugeordnet.json'))
  rmSync(datei('belege-entfernt.yaml'))
  rmSync(leer, { recursive: true, force: true })
  rmSync(mitBelegen, { recursive: true, force: true })
}

// ---------- beleg-ohne-fundstelle: schreibeOhneFundstelle ----------
const MARKE: [number, number, number, number] = [0, 0.1, 1, 0.1]
const lesung = (am: string, extra: Partial<Lesung> = {}): Lesung => ({ am, hash: 'h', qs: 'ok', bild: 'k.webp', bildfassung: 3, ...extra })
const eintrag = (am: string, extra: Partial<Lesung> = {}) => ({ zuletzt: am, lesungen: [lesung(am, extra)] })
const gruppe = (id: number, name: string, extra: Partial<Gruppe> = {}): Gruppe => ({ id, suchen: [name], tage: [], ...extra })
const LISTE = 'daniel-zum-abarbeiten/listen/22-belege-ohne-fundstelle.md'
const meldungen = (): Record<string, unknown>[] => {
  const pfad = datei('meldungen-an-claude.jsonl')
  return existsSync(pfad) ? readFileSync(pfad, 'utf8').split('\n').filter(Boolean).map((z) => JSON.parse(z) as Record<string, unknown>) : []
}

function pruefeSchreibeOhneFundstelle(): void {
  const u = (z: string): string => `https://www.example.org/${z}`
  const [A, B, C, D, E, F, G, H, I, J, K, L] = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'].map(u) as [string, string, string, string, string, string, string, string, string, string, string, string]
  const KURZ = 'https://www.anisearch.de/article/216599'
  const SLUG = 'https://www.anisearch.de/article/216599,slug'
  const gedaechtnis: BelegGedaechtnis = {
    // `zuletzt` (letzter Lesetag) ist nicht der Tag der gültigen Lesung: die Zeile nennt `lesung.am`.
    [A]: { ...eintrag('2026-12-05'), zuletzt: '2026-12-09' },
    [B]: eintrag('2026-12-05', { markierung: MARKE }),
    [C]: eintrag('2026-12-04', { markierungen: { 7: MARKE } }),
    [D]: eintrag('2026-12-03'),
    [E]: eintrag('2026-12-02', { bildfassung: 2 }),
    [KURZ]: eintrag('2026-12-01'),
    [SLUG]: eintrag('2026-12-01'),
    // Die jüngste gültige Lesung zählt, nicht die erste; eine Wand-Lesung (qs wand, auch mit Bild) zählt nie.
    [F]: { zuletzt: '2026-12-02', lesungen: [lesung('2026-12-01'), lesung('2026-12-02', { markierung: MARKE })] },
    [G]: { zuletzt: '2026-12-02', lesungen: [lesung('2026-12-01', { markierung: MARKE }), lesung('2026-12-02', { qs: 'wand' })] },
    // Ohne Angabe der Bildfassung gilt die Fassung 1: zu alt.
    [H]: eintrag('2026-12-02', { bildfassung: undefined }),
    // Eine gültige Lesung ohne Bild zählt nicht: maßgeblich ist die jüngste mit Bild.
    [I]: { zuletzt: '2026-12-02', lesungen: [lesung('2026-12-01', { markierung: MARKE }), lesung('2026-12-02', { bild: undefined })] },
    [J]: eintrag('2026-12-02', { markierungen: { 14: MARKE }, ohneMarke: { 15: 'ausserhalb' } }),
    [K]: eintrag('2026-12-02', { markierungen: { 12: MARKE }, ohneMarke: { 13: 'nicht-gefunden' } }),
    [L]: eintrag('2026-12-02'),
  }
  const gruppen = new Map<string, Gruppe[]>([
    [A, [gruppe(5, 'Alpha')]],
    [B, [gruppe(6, 'Beta')]],
    [C, [gruppe(7, 'Eins'), gruppe(8, 'Zwei'), gruppe(9, 'Drei')]],
    [D, [gruppe(9, 'Abgelöst', { abgeloest: true })]],
    [E, [gruppe(10, 'Altbild')]],
    [KURZ, [gruppe(11, 'Gamma')]],
    [SLUG, [gruppe(11, 'Gamma')]],
    [F, [gruppe(17, 'Foxtrot')]],
    [G, [gruppe(18, 'Golf')]],
    [H, [gruppe(19, 'Hotel')]],
    [I, [gruppe(20, 'India')]],
    [J, [gruppe(14, 'Juliett'), gruppe(15, 'Kilo')]],
    [K, [gruppe(12, 'Lima'), gruppe(13, 'Mike')]],
    [L, [{ id: 16, suchen: [], tage: [] }]],
  ])
  schreibeOhneFundstelle(gedaechtnis, gruppen)
  const text = readFileSync(join(wurzel, LISTE), 'utf8')
  const teile = text.split('\n\n')
  gleich('schreibeOhneFundstelle: Überschrift mit der Zahl der Adressen', teile[0], '# Belege ohne Fundstelle (5)')
  pruefe('schreibeOhneFundstelle: danach der Kopftext der Liste', (teile[1] ?? '').startsWith('Je Adresse die Titel, für die die letzte Lesung keine Zeile mit Titel und Termin gefunden hat'), teile[1])
  gleich('schreibeOhneFundstelle: je Adresse eine Zeile in Gedächtnis-Reihenfolge (nur die Slug-Form der aniSearch-Adresse; mehrere Titel mit Komma; Titel ohne Namen mit Kennung); Marke, Grund „ausserhalb“, abgelöst, alte Bildfassung, Wand-Lesung und fehlende Gruppe fehlen', teile[2], [
    '- https://www.example.org/a (gelesen 2026-12-05) — Alpha (5)',
    '- https://www.example.org/c (gelesen 2026-12-04) — Zwei (8), Drei (9)',
    '- https://www.anisearch.de/article/216599,slug (gelesen 2026-12-01) — Gamma (11)',
    '- https://www.example.org/k (gelesen 2026-12-02) — Mike (13)',
    '- https://www.example.org/l (gelesen 2026-12-02) — 16 (16)',
    '',
  ].join('\n'))
  const erste = meldungen()
  gleich('schreibeOhneFundstelle: neue Liste mit Treffern → genau eine Meldung an Claude', erste.map((m) => [m.quelle, m.schwere, m.text, m.datei2]), [['beleg-lesen', 'hinweis', '5 Belege ohne Fundstelle — von Hand prüfen', LISTE]])

  schreibeOhneFundstelle(gedaechtnis, gruppen)
  gleich('schreibeOhneFundstelle: gleicher Inhalt noch einmal → keine zweite Meldung, Datei gleich', [meldungen().length, readFileSync(join(wurzel, LISTE), 'utf8') === text], [1, true])

  gedaechtnis[E] = eintrag('2026-12-02')
  schreibeOhneFundstelle(gedaechtnis, gruppen)
  gleich('schreibeOhneFundstelle: geänderte Liste → neue Meldung mit der neuen Zahl', meldungen().map((m) => m.text), ['5 Belege ohne Fundstelle — von Hand prüfen', '6 Belege ohne Fundstelle — von Hand prüfen'])

  schreibeOhneFundstelle({ [B]: gedaechtnis[B]! }, gruppen)
  const leer = readFileSync(join(wurzel, LISTE), 'utf8')
  gleich('schreibeOhneFundstelle: ohne Treffer → „Keine.“ und Überschrift mit 0', [leer.split('\n\n')[0], leer.endsWith('\n\nKeine.\n')], ['# Belege ohne Fundstelle (0)', true])
  gleich('schreibeOhneFundstelle: eine geänderte, aber leere Liste meldet nichts', meldungen().length, 2)
}

// ---------- beleg-lauf: leseUndMerke ----------
const HEUTE = '2026-12-05'
const SEITE = {} as unknown as Page
const INFO = 'Info-Seite'
const OK_BELEG = (): Beleg => ({ bild: Buffer.from('b'), text: Buffer.from('t'), markierung: MARKE })

interface Spur {
  gelesen: number
  bilder: number
  abgelegt: string[]
}
function leserMit(gelesen: Gelesen | (() => Gelesen), bild: Awaited<ReturnType<Leser['bild']>> | (() => Awaited<ReturnType<Leser['bild']>>), spur: Spur): Leser {
  return {
    lies: async () => (spur.gelesen++, typeof gelesen === 'function' ? gelesen() : gelesen),
    bild: (async () => (spur.bilder++, typeof bild === 'function' ? bild() : bild)) as Leser['bild'],
    ablegen: (async (schluessel: string, daten: Buffer, typ: string) => (spur.abgelegt.push(`${typ}|${daten.toString()}`), schluessel)) as Leser['ablegen'],
    info: async () => INFO,
  }
}
const neueSpur = (): Spur => ({ gelesen: 0, bilder: 0, abgelegt: [] })
const kontext = (gedaechtnis: BelegGedaechtnis, url: string, gruppen: Gruppe[] = [], heute = HEUTE): Lesekontext => ({
  gedaechtnis,
  heute,
  suchbegriffe: new Map([[url, ['Titel']]]),
  gruppen: new Map(gruppen.length ? [[url, gruppen]] : []),
  tage: new Map(),
})
const TEXT = (zeichen: string, n = 400, kopf = ''): string => kopf + zeichen.repeat(n - kopf.length)

async function pruefeLeseUndMerkeText(): Promise<void> {
  const url = 'https://www.example.org/news/a'
  const g1: BelegGedaechtnis = {}
  const s1 = neueSpur()
  const kurz = await leise(() => leseUndMerke(SEITE, url, kontext(g1, url), leserMit({ text: TEXT('a', 399) }, OK_BELEG(), s1)))
  gleich('leseUndMerke: 399 Zeichen sind kein Artikel → Fehler mit Länge und Seiteninfo', kurz.fehler, `kein Artikeltext (399 Zeichen, ${INFO})`)
  gleich('leseUndMerke: der Fehler lässt Gedächtnis und Bild unberührt', [g1, s1.bilder], [{}, 0])
  const ok = await leise(() => leseUndMerke(SEITE, url, kontext(g1, url), leserMit({ text: TEXT('a', 400), veroeffentlicht: '2026-10-01T08:00:00+02:00', aktualisiert: '22. Okt. 2026' }, OK_BELEG(), s1)))
  gleich('leseUndMerke: genau 400 Zeichen genügen, neuer Stand → true', [ok.fehler, ok.wert], [undefined, true])
  const l = g1[url]!.lesungen[0]!
  gleich('leseUndMerke: Lesung mit Tag, Hashfassung, Veröffentlicht (ISO) und Aktualisiert (Kopfzeilenform → ISO)', [l.am, l.hf, l.veroeffentlicht, l.aktualisiert, l.ausgabe, l.fremd], [HEUTE, 2, '2026-10-01', '2026-10-22', undefined, undefined])
  gleich('leseUndMerke: Wand-Prüfung, Fassungen und Fundstelle aus dem Bild übernommen', [l.qs, l.bildfassung, l.markenfassung, l.markierung], ['ok', 3, 2, [0, 0.1, 1, 0.1]])
  pruefe('leseUndMerke: Bild und Text unter einem Schlüssel je Host abgelegt', /^www\.example\.org\/[0-9a-f]{16}\/2026-12-05-[0-9a-f]{16}\.webp$/.test(l.bild ?? '') && /\.txt\.gz$/.test(l.text ?? ''), [l.bild, l.text])
  gleich('leseUndMerke: Bild als image/webp, Text als application/gzip abgelegt (Bild zuerst)', s1.abgelegt, ['image/webp|b', 'application/gzip|t'])
  gleich('leseUndMerke: ohne Kopfzeilen-Datum und ohne Anomalie keine Warnung', ok.zeilen, [])
  gleich('leseUndMerke: Gedächtnis führt den Tag als zuletzt', g1[url]!.zuletzt, HEUTE)
  // Gleicher Text einen Tag später: keine neue Lesung, nichts neu abgelegt.
  const gleichText = await leise(() => leseUndMerke(SEITE, url, kontext(g1, url, [], '2026-12-06'), leserMit({ text: TEXT('a', 400), veroeffentlicht: '2026-10-01T08:00:00+02:00', aktualisiert: '22. Okt. 2026' }, OK_BELEG(), s1)))
  gleich('leseUndMerke: gleicher Text, gleiche Daten → false, keine zweite Lesung, zuletzt rückt vor', [gleichText.wert, g1[url]!.lesungen.length, g1[url]!.zuletzt], [false, 1, '2026-12-06'])
  gleich('leseUndMerke: kein neues Bild und keine neue Ablage bei gleichem Text', [s1.bilder, s1.abgelegt.length], [1, 2])
  // Gleicher Text, neues Datum: neue Lesung, die auf das vorhandene Bild verweist.
  const neuesDatum = await leise(() => leseUndMerke(SEITE, url, kontext(g1, url, [], '2026-12-07'), leserMit({ text: TEXT('a', 400), veroeffentlicht: '2026-10-02', aktualisiert: '22. Okt. 2026' }, OK_BELEG(), s1)))
  const [e1, e2] = g1[url]!.lesungen as [Lesung, Lesung]
  gleich('leseUndMerke: gleicher Text, anderes Veröffentlichungsdatum → true, zweite Lesung, kein neues Bild', [neuesDatum.wert, g1[url]!.lesungen.length, s1.bilder], [true, 2, 1])
  gleich('leseUndMerke: die zweite Lesung übernimmt Bild, Text, Fundstelle und Bildfassung der ersten', [e2.bild, e2.text, e2.markierung, e2.bildfassung, e2.veroeffentlicht], [e1.bild, e1.text, [0, 0.1, 1, 0.1], 3, '2026-10-02'])
  // Ein Eintrag mit html und Marken-Angaben: alles wandert in die Lesung mit neuem Datum.
  e2.html = 'seite.html'
  e2.markenfassung = 2
  e2.ohneMarke = { 4: 'ausserhalb' }
  e2.markierungen = { 3: MARKE }
  await leise(() => leseUndMerke(SEITE, url, kontext(g1, url, [], '2026-12-08'), leserMit({ text: TEXT('a', 400), veroeffentlicht: '2026-10-03', aktualisiert: '22. Okt. 2026' }, OK_BELEG(), s1)))
  const e3 = g1[url]!.lesungen.at(-1)!
  gleich('leseUndMerke: html, Marken je Titel, Gründe und Markenfassung der letzten gültigen Lesung kommen mit', [e3.html, e3.markierungen, e3.ohneMarke, e3.markenfassung], ['seite.html', { 3: MARKE }, { 4: 'ausserhalb' }, 2])
  gleich('leseUndMerke: die Lesung mit neuem Datum übernimmt die Wand-Prüfung der Vorlage und bleibt beim nächsten Lesen im Gedächtnis', [g1[url]!.lesungen.map((l) => l.veroeffentlicht), e2.qs, e3.qs], [['2026-10-01', '2026-10-02', '2026-10-03'], 'ok', 'ok'])
  // Idempotenz: dieselbe Eingabe ein zweites Mal ändert nichts mehr (Zustand vorher == nachher).
  const vorher = JSON.stringify(g1[url]!.lesungen)
  const nochmal = await leise(() => leseUndMerke(SEITE, url, kontext(g1, url, [], '2026-12-09'), leserMit({ text: TEXT('a', 400), veroeffentlicht: '2026-10-03', aktualisiert: '22. Okt. 2026' }, OK_BELEG(), s1)))
  gleich('leseUndMerke: gleiche Eingabe zweimal hintereinander → zweite Ausgabe false und Lesungen unverändert', [nochmal.wert, JSON.stringify(g1[url]!.lesungen) === vorher, g1[url]!.lesungen.length], [false, true, 3])
}

async function pruefeLeseUndMerkeDaten(): Promise<void> {
  const url = 'https://www.example.org/news/b'
  const g: BelegGedaechtnis = {}
  const s = neueSpur()
  await leise(() => leseUndMerke(SEITE, url, kontext(g, url), leserMit({ text: TEXT('a'), veroeffentlicht: '2026-10-01', aktualisiert: '2026-10-01' }, OK_BELEG(), s)))
  const anders = await leise(() => leseUndMerke(SEITE, url, kontext(g, url, [], '2026-12-06'), leserMit({ text: TEXT('b'), veroeffentlicht: '2026-10-01', aktualisiert: '2026-10-01' }, OK_BELEG(), s)))
  gleich('leseUndMerke: neuer Text bei gleichen Daten → true, Lesung gekennzeichnet, Warnung „untersuchen“', [anders.wert, g[url]!.lesungen[1]!.aenderungOhneDatum, anders.zeilen.some((z) => z.includes('Text geändert, Daten gleich — untersuchen'))], [true, true, true])
  const mitDatum = await leise(() => leseUndMerke(SEITE, url, kontext(g, url, [], '2026-12-07'), leserMit({ text: TEXT('c'), veroeffentlicht: '2026-10-05', aktualisiert: '2026-10-05' }, OK_BELEG(), s)))
  gleich('leseUndMerke: neuer Text mit neuem Datum ist keine Anomalie', [mitDatum.wert, g[url]!.lesungen[2]!.aenderungOhneDatum], [true, undefined])

  // Nur ein Datum ändert sich (der Text immer): dann ist es keine Anomalie. Je Datum ein Fall, in dem nur dieses abweicht.
  const nurAkt = await leise(() => leseUndMerke(SEITE, url, kontext(g, url, [], '2026-12-08'), leserMit({ text: TEXT('d'), veroeffentlicht: '2026-10-05', aktualisiert: '2026-10-09' }, OK_BELEG(), s)))
  gleich('leseUndMerke: neuer Text, nur das Aktualisiert-Datum anders → keine Anomalie', [nurAkt.wert, g[url]!.lesungen.at(-1)!.aenderungOhneDatum], [true, undefined])
  const nurVer = await leise(() => leseUndMerke(SEITE, url, kontext(g, url, [], '2026-12-09'), leserMit({ text: TEXT('e'), veroeffentlicht: '2026-10-06', aktualisiert: '2026-10-09' }, OK_BELEG(), s)))
  gleich('leseUndMerke: neuer Text, nur das Veröffentlicht-Datum anders → keine Anomalie', [nurVer.wert, g[url]!.lesungen.at(-1)!.aenderungOhneDatum], [true, undefined])
  const alt = lesung('2026-11-01', { hash: 'alt-ohne-hf', hf: undefined, veroeffentlicht: '2026-10-01', aktualisiert: '2026-10-01', markierung: MARKE })
  const gAlt: BelegGedaechtnis = { [url]: { zuletzt: '2026-11-01', lesungen: [alt] } }
  const ohneHf = await leise(() => leseUndMerke(SEITE, url, kontext(gAlt, url), leserMit({ text: TEXT('a'), veroeffentlicht: '2026-10-01', aktualisiert: '2026-10-01' }, OK_BELEG(), neueSpur())))
  gleich('leseUndMerke: die frühere Lesung stammt aus einer anderen Hash-Fassung (hf fehlt) → Hashes nicht vergleichbar, keine Anomalie', [ohneHf.wert, gAlt[url]!.lesungen.at(-1)!.aenderungOhneDatum, ohneHf.zeilen], [true, undefined, []])
  const gOhneQs: BelegGedaechtnis = { [url]: { zuletzt: '2026-11-01', lesungen: [lesung('2026-11-01', { hash: 'ohne-pruefung', qs: undefined, hf: 2, veroeffentlicht: '2026-10-01', aktualisiert: '2026-10-01' })] } }
  const ohneQs = await leise(() => leseUndMerke(SEITE, url, kontext(gOhneQs, url), leserMit({ text: TEXT('a'), veroeffentlicht: '2026-10-01', aktualisiert: '2026-10-01' }, OK_BELEG(), neueSpur())))
  gleich('leseUndMerke: eine Lesung ohne Wand-Prüfung zählt nicht als Vergleich und wird ersetzt, nicht ergänzt', [ohneQs.wert, gOhneQs[url]!.lesungen.map((l) => l.am), gOhneQs[url]!.lesungen[0]!.aenderungOhneDatum], [true, [HEUTE], undefined])

  const crUrl = 'https://www.crunchyroll.com/de/news/x'
  const gc: BelegGedaechtnis = {}
  const kopf = '22. Juli 2026 um 19:20 Uhr '
  const abweichend = await leise(() => leseUndMerke(SEITE, crUrl, kontext(gc, crUrl), leserMit({ text: TEXT('a', 400, kopf), veroeffentlicht: '2026-07-21', aktualisiert: '2026-07-21' }, OK_BELEG(), neueSpur())))
  gleich('leseUndMerke: Kopfzeilen-Datum weicht von den Seitendaten ab → Lesung merkt es, Warnung „untersuchen“', [gc[crUrl]!.lesungen[0]!.datumsabweichung, abweichend.zeilen.some((z) => z.includes('Kopfzeile nennt 2026-07-22, Seitendaten 2026-07-21 — untersuchen'))], ['2026-07-22', true])
  const gc2: BelegGedaechtnis = {}
  await leise(() => leseUndMerke(SEITE, crUrl, kontext(gc2, crUrl), leserMit({ text: TEXT('a', 400, kopf), veroeffentlicht: '2026-07-21', aktualisiert: '2026-07-22' }, OK_BELEG(), neueSpur())))
  gleich('leseUndMerke: Kopfzeilen-Datum gleich dem Aktualisiert-Datum → keine Abweichung', gc2[crUrl]!.lesungen[0]!.datumsabweichung, undefined)
  const gc3: BelegGedaechtnis = {}
  const ohneSeitendaten = await leise(() => leseUndMerke(SEITE, crUrl, kontext(gc3, crUrl), leserMit({ text: TEXT('a', 400, kopf) }, OK_BELEG(), neueSpur())))
  gleich('leseUndMerke: Kopfzeilen-Datum ohne Seitendaten → nichts zu vergleichen, keine Warnung', [gc3[crUrl]!.lesungen[0]!.datumsabweichung, ohneSeitendaten.zeilen], [undefined, []])
  const gc4: BelegGedaechtnis = {}
  await leise(() => leseUndMerke(SEITE, crUrl, kontext(gc4, crUrl), leserMit({ text: TEXT('a', 400, kopf), veroeffentlicht: '22. Juli 2026', aktualisiert: '23. Juli 2026' }, OK_BELEG(), neueSpur())))
  const l4 = gc4[crUrl]!.lesungen[0]!
  gleich('leseUndMerke: Daten in Crunchyroll-Schreibweise („22. Juli 2026“) werden zu ISO, passend zur Kopfzeile', [l4.veroeffentlicht, l4.aktualisiert, l4.datumsabweichung], ['2026-07-22', '2026-07-23', undefined])
}

async function pruefeLeseUndMerkeFremd(): Promise<void> {
  const url = 'https://www.anisearch.de/article/777'
  const gruppen = [gruppe(1, 'Gods Games We Play')]
  const g: BelegGedaechtnis = {}
  const s = neueSpur()
  const passt = await leise(() => leseUndMerke(SEITE, url, kontext(g, url, gruppen), leserMit({ text: TEXT('x', 400, 'Gods Games We Play '), veroeffentlicht: '2026-10-01' }, OK_BELEG(), s)))
  const l = g[url]!.lesungen[0]!
  gleich('leseUndMerke: Produktseite mit dem Titel im Text → Erscheinungstag als ausgabe, kein Veröffentlicht-Datum, nicht fremd', [passt.wert, l.ausgabe, l.veroeffentlicht, l.aktualisiert, l.fremd], [true, '2026-10-01', undefined, undefined, undefined])
  const g2: BelegGedaechtnis = {}
  const fremd = await leise(() => leseUndMerke(SEITE, url, kontext(g2, url, gruppen), leserMit({ text: TEXT('y', 400, 'Ein ganz anderes Buch '), veroeffentlicht: '2026-10-01' }, OK_BELEG(), neueSpur())))
  const f = g2[url]!.lesungen[0]!
  gleich('leseUndMerke: Seite nennt den Titel nicht → Lesung fremd, Erscheinungstag verworfen, Warnung', [fremd.wert, f.fremd, f.ausgabe, fremd.zeilen.some((z) => z.includes('Seite nennt keinen Namen des Titels'))], [true, true, undefined, true])
  // Derselbe Text, der vorher passte, passt jetzt nicht mehr (andere Gruppen): die letzte Lesung wird als fremd gekennzeichnet.
  const verwirft = await leise(() => leseUndMerke(SEITE, url, kontext(g, url, [gruppe(2, 'Völlig anderer Titel')]), leserMit({ text: TEXT('x', 400, 'Gods Games We Play '), veroeffentlicht: '2026-10-01' }, OK_BELEG(), s)))
  gleich('leseUndMerke: gleicher Text, jetzt unpassend → true, die frühere Lesung ist fremd und hat keinen Tag mehr', [verwirft.wert, g[url]!.lesungen[0]!.fremd, g[url]!.lesungen[0]!.ausgabe], [true, true, undefined])
  const nochmal = await leise(() => leseUndMerke(SEITE, url, kontext(g2, url, gruppen), leserMit({ text: TEXT('y', 400, 'Ein ganz anderes Buch '), veroeffentlicht: '2026-10-01' }, OK_BELEG(), neueSpur())))
  gleich('leseUndMerke: eine schon als fremd gekennzeichnete Lesung, gleicher Text → false (nichts Neues)', [nochmal.wert, g2[url]!.lesungen.length], [false, 1])

  // Ein anderer Text, der nicht passt, lässt die letzte, passende Lesung unberührt.
  const g3: BelegGedaechtnis = {}
  await leise(() => leseUndMerke(SEITE, url, kontext(g3, url, gruppen), leserMit({ text: TEXT('x', 400, 'Gods Games We Play '), veroeffentlicht: '2026-10-01' }, OK_BELEG(), neueSpur())))
  await leise(() => leseUndMerke(SEITE, url, kontext(g3, url, gruppen, '2026-12-06'), leserMit({ text: TEXT('z', 400, 'Ein anderes Buch '), veroeffentlicht: '2026-10-01' }, OK_BELEG(), neueSpur())))
  gleich('leseUndMerke: anderer, unpassender Text → die frühere, passende Lesung bleibt unberührt', [g3[url]!.lesungen.map((x) => x.fremd), g3[url]!.lesungen[0]!.ausgabe], [[undefined, true], '2026-10-01'])

  // Erscheinungstag der Produktseite: Crunchyroll-Schreibweise → ISO; ändert er sich allein, ist das keine Anomalie, bleibt er gleich bei neuem Text, schon.
  const g4: BelegGedaechtnis = {}
  const text = (z: string) => TEXT(z, 400, 'Gods Games We Play ')
  await leise(() => leseUndMerke(SEITE, url, kontext(g4, url, gruppen), leserMit({ text: text('a'), veroeffentlicht: '15. Sept. 2026' }, OK_BELEG(), neueSpur())))
  const [a1] = g4[url]!.lesungen
  gleich('leseUndMerke: Erscheinungstag in Crunchyroll-Schreibweise → ISO', a1!.ausgabe, '2026-09-15')
  await leise(() => leseUndMerke(SEITE, url, kontext(g4, url, gruppen, '2026-12-06'), leserMit({ text: text('b'), veroeffentlicht: '2026-10-05' }, OK_BELEG(), neueSpur())))
  gleich('leseUndMerke: neuer Text, anderer Erscheinungstag → keine Anomalie', g4[url]!.lesungen.at(-1)!.aenderungOhneDatum, undefined)
  const gleichTag = await leise(() => leseUndMerke(SEITE, url, kontext(g4, url, gruppen, '2026-12-07'), leserMit({ text: text('c'), veroeffentlicht: '2026-10-05' }, OK_BELEG(), neueSpur())))
  gleich('leseUndMerke: neuer Text, gleicher Erscheinungstag → Anomalie gemeldet', [g4[url]!.lesungen.at(-1)!.aenderungOhneDatum, gleichTag.zeilen.some((z) => z.includes('Text geändert, Daten gleich — untersuchen'))], [true, true])
}

async function pruefeLeseUndMerkeBild(): Promise<void> {
  const url = 'https://www.example.org/news/c'
  const alt = (): BelegGedaechtnis => ({ [url]: { zuletzt: '2026-12-01', lesungen: [lesung('2026-12-01', { hash: 'alt', markierung: MARKE })] } })
  const g1 = alt()
  const wand = await leise(() => leseUndMerke(SEITE, url, kontext(g1, url), leserMit({ text: TEXT('a') }, 'wand', neueSpur())))
  gleich('leseUndMerke: Zustimmungswand → Fehler, die frühere Lesung verliert ihr Bild und trägt qs wand', [wand.fehler, g1[url]!.lesungen[0]!.bild, g1[url]!.lesungen[0]!.markierung, g1[url]!.lesungen[0]!.qs], ['Zustimmungswand bleibt im Bild — kein Beleg', undefined, undefined, 'wand'])
  const g2 = alt()
  const einfarbig = await leise(() => leseUndMerke(SEITE, url, kontext(g2, url), leserMit({ text: TEXT('a') }, 'leer', neueSpur())))
  gleich('leseUndMerke: einfarbige Aufnahme → Fehler mit Seiteninfo, frühere Lesung bleibt unberührt', [einfarbig.fehler, g2[url]!.lesungen[0]!.qs, g2[url]!.lesungen[0]!.bild], [`Aufnahme einfarbig — kein Beleg (${INFO})`, 'ok', 'k.webp'])

  const sammel = [gruppe(1, 'Eins'), gruppe(2, 'Zwei')]
  const luecke = await leise(() => leseUndMerke(SEITE, url, kontext({}, url, sammel), leserMit({ text: TEXT('a') }, undefined, neueSpur())))
  gleich('leseUndMerke: kein Ausschnitt bei einem Sammelartikel → Fehler, Marken je Titel fehlen', luecke.fehler, `kein Ausschnitt — Marken je Titel fehlen (${INFO})`)
  const g3: BelegGedaechtnis = {}
  const einzel = await leise(() => leseUndMerke(SEITE, url, kontext(g3, url, [gruppe(1, 'Eins')]), leserMit({ text: TEXT('a') }, undefined, neueSpur())))
  gleich('leseUndMerke: kein Ausschnitt bei einem einzelnen Titel ist keine Lücke → true, Lesung ohne Bild', [einzel.fehler, einzel.wert, g3[url]!.lesungen[0]!.bild], [undefined, true, undefined])
  const g4: BelegGedaechtnis = {}
  const mitMarken = await leise(() => leseUndMerke(SEITE, url, kontext(g4, url, sammel), leserMit({ text: TEXT('a') }, { ...OK_BELEG(), markierungen: { 1: MARKE }, ohneMarke: { 2: 'ausserhalb' } }, neueSpur())))
  const l = g4[url]?.lesungen[0]
  gleich('leseUndMerke: Sammelartikel mit Marke und Grund je Titel → true, beide Angaben in der Lesung', [mitMarken.fehler, mitMarken.wert, l?.markierungen, l?.ohneMarke], [undefined, true, { 1: MARKE }, { 2: 'ausserhalb' }])
}

async function pruefeLeseUndMerkeNachholen(): Promise<void> {
  const url = 'https://www.example.org/news/d'
  const einzeln = [gruppe(1, 'Eins')]
  // Erste Lesung mit Bild, aber ohne Fundstelle; am nächsten Tag, mit neuem Datum, wird das Bild neu gemacht: es gehört zur ersten Lesung (Tag und Schlüssel), die neue trägt es mit.
  const g: BelegGedaechtnis = {}
  await leise(() => leseUndMerke(SEITE, url, kontext(g, url, einzeln), leserMit({ text: TEXT('a'), veroeffentlicht: '2026-10-01' }, { bild: Buffer.from('b'), text: Buffer.from('t') }, neueSpur())))
  gleich('leseUndMerke: erste Lesung mit Bild ohne Fundstelle', [g[url]!.lesungen[0]!.qs, g[url]!.lesungen[0]!.markierung], ['ok', undefined])
  const spur = neueSpur()
  const beleg = { ...OK_BELEG(), markierungen: { 1: MARKE }, ohneMarke: { 2: 'ausserhalb' as const } }
  const nachgeholt = await leise(() => leseUndMerke(SEITE, url, kontext(g, url, einzeln, '2026-12-06'), leserMit({ text: TEXT('a'), veroeffentlicht: '2026-10-02' }, beleg, spur)))
  const [erste, zweite] = g[url]!.lesungen as [Lesung, Lesung]
  gleich('leseUndMerke: Bild nachgeholt → true, Schlüssel mit dem Tag der ersten Lesung, ein Bild', [nachgeholt.wert, /^www\.example\.org\/[0-9a-f]{16}\/2026-12-05-[0-9a-f]{16}\.webp$/.test(erste.bild ?? ''), spur.bilder], [true, true, 1])
  gleich('leseUndMerke: die erste Lesung bekommt Wand-Prüfung, Fassungen und Marken', [erste.qs, erste.bildfassung, erste.markenfassung, erste.markierung, erste.markierungen, erste.ohneMarke], ['ok', 3, 2, [0, 0.1, 1, 0.1], { 1: MARKE }, { 2: 'ausserhalb' }])
  gleich('leseUndMerke: die neue Lesung trägt dieselben Marken und Fassungen', [zweite.markenfassung, zweite.markierung, zweite.markierungen, zweite.ohneMarke, zweite.bild], [2, [0, 0.1, 1, 0.1], { 1: MARKE }, { 2: 'ausserhalb' }, erste.bild])
  // Ältere Markenfassung an der letzten gültigen Lesung, wieder ohne Fundstelle: die neue Aufnahme hebt Ziel und neue Lesung auf Fassung 2.
  zweite.markenfassung = 1
  delete zweite.markierung
  await leise(() => leseUndMerke(SEITE, url, kontext(g, url, einzeln, '2026-12-07'), leserMit({ text: TEXT('a'), veroeffentlicht: '2026-10-03' }, beleg, neueSpur())))
  gleich('leseUndMerke: neue Aufnahme setzt die Markenfassung 2 an der gültigen und an der neuen Lesung', [zweite.markenfassung, g[url]!.lesungen.at(-1)!.markenfassung, g[url]!.lesungen.at(-1)!.veroeffentlicht], [2, 2, '2026-10-03'])

  // Lesungen ohne Wand-Prüfung im Gedächtnis (Altbestand) fallen beim Lesen heraus; nur die qs-ok-Lesung bleibt neben der neuen.
  const gAlt: BelegGedaechtnis = {
    [url]: { zuletzt: '2026-11-01', lesungen: [lesung('2026-10-01', { hash: 'a1', qs: undefined }), lesung('2026-11-01', { hash: 'a2', markierung: MARKE })] },
  }
  await leise(() => leseUndMerke(SEITE, url, kontext(gAlt, url), leserMit({ text: TEXT('q') }, OK_BELEG(), neueSpur())))
  gleich('leseUndMerke: Altbestand ohne Wand-Prüfung wird nicht fortgeschrieben', gAlt[url]!.lesungen.map((x) => x.am + ':' + x.hash.length), ['2026-11-01:2', `${HEUTE}:16`])

  // Name im Seitentext, aber keine Marke: Warnung (Lesefehler untersuchen).
  const gN: BelegGedaechtnis = {}
  const nameImText = await leise(() => leseUndMerke(SEITE, url, kontext(gN, url, [gruppe(1, 'Alpha Beta')]), leserMit({ text: TEXT('x', 400, 'Alpha Beta kommt ') }, { ...OK_BELEG(), ohneMarke: { 1: 'nicht-gefunden' } }, neueSpur())))
  gleich('leseUndMerke: Titel im Text ohne Marke → Warnung mit Adresse und Kennung', nameImText.zeilen.filter((z) => z.includes('stehen im Seitentext')).map((z) => z.replace('[pipeline] ⚠  ', '')), [`Beleg ${url}: 1 Titel stehen im Seitentext, haben aber keine Marke (1) — Lesefehler untersuchen`])
  const gM: BelegGedaechtnis = {}
  const mitMarke = await leise(() => leseUndMerke(SEITE, url, kontext(gM, url, [gruppe(1, 'Alpha Beta')]), leserMit({ text: TEXT('x', 400, 'Alpha Beta kommt ') }, OK_BELEG(), neueSpur())))
  gleich('leseUndMerke: Titel im Text mit Marke → keine Warnung', mitMarke.zeilen, [])
}

try {
  pruefeVerneintSynchro()
  pruefeAbgeloest()
  pruefeKalenderZeilen()
  pruefeNeinSchluessel()
  pruefeIsoTag()
  await pruefeSeiteninfo()
  pruefeRoheHandbelege()
  pruefeLadeBesitz()
  pruefeSchreibeOhneFundstelle()
  await pruefeLeseUndMerkeText()
  await pruefeLeseUndMerkeDaten()
  await pruefeLeseUndMerkeFremd()
  await pruefeLeseUndMerkeBild()
  await pruefeLeseUndMerkeNachholen()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-direkt-p: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-p: alle Prüfungen bestanden')
