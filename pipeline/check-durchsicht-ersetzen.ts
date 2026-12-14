/**
 * Wächter: eine neue Durchsicht mit derselben Adresse und demselben Bereich ersetzt den vorhandenen Beleg (N-379).
 *
 * Anlass: Undead Unluck, Disney+, Folgen 1–25 (Bestandsbau 13.12.2026, Lauf 49157057511). Die neue Messung nannte in der
 * Notiz andere Tonspuren, `belegSchluessel` hielt sie für einen anderen Beleg, sie wurde angehängt, und `check-sonderfolgen`
 * zählte zwei Belege. Geprüft wird über den echten Schreibweg `haengeBelegeAn` gegen eine Wegwerf-Datei.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import yaml from 'js-yaml'
import { haengeBelegeAn } from './lib/belege-anhaengen.ts'
import { durchsichtSchluessel, ersetzeGleicheDurchsicht, handZeilen, unterscheidung } from './lib/beleg-durchsicht-ersetzen.ts'

const fehler: string[] = []
let faelle = 0
function pruefe(name: string, ok: boolean, info?: unknown): void {
  faelle++
  if (ok) console.log(`✓ ${name}`)
  else {
    fehler.push(name)
    console.log(`✖ ${name}`, info ?? '')
  }
}

type Beleg = Record<string, unknown>
const URL_A = 'https://www.disneyplus.com/de-de/series/testserie-a/AAAA'
const URL_B = 'https://www.disneyplus.com/de-de/series/testserie-b/BBBB'

/** Ein Beleg als YAML-Zeilen im Stil des Bestands: Kennung, Adresse, Spanne, Notiz, Datum. */
function messung(o: { id: number; url: string; von?: number; bis?: number; datum: string; ton?: string; extra?: string[]; dub?: boolean; ende?: string }): string[] {
  const von = o.von ?? 1
  const bis = o.bis ?? 25
  return [
    `- anilistId: ${o.id}`,
    `  title: "Testserie ${o.id}"`,
    '  platform: disneyplus',
    `  url: ${o.url}`,
    `  dub: ${o.dub ?? false}`,
    '  dubRanges:',
    `    - from: ${von}`,
    `      to: ${bis}`,
    `      dub: ${o.dub ?? false}`,
    `      checked: [${von}, ${bis}]`,
    ...(o.extra ?? []),
    `  checkedAt: '${o.datum}'`,
    `  note: "Folgen ${von}–${bis} — Tonspuren: ${o.ton ?? 'en, ja'}${o.ende ?? ''}"`,
  ]
}

