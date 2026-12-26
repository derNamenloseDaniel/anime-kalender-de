import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { auslieferbarePatchnotes, MAX_TAGE, pruefePatchnotes } from '../shared/patchnotes.ts'
import { todayIso } from '../shared/time.ts'
import { doppelteUntertitel, lesePatchnotesDateien, mitDatum, PATCHNOTES_ORDNER } from './lib/patchnotes.ts'
import { einfuehrungstage, hinzufuegungenAusLog, tageAusGit } from './lib/patchnotes-datum.ts'

/** Zusicherung für `data/patchnotes/` und die Auslieferung; reale Fehlerfälle als Gegenproben. */
let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** `datum` ist ein Nachtrag (Bündeln, Umbenennen) und darf nicht nach dem Tag liegen, an dem die Datei angelegt wurde; ohne Anlagetag nichts zu prüfen. */
function pruefeDatumNachtrag(dateien: { name: string; eintrag: Record<string, unknown> }[], anlage: Map<string, string>): { fehler: string[]; geprueft: number } {
  const geprueft = dateien.filter((d) => typeof d.eintrag.datum === 'string' && anlage.has(d.name))
  const fehler = geprueft
    .filter((d) => String(d.eintrag.datum) > anlage.get(d.name)!)
    .map((d) => `${d.name}: datum ${String(d.eintrag.datum)} liegt nach dem Anlagetag ${anlage.get(d.name)}`)
  return { fehler, geprueft: geprueft.length }
}

type Anlagetage = (namen: string[]) => Map<string, string>

/**
 * Holt die Anlagetage der Dateien und prüft ihr `datum`. Lokal und in der PR-Kette (fetch-depth 0) ist die Historie vollständig;
 * im flachen Deploy-/Bestandsbau-Checkout vertieft `tageAusGit` sie erst, und scheitert das auch im zweiten Versuch, bricht `tageAusGit` ab (kein Ersatzdatum):
 * dann ist die Prüfung rot, nicht still.
 */
function datumNachtragImOrdner(dateien: { name: string; eintrag: Record<string, unknown> }[], anlagetage: Anlagetage): { fehler: string[]; geprueft: number } {
  return pruefeDatumNachtrag(dateien, anlagetage(dateien.map((d) => d.name)))
}

const dateien = lesePatchnotesDateien()
const roh = dateien.map((d) => d.eintrag)
const f = pruefePatchnotes(roh, dateien.map((d) => d.name))
pruefe('Patch-Notes: Datum parsebar, Kategorie gültig, Text ≤ 8 Wörter, keine Duplikate, höchstens 2 Highlights je Tag', f.length === 0, f)
const doppelt = doppelteUntertitel(dateien)
pruefe('Patch-Notes: kein Untertitel steht in zwei Einträgen', doppelt.length === 0, doppelt)
const nachtrag = datumNachtragImOrdner(dateien, (namen) => tageAusGit(PATCHNOTES_ORDNER, namen, todayIso()))
const mitDatumAnzahl = dateien.filter((d) => d.eintrag.datum !== undefined).length
pruefe('Patch-Notes: datum liegt nicht nach dem Anlagetag der Datei (alle Einträge mit datum geprüft)', nachtrag.fehler.length === 0 && nachtrag.geprueft === mitDatumAnzahl, { fehler: nachtrag.fehler, geprueft: nachtrag.geprueft, mitDatum: mitDatumAnzahl })

