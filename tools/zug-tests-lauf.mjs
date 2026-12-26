/**
 * Kindprozess von `zug-tests.mjs`: fährt Prüfungen im Arbeitsbaum gleichzeitig, bis eine gemeinsame Frist abläuft. Eigener Prozess, weil der Nacht-Merger
 * durchgehend synchron ist und weil die Umgebung hier schon ohne Token ist (`testUmgebung`).
 *
 *   node tools/zug-tests-lauf.mjs   stdin: { ort, fristMs, pruefungen: [{ pfad, tsx, dauer }] }   stdout: JSON [{ pfad, stand: 'gruen'|'rot'|'zeit', ende: [Zeilen] }]
 *
 * `ort` = { art: 'direkt', baum } oder ein Ort aus `zug-tests-kapsel.mjs`: dann läuft jede Prüfung in einer eigenen Kapsel, dieser Prozess selbst nicht.
 * 'zeit': von der Frist beendet oder nie begonnen (auch: die Kapsel stand nicht); das ist kein Urteil über die Prüfung.
 *
 * Gestartet wird wie in `check:logic` (`lauf-tempo.mjs`, `tsx-tempo.cjs`): Lader statt `tsx/cli`, gemeinsame Speicher, Vorwärmen, ein Platz mehr als Kerne. Das Tor plant
 * nach den Messdauern der Kette; startet es langsamer als sie, reicht die Frist nicht (23.12.2026, PR 7918: 184 von 248 offen).
 */
import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { POOLGROESSE, letzteZeilen, starteMitWiederholung } from './arbeiterpool.mjs'
import { NODE_SCHALTER, VORWAERMEN_AB, sammelimport, tempoUmgebung } from './lauf-tempo.mjs'
import { tempLauf } from './temp-lauf.mjs'
import { STEHT, kapselBefehl } from './zug-tests-kapsel.mjs'

const MINDEST_REST_S = 1
/** Ab dieser Messdauer startet eine Prüfung vor allen anderen: Finge sie spät an, liefe sie am Ende allein weiter. */
const LANG_S = 10
/** Die Kapsel beendet sich selbst; der Läufer greift erst danach ein. */
const KAPSEL_RESERVE_S = 5
/** Obergrenze für das Vorwärmen, es läuft neben den ersten Prüfungen her. */
const WARM_FRIST_S = 60
const LADER = 'tsx/dist/loader.mjs'
const VORLADER = 'tools/tsx-tempo.cjs'
/** Der Stand, wie ihn ein Befehl in der Kapsel sieht. */
const KAPSEL_BAUM = '/mnt/werk'
/** So viele Prüfungen laufen gleichzeitig, wie in `check:logic`, aus dem die Messdauern stammen: Einige warten nur (die Wartezeit ist ihr Prüfgegenstand), ihr Kern stünde sonst still. */
export const PLAETZE = Math.min(6, POOLGROESSE + 1)

const FEHLERZEILE = /^\w*Error\b.*: |[✗✖]/

/** Das Ende einer roten Ausgabe: die erste Fehlerzeile (bei Node steht sie weit über dem Schluss), dann die letzten Zeilen. */
export function auszug(teile) {
  const zeilen = letzteZeilen(teile, 200).filter((z) => z !== STEHT)
  const schluss = zeilen.slice(-8)
  const kern = zeilen.find((z) => FEHLERZEILE.test(z))
  return kern === undefined || schluss.includes(kern) ? schluss : [kern, ...schluss]
}

const mitTsx = (...rest) => [process.execPath, ...NODE_SCHALTER, '--import', `./node_modules/${LADER}`, ...rest]

/** Variablen der gemeinsamen Speicher am Ort; ein Stand ohne den Vorlader (älter als er) prüft dasselbe, nur langsamer. */
function tempo(ort, env) {
  const direkt = ort.art === 'direkt'
  const vorlader = join(direkt ? ort.baum : KAPSEL_BAUM, VORLADER).replace(/\\/g, '/')
  const da = existsSync(direkt ? vorlader : join(ort.werk, 'stand', VORLADER))
  return { ...tempoUmgebung(direkt ? (env.TMPDIR ?? tmpdir()) : '/tmp'), ...(da ? { NODE_OPTIONS: `--require ${vorlader}` } : {}) }
}

