#!/usr/bin/env node
/**
 * Titel im Sammel-PR zurückhalten (22.12.2026): Ist der Probebau (`tools/quellen-bauprobe.sh`) nur an einzelnen Titeln rot, bleibt deren neuer Stand
 * draußen, der alte gilt weiter, der Rest geht durch. Anlass: PR 7662 hielt wegen drei Titeln 1.760 frische JustWatch-Befunde zwei Tage auf.
 *
 * Gelockert wird nichts: Zurückgehalten heißt „Quell-Einträge wie auf main“ (`tools/sammel-eintraege.mjs`), danach laufen Probebau und `check:logic` erneut und
 * müssen grün sein (`tools/quellen-zurueckhalten.sh`). Rot bleibt der PR, wenn ein Fehler keinen eindeutigen Titel nennt, der Fund am Titel nichts
 * geändert hat, oder mehr als `OBERGRENZE` Titel betroffen sind. Die Grenze ist die des Bestandsbaus (3): In den 14 Tagen bis zum 22.12.2026 waren es je
 * Fall ein bis drei Titel; der eine Fall mit sechs (PR 7380) war ein Fehler in der Ableitung, kein Fehler an einzelnen Titeln.
 *
 * Je Fund (Workflow/Job/Nachricht) hält `data/sammel-zurueckgehalten/<fund>.json` fest, wer zurückgehalten ist und im wievielten Lauf in Folge; die Datei
 * reist im PR mit und verschwindet mit dem ersten Fund ohne Zurückgehaltene. Ab `ALARM_AB` Läufen meldet `tools/laeufe-aufraeumen.mjs` ALARM.
 *
 * Aufruf (nur `tools/quellen-bauprobe.sh` und `tools/quellen-zurueckhalten.sh`):
 *   titel <protokoll> <gruen|rot> <ordner>          schreibt `<ordner>/titel.json`, wenn sich alle Befunde Titeln zuordnen lassen; Exit 1: nicht (Grund auf stdout)
 *   anwenden <ordner> <basis> <fund> <schluessel>   setzt die Einträge im Arbeitsbaum zurück, schreibt Zustand und `<ordner>/bericht.md`; Exit 1: nicht möglich
 *   aufheben <schluessel>                           löscht den Zustand dieses Funds; Exit 1: es gab keinen
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { todayIso } from '../shared/time.ts'
import { WAHL, entscheide, liesMarken } from './quarantaene.mjs'
import { setzeZurueck } from './sammel-eintraege.mjs'

export const ORDNER = 'data/sammel-zurueckgehalten'
export const ALARM_AB = 2
/** Was vor dem Vergleich mit der Basis rot endet (`npm run data:bauprobe-basis`): der Bau selbst und die eine Bestandsprüfung dahinter. */
const VOR_DEM_VERGLEICH = new Set(['bau-widerspruch', 'ja-hat-weg'])

/** Dateiname je Fund: parallele Jobs schreiben verschiedene Dateien und kommen einander nicht in die Quere. */
export const zustandsPfad = (schluessel) => `${ORDNER}/${schluessel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.json`

/**
 * Die Titel hinter dem Ergebnis eines Probebaus. Grün: die, die der Bestandsbau nach dem Merge ganz aus dem Datensatz nähme (`WAHL`).
 * Rot nach dem Vergleich mit der Basis: die, die er als Ursache nennt (`WAHL`, auch Cartoons). Rot davor: nur, wenn jede ✖-Zeile eine Marke hat.
 * Ob es ohne ihren neuen Stand grün ist, entscheidet danach immer der erneute Probebau.
 */
export function titelAusProtokoll(text, gruen) {
  const wahl = liesMarken(text, WAHL)
  if (gruen || wahl.length) return { titel: wahl }
  const titel = liesMarken(text).filter((m) => VOR_DEM_VERGLEICH.has(m.pruefung))
  const fehler = text.split('\n').filter((z) => /^\s*✖/.test(z)).length
  if (!titel.length) return { sperre: 'kein Befund nennt einen eindeutigen Titel' }
  if (titel.length !== fehler) return { sperre: `${fehler - titel.length} von ${fehler} Befunden nennen keinen eindeutigen Titel` }
  return { titel }
}

/** Neuer Zustand des Funds: war der Titel im vorigen Lauf schon zurückgehalten, zählt der Lauf weiter, sonst beginnt er bei 1. */
export function neuerZustand({ schluessel, titel, belegt, vorher, heute }) {
  const alt = new Map((vorher?.titel ?? []).map((t) => [t.titleId, t]))
  return {
    fund: schluessel,
    titel: titel.map(({ titleId, pruefung, grund }) => ({
      titleId,
      pruefung,
      grund,
      seit: alt.get(titleId)?.seit ?? heute,
      laeufe: (alt.get(titleId)?.laeufe ?? 0) + 1,
      eintraege: belegt.get(titleId),
    })),
  }
}

const eintragText = ({ datei, eintrag, weitere }) => `${datei}${weitere ? ` (${eintrag}, gilt auch für ${weitere} weitere Titel)` : ''}`
const laufText = (t) => (t.laeufe >= ALARM_AB ? `**ALARM: ${t.laeufe}. Lauf in Folge, seit ${t.seit}**` : 'erster Lauf')