const ok = { datum: '2026-10-09', kategorie: 'feature', text: 'Neuer Knopf' }
const gegen = (name: string, eintraege: unknown[]) => pruefe(`Patch-Notes (Gegenprobe): ${name} wird gemeldet`, pruefePatchnotes(eintraege).length > 0)
gegen('ungültiges Datum', [{ ...ok, datum: '2026-13-40' }])
gegen('Datum als YAML-Datum statt Text', [{ ...ok, datum: new Date('2026-10-09') }])
gegen('unbekannte Kategorie', [{ ...ok, kategorie: 'anderes' }])
gegen('neun Wörter', [{ ...ok, text: 'eins zwei drei vier fünf sechs sieben acht neun' }])
gegen('Duplikat', [ok, ok])
gegen('derselbe Text an zwei Tagen (der Text ist der Schlüssel für den Tag)', [ok, { ...ok, datum: '2026-10-10' }])
gegen('altes live-Feld', [{ ...ok, live: true }])
pruefe('Patch-Notes (Gegenprobe): Eintrag ohne datum ist in Ordnung', pruefePatchnotes([{ kategorie: 'bugfix', text: 'Neuer Knopf' }]).length === 0)
const nachAnlage = (datum: string, tag: string) => pruefeDatumNachtrag([{ name: 'neu', eintrag: { datum, kategorie: 'bugfix', text: 'Neu' } }], new Map([['neu', tag]]))
pruefe('Patch-Notes (Gegenprobe): datum nach dem Anlagetag wird gemeldet', nachAnlage('2026-10-14', '2026-10-13').fehler.length > 0)
pruefe('Patch-Notes (Gegenprobe): datum am Anlagetag ist erlaubt', nachAnlage('2026-10-13', '2026-10-13').fehler.length === 0)
pruefe('Patch-Notes (Gegenprobe): älteres datum (Bündeln) ist erlaubt', nachAnlage('2026-10-13', '2026-10-14').fehler.length === 0)
pruefe('Patch-Notes (Gegenprobe): ohne Anlagetag (nicht eingecheckt) wird nichts geprüft', pruefeDatumNachtrag([{ name: 'neu', eintrag: ok }], new Map()).geprueft === 0)
pruefe('Patch-Notes (Gegenprobe): Eintrag ohne datum wird nicht geprüft', pruefeDatumNachtrag([{ name: 'neu', eintrag: { kategorie: 'bugfix', text: 'Neu' } }], new Map([['neu', '2026-10-13']])).geprueft === 0)
const eintragMit = (name: string, untertitel?: string) => ({ name, eintrag: { kategorie: 'bugfix', text: name, ...(untertitel === undefined ? {} : { untertitel }) } })
const zweiGleiche = doppelteUntertitel([eintragMit('a', 'Du siehst mehr'), eintragMit('b', 'Du siehst mehr'), eintragMit('c', 'Anderes'), eintragMit('d')])
pruefe('Patch-Notes (Gegenprobe): zwei Einträge mit demselben Untertitel werden mit beiden Namen gemeldet', zweiGleiche.length === 1 && zweiGleiche[0]!.includes('a, b'), zweiGleiche)
pruefe('Patch-Notes (Gegenprobe): verschiedene und fehlende Untertitel (auch mehrfach fehlend) sind erlaubt', doppelteUntertitel([eintragMit('a', 'Eins'), eintragMit('b', 'Zwei'), eintragMit('c'), eintragMit('d')]).length === 0)
// Aufrufer: reicht die Dateinamen an die Anlagetage und deren Ergebnis an die Prüfung weiter; unabhängig davon, ob der Ordner gerade Einträge mit datum hat.
const angefragt: string[][] = []
const spaeterDatum = datumNachtragImOrdner(
  [{ name: 'neu', eintrag: { datum: '2026-10-14', kategorie: 'bugfix', text: 'Neu' } }, { name: 'zweit', eintrag: { kategorie: 'bugfix', text: 'Zweit' } }],
  (namen) => {
    angefragt.push(namen)
    return new Map([['neu', '2026-10-13'], ['zweit', '2026-10-13']])
  },
)
pruefe('Patch-Notes (Aufrufer): alle Dateinamen gehen an die Anlagetage, ein zu spätes datum wird gemeldet', angefragt.length === 1 && angefragt[0]!.join() === 'neu,zweit' && spaeterDatum.fehler.length === 1 && spaeterDatum.geprueft === 1, { angefragt, spaeterDatum })
gegen('drei Highlights am Tag', [1, 2, 3].map((n) => ({ ...ok, text: `Neu ${n}`, highlight: true })))
gegen('verbotenes Wort (Debug)', [{ ...ok, text: 'Einstellungen ohne Debug-Bereich' }])
gegen('verbotenes Wort (Erweiterung) im Untertitel', [{ ...ok, untertitel: 'Erweiterung 4.24.16' }])
gegen('Link ohne Hash', [{ ...ok, link: 'https://x.de' }])
gegen('linkGrund ohne link', [{ ...ok, linkGrund: 'Beispiel' }])
gegen('leerer linkGrund', [{ ...ok, link: '#/news', linkGrund: ' ' }])
gegen('linkGrund als Zahl', [{ ...ok, link: '#/news', linkGrund: 1 }])
pruefe('Patch-Notes (Gegenprobe): linkGrund zu einem link ist in Ordnung und wird nicht ausgeliefert', pruefePatchnotes([{ ...ok, link: '#/news', linkGrund: 'Beispiel' }]).length === 0 && !JSON.stringify(auslieferbarePatchnotes([{ ...ok, link: '#/news', linkGrund: 'Beispiel' }])).includes('linkGrund'))
pruefe('Patch-Notes (Gegenprobe): drei Highlights ohne datum (Tage erst nach dem Git-Abgleich bekannt) sind noch kein Widerspruch', pruefePatchnotes([1, 2, 3].map((n) => ({ kategorie: 'feature', text: `Neu ${n}`, highlight: true }))).length === 0)
pruefe('Patch-Notes (Gegenprobe): zwei Highlights am Tag sind erlaubt', pruefePatchnotes([1, 2].map((n) => ({ ...ok, text: `Neu ${n}`, highlight: true }))).length === 0)

