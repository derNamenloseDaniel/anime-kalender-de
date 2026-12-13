/**
 * Test zu tools/cloud-abgabe.mjs (Logik mit Attrappe-Welt), tools/cloud-abgabe-welt.mjs (gh-Aufrufe mit Attrappe-gh) und
 * .github/workflows/cloud-abgabe.yml (Auslöser, Rechte, ein Schritt mit Zweigname nur über env).
 * Läuft mit `node tools/cloud-abgabe.test.mjs`, Exit ≠ 0 bei Fehlern.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import { ENDZEILE, abgabe, codeZweig, codeZweigKandidaten, hatNachtrag, lauf, liesPrText, nachtragKopf, uebergabeLoeschen } from './cloud-abgabe.mjs'
import { BAUER_KATEGORIEN } from './zweig-kategorien.mjs'
import { echteWelt, ausgabeSchreiben } from './cloud-abgabe-welt.mjs'

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${info}`)
  }
}
const gleich = (name, ist, soll) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), `ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)
const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')

// --- Attrappe-Welt ---------------------------------------------------------------------------------------------------
const SHA_A = 'aaaaaaa'.padEnd(40, '1') // 40 Zeichen wie echte Commit-sha
const SHA_B = 'bbbbbbb'.padEnd(40, '2')
const PR_MD = '<!-- titel: fix(x): Beispiel -->\n## Ursache\nText mit $(rm -rf /) und `cmd` und "Anführungszeichen"\n'
const BERICHT = 'Bericht: fertig.\nRückblick: gut.\n'

/** Welt mit Zweigen (Name → sha), Dateien je prtext-Zweig, offenen PRs und Kommentaren; jede Mutation wird in `log` festgehalten. */
function welt({ zweige = {}, dateien = {}, prs = {}, kommentare = {}, labels = {}, stufe = 1, anlegenSchlaegtFehl = false, aenderungen = 'M\tdocs/x.md\n', loeschenSchlaegtFehl = false } = {}) {
  const log = []
  const w = {
    log,
    zeile: (t) => log.push(['zeile', t]),
    datei: (zweig, name) => dateien[zweig]?.[name] ?? null,
    zweigSha: (z) => zweige[z] ?? null,
    aenderungen: (z) => {
      log.push(['aenderungen', z])
      return aenderungen
    },
    offenerPr: (z) => (prs[z] === undefined ? null : { nummer: prs[z] }),
    prAnlegen: (a) => {
      log.push(['prAnlegen', a])
      if (anlegenSchlaegtFehl) return null
      prs[a.zweig] = 77
      return { nummer: 77 }
    },
    kommentare: (nr) => kommentare[nr] ?? [],
    kommentarSchreiben: (nr, text) => {
      log.push(['kommentar', nr, text])
      kommentare[nr] = [...(kommentare[nr] ?? []), text]
    },
    // Stufe nur für die PR-Nummern dieser Welt (50, 61, 77): wer die Nummer nicht durchreicht, bekommt 9
    stufe: (nr) => ([50, 61, 77].includes(nr) ? stufe : 9),
    labels: (nr) => [...(labels[nr] ?? [])],
    labelAnlegen: (n) => log.push(['labelAnlegen', n]),
    ausgabe: (name, wert) => log.push(['ausgabe', name, wert]),
    zweigLoeschen: (z) => {
      log.push(['loeschen', z])
      if (loeschenSchlaegtFehl) throw new Error('HTTP 403')
      delete zweige[z]
    },
    labelSetzen: (nr, n) => {
      log.push(['labelSetzen', nr, n])
      labels[nr] = [...(labels[nr] ?? []), n]
    },
    labelEntfernen: (nr, n) => {
      log.push(['labelEntfernen', nr, n])
      labels[nr] = (labels[nr] ?? []).filter((l) => l !== n)
    },
  }
  // Die Beschreibung eines PR ändern gibt es nicht: jeder solche Aufruf wäre ein Fehler.
  return new Proxy(w, { get: (z, n) => (n in z || typeof n === 'symbol' || n === 'then' ? z[n] : () => { throw new Error(`unerlaubter Aufruf ${String(n)}`) }) })
}
const aufrufe = (w, art) => w.log.filter((e) => e[0] === art)
const standard = (extra = {}) => welt({ zweige: { 'fix/foo': SHA_A }, dateien: { 'prtext/foo': { 'pr.md': PR_MD, 'bericht.md': BERICHT } }, ...extra })

// --- reine Funktionen --------------------------------------------------------------------------------------------------
gleich('Titel und Zweigzeile', liesPrText('<!-- titel: A: b -->\n<!-- zweig: feat/x -->\nText'), { titel: 'A: b', zweig: 'feat/x', ziel: null, text: '<!-- titel: A: b -->\n<!-- zweig: feat/x -->\nText' })
gleich('ohne Titel', liesPrText('Text').titel, null)
gleich('Kandidaten ohne Suffix', codeZweigKandidaten('foo'), ['fix/foo'])
gleich('Kandidaten -r1', codeZweigKandidaten('foo-r1'), ['fix/foo-r1', 'fix/foo'])
gleich('Kandidaten -r1b', codeZweigKandidaten('foo-r1b'), ['fix/foo-r1b', 'fix/foo'])
gleich('Kandidaten -r12 mitten im Namen bleibt', codeZweigKandidaten('foo-r1-bar'), ['fix/foo-r1-bar'])
pruefe('Nachtragskopf mit 7 Zeichen', nachtragKopf(SHA_A) === '## Nachtrag (Cloud-Bericht, Kopf aaaaaaa)')
pruefe('hatNachtrag: gleicher Kopf', hatNachtrag(['x', `${nachtragKopf(SHA_A)}\n\nBericht`], SHA_A))
pruefe('hatNachtrag: anderer Kopf', !hatNachtrag([`${nachtragKopf(SHA_B)}\n\nBericht`], SHA_A))
pruefe('hatNachtrag: Kopf nur mitten im Kommentar zählt nicht', !hatNachtrag([`Hallo\n${nachtragKopf(SHA_A)}`], SHA_A))

// --- neuer PR --------------------------------------------------------------------------------------------------------
{
  const w = standard()
  const code = lauf(['prtext/foo'], w)
  gleich('neuer PR: Exit 0', code, 0)
  const [[, a]] = aufrufe(w, 'prAnlegen')
  gleich('neuer PR: Titel und Zweig', [a.titel, a.zweig], ['fix(x): Beispiel', 'fix/foo'])
  pruefe('neuer PR: Text = pr.md bytegleich samt $(…) und Backticks, Endzeile angehängt', a.text === `${PR_MD.replace(/\s+$/, '')}\n\n${ENDZEILE}\n`, JSON.stringify(a.text))
  const [[, nr, text]] = aufrufe(w, 'kommentar')
  pruefe('neuer PR: Bericht als Nachtrag an PR 77', nr === 77 && text === `## Nachtrag (Cloud-Bericht, Kopf aaaaaaa)\n\n${BERICHT.trimEnd()}\n`, text)
  gleich('neuer PR: Label stufe-1 und ziel-fehlerfrei (Kategorie fix) angelegt und gesetzt', [aufrufe(w, 'labelAnlegen'), aufrufe(w, 'labelSetzen')], [[['labelAnlegen', 'stufe-1'], ['labelAnlegen', 'ziel-fehlerfrei']], [['labelSetzen', 77, 'stufe-1'], ['labelSetzen', 77, 'ziel-fehlerfrei']]])
}
{
  const w = standard({ dateien: { 'prtext/foo': { 'pr.md': `${PR_MD}\n${ENDZEILE}\n`, 'bericht.md': BERICHT } } })
  lauf(['prtext/foo'], w)
  pruefe('Endzeile schon da: nicht doppelt', (aufrufe(w, 'prAnlegen')[0][1].text.match(/Generated with/g) ?? []).length === 1)
}
{
  const w = standard({ dateien: { 'prtext/foo': { 'pr.md': PR_MD } } })
  gleich('ohne bericht.md: Exit 0, kein Kommentar', [lauf(['prtext/foo'], w), aufrufe(w, 'kommentar').length], [0, 0])
}

