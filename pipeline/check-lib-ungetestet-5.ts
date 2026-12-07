/**
 * Direkte Tests für die bisher unberührten Exporte aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil 5):
 * `ladeWiedervorlageSeit`, `rueckeDatumVor` (beleg-datum-vorruecken), `verschiebeFremdeNotizseite` (beleg-notizseite-zurueck),
 * `ladeLaufzeitHand` (laufzeit-hand), `wertungNochOhneStart` (maengel-wertung), `herkunftFremderTitel` (herkunft-fremder-titel),
 * `eineZeile` (og-text), `markeSvg` (og-marke), `lockup` (og-lockup), `zeichneStandard` (og-standard-bild).
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling); je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz, kein `public/data`: Dateien liegen in einer Wegwerf-Wurzel (`AK_ROOT`), die Schriften-Ablage der Vorschaubilder ebenfalls.
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import type { Release, Title } from '../shared/types.ts'
import type { Kontext } from './lib/maengel-regeln.ts'
import type { Besitz as FremdBesitz, BelegBlock } from './lib/beleg-fremd-zugeordnet.ts'
import type { OhneZuordnung } from './lib/meldungen-liste.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })
const wirft = (f: () => unknown): string | undefined => {
  try {
    f()
    return undefined
  } catch (e) {
    return String((e as Error).message)
  }
}

const wurzel = mkdtempSync(join(tmpdir(), 'lib-ungetestet-5-'))
mkdirSync(join(wurzel, 'data'), { recursive: true })
symlinkSync(resolve(dirname(fileURLToPath(import.meta.url)), '..', 'node_modules'), join(wurzel, 'node_modules'))
process.env.AK_ROOT = wurzel
process.env.AK_NOTIZSEITE_ALTFAELLE = '[]'
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { rueckeDatumVor, ladeWiedervorlageSeit } = await import('./lib/beleg-datum-vorruecken.ts')
const { verschiebeFremdeNotizseite } = await import('./lib/beleg-notizseite-zurueck.ts')
const { wertungNochOhneStart } = await import('./lib/maengel-wertung.ts')
const { herkunftFremderTitel } = await import('./lib/herkunft-fremder-titel.ts')

// ---------- beleg-datum-vorruecken: rueckeDatumVor ----------
const blockZeilen = (id: number, plattform: string, dub: boolean, tag: string): string[] => [
  `- anilistId: ${id}`,
  `  platform: ${plattform}`,
  `  dub: ${dub}`,
  `  checkedAt: '${tag}'`,
]
const SEIT = (paare: Record<string, string>) => new Map(Object.entries(paare))

function pruefeVorruecken(): void {
  const alt = ['# Kopf', ...blockZeilen(1, 'primevideo', true, '2026-11-01'), '# Zwischenzeile', ...blockZeilen(2, 'netflix', true, '2026-11-01'), ''].join('\n')
  const neu1 = blockZeilen(1, 'primevideo', true, '2026-12-05')
  const faellig = SEIT({ '1|primevideo': '2026-11-20' })
  const vorgerueckt = alt.replace("checkedAt: '2026-11-01'", "checkedAt: '2026-12-05'")
  gleich('rueckeDatumVor: Wiederholung schließt die Wiedervorlage, nur der Block des Titels rückt vor', rueckeDatumVor(alt, neu1, faellig), { text: vorgerueckt, vorgerueckt: 1 })
  gleich('rueckeDatumVor: Titel ohne Wiedervorlage rückt nicht vor', rueckeDatumVor(alt, blockZeilen(2, 'netflix', true, '2026-12-05'), faellig), { text: alt, vorgerueckt: 0 })
  gleich('rueckeDatumVor: keine Wiedervorlage offen', rueckeDatumVor(alt, neu1, new Map()), { text: alt, vorgerueckt: 0 })
  gleich('rueckeDatumVor: Meldung ohne Blöcke', rueckeDatumVor(alt, [], faellig), { text: alt, vorgerueckt: 0 })
  gleich('rueckeDatumVor: anderes Urteil ist keine Wiederholung', rueckeDatumVor(alt, blockZeilen(1, 'primevideo', false, '2026-12-05'), faellig), { text: alt, vorgerueckt: 0 })
  gleich('rueckeDatumVor: Beleg nach dem Wiedervorlage-Tag schließt schon selbst', rueckeDatumVor(alt, neu1, SEIT({ '1|primevideo': '2026-11-01' })), { text: alt, vorgerueckt: 0 })
  gleich('rueckeDatumVor: Beleg vor dem Tag der Wiedervorlage rückt vor', rueckeDatumVor(alt, neu1, SEIT({ '1|primevideo': '2026-11-02' })).vorgerueckt, 1)
  gleich('rueckeDatumVor: neues Datum genau am Wiedervorlage-Tag reicht', rueckeDatumVor(alt, blockZeilen(1, 'primevideo', true, '2026-11-20'), faellig).vorgerueckt, 1)
  gleich('rueckeDatumVor: neues Datum einen Tag davor reicht nicht', rueckeDatumVor(alt, blockZeilen(1, 'primevideo', true, '2026-11-19'), faellig), { text: alt, vorgerueckt: 0 })
  gleich('rueckeDatumVor: gleiches Datum wie vorhanden ändert nichts', rueckeDatumVor(alt, blockZeilen(1, 'primevideo', true, '2026-11-01'), faellig), { text: alt, vorgerueckt: 0 })
  gleich('rueckeDatumVor: Uhrzeit im neuen Datum zählt als Tag', rueckeDatumVor(alt, [...neu1.slice(0, 3), "  checkedAt: '2026-12-05T10:00:00Z'"], faellig).text, vorgerueckt)
  // Zwei Belege desselben Titels und Anbieters: nur der jüngste rückt vor.
  const zwei = [...blockZeilen(1, 'primevideo', true, '2026-10-01'), ...blockZeilen(1, 'primevideo', false, '2026-11-05')].join('\n')
  gleich('rueckeDatumVor: der ältere Beleg mit anderem Urteil bleibt liegen', rueckeDatumVor(zwei, blockZeilen(1, 'primevideo', true, '2026-12-05'), faellig), { text: zwei, vorgerueckt: 0 })
  gleich(
    'rueckeDatumVor: der jüngste Beleg rückt vor, der ältere bleibt',
    rueckeDatumVor(zwei, blockZeilen(1, 'primevideo', false, '2026-12-05'), faellig),
    { text: [...blockZeilen(1, 'primevideo', true, '2026-10-01'), ...blockZeilen(1, 'primevideo', false, '2026-12-05')].join('\n'), vorgerueckt: 1 },
  )
  // Mehrere neue Blöcke gleicher Aussage: das jüngste Datum gilt, unabhängig von der Reihenfolge.
  const mehrfach = [...blockZeilen(1, 'primevideo', true, '2026-12-05'), ...blockZeilen(1, 'primevideo', true, '2026-12-01')]
  gleich('rueckeDatumVor: jüngstes neues Datum gilt', rueckeDatumVor(alt, mehrfach, faellig).text, vorgerueckt)
  // Zwei Titel in einer Meldung, beide mit offener Wiedervorlage: zwei Blöcke rücken vor.
  const beide = SEIT({ '1|primevideo': '2026-11-20', '2|netflix': '2026-11-20' })
  const doppelt = [...neu1, ...blockZeilen(2, 'netflix', true, '2026-12-05')]
  gleich('rueckeDatumVor: zwei Blöcke rücken vor', rueckeDatumVor(alt, doppelt, beide).vorgerueckt, 2)
  // Ein nicht lesbarer Block im vorhandenen Text wird übersprungen, die anderen rücken vor.
  const kaputt = ['- {kaputt', ...blockZeilen(1, 'primevideo', true, '2026-11-01')].join('\n')
  gleich('rueckeDatumVor: unlesbarer Block im Bestand wird übersprungen', rueckeDatumVor(kaputt, neu1, faellig), { text: kaputt.replace("'2026-11-01'", "'2026-12-05'"), vorgerueckt: 1 })
  // Einrückung der Datumszeile bleibt, andere Zeilen mit „checkedAt“ im Text bleiben.
  const notiz = ['- anilistId: 1', '  platform: primevideo', '  dub: true', '  note: wie checkedAt gesagt', "  checkedAt: '2026-11-01'"]
  gleich(
    'rueckeDatumVor: nur die Datumszeile wird ersetzt',
    rueckeDatumVor(notiz.join('\n'), [...notiz.slice(0, 4), "  checkedAt: '2026-12-05'"], faellig).text,
    [...notiz.slice(0, 4), "  checkedAt: '2026-12-05'"].join('\n'),
  )
}

// ---------- beleg-datum-vorruecken: ladeWiedervorlageSeit ----------
function pruefeWiedervorlageSeit(): void {
  const ordner = (name: string, erneut?: string, verdacht?: string): string => {
    const d = join(wurzel, 'seit', name)
    mkdirSync(d, { recursive: true })
    if (erneut !== undefined) writeFileSync(join(d, 'erneut-melden.yaml'), erneut)
    if (verdacht !== undefined) writeFileSync(join(d, 'tonspur-verdacht.json'), verdacht)
    return d
  }
  const yamlListe = "- { anilistId: 1, platform: netflix, seit: '2026-09-21' }\n- { anilistId: 2, platform: primevideo, seit: '2026-10-01' }\n"
  const json = JSON.stringify([
    { titleId: 3, platform: 'primevideo', seit: '2026-10-23' },
    { titleId: 4, platform: 'primevideo', seit: '2026-10-24', erledigt: true },
  ])
  gleich('ladeWiedervorlageSeit: ohne Dateien leer', [...ladeWiedervorlageSeit(ordner('leer'))], [])
  gleich('ladeWiedervorlageSeit: nur erneut-melden.yaml', [...ladeWiedervorlageSeit(ordner('nur-yaml', yamlListe))], [['1|netflix', '2026-09-21'], ['2|primevideo', '2026-10-01']])
  gleich('ladeWiedervorlageSeit: Tonspur-Verdacht zählt, erledigter nicht', [...ladeWiedervorlageSeit(ordner('nur-json', undefined, json))], [['3|primevideo', '2026-10-23']])
  gleich(
    'ladeWiedervorlageSeit: beide Dateien zusammen',
    [...ladeWiedervorlageSeit(ordner('beide', yamlListe, json))],
    [['1|netflix', '2026-09-21'], ['2|primevideo', '2026-10-01'], ['3|primevideo', '2026-10-23']],
  )
  const spaeter = "- { anilistId: 3, platform: primevideo, seit: '2026-11-30' }\n"
  gleich('ladeWiedervorlageSeit: gleicher Schlüssel, das jüngere seit gewinnt', ladeWiedervorlageSeit(ordner('jung', spaeter, json)).get('3|primevideo'), '2026-11-30')
  const frueher = "- { anilistId: 3, platform: primevideo, seit: '2026-09-01' }\n"
  gleich('ladeWiedervorlageSeit: gleicher Schlüssel, das ältere seit verdrängt nicht', ladeWiedervorlageSeit(ordner('alt', frueher, json)).get('3|primevideo'), '2026-10-23')
  gleich('ladeWiedervorlageSeit: seit ohne Anführungszeichen (YAML-Datum) zählt nicht', [...ladeWiedervorlageSeit(ordner('datum', '- { anilistId: 1, platform: netflix, seit: 2026-09-21 }\n'))], [])
  gleich('ladeWiedervorlageSeit: kaputte YAML-Datei verdirbt den Verdacht nicht', [...ladeWiedervorlageSeit(ordner('kaputt-yaml', '- { kaputt', json))], [['3|primevideo', '2026-10-23']])
  gleich('ladeWiedervorlageSeit: kaputte JSON-Datei verdirbt die YAML nicht', [...ladeWiedervorlageSeit(ordner('kaputt-json', yamlListe, '{kaputt'))].length, 2)
  gleich('ladeWiedervorlageSeit: JSON ohne Liste', [...ladeWiedervorlageSeit(ordner('objekt', undefined, '{"titleId":3}'))], [])
  gleich('ladeWiedervorlageSeit: leere YAML-Datei', [...ladeWiedervorlageSeit(ordner('leer-yaml', ''))], [])
}

// ---------- beleg-notizseite-zurueck ----------
function pruefeNotizseite(): void {
  const SEITE = 'B0AAAAAAAA'
  const notizBesitz = (besitzer: [string, number[]][], geteilt: string[] = []) => ({ besitzer: new Map(besitzer.map(([a, ids]) => [a, new Set(ids)])), geteilt: new Set(geteilt) })
  const neuerBesitz = (notizseiten?: ReturnType<typeof notizBesitz>): FremdBesitz => ({ zugeordnet: [], belege: [], verschoben: 0, gruppen: new Set(), notizseiten })
  const block = (id: number, platform = 'primevideo', note = `Amazon-Seite ${SEITE}`): BelegBlock => ({ id, platform, url: undefined, note, zeilen: [] })
  const meldung = { url: 'https://www.amazon.de/dp/B0ZZZZZZZZ', plattform: 'primevideo', befund: 'ja', serientitel: 'Fool Night' as string | null, titel: 'Folge 1' as string | null }
  const lauf = (besitz: FremdBesitz, b: BelegBlock, p = meldung) => {
    const warnungen: string[] = []
    const liste: OhneZuordnung[] = []
    const weg = verschiebeFremdeNotizseite(besitz, b, [{ id: 7 }, { id: 8 }], p, warnungen, liste)
    return { weg, warnungen, liste, besitz }
  }
  const fremd = notizBesitz([[SEITE, [20]]])
  const grund = `Beleg für Titel 10 (Meldung 7, 8) nicht geschrieben: Notizseite ${SEITE} gehört einem anderen Titel`
  const r = lauf(neuerBesitz(fremd), block(10))
  pruefe('verschiebeFremdeNotizseite: Seite eines anderen Titels: Block fällt aus', r.weg === true)
  gleich('verschiebeFremdeNotizseite: Zähler und Gruppe (erste Kennung der Meldung)', [r.besitz.verschoben, [...r.besitz.gruppen]], [1, [7]])
  gleich('verschiebeFremdeNotizseite: Warnung', r.warnungen, [`${meldung.url} — ${grund}, Meldung bleibt liegen`])
  gleich('verschiebeFremdeNotizseite: Eintrag der Liste', r.liste, [
    {
      url: meldung.url,
      name: `Fool Night — ${grund}`,
      plattform: 'primevideo',
      befund: 'ja',
      vorschlag: [10],
      zuTun: `Seite ${SEITE} gehört schon einem anderen Titel: Zuordnung klären (Beleg wird nicht geschrieben)`,
    },
  ])
  gleich('verschiebeFremdeNotizseite: ohne Serientitel nennt die Liste den Titel', lauf(neuerBesitz(fremd), block(10), { ...meldung, serientitel: null }).liste[0]!.name, `Folge 1 — ${grund}`)
  gleich('verschiebeFremdeNotizseite: ohne beide Namen steht nur der Grund', lauf(neuerBesitz(fremd), block(10), { ...meldung, serientitel: null, titel: null }).liste[0]!.name, grund)
  const frei = (name: string, besitz: FremdBesitz, b: BelegBlock) => {
    const x = lauf(besitz, b)
    pruefe(name, x.weg === false && x.besitz.verschoben === 0 && x.besitz.gruppen.size === 0 && !x.warnungen.length && !x.liste.length)
  }
  frei('verschiebeFremdeNotizseite: ohne Besitz der Notizseiten prüft sie nichts', neuerBesitz(undefined), block(10))
  frei('verschiebeFremdeNotizseite: eigene Seite bleibt', neuerBesitz(notizBesitz([[SEITE, [10]]])), block(10))
  frei('verschiebeFremdeNotizseite: Seite ohne Besitzer bleibt', neuerBesitz(notizBesitz([])), block(10))
  frei('verschiebeFremdeNotizseite: geteilte Seite bleibt', neuerBesitz(notizBesitz([[SEITE, [20]]], [SEITE])), block(10))
  frei('verschiebeFremdeNotizseite: Seite mit zwei Besitzern bleibt', neuerBesitz(notizBesitz([[SEITE, [20, 21]]])), block(10))
  frei('verschiebeFremdeNotizseite: nur Prime-Blöcke zählen', neuerBesitz(fremd), block(10, 'netflix'))
  frei('verschiebeFremdeNotizseite: Notiz ohne Amazon-Seite', neuerBesitz(fremd), block(10, 'primevideo', `Seite ${SEITE}`))
  process.env.AK_NOTIZSEITE_ALTFAELLE = `["10@${SEITE}"]`
  frei('verschiebeFremdeNotizseite: Altfall der Ratsche bleibt', neuerBesitz(fremd), block(10))
  pruefe('verschiebeFremdeNotizseite: anderer Titel derselben Seite ist kein Altfall', lauf(neuerBesitz(fremd), block(11)).weg === true)
  process.env.AK_NOTIZSEITE_ALTFAELLE = '[]'
}

// ---------- maengel-wertung ----------
function pruefeWertung(): void {
  const titel = (t: Partial<Title>) => ({ id: 1, ...t }) as Title
  const release = (platform: string, firstEpisodeDate: string) => ({ platform, schedule: { firstEpisodeDate } }) as unknown as Release
  const kontext = (heute: string, releases: Release[] = [], id = 1) => ({ heute, releases: new Map([[id, releases]]) }) as unknown as Kontext
  const H = '2026-12-05'
  const wert = (t: Partial<Title>, k: Kontext = kontext(H)) => wertungNochOhneStart(titel(t), k)
  gleich('wertungNochOhneStart: Eigener Titel (ab 5000000)', wert({ id: 5_000_000 }), 'keine-quelle-mit-stimmen')
  gleich('wertungNochOhneStart: Eigener Titel, weit darüber', wert({ id: 5_000_123, jpYear: 2020 }), 'keine-quelle-mit-stimmen')
  gleich('wertungNochOhneStart: Kennung knapp darunter zählt als AniList-Titel', wert({ id: 4_999_999 }, kontext(H, [], 4_999_999)), 'noch-ohne-start')
  gleich('wertungNochOhneStart: Jahr dieses Jahres, kein Termin', wert({ jpYear: 2026 }), 'noch-ohne-start')
  gleich('wertungNochOhneStart: Jahr ohne Angabe', wert({}), 'noch-ohne-start')
  gleich('wertungNochOhneStart: Jahr 0 gilt als ohne Jahr', wert({ jpYear: 0 }), 'noch-ohne-start')
  gleich('wertungNochOhneStart: Jahr im nächsten Jahr', wert({ jpYear: 2027 }), 'noch-ohne-start')
  gleich('wertungNochOhneStart: Jahr im Vorjahr ist nicht jung', wert({ jpYear: 2025 }), undefined)
  gleich('wertungNochOhneStart: Jahresgrenze: 2026 ist ab dem 1.1.2027 nicht mehr jung', wert({ jpYear: 2026 }, kontext('2027-01-01')), undefined)
  gleich('wertungNochOhneStart: Jahresgrenze: 2027 ist am 1.1.2027 jung', wert({ jpYear: 2027 }, kontext('2027-01-01')), 'noch-ohne-start')
  gleich('wertungNochOhneStart: Streamtermin am Stichtag hat begonnen', wert({ jpYear: 2026 }, kontext(H, [release('netflix', '2026-12-05')])), undefined)
  gleich('wertungNochOhneStart: Streamtermin in der Vergangenheit hat begonnen', wert({ jpYear: 2026 }, kontext(H, [release('crunchyroll', '2026-10-01')])), undefined)
  gleich('wertungNochOhneStart: Streamtermin am Folgetag hat nicht begonnen', wert({ jpYear: 2026 }, kontext(H, [release('netflix', '2026-12-06')])), 'noch-ohne-start')
  gleich('wertungNochOhneStart: ein früher Disc-Termin zählt nicht als Start', wert({ jpYear: 2026 }, kontext(H, [release('disc', '2026-01-01')])), 'noch-ohne-start')
  gleich('wertungNochOhneStart: Disc und Stream gemischt: der Stream entscheidet', wert({ jpYear: 2026 }, kontext(H, [release('disc', '2026-01-01'), release('netflix', '2026-11-01')])), undefined)
  gleich('wertungNochOhneStart: Termine eines anderen Titels zählen nicht', wert({ jpYear: 2026 }, { heute: H, releases: new Map([[2, [release('netflix', '2026-01-01')]]]) } as unknown as Kontext), 'noch-ohne-start')
  gleich('wertungNochOhneStart: Ende gestern: nicht mehr „noch ohne Start“', wert({ jpYear: 2026, jpEnd: '2026-12-04' }), undefined)
  gleich('wertungNochOhneStart: Ende heute gilt noch', wert({ jpYear: 2026, jpEnd: '2026-12-05' }), 'noch-ohne-start')
  gleich('wertungNochOhneStart: Ende morgen gilt', wert({ jpYear: 2026, jpEnd: '2026-12-06' }), 'noch-ohne-start')
}

// ---------- herkunft-fremder-titel ----------
function pruefeHerkunft(): void {
  const rel = (herkunft: string | undefined, automatisch = true) => ({ automatisch, herkunft }) as unknown as Release
  const titel = (t: Partial<Title>) => t as Title
  const naruto = titel({ titleDe: 'Naruto Shippuden', titleEn: 'Naruto Shippuden', episodes: 500 })
  const aus = (name: string) => `Automatisch übernommen aus »${name}«`
  pruefe('herkunftFremderTitel: Name kommt im Titel vor: nicht fremd', !herkunftFremderTitel(naruto, [rel(aus('Naruto Shippuden'))]))
  pruefe('herkunftFremderTitel: Name kommt nicht vor: fremd (Boruto statt Naruto)', herkunftFremderTitel(naruto, [rel(aus('Boruto'))]))
  pruefe('herkunftFremderTitel: Schreibweise und Satzzeichen egal', !herkunftFremderTitel(naruto, [rel(aus('naruto-shippuden!'))]))
  pruefe('herkunftFremderTitel: ein passender von zwei Namen genügt', !herkunftFremderTitel(naruto, [rel(`${aus('Boruto')} und »Naruto Shippuden«`)]))
  pruefe('herkunftFremderTitel: keiner von zwei Namen passt', herkunftFremderTitel(naruto, [rel(`${aus('Boruto')} und »Bleach«`)]))
  pruefe('herkunftFremderTitel: ohne Herkunft nicht fremd', !herkunftFremderTitel(naruto, [rel(undefined)]))
  pruefe('herkunftFremderTitel: Herkunft ohne Namen nicht fremd', !herkunftFremderTitel(naruto, [rel('Automatisch übernommen')]))
  pruefe('herkunftFremderTitel: von Hand gesetzter Termin zählt nicht', !herkunftFremderTitel(naruto, [rel(aus('Boruto'), false)]))
  pruefe('herkunftFremderTitel: kein Termin', !herkunftFremderTitel(naruto, []))
  pruefe('herkunftFremderTitel: ein fremder Termin unter mehreren genügt', herkunftFremderTitel(naruto, [rel(aus('Naruto Shippuden')), rel(aus('Boruto'))]))
  // Staffelnummer ab 2 bei einem Titel über mehrere Staffeln.
  const st = (n: number) => `${aus('Naruto Shippuden')} – Staffel ${n}`
  pruefe('herkunftFremderTitel: Staffel 4 bei 500 Folgen ohne Zahl im Namen: fremd', herkunftFremderTitel(naruto, [rel(st(4))]))
  pruefe('herkunftFremderTitel: Staffel 2 ist die kleinste, die zählt', herkunftFremderTitel(naruto, [rel(st(2))]))
  pruefe('herkunftFremderTitel: Staffel 1 ist immer der Titel selbst', !herkunftFremderTitel(naruto, [rel(st(1))]))
  pruefe('herkunftFremderTitel: Staffel ohne Nummer zählt nicht', !herkunftFremderTitel(naruto, [rel(`${aus('Naruto Shippuden')} – Staffel`)]))
  pruefe('herkunftFremderTitel: ein Film ist keine Staffel', !herkunftFremderTitel(naruto, [rel(`${aus('Naruto Shippuden')} – Film 2`)]))
  pruefe('herkunftFremderTitel: 26 Folgen sind eine Staffel: nicht fremd', !herkunftFremderTitel({ ...naruto, episodes: 26 }, [rel(st(4))]))
  pruefe('herkunftFremderTitel: 27 Folgen sind mehr als eine Staffel: fremd', herkunftFremderTitel({ ...naruto, episodes: 27 }, [rel(st(4))]))
  pruefe('herkunftFremderTitel: Folgenzahl unbekannt: nicht fremd', !herkunftFremderTitel({ ...naruto, episodes: undefined }, [rel(st(4))]))
  pruefe('herkunftFremderTitel: Zahl steht im deutschen Namen: nicht fremd', !herkunftFremderTitel({ ...naruto, titleDe: 'Naruto Shippuden Staffel 4' }, [rel(st(4))]))
  pruefe('herkunftFremderTitel: Zahl steht im englischen Namen (Season, führende Null): nicht fremd', !herkunftFremderTitel({ ...naruto, titleEn: 'Naruto Shippuden Season 04' }, [rel(st(4))]))
  pruefe('herkunftFremderTitel: Zahl steht im Romaji-Namen: nicht fremd', !herkunftFremderTitel({ ...naruto, titleRomaji: 'Naruto Shippuden Staffel 4' }, [rel(st(4))]))
  pruefe('herkunftFremderTitel: andere Zahl im Namen (Staffel 40) hilft nicht', herkunftFremderTitel({ ...naruto, titleDe: 'Naruto Shippuden Staffel 40' }, [rel(st(4))]))
  pruefe('herkunftFremderTitel: andere Staffel im Namen (Staffel 3) hilft nicht', herkunftFremderTitel({ ...naruto, titleDe: 'Naruto Shippuden Staffel 3' }, [rel(st(4))]))
}

// ---------- og-marke, og-text, og-lockup, og-standard-bild ----------
type Pixel = number[]
type Raster = { info: { width: number; height: number }; px: (x: number, y: number) => Pixel }
const hell = (p: Pixel) => p[0]! > 180 && p[1]! > 180 && p[2]! > 180
const akzent = (p: Pixel) => p[0]! > 200 && p[1]! < 140 && p[2]! < 110
const farbnah = (p: Pixel, soll: number[], abw: number) => soll.every((v, i) => Math.abs(p[i]! - v) <= abw)
const dunkel = (p: Pixel) => p[3]! === 255 && p[0]! < 40

async function rgba(bild: Buffer | string): Promise<Raster> {
  const { data, info } = await sharp(bild).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { info, px: (x, y) => [0, 1, 2, 3].map((c) => data[(y * info.width + x) * 4 + c]!) }
}

/** Umriss der Pixel, auf die `ist` zutrifft, im Rechteck [x0, x1) × [y0, y1). */
function umriss(r: Raster, x0: number, x1: number, y0: number, y1: number, ist: (p: Pixel) => boolean) {
  const u = { xmin: Infinity, xmax: -Infinity, ymin: Infinity, ymax: -Infinity }
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (!ist(r.px(x, y))) continue
      u.xmin = Math.min(u.xmin, x)
      u.xmax = Math.max(u.xmax, x)
      u.ymin = Math.min(u.ymin, y)
      u.ymax = Math.max(u.ymax, y)
    }
  }
  return u
}