/**
 * Drei Highlights ohne `datum` landen nach der Datumsauflösung am selben Tag: `leseAuslieferbarePatchnotes` muss abbrechen.
 * Ein Kindprozess, weil der Zweig `process.exit(1)` ruft; ohne den Zweig liefe der Aufruf durch (Exit 0).
 */
function leseMitDreiHighlights(): { status: number | null; aus: string } {
  const ordner = mkdtempSync(`${tmpdir()}/patchnotes-highlights-`)
  try {
    for (const n of [1, 2, 3]) writeFileSync(`${ordner}/h${n}.yaml`, `kategorie: feature\ntext: Neu ${n}\nhighlight: true\n`)
    // Wegwerf-Repo über GIT_DIR/GIT_WORK_TREE: ohne Historie bräche `tageAusGit` ab, statt allen den heutigen Tag zu geben.
    const gitEnv = { ...process.env, GIT_DIR: `${ordner}/.git`, GIT_WORK_TREE: ordner }
    const gitIn = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', ...args], { env: gitEnv, stdio: 'ignore', timeout: 30_000 })
    gitIn('init', '-q')
    gitIn('add', '.')
    gitIn('commit', '-q', '-m', 'h')
    const modul = new URL('./lib/patchnotes.ts', import.meta.url).href
    const code = `import { leseAuslieferbarePatchnotes } from ${JSON.stringify(modul)}\nleseAuslieferbarePatchnotes(${JSON.stringify(ordner)})`
    const r = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '--eval', code], { encoding: 'utf8', timeout: 60_000, env: gitEnv })
    return { status: r.status, aus: `${r.stdout}${r.stderr}` }
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}
const dreiHighlights = leseMitDreiHighlights()
pruefe('Patch-Notes (Gegenprobe): drei datumslose Highlights, die am selben Tag landen, brechen das Lesen ab', dreiHighlights.status === 1 && dreiHighlights.aus.includes('3 Highlights'), dreiHighlights)

/**
 * Absicht der Auslieferung: die neuesten `MAX_TAGE` Tage vollständig und neueste zuerst, ältere Tage ausdrücklich nicht (der Dialog zeigt nicht mehr).
 * Untergrenze ist der Tag an Stelle `MAX_TAGE` der absteigenden Tageliste (oder der älteste, wenn es weniger gibt); der Ordner darf also mehr Tage haben.
 */