// --- offener PR: Beschreibung nie ändern, nur Nachtrag -------------------------------------------------------------
{
  const w = standard({ prs: { 'fix/foo': 50 }, labels: { 50: ['stufe-2', 'x'] }, stufe: 0 })
  gleich('offener PR: Exit 0', lauf(['prtext/foo'], w), 0)
  gleich('offener PR: kein PR angelegt', aufrufe(w, 'prAnlegen').length, 0)
  pruefe('offener PR: Nachtrag an #50', aufrufe(w, 'kommentar').length === 1 && aufrufe(w, 'kommentar')[0][1] === 50)
  gleich('offener PR: veraltetes Label ersetzt, fremdes bleibt', [aufrufe(w, 'labelEntfernen'), aufrufe(w, 'labelSetzen')], [[['labelEntfernen', 50, 'stufe-2']], [['labelSetzen', 50, 'stufe-0']]])
}
{
  // offener PR braucht keinen Titel in pr.md
  const w = standard({ prs: { 'fix/foo': 50 }, dateien: { 'prtext/foo': { 'pr.md': 'nur Text', 'bericht.md': BERICHT } } })
  gleich('offener PR ohne Titelzeile: Exit 0', lauf(['prtext/foo'], w), 0)
}
{
  const w = standard({ prs: { 'fix/foo': 50 }, labels: { 50: ['stufe-1'] }, stufe: 1 })
  lauf(['prtext/foo'], w)
  gleich('richtiges Label schon da: nichts angelegt, gesetzt, entfernt', [aufrufe(w, 'labelAnlegen').length, aufrufe(w, 'labelSetzen').length, aufrufe(w, 'labelEntfernen').length], [0, 0, 0])
}

// --- Suffix -r1 ----------------------------------------------------------------------------------------------------------
{
  const w = welt({ zweige: { 'fix/foo': SHA_A }, dateien: { 'prtext/foo-r1': { 'pr.md': PR_MD, 'bericht.md': BERICHT } }, prs: { 'fix/foo': 50 } })
  gleich('Suffix -r1 findet fix/foo', lauf(['prtext/foo-r1'], w), 0)
  pruefe('Suffix -r1: Nachtrag an den PR des Rumpf-Zweigs', aufrufe(w, 'kommentar')[0]?.[1] === 50)
}
{
  const w = welt({ zweige: { 'fix/foo': SHA_A }, dateien: { 'prtext/foo-r1b': { 'pr.md': PR_MD, 'bericht.md': BERICHT } } })
  lauf(['prtext/foo-r1b'], w)
  gleich('Suffix -r1b: PR für fix/foo', aufrufe(w, 'prAnlegen')[0]?.[1].zweig, 'fix/foo')
}
{
  const w = welt({ zweige: { 'fix/foo-r1': SHA_B }, dateien: { 'prtext/foo-r1': { 'pr.md': PR_MD, 'bericht.md': BERICHT } } })
  lauf(['prtext/foo-r1'], w)
  gleich('vorhandener Zweig mit vollem Namen gilt', aufrufe(w, 'prAnlegen')[0]?.[1].zweig, 'fix/foo-r1')
}

// --- Zweigzeile ------------------------------------------------------------------------------------------------------
{
  const w = welt({ zweige: { 'feat/x': SHA_A, 'fix/foo': SHA_B }, dateien: { 'prtext/foo': { 'pr.md': `<!-- zweig: feat/x -->\n${PR_MD}`, 'bericht.md': BERICHT } } })
  lauf(['prtext/foo'], w)
  gleich('Zeile zweig: gilt vor fix/<auftrag> (auch bei zwei vorhandenen Zweigen)', aufrufe(w, 'prAnlegen')[0]?.[1].zweig, 'feat/x')
  pruefe('Kopf-sha stammt vom Zweig der Zeile', aufrufe(w, 'kommentar')[0]?.[2].startsWith('## Nachtrag (Cloud-Bericht, Kopf aaaaaaa)'))
}

// --- Exit 2: nie raten ----------------------------------------------------------------------------------------------------
function exit2(name, w, args, muster, geschrieben = []) {
  const code = lauf(args, w)
  const meldung = aufrufe(w, 'zeile').map((e) => e[1]).join('\n')
  pruefe(`${name}: Exit 2`, code === 2, `Exit ${code}`)
  pruefe(`${name}: Meldung ${muster}`, muster.test(meldung), meldung)
  const schreibend = w.log.filter((e) => ['prAnlegen', 'kommentar', 'labelSetzen', 'labelEntfernen'].includes(e[0])).map((e) => e[0])
  gleich(`${name}: geschrieben`, schreibend, geschrieben)
}
exit2('Code-Zweig fehlt', welt({ dateien: { 'prtext/foo': { 'pr.md': PR_MD, 'bericht.md': BERICHT } } }), ['prtext/foo'], /kein Code-Zweig gefunden \(gesucht: fix\/foo\)/)
exit2('Code-Zweig mehrdeutig', welt({ zweige: { 'fix/foo': SHA_A, 'fix/foo-r1': SHA_B }, dateien: { 'prtext/foo-r1': { 'pr.md': PR_MD, 'bericht.md': BERICHT } } }), ['prtext/foo-r1'], /mehrdeutig \(fix\/foo-r1, fix\/foo\)/)
exit2('Zeile zweig: ohne Zweig', welt({ zweige: { 'fix/foo': SHA_A }, dateien: { 'prtext/foo': { 'pr.md': `<!-- zweig: feat/weg -->\n${PR_MD}`, 'bericht.md': BERICHT } } }), ['prtext/foo'], /feat\/weg.*existiert nicht/)
for (const z of ['main', 'prtext/anderer', 'daten/x', 'a..b', 'x y', 'x;rm']) {
  exit2(`Zeile zweig: ${z} abgewiesen`, welt({ zweige: { [z]: SHA_A, 'fix/foo': SHA_B }, dateien: { 'prtext/foo': { 'pr.md': `<!-- zweig: ${z} -->\n${PR_MD}`, 'bericht.md': BERICHT } } }), ['prtext/foo'], /unzulässigen Zweig/)
}
exit2('Zeile ziel: unbekannt', standard({ dateien: { 'prtext/foo': { 'pr.md': `<!-- ziel: schnell -->\n${PR_MD}`, 'bericht.md': BERICHT } } }), ['prtext/foo'], /Zeile ziel: in pr\.md: „schnell“ unbekannt/)
{
  // Zeile ziel: überschreibt den Vorsatz (fix → fehlerfrei); schnell-live hat keinen eigenen Vorsatz
  const w = standard({ dateien: { 'prtext/foo': { 'pr.md': `<!-- ziel: schnell-live -->\n${PR_MD}`, 'bericht.md': BERICHT } } })
  lauf(['prtext/foo'], w)
  gleich('Zeile ziel: schnell-live gesetzt', aufrufe(w, 'labelSetzen').map((e) => e[2]), ['stufe-1', 'ziel-schnell-live'])
}
// Kategorien (10.12.2026): jede Bauer-Kategorie gilt, Automatik und Fremdes nicht; ohne Zeile bleibt der Standard fix/<auftrag> gültig (oben)
for (const k of Object.keys(BAUER_KATEGORIEN)) {
  const w = welt({ zweige: { [`${k}/x`]: SHA_A }, dateien: { 'prtext/foo': { 'pr.md': `<!-- titel: ${k}: x -->\n<!-- zweig: ${k}/x -->\nText\n`, 'bericht.md': BERICHT } } })
  gleich(`Zeile zweig: ${k}/x gilt`, codeZweig('foo', `${k}/x`, w), `${k}/x`)
}
for (const z of ['bilder/x', 'patchnotes/x', 'notbetrieb/x', 'wip/x', 'plan/x', 'task/x', 'doku/x', 'meinzweig', 'feat/']) {
  const w = welt({ zweige: { [z]: SHA_A, 'fix/foo': SHA_B }, dateien: { 'prtext/foo': { 'pr.md': `<!-- zweig: ${z} -->\n${PR_MD}`, 'bericht.md': BERICHT } } })
  exit2(`Zeile zweig: ${z} → Liste und Beispiel`, w, ['prtext/foo'], /abgelehnt.*Erlaubt ist <kategorie>\/<thema>.*feat, fix, data, pipeline, ci, config, docs, test, refactor, chore.*git branch -m config\//)
}
exit2('pr.md fehlt', welt({ zweige: { 'fix/foo': SHA_A } }), ['prtext/foo'], /pr\.md fehlt/)
exit2('kein Titel und kein PR', standard({ dateien: { 'prtext/foo': { 'pr.md': 'nur Text', 'bericht.md': BERICHT } } }), ['prtext/foo'], /keine erste Zeile <!-- titel/)
exit2('kein prtext-Zweig', welt(), ['fix/foo'], /kein prtext-Zweig/)
exit2('leerer Auftrag', welt(), ['prtext/'], /kein prtext-Zweig/)
exit2('kein Argument', welt(), [], /Aufruf/)
{
  const w = welt()
  lauf([], w)
  gleich('kein Argument: genau die Aufruf-Zeile, nichts weiter', aufrufe(w, 'zeile').map((e) => e[1]), ['Aufruf: node tools/cloud-abgabe.mjs <prtext/auftrag> | --loeschen <prtext/auftrag> <sha>'])
}
exit2('Zeichen im Zweignamen', welt(), ['prtext/a b'], /kein prtext-Zweig/)
exit2('Code-Zweig fehlt: beide Kandidaten genannt', welt({ dateien: { 'prtext/foo-r1': { 'pr.md': PR_MD, 'bericht.md': BERICHT } } }), ['prtext/foo-r1'], /gesucht: fix\/foo-r1, fix\/foo\)/)
exit2('Abruffehler der Welt', new Proxy(standard(), { get: (z, n) => (n === 'zweigSha' ? () => { throw new Error('HTTP 500') } : z[n]) }), ['prtext/foo'], /HTTP 500/)