async function pruefeMarke(): Promise<void> {
  const { markeSvg, MARKE_INNEN } = await import('./lib/og-marke.ts')
  const s = markeSvg(48).toString('utf8')
  pruefe('markeSvg: liefert einen Puffer', Buffer.isBuffer(markeSvg(48)))
  gleich(
    'markeSvg: Kopf mit Kantenlänge, 64er-Raster, volle Deckkraft und Kachel',
    s.slice(0, s.indexOf('<rect x="8"')),
    '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 64 64" opacity="1"><rect width="64" height="64" rx="14" fill="#0d0f14"/>',
  )
  pruefe('markeSvg: Zeichnung und Schluss', s.endsWith(`${MARKE_INNEN}</svg>`))
  pruefe('markeSvg: Deckkraft wird übernommen', markeSvg(48, 0.5).toString('utf8').includes('opacity="0.5"'))
  pruefe('markeSvg: andere Kantenlänge', markeSvg(96).toString('utf8').includes('width="96" height="96"'))
  const m = await rgba(markeSvg(64))
  gleich('markeSvg: gerendert 64 × 64', [m.info.width, m.info.height], [64, 64])
  gleich('markeSvg: Blatt ist exakt orange', m.px(53, 36), [255, 90, 54, 255])
  gleich('markeSvg: Kachel ist exakt dunkel und deckend', m.px(4, 32), [13, 15, 20, 255])
  // Kanten des 64er-Rasters aus der Zeichnung (Blatt 8–56 × 14–56, Kopfzeile y 24–28, Ringe x 18–22 und 42–46, Stamm x 35–40, y 31–52): „O“ orange, „#“ dunkel.
  const kanten: [number, number, 'O' | '#'][] = [
    [7, 40, '#'], [8, 40, 'O'], [55, 40, 'O'], [56, 40, '#'], [30, 13, '#'], [30, 14, 'O'], [30, 55, 'O'], [30, 56, '#'],
    [30, 23, 'O'], [30, 24, '#'], [30, 27, '#'], [30, 28, 'O'],
    [17, 16, 'O'], [18, 16, '#'], [21, 16, '#'], [22, 16, 'O'], [41, 16, 'O'], [42, 16, '#'], [45, 16, '#'], [46, 16, 'O'], [20, 17, '#'], [20, 20, 'O'],
    [34, 33, 'O'], [35, 33, '#'], [39, 33, '#'], [40, 33, 'O'], [37, 30, 'O'], [37, 31, '#'], [37, 51, '#'], [37, 52, 'O'],
  ]
  for (const [x, y, soll] of kanten) pruefe(`markeSvg: Pixel ${x},${y} ist ${soll === 'O' ? 'orange' : 'dunkel'}`, soll === 'O' ? akzentExakt(m.px(x, y)) : dunkel(m.px(x, y)), m.px(x, y))
  // Ecke der Kachel (rx 14): von der 14 × 14 großen Ecke bleibt ein Viertelkreis (π · 14² / 4 ≈ 153,9 Pixel) deckend.
  let deckend = 0
  for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) deckend += m.px(x, y)[3]! / 255
  pruefe('markeSvg: Ecke der Kachel ist ein Viertelkreis mit Radius 14', Math.abs(deckend - (Math.PI * 14 * 14) / 4) < 1.5, deckend)
  const halb = await rgba(markeSvg(64, 0.5))
  pruefe('markeSvg: halbe Deckkraft halbiert die Deckung', Math.abs(halb.px(4, 32)[3]! - 128) <= 2)
}
const akzentExakt = (p: Pixel) => p[0] === 255 && p[1] === 90 && p[2] === 54 && p[3] === 255

