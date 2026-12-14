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
  pruefe('durchsichtSchluessel: Spannen sortiert', durchsichtSchluessel({ anilistId: 1, platform: 'p', url: 'u', dubRanges: [{ from: 5, to: 6 }, { from: 1, to: 1 }] }) === '1|p|u|1-1;5-6|#')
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

/* 0b. Zerlegung und Ersatz im Einzelnen: Text bleibt Zeichen für Zeichen, wo nichts ersetzt wird; Datum, Handfelder, Reihenfolge im Abruf. */
{
  const kopf = '# Kopf der Datei\n\n# --- Aus dem Browser gemeldet, abgeholt am 2026-11-15 ---\n\n'
  const a = messung({ id: 900130, url: URL_A, datum: '2026-11-15', extra: ['  # Bonus', '  sonderfolgen: [25]'] })
  const b = messung({ id: 900131, url: URL_B, datum: '2026-11-15' })
  const texte = [`${kopf}${a.join('\n')}\n\n\n${b.join('\n')}\n`, `${a.join('\n')}\n# Zwischenkommentar\n${b.join('\n')}`, `${a.join('\n')}\n\n${b.join('\n')}\n\n`, '', '# nur Kommentar\n']
  pruefe('ohne Ersatz bleibt der Text Zeichen für Zeichen gleich (fünf Formen, mit/ohne Schlussumbruch)', texte.every((t) => ersetzeGleicheDurchsicht(t, []).text === t), texte.map((t) => ersetzeGleicheDurchsicht(t, []).text === t))
  const ersetzt = ersetzeGleicheDurchsicht(texte[0]!, [[...messung({ id: 900130, url: URL_A, datum: '2026-12-13', ton: 'de' }), '']])
  const neuA = messung({ id: 900130, url: URL_A, datum: '2026-12-13', ton: 'de', extra: ['  # Bonus', '  sonderfolgen: [25]'] })
  pruefe('Ersatz mit Kopf: Kopfzeilen, Abstände, Handfeld samt Kommentar und der Beleg dahinter, Zeichen für Zeichen', ersetzt.text === `${kopf}${neuA.join('\n')}\n\n\n${b.join('\n')}\n` && ersetzt.ersetzt === 1, ersetzt.text)
  const mitLeerzeile = ['- anilistId: 900132', '  platform: disneyplus', `  url: ${URL_A}`, '  dubRanges:', '    - from: 1', '      to: 25', '  note: |', '    Zeile eins', '', '    Zeile drei', "  checkedAt: '2026-11-15'"]
  const leer = ersetzeGleicheDurchsicht(mitLeerzeile.join('\n') + '\n', [messung({ id: 900132, url: URL_A, datum: '2026-12-13', ton: 'de' })])
  pruefe('ein Beleg mit Leerzeile im Text wird ganz ersetzt, kein Rest bleibt', leer.ersetzt === 1 && (yaml.load(leer.text) as Beleg[]).length === 1 && !leer.text.includes('Zeile drei'), leer.text)
  const unquotiert = (tag: string) => messung({ id: 900133, url: URL_A, datum: '2026-11-15' }).map((z) => z.replace("'2026-11-15'", tag))
  const jung = ersetzeGleicheDurchsicht(unquotiert('2026-12-13').join('\n') + '\n', [unquotiert('2026-11-15')])
  pruefe('Datum ohne Anführungszeichen (YAML liest es als Datum): die ältere Meldung wird verworfen', jung.verworfen === 1 && jung.ersetzt === 0 && jung.uebrig.length === 0, jung)
  const frisch = ersetzeGleicheDurchsicht(unquotiert('2026-11-15').join('\n') + '\n', [unquotiert('2026-12-13').map((z) => z.replace('en, ja', 'de'))])
  pruefe('Datum ohne Anführungszeichen: die neuere Meldung ersetzt', frisch.ersetzt === 1 && frisch.verworfen === 0 && frisch.text.includes('2026-12-13'), frisch)
  const gleichTag = ersetzeGleicheDurchsicht(unquotiert('2026-12-13').join('\n') + '\n', [messung({ id: 900133, url: URL_A, datum: '2026-12-13', ton: 'de' })])
  pruefe('Datum ohne Anführungszeichen gegen Datum mit: derselbe Tag zählt als gleich, die Meldung ersetzt', gleichTag.ersetzt === 1 && gleichTag.verworfen === 0, gleichTag)
  const frueherTag = ersetzeGleicheDurchsicht(unquotiert('2026-12-13').join('\n') + '\n', [messung({ id: 900133, url: URL_A, datum: '2026-11-01', ton: 'de' })])
  pruefe('Datum ohne Anführungszeichen gegen früheres Datum mit: die Meldung wird verworfen', frueherTag.verworfen === 1 && frueherTag.ersetzt === 0, frueherTag)
  const ohneAdresse = durchsichtSchluessel({ anilistId: 1, platform: 'p', dubRanges: [{ from: 1, to: 2 }] })
  pruefe('durchsichtSchluessel: jede der drei Angaben fehlt einzeln', ohneAdresse === null && durchsichtSchluessel({ platform: 'p', url: 'u', dubRanges: [{ from: 1, to: 2 }] }) === null && durchsichtSchluessel({ anilistId: 1, url: 'u', dubRanges: [{ from: 1, to: 2 }] }) === null)
  pruefe('handZeilen: Kommentar vor einem fremden Feld gehört nicht zum nächsten Handfeld', JSON.stringify(handZeilen(['- a: 1', '  # zum Titel', '  title: x', '  sonderfolgen: [1]'], {})) === '["  sonderfolgen: [1]"]')
  const aufEnde = ersetzeGleicheDurchsicht(['- anilistId: 900134', '  url: u', '  platform: disneyplus', '  dubRanges: [{from: 1, to: 2}]', '  sonderfolgen: [2]'].join('\n') + '\n', [['- anilistId: 900134', '  url: u', '  platform: disneyplus', '  dubRanges: [{from: 1, to: 2}]']])
  pruefe('ohne checkedAt in der neuen Messung kommen die Handfelder ans Ende des Blocks', aufEnde.ersetzt === 1 && aufEnde.text.endsWith('  dubRanges: [{from: 1, to: 2}]\n  sonderfolgen: [2]\n'), aufEnde.text)
  const kaputtImAlten = ersetzeGleicheDurchsicht('- anilistId: [\n  dubRanges: x\n', [])
  pruefe('unlesbarer Block in der Datei wird gemeldet (mit erster Zeile, einzeilig), nicht ersetzt', kaputtImAlten.ungelesen.length === 1 && kaputtImAlten.ungelesen[0]!.startsWith('- anilistId: [: ') && kaputtImAlten.ungelesen[0]!.includes('flow collection') && !kaputtImAlten.ungelesen[0]!.includes('\n'), kaputtImAlten.ungelesen)
  const kaputtNeu = ersetzeGleicheDurchsicht('', [['- anilistId: [', '  url: x']])
  pruefe('unlesbarer neuer Block: Meldung beginnt mit seiner ersten Zeile', kaputtNeu.ungelesen[0]?.startsWith('- anilistId: [: ') === true, kaputtNeu.ungelesen)
  /* Im selben Abruf mehrere Durchsichten derselben Adresse zu einem vorhandenen Beleg. */
  const alt = messung({ id: 900135, url: URL_A, datum: '2026-11-15' }).join('\n') + '\n'
  const m = (tag: string, ton: string) => messung({ id: 900135, url: URL_A, datum: tag, ton })
  const erg = (neue: string[][], vorhanden = alt) => {
    const r = ersetzeGleicheDurchsicht(vorhanden, neue)
    return { r, belege: yaml.load(r.text) as Beleg[] }
  }
  const e1 = erg([m('2026-12-13', 'de'), m('2026-12-12', 'fr')])
  pruefe('zwei Meldungen zu einem Altbeleg, die neuere zuerst: sie bleibt, die ältere wird verworfen', e1.belege.length === 1 && e1.belege[0]?.checkedAt === '2026-12-13' && e1.r.verworfen === 1, e1.r.text)
  const e2 = erg([m('2026-12-12', 'fr'), m('2026-12-13', 'de')])
  pruefe('zwei Meldungen zu einem Altbeleg, die ältere zuerst: die neuere gewinnt', e2.belege.length === 1 && e2.belege[0]?.checkedAt === '2026-12-13' && e2.r.ersetzt === 2, e2.r.text)
  const e3 = erg([m('2026-12-11', 'a'), m('2026-12-13', 'b'), m('2026-12-12', 'c')], '')
  pruefe('drei neue Meldungen derselben Adresse ohne Altbeleg: eine, die neueste', e3.r.uebrig.length === 1 && e3.r.uebrig[0]!.join('\n').includes('2026-12-13') && e3.r.verworfen === 1, e3.r)
  const e4 = erg([m('2026-12-13', 'a'), m('2026-12-13', 'b')], '')
  pruefe('zwei Meldungen gleichen Datums ohne Altbeleg: die spätere gewinnt', e4.r.uebrig.length === 1 && e4.r.uebrig[0]!.join('\n').includes('Tonspuren: b'), e4.r)
  const gleichAlt = messung({ id: 900135, url: URL_A, datum: '2026-11-15', ton: 'x' }).join('\n') + '\n\n' + m('2026-11-15', 'y').join('\n') + '\n'
  const e5 = erg([m('2026-12-13', 'z')], gleichAlt)
  pruefe('zwei Altbelege gleichen Datums: der spätere in der Datei wird ersetzt', e5.belege.length === 2 && String(e5.belege[0]?.note).includes('Tonspuren: x') && String(e5.belege[1]?.note).includes('Tonspuren: z'), e5.r.text)
}