// --- Protokollzeile und Stufe 2 ---------------------------------------------------------------------------------------
gleich('Zeile neuer PR', abgabe('prtext/foo', standard({ stufe: 2 })), 'PR angelegt #77 (fix/foo, Kopf aaaaaaa): Nachtrag geschrieben; Label stufe-2')
gleich('Zeile offener PR, Nachtrag lag vor', abgabe('prtext/foo', standard({ prs: { 'fix/foo': 50 }, kommentare: { 50: [`${nachtragKopf(SHA_A)}\nx`] } })), 'offener PR #50 (fix/foo, Kopf aaaaaaa): Nachtrag lag schon vor; Label stufe-1')
gleich('Zeile ohne Bericht', abgabe('prtext/foo', standard({ dateien: { 'prtext/foo': { 'pr.md': PR_MD, 'bericht.md': '  \n' } } })), 'PR angelegt #77 (fix/foo, Kopf aaaaaaa): ohne bericht.md; Label stufe-1')
{
  const w = standard({ stufe: 2 })
  lauf(['prtext/foo'], w)
  gleich('Stufe 2: Label stufe-2', aufrufe(w, 'labelSetzen'), [['labelSetzen', 77, 'stufe-2'], ['labelSetzen', 77, 'ziel-fehlerfrei']])
}

// --- doppelter Push ---------------------------------------------------------------------------------------------------
{
  const w = standard()
  lauf(['prtext/foo'], w)
  const nachPr = w.log.length
  gleich('zweiter Lauf: Exit 0', lauf(['prtext/foo'], w), 0)
  gleich('zweiter Lauf: kein weiterer PR, kein Kommentar', [aufrufe(w, 'prAnlegen').length, aufrufe(w, 'kommentar').length], [1, 1])
  pruefe('zweiter Lauf meldet „Nachtrag lag schon vor“', aufrufe(w, 'zeile').at(-1)[1].includes('Nachtrag lag schon vor'), String(nachPr))
}
{
  // drei Kommentare, der passende Kopf in der Mitte: nichts posten; nur ein fremder Kopf: posten
  const mitte = standard({ prs: { 'fix/foo': 50 }, kommentare: { 50: [`${nachtragKopf(SHA_B)}\nalt`, `${nachtragKopf(SHA_A)}\nbericht`, 'Hallo'] } })
  lauf(['prtext/foo'], mitte)
  gleich('Kopf in der Mitte der Kommentare: kein neuer', aufrufe(mitte, 'kommentar').length, 0)
  const fremd = standard({ prs: { 'fix/foo': 50 }, kommentare: { 50: [`${nachtragKopf(SHA_B)}\nalt`, 'Hallo', 'noch einer'] } })
  lauf(['prtext/foo'], fremd)
  gleich('nur ein fremder Kopf vorhanden: neuer Nachtrag', aufrufe(fremd, 'kommentar').length, 1)
}
{
  // neuer Kopf nach einer Nachbesserung am Code-Zweig: wieder ein Nachtrag
  const w = standard({ prs: { 'fix/foo': 50 }, kommentare: { 50: [`${nachtragKopf(SHA_A)}\nalt`] } })
  w.zweigSha = (z) => (z === 'fix/foo' ? SHA_B : null)
  lauf(['prtext/foo'], w)
  pruefe('neuer Kopf: neuer Nachtrag mit neuem sha', aufrufe(w, 'kommentar')[0]?.[2].startsWith('## Nachtrag (Cloud-Bericht, Kopf bbbbbbb)'))
}
{
  // zwei Abgaben gleichzeitig: Anlegen meldet „existiert“ (422), danach Nachtragsweg am dann offenen PR
  const prs = {}
  const w = standard({ prs, anlegenSchlaegtFehl: true })
  let lesen = 0
  const offen = w.offenerPr
  w.offenerPr = (z) => (++lesen === 1 ? offen(z) : z === 'fix/foo' ? { nummer: 61 } : null)
  gleich('422 beim Anlegen: Exit 0', lauf(['prtext/foo'], w), 0)
  pruefe('422: Nachtrag am PR 61 statt zweitem PR', aufrufe(w, 'kommentar')[0]?.[1] === 61)
  const w2 = standard({ anlegenSchlaegtFehl: true })
  exit2('422 und kein PR auffindbar', w2, ['prtext/foo'], /nicht anlegbar/, ['prAnlegen'])
}
{
  const w = standard({ stufe: 7 })
  w.stufe = () => 7
  exit2('unbekannte Stufe', w, ['prtext/foo'], /Prüfstufe „7“ unbekannt/, ['prAnlegen', 'kommentar'])
}

