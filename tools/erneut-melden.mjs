#!/usr/bin/env node
/**
 * **Titel zurück auf die Prüfliste — ein Aufruf, alles Weitere macht das Skript.**
 *
 *   node tools/erneut-melden.mjs 99088 20966:primevideo 196144 --grund "Test 4.21.0"
 *   node tools/erneut-melden.mjs --pruefen      (Teil von check:vor-commit)
 *
 * Eingabe ist nur die Kennung (AniList; bei Cartoons die negative aus `cartoons.json`), wahlweise mit Anbieter. Ohne Anbieter kommt der Titel
 * bei jedem Anbieter mit Prüfliste zurück, bei dem er einen Verweis hat (Netflix, Prime, Disney+).
 *
 * Daniel am 22.09.2026: „vereinfach das, sodass du nur an einer stelle sagen musst welche
 * einträge wieder auf die prüfliste sollen, und lass den mechanismus alle abhängigkeiten
 * automatisch machen". Anlass: Drei Testtitel standen in der Erweiterung, aber nicht in der
 * Status-App — die drei Listen waren neu erzeugt, der Prüfstand nicht. Die Kette hat vier
 * Glieder, und wer sie von Hand fährt, vergisst eins:
 *
 *   data/erneut-melden.yaml → extension/offene-{netflix,amazon,disney}.js (+ Standdateien)
 *     → public/data/pruefstand.json (Status-App) → Commit, Pull Request, Deploy
 *
 * Das Skript fährt alle vier, prüft danach, dass jeder neue Eintrag in seiner Liste **und** im
 * Prüfstand steht, und reicht einen Pull Request ein (seit 11.10.2026; gemergt wird von Hand nach `pr-nachrechnen.mjs`). `--pruefen` hält dieselbe Kette in `check:vor-commit` fest: Wer
 * die YAML-Datei von Hand ändert und die Listen vergisst, bekommt einen roten Lauf statt einer
 * stillen Lücke.
 */
import { readFileSync, appendFileSync, existsSync } from 'node:fs'
import { execFileSync, execSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'
import { verdachtsfaelle } from './verdacht.mjs'
import { legeWorktreeAn, restzweigHinweis } from './erneut-melden-worktree.mjs'
import { VOLLAUF_GRUND, vollaufAnbieter, vollaufBericht, vollaufTrennen, vollaufZiele, zurueckgestelltZeile } from './erneut-melden-vollauf.mjs'

const haupt = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const grundIdx = args.indexOf('--grund')
/* `--vollauf[=anbieter,…]`: alle Titel der Anbieter (Trockenlauf; `--scharf` schreibt wirklich), siehe erneut-melden-vollauf.mjs. */
const vollauf = vollaufAnbieter(args)
const scharf = args.includes('--scharf')
const grund = grundIdx >= 0 ? args[grundIdx + 1] : vollauf ? VOLLAUF_GRUND : 'erneut melden'
const ohnePush = args.includes('--ohne-push')
const nurNeu = args.includes('--neu-erzeugen')
const kennungen = args.filter((a, i) => !a.startsWith('--') && !(grundIdx >= 0 && i === grundIdx + 1))
/* Wer einreicht, arbeitet in einem eigenen Arbeitsbaum auf origin/main; der Hauptordner bleibt unberührt (Anlass 20.10.2026). */
const einreichen = !args.includes('--pruefen') && !ohnePush && !nurNeu && (kennungen.length > 0 || (Boolean(vollauf) && scharf))
const arbeitsbaum = einreichen ? legeWorktreeAn(haupt, new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14)) : null
if (arbeitsbaum) process.on('exit', arbeitsbaum.aufraeumen)
const wurzel = arbeitsbaum ? arbeitsbaum.pfad : haupt
const YAML = 'data/erneut-melden.yaml'
const ANBIETER = {
  netflix: { liste: 'extension/offene-netflix.js', erzeuger: 'tools/extension-offene-liste.mjs' },
  primevideo: { liste: 'extension/offene-amazon.js', erzeuger: 'tools/extension-offene-amazon.mjs' },
  disneyplus: { liste: 'extension/offene-disney.js', erzeuger: 'tools/extension-offene-disney.mjs' },
}
/* Alles, was die Kette schreibt — zusammen committet, sonst reißt sie (CLAUDE.md, vierter Fall). */
const DATEIEN = [
  YAML,
  'extension/offene-netflix.js',
  'extension/offene-amazon.js',
  'extension/offene-amazon-stand.js',
  'extension/offene-disney.js',
  'public/data/pruefliste-stand.json',
  'public/data/pruefstand.json',
]