function fensterFehler(eingang: { datum: string; text: string }[], aus: { datum: string; text: string }[]): string[] {
  const tage = [...new Set(eingang.map((e) => e.datum))].sort().reverse()
  const untergrenze = tage[Math.min(MAX_TAGE, tage.length) - 1]!
  const soll = eingang.filter((e) => e.datum >= untergrenze).map((e) => e.text)
  const ist = aus.map((e) => e.text)
  const meldungen: string[] = []
  const fehlt = soll.filter((t) => !ist.includes(t))
  const zuviel = ist.filter((t) => !soll.includes(t))
  if (fehlt.length) meldungen.push(`im Fenster, aber nicht ausgeliefert: ${fehlt.join('|')}`)
  if (zuviel.length) meldungen.push(`älter als das Fenster, aber ausgeliefert: ${zuviel.join('|')}`)
  if (ist.length !== soll.length) meldungen.push(`${ist.length} ausgeliefert, ${soll.length} erwartet`)
  if (!aus.every((e, i) => i === 0 || aus[i - 1]!.datum >= e.datum)) meldungen.push('nicht neueste zuerst')
  return meldungen
}
// Der Text ist hier der Dateiname: Einträge mit `thema` haben keinen eigenen Text, ihr Satz kommt mehrfach vor.
const jeDatei = dateien.map((d) => ({ name: d.name, eintrag: { datum: d.eintrag.datum, kategorie: d.eintrag.kategorie, highlight: d.eintrag.highlight, text: d.name } }))
const eingang = mitDatum(jeDatei, (namen) => new Map(namen.map((n) => [n, '2026-10-10']))) as { datum: string; text: string }[]
const ausgeliefert = auslieferbarePatchnotes(eingang)
const ordnerFehler = fensterFehler(eingang, ausgeliefert)
// Ergebniszeile (der Kettenlog-Auszug greift „N von M“): Umfang des Fensters am echten Ordner, damit ein Lauf nicht nur aus ✓-Zeilen besteht.
console.log(`Patch-Notes-Fenster: ${new Set(ausgeliefert.map((e) => e.datum)).size} von ${new Set(eingang.map((e) => e.datum)).size} Tagen, ${ausgeliefert.length} von ${eingang.length} Einträgen ausgeliefert (Fenster ${MAX_TAGE} Tage).`)
pruefe('Patch-Notes: die neuesten 30 Tage des Ordners werden vollständig und neueste zuerst ausgeliefert, ältere nicht', MAX_TAGE === 30 && ordnerFehler.length === 0, ordnerFehler)
// Fixture: n aufeinanderfolgende Tage ab 2026-09-01, je Tag zwei Einträge, die Anlieferung ist nicht nach Tagen geordnet.
const tagN = (i: number) => new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10)
const fixture = (anzahlTage: number) => {
  const alle = Array.from({ length: anzahlTage }, (_, i) => [
    { datum: tagN(i), kategorie: 'bugfix', text: `T${i}b` },
    { datum: tagN(i), kategorie: 'feature', text: `T${i}f` },
  ]).flat()
  return [...alle.filter((_, i) => i % 2 === 1).reverse(), ...alle.filter((_, i) => i % 2 === 0)]
}
const mitFenster = (anzahlTage: number) => auslieferbarePatchnotes(fixture(anzahlTage))
const f30 = mitFenster(30)
const f31 = mitFenster(31)
const f45 = mitFenster(45)
pruefe('Patch-Notes (Fenster): genau 30 Tage → alle 60 Einträge, ältester Tag dabei, neuester oben', f30.length === 60 && f30.some((e) => e.text === 'T0b') && f30[0]!.datum === tagN(29), f30.length)
pruefe('Patch-Notes (Fenster): 31 Tage → 60 Einträge, der älteste Tag fehlt ganz, der neueste steht oben', f31.length === 60 && !f31.some((e) => e.datum === tagN(0)) && f31.some((e) => e.text === 'T1b') && f31[0]!.datum === tagN(30), { n: f31.length, oben: f31[0]?.datum })
pruefe('Patch-Notes (Fenster): 45 Tage → die neuesten 30 vollständig (60), nichts Älteres', f45.length === 60 && f45.every((e) => e.datum >= tagN(15)) && f45.some((e) => e.text === 'T15f'), f45.length)
pruefe('Patch-Notes (Fenster): die Prüfung meldet nichts für richtige Auslieferung bei 30, 31 und 45 Tagen', [30, 31, 45].every((n) => fensterFehler(fixture(n), mitFenster(n)).length === 0))
const vollst = fixture(31)
pruefe('Patch-Notes (Fenster, Gegenprobe): Tag vertauscht (die ältesten 60 statt der neuesten) wird gemeldet', fensterFehler(vollst, vollst.filter((e) => e.datum < tagN(30)).sort((a, b) => b.datum.localeCompare(a.datum))).some((m) => m.startsWith('im Fenster')))
pruefe('Patch-Notes (Fenster, Gegenprobe): fehlender Eintrag im Fenster wird gemeldet', fensterFehler(vollst, f31.slice(1)).some((m) => m.startsWith('im Fenster')))
pruefe('Patch-Notes (Fenster, Gegenprobe): ausgelieferter Eintrag außerhalb des Fensters wird gemeldet', fensterFehler(vollst, [...f31, vollst.find((e) => e.datum === tagN(0))!]).some((m) => m.startsWith('älter')))
pruefe('Patch-Notes (Fenster, Gegenprobe): falsche Reihenfolge wird gemeldet', fensterFehler(vollst, [...f31.slice(2), ...f31.slice(0, 2)]).includes('nicht neueste zuerst'))
const probe = auslieferbarePatchnotes([
  { datum: '2026-10-08', kategorie: 'bugfix', text: 'B' },
  { datum: '2026-10-08', kategorie: 'feature', text: 'F' },
  { datum: '2026-10-08', kategorie: 'feature', text: 'H', highlight: true },
])
pruefe('Patch-Notes: Highlight vor Feature vor Bugfix', probe.map((e) => e.text).join() === 'H,F,B', probe)

