/**
 * Zusicherung (25.12.2026, Sekiro: No Defeat, AniList 197620 an der Filmseite 20850): Hängt ein Titel an der falschen aniSearch-Seite und passt eine andere, meldet der Bau
 * ihn (`bau/seiten-verdacht.ts`), neue Fälle auch im Posteingang, und bricht nie ab. Eine bloße Abweichung (andere Zählung) bleibt still.
 * Erfundene Titel und Seiten ab 900000; der Bauteil läuft gegen eine Wegwerf-Wurzel (`AK_ROOT`).
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-anisearch-seiten-verdacht.ts`
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { SeitenVerdacht, VerdachtQuellen } from './bau/seiten-verdacht.ts'
import type { WerkEintrag, WerkTitel } from './bau/werk-doppelt.ts'
import { unbedingteAufrufe } from './lib/unbedingte-aufrufe.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'ak-seiten-verdacht-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
/* Ohne „data/“-Literal: `check-workflows` hielte sie für Schreibziele der Pipeline. */
const pfad = (name: string): string => join(wurzel, 'data', name)
const schreibe = (name: string, inhalt: unknown): void => writeFileSync(pfad(name), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
schreibe('kino-ankuendigungen.yaml', '[]\n') // `grundlagen.ts` liest sie beim Laden

const e = (felder: Partial<WerkEintrag>): WerkEintrag => ({ t: 'Ohne Namen', ty: 'TV-Serie', dub: '-', ...felder })
const t = (id: number, felder: Partial<WerkTitel>): WerkTitel => ({ id, format: 'TV', ...felder })

/* Der Anlassfall: Serie an der Filmseite; Nachbarseiten gleichen Namens, nur die mittlere passt. */
const SERIE = t(900001, { titleRomaji: 'ALPHA PROBE', titleEn: 'Alpha: Probe', episodes: 8, jpYear: 2027, malId: 800001, anisearchId: 910001 })
const ALPHA = {
  910001: e({ t: 'Alpha Probe', ty: 'Film', f: 1, y: 2026, mal: 800002 }),
  910010: e({ t: 'Alpha Probe (2020)', f: 8, y: 2020 }),
  910002: e({ t: 'Alpha Probe (2027)', f: 8, y: 2027 }),
  910011: e({ t: 'Alpha Probe', f: 24, y: 2027 }),
}
const leer: VerdachtQuellen = { eintraege: {}, malZuSeite: {}, ausAbruf: () => undefined, hand: new Map() }

try {
  const { findeSeitenVerdacht, verdachtText, widersprueche } = await import('./bau/seiten-verdacht.ts')
  const kurz = (l: SeitenVerdacht[]): string => l.map((v) => `${v.titel}:${v.seite}>${v.passt}:${v.grund}:${v.weicht.join('+')}`).join(' ')
  const finde = (titel: WerkTitel[], q: Partial<VerdachtQuellen>): string => kurz(findeSeitenVerdacht(titel, { ...leer, ...q }))

  console.log('\nWidersprüche zwischen Titel und Seite:')
  const s = { namen: [], format: 'TV', folgen: 8, jahr: 2027, mal: 800001 }
  pruefe('alles gleich: keiner', widersprueche(SERIE, s).length === 0, widersprueche(SERIE, s))
  pruefe('ONA und TV_SHORT gelten als TV-Serie', widersprueche({ ...SERIE, format: 'ONA' }, s).length === 0 && widersprueche({ ...SERIE, format: 'TV_SHORT' }, s).length === 0)
  pruefe('Format, Folgen, MAL einzeln', [{ ...s, format: 'MOVIE' }, { ...s, folgen: 9 }, { ...s, mal: 800009 }].map((x) => widersprueche(SERIE, x).join()).join('|') === 'Format|Folgen|MAL')
  pruefe('ein Jahr Abstand ist Festival gegen Start, zwei sind ein Widerspruch', widersprueche(SERIE, { ...s, jahr: 2026 }).length === 0 && widersprueche(SERIE, { ...s, jahr: 2025 }).join() === 'Jahr' && widersprueche(SERIE, { ...s, jahr: 2029 }).join() === 'Jahr')
  pruefe('was eine Seite oder der Titel nicht nennt, widerspricht nicht', widersprueche(SERIE, { namen: [] }).length === 0 && widersprueche({ id: 900001, format: 'TV' }, s).length === 0)

  console.log('\nEine andere Seite passt:')
  pruefe('gleicher Name, eigene Seite weicht in drei Merkmalen ab: gemeldet mit der passenden Seite', finde([SERIE], { eintraege: ALPHA }) === '900001:910001>910002:name:Format+Folgen+MAL', finde([SERIE], { eintraege: ALPHA }))
  pruefe('ohne passende Seite bleibt die Abweichung still (andere Zählung)', finde([SERIE], { eintraege: { 910001: ALPHA[910001], 910010: ALPHA[910010], 910011: ALPHA[910011] } }) === '')
  const nurFormat = { 910001: e({ t: 'Alpha Probe', ty: 'Bonus', f: 8, y: 2027, mal: 800001 }), 910002: ALPHA[910002] }
  pruefe('gleicher Name, nur ein Merkmal weicht ab: still', finde([SERIE], { eintraege: nurFormat }) === '')
  const zwei = { 910001: e({ t: 'Alpha Probe', ty: 'Bonus', f: 7, y: 2027, mal: 800001 }), 910002: ALPHA[910002] }
  pruefe('gleicher Name, genau zwei Merkmale: gemeldet', finde([SERIE], { eintraege: zwei }) === '900001:910001>910002:name:Format+Folgen', finde([SERIE], { eintraege: zwei }))
  pruefe('anderer Name: still', finde([{ ...SERIE, titleRomaji: 'Beta', titleEn: undefined }], { eintraege: ALPHA }) === '')
  pruefe('von Hand gebunden gilt als nachgesehen', finde([SERIE], { eintraege: ALPHA, hand: new Map([['900001', 910001]]) }) === '')
  pruefe('ohne Seite, eigene aniSearch-Zeile und Cartoon: nichts zu prüfen', finde([{ ...SERIE, anisearchId: undefined }, { ...SERIE, id: 10_910_001 }, { ...SERIE, id: -5 }], { eintraege: ALPHA }) === '')

  console.log('\naniSearchs eigene MAL-Zuordnung nennt eine andere Seite:')
  const ova = t(900003, { titleRomaji: 'Gamma Kiste', format: 'OVA', episodes: 1, jpYear: 1985, malId: 800003, anisearchId: 910003 })
  const gamma = { 910004: e({ t: 'Gamma Kiste', ty: 'OVA', f: 1, y: 1985 }) }
  const film = (seite: number) => (seite === 910003 ? { namen: [], format: 'MOVIE', folgen: 1, jahr: 1985 } : undefined)
  const malZuSeite = { 800003: 910004, 800004: 910003 }
  pruefe('Brücke MAL → andere Seite, die eigene kennt nur der Abruf; ihre MAL kommt aus der Brücke', finde([ova], { eintraege: gamma, malZuSeite, ausAbruf: film }) === '900003:910003>910004:mal:Format+MAL', finde([ova], { eintraege: gamma, malZuSeite, ausAbruf: film }))
  pruefe('ein Widerspruch genügt hier (OVA gegen Zugabe, die Seite führt die MAL im Eintrag)', finde([ova], { eintraege: { 910003: e({ ty: 'Bonus', f: 1, y: 1985 }), 910005: e({ ty: 'OVA', f: 1, y: 1985, mal: 800003 }) } }) === '900003:910003>910005:mal:Format')
  pruefe('ist die eigene Seite selbst die passende, still', finde([ova], { eintraege: { 910003: e({ t: 'Gamma Kiste', ty: 'OVA', f: 1, y: 1985, mal: 800003 }) }, malZuSeite: { 800003: 910003 } }) === '')
  pruefe('widerspricht die eigene Seite in nichts, bleibt sie (zwei Seiten zum selben Werk)', finde([ova], { eintraege: { 910003: e({ ty: 'OVA', f: 1, y: 1985, mal: 800003 }), 910005: e({ ty: 'OVA', f: 1, y: 1985, mal: 800003 }) } }) === '')
  pruefe('widerspricht die andere Seite selbst, still (Film unter der MAL der Webserie)', finde([ova], { eintraege: { 910004: e({ ty: 'Film', f: 1, y: 2025 }) }, malZuSeite, ausAbruf: film }) === '')
  pruefe('kennt niemand die andere Seite, still', finde([ova], { malZuSeite, ausAbruf: film }) === '')
  pruefe('kennt niemand die eigene Seite, still', finde([ova], { eintraege: gamma, malZuSeite: { 800003: 910004 } }) === '')

  console.log('\nDie Seite gehört einem anderen Titel:')
  const kurzserie = t(900007, { titleRomaji: 'Delta Opa (TV)', format: 'TV_SHORT', episodes: 10, jpYear: 2012, jpStart: '2012-10-20', malId: 800007, anisearchId: 910007 })
  const besitzer = t(900008, { titleRomaji: 'Delta Opa', format: 'OVA', episodes: 1, jpYear: 2012, jpStart: '2012-07-27', malId: 800008 })
  const fremder = t(900009, { titleRomaji: 'Epsilon', format: 'OVA', malId: 800010, jpStart: '2012-07-27' })
  const delta = { 910007: e({ t: 'Delta Opa Ja', ty: 'OVA', f: 17, y: 2012, von: '2012-07-27', mal: 800008 }) }
  const alleDrei = [fremder, kurzserie, besitzer]
  pruefe('gleiche MAL und gleicher Starttag wie ein Titel ohne Seite: gemeldet mit diesem Titel', finde(alleDrei, { eintraege: delta }) === '900007:910007>900008:fremde-mal:Format+Folgen+MAL', finde(alleDrei, { eintraege: delta }))
  pruefe('startet der andere an einem anderen Tag, still', finde([fremder, kurzserie, { ...besitzer, jpStart: '2012-07-28' }], { eintraege: delta }) === '')
  pruefe('startet dieser Titel am selben Tag wie die Seite, still', finde([fremder, { ...kurzserie, jpStart: '2012-07-27' }, besitzer], { eintraege: delta }) === '')
  pruefe('hat der andere schon eine Seite, still', finde([fremder, kurzserie, { ...besitzer, anisearchId: 910099 }], { eintraege: delta }) === '')
  pruefe('nur die MAL weicht ab, still', finde([fremder, { ...kurzserie, format: 'OVA', episodes: 17 }, besitzer], { eintraege: delta }) === '')

  console.log('\nTexte und Reihenfolge:')
  const alle = findeSeitenVerdacht([...alleDrei, ova, SERIE], { ...leer, eintraege: { ...ALPHA, ...gamma, ...delta }, malZuSeite, ausAbruf: film })
  pruefe('nach Titel geordnet, je Titel einer', alle.map((v) => v.titel).join() === '900001,900003,900007', alle)
  const texte = alle.map(verdachtText)
  pruefe('Name: nennt Titel, Seite, Merkmale und die passende Seite', texte[0] === 'Titel 900001 („ALPHA PROBE“) trägt aniSearch-Seite 910001, sie widerspricht in Format, Folgen, MAL; Seite 910002 passt (gleicher Name): nachsehen und in data/anisearch-ids-hand.yaml binden', texte[0])
  pruefe('MAL: nennt den Grund', texte[1]!.includes('Seite 910004 passt (gleiche MAL-Kennung)'), texte[1])
  pruefe('fremde MAL: nennt den Besitzer und beide Dateien', texte[2]!.includes('MAL-Kennung von Titel 900008') && texte[2]!.includes('anisearch-mal-verworfen.json'), texte[2])

  console.log('\nIm Bau:')
  schreibe('anisearch-eintraege.json', ALPHA)
  schreibe('anisearch-mal.json', malZuSeite)
  schreibe('anisearch-ids-hand.yaml', '900999: 910999\n')
  const { meldeSeitenVerdacht, VERDACHT_LISTE } = await import('./bau/seiten-verdacht-bau.ts')
  const abruf = { 900002: { anisearchId: 910003, info: { format: 'Film', episodes: 3 } }, 900003: { anisearchId: 910003, info: { format: 'Film', episodes: 1, season: 'Frühling 1985' } }, 900004: { anisearchId: 910003 }, 900005: { anisearchId: 910004, info: { format: 'OVA', episodes: 1, season: 'Frühling 1985' } } } as never
  const warnungen: string[] = []
  const lauf = (titel: WerkTitel[]): SeitenVerdacht[] => {
    const echt = console.warn
    console.warn = (...a: unknown[]) => void warnungen.push(a.join(' '))
    try {
      return meldeSeitenVerdacht(titel, abruf)
    } finally {
      console.warn = echt
    }
  }
  const liste = (): { anzahl: number; faelle: SeitenVerdacht[] } => JSON.parse(readFileSync(join(wurzel, VERDACHT_LISTE), 'utf8')) as never
  const post = (): string[] => (existsSync(pfad('meldungen-an-claude.jsonl')) ? readFileSync(pfad('meldungen-an-claude.jsonl'), 'utf8').trim().split('\n') : [])
  const erster = lauf([SERIE])
  pruefe('neuer Fall: gemeldet, in der Liste, im Protokoll und einmal im Posteingang', kurz(erster) === '900001:910001>910002:name:Format+Folgen+MAL' && liste().anzahl === 1 && liste().faelle[0]!.titel === 900001 && warnungen.length === 1 && post().length === 1 && post()[0]!.includes('Titel 900001'), { erster, warnungen, post: post() })
  lauf([SERIE])
  pruefe('derselbe Fall am nächsten Tag: weiter im Protokoll, kein zweites Mal im Posteingang', warnungen.length === 2 && post().length === 1, { warnungen, post: post() })
  lauf([SERIE, ova])
  pruefe('kommt ein Fall dazu, nennt der Posteingang nur ihn; die Seite kommt aus dem Abruf', post().length === 2 && post()[1]!.includes('Titel 900003') && !post()[1]!.includes('Titel 900001') && liste().anzahl === 2 && liste().faelle[1]!.weicht.join() === 'Format,MAL', { post: post(), liste: liste() })
  lauf([])
  pruefe('ist alles bereinigt, steht die Liste auf null', liste().anzahl === 0 && liste().faelle.length === 0 && post().length === 2, liste())

  console.log('\nVerdrahtung:')
  const zusatz = unbedingteAufrufe(readFileSync(new URL('./bau/13-4-zusatzdateien.ts', import.meta.url), 'utf8'), 'schreibeZusatzdateien')
  const aufruf = zusatz.find((a) => a.name === 'meldeSeitenVerdacht')
  pruefe('der Bau prüft beide Listen, nachdem ohne-synchro.json geschrieben ist', aufruf?.args.join('|') === '[...slim, ...ausKatalog]|anisearch' && aufruf.stelle > (zusatz.find((a) => a.name === 'schreibeOhneSynchro')?.stelle ?? Infinity), aufruf)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(verletzt ? `\nVERSTÖSSE: ${verletzt}` : '\nVERSTÖSSE: 0')
process.exit(verletzt ? 1 : 0)