async function pruefeEineZeile(): Promise<void> {
  const { eineZeile, text, markup } = await import('./lib/og-text.ts')
  const GROESSE = 30
  const lang = 'Ein sehr langer Titel einer Serie mit vielen Wörtern die nicht in eine Zeile passen'
  const kurz = await eineZeile('Kurz', 'text', GROESSE, '#ffffff', 680)
  const kurzOhne = await text(markup('Kurz'), 'text', GROESSE, '#ffffff', 680)
  pruefe('eineZeile: ein kurzer Text bleibt unverändert', kurz.input.equals(kurzOhne.input) && kurz.hoehe === kurzOhne.hoehe && kurz.breite === kurzOhne.breite)
  const umbruch = await text(markup(lang), 'text', GROESSE, '#ffffff', 300)
  pruefe('eineZeile: ohne Kürzen bräche der Text auf mehr als 1,8 Zeilenhöhen um (Voraussetzung)', umbruch.hoehe > GROESSE * 1.8, umbruch.hoehe)
  const gekuerzt = await eineZeile(lang, 'text', GROESSE, '#ffffff', 300)
  pruefe('eineZeile: langer Text wird auf eine Zeile gekürzt', gekuerzt.hoehe <= GROESSE * 1.8, gekuerzt.hoehe)
  // Grenze von beiden Seiten: vier Wörter + „…" passen in 300 px, fünf nicht.
  const vier = await text(markup('Ein sehr langer Titel …'), 'text', GROESSE, '#ffffff', 300)
  const fuenf = await text(markup('Ein sehr langer Titel einer …'), 'text', GROESSE, '#ffffff', 300)
  pruefe('eineZeile: Grenzfall vier Wörter passen, fünf nicht (Voraussetzung)', vier.hoehe <= GROESSE * 1.8 && fuenf.hoehe > GROESSE * 1.8, [vier.hoehe, fuenf.hoehe])
  pruefe('eineZeile: gekürzt wird am Wortende mit „…"', gekuerzt.input.equals(vier.input))
  // Ohne Breite gilt die Standardbreite von 680 px.
  const standard = await eineZeile(lang, 'text', GROESSE, '#ffffff')
  const breit = await eineZeile(lang, 'text', GROESSE, '#ffffff', 680)
  const schmal = await eineZeile(lang, 'text', GROESSE, '#ffffff', 300)
  pruefe('eineZeile: Standardbreite ist 680 px', standard.input.equals(breit.input) && !standard.input.equals(schmal.input))
  // Satzzeichen am Ende des letzten Worts fällt vor dem „…" weg, jedes der sechs; andere Zeichen bleiben.
  const ohneZeichen = await text(markup('Eins zwei drei vier …'), 'text', GROESSE, '#ffffff', 300)
  for (const z of [',', ';', ':', '·', '–', '-']) {
    const r = await eineZeile(`Eins zwei drei vier${z} fünf sechs sieben acht neun zehn`, 'text', GROESSE, '#ffffff', 300)
    pruefe(`eineZeile: „${z}" am Ende des letzten Worts fällt weg`, r.input.equals(ohneZeichen.input))
  }
  const ausruf = await eineZeile('Eins zwei drei vier! fünf sechs sieben acht neun zehn', 'text', GROESSE, '#ffffff', 300)
  pruefe('eineZeile: „!" bleibt stehen', !ausruf.input.equals(ohneZeichen.input) && ausruf.input.equals((await text(markup('Eins zwei drei vier! …'), 'text', GROESSE, '#ffffff', 300)).input))
  const mitKomma = await eineZeile('Eins, zwei, drei, vier, fünf, sechs, sieben, acht, neun, zehn', 'text', GROESSE, '#ffffff', 300)
  const ohneKomma = await text(markup('Eins, zwei, drei, vier …'), 'text', GROESSE, '#ffffff', 300)
  pruefe('eineZeile: nur das Satzzeichen am Ende fällt weg, die anderen bleiben', mitKomma.input.equals(ohneKomma.input))
  // Ein einzelnes Wort wird nie weggekürzt, auch wenn es umbricht (Bindestriche); bei zwei Wörtern bleibt das erste.
  const wort = 'Super-kalifragilistisch-expialigetisch-dociouz'
  const einWort = await eineZeile(wort, 'text', GROESSE, '#ffffff', 100)
  const einWortOhne = await text(markup(wort), 'text', GROESSE, '#ffffff', 100)
  pruefe('eineZeile: ein einzelnes Wort bleibt ganz', einWort.input.equals(einWortOhne.input) && einWort.hoehe > GROESSE * 1.8, einWort.hoehe)
  const zwei = await eineZeile(`${wort} Zwei`, 'text', GROESSE, '#ffffff', 100)
  const zweiSoll = await text(markup(`${wort} …`), 'text', GROESSE, '#ffffff', 100)
  pruefe('eineZeile: von zwei Wörtern bleibt das erste mit „…"', zwei.input.equals(zweiSoll.input) && zweiSoll.hoehe > GROESSE * 1.8)
  // Markup: „<", „&" und „>" im Text brechen die Zeile nicht und werden gezeichnet.
  let sonder: Awaited<ReturnType<typeof eineZeile>> | undefined
  const f = await eineZeile('A < B & C > D', 'text', GROESSE, '#ffffff').then((r) => ((sonder = r), undefined), (e: Error) => e.message)
  pruefe('eineZeile: Sonderzeichen werden maskiert (kein Pango-Fehler)', f === undefined && sonder!.hoehe > 0, f)
  const maskiert = await text('A &lt; B &amp; C &gt; D', 'text', GROESSE, '#ffffff')
  pruefe('eineZeile: Sonderzeichen erscheinen als Zeichen', sonder?.input.equals(maskiert.input) === true)
}