// --- gh-Anschluss (Attrappe-gh) --------------------------------------------------------------------------------------
function ghAttrappe(antworten) {
  const aufrufeGh = []
  const gh = (args, eingabe) => {
    aufrufeGh.push({ args, eingabe })
    const a = antworten.find((x) => x.passt(args))
    if (!a) throw new Error(`unerwarteter gh-Aufruf ${args.join(' ')}`)
    if (a.fehler) throw Object.assign(new Error(a.fehler), { stderr: a.fehler })
    return a.antwort ?? ''
  }
  return { gh, aufrufeGh }
}
const R = 'derNamenloseDaniel/anime-kalender-de'
const mitPfad = (teil) => (args) => args.some((x) => String(x).includes(teil))
{
  const { gh } = ghAttrappe([
    { passt: mitPfad('contents/pr.md?ref=prtext%2Ffoo'), antwort: PR_MD },
    { passt: mitPfad('contents/bericht.md'), fehler: 'gh: Not Found (HTTP 404)' },
    { passt: mitPfad('contents/kaputt.md'), fehler: 'gh: Server Error (HTTP 500)' },
  ])
  const w = echteWelt({ gh, repo: R })
  pruefe('datei: Inhalt', w.datei('prtext/foo', 'pr.md') === PR_MD)
  pruefe('datei: 404 → null', w.datei('prtext/foo', 'bericht.md') === null)
  let wirft = false
  try {
    w.datei('prtext/foo', 'kaputt.md')
  } catch {
    wirft = true
  }
  pruefe('datei: HTTP 500 wirft (nie still „fehlt“)', wirft)
}
{
  const { gh, aufrufeGh } = ghAttrappe([
    { passt: mitPfad('git/ref/heads/fix/foo'), antwort: `${SHA_A}\n` },
    { passt: mitPfad('git/ref/heads/fix/weg'), fehler: 'gh: Not Found (HTTP 404)' },
    { passt: mitPfad('git/ref/heads/fix/boese'), fehler: 'gh: Forbidden (HTTP 403)' },
  ])
  const w = echteWelt({ gh, repo: R })
  pruefe('zweigSha: sha', w.zweigSha('fix/foo') === SHA_A)
  pruefe('zweigSha: Pfad mit Schrägstrich, exakter Ref', aufrufeGh[0].args[1] === `repos/${R}/git/ref/heads/fix/foo`, aufrufeGh[0].args[1])
  pruefe('zweigSha: 404 → null', w.zweigSha('fix/weg') === null)
  let wirft = false
  try {
    w.zweigSha('fix/boese')
  } catch {
    wirft = true
  }
  pruefe('zweigSha: 403 wirft', wirft)
}
{
  // aenderungen: Compare-Schnittstelle gegen main, Zweig kodiert, jq-Ausdruck liefert `A<Tab>Pfad`/`M<Tab>Pfad`
  const { gh, aufrufeGh } = ghAttrappe([{ passt: mitPfad('compare/main...fix/foo?per_page=100'), antwort: 'A\tdata/patchnotes/x.yaml\nM\tweb/src/a.tsx\n' }])
  const w = echteWelt({ gh, repo: R })
  pruefe('aenderungen: Antwort der Schnittstelle unverändert', w.aenderungen('fix/foo') === 'A\tdata/patchnotes/x.yaml\nM\tweb/src/a.tsx\n')
  pruefe('aenderungen: Compare gegen main mit Zweig als Pfad, jq mit Status → A/M', aufrufeGh[0].args[1] === `repos/${R}/compare/main...fix/foo?per_page=100` && aufrufeGh[0].args.includes('--jq') && /added.*"A".*"M"/.test(aufrufeGh[0].args.at(-1)), JSON.stringify(aufrufeGh[0].args))
}
{
  const treffer = [
    { number: 1, head: { ref: 'fix/foo-anders', repo: { full_name: R } } },
    { number: 2, head: { ref: 'fix/foo', repo: { full_name: 'fremder/fork' } } },
    { number: 3, head: { ref: 'fix/foo', repo: { full_name: R } } },
  ]
  const { gh, aufrufeGh } = ghAttrappe([{ passt: mitPfad('pulls?state=open'), antwort: JSON.stringify(treffer) }])
  const w = echteWelt({ gh, repo: R })
  pruefe('offenerPr: exakter Zweig im eigenen Repo (Mitte), nicht Fork, nicht Namensanfang', w.offenerPr('fix/foo')?.nummer === 3)
  pruefe('offenerPr: head=Besitzer:Zweig kodiert', aufrufeGh[0].args[1].includes('head=derNamenloseDaniel%3Afix%2Ffoo'), aufrufeGh[0].args[1])
}
// Basis neuer PRs (Prüfer A6, PR 5628): Schalter tools/zug-aktiv.json auf main → zug; aus, fehlt → main; kaputt, Abruffehler → wirft, kein POST.
const SCHALTER_PFAD = `repos/${R}/contents/tools/zug-aktiv.json?ref=main`
const schalterAntwort = (antwort) => ({ passt: (a) => a.includes(SCHALTER_PFAD) && a.includes('Accept: application/vnd.github.raw'), ...antwort })
const basisFall = (name, schalter, soll) => {
  const { gh, aufrufeGh } = ghAttrappe([schalterAntwort(schalter), { passt: (a) => a.includes('POST') && mitPfad('/pulls')(a), antwort: JSON.stringify({ number: 91 }) }])
  const w = echteWelt({ gh, repo: R })
  let r
  try {
    r = w.prAnlegen({ titel: 'T "x" $(y)', text: PR_MD, zweig: 'fix/foo' })
  } catch (e) {
    r = `wirft: ${e.message}`
  }
  const post = aufrufeGh.find((a) => a.args.includes('POST'))
  gleich(`prAnlegen, ${name}`, [typeof r === 'string' ? 'wirft' : r.nummer, post ? JSON.parse(post.eingabe).base : 'kein POST'], soll)
  return { aufrufeGh, post }
}
{
  const { aufrufeGh, post } = basisFall('Schalter aus → POST pulls mit base main', { antwort: '{\n  "aktiv": false\n}\n' }, [91, 'main'])
  const nutz = JSON.parse(post.eingabe)
  gleich('prAnlegen: Nutzlast über stdin, Text bytegleich, Kopf', [nutz.title, nutz.body === PR_MD, nutz.head], ['T "x" $(y)', true, 'fix/foo'])
  pruefe('prAnlegen: kein Text im Argument', !post.args.some((x) => String(x).includes('rm -rf')))
  pruefe('prAnlegen: Schalter vor dem POST gelesen', aufrufeGh[0].args.includes(SCHALTER_PFAD) && aufrufeGh[1] === post, aufrufeGh.map((a) => a.args.join(' ')))
}
basisFall('Schalter an → POST pulls mit base zug', { antwort: '{\n  "aktiv": true\n}\n' }, [91, 'zug'])
basisFall('Schalter "true" als Text → main (nur true zählt)', { antwort: '{ "aktiv": "true" }' }, [91, 'main'])
basisFall('Schalterdatei fehlt (404) → main', { fehler: 'gh: Not Found (HTTP 404)' }, [91, 'main'])
basisFall('Schalter unlesbar (HTTP 502) → wirft, kein POST', { fehler: 'gh: Bad Gateway (HTTP 502)' }, ['wirft', 'kein POST'])
basisFall('Schalter kaputtes JSON → wirft, kein POST', { antwort: '{ aktiv' }, ['wirft', 'kein POST'])
{
  let n = 0
  const gh422 = (args) => {
    if (args.includes(SCHALTER_PFAD)) return '{ "aktiv": false }'
    n++
    throw Object.assign(new Error('gh: Validation Failed (HTTP 422)'), { stderr: 'A pull request already exists for x:fix/foo.' })
  }
  pruefe('prAnlegen: 422 „existiert“ → null, ein Versuch', echteWelt({ gh: gh422, repo: R }).prAnlegen({ titel: 't', text: 'x', zweig: 'fix/foo' }) === null && n === 1)
  let wirft = false
  let posts = 0
  const ghAnders = (args) => {
    if (args.includes(SCHALTER_PFAD)) return '{ "aktiv": false }'
    posts++
    throw Object.assign(new Error('HTTP 422'), { stderr: 'No commits between main and fix/foo' })
  }
  try {
    echteWelt({ gh: ghAnders, repo: R }).prAnlegen({ titel: 't', text: 'x', zweig: 'fix/foo' })
  } catch {
    wirft = true
  }
  pruefe('prAnlegen: anderer 422 (kein Unterschied zu main) wirft, nach genau einem POST', wirft && posts === 1)
  n = 0
  try {
    echteWelt({ gh: () => { n++; throw new Error('HTTP 502') }, repo: R }).kommentarSchreiben(5, 'x')
  } catch {
    /* erwartet */
  }
  pruefe('Kommentar schreiben: nie wiederholt', n === 1)
}
{
  const zeilen = [JSON.stringify('erste\nzeile'), JSON.stringify('zweiter'), '']
  const { gh } = ghAttrappe([{ passt: mitPfad('issues/5/comments'), antwort: zeilen.join('\n') }])
  gleich('kommentare: mehrzeilige Bodies als @json', echteWelt({ gh, repo: R }).kommentare(5), ['erste\nzeile', 'zweiter'])
}
{
  const { gh, aufrufeGh } = ghAttrappe([
    { passt: mitPfad('labels/stufe-1'), antwort: '{}' },
    { passt: mitPfad('labels/stufe-0'), fehler: 'gh: Not Found (HTTP 404)' },
    { passt: (a) => a.includes('POST') && a[3] === `repos/${R}/labels`, antwort: '{}' },
    { passt: (a) => a.includes('DELETE'), fehler: 'gh: Not Found (HTTP 404)' },
  ])
  const w = echteWelt({ gh, repo: R })
  w.labelAnlegen('stufe-1')
  gleich('labelAnlegen: vorhanden → kein POST', aufrufeGh.filter((a) => a.args.includes('POST')).length, 0)
  w.labelAnlegen('stufe-0')
  const post = aufrufeGh.find((a) => a.args.includes('POST'))
  pruefe('labelAnlegen: fehlt → POST mit Name', JSON.parse(post.eingabe).name === 'stufe-0')
  w.labelEntfernen(5, 'stufe-2')
  pruefe('labelEntfernen: 404 ist kein Fehler', true)
}
{
  const { gh } = ghAttrappe([])
  const w = echteWelt({ gh, repo: R, stufeAus: (args) => (args[1] === 'tools/pr-stufe.mjs' && args[2] === '12' ? '{"stufe":0}' : 'kaputt') })
  pruefe('stufe: ruft pr-stufe mit der PR-Nummer, liest JSON', w.stufe(12) === 0)
  pruefe('stufe: unlesbare Ausgabe gilt als 2 (fail closed)', w.stufe(13) === 2)
}
{
  const zeilen = []
  let wirft = false
  try {
    echteWelt({ repo: 'kein repo', zeile: (t) => zeilen.push(t) })
  } catch {
    wirft = true
  }
  pruefe('ungültiges Repo wirft', wirft)
}

