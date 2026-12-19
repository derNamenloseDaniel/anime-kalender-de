/**
 * Wache „Bestand aus einem Bau“ (N-710, Befund N-706): Auf `zug` lagen am 19.12. Bestandsdateien aus verschiedenen Bauten (die Kopfdatei der Datenbank aus
 * einem älteren PR, Meta und Kachel-Dateien aus dem Bot-Bau danach), weil `main` die Kopfdatei schon mitbaut, `zug` diese Commits aber erst mit dem nächsten
 * Nachzug main→zug bekommt. Folge: `check:cls-erstladen` und `check-datenbank-kopf-bestand` wurden rot, und jeder UI-PR geriet in Verdacht, ohne schuld zu sein.
 *
 * Die Wache nennt die Ursache sofort. Gemeinsamer Baustempel ist der Tag (Berlin): `meta.json` trägt `generatedAt`, die Kopfdatei `stand`. Titel-Kern, Kachel-
 * Datei und Releases tragen keinen eigenen Stempel (nackte Listen; ein Stempel darin änderte den Leser, und ein Zeitstempel in der Kopfdatei zählte nicht
 * als reiner Stempel in `tools/stempel-nur.mjs` und löste Bau-Commits ohne Inhalt aus); ihr Stand zeigt sich an `meta.json`, das mit ihnen geschrieben wird.
 *
 * Die Kopfdatei entsteht nach `meta.json` im selben Bau (`pipeline/build.ts`): `stand` ist deshalb der Tag von `generatedAt` oder der Tag danach (ein Bau über
 * Mitternacht). Alles Ältere stammt aus einem früheren Bau.
 *
 * Aufruf: `node tools/bestand-gleichstand.mjs [Wurzel]` (liest `public/data`; Exit 1 bei gemischtem Stand oder fehlendem Stempel).
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { addDays, toIsoDate } from '../shared/time.ts'

const TAG = /^\d{4}-\d\d-\d\d$/
const ZEITPUNKT = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/

/** Berliner Tag eines Stempels (Tag oder ISO-Zeitpunkt); sonst `null`. */
export function tagVon(stempel) {
  if (typeof stempel !== 'string') return null
  if (TAG.test(stempel)) return stempel
  if (!ZEITPUNKT.test(stempel)) return null
  const d = new Date(stempel)
  return Number.isNaN(d.getTime()) ? null : toIsoDate(d)
}

/**
 * Urteil über zwei Glieder `{ datei, stempel }`: `meta` (Bezugsstempel des Baus) und `kopf` (entsteht danach).
 * Liefert `null` (gleicher Bau) oder `{ art: 'gemischt' | 'fehlt', text }`.
 */
export function gleichstand(meta, kopf) {
  const fehlend = [meta, kopf].filter((g) => tagVon(g.stempel) === null)
  if (fehlend.length) {
    return { art: 'fehlt', text: `Baustempel fehlt oder unlesbar: ${fehlend.map((g) => `${g.datei} ${JSON.stringify(g.stempel ?? null)}`).join(', ')}` }
  }
  const bezug = tagVon(meta.stempel)
  const tag = tagVon(kopf.stempel)
  if (tag === bezug || tag === addDays(bezug, 1)) return null
  return {
    art: 'gemischt',
    text: `Bestandsdateien aus verschiedenen Bauten: ${kopf.datei} ${kopf.stempel} vs ${meta.datei} ${meta.stempel} – Ursache Datenstand von zug, nicht der PR; behebt sich mit dem nächsten Nachzug main→zug`,
  }
}

/** Liest die beiden Stempel aus `<wurzel>/public/data`; fehlt eine Datei oder das Feld, bleibt der Stempel `null`. */
export function gliederLesen(wurzel) {
  const lies = (name, feld) => {
    const pfad = path.join(wurzel, 'public', 'data', name)
    if (!existsSync(pfad)) return null
    try {
      return JSON.parse(readFileSync(pfad, 'utf8'))?.[feld] ?? null
    } catch (e) {
      console.error(`${name} unlesbar: ${e.message}`)
      return null
    }
  }
  return { meta: { datei: 'meta.json', stempel: lies('meta.json', 'generatedAt') }, kopf: { datei: 'datenbank-kopf.json', stempel: lies('datenbank-kopf.json', 'stand') } }
}

/** Urteil für den Bestand unter `wurzel` (siehe `gleichstand`). */
export function bestandGleichstand(wurzel) {
  const { meta, kopf } = gliederLesen(wurzel)
  return gleichstand(meta, kopf)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const urteil = bestandGleichstand(path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '..')))
  if (urteil) console.error(`✖ ${urteil.text}`)
  else console.log('Bestand aus einem Bau: Kopfdatei und meta.json tragen denselben Tag.')
  process.exitCode = urteil ? 1 : 0
}