async function pruefeLockup(): Promise<void> {
  const { lockup } = await import('./lib/og-lockup.ts')
  const { text } = await import('./lib/og-text.ts')
  const { markeSvg } = await import('./lib/og-marke.ts')
  const wort = (schrift: number) => text('anime<span foreground="#ff5a36">·</span>kalender', 'marke', schrift, '#f2f1ee', 900)
  const a = await lockup(80, 150, 112, 76, 26)
  const w76 = await wort(76)
  gleich('lockup: zwei Ebenen (Marke, Wortmarke)', a.length, 2)
  pruefe('lockup: die erste Ebene ist die Marke in der Kantenlänge', Buffer.isBuffer(a[0]!.input) && (a[0]!.input as Buffer).equals(markeSvg(112)))
  gleich('lockup: Marke an x, y', [a[0]!.left, a[0]!.top], [80, 150])
  gleich('lockup: Wortmarke rechts der Marke mit Abstand, mittig zur Marke', [a[1]!.left, a[1]!.top], [80 + 112 + 26, 150 + Math.round((112 - w76.hoehe) / 2)])
  pruefe('lockup: die zweite Ebene ist die Wortmarke in der Schriftgröße', (a[1]!.input as Buffer).equals(w76.input))
  const b = await lockup(20, 30, 46, 30)
  const w30 = await wort(30)
  gleich('lockup: Standardabstand 14', [b[1]!.left, b[1]!.top], [20 + 46 + 14, 30 + Math.round((46 - w30.hoehe) / 2)])
  gleich('lockup: Marke bei anderen Maßen', [b[0]!.left, b[0]!.top], [20, 30])
  pruefe('lockup: kleinere Schrift, andere Wortmarke', !(b[1]!.input as Buffer).equals(w76.input) && (b[1]!.input as Buffer).equals(w30.input))
}