// --- Aufrufformen am Kindprozess (Attrappe für execFileSync): Argumente, Nutzlast, Frist, Puffer -----------------------------
{
  const aufruf = []
  const antworten = new Map()
  const ausfuehren = (befehl, args, opt) => {
    aufruf.push({ befehl, args, opt })
    const a = antworten.get(args.join(' '))
    if (a instanceof Error) throw a
    return a ?? ''
  }
  const fehler404 = Object.assign(new Error('gh: Not Found (HTTP 404)'), { stderr: 'HTTP 404' })
  const fehler500 = Object.assign(new Error('gh: Server Error (HTTP 500)'), { stderr: 'HTTP 500' })
  const w = echteWelt({ ausfuehren, repo: R })
  const letzter = () => aufruf.at(-1)
  const wirft = (f) => {
    try {
      f()
      return false
    } catch {
      return true
    }
  }

  w.kommentarSchreiben(5, 'T "x"')
  gleich('Kommentar: Befehl und Argumente', [letzter().befehl, letzter().args], ['gh', ['api', '-X', 'POST', `repos/${R}/issues/5/comments`, '--input', '-']])
  gleich('Kommentar: Nutzlast, Kodierung, Frist 30 s, Puffer 64 MiB, ohne Fenster', [letzter().opt.input, letzter().opt.encoding, letzter().opt.timeout, letzter().opt.maxBuffer, letzter().opt.windowsHide], [JSON.stringify({ body: 'T "x"' }), 'utf8', 30000, 67108864, true])
  w.zweigSha('fix/foo')
  pruefe('Lesen ohne stdin: kein input', !('input' in letzter().opt))

  w.labelSetzen(5, 'stufe-1')
  gleich('labelSetzen: Pfad und Nutzlast', [letzter().args, letzter().opt.input], [['api', '-X', 'POST', `repos/${R}/issues/5/labels`, '--input', '-'], JSON.stringify({ labels: ['stufe-1'] })])

  antworten.set(`api repos/${R}/issues/5/labels?per_page=100 --paginate --jq .[].name`, 'stufe-1\n\nx\n')
  gleich('labels: Zeilen ohne leere', w.labels(5), ['stufe-1', 'x'])
  antworten.set(`api repos/${R}/issues/5/comments?per_page=100 --paginate --jq .[] | .body | @json`, `${JSON.stringify('a')}\n${JSON.stringify('b')}\n`)
  gleich('kommentare: Aufruf mit Seitenabruf', w.kommentare(5), ['a', 'b'])

  antworten.set(`api repos/${R}/labels/stufe-2`, fehler404)
  w.labelAnlegen('stufe-2')
  gleich('labelAnlegen stufe-2: POST labels mit Farbe und Beschreibung', [letzter().args, JSON.parse(letzter().opt.input)], [['api', '-X', 'POST', `repos/${R}/labels`, '--input', '-'], { name: 'stufe-2', color: 'd93f0b', description: 'Prüfstufe (tools/pr-stufe.mjs), gesetzt von cloud-abgabe' }])
  antworten.set(`api repos/${R}/labels/stufe-0`, fehler404)
  antworten.set(`api repos/${R}/labels/stufe-1`, fehler404)
  w.labelAnlegen('stufe-0')
  pruefe('Farbe stufe-0', JSON.parse(letzter().opt.input).color === '0e8a16')
  w.labelAnlegen('stufe-1')
  pruefe('Farbe stufe-1', JSON.parse(letzter().opt.input).color === 'fbca04')
  antworten.set(`api repos/${R}/labels/stufe-9`, fehler500)
  pruefe('labelAnlegen: HTTP 500 wirft, legt nichts an', wirft(() => w.labelAnlegen('stufe-9')) && letzter().args[2] === undefined)
  const vorher = aufruf.length
  antworten.set(`api repos/${R}/labels/vorhanden`, '{}')
  w.labelAnlegen('vorhanden')
  gleich('labelAnlegen: vorhanden, ein einziger Aufruf', aufruf.length - vorher, 1)

  w.labelEntfernen(5, 'stufe 2')
  gleich('labelEntfernen: DELETE, Name kodiert', letzter().args, ['api', '-X', 'DELETE', `repos/${R}/issues/5/labels/stufe%202`])
  antworten.set(`api -X DELETE repos/${R}/issues/5/labels/stufe-0`, fehler500)
  pruefe('labelEntfernen: HTTP 500 wirft', wirft(() => w.labelEntfernen(5, 'stufe-0')))
  antworten.set(`api -X DELETE repos/${R}/issues/5/labels/stufe-1`, fehler404)
  pruefe('labelEntfernen: 404 still', !wirft(() => w.labelEntfernen(5, 'stufe-1')))

  antworten.set(`api -X POST repos/${R}/pulls --input -`, '{"number":5}')
  antworten.set(`api -H Accept: application/vnd.github.raw repos/${R}/contents/tools/zug-aktiv.json?ref=main`, '{\n  "aktiv": true\n}\n')
  w.prAnlegen({ titel: 'T', text: 'X', zweig: 'fix/foo' })
  gleich('prAnlegen: Pfad', letzter().args, ['api', '-X', 'POST', `repos/${R}/pulls`, '--input', '-'])
  gleich('prAnlegen: Schalter an auf main → Nutzlast mit base zug', JSON.parse(letzter().opt.input).base, 'zug')
  antworten.set('tools/pr-stufe.mjs 12', '{"stufe":1}')
  pruefe('stufe: node mit Frist 90 s, Puffer 16 MiB', w.stufe(12) === 1 && letzter().befehl === process.execPath && letzter().opt.timeout === 90000 && letzter().opt.maxBuffer === 16777216 && letzter().opt.encoding === 'utf8', JSON.stringify(letzter()))
  antworten.set('tools/pr-stufe.mjs 13', fehler500)
  pruefe('stufe: Fehler gilt als 2', w.stufe(13) === 2)
}