/* 0c. Ein neuer Block, der nur im Zusammenhang der Datei lesbar ist (Verweis auf einen Anker weiter oben): Warnung, kein Ersatzversuch, Beleg wird angehängt. */
{
  const alt = ['- anilistId: 900140', '  platform: disneyplus', `  url: ${URL_A}`, '  dubRanges: &spanne', '    - from: 1', '      to: 25', "  checkedAt: '2026-11-15'"]
  const neu = ['- anilistId: 900141', '  platform: disneyplus', `  url: ${URL_B}`, '  dubRanges: *spanne', "  checkedAt: '2026-12-13'"]
  const ordner = mkdtempSync(join(tmpdir(), 'durchsicht-anker-'))
  try {
    const datei = join(ordner, 'dub-confirmed.yaml')
    writeFileSync(datei, alt.join('\n') + '\n')
    const meldungen: string[] = []
    haengeBelegeAn({ datei, zeilen: neu, heute: '2026-12-14', log: () => {}, warn: (t) => meldungen.push(t), faellig: new Map() })
    const belege = yaml.load(readFileSync(datei, 'utf8')) as Beleg[]
    pruefe('Block mit Anker-Verweis: Warnung mit erster Zeile, Beleg trotzdem angehängt', belege.length === 2 && meldungen.some((t) => t.startsWith('Beleg nicht lesbar, ohne Ersatzprüfung angehängt: - anilistId: 900141: ')), meldungen)
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

/* 1. Gleiche Adresse, gleicher Bereich, andere Notiz: genau ein Beleg, und zwar der neuere (zwei Titel). */
for (const id of [900101, 900102]) {
  const r = lauf([messung({ id, url: URL_A, datum: '2026-11-15', ton: 'en, ja' })], [messung({ id, url: URL_A, datum: '2026-12-13', ton: 'en, fr-FR' })])
  const meine = r.belege.filter((b) => b.anilistId === id)
  pruefe(`${id}: gleiche Adresse und gleicher Bereich ergeben einen Beleg`, meine.length === 1, r.text)
  pruefe(`${id}: es ist der neuere (Datum und Notiz)`, meine[0]?.checkedAt === '2026-12-13' && String(meine[0]?.note).includes('fr-FR'), meine)
  pruefe(`${id}: der Lauf meldet den Ersatz im Log, nichts über entfernte Belege`, r.log.includes('1 Beleg(e) durch die neuere Durchsicht derselben Adresse und desselben Bereichs ersetzt') && !r.log.some((t) => t.includes('belege-entfernt')), r.log)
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
  pruefe('die verworfene Meldung steht im Log, ein Ersatz nicht', aelter.log.includes('1 Meldung(en) älter als der vorhandene Beleg derselben Adresse und desselben Bereichs — nicht angehängt') && !aelter.log.some((t) => t.includes('ersetzt')), aelter.log)
  const gleich = lauf([messung({ id: 900112, url: URL_A, datum: '2026-12-13', ton: 'en' })], [messung({ id: 900112, url: URL_A, datum: '2026-12-13', ton: 'en, fr-FR' })])
  pruefe('gleiches Datum: die neue Meldung gewinnt', gleich.belege.length === 1 && String(gleich.belege[0]?.note).includes('fr-FR'), gleich.text)
}

console.log(`check-durchsicht-ersetzen: ${fehler.length ? fehler.length + ' rot' : `${faelle} Fälle grün`}`)
process.exit(fehler.length ? 1 : 0)
