/** Tests für tools/pr-vorpruefung.mjs: Gegenproben der mechanischen Prüfer-Regeln. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { botPfadeNoetig, botPfadeRot } from './pr-vorpruefung-bot-pfade.mjs'
import { basisZweigVon, eingabeVon, LEER_MELDUNG, existiertIn, genanntePfade, hinweiseVon, istErwaehnt, istVermerkt, fundeImDiff, listenRot, prtextRot, uhrBetroffen, vorpruefe } from './pr-vorpruefung.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}
const lauf = (e) =>
  vorpruefe({ neu: [], zweig: 'speed/x', existiert: (p) => p === 'tools/alt.mjs', ...e })
const rot = (e) => lauf(e).rot.length > 0

// Zusammengesetzt, damit check:cache-register den Beispielpfad nicht für einen echten Zugriff hält.
const CACHE = ['data', 'cache', 'x.json'].join('/')
const PN = 'Patch Notes: keine – Werkzeug'
pruefe('Text nennt alle Dateien → grün', !rot({ dateien: ['tools/a.mjs'], text: `tools/a.mjs neu. ${PN}` }))
pruefe('Datei nicht erwähnt → rot', rot({ dateien: ['tools/a.mjs', 'tools/b.mjs'], text: 'Nur a.mjs wird neu.' }))
pruefe('Elternordner zählt als Bereich', !rot({ dateien: ['tools/a.mjs', 'tools/b.mjs'], text: 'Neu in tools/.' }))
pruefe('Tiefer Ordner ohne Slash-Ende zählt', !rot({ dateien: ['docs/wissen/x.md'], text: 'Doku in docs/wissen' }))
pruefe('Wort „tools“ allein ist kein Bereich', rot({ dateien: ['tools/a.mjs'], text: 'Werkzeuge für tools.' }))
pruefe('Test-Datei über Kernnamen', !rot({ dateien: ['tools/foo-bar.test.mjs'], text: 'Test foo-bar neu' }))
pruefe('leerer Text → rot', rot({ dateien: ['docs/a.md'], text: '  ' }))
pruefe('leerer Text ohne Dateien → rot mit Meldung „leer“', lauf({ dateien: [], text: ' ' }).rot.join().includes('leer'))
pruefe('erfundene Datei im Text → rot', rot({ dateien: ['docs/a.md'], text: 'docs/a.md und tools/erfunden.mjs' }))
// Pfade, die der PR selbst abschafft (N-104): gelöscht im Diff oder mit Vermerkwort in derselben Zeile; ohne Vermerk bleibt der fehlende Pfad rot.
const FEHLT = 'tools/erfunden.mjs'
const mitZeile = (zeile) => ({ dateien: ['docs/a.md'], text: `docs/a.md\n${zeile}` })
pruefe('Gelöschter Pfad im Diff (Status D) → grün', !rot({ dateien: ['docs/a.md', FEHLT], text: `docs/a.md und ${FEHLT}` }))
pruefe('Zweiter gelöschter Pfad im Diff → grün', !rot({ dateien: ['docs/a.md', 'public/data/anilist-ak.json'], text: 'docs/a.md, public/data/anilist-ak.json' }))
pruefe('Pfad mit „entfällt“ in derselben Zeile → grün', !rot(mitZeile(`${FEHLT} entfällt.`)))
pruefe('Pfad mit „fällt weg“ → grün', !rot(mitZeile(`Es fällt weg: ${FEHLT}`)))
pruefe('Pfad mit „gelöscht“ (Wörter aus wissen-pfade) → grün', !rot(mitZeile(`${FEHLT} ist gelöscht`)))
pruefe('Pfad mit „entfernt“, großer Anfang „Entfällt“ → grün', !rot(mitZeile(`Entfernt: ${FEHLT}`)) && !rot(mitZeile(`Entfällt: ${FEHLT}`)))
pruefe('Pfad ohne Vermerk bleibt rot', rot(mitZeile(`Dazu ${FEHLT}.`)))
pruefe('Vermerk in anderer Zeile zählt nicht → rot', rot(mitZeile(`${FEHLT} neu.\nAnderes entfällt.`)))
pruefe('Pfad in zwei Zeilen, nur eine mit Vermerk → rot', rot(mitZeile(`${FEHLT} entfällt.\nSiehe ${FEHLT}.`)))
pruefe('Wortteil „entfällt“ in „unentfällt“ zählt nicht → rot', rot(mitZeile(`${FEHLT} unentfällt`)))
pruefe('istVermerkt: Pfad kommt im Text nicht vor → nein', istVermerkt(FEHLT, 'entfällt') === false && istVermerkt(FEHLT, `${FEHLT} entfällt`) === true)
pruefe('„fällt wegen“ ist kein Vermerk → rot', rot(mitZeile(`${FEHLT} fällt wegen Umbau auf`)))
pruefe('Existierender Pfad mit Vermerk → grün, ohne Vermerk nur gelb', !rot(mitZeile('tools/alt.mjs entfällt.')) && lauf(mitZeile('tools/alt.mjs entfällt.')).gelb.length === 0 && lauf(mitZeile('tools/alt.mjs.')).gelb.length === 1)
pruefe('kurzer Pfad relativ zum Diff-Pfad zählt als vorhanden', !rot({ dateien: ['pipeline/lib/a.ts'], text: 'lib/a.ts' }))
pruefe('lokal ausgeschlossener Ordner wird nicht auf Existenz geprüft', !rot({ dateien: ['docs/a.md'], text: 'docs/a.md, daniel-zum-abarbeiten/stand.md' }))
pruefe('vorhandene, aber ungeänderte Datei → nur Hinweis', !rot({ dateien: ['docs/a.md'], text: 'docs/a.md wie tools/alt.mjs' }) && lauf({ dateien: ['docs/a.md'], text: 'docs/a.md wie tools/alt.mjs' }).gelb.length === 1)
// Vertagung: die Vorprüfung reicht die Vorrats-Dateien an die Pflicht weiter (sonst bliebe sie lokal rot, in der Kette grün).
const VORRAT = ['data/patchnotes/vorrat/x.yaml']
const vertagt = { dateien: ['pipeline/a.ts', ...VORRAT], text: 'pipeline/a.ts, data/patchnotes/vorrat/x.yaml.\nPatch Notes: vertagt – wirkt nach dem Bau' }
pruefe('vertagt mit Vorrats-Datei → grün', !rot({ ...vertagt, vorrat: VORRAT }))
pruefe('vertagt ohne Vorrats-Datei → rot', rot({ ...vertagt, vorrat: [] }))
// Daten-Titel: die Vorprüfung reicht den Titel an die Pflicht weiter (Anlass fix(prime) mit „keine“, 29.–31.10.2026).
const datenPr = { dateien: ['pipeline/a.ts'], text: 'pipeline/a.ts.\nPatch Notes: keine – Werkzeug, kein sichtbarer Unterschied' }
pruefe('fix(prime) mit „keine“ ohne Null-Wirkung → rot', rot({ ...datenPr, titel: 'fix(prime): fünf Fremdzuordnungen sperren' }))
pruefe('gleicher Text ohne Daten-Titel → grün', !rot({ ...datenPr, titel: 'chore: Liste' }))
const ex = existiertIn(new Set(['pipeline/lib/a.ts']), (p) => p === 'platte.md')
pruefe('existiertIn: voll, Platte, Endstück; sonst nicht', ex('pipeline/lib/a.ts') && ex('platte.md') && ex('lib/a.ts') && !ex('lib/b.ts'))
pruefe('Sichtbar ohne Patch Notes → rot', rot({ dateien: ['web/src/a.ts'], text: 'web/src/a.ts' }))
pruefe('Sichtbar mit Ausnahmezeile → grün', !rot({ dateien: ['web/src/a.ts'], text: `web/src/a.ts\n${PN}` }))
pruefe('Sichtbar mit neuem Eintrag, Wort Patch Notes deckt Ordner', !rot({ dateien: ['web/src/a.ts', 'data/patchnotes/n.yaml'], neu: ['data/patchnotes/n.yaml'], text: 'web/src/a.ts, dazu Patch Notes' }))
pruefe('Cache-Datei → rot', rot({ dateien: [CACHE], text: CACHE }))
pruefe('Cache-Datei im daten/-Zweig → grün', !rot({ dateien: [CACHE], text: CACHE, zweig: 'daten/x' }))
pruefe('Workflow, Pfad im Text nennt ihn → grün', !rot({ dateien: ['.github/workflows/a.yml'], text: '.github/workflows/a.yml' }))
pruefe('Workflow, Text nennt ihn nicht ausdrücklich → rot', rot({ dateien: ['.github/workflows/a.yml'], text: 'a.yml ändert den Lauf' }))
pruefe('Prüfdatei, Pfad im Text nennt Check → grün', !rot({ dateien: ['pipeline/check-x.ts'], text: 'pipeline/check-x.ts' }))
pruefe('package.json ohne Benennung → rot', rot({ dateien: ['package.json'], text: 'Skripte angepasst, package' }))
pruefe('genanntePfade: Platzhalter und URLs ausgelassen', genanntePfade('data/patchnotes/<slug>.yaml, web/src/*.ts, https://github.com/a/b.md, `tools/x.mjs`').join() === 'tools/x.mjs')
pruefe('istErwaehnt: kurzer Kernname zählt nicht', !istErwaehnt('tools/ab.test.mjs', 'ab'))

// prtext/: Abgabe-Texte nie im Baum; Anlegen und Ändern rot, Löschen frei, Nachbarpfade unberührt
const prtext = prtextRot('A\tprtext/a/bericht.md\nM\tprtext/b/pr.md\nT\tprtext/c/x\nA\tREADME.md')
pruefe('prtext: A, M und T rot, eine Meldung mit allen drei Pfaden in Reihenfolge', prtext.length === 1 && prtext[0].endsWith(': prtext/a/bericht.md, prtext/b/pr.md, prtext/c/x'))
pruefe('prtext: Meldung nennt den Zweig prtext/<auftrag>', /Zweig prtext\/<auftrag>/.test(prtext[0] ?? ''))
pruefe('prtext: Löschen bleibt grün', prtextRot('D\tprtext/a/bericht.md\nD\tprtext/b/pr.md').length === 0)
pruefe('prtext: Löschen neben Anlegen nennt nur das Angelegte', prtextRot('D\tprtext/a/bericht.md\nA\tprtext/b/pr.md')[0]?.endsWith(': prtext/b/pr.md'))
pruefe('prtext: Nachbarpfade bleiben grün', prtextRot('A\tdocs/prtext/x.md\nA\tprtext-alt/x.md\nM\ttools/prtext.mjs\nA\tprtext').length === 0)
pruefe('prtext: leerer Diff grün', prtextRot('').length === 0)

const sh = readFileSync(new URL('./pr-einreichen.sh', import.meta.url), 'utf8')
// Sammelzug: die Zeile setzt davor die Basis des PR (PR_BASIS="$BASIS")
const vorpruefZeile = sh.split('\n').find((z) => /^(PR_BASIS="\$BASIS" )?node tools\/pr-vorpruefung\.mjs/.test(z)) ?? ''
pruefe('pr-einreichen.sh ruft die Vorprüfung vor dem Push auf', sh.indexOf(vorpruefZeile) > 0 && sh.indexOf(vorpruefZeile) < sh.indexOf('git push'))
pruefe('pr-einreichen.sh bricht bei roter Vorprüfung ab', /\|\| \{[^}]*exit 1/.test(vorpruefZeile))
pruefe('pr-einreichen.sh nimmt bei vorhandenem PR dessen Beschreibung (REST, Verhalten in pr-einreichen.test.mjs)', /PR_TEXT="\$\(pr_feld body\)"/.test(sh))
const ausfuehrbar = sh.replace(/\\\n/g, ' ').split('\n').filter((z) => !/^\s*(#|echo\b|printf\b)/.test(z)).join('\n')
pruefe('pr-einreichen.sh führt kein gh pr merge aus', !/gh\s+pr\s+merge/.test(ausfuehrbar))
pruefe('pr-einreichen.sh schaltet keinen Auto-Merge ein', !/--auto|enablePullRequestAutoMerge/.test(ausfuehrbar))

const listeRot = (text, namen = ['l.txt']) => listenRot((n) => (n === 'l.txt' ? text : null), namen)
pruefe('Liste: Reihenfolge „-“ vor „.“ ist in Ordnung', listeRot('# k\na/x-y.ts\na/x.ts\n').length === 0)
pruefe('Liste: „.“ vor „-“ ist ebenfalls in Ordnung (merge=union, Q7b)', listeRot('a/x.ts\na/x-y.ts\n').length === 0)
pruefe('Liste: Kommentar- und Leerzeilen zählen nicht', listeRot('# z\n\na/b.ts\n# a\na/c.ts\n').length === 0)
pruefe('Liste: Dublette → rot, Meldung nennt Eintrag', listeRot('a/b.ts\na/b.ts\n').join().includes('a/b.ts steht mehrfach'))
pruefe('Liste: Dublette bei anderer Reihenfolge ergibt genau eine Meldung', listeRot('b.ts\na.ts\na.ts\n').length === 1)
pruefe('Liste: fehlende Datei (null) ist kein Fehler', listenRot(() => null).length === 0)
pruefe('Liste: zweite Liste wird auch geprüft', listenRot((n) => (n === 'zwei.txt' ? 'a\nb\na\n' : 'a\nb\n'), ['eins.txt', 'zwei.txt']).join().includes('zwei.txt'))
pruefe('Liste: echte Listen im Repo sind in Ordnung', listenRot((n) => readFileSync(new URL(`../${n}`, import.meta.url), 'utf8')).length === 0)
const funde = 'tools/a.test.mjs:3\ntools/b.test.mjs:7\ntools/b.test.mjs.bak:2\n'
pruefe('Uhr: nur Fundstellen der Diff-Dateien, ganze Pfade', fundeImDiff(funde, ['tools/b.test.mjs']).join() === 'tools/b.test.mjs:7')
pruefe('Uhr: keine Diff-Datei mit Fund gibt nichts', fundeImDiff(funde, ['tools/c.test.mjs']).length === 0)

pruefe('Uhr: Code jeder Art fährt die Prüfung', ['a.ts', 'a.tsx', 'a.js', 'a.mjs', 'a.cjs'].every((d) => uhrBetroffen(['docs/x.md', d])))
pruefe('Uhr: die Grenzdatei fährt die Prüfung', uhrBetroffen(['tools/uhr-in-tests-grenzen.json']))
pruefe('Uhr: Daten und Doku allein fahren sie nicht', !uhrBetroffen(['data/a.yaml', 'docs/x.md', 'public/data/titles.json', 'tools/x.ts.txt']))

const ketten = ['tools/a.test.mjs', 'pipeline/check-b.ts']
pruefe('Bot-Pfade: Kettendatei im Diff -> nötig', botPfadeNoetig(['README.md', 'tools/a.test.mjs'], ketten))
pruefe('Bot-Pfade: Prüfliste im Diff -> nötig', botPfadeNoetig(['tools/check-logic-liste.txt'], ketten))
pruefe('Bot-Pfade: Wächter selbst im Diff -> nötig', botPfadeNoetig(['tools/pr-nachrechnen-bot-pfade-bekannt.mjs'], ketten))
pruefe('Bot-Pfade: ähnlicher Pfad zählt nicht', !botPfadeNoetig(['x/tools/a.test.mjs', 'tools/a.test.mjs.bak', 'README.md'], ketten))
pruefe('Bot-Pfade: leerer Diff -> nicht nötig', !botPfadeNoetig([], ketten))
let gefahren = 0
const fahre = () => {
  gefahren += 1
  return ['rot']
}
const REPO = resolve(import.meta.dirname, '..')
pruefe('Bot-Pfade: ohne Kettendatei kein Aufruf', botPfadeRot(['README.md'], REPO, fahre).length === 0 && gefahren === 0)
pruefe('Bot-Pfade: Kettendatei des echten Repos -> Wächter gefahren, Befund durchgereicht', botPfadeRot(['pipeline/check-sammelartikel.ts'], REPO, fahre).join() === 'rot' && gefahren === 1)

// Basis wie pr-einreichen.sh: Schalterdatei aus der übergebenen Umgebung, PR_BASIS vor dem Schalter
const umgebung = (aktiv, extra = {}) => {
  const env = { ...extra }
  schalterFest(aktiv, env)
  return env
}
pruefe('Basis: Schalter an → zug', basisZweigVon(umgebung(true)) === 'zug')
pruefe('Basis: Schalter aus → main', basisZweigVon(umgebung(false)) === 'main')
pruefe('Basis: PR_BASIS=main schlägt Schalter an', basisZweigVon(umgebung(true, { PR_BASIS: 'main' })) === 'main')
pruefe('Basis: PR_BASIS=zug schlägt Schalter aus', basisZweigVon(umgebung(false, { PR_BASIS: 'zug' })) === 'zug')

// hinweiseVon: Reihenfolge und Quellen (zwei Glieder je Rolle: Text-Hinweis, Mutant, neuer Test, Stempel)
const hinweisLies = (n) => (n === 'tools/mutationen/x.json' ? JSON.stringify([{ name: 'm1', aenderungen: [{ datei: 'a.ts', suche: 'a', ersetze: 'b' }] }, { name: 'm2', aenderungen: [{ datei: 'a.ts', suche: 'a', ersetze: 'c' }], tests: ['t'] }]) : n === 'data/patchnotes/_ueberarbeitet-bis.txt' ? '2000-01-01\n' : n === 'tools/q.test.mjs' ? 'export const q = 1\n' : null)
const h = hinweiseVon({
  gelb: ['gelb1', 'gelb2'],
  dateien: ['tools/mutationen/x.json', 'tools/q.test.mjs', 'data/patchnotes/a.yaml'],
  nameStatus: 'A\ttools/mutationen/x.json\nA\ttools/q.test.mjs\nM\tdata/patchnotes/a.yaml',
  text: 'Text',
  lies: hinweisLies,
  liesBasis: () => null,
  heute: '2026-12-04',
})
pruefe('hinweiseVon: fünf Hinweise (zwei gelb, Mutant, neuer Test, Stempel)', h.length === 5)
pruefe('hinweiseVon: gelbe zuerst, in Reihenfolge', h[0] === 'gelb1' && h[1] === 'gelb2')
pruefe('hinweiseVon: Mutant m1 ohne tests, m2 mit tests nicht', /neuer Mutant „m1“ ohne Feld tests/.test(h[2] ?? '') && !h.some((x) => x.includes('m2')))
pruefe('hinweiseVon: neuer Test ohne Basisbeleg', /Neuer Test tools\/q\.test\.mjs/.test(h[3] ?? ''))
pruefe('hinweiseVon: alter Stempel gegen übergebenes heute', /2000-01-01 statt 2026-12-04/.test(h[4] ?? ''))
pruefe('hinweiseVon: leerer Diff ohne Hinweise', hinweiseVon({ gelb: [], dateien: [], nameStatus: '', text: 't', lies: () => null, liesBasis: () => null, heute: '2026-12-04' }).length === 0)

// Eingabewege (Bericht Q9ag): --text vor PR_TEXT vor --titel; einzeln ohne alles leer mit Meldung, die die Wege nennt
const wege = (argv, env) => eingabeVon(['node', 'x', ...argv], env)
pruefe('eingabeVon: --text gewinnt vor PR_TEXT und Titel', wege(['--titel', 'T', '--text', 'A'], { PR_TEXT: 'E' }).text === 'A' && wege(['--titel', 'T', '--text', 'A'], { PR_TEXT: 'E' }).quelle === '--text')
pruefe('eingabeVon: ohne --text gilt PR_TEXT (so ruft pr-einreichen.sh auf)', wege(['--titel', 'T'], { PR_TEXT: 'E' }).text === 'E' && wege(['--titel', 'T'], { PR_TEXT: 'E' }).quelle === 'PR_TEXT')
pruefe('eingabeVon: leeres --text fällt auf PR_TEXT zurück', wege(['--text', ''], { PR_TEXT: 'E2' }).text === 'E2')
pruefe('eingabeVon: ohne --text und PR_TEXT gilt der Titel', wege(['--titel', 'Nur Titel'], {}).text === 'Nur Titel' && wege(['--titel', 'Nur Titel'], {}).quelle === '--titel')
pruefe('eingabeVon: einzeln ohne alles leer, Titel leer', wege([], {}).text === '' && wege([], {}).titel === '')
pruefe('leerer Einzelaufruf: Meldung nennt die drei Wege', rot({ dateien: [], text: eingabeVon(['node', 'x'], {}).text }) && /--text.*PR_TEXT.*--titel/.test(LEER_MELDUNG) && lauf({ dateien: [], text: '' }).rot.includes(LEER_MELDUNG))

if (fehler.length) {
  console.error(`pr-vorpruefung.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('pr-vorpruefung.test: grün')