// --- Übergabezweig löschen (E158, 10.12.2026): Abgabe meldet den Stand, `--loeschen` löscht nur auf diesem Stand --------------------------------
const mitUebergabe = (extra = {}) => standard({ ...extra, zweige: { 'fix/foo': SHA_A, 'prtext/foo': SHA_B, ...(extra.zweige ?? {}) } })
const meldungen = (w) => aufrufe(w, 'zeile').map((e) => e[1]).join(' | ')
{
  const w = mitUebergabe()
  gleich('Abgabe (neuer PR): Exit 0, Ausgabe uebergabe-sha = gelesener Stand, selbst kein Löschen', [lauf(['prtext/foo'], w), aufrufe(w, 'ausgabe'), aufrufe(w, 'loeschen').length], [0, [['ausgabe', 'uebergabe-sha', SHA_B]], 0])
}
{
  const w = mitUebergabe({ prs: { 'fix/foo': 50 } })
  gleich('Abgabe (Nachtrag am offenen PR): Ausgabe gesetzt', [lauf(['prtext/foo'], w), aufrufe(w, 'kommentar').length, aufrufe(w, 'ausgabe')], [0, 1, [['ausgabe', 'uebergabe-sha', SHA_B]]])
  const w2 = mitUebergabe({ prs: { 'fix/foo': 50 }, kommentare: { 50: [`${nachtragKopf(SHA_A)}\nx`] } })
  gleich('Abgabe (Nachtrag lag schon vor): Ausgabe gesetzt', [lauf(['prtext/foo'], w2), aufrufe(w2, 'kommentar').length, aufrufe(w2, 'ausgabe').length], [0, 0, 1])
  const w3 = mitUebergabe({ dateien: { 'prtext/foo': { 'pr.md': PR_MD } } })
  gleich('Abgabe (ohne bericht.md): Ausgabe gesetzt', [lauf(['prtext/foo'], w3), aufrufe(w3, 'ausgabe').length], [0, 1])
}
{
  // jeder Exit 2 meldet keine Ausgabe: der Folge-Job läuft nicht, der Zweig bleibt
  const faelle = [
    ['Code-Zweig fehlt', welt({ zweige: { 'prtext/foo': SHA_B }, dateien: { 'prtext/foo': { 'pr.md': PR_MD } } })],
    ['pr.md fehlt', welt({ zweige: { 'fix/foo': SHA_A, 'prtext/foo': SHA_B } })],
    ['Patch-Notes-Pflicht verletzt', mitUebergabe({ aenderungen: 'A\tdata/curated/x/teil-01.yaml\n' })],
    ['PR nicht anlegbar', mitUebergabe({ anlegenSchlaegtFehl: true })],
    ['Welt wirft', new Proxy(mitUebergabe(), { get: (z, n) => (n === 'offenerPr' ? () => { throw new Error('HTTP 500') } : z[n]) })],
  ]
  for (const [name, w] of faelle) gleich(`Exit 2 (${name}): keine Ausgabe, kein Löschen`, [lauf(['prtext/foo'], w), w.log.filter((e) => ['ausgabe', 'loeschen'].includes(e[0])).length], [2, 0])
}
{
  // Nachbesserung während der Abgabe: gemeldet wird der Stand von VOR der Abgabe (der Löschlauf sieht dann den neuen Stand und lässt den Zweig stehen)
  const w = mitUebergabe()
  let gelesen = 0
  w.zweigSha = ((echt) => (z) => (z === 'prtext/foo' ? (++gelesen === 1 ? SHA_B : SHA_A) : echt(z)))(w.zweigSha)
  lauf(['prtext/foo'], w)
  gleich('Ausgabe: Stand von vor der Abgabe, nicht der von danach', aufrufe(w, 'ausgabe'), [['ausgabe', 'uebergabe-sha', SHA_B]])
}
{
  const w = standard()
  lauf(['prtext/foo'], w)
  gleich('Zweig nicht lesbar (Attrappe: null): Ausgabe leer, der Folge-Job läuft nicht', aufrufe(w, 'ausgabe'), [['ausgabe', 'uebergabe-sha', '']])
}
{
  const w = mitUebergabe()
  gleich('--loeschen mit gleichem Stand: Exit 0, Zweig gelöscht', [lauf(['--loeschen', 'prtext/foo', SHA_B], w), aufrufe(w, 'loeschen'), w.zweigSha('prtext/foo')], [0, [['loeschen', 'prtext/foo']], null])
  pruefe('--loeschen: Protokollzeile', /Übergabezweig gelöscht$/.test(meldungen(w)), meldungen(w))
  pruefe('--loeschen: Code-Zweig bleibt', w.zweigSha('fix/foo') === SHA_A)
}
{
  const w = mitUebergabe()
  gleich('--loeschen: Zweig inzwischen bewegt (Nachbesserung) → Exit 0, bleibt, Meldung', [lauf(['--loeschen', 'prtext/foo', SHA_A], w), aufrufe(w, 'loeschen').length, /hat sich bewegt .*bleibt stehen/.test(meldungen(w)), w.zweigSha('prtext/foo')], [0, 0, true, SHA_B])
}
{
  const w = standard()
  gleich('--loeschen: Zweig schon weg → Exit 0, kein Löschaufruf', [lauf(['--loeschen', 'prtext/foo', SHA_B], w), aufrufe(w, 'loeschen').length, /war schon weg/.test(meldungen(w))], [0, 0, true])
}
{
  const w = mitUebergabe({ loeschenSchlaegtFehl: true })
  gleich('--loeschen scheitert (HTTP 403): Exit 0, gelbe Meldung, Zweig bleibt', [lauf(['--loeschen', 'prtext/foo', SHA_B], w), /^::warning title=Übergabezweig bleibt stehen::prtext\/foo nicht gelöscht: HTTP 403/m.test(meldungen(w)), w.zweigSha('prtext/foo')], [0, true, SHA_B])
}
for (const [name, args] of [
  ['fremder Zweig', ['--loeschen', 'fix/foo', SHA_A]],
  ['main', ['--loeschen', 'main', SHA_A]],
  ['nur prtext/', ['--loeschen', 'prtext/', SHA_A]],
  ['Zweig mit ..', ['--loeschen', 'prtext/a..b', SHA_A]],
  ['Zeichen im Namen', ['--loeschen', 'prtext/a b', SHA_A]],
  ['sha zu kurz', ['--loeschen', 'prtext/foo', 'abc']],
  ['sha leer', ['--loeschen', 'prtext/foo', '']],
  ['sha mit Zusatz', ['--loeschen', 'prtext/foo', `${SHA_B} --force`]],
  ['ohne sha', ['--loeschen', 'prtext/foo']],
  ['zu viele Argumente', ['--loeschen', 'prtext/foo', SHA_B, 'x']],
]) {
  const w = mitUebergabe()
  gleich(`--loeschen ${name}: Exit 2, nichts gelöscht, nichts gelesen`, [lauf(args, w), w.log.filter((e) => e[0] === 'loeschen').length, w.zweigSha('prtext/foo')], [2, 0, SHA_B])
}
{
  // Nachbesserung: derselbe Zweigname kommt mit neuem Kopf zurück und wird wieder abgegeben und gelöscht
  const w = mitUebergabe()
  lauf(['prtext/foo'], w)
  lauf(['--loeschen', 'prtext/foo', SHA_B], w)
  gleich('Nachbesserung: Zweig nach der ersten Abgabe gelöscht', w.zweigSha('prtext/foo'), null)
  const SHA_C = 'ccccccc'.padEnd(40, '3')
  w.zweigSha = ((alt) => (z) => (z === 'prtext/foo' || z === 'fix/foo' ? SHA_C : alt(z)))(w.zweigSha)
  w.zweigLoeschen = (z) => w.log.push(['loeschen', z])
  gleich('Nachbesserung: zweite Abgabe Exit 0, Nachtrag mit neuem Kopf, neue Ausgabe', [lauf(['prtext/foo'], w), aufrufe(w, 'kommentar').at(-1)[2].startsWith('## Nachtrag (Cloud-Bericht, Kopf ccccccc)'), aufrufe(w, 'ausgabe').at(-1)], [0, true, ['ausgabe', 'uebergabe-sha', SHA_C]])
  gleich('Nachbesserung: zweiter Löschlauf löscht den neu angelegten Zweig', [lauf(['--loeschen', 'prtext/foo', SHA_C], w), aufrufe(w, 'loeschen').length], [0, 2])
}
gleich('uebergabeLoeschen: gleicher Stand → löscht', (() => { const w = mitUebergabe(); return [uebergabeLoeschen('prtext/foo', SHA_B, w), aufrufe(w, 'loeschen').length] })(), ['Übergabezweig gelöscht', 1])
gleich('uebergabeLoeschen: anderer Stand → bleibt', (() => { const w = mitUebergabe(); return [uebergabeLoeschen('prtext/foo', SHA_A, w), aufrufe(w, 'loeschen').length] })(), ['Übergabezweig hat sich bewegt (Nachbesserung), bleibt stehen', 0])

