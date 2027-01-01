/**
 * Prozess-Test für die Verdrahtung in `erneut-melden.mjs`: Das echte Skript läuft in einem Wegwerf-Repo (Kulisse mit
 * Fake-Erzeugern, Fake-`npm run check:vor-commit` und Fake-`pr-einreichen.sh`); geprüft wird, dass im Arbeitsbaum
 * gearbeitet wird, der Hauptordner unberührt bleibt und nach jedem Ausgang (auch `process.exit(1)`, Wurf) aufgeräumt ist.
 * Wegwerf-Ordner unter `os.tmpdir()`.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const tools = import.meta.dirname
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const persoenlich = ['-c', 'user.name=t', '-c', 'user.email=t@t']
const wurzel = mkdtempSync(join(tmpdir(), 'erneut-lauf-'))
const ursprung = join(wurzel, 'ursprung.git')
const haupt = join(wurzel, 'haupt')
const sonde = join(wurzel, 'sonde')
const wtWurzel = join(wurzel, '_worktrees')
const wtOrdner = join(wtWurzel, basename(haupt))
const wtNamen = () => (existsSync(wtOrdner) ? readdirSync(wtOrdner) : [])
mkdirSync(sonde)

const datei = (rel, inhalt) => {
  mkdirSync(dirname(join(haupt, rel)), { recursive: true })
  writeFileSync(join(haupt, rel), inhalt)
}

/* Kulisse: nur die Teile, die `erneut-melden.mjs` im Einreichen-Weg anfasst. */
git(wurzel, 'init', '-q', '--bare', '-b', 'main', ursprung)
git(wurzel, 'clone', '-q', ursprung, haupt)
mkdirSync(join(haupt, 'tools'))
mkdirSync(join(haupt, 'shared'))
copyFileSync(join(tools, '..', 'shared', 'film-kennung.ts'), join(haupt, 'shared', 'film-kennung.ts'))
copyFileSync(join(tools, 'erneut-melden.mjs'), join(haupt, 'tools', 'erneut-melden.mjs'))
copyFileSync(join(tools, 'erneut-melden-worktree.mjs'), join(haupt, 'tools', 'erneut-melden-worktree.mjs'))
copyFileSync(join(tools, 'erneut-melden-vollauf.mjs'), join(haupt, 'tools', 'erneut-melden-vollauf.mjs'))
copyFileSync(join(tools, 'wiedervorlage-luecken.mjs'), join(haupt, 'tools', 'wiedervorlage-luecken.mjs'))
copyFileSync(join(tools, 'zug-bau-dateien.mjs'), join(haupt, 'tools', 'zug-bau-dateien.mjs'))
copyFileSync(join(tools, 'zug-zusammenfuehren.mjs'), join(haupt, 'tools', 'zug-zusammenfuehren.mjs'))
copyFileSync(join(tools, 'news-historie-zusammenfuehren.mjs'), join(haupt, 'tools', 'news-historie-zusammenfuehren.mjs'))
copyFileSync(join(tools, 'pr-nachrechnen-bot-pfade.mjs'), join(haupt, 'tools', 'pr-nachrechnen-bot-pfade.mjs'))
/* `AK_VERDACHT`: eine offene Wiedervorlage bei Prime (für `--pruefen`). */
datei('tools/verdacht.mjs', "export const verdachtsfaelle = (w, p) => (w.length && process.env.AK_VERDACHT && p === 'primevideo' ? [[Number(process.env.AK_VERDACHT), { wiedervorlage: 'x' }]] : [])\n")
/* Der Netflix-Erzeuger übernimmt die YAML in die Liste; `AK_LEER` lässt ihn nichts eintragen (Weg „FEHL“). */
datei('tools/extension-offene-liste.mjs', `import { readFileSync, writeFileSync } from 'node:fs'\nwriteFileSync('extension/offene-netflix.js', process.env.AK_LEER ? '' : 'liste ' + readFileSync('data/erneut-melden.yaml', 'utf8'))\n`)
datei('tools/extension-offene-amazon.mjs', `import { writeFileSync } from 'node:fs'\nwriteFileSync('public/data/prime-suche.json', '{"neu":1}')\n`)
datei('tools/extension-offene-disney.mjs', '')
datei('tools/pruefstand.mjs', `import { appendFileSync } from 'node:fs'\nappendFileSync(process.env.AK_SONDE + '/pruefstand.txt', process.cwd() + '\\n')\n`)
datei('tools/vor-commit-attrappe.mjs', `import { execFileSync } from 'node:child_process'\nimport { appendFileSync } from 'node:fs'\nappendFileSync(process.env.AK_SONDE + '/vorcommit.txt', process.cwd() + '\\n')\nif (process.env.AK_FREMD) execFileSync('bash', ['-c', process.env.AK_FREMD])\nprocess.exit(process.env.AK_VC_ROT ? 1 : 0)\n`)
datei('tools/pr-attrappe.mjs', `import { execFileSync } from 'node:child_process'\nimport { writeFileSync } from 'node:fs'\nwriteFileSync(process.env.AK_SONDE + '/pr-text.txt', process.argv[3] ?? '')\nconst g = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim()\nwriteFileSync(process.env.AK_SONDE + '/yaml.txt', g('show', 'HEAD:data/erneut-melden.yaml'))\nwriteFileSync(process.env.AK_SONDE + '/status.txt', g('status', '--porcelain'))\nwriteFileSync(process.env.AK_SONDE + '/pr.txt', [process.cwd(), g('rev-parse', '--abbrev-ref', 'HEAD'), process.argv[2], g('show', '--name-only', '--format=', 'HEAD')].join('\\n'))\nif (process.env.AK_PR_FEHL) {\n  g('push', '-q', 'origin', 'HEAD:refs/heads/' + g('rev-parse', '--abbrev-ref', 'HEAD'))\n  process.exit(3)\n}\n`)
datei('tools/pr-einreichen.sh', '#!/usr/bin/env bash\nexec node tools/pr-attrappe.mjs "$@"\n')
datei('package.json', JSON.stringify({ name: 'kulisse', private: true, scripts: { 'check:vor-commit': 'node tools/vor-commit-attrappe.mjs' } }))
datei('public/data/titles.json', JSON.stringify([{ id: 900001, titleDe: 'Testtitel', streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/900001' }] }]))
datei('public/data/cartoons.json', JSON.stringify([{ id: -900002, titleEn: 'Testcartoon', streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/900002' }] }]))
datei('public/data/animationsfilme.json', JSON.stringify([{ id: -100900005, titleEn: 'Testfilm', streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/900005' }] }]))
datei('public/data/pruefstand.json', JSON.stringify({ anbieter: [{ plattform: 'netflix', ziele: [{ url: 'https://www.netflix.com/title/900001' }, { url: 'https://www.netflix.com/title/900002' }, { url: 'https://www.netflix.com/title/900005' }] }, { plattform: 'primevideo', ziele: [{ url: 'https://watch.amazon.de/detail?gti=eins' }] }] }))
const primeTermin = (titleId, seite, platform = 'primevideo') => ({ titleId, platform, platformUrl: `https://watch.amazon.de/detail?gti=${seite}` })
datei('public/data/releases.json', JSON.stringify([primeTermin(900003, 'eins'), primeTermin(900001, 'zwei'), primeTermin(900001, 'eins', 'joyn'), primeTermin(900004, 'eins')]))
datei('public/data/pruefliste-stand.json', '{}')
datei('data/erneut-melden.yaml', '[]\n')
datei('data/dub-confirmed.yaml', '[]\n')
for (const d of ['offene-netflix.js', 'offene-amazon-stand.js', 'offene-amazon-suche.js', 'offene-disney.js', 'offene-disney-weitere.js']) datei(`extension/${d}`, '')
datei('public/data/prime-suche.json', '{}')
datei('extension/offene-amazon.js', '900001 900003')
datei('.gitignore', 'node_modules\n')
git(haupt, 'add', '-A')
git(haupt, ...persoenlich, 'commit', '-q', '-m', 'kulisse')
git(haupt, 'push', '-q', 'origin', 'HEAD:main')
git(haupt, 'branch', '-q', '-u', 'origin/main')
symlinkSync(join(tools, '..', 'node_modules'), join(haupt, 'node_modules'), 'junction')

let kopf = git(haupt, 'rev-parse', 'HEAD')
const yamlVorher = readFileSync(join(haupt, 'data', 'erneut-melden.yaml'), 'utf8')
const lauf = (args, umgebung = {}) => {
  rmSync(join(sonde, 'pr.txt'), { force: true })
  rmSync(join(sonde, 'vorcommit.txt'), { force: true })
  rmSync(join(sonde, 'pruefstand.txt'), { force: true })
  const env = { ...process.env, AK_SONDE: sonde, AK_WORKTREES: wtWurzel, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', ...umgebung }
  return spawnSync(process.execPath, ['tools/erneut-melden.mjs', ...args], { cwd: haupt, env, encoding: 'utf8' })
}
const hauptUnberuehrt = (fall) => {
  assert.equal(git(haupt, 'rev-parse', 'HEAD'), kopf, `${fall}: Hauptordner ohne neuen Commit`)
  assert.equal(git(haupt, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main', `${fall}: Hauptordner bleibt auf main`)
  assert.equal(git(haupt, 'status', '--porcelain'), '', `${fall}: Hauptordner ohne Änderung`)
  assert.equal(readFileSync(join(haupt, 'data', 'erneut-melden.yaml'), 'utf8'), yamlVorher, `${fall}: YAML des Hauptordners unverändert`)
}
const aufgeraeumt = (fall) => {
  assert.deepEqual(wtNamen().filter((n) => n.startsWith('erneut-melden-')), [], `${fall}: Arbeitsbaum entfernt`)
  assert.equal(git(haupt, 'branch', '--list', 'data/erneut-melden-*'), '', `${fall}: Zweig entfernt`)
  assert.equal(git(haupt, 'worktree', 'list', '--porcelain').split('\n').filter((z) => z.startsWith('worktree ')).length, 1, `${fall}: kein Arbeitsbaum registriert`)
  assert.ok(existsSync(join(haupt, 'node_modules', 'js-yaml')), `${fall}: node_modules des Hauptordners bleibt voll`)
}
const imArbeitsbaum = (pfad, fall) => {
  const erwartet = wtOrdner + sep + 'erneut-melden-'
  assert.ok(pfad.trim().startsWith(erwartet), `${fall}: lief im Arbeitsbaum, nicht im Hauptordner (${pfad})`)
}

try {
  /* 1. Erfolg: Commit im Arbeitsbaum, PR-Aufruf von dort, danach aufgeräumt. */
  const ok = lauf(['900001', '--grund', 'Probe'])
  assert.equal(ok.status, 0, `Erfolgslauf: ${ok.stdout}${ok.stderr}`)
  const pr = readFileSync(join(sonde, 'pr.txt'), 'utf8').split('\n')
  imArbeitsbaum(pr[0], 'Erfolg (PR)')
  imArbeitsbaum(readFileSync(join(sonde, 'vorcommit.txt'), 'utf8'), 'Erfolg (check:vor-commit)')
  imArbeitsbaum(readFileSync(join(sonde, 'pruefstand.txt'), 'utf8'), 'Erfolg (pruefstand)')
  assert.match(pr[1], /^data\/erneut-melden-\d{14}$/, 'Erfolg: Zweig data/erneut-melden-<Stempel>')
  assert.match(pr[2], /^Prüfliste: Testtitel \(netflix\) erneut melden$/, 'Erfolg: PR-Titel')
  assert.deepEqual(pr.slice(3), ['data/erneut-melden.yaml'], 'Erfolg: Commit enthält nur die YAML')
  assert.equal(readFileSync(join(sonde, 'status.txt'), 'utf8'), '', 'Erfolg: erzeugte Listen sind zurückgesetzt')
  assert.match(ok.stdout, /^Als Pull Request eingereicht — .*nach dem nächsten Bau\.$/m, 'Erfolg: Schlussmeldung')
  const prText = readFileSync(join(sonde, 'pr-text.txt'), 'utf8')
  for (const d of pr.slice(3)) assert.ok(prText.includes(d), `Erfolg: PR-Text nennt ${d} (sonst Vorprüfung rot)`)
  hauptUnberuehrt('Erfolg')
  aufgeraeumt('Erfolg')

  /* 1b. Cartoon (negative Kennung aus cartoons.json): kommt in YAML und Liste; eine unbekannte negative Kennung bleibt abgelehnt. */
  const cartoon = lauf(['-900002:netflix', '--grund', 'Probe'])
  assert.equal(cartoon.status, 0, `Cartoon: Erfolg (${cartoon.stdout}${cartoon.stderr})`)
  const prC = readFileSync(join(sonde, 'pr.txt'), 'utf8').split('\n')
  assert.match(prC[2], /^Prüfliste: Testcartoon \(netflix\) erneut melden$/, 'Cartoon: PR-Titel nennt den Cartoon')
  assert.deepEqual(prC.slice(3), ['data/erneut-melden.yaml'], 'Cartoon: Commit enthält nur die YAML')
  hauptUnberuehrt('Cartoon')
  aufgeraeumt('Cartoon')
  const film = lauf(['-100900005:netflix', '--grund', 'Probe'])
  assert.equal(film.status, 0, `Westlicher Film: Erfolg (${film.stdout}${film.stderr})`)
  aufgeraeumt('Westlicher Film')
  const fremd = lauf(['-900003:netflix'])
  assert.notEqual(fremd.status, 0, 'unbekannte Kennung: Exit ungleich 0')
  assert.match(fremd.stderr, /keine Kennung im Bestand/, 'unbekannte Kennung: abgelehnt')
  assert.ok(!existsSync(join(sonde, 'pr.txt')), 'unbekannte Kennung: kein PR')
  aufgeraeumt('unbekannte Kennung')

  /* 1d. --pruefen: Ein fehlender Listeneintrag ist nur ein Hinweis; ohne Weg am Titel gilt die Seite seines Termins, nie die eines anderen Titels oder Anbieters. */
  const pruefen = (id) => lauf(['--pruefen'], { AK_VERDACHT: String(id) })
  const da = pruefen(900003)
  assert.equal(da.status, 0, 'Seite nur am Termin, im Prüfstand: nachgezogen')
  assert.equal(da.stdout, 'Wiedervorlagen: alle offenen stehen in Prüfliste und Prüfstand\n', 'nachgezogen: kein Hinweis')
  assert.equal(pruefen(900001).stdout, '  Hinweis: Testtitel (900001, primevideo) steht in data/erneut-melden.yaml, noch nicht in: public/data/pruefstand.json\n1 Wiedervorlage(n) erst nach dem nächsten Bau auf der Prüfliste\n')
  assert.equal(pruefen(900001).status, 0, 'fehlender Eintrag: nicht rot')
  assert.match(pruefen(900001).stdout, /Hinweis: .*noch nicht in: public\/data\/pruefstand\.json$/m, 'Seite am Termin fehlt im Prüfstand (der Joyn-Termin zählt nicht)')
  assert.match(pruefen(900004).stdout, /noch nicht in: extension\/offene-amazon\.js$/m, 'nicht auf der Liste')
  assert.match(pruefen(900005).stdout, /offene-amazon\.js, public\/data\/pruefstand\.json$/m, 'ohne Weg und ohne Termin fehlt beides')

  /* 1e. --pruefen ist rot bei Fehlern der YAML, die `verdacht.mjs` verschlucken würde. */
  const yamlDatei = join(haupt, 'data', 'erneut-melden.yaml')
  for (const [fall, inhalt, muster] of [
    ['unlesbar', '- { anilistId: 900001\n', /FEHL data\/erneut-melden\.yaml ist nicht lesbar/],
    ['unbekannte Kennung', "- { anilistId: 900009, platform: netflix, seit: '2026-10-01' }\n", /FEHL unbekannte Kennung 900009/],
    ['unbekannter Anbieter', "- { anilistId: 900001, platform: netflx, seit: '2026-10-01' }\n", /FEHL unbekannter Anbieter „netflx“/],
  ]) {
    writeFileSync(yamlDatei, inhalt)
    const r = lauf(['--pruefen'])
    assert.equal(r.status, 1, `--pruefen ${fall}: rot (${r.stdout}${r.stderr})`)
    assert.match(r.stdout, muster, fall)
  }
  /* Nicht per Git: unter Windows kämen CRLF zurück. */
  writeFileSync(yamlDatei, yamlVorher)

  /* 1c. Vollauf Rohdaten: ohne `--scharf` Trockenlauf (kein Arbeitsbaum, kein PR), mit `--scharf` ein PR mit Zahlen im Titel. */
  const trocken = lauf(['--vollauf'])
  assert.equal(trocken.status, 0, `Vollauf Trockenlauf: ${trocken.stdout}${trocken.stderr}`)
  assert.match(trocken.stdout, /netflix: 2 Titel/, 'Vollauf Trockenlauf: zählt beide Netflix-Titel (Titel und Cartoon)')
  assert.ok(!existsSync(join(sonde, 'pr.txt')), 'Vollauf Trockenlauf: kein PR')
  hauptUnberuehrt('Vollauf Trockenlauf')
  aufgeraeumt('Vollauf Trockenlauf')
  const scharf = lauf(['--vollauf=netflix', '--scharf'])
  assert.equal(scharf.status, 0, `Vollauf scharf: ${scharf.stdout}${scharf.stderr}`)
  const prV = readFileSync(join(sonde, 'pr.txt'), 'utf8').split('\n')
  assert.match(prV[2], /^Prüfliste: Vollauf \(2 Einträge: netflix 2\) erneut melden$/, 'Vollauf scharf: PR-Titel nennt Zahlen statt Titel')
  imArbeitsbaum(prV[0], 'Vollauf scharf (PR)')
  hauptUnberuehrt('Vollauf scharf')
  aufgeraeumt('Vollauf scharf')

  /*
    1d. **Zwei Läufe hintereinander: Tag 1 stellt zurück, Tag 2 nimmt auf** (Prüfer-Auflage A5, PR 7560).
    Ein Titel mit Beleg von heute lässt sich erst morgen erneut vorlegen. Entscheidung: Er bricht den Vollauf nicht ab, er wird
    zurückgestellt, gezählt und benannt (stille-ausfaelle-verhindern), alle anderen kommen auf die Prüfliste.
    Tag 1: `--vollauf=netflix --scharf`, Beleg 900001 stammt von heute → Exit 0, PR nur mit dem Cartoon, Zeile „zurückgestellt … 1 — Testtitel“.
    Sonderfall: sind alle zurückgestellt, Exit 0 mit „nichts aufzunehmen“, kein PR, nichts geschrieben.
    Tag 2: dieselbe Uhr plus ein Tag (Vorlader `tag-plus-1.mjs` verschiebt `Date`) → Exit 0, PR mit beiden, YAML trägt `seit` von Tag 2.
  */
  const heuteBerlin = (plusTage = 0) => new Date(Date.now() + plusTage * 86400000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }) // uhr-echt: das Skript im Kindprozess liest dieselbe echte Uhr; der Test rechnet nur „heute“ und „morgen“ wie das Skript
  const belegeSetzen = (kennungen, text) => {
    datei('data/dub-confirmed.yaml', kennungen.map((k) => `- { anilistId: ${k}, platform: netflix, checkedAt: '${heuteBerlin()}' }\n`).join('') || '[]\n')
    git(haupt, 'add', '-A')
    git(haupt, ...persoenlich, 'commit', '-q', '-m', text)
    git(haupt, 'push', '-q', 'origin', 'HEAD:main')
    kopf = git(haupt, 'rev-parse', 'HEAD')
  }
  belegeSetzen([900001, -900002], 'Belege von heute für beide')
  const alle = lauf(['--vollauf=netflix', '--scharf'])
  assert.equal(alle.status, 0, `Vollauf alle zurückgestellt: Exit 0 (${alle.stdout}${alle.stderr})`)
  assert.match(alle.stdout, /zurückgestellt \(Beleg von heute, erst ab morgen vorlegbar\): 2 — /, 'Vollauf alle zurückgestellt: Zahl genannt')
  assert.match(alle.stdout, /Vollauf: nichts aufzunehmen/, 'Vollauf alle zurückgestellt: Grund genannt')
  assert.ok(!existsSync(join(sonde, 'pr.txt')), 'Vollauf alle zurückgestellt: kein PR')
  hauptUnberuehrt('Vollauf alle zurückgestellt')
  aufgeraeumt('Vollauf alle zurückgestellt')
  belegeSetzen([900001], 'Beleg von heute')
  const tag1 = lauf(['--vollauf=netflix', '--scharf'])
  console.log(`  A5 Tag 1: Exit ${tag1.status}; ${tag1.stdout.split('\n').filter((z) => /zurückgestellt/.test(z)).join(' | ')}`)
  assert.equal(tag1.status, 0, `Vollauf Tag 1: der zurückgestellte Titel bricht den Lauf nicht ab (${tag1.stdout}${tag1.stderr})`)
  assert.match(tag1.stdout, /zurückgestellt \(Beleg von heute, erst ab morgen vorlegbar\): 1 — Testtitel \(900001, netflix\)/, 'Vollauf Tag 1: der Titel mit Beleg von heute ist benannt')
  const prT1 = readFileSync(join(sonde, 'pr.txt'), 'utf8').split('\n')
  assert.match(prT1[2], /^Prüfliste: Vollauf \(1 Einträge: netflix 1; 1 zurückgestellt\) erneut melden$/, 'Vollauf Tag 1: PR nennt aufgenommen und zurückgestellt')
  const yamlTag1 = readFileSync(join(sonde, 'yaml.txt'), 'utf8')
  assert.ok(yamlTag1.includes('anilistId: -900002'), 'Vollauf Tag 1: der andere Titel (Cartoon) ist aufgenommen')
  assert.ok(!yamlTag1.includes('anilistId: 900001'), 'Gegenprobe: der zurückgestellte Titel steht nicht in der YAML')
  hauptUnberuehrt('Vollauf Tag 1')
  aufgeraeumt('Vollauf Tag 1')
  writeFileSync(join(sonde, 'tag-plus-1.mjs'), "const Echt = Date\nglobalThis.Date = class extends Echt {\n  constructor(...a) { super(...(a.length ? a : [Echt.now() + 86400000])) }\n  static now() { return Echt.now() + 86400000 }\n}\n")
  const tag2 = lauf(['--vollauf=netflix', '--scharf'], { NODE_OPTIONS: `--import=${pathToFileURL(join(sonde, 'tag-plus-1.mjs')).href}` })
  const yamlTag2 = readFileSync(join(sonde, 'yaml.txt'), 'utf8')
  console.log(`  A5 Tag 2: Exit ${tag2.status}; ${yamlTag2.split('\n').filter((z) => z.includes('anilistId')).join(' | ')}`)
  assert.equal(tag2.status, 0, `Vollauf Tag 2: Exit 0 (${tag2.stdout}${tag2.stderr})`)
  const prT2 = readFileSync(join(sonde, 'pr.txt'), 'utf8').split('\n')
  assert.match(prT2[2], /^Prüfliste: Vollauf \(2 Einträge: netflix 2\) erneut melden$/, 'Vollauf Tag 2: PR trägt beide Titel, auch den zurückgestellten')
  assert.ok(yamlTag2.includes(`{ anilistId: 900001, platform: netflix, seit: '${heuteBerlin(1)}'`), 'Vollauf Tag 2: 900001 mit seit von Tag 2 in der YAML des Commits')
  assert.ok(!yamlTag2.includes(`seit: '${heuteBerlin()}'`), 'Gegenprobe: kein Eintrag mit seit von Tag 1')
  hauptUnberuehrt('Vollauf Tag 2')
  aufgeraeumt('Vollauf Tag 2')
  datei('data/dub-confirmed.yaml', '[]\n')
  git(haupt, 'add', '-A')
  git(haupt, ...persoenlich, 'commit', '-q', '-m', 'Beleg zurück')
  git(haupt, 'push', '-q', 'origin', 'HEAD:main')
  kopf = git(haupt, 'rev-parse', 'HEAD')

  /* 2. Wurf im Skript (kein Verweis bei Prime): Arbeitsbaum existiert schon, Exit-Handler räumt auf. */
  const wurf = lauf(['900001:primevideo'])
  assert.notEqual(wurf.status, 0, 'Wurf: Exit ungleich 0')
  assert.match(wurf.stderr, /kein Verweis/, 'Wurf: Skript war bis zur Kennungsprüfung gelaufen')
  assert.ok(!existsSync(join(sonde, 'pr.txt')), 'Wurf: kein PR')
  hauptUnberuehrt('Wurf')
  aufgeraeumt('Wurf')

  /* 3. process.exit(1) nach Erzeugen (Liste ohne Eintrag): Rücknahme im Arbeitsbaum, aufgeräumt. */
  const fehl = lauf(['900001'], { AK_LEER: '1' })
  assert.equal(fehl.status, 1, 'FEHL: Exit 1')
  assert.match(fehl.stdout, /FEHL Testtitel/, 'FEHL: Meldung')
  assert.ok(!existsSync(join(sonde, 'pr.txt')), 'FEHL: kein PR')
  hauptUnberuehrt('FEHL')
  aufgeraeumt('FEHL')

  /* 3b. Wie 3, aber mit nicht committeter Änderung im Hauptordner: die Rücknahme darf sie nicht verwerfen. */
  const lokal = join(haupt, 'extension', 'offene-netflix.js')
  writeFileSync(lokal, 'lokale Änderung\n')
  const fehl2 = lauf(['900001'], { AK_LEER: '1' })
  assert.equal(fehl2.status, 1, 'FEHL mit lokaler Änderung: Exit 1')
  assert.equal(readFileSync(lokal, 'utf8'), 'lokale Änderung\n', 'FEHL mit lokaler Änderung: Hauptordner-Datei bleibt erhalten')
  git(haupt, 'checkout', '-q', '--', 'extension/offene-netflix.js')
  hauptUnberuehrt('FEHL mit lokaler Änderung')
  aufgeraeumt('FEHL mit lokaler Änderung')

  /* 4. check:vor-commit rot: kein Commit-Versuch bis zum PR, aufgeräumt. */
  const rot = lauf(['900001'], { AK_VC_ROT: '1' })
  assert.notEqual(rot.status, 0, 'vor-commit rot: Exit ungleich 0')
  imArbeitsbaum(readFileSync(join(sonde, 'vorcommit.txt'), 'utf8'), 'vor-commit rot')
  assert.ok(!existsSync(join(sonde, 'pr.txt')), 'vor-commit rot: kein PR')
  hauptUnberuehrt('vor-commit rot')
  aufgeraeumt('vor-commit rot')

  /* 4a. Inzwischen ändert main dieselbe YAML-Zeile: Rebase scheitert, Exit 1 mit Hinweis, kein PR. Listen auf main stören nicht. */
  const fremdArbeit = join(wurzel, 'fremd')
  git(wurzel, 'clone', '-q', ursprung, fremdArbeit)
  const fremderCommit = (rel) => `cd '${fremdArbeit}' && git pull -q && echo '# fremd' > '${rel}' && git -c user.name=t -c user.email=t@t commit -qam fremd && git push -q origin HEAD:main`
  const nurListe = lauf(['900001'], { AK_FREMD: fremderCommit('extension/offene-netflix.js') })
  assert.equal(nurListe.status, 0, `Bot änderte eine Liste: Lauf grün (${nurListe.stdout}${nurListe.stderr})`)
  const konflikt = lauf(['900001'], { AK_FREMD: fremderCommit('data/erneut-melden.yaml') })
  assert.equal(konflikt.status, 1, `Konflikt in der YAML: Exit 1 (${konflikt.stdout}${konflikt.stderr})`)
  assert.match(konflikt.stderr, /Rebase auf main gescheitert/, 'Konflikt in der YAML: Hinweis')
  assert.ok(!existsSync(join(sonde, 'pr.txt')), 'Konflikt in der YAML: kein PR')
  aufgeraeumt('Konflikt in der YAML')
  git(haupt, 'fetch', '-q', 'origin', 'main')
  git(haupt, 'reset', '-q', '--hard', 'origin/main')
  writeFileSync(join(haupt, 'data', 'erneut-melden.yaml'), yamlVorher)
  git(haupt, 'add', '-A')
  git(haupt, ...persoenlich, 'commit', '-q', '-m', 'YAML zurück')
  git(haupt, 'push', '-q', 'origin', 'HEAD:main')
  kopf = git(haupt, 'rev-parse', 'HEAD')

  /* 4b. PR-Skript scheitert nach dem Push: Exit-Code bleibt, Restzweig wird gemeldet, bleibt auf origin (nie gelöscht), lokal aufgeräumt. */
  const pushFehl = lauf(['900001'], { AK_PR_FEHL: '1' })
  assert.equal(pushFehl.status, 3, `PR-Skript scheitert: Exit-Code 3 durchgereicht (${pushFehl.stderr})`)
  const rest = git(haupt, 'ls-remote', '--heads', 'origin', 'data/erneut-melden-*')
  assert.match(rest, /refs\/heads\/data\/erneut-melden-\d{14}$/, 'PR-Skript scheitert: Zweig liegt weiter auf origin')
  const restName = rest.split('refs/heads/')[1]
  assert.ok(pushFehl.stderr.includes(`Zweig ${restName} liegt auf origin`), `PR-Skript scheitert: Hinweis nennt den Zweig (${pushFehl.stderr})`)
  assert.ok(pushFehl.stderr.includes(`git push origin --delete ${restName}`), 'PR-Skript scheitert: Hinweis nennt den Löschbefehl')
  hauptUnberuehrt('PR-Skript scheitert')
  aufgeraeumt('PR-Skript scheitert')
  git(haupt, 'push', '-q', 'origin', '--delete', restName)

  /* 4c. Erfolg und vor-commit rot lassen keinen Restzweig auf origin. */
  assert.equal(git(haupt, 'ls-remote', '--heads', 'origin', 'data/erneut-melden-*'), '', 'sonst: kein Zweig auf origin')

  /* 4d. --neu-erzeugen: arbeitet im aktuellen Ordner, kein Arbeitsbaum, kein Zweig, kein PR, Exit 0. */
  const neuErz = lauf(['--neu-erzeugen'])
  assert.equal(neuErz.status, 0, `--neu-erzeugen: Exit 0 (${neuErz.stdout}${neuErz.stderr})`)
  assert.equal(readFileSync(join(sonde, 'vorcommit.txt'), 'utf8').trim(), haupt, '--neu-erzeugen: check:vor-commit im aktuellen Ordner')
  assert.ok(!existsSync(join(sonde, 'pr.txt')), '--neu-erzeugen: kein PR')
  assert.match(neuErz.stdout, /^Neu erzeugt und geprüft — Änderungen liegen im aktuellen Ordner/m, '--neu-erzeugen: Hinweis')
  assert.equal(git(haupt, 'rev-parse', 'HEAD'), kopf, '--neu-erzeugen: kein Commit')
  assert.equal(git(haupt, 'branch', '--list', 'data/erneut-melden-*'), '', '--neu-erzeugen: kein Zweig')
  assert.equal(git(haupt, 'ls-remote', '--heads', 'origin', 'data/erneut-melden-*'), '', '--neu-erzeugen: nichts auf origin')
  assert.deepEqual(wtNamen().filter((n) => n.startsWith('erneut-melden-')), [], '--neu-erzeugen: kein Arbeitsbaum')
  git(haupt, 'checkout', '-q', '--', '.')

  /* 4e. Dasselbe mit einer Kennung dahinter: kein Arbeitsbaum, kein PR (die Kennung zählt bei --neu-erzeugen nicht). */
  const mitKennung = lauf(['--neu-erzeugen', '900001'])
  assert.equal(mitKennung.status, 0, `--neu-erzeugen mit Kennung: Exit 0 (${mitKennung.stdout}${mitKennung.stderr})`)
  assert.equal(readFileSync(join(sonde, 'vorcommit.txt'), 'utf8').trim(), haupt, '--neu-erzeugen mit Kennung: im aktuellen Ordner')
  assert.ok(!existsSync(join(sonde, 'pr.txt')), '--neu-erzeugen mit Kennung: kein PR')
  assert.equal(git(haupt, 'rev-parse', 'HEAD'), kopf, '--neu-erzeugen mit Kennung: kein Commit')
  assert.equal(git(haupt, 'branch', '--list', 'data/erneut-melden-*'), '', '--neu-erzeugen mit Kennung: kein Zweig')
  git(haupt, 'checkout', '-q', '--', '.')

  /* 5. Ohne Einreichen (--ohne-push) und ohne Kennung: kein Arbeitsbaum. */
  const hilfe = lauf([])
  assert.equal(hilfe.status, 1, 'ohne Kennung: Aufrufhinweis, Exit 1')
  hauptUnberuehrt('ohne Kennung')
  aufgeraeumt('ohne Kennung')
} finally {
  unlinkSync(join(haupt, 'node_modules'))
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('erneut-melden (Prozess): alle Fälle grün (Erfolg im Arbeitsbaum, Wurf, process.exit(1), FEHL mit lokaler Änderung, check:vor-commit rot, PR-Skript scheitert mit Restzweig, --neu-erzeugen ohne Arbeitsbaum, pruefstand im Arbeitsbaum, ohne Kennung)')