/** Ein Textbild einzeln auf dunklem Grund gerendert (wie das Standardbild, JPEG 82): Umriss der hellen Pixel relativ zur Ebene. */
async function umrissEinzeln(bild: { input: Buffer; breite: number; hoehe: number }) {
  const flach = await sharp({ create: { width: bild.breite + 4, height: bild.hoehe + 4, channels: 4, background: '#0d0f14' } })
    .composite([{ input: bild.input, top: 2, left: 2 }])
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer()
  const r = await rgba(flach)
  const u = umriss(r, 0, r.info.width, 0, r.info.height, hell)
  return { xmin: u.xmin - 2, xmax: u.xmax - 2, ymin: u.ymin - 2, ymax: u.ymax - 2 }
}

async function pruefeStandard(): Promise<void> {
  const { zeichneStandard } = await import('./lib/og-standard-bild.ts')
  const { text, markup } = await import('./lib/og-text.ts')
  const { markeSvg } = await import('./lib/og-marke.ts')
  const zeilen = ['Eins', 'Zwei', 'Drei']
  const claim = 'Alle Anime mit deutscher Synchro'
  const datei = join(wurzel, 'standard.jpg')
  await zeichneStandard({ claim, liste: zeilen }, datei)
  const meta = await sharp(datei).metadata()
  gleich('zeichneStandard: JPEG 1200 × 630', [meta.format, meta.width, meta.height], ['jpeg', 1200, 630])
  const bild = await rgba(datei)
  pruefe('zeichneStandard: Grund ist dunkel', farbnah(bild.px(1190, 5), [13, 15, 20], 12) && farbnah(bild.px(5, 5), [13, 15, 20], 12), [bild.px(1190, 5), bild.px(5, 5)])
  pruefe('zeichneStandard: die Glut unten links ist im Bild (rötlich über dem Grund)', bild.px(250, 545)[0]! > 90 && bild.px(250, 545)[0]! < 140, bild.px(250, 545))
  const gegen = (name: string, ist: ReturnType<typeof umriss>, soll: { xmin: number; xmax: number; ymin: number; ymax: number }, dx: number, dy: number) =>
    gleich(name, [ist.xmin, ist.ymin, ist.ymax, Math.abs(ist.xmax - (soll.xmax + dx)) <= 1], [soll.xmin + dx, soll.ymin + dy, soll.ymax + dy, true])
  // Claim: links 80, oben 300; Textbild markup('titel', 42, Breite 1040).
  const c = await text(markup(claim), 'titel', 42, '#f2f1ee', 1040)
  gegen('zeichneStandard: Claim bei 80, 300', umriss(bild, 0, 1200, 270, 398, hell), await umrissEinzeln(c), 80, 300)
  // Aufzählungspunkte: Spalte 80–93, oben bei 400 + i · 55 + gerundete halbe Resthöhe (14 px Punkt); Text rechts davon bei x 110.
  for (const [i, z] of zeilen.entries()) {
    const t = await text(markup(z), 'halbfett', 34, '#f2f1ee', 1000)
    const y = 400 + i * 55
    const punkt = umriss(bild, 60, 100, y - 4, y + 45, akzent)
    const oben = y + Math.round((t.hoehe - 14) / 2)
    // Der Punkt ist 14 × 14 groß; die letzte Zeile und Spalte hängt am JPEG-Rand (±1).
    gleich(`zeichneStandard: Punkt ${i + 1} links und oben genau, rechts und unten auf ±1`, [punkt.xmin, punkt.ymin, punkt.xmax >= 92 && punkt.xmax <= 93, punkt.ymax >= oben + 12 && punkt.ymax <= oben + 13], [80, oben, true, true])
    // Fläche des Punkts: Kreis mit Radius 7 (π · 49 ≈ 153,9 Pixel), nicht das Quadrat (196).
    let flaeche = 0
    for (let py = oben - 1; py < oben + 15; py++) for (let px = 79; px < 95; px++) if (akzent(bild.px(px, py))) flaeche++
    pruefe(`zeichneStandard: Punkt ${i + 1} ist ein Kreis (Fläche zwischen Kreis ohne Rand und Quadrat)`, flaeche >= 115 && flaeche <= 150, flaeche)
    gegen(`zeichneStandard: Zeile ${i + 1} bei x 110, y ${y}`, umriss(bild, 100, 600, y - 4, y + 45, hell), await umrissEinzeln(t), 110, y)
  }
  gleich('zeichneStandard: nur drei Punkte (keine unterhalb)', umriss(bild, 60, 100, 560, 620, akzent).xmin, Infinity)
  // Marke bei (80, 150), 112 px; Wortmarke daneben bei 80 + 112 + 26, Schrift 76.
  const m = await rgba(markeSvg(112))
  const mu = umriss(m, 0, 112, 0, 112, (p) => p[0]! > 200 && p[1]! < 140 && p[2]! < 110)
  gegen('zeichneStandard: Marke bei 80, 150 mit 112 px', umriss(bild, 60, 200, 140, 270, akzent), mu, 80, 150)
  const w = await text('anime<span foreground="#ff5a36">·</span>kalender', 'marke', 76, '#f2f1ee', 900)
  const wu = await umrissEinzeln(w)
  gegen('zeichneStandard: Wortmarke rechts der Marke', umriss(bild, 200, 1100, 140, 270, hell), wu, 218, 150 + Math.round((112 - w.hoehe) / 2))
  // Ohne Liste keine Punkte; Sonderzeichen in Claim und Zeile brechen nichts.
  const leer = join(wurzel, 'standard-leer.jpg')
  await zeichneStandard({ claim: 'Nur ein Claim', liste: [] }, leer)
  gleich('zeichneStandard: ohne Liste keine Punkte', umriss(await rgba(leer), 60, 100, 340, 620, akzent).xmin, Infinity)
  const eine = join(wurzel, 'standard-eine.jpg')
  await zeichneStandard({ claim: 'A & B', liste: ['A & B <c>'] }, eine)
  const punkt = umriss(await rgba(eine), 60, 100, 340, 620, akzent)
  gleich('zeichneStandard: eine Zeile mit Sonderzeichen: ein Punkt', [punkt.xmin, punkt.xmax], [80, 93])
}