const lies = (p) => readFileSync(resolve(wurzel, p), 'utf8')
const lauf = (befehl) => execSync(befehl, { cwd: wurzel, stdio: 'inherit' })
const roh = JSON.parse(lies('public/data/titles.json'))
/* Cartoons tragen negative Kennungen (cartoons.json); die Erzeuger der Prüflisten lesen sie ohnehin mit. */
const cartoons = existsSync(resolve(wurzel, 'public/data/cartoons.json')) ? JSON.parse(lies('public/data/cartoons.json')) : []
const titel = new Map([...(Array.isArray(roh) ? roh : roh.titles), ...cartoons].map((t) => [t.id, t]))
const name = (id) => titel.get(id)?.titleDe ?? titel.get(id)?.titleEn ?? `#${id}`

/* Vollauf ohne `--scharf`: nur zählen und sagen, was passieren würde — nichts schreiben, kein Arbeitsbaum. */
const heute = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })
const belege = existsSync(resolve(wurzel, 'data/dub-confirmed.yaml')) ? (yaml.load(lies('data/dub-confirmed.yaml')) ?? []) : []
const vollaufZielListe = vollauf ? vollaufZiele(titel.values(), vollauf) : null
/* Zurückgestellt: Titel mit Beleg von heute. Sie brechen den Vollauf nicht ab, werden gezählt und benannt (Auflage A5, PR 7560). */
const vollaufGetrennt = vollaufZielListe ? vollaufTrennen(vollaufZielListe.ziele, belege, heute) : null
const zurueckgestelltText = vollaufGetrennt ? zurueckgestelltZeile(vollaufGetrennt.zurueckgestellt, name) : null
if (vollauf && !scharf) {
  for (const zeile of vollaufBericht(vollaufZielListe)) console.log(zeile)
  if (zurueckgestelltText) console.log(zurueckgestelltText)
  process.exit(0)
}
if (zurueckgestelltText) console.log(zurueckgestelltText)

/* Der Prüfstand wird je Aufruf von `luecken` gebraucht — einmal lesen (ein Vollauf prüft Tausende Einträge). */
let pruefstandMerk = null

/** Titelseiten, die nur am Termin stehen (DRAMAtical Murder, 23.12.2026: Prime-Termin ohne Prime-Weg am Titel). */
const terminDatei = resolve(wurzel, 'public/data/releases.json')
const terminSeiten = (id, plattform) =>
  (existsSync(terminDatei) ? JSON.parse(readFileSync(terminDatei, 'utf8')) : []).filter((r) => r.titleId === id && r.platform === plattform && r.platformUrl).map((r) => r.platformUrl)

/** Steht der Titel in der Prüfliste und im Prüfstand seines Anbieters? Leer heißt: ja. */
function luecken(id, plattform) {
  const fehlt = []
  const wege = (titel.get(id)?.streams ?? []).filter((s) => s.platform === plattform).flatMap((s) => [s.url, s.seite].filter(Boolean))
  const urls = wege.length ? wege : terminSeiten(id, plattform)
  const liste = lies(ANBIETER[plattform].liste)
  /*
    **Auch unter der Kennung des Anbieters** (24.09.2026). Hat Netflix seine Staffeln einmal
    gemeldet, führt die Liste den Titel mit Netflix' Staffeln — ohne unsere AniList-Kennung, nur
    unter `"80063153"`. Kuroko stand so auf der Liste, und die Prüfung meldete „fehlt", bis jede
    neue Eintragung scheiterte.
  */
  const anbieterKennungen = urls.map((u) => /\/title\/(\d+)/.exec(u)?.[1]).filter(Boolean)
  if (
    !liste.includes(String(id)) &&
    !urls.some((u) => liste.includes(u)) &&
    !anbieterKennungen.some((k) => liste.includes(`"${k}"`))
  )
    fehlt.push(ANBIETER[plattform].liste)
  pruefstandMerk ??= JSON.parse(lies('public/data/pruefstand.json'))
  const stand = pruefstandMerk.anbieter.find((a) => a.plattform === plattform)
  if (!(stand?.ziele ?? []).some((z) => urls.includes(z.url))) fehlt.push('public/data/pruefstand.json')
  return fehlt
}