/** Auftrag für den Prozessstart und dessen Frist (s) für den Befehl `argv` am Ort; `platz` = Nummer unter den gleichzeitigen. */
function auftrag(ort, argv, restS, env, platz) {
  if (ort.art === 'direkt') return [{ befehl: argv[0], args: argv.slice(1), cwd: ort.baum, env: { ...env, ...tempo(ort, env) } }, restS]
  return [{ ...kapselBefehl(ort, argv, restS, ort.sudo, { platz, zusatz: tempo(ort, env) }), cwd: '/', env }, restS + KAPSEL_RESERVE_S]
}

/**
 * Befehl, der alle TypeScript-Prüfungen in den gemeinsamen Speicher übersetzt, ohne eine auszuführen (`sammelimport`; scheitert am fehlenden Namen in der ersten).
 * Der Text geht als Argument mit: Dieser Prozess darf nichts in das /tmp des Werks schreiben, dort kann ein Verweis aus dem PR liegen.
 */
function vorwaermen(ort, pfade) {
  const baum = ort.art === 'direkt' ? ort.baum : KAPSEL_BAUM
  return mitTsx('--input-type=module', '-e', sammelimport(pfade, baum, join(baum, pfade[0])))
}

const stehtKapsel = (teile) => teile.some(([, d]) => String(d).includes(STEHT))

/**
 * Startreihenfolge: erst die langen, dann wie bestellt (das Tor bestellt die nächsten zuerst). Läuft die Frist ab, fehlen so die entfernten. „Längste zuerst“ für alle
 * ließ die kurzen liegen, gleich wie nah: bei PR 8192 159 der näheren Hälfte, jetzt keine; der ganze Durchgang dauert dafür bis zu 4 s länger (an den Messdauern gerechnet).
 */
function startfolge(pruefungen) {
  const lang = pruefungen.filter((p) => p.dauer >= LANG_S).sort((a, b) => b.dauer - a.dauer)
  return [...lang, ...pruefungen.filter((p) => p.dauer < LANG_S)]
}

/** Fährt `pruefungen` in der `startfolge`; `starte(auftrag, fristS)` und `jetzt()` sind für Tests einspeisbar. */
export async function fahre({ ort, fristMs, pruefungen }, { env = process.env, plaetze = PLAETZE, starte = starteMitWiederholung, jetzt = () => performance.now() } = {}) {
  const ende = jetzt() + fristMs
  const reihe = startfolge(pruefungen)
  const mitTypen = reihe.filter((p) => p.tsx).map((p) => p.pfad)
  // Ohne tsx wäre jede TypeScript-Prüfung rot, hier und in der Gegenprobe, und zählte dann als „schon auf zug rot“
  const pakete = ort.art === 'direkt' ? join(ort.baum, 'node_modules') : (ort.pakete ?? '')
  if (mitTypen.length > 0 && !existsSync(join(pakete, LADER))) throw new Error('tsx fehlt in den Paketen')
  const ergebnis = new Map()
  const arbeiter = async (platz) => {
    for (let p = reihe.shift(); p !== undefined; p = reihe.shift()) {
      const restS = (ende - jetzt()) / 1000
      if (restS < MINDEST_REST_S) {
        ergebnis.set(p.pfad, { pfad: p.pfad, stand: 'zeit', ende: [] })
        continue
      }
      const e = await starte(...auftrag(ort, p.tsx ? mitTsx(p.pfad) : [process.execPath, p.pfad], restS, env, platz))
      const begonnen = ort.art === 'direkt' || stehtKapsel(e.teile)
      const stand = !begonnen ? 'zeit' : e.status === 0 ? 'gruen' : jetzt() >= ende ? 'zeit' : 'rot'
      ergebnis.set(p.pfad, { pfad: p.pfad, stand, ende: stand === 'gruen' ? [] : auszug(e.teile) })
    }
  }
  // Ein Urteil gibt das Vorwärmen nicht: Scheitert es, bleibt der Speicher kalt
  const warm = mitTypen.length < VORWAERMEN_AB ? null : starte(...auftrag(ort, vorwaermen(ort, mitTypen), Math.min(WARM_FRIST_S, fristMs / 1000), env, plaetze))
  await Promise.all([warm, ...Array.from({ length: plaetze }, (_, platz) => arbeiter(platz))])
  return pruefungen.map((p) => ergebnis.get(p.pfad))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const temp = tempLauf()
  process.stdout.write(JSON.stringify(await fahre(JSON.parse(readFileSync(0, 'utf8')), { env: temp.umgebung(process.env) })))
}