// 1750032000 = 2025-06-16 00:00 UTC, 1750118400 = ein Tag später; die neueste Hinzufügung steht oben wie im git log.
const log = '@1750118400\ndata/patchnotes/b.yaml\ndata/patchnotes/c.yaml\n\n@1750032000\ndata/patchnotes/a.yaml\ndata/patchnotes/b.yaml\n'
const hinzu = hinzufuegungenAusLog(log)
pruefe('Patch-Notes: git-Log wird in Dateiname und Berliner Tag zerlegt', hinzu.length === 4 && hinzu[0]!.name === 'b' && hinzu[0]!.tag === '2025-06-17' && hinzu[3]!.tag === '2025-06-16', hinzu)
const tage = einfuehrungstage(hinzu, ['a', 'b', 'c', 'd'])
pruefe('Patch-Notes: Tag = Commit, der die Datei angelegt hat; bei erneutem Anlegen zählt das neueste', tage.get('a') === '2025-06-16' && tage.get('b') === '2025-06-17' && tage.get('c') === '2025-06-17', [...tage])
pruefe('Patch-Notes: eine Datei, die nicht in der Historie steht (nicht eingecheckt), bekommt dort keinen Tag', !tage.has('d'))
const ergaenzt = mitDatum(
  [{ name: 'x', eintrag: { kategorie: 'bugfix', text: 'X' } }, { name: 'y', eintrag: { datum: '2026-10-01', kategorie: 'bugfix', text: 'Y' } }],
  (namen) => new Map(namen.map((n) => [n, '2026-10-11'])),
)
pruefe('Patch-Notes: fehlendes datum wird ergänzt, ein vorhandenes bleibt', ergaenzt[0]!.datum === '2026-10-11' && ergaenzt[1]!.datum === '2026-10-01', ergaenzt)
const namensProbe = pruefePatchnotes([{ ...ok, kategorie: 'anderes' }], ['mein-eintrag'])
pruefe('Patch-Notes: Meldungen nennen den Dateinamen', namensProbe.some((m) => m.startsWith('mein-eintrag:')), namensProbe)
const langProbe = pruefePatchnotes([{ ...ok, text: 'eins zwei drei vier fünf sechs sieben acht neun zehn elf' }], ['langer-eintrag'])
pruefe('Patch-Notes: zu langer Text meldet gezählte Wörter und Grenze („11 Wörter, höchstens 8“)', langProbe.some((m) => m.includes('11 Wörter, höchstens 8')), langProbe)

console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(fehler ? 1 : 0)