/** Alle offenen Wiedervorlagen aus der YAML-Datei, je Anbieter — dieselbe Funktion wie die Erzeuger. */
function offeneWiedervorlagen() {
  const offen = []
  for (const plattform of Object.keys(ANBIETER))
    for (const [id, v] of verdachtsfaelle(wurzel, plattform)) if (v.wiedervorlage) offen.push({ id, plattform })
  return offen
}

if (process.argv.includes('--pruefen')) {
  let fehler = 0
  for (const { id, plattform } of offeneWiedervorlagen()) {
    const fehlt = luecken(id, plattform)
    if (fehlt.length) {
      fehler++
      console.log(`  FEHL ${name(id)} (${id}, ${plattform}) steht in ${YAML}, fehlt in: ${fehlt.join(', ')}`)
    }
  }
  if (fehler) {
    console.log(`\n${fehler} Wiedervorlage(n) nicht nachgezogen — node tools/erneut-melden.mjs --neu-erzeugen`)
    process.exit(1)
  }
  console.log('Wiedervorlagen: alle offenen stehen in Prüfliste und Prüfstand')
  process.exit(0)
}

function erzeugen() {
  for (const a of Object.values(ANBIETER)) lauf(`node ${a.erzeuger}`)
  lauf('node tools/pruefstand.mjs')
}

const neu = []
if (vollaufGetrennt) neu.push(...vollaufGetrennt.aufnehmen)
for (const k of nurNeu ? [] : kennungen) {
  const [idText, plattform] = k.split(':')
  const id = Number(idText)
  if (!titel.has(id)) throw new Error(`${k}: keine Kennung im Bestand (titles.json, cartoons.json)`)
  const moeglich = [...new Set((titel.get(id).streams ?? []).map((s) => s.platform))].filter((p) => ANBIETER[p])
  const ziele = plattform ? [plattform] : moeglich
  if (!ziele.length) throw new Error(`${name(id)} (${id}): kein Verweis bei Netflix, Prime oder Disney+`)
  for (const p of ziele) {
    if (!moeglich.includes(p)) throw new Error(`${name(id)} (${id}): kein Verweis bei ${p}`)
    neu.push({ id, plattform: p })
  }
}
if (vollauf && !neu.length && !nurNeu && !kennungen.length) {
  console.log('Vollauf: nichts aufzunehmen (alle Titel zurückgestellt oder ohne Verweis) — nichts geschrieben.')
  process.exit(0)
}
if (!neu.length && !nurNeu) {
  console.log('Aufruf: node tools/erneut-melden.mjs <anilistId>[:netflix|primevideo|disneyplus] … [--grund "…"] [--ohne-push]')
  process.exit(1)
}

const vorhanden = yaml.load(lies(YAML)) ?? []
const zeilen = neu
  .filter((n) => !vorhanden.some((v) => v.anilistId === n.id && v.platform === n.plattform && v.seit === heute))
  .map((n) => `- { anilistId: ${n.id}, platform: ${n.plattform}, seit: '${heute}', grund: ${JSON.stringify(grund)} }`)
if (zeilen.length) appendFileSync(resolve(wurzel, YAML), zeilen.join('\n') + '\n')

erzeugen()

/*
  **Ein Titel mit Beleg von heute lässt sich erst morgen erneut vorlegen.** Belege tragen nur das
  Datum (`checkedAt: '2026-09-22'`, `fetch-pruefungen.ts`), und eine Wiedervorlage gilt als erfüllt,
  sobald ein Beleg mit `checkedAt >= seit` da ist — der von heute zählt also schon. Gemessen am
  22.09.2026 an Dr. Stone: Stone Wars (113936). Das Skript sagt es, statt still zu scheitern.
*/
let fehlt = 0
for (const n of neu) {
  const l = luecken(n.id, n.plattform)
  if (!l.length) {
    console.log(`  ok   ${name(n.id)} (${n.id}, ${n.plattform})`)
    continue
  }
  fehlt++
  const heuteBelegt = belege.some((b) => b.anilistId === n.id && b.platform === n.plattform && String(b.checkedAt ?? '') >= heute)
  console.log(
    `  FEHL ${name(n.id)} (${n.id}, ${n.plattform}) ` +
      (heuteBelegt ? 'hat schon einen Beleg von heute — erst ab morgen erneut vorlegbar' : `nicht auf der Liste: ${l.join(', ')}`),
  )
}
if (fehlt && zeilen.length) {
  /* Nichts halb stehen lassen: Die YAML-Zeilen und die neu erzeugten Listen zurücknehmen. */
  execSync(`git checkout -q -- ${DATEIEN.join(' ')}`, { cwd: wurzel })
  console.log('Zurückgenommen — nichts geändert.')
}
if (fehlt) process.exit(1)
if (ohnePush) process.exit(0)