// --- gh-Anschluss: Löschen und Ausgabe ------------------------------------------------------------------------------------------
{
  const aufruf = []
  const antworten = new Map()
  const ausfuehren = (befehl, args, opt) => {
    aufruf.push({ befehl, args, opt })
    const a = antworten.get(args.join(' '))
    if (a instanceof Error) throw a
    return a ?? ''
  }
  const wirft = (f) => {
    try {
      f()
      return false
    } catch {
      return true
    }
  }
  const w = echteWelt({ ausfuehren, repo: R })
  w.zweigLoeschen('prtext/foo-r1')
  gleich('zweigLoeschen: DELETE git/refs/heads/<zweig>', [aufruf.at(-1).befehl, aufruf.at(-1).args], ['gh', ['api', '-X', 'DELETE', `repos/${R}/git/refs/heads/prtext/foo-r1`]])
  const vorher = aufruf.length
  pruefe('zweigLoeschen: fremder Zweig (fix/foo, main, zug, daten/x, claude/x) wirft, kein gh-Aufruf', ['fix/foo', 'main', 'zug', 'daten/x', 'claude/x', 'prtext'].every((z) => wirft(() => w.zweigLoeschen(z))) && aufruf.length === vorher)
  antworten.set(`api -X DELETE repos/${R}/git/refs/heads/prtext/weg`, Object.assign(new Error('gh: Not Found (HTTP 404)'), { stderr: 'HTTP 404' }))
  pruefe('zweigLoeschen: 404 (schon weg) still', !wirft(() => w.zweigLoeschen('prtext/weg')))
  antworten.set(`api -X DELETE repos/${R}/git/refs/heads/prtext/gesperrt`, Object.assign(new Error('gh: Forbidden (HTTP 403)'), { stderr: 'HTTP 403' }))
  pruefe('zweigLoeschen: 403 wirft', wirft(() => w.zweigLoeschen('prtext/gesperrt')))
  const datei = join(tmpdir(), `cloud-abgabe-ausgabe-${process.pid}.txt`)
  rmSync(datei, { force: true })
  const mitDatei = echteWelt({ ausfuehren, repo: R, ausgabeDatei: datei })
  mitDatei.ausgabe('uebergabe-sha', SHA_B)
  mitDatei.ausgabe('zweite', 'x')
  gleich('ausgabe: Zeile name=wert je Aufruf, angehängt', readFileSync(datei, 'utf8'), `uebergabe-sha=${SHA_B}\nzweite=x\n`)
  pruefe('ausgabe: Wert mit Zeilenumbruch wirft (keine eingeschleusten Ausgaben)', wirft(() => mitDatei.ausgabe('a', 'x\nb=1')) && readFileSync(datei, 'utf8').split('\n').length === 3)
  rmSync(datei, { force: true })
  pruefe('ausgabe: ohne Datei (undefined, leer) still, wirft nicht', !wirft(() => ausgabeSchreiben(undefined, 'a', 'b')) && !wirft(() => ausgabeSchreiben('', 'a', 'b')))
}

