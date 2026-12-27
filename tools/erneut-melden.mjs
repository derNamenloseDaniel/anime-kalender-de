#!/usr/bin/env node
/**
 * **Titel zurück auf die Prüfliste — ein Aufruf, alles Weitere macht das Skript.**
 *
 *   node tools/erneut-melden.mjs 99088 20966:primevideo 196144 --grund "Test 4.21.0"
 *   node tools/erneut-melden.mjs --pruefen      (Teil von check:vor-commit)
 *
 * Eingabe ist nur die Kennung (AniList; bei Cartoons und westlichen Filmen die negative aus `cartoons.json`, `animationsfilme.json`), wahlweise mit Anbieter. Ohne Anbieter kommt der Titel
 * bei jedem Anbieter mit Prüfliste zurück, bei dem er einen Verweis hat (Netflix, Prime, Disney+).
 *
 * Daniel am 22.09.2026: „vereinfach das, sodass du nur an einer stelle sagen musst welche
 * einträge wieder auf die prüfliste sollen, und lass den mechanismus alle abhängigkeiten
 * automatisch machen". Anlass: Drei Testtitel standen in der Erweiterung, aber nicht in der
 * Status-App — die drei Listen waren neu erzeugt, der Prüfstand nicht. Die Kette hat vier
 * Glieder, und wer sie von Hand fährt, vergisst eins:
 *
 *   data/erneut-melden.yaml → extension/offene-{netflix,amazon,disney}.js (+ Standdateien)
 *     → public/data/pruefstand.json (Status-App) → Bau, Deploy
 *
 * Das Skript erzeugt die Listen zur Probe, prüft, dass jeder neue Eintrag in seiner Liste **und** im
 * Prüfstand steht, und reicht einen Pull Request **nur mit der YAML** ein (gemergt wird von Hand nach `pr-nachrechnen.mjs`);
 * die Listen erzeugt der Bau, sonst kollidieren sie im Sammelzug mit den Bot-Läufen (24.12.2026).
 * `--pruefen` (`check:vor-commit`) ist rot bei Fehlern der YAML; streng auf die Listen prüft `wiedervorlage-bestand-pruefen.mjs`.
 */
import { readFileSync, appendFileSync, existsSync } from 'node:fs'
import { execFileSync, execSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'
import { legeWorktreeAn, restzweigHinweis } from './erneut-melden-worktree.mjs'
import { istFilmKennung } from '../shared/film-kennung.ts'
import { VOLLAUF_GRUND, vollaufAnbieter, vollaufBericht, vollaufTrennen, vollaufZiele, zurueckgestelltZeile } from './erneut-melden-vollauf.mjs'
import { ANBIETER, YAML, ladeTitel, offeneWiedervorlagen, wiedervorlagePruefung, yamlFehler } from './wiedervorlage-luecken.mjs'
import { LISTEN_DATEIEN } from './zug-bau-dateien.mjs'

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
/* Was die Kette anfasst (Rücknahme bei FEHL). Committet wird nur die YAML, die Listen erzeugt der nächste Bau. */
const DATEIEN = [YAML, ...LISTEN_DATEIEN]

const lies = (p) => readFileSync(resolve(wurzel, p), 'utf8')
const lauf = (befehl) => execSync(befehl, { cwd: wurzel, stdio: 'inherit' })
const titel = ladeTitel(wurzel)
const name = (id) => titel.get(id)?.titleDe ?? titel.get(id)?.titleEn ?? `#${id}`

/* Vollauf ohne `--scharf`: nur zählen und sagen, was passieren würde — nichts schreiben, kein Arbeitsbaum. */
const heute = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })
const belege = existsSync(resolve(wurzel, 'data/dub-confirmed.yaml')) ? (yaml.load(lies('data/dub-confirmed.yaml')) ?? []) : []
/* Ohne westliche Filme (27.12.2026): Eine Wiedervorlage je Film überginge die Obergrenze der Liste und „laut JustWatch“ (`pruef-filme.ts`). */
const vollaufZielListe = vollauf ? vollaufZiele([...titel.values()].filter((t) => !istFilmKennung(t.id)), vollauf) : null
/* Zurückgestellt: Titel mit Beleg von heute. Sie brechen den Vollauf nicht ab, werden gezählt und benannt (Auflage A5, PR 7560). */
const vollaufGetrennt = vollaufZielListe ? vollaufTrennen(vollaufZielListe.ziele, belege, heute) : null
const zurueckgestelltText = vollaufGetrennt ? zurueckgestelltZeile(vollaufGetrennt.zurueckgestellt, name) : null
if (vollauf && !scharf) {
  for (const zeile of vollaufBericht(vollaufZielListe)) console.log(zeile)
  if (zurueckgestelltText) console.log(zurueckgestelltText)
  process.exit(0)
}
if (zurueckgestelltText) console.log(zurueckgestelltText)