lauf('npm run check:vor-commit')
if (nurNeu) {
  /* `--neu-erzeugen` arbeitet im aktuellen Ordner und bleibt auf dem aktuellen Zweig: kein eigener Zweig, kein eigener PR. */
  console.log('Neu erzeugt und geprüft — Änderungen liegen im aktuellen Ordner, bitte alles stagen und auf dem PR-Zweig committen.')
  process.exit(0)
}
/* Direkt nach main geht seit dem 11.10.2026 nichts mehr (Ruleset `main-pruefweg`): eigener Zweig (im Arbeitsbaum angelegt), Pull Request (ohne Auto-Merge). */
lauf(`git add ${DATEIEN.join(' ')}`)
/* Ein Vollauf nennt Zahlen statt tausend Titel (die Commit-Nachricht bliebe sonst ungelesen). */
const titelListe = vollauf
  ? `Vollauf (${neu.length} Einträge: ${Object.entries(Object.groupBy(neu, (n) => n.plattform)).map(([p, l]) => `${p} ${l.length}`).join(', ')}${vollaufGetrennt.zurueckgestellt.length ? `; ${vollaufGetrennt.zurueckgestellt.length} zurückgestellt` : ''})`
  : neu.map((n) => `${name(n.id)} (${n.plattform})`).join(', ')
const nachricht = `Prüfliste: ${titelListe} erneut melden\n\nGrund: ${grund}. Erzeugt von tools/erneut-melden.mjs.`
execSync('git commit -q -F -', { cwd: wurzel, input: nachricht, stdio: ['pipe', 'inherit', 'inherit'] })
/*
  **Ein Bestandslauf dazwischen ist kein Abbruchgrund** (24.09.2026). Zwischen Erzeugen und Push
  committete ein Lauf neue Listen; das Rebase blieb mit Konflikten in `offene-netflix.js` und
  `pruefstand.json` stehen. Beides ist erzeugt: den Stand des Laufs nehmen, auf ihm neu erzeugen,
  weiter. Nur ein Konflikt in der YAML selbst braucht einen Menschen.
*/
try {
  execSync('git pull -q --rebase --autostash origin main', { cwd: wurzel, stdio: 'inherit' })
} catch {
  const konflikte = execSync('git diff --name-only --diff-filter=U', { cwd: wurzel, encoding: 'utf8' }).split('\n').filter(Boolean)
  if (!konflikte.length || konflikte.includes(YAML) || konflikte.some((d) => !DATEIEN.includes(d))) {
    console.error(`Rebase mit Konflikten in: ${konflikte.join(', ') || '(unbekannt)'} — bitte von Hand lösen.`)
    process.exit(1)
  }
  /* Im Rebase ist „ours" der Stand, auf den gesetzt wird — der des Bestandslaufs. */
  execSync(`git checkout --ours -- ${konflikte.join(' ')}`, { cwd: wurzel })
  erzeugen()
  execSync(`git add ${DATEIEN.join(' ')}`, { cwd: wurzel })
  execSync('git rebase --continue', { cwd: wurzel, stdio: 'inherit', env: { ...process.env, GIT_EDITOR: 'true' } })
  console.log(`Konflikt mit einem Bestandslauf gelöst: ${konflikte.join(', ')} neu erzeugt.`)
}
/* Die Vorprüfung verlangt, dass der PR-Text jede geänderte Datei nennt. */
const geaendert = execSync('git diff --name-only origin/main...HEAD', { cwd: wurzel, encoding: 'utf8' }).split('\n').filter(Boolean)
const prText = `${nachricht}\n\nGeänderte Dateien (erzeugt): ${geaendert.map((d) => `\`${d}\``).join(', ')}.`
try {
  execFileSync('bash', ['tools/pr-einreichen.sh', nachricht.split('\n')[0], prText], { cwd: wurzel, stdio: 'inherit' })
} catch (e) {
  /* Der Exit-Handler löscht den lokalen Zweig; ein schon gepushter Zweig auf origin bliebe sonst unbemerkt liegen. */
  const hinweis = restzweigHinweis(wurzel, arbeitsbaum.zweig)
  if (hinweis) console.error(hinweis)
  process.exit(e.status || 1)
}
console.log('Als Pull Request eingereicht — Merge nach Freigabe und `node tools/pr-nachrechnen.mjs <PR>` von Hand, danach zeigt die Status-App die Titel.')