// --- Prozess: Exit-Code und Meldung -----------------------------------------------------------------------------------
for (const [args, muster] of [[[], /Aufruf/], [['fix/foo'], /kein prtext-Zweig/]]) {
  const p = spawnSync(process.execPath, [join(wurzel, 'tools/cloud-abgabe.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, GITHUB_REPOSITORY: 'a/b', GH_TOKEN: '' }, timeout: 30000, windowsHide: true })
  pruefe(`Prozess ${JSON.stringify(args)}: Exit 2`, p.status === 2, `Exit ${p.status} ${p.stderr}`)
  pruefe(`Prozess ${JSON.stringify(args)}: Meldung`, muster.test(p.stdout), p.stdout)
}
{
  const p = spawnSync(process.execPath, [join(wurzel, 'tools/cloud-abgabe.mjs'), 'prtext/x'], { encoding: 'utf8', env: { ...process.env, GITHUB_REPOSITORY: 'kein repo' }, timeout: 30000, windowsHide: true })
  pruefe('Prozess: ungültiges Repo → Exit 2 mit Meldung', p.status === 2 && /FEHLER: GITHUB_REPOSITORY ungültig/.test(p.stdout), `Exit ${p.status} ${p.stdout}`)
}

// --- Workflow ---------------------------------------------------------------------------------------------------------
{
  const text = readFileSync(join(wurzel, '.github/workflows/cloud-abgabe.yml'), 'utf8')
  const wf = parse(text)
  const job = wf.jobs.abgeben
  gleich('Workflow: Auslöser push prtext/** und workflow_dispatch', [wf.on.push, Object.keys(wf.on)], [{ branches: ['prtext/**'] }, ['push', 'workflow_dispatch']])
  gleich('Workflow: GITHUB_TOKEN nur lesend', wf.permissions, { contents: 'read' })
  gleich('Workflow: zwei Jobs, abgeben und loeschen', Object.keys(wf.jobs), ['abgeben', 'loeschen'])
  gleich('Workflow: Abgabe-Job ohne eigene Rechte (erbt contents: read), meldet die Ausgabe sha', [job.permissions, job.outputs], [undefined, { sha: '${{ steps.abgabe.outputs.uebergabe-sha }}' }])
  const lj = wf.jobs.loeschen
  gleich('Workflow: loeschen: braucht abgeben, nur bei Erfolg und nicht leerer sha', [lj.needs, lj.if], ['abgeben', "${{ needs.abgeben.result == 'success' && needs.abgeben.outputs.sha != '' }}"])
  gleich('Workflow: loeschen darf schreiben (contents: write), nur dort', [lj.permissions, job.permissions], [{ contents: 'write' }, undefined])
  const ls = lj.steps.find((s) => s.name === 'Übergabezweig löschen')
  gleich('Workflow: loeschen: run ohne Ausdruck, Zweig und sha über env, Token des Laufs', [ls.run, ls.env.ZWEIG, ls.env.SHA, ls.env.GH_TOKEN], ['node tools/cloud-abgabe.mjs --loeschen "$ZWEIG" "$SHA"', '${{ github.event.inputs.zweig || github.ref_name }}', '${{ needs.abgeben.outputs.sha }}', '${{ github.token }}'])
  pruefe('Workflow: loeschen sieht weder App-Token noch Secrets', !JSON.stringify(lj).includes('steps.app') && !JSON.stringify(lj).includes('secrets.') && !lj.steps.some((s) => String(s.uses ?? '').includes('create-github-app-token')))
  pruefe('Workflow: Abgabe-Schritt hat die id abgabe (Ausgabe), Zweig nur über env', job.steps.find((s) => s.name === 'Abgabe verarbeiten').id === 'abgabe')
  const checkout = job.steps[0]
  pruefe('Workflow: Checkout von main ohne gespeicherte Anmeldung', checkout.uses === 'actions/checkout@v4' && checkout.with.ref === 'main' && checkout.with['persist-credentials'] === false)
  const app = job.steps.find((s) => s.id === 'app')
  gleich('Workflow: App-Token ohne contents: write (kein Merge)', Object.keys(app.with).filter((k) => k.startsWith('permission-')).sort().map((k) => `${k}=${app.with[k]}`), ['permission-contents=read', 'permission-pull-requests=write'])
  const schritt = job.steps.find((s) => s.name === 'Abgabe verarbeiten')
  pruefe('Workflow: Zweigname nur über env, run ohne Ausdruck', schritt.run === 'node tools/cloud-abgabe.mjs "$ZWEIG"' && !job.steps.some((s) => String(s.run ?? '').includes('${{')))
  pruefe('Workflow: kein weiterer Schritt sieht das Token', job.steps.filter((s) => JSON.stringify(s).includes('steps.app.outputs')).length === 1)
  gleich('Workflow: Gruppe je Zweig, nie abbrechen', [wf.concurrency.group.includes('github.event.inputs.zweig || github.ref'), wf.concurrency['cancel-in-progress']], [true, false])
}

// --- Patch-Notes-Pflicht vor dem Anlegen (Cloud-Welle 5130–5146, 27.11.2026; Auflage A1 des Prüfers an PR 5212) ------------------------------------
{
  const mitZeile = (zeile) => ({ 'prtext/foo': { 'pr.md': `${PR_MD}${zeile}\n`, 'bericht.md': BERICHT } })
  const SICHTBAR = 'A\tdata/curated/ein-satz-handlung/teil-01.yaml\n'
  const lauft = (extra) => {
    const w = standard(extra)
    const code = lauf(['prtext/foo'], w)
    return { w, code, meldung: w.log.filter((e) => e[0] === 'zeile').map((e) => e[1]).join(' | ') }
  }
  const ohne = lauft({ aenderungen: SICHTBAR })
  pruefe('Patch Notes: sichtbare Änderung ohne Zeile → Exit 2, kein PR, Meldung nennt die Pflicht', ohne.code === 2 && aufrufe(ohne.w, 'prAnlegen').length === 0 && /Patch-Notes-Pflicht/.test(ohne.meldung) && /FEHLER/.test(ohne.meldung), ohne.meldung)
  const klammer = lauft({ aenderungen: SICHTBAR, dateien: mitZeile('Patch Notes: keine (Daten noch nicht eingebunden)') })
  pruefe('Patch Notes: „keine (Grund)“ statt „keine – Grund“ → Exit 2, kein PR (Form der Wellen-PRs)', klammer.code === 2 && aufrufe(klammer.w, 'prAnlegen').length === 0, klammer.meldung)
  const ohneKlasse = lauft({ aenderungen: SICHTBAR, dateien: mitZeile('Patch Notes: keine – Daten ohne Einbindung') })
  pruefe('Patch Notes: Grund ohne Klasse (Daten …) bei sichtbarer Änderung → Exit 2', ohneKlasse.code === 2 && aufrufe(ohneKlasse.w, 'prAnlegen').length === 0, ohneKlasse.meldung)
  const gut = lauft({ aenderungen: SICHTBAR, dateien: mitZeile('Patch Notes: keine – intern: Datei wird von nichts gelesen') })
  pruefe('Patch Notes: „keine – <Klasse>: Grund“ → PR angelegt', gut.code === 0 && aufrufe(gut.w, 'prAnlegen').length === 1, gut.meldung)
  pruefe('Patch Notes: Änderungen werden für den Code-Zweig der Abgabe abgefragt', JSON.stringify(aufrufe(gut.w, 'aenderungen')) === '[["aenderungen","fix/foo"]]', JSON.stringify(aufrufe(gut.w, 'aenderungen')))
  const neueDatei = lauft({ aenderungen: `${SICHTBAR}A\tdata/patchnotes/ein-satz.yaml\n` })
  pruefe('Patch Notes: neue Datei in data/patchnotes/ genügt ohne Zeile', neueDatei.code === 0 && aufrufe(neueDatei.w, 'prAnlegen').length === 1, neueDatei.meldung)
  const geaendert = lauft({ aenderungen: `${SICHTBAR}M\tdata/patchnotes/alt.yaml\n` })
  pruefe('Patch Notes: geänderte (nicht neue) Patchnote-Datei genügt nicht', geaendert.code === 2, geaendert.meldung)
  const unsichtbar = lauft({ aenderungen: 'M\tdocs/wissen/betrieb.md\nM\ttools/x.mjs\n' })
  pruefe('Patch Notes: nur Doku und Werkzeug → keine Zeile nötig', unsichtbar.code === 0 && aufrufe(unsichtbar.w, 'prAnlegen').length === 1, unsichtbar.meldung)
  const offen = lauft({ aenderungen: SICHTBAR, prs: { 'fix/foo': 50 } })
  pruefe('Patch Notes: bei offenem PR kein Anlegen und keine Prüfung (nur Nachtrag)', offen.code === 0 && aufrufe(offen.w, 'prAnlegen').length === 0, offen.meldung)
  // Seit 10.12.2026 nimmt die Abgabe keinen Zweig claude/… mehr an (Vorsatz nicht in tools/zweig-kategorien.mjs): kein stilles Anlegen, nie raten.
  const ausgenommen = lauft({ aenderungen: SICHTBAR, zweige: { 'claude/foo': SHA_A }, dateien: { 'prtext/foo': { 'pr.md': `<!-- titel: fix(x): Beispiel -->\n<!-- zweig: claude/foo -->\nText\n`, 'bericht.md': BERICHT } } })
  pruefe('Zweig claude/… (nicht in der Kategorienliste) → Exit 2, kein PR', ausgenommen.code === 2 && aufrufe(ausgenommen.w, 'prAnlegen').length === 0 && /Zweig „claude\/foo“ abgelehnt/.test(ausgenommen.meldung), ausgenommen.meldung)
  const mehrere = lauft({ aenderungen: `M\tdocs/a.md\nM\ttools/b.mjs\n${SICHTBAR}` })
  pruefe('Patch Notes: sichtbare Datei in der dritten Zeile wird erkannt (alle Zeilen zählen)', mehrere.code === 2 && aufrufe(mehrere.w, 'prAnlegen').length === 0, mehrere.meldung)
  const datenTitel = (zeile) => ({ 'prtext/foo': { 'pr.md': `<!-- titel: fix(data): Beispiel -->\nText\n${zeile}\n`, 'bericht.md': BERICHT } })
  const ohneWirkung = lauft({ aenderungen: SICHTBAR, dateien: datenTitel('Patch Notes: keine – intern: kein sichtbarer Unterschied') })
  pruefe('Patch Notes: Titel fix(data) verlangt die gemessene Wirkung („0 Titel …“) in der Zeile', ohneWirkung.code === 2 && aufrufe(ohneWirkung.w, 'prAnlegen').length === 0, ohneWirkung.meldung)
  const mitWirkung = lauft({ aenderungen: SICHTBAR, dateien: datenTitel('Patch Notes: keine – intern: 0 Titel ändern sich') })
  pruefe('Patch Notes: Titel fix(data) mit „0 Titel …“ → PR angelegt', mitWirkung.code === 0 && aufrufe(mitWirkung.w, 'prAnlegen').length === 1, mitWirkung.meldung)
  const vertagt = 'Patch Notes: vertagt – wirkt erst nach dem nächsten Lauf'
  const ohneVorrat = lauft({ aenderungen: SICHTBAR, dateien: mitZeile(vertagt) })
  pruefe('Patch Notes: „vertagt“ ohne Entwurf unter vorrat/ → Exit 2', ohneVorrat.code === 2 && aufrufe(ohneVorrat.w, 'prAnlegen').length === 0, ohneVorrat.meldung)
  const mitVorrat = lauft({ aenderungen: `${SICHTBAR}A\tdata/patchnotes/vorrat/ein-satz.yaml\n`, dateien: mitZeile(vertagt) })
  pruefe('Patch Notes: „vertagt“ mit neuem Entwurf unter vorrat/ → PR angelegt', mitVorrat.code === 0 && aufrufe(mitVorrat.w, 'prAnlegen').length === 1, mitVorrat.meldung)
}

console.log(`cloud-abgabe.test: ${anzahl} Prüfungen, ${fehler} Fehler`)
process.exit(fehler === 0 ? 0 : 1)