function lauf(alt: string[][], neu: string[][]): { belege: Beleg[]; text: string; log: string[] } {
  const ordner = mkdtempSync(join(tmpdir(), 'durchsicht-ersetzen-'))
  try {
    const datei = join(ordner, 'dub-confirmed.yaml')
    writeFileSync(datei, alt.map((b) => b.join('\n')).join('\n\n') + '\n')
    const log: string[] = []
    haengeBelegeAn({ datei, zeilen: neu.flatMap((b, i) => (i ? ['', ...b] : b)), heute: '2026-12-14', log: (t) => log.push(t), warn: (t) => log.push(t), faellig: new Map() })
    const text = readFileSync(datei, 'utf8')
    return { belege: yaml.load(text) as Beleg[], text, log }
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

/* 0. Die Bausteine einzeln: Schlüssel, Unterscheidung, Ersatz, Handzeilen mit festen Werten. */
{
  const eintrag = yaml.load(messung({ id: 900120, url: URL_A, von: 2, bis: 24, datum: '2026-12-13', ende: ' — Folge 24: Ende, zugang=kauf' }).join('\n')) as Beleg[]
  pruefe('durchsichtSchluessel: Kennung|Plattform|Adresse|Spanne|Unterscheidung', durchsichtSchluessel(eintrag[0]) === `900120|disneyplus|${URL_A}|2-24|Folge 24: Ende, zugang=kauf#kauf`, durchsichtSchluessel(eintrag[0]))
  pruefe('durchsichtSchluessel: Spannen sortiert', durchsichtSchluessel({ anilistId: 1, platform: 'p', url: 'u', dubRanges: [{ from: 5, to: 6 }, { from: 1, to: 1 }] }) === '1|p|u|1-1,5-6|#')
  pruefe('durchsichtSchluessel: ohne Adresse oder Spanne kein Schlüssel', durchsichtSchluessel({ anilistId: 1, platform: 'p', dubRanges: [{ from: 1, to: 2 }] }) === null && durchsichtSchluessel({ anilistId: 1, platform: 'p', url: 'u', dubRanges: [] }) === null && durchsichtSchluessel(5) === null)
  pruefe('unterscheidung: Folgentitel, Durchlauf und Zugang', unterscheidung('Folge 1 — Tonspuren: de — Durchlauf: Folge 1: Lernen, zugang=abo') === 'Folge 1: Lernen, zugang=abo#abo' && unterscheidung('Folgen 1–5 — Tonspuren: de') === '#' && unterscheidung(undefined) === '#')
  const alt = [...messung({ id: 900121, url: URL_A, datum: '2026-11-15', extra: ['  # Hinweis', '  sonderfolgen: [25]'] }), '', ...messung({ id: 900122, url: URL_B, datum: '2026-11-15' }), ''].join('\n')
  const neu = messung({ id: 900121, url: URL_A, datum: '2026-12-13', ton: 'de' })
  const e = ersetzeGleicheDurchsicht(alt, [neu, messung({ id: 900123, url: URL_B, datum: '2026-12-13' })])
  pruefe('ersetzeGleicheDurchsicht: ein Ersatz, ein Rest, nichts verworfen', e.ersetzt === 1 && e.uebrig.length === 1 && e.verworfen === 0 && e.ungelesen.length === 0, e)
  pruefe('ersetzeGleicheDurchsicht: Abstand und Nachbar bleiben, Handfeld steht vor checkedAt', e.text.includes("  # Hinweis\n  sonderfolgen: [25]\n  checkedAt: '2026-12-13'\n  note: \"Folgen 1–25 — Tonspuren: de\"\n\n- anilistId: 900122") && e.text.endsWith('\n'), e.text)
  pruefe('handZeilen: nur Handfelder samt Kommentar, nicht was die neue Messung selbst nennt', JSON.stringify(handZeilen(['- a: 1', '  b: 2', '  # K', '  sonderfolgen: [1]', '  zweiteQuelle: x'], { zweiteQuelle: 'y' })) === '["  # K","  sonderfolgen: [1]"]')
  const kaputt = ersetzeGleicheDurchsicht('', [['- anilistId: [', '  url: x']])
  pruefe('unlesbarer neuer Block: gemeldet und weitergereicht, nicht ersetzt', kaputt.ungelesen.length === 1 && kaputt.uebrig.length === 1 && kaputt.ersetzt === 0, kaputt)
}

/* 1. Gleiche Adresse, gleicher Bereich, andere Notiz: genau ein Beleg, und zwar der neuere (zwei Titel). */
for (const id of [900101, 900102]) {
  const r = lauf([messung({ id, url: URL_A, datum: '2026-11-15', ton: 'en, ja' })], [messung({ id, url: URL_A, datum: '2026-12-13', ton: 'en, fr-FR' })])
  const meine = r.belege.filter((b) => b.anilistId === id)
  pruefe(`${id}: gleiche Adresse und gleicher Bereich ergeben einen Beleg`, meine.length === 1, r.text)
  pruefe(`${id}: es ist der neuere (Datum und Notiz)`, meine[0]?.checkedAt === '2026-12-13' && String(meine[0]?.note).includes('fr-FR'), meine)
}

/* 2. Handfelder des alten Belegs bleiben (Undead Unluck: sonderfolgen [25] samt Kommentar). */
{
  const alt = messung({ id: 900103, url: URL_A, datum: '2026-11-15', extra: ['  # Folge 25 ist ein TV-Special.', '  sonderfolgen: [25]'] })
  const r = lauf([alt], [messung({ id: 900103, url: URL_A, datum: '2026-12-13', ton: 'en, fr-FR' })])
  pruefe('Handfeld sonderfolgen bleibt am ersetzten Beleg', r.belege.length === 1 && JSON.stringify(r.belege[0]?.sonderfolgen) === '[25]', r.text)
  pruefe('der Kommentar zum Handfeld bleibt', r.text.includes('# Folge 25 ist ein TV-Special.'), r.text)
  const eigenes = lauf([alt], [messung({ id: 900103, url: URL_A, datum: '2026-12-13', ton: 'en, fr-FR', extra: ['  sonderfolgen: [24]'] })])
  pruefe('nennt die neue Messung das Handfeld selbst, gilt ihr Wert', JSON.stringify(eigenes.belege[0]?.sonderfolgen) === '[24]', eigenes.text)
}

/* 3. Andere Adresse oder anderer Bereich: zwei Belege bleiben (je zwei Fälle). */
{
  const alt = messung({ id: 900104, url: URL_A, datum: '2026-11-15' })
  const andereUrl = lauf([alt], [messung({ id: 900104, url: URL_B, datum: '2026-12-13' })])
  pruefe('andere Adresse: zwei Belege', andereUrl.belege.length === 2, andereUrl.text)
  const andereBis = lauf([alt], [messung({ id: 900104, url: URL_A, bis: 24, datum: '2026-12-13' })])
  pruefe('anderer Bereich (bis): zwei Belege', andereBis.belege.length === 2, andereBis.text)
  const andereVon = lauf([alt], [messung({ id: 900104, url: URL_A, von: 2, datum: '2026-12-13' })])
  pruefe('anderer Bereich (von): zwei Belege', andereVon.belege.length === 2, andereVon.text)
  const andereId = lauf([alt], [messung({ id: 900105, url: URL_A, datum: '2026-12-13' })])
  pruefe('andere Kennung bei gleicher Adresse und gleichem Bereich: zwei Belege', andereId.belege.length === 2, andereId.text)
}

/* 3b. Eine Adresse für mehrere Staffeln (Netflix-Randprobe, Amazon-Zugang): andere Unterscheidung in der Notiz, zwei Belege (je zwei Fälle). */
{
  const staffel = (id: number, titel: string, datum = '2026-10-11') => messung({ id, url: URL_A, bis: 10, datum, ende: ` — gemessen: Folge 1 und 10 — Folge 10: ${titel}` })
  for (const id of [900113, 900114]) {
    const andererTitel = lauf([staffel(id, 'Rickmurai Jack')], [staffel(id, 'Der heiße Rick', '2026-12-13')])
    pruefe(`${id}: anderer Folgentitel bei gleicher Adresse und Spanne: zwei Belege`, andererTitel.belege.length === 2, andererTitel.text)
    const gleicherTitel = lauf([staffel(id, 'Rickmurai Jack')], [staffel(id, 'Rickmurai Jack', '2026-12-13').map((z) => z.replace('en, ja', 'en, ja, de'))])
    pruefe(`${id}: gleicher Folgentitel: ein Beleg`, gleicherTitel.belege.length === 1 && gleicherTitel.belege[0]?.checkedAt === '2026-12-13', gleicherTitel.text)
  }
  const kauf = lauf([messung({ id: 900115, url: URL_A, datum: '2026-10-12', ende: ', zugang=abo_und_kauf' })], [messung({ id: 900115, url: URL_A, datum: '2026-12-13', ende: ', zugang=kauf' })])
  pruefe('anderer Zugang bei gleicher Adresse und Spanne: zwei Belege', kauf.belege.length === 2, kauf.text)
  const gleich = lauf([messung({ id: 900116, url: URL_A, datum: '2026-10-12', ende: ', zugang=kauf' })], [messung({ id: 900116, url: URL_A, datum: '2026-12-13', ton: 'en', ende: ', zugang=kauf' })])
  pruefe('gleicher Zugang: ein Beleg', gleich.belege.length === 1 && gleich.belege[0]?.checkedAt === '2026-12-13', gleich.text)
}

/* 4. Nichts streichen, was nicht ersetzt wird: die Nachbarn des ersetzten Belegs stehen unverändert da. */
{
  const vorn = messung({ id: 900106, url: URL_B, datum: '2026-10-01' })
  const mitte = messung({ id: 900107, url: URL_A, datum: '2026-11-15' })
  const hinten = messung({ id: 900108, url: URL_B, datum: '2026-10-02' })
  const r = lauf([vorn, mitte, hinten], [messung({ id: 900107, url: URL_A, datum: '2026-12-13', ton: 'en, fr-FR' })])
  pruefe('Nachbarn bleiben, Reihenfolge bleibt', r.belege.map((b) => b.anilistId).join() === '900106,900107,900108', r.text)
  pruefe('der mittlere trägt die neue Messung', r.belege[1]?.checkedAt === '2026-12-13', r.belege[1])
  pruefe('die Nachbarn sind unverändert', r.text.includes(vorn.join('\n')) && r.text.includes(hinten.join('\n')), r.text)
}

/* 4a. Nur Handfelder wandern mit; ein anderes Feld des alten Belegs gehört zur ersetzten Messung. Ohne Spanne gibt es keinen Ersatz. */
{
  const r = lauf([messung({ id: 900118, url: URL_A, datum: '2026-11-15', extra: ['  teilBereich: alt', '  sonderfolgen: [25]'] })], [messung({ id: 900118, url: URL_A, datum: '2026-12-13', ton: 'en, fr-FR' })])
  pruefe('ein Feld, das kein Handfeld ist, wandert nicht mit', r.belege.length === 1 && !('teilBereich' in (r.belege[0] ?? {})) && JSON.stringify(r.belege[0]?.sonderfolgen) === '[25]', r.text)
  const ohneSpanne = (datum: string, ton: string): string[] => {
    const z = messung({ id: 900119, url: URL_A, datum, ton })
    const von = z.indexOf('  dubRanges:')
    return [...z.slice(0, von), '  dubRanges: []', ...z.slice(z.findIndex((x) => x.startsWith('  checkedAt:')))]
  }
  const leer = lauf([ohneSpanne('2026-11-15', 'en')], [ohneSpanne('2026-12-13', 'en, fr-FR')])
  pruefe('ohne Spanne (leere dubRanges) gibt es keinen Ersatz: beide stehen', leer.belege.length === 2, leer.text)
}

/* 4b. Stehen schon zwei gleiche Belege in der Datei (Altbestand), ersetzt die Meldung nur den jüngsten; der andere wird nicht gestrichen. */
{
  const aeltester = messung({ id: 900117, url: URL_A, datum: '2026-09-01', ton: 'en' })
  const juengster = messung({ id: 900117, url: URL_A, datum: '2026-10-01', ton: 'en, de' })
  for (const alt of [[aeltester, juengster], [juengster, aeltester]]) {
    const r = lauf(alt, [messung({ id: 900117, url: URL_A, datum: '2026-12-13', ton: 'en, fr-FR' })])
    const tage = r.belege.map((b) => b.checkedAt).sort().join()
    pruefe(`zwei Altbelege (${alt[0] === aeltester ? 'älterer' : 'jüngerer'} zuerst): der jüngste wird ersetzt, der ältere bleibt`, tage === '2026-09-01,2026-12-13', r.text)
  }
}

/* 5. Zwei neue Durchsichten derselben Adresse in einem Abruf: ein Beleg, der neuere. Eine ältere Meldung ersetzt nichts. */
{
  const r = lauf([], [messung({ id: 900109, url: URL_A, datum: '2026-12-12', ton: 'en' }), messung({ id: 900109, url: URL_A, datum: '2026-12-13', ton: 'en, fr-FR' })])
  pruefe('zwei neue Durchsichten im selben Abruf: ein Beleg, der neuere', r.belege.length === 1 && r.belege[0]?.checkedAt === '2026-12-13', r.text)
  const umgekehrt = lauf([], [messung({ id: 900110, url: URL_A, datum: '2026-12-13', ton: 'en, fr-FR' }), messung({ id: 900110, url: URL_A, datum: '2026-12-12', ton: 'en' })])
  pruefe('im selben Abruf zuerst die neuere: sie bleibt', umgekehrt.belege.length === 1 && umgekehrt.belege[0]?.checkedAt === '2026-12-13', umgekehrt.text)
  const aelter = lauf([messung({ id: 900111, url: URL_A, datum: '2026-12-13', ton: 'en, fr-FR' })], [messung({ id: 900111, url: URL_A, datum: '2026-11-01', ton: 'en' })])
  pruefe('ältere Meldung ersetzt den neueren Beleg nicht und wird nicht angehängt', aelter.belege.length === 1 && aelter.belege[0]?.checkedAt === '2026-12-13', aelter.text)
  const gleich = lauf([messung({ id: 900112, url: URL_A, datum: '2026-12-13', ton: 'en' })], [messung({ id: 900112, url: URL_A, datum: '2026-12-13', ton: 'en, fr-FR' })])
  pruefe('gleiches Datum: die neue Meldung gewinnt', gleich.belege.length === 1 && String(gleich.belege[0]?.note).includes('fr-FR'), gleich.text)
}

console.log(`check-durchsicht-ersetzen: ${fehler.length ? fehler.length + ' rot' : `${faelle} Fälle grün`}`)
process.exit(fehler.length ? 1 : 0)