/** Abschnitt für PR-Text und Zusammenfassung des Laufs. */
export function bericht(zustand) {
  const zeilen = zustand.titel.map((t) => `- ${t.titleId} (${t.pruefung}), ${laufText(t)}: ${t.grund} — alter Stand in ${t.eintraege.map(eintragText).join(', ')}`)
  return [`**Zurückgehalten: ${zustand.titel.length} Titel.** Ihr neuer Stand bleibt draußen, der alte gilt weiter, der Rest geht durch.`, '', ...zeilen].join('\n')
}

/** Zeilen für die Wache (`tools/laeufe-aufraeumen.mjs`), je Titel eine; unlesbare Zustandsdateien sind selbst eine ALARM-Zeile. */
export function zurueckgehaltenZeilen(wurzel) {
  const ordner = join(wurzel, ORDNER)
  if (!existsSync(ordner)) return []
  return readdirSync(ordner).filter((d) => d.endsWith('.json')).sort().flatMap((datei) => {
    try {
      const { fund, titel } = JSON.parse(readFileSync(join(ordner, datei), 'utf8'))
      return titel.map((t) => `${t.laeufe >= ALARM_AB ? 'ALARM ' : ''}Sammler hält Titel ${t.titleId} zurück, ${t.laeufe}. Lauf in Folge, seit ${t.seit} (${fund}): ${t.grund}`)
    } catch (fehler) {
      return [`ALARM? ${ORDNER}/${datei} nicht lesbar: ${String(fehler.message).split('\n')[0]}`]
    }
  })
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 29, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
/** Inhalt einer Datei in einem Commit; `null`, wenn sie dort fehlt. */
const inhalt = (ref, datei) => (git('ls-tree', '--name-only', ref, '--', datei).trim() ? git('show', `${ref}:${datei}`) : null)
const liesJson = (pfad, leer) => (existsSync(pfad) ? JSON.parse(readFileSync(pfad, 'utf8')) : leer)

function befehlTitel([protokoll, ergebnis, ordner]) {
  const { titel, sperre } = titelAusProtokoll(readFileSync(protokoll, 'utf8'), ergebnis === 'gruen')
  rmSync(join(ordner, 'titel.json'), { force: true })
  if (sperre) return sperre
  if (titel.length) writeFileSync(join(ordner, 'titel.json'), JSON.stringify(titel))
  return undefined
}

function befehlAnwenden([ordner, basis, fund, schluessel]) {
  const urteil = entscheide(liesJson(join(ordner, 'liste.json'), []), liesJson(join(ordner, 'titel.json'), []), { cartoons: true })
  if (urteil.sperre) return urteil.sperre
  const geaendert = git('-c', 'core.quotepath=off', 'diff', '--name-only', '--no-renames', basis, fund).split('\n').filter(Boolean)
  const e = setzeZurueck({ titel: urteil.liste, geaendert, lies: (d) => ({ alt: inhalt(basis, d), neu: inhalt(fund, d) }) })
  if (e.ohneBeleg.length) return `der Fund hat an diesen Titeln keinen zuordenbaren Eintrag geändert: ${e.ohneBeleg.join(', ')}`
  if (e.unberuehrt.length) return `Datei nicht treu zu schreiben: ${e.unberuehrt.join(', ')}`
  const pfad = zustandsPfad(schluessel)
  const vorher = inhalt(basis, pfad)
  const zustand = neuerZustand({ schluessel, titel: urteil.liste, belegt: e.belegt, vorher: vorher && JSON.parse(vorher), heute: todayIso() })
  for (const [datei, text] of e.schreiben) writeFileSync(datei, text)
  mkdirSync(ORDNER, { recursive: true })
  writeFileSync(pfad, `${JSON.stringify(zustand, null, 2)}\n`)
  writeFileSync(join(ordner, 'liste.json'), JSON.stringify(urteil.liste))
  writeFileSync(join(ordner, 'bericht.md'), `${bericht(zustand)}\n`)
  return undefined
}

function befehlAufheben([schluessel]) {
  const pfad = zustandsPfad(schluessel)
  if (!existsSync(pfad)) return 'nichts zurückgehalten'
  rmSync(pfad)
  return undefined
}

const BEFEHLE = { titel: [befehlTitel, 3], anwenden: [befehlAnwenden, 4], aufheben: [befehlAufheben, 1] }

/** Exit 0: getan; 1: nicht (Grund auf stdout); 2: falscher Aufruf. */
export function main([befehl, ...args]) {
  const [fn, zahl] = BEFEHLE[befehl] ?? []
  if (!fn || args.length !== zahl) {
    console.log('Aufruf: node tools/sammel-zurueckhalten.mjs titel <protokoll> <gruen|rot> <ordner> | anwenden <ordner> <basis> <fund> <schluessel> | aufheben <schluessel>')
    return 2
  }
  const grund = fn(args)
  if (grund) console.log(grund)
  return grund ? 1 : 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)))