pruefeVorruecken()
pruefeWiedervorlageSeit()
pruefeNotizseite()
pruefeWertung()
pruefeHerkunft()

// ---------- laufzeit-hand (Wurzel kommt aus AK_ROOT, daher nach dem Setzen geladen) ----------
async function pruefeLaufzeit(): Promise<void> {
  const { ladeLaufzeitHand } = await import('./lib/laufzeit-hand.ts')
  const datei = join(wurzel, 'data', 'laufzeit-hand.yaml')
  const lade = (inhalt?: string) => {
    if (inhalt === undefined) rmSync(datei, { force: true })
    else writeFileSync(datei, inhalt)
    return [...ladeLaufzeitHand()]
  }
  gleich('ladeLaufzeitHand: ohne Datei leer', lade(undefined), [])
  pruefe('ladeLaufzeitHand: Datei fehlt wirklich', !existsSync(datei))
  gleich('ladeLaufzeitHand: leere Datei', lade(''), [])
  gleich('ladeLaufzeitHand: zwei Einträge als Kennung → Minuten', lade("- { id: 101, min: 24, quelle: 'a' }\n- { id: 202, min: 95, quelle: 'b' }\n"), [[101, 24], [202, 95]])
  gleich('ladeLaufzeitHand: gleiche Kennung, der spätere Eintrag gewinnt', lade("- { id: 5, min: 20, quelle: 'a' }\n- { id: 5, min: 30, quelle: 'b' }\n"), [[5, 30]])
  gleich('ladeLaufzeitHand: Minuten dürfen unter 1 liegen, wenn sie positiv sind', lade("- { id: 5, min: 0.5, quelle: 'a' }\n"), [[5, 0.5]])
  const gut = "- { id: 1, min: 24, quelle: 'a' }\n"
  const PFLICHT = 'id, min und quelle sind Pflicht'
  const schlecht: [string, string][] = [
    ['Kennung 0', "- { id: 0, min: 24, quelle: 'a' }\n"],
    ['negative Kennung', "- { id: -3, min: 24, quelle: 'a' }\n"],
    ['Kennung fehlt', "- { min: 24, quelle: 'a' }\n"],
    ['Minuten 0', "- { id: 2, min: 0, quelle: 'a' }\n"],
    ['negative Minuten', "- { id: 2, min: -5, quelle: 'a' }\n"],
    ['Minuten fehlen', "- { id: 2, quelle: 'a' }\n"],
    ['Quelle fehlt', '- { id: 2, min: 24 }\n'],
    ['Quelle leer', "- { id: 2, min: 24, quelle: '' }\n"],
  ]
  for (const [name, zeile] of schlecht) {
    const m = wirft(() => lade(gut + zeile))
    pruefe(`ladeLaufzeitHand: ${name} bricht ab (auch hinter einem guten Eintrag)`, m !== undefined && m.includes(PFLICHT), m)
  }
  rmSync(datei, { force: true })
}

try {
  await pruefeLaufzeit()
  await pruefeMarke()
  await pruefeEineZeile()
  await pruefeLockup()
  await pruefeStandard()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-ungetestet-5: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log('check-lib-ungetestet-5: rueckeDatumVor, ladeWiedervorlageSeit, verschiebeFremdeNotizseite, wertungNochOhneStart, herkunftFremderTitel, ladeLaufzeitHand, markeSvg, eineZeile, lockup, zeichneStandard.')