const { luecken } = wiedervorlagePruefung(wurzel, titel)

/* `--pruefen`: rot nur bei Fehlern der YAML. Ein fehlender Listeneintrag ist ein Hinweis (der nächste Bau erzeugt die Listen), streng prüft `wiedervorlage-bestand-pruefen.mjs`. */
if (process.argv.includes('--pruefen')) {
  const falsch = yamlFehler(wurzel, titel)
  for (const f of falsch) console.log(`  FEHL ${f}`)
  if (falsch.length) process.exit(1)
  let offen = 0
  for (const { id, plattform } of offeneWiedervorlagen(wurzel)) {
    const fehlt = luecken(id, plattform)
    if (!fehlt.length) continue
    offen++
    console.log(`  Hinweis: ${name(id)} (${id}, ${plattform}) steht in ${YAML}, noch nicht in: ${fehlt.join(', ')}`)
  }
  console.log(offen ? `${offen} Wiedervorlage(n) erst nach dem nächsten Bau auf der Prüfliste` : 'Wiedervorlagen: alle offenen stehen in Prüfliste und Prüfstand')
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
  if (!titel.has(id)) throw new Error(`${k}: keine Kennung im Bestand (titles.json, cartoons.json, animationsfilme.json)`)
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
  console.log('Neu erzeugt und geprüft — Änderungen liegen im aktuellen Ordner; auf den PR-Zweig gehört nur die YAML, die Listen erzeugt der Bau.')
  process.exit(0)
}
/* Direkt nach main geht seit dem 11.10.2026 nichts mehr (Ruleset `main-pruefweg`): eigener Zweig (im Arbeitsbaum angelegt), Pull Request (ohne Auto-Merge). */
lauf(`git add ${YAML}`)
/* Ein Vollauf nennt Zahlen statt tausend Titel (die Commit-Nachricht bliebe sonst ungelesen). */
const titelListe = vollauf
  ? `Vollauf (${neu.length} Einträge: ${Object.entries(Object.groupBy(neu, (n) => n.plattform)).map(([p, l]) => `${p} ${l.length}`).join(', ')}${vollaufGetrennt.zurueckgestellt.length ? `; ${vollaufGetrennt.zurueckgestellt.length} zurückgestellt` : ''})`
  : neu.map((n) => `${name(n.id)} (${n.plattform})`).join(', ')
const nachricht = `Prüfliste: ${titelListe} erneut melden\n\nGrund: ${grund}. Eingetragen von tools/erneut-melden.mjs, die Prüflisten erzeugt der nächste Bau.`
execSync('git commit -q -F -', { cwd: wurzel, input: nachricht, stdio: ['pipe', 'inherit', 'inherit'] })
/* Die erzeugten Listen bleiben draußen (Zug-Halt 24.12.); der Arbeitsbaum ist wegwerfbar. */
execSync(`git checkout -q -- ${LISTEN_DATEIEN.join(' ')}`, { cwd: wurzel })
try {
  execSync('git pull -q --rebase --autostash origin main', { cwd: wurzel, stdio: 'inherit' })
} catch {
  console.error(`Rebase auf main gescheitert (Konflikt in ${YAML}?) — bitte von Hand lösen.`)
  process.exit(1)
}
/* Die Vorprüfung verlangt, dass der PR-Text jede geänderte Datei nennt. */
const geaendert = execSync('git diff --name-only origin/main...HEAD', { cwd: wurzel, encoding: 'utf8' }).split('\n').filter(Boolean)
const prText = `${nachricht}\n\nGeänderte Dateien: ${geaendert.map((d) => `\`${d}\``).join(', ')}.`
try {
  execFileSync('bash', ['tools/pr-einreichen.sh', nachricht.split('\n')[0], prText], { cwd: wurzel, stdio: 'inherit' })
} catch (e) {
  /* Der Exit-Handler löscht den lokalen Zweig; ein schon gepushter Zweig auf origin bliebe sonst unbemerkt liegen. */
  const hinweis = restzweigHinweis(wurzel, arbeitsbaum.zweig)
  if (hinweis) console.error(hinweis)
  process.exit(e.status || 1)
}
console.log('Als Pull Request eingereicht — Merge nach Freigabe und `node tools/pr-nachrechnen.mjs <PR>` von Hand, die Status-App zeigt die Titel nach dem nächsten Bau.')
