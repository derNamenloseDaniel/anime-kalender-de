/**
 * Mängel-Register lesen (`data/maengel.json`, Entscheidung 16.11.2026, docs/wissen/maengel.md).
 *   node tools/maengel.mjs                          Übersicht je Art: offen, neu, behoben, Rückfall, Ausnahme, Wirkung, wer
 *                                                   dazu Trend je Art (Δ offen, Δ Ausnahme, Δ behoben) gegen den Vorstand: `--gegen <ref>`, Standard der letzte Commit, der data/maengel.json vor dem aktuellen Stand änderte; ⚠ WARNUNG, wenn „offen“ nur durch Umbuchung in Ausnahmen fiel
 *                                                   dazu die blockierten Mängel (Quelle gesperrt): zählen nicht als „offen“, `--top` schlägt sie nicht vor
 *   node tools/maengel.mjs --top 20 [--wer auto|hand|daniel]   die nächsten Titel nach Wirkung (nur Status `offen`); gleiche Wirkung: Erstausgabe ab 2021 vor 2020 und früher, Termin in 30 Tagen vor laufend vor Rang (`tr`)
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = process.env.AK_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..')
const lies = (p) => JSON.parse(readFileSync(join(wurzel, p), 'utf8'))

/** Wer eine Zeile abbaut: `auto:…`, `hand:…` oder `daniel` → die Klasse davor. */
const klasse = (wer) => wer.split(':')[0]

const WEG_ARTEN = ['kein-weg', 'erstausgabe-ohne-weg']

/** Erstausgabe 2020 oder früher: Mangel bleibt, wird aber nachrangig befüllt (Daniel, 21.11.2026, F152). */
export const ALT_BIS_JAHR = 2020

/** Jahr der deutschen Erstausgabe (`deErstausgabe.von`, sonst das erste Jahr aus `zeitraum`, z. B. „02.2003 - 03.2003“; bei offenem Beginn „? - 1987“ gilt das Endjahr als Obergrenze); ohne beides `null`, kein Schluss aus `jpYear` (die deutsche Fassung kann viel später kommen). */
export const erstausgabeJahr = (t) => {
  const e = t?.deErstausgabe
  const jahr = Number(e?.von?.slice(0, 4) || /\b(\d{4})\b/.exec(e?.zeitraum ?? '')?.[1])
  return Number.isInteger(jahr) && jahr > 0 ? jahr : null
}

/** `alt` (≤ 2020), `neu` (ab 2021) oder `ohneJahr`: Wer kein Jahr belegt, gilt nicht als alt und wird nicht zurückgestellt. */
export const jahresGruppe = (t) => {
  const jahr = erstausgabeJahr(t)
  return jahr === null ? 'ohneJahr' : jahr <= ALT_BIS_JAHR ? 'alt' : 'neu'
}

/** Titel mit Termin ab heute: 0 = in 30 Tagen, 1 = später, 2 = keiner. */
export function terminStufe(kennung, events, heute) {
  const bis = new Date(Date.parse(heute) + 30 * 86_400_000).toISOString().slice(0, 10)
  const tage = events.filter((e) => e.titleId === kennung && e.date >= heute).map((e) => e.date)
  if (!tage.length) return 2
  return tage.some((d) => d <= bis) ? 0 : 1
}

/** Laufend (Stufe 1 der Rangfolge): Serie ohne Ende ab heute; ohne `jpEnd` gilt das Jahresende von `jpYear` (wie `titleStatus`), ein Film läuft nie (17.11.2026: Zorro und Eichhörnchen und Igel, 1977, standen als laufend). */
export const laeuft = (t, heute) => t.format !== 'MOVIE' && (t.jpEnd ?? (t.jpYear ? `${t.jpYear}-12-31` : '9')) >= heute

/** Die nächsten Titel: je Titel die höchste Wirkung seiner offenen Mängel, geordnet nach Wirkung, dann Erstausgabe ab 2021 vor ≤ 2020, Termin in 30 Tagen vor laufend vor Titelrang `tr`. */
export function nextTop(register, titel, events, heute, n, wer) {
  const nachKennung = new Map(titel.map((t) => [t.id, t]))
  const je = new Map()
  for (const z of register.zeilen) {
    if (z.status !== 'offen' || (wer && klasse(z.wer) !== wer)) continue
    const e = je.get(z.t) ?? { t: z.t, wirkung: 0, arten: [] }
    e.wirkung = Math.max(e.wirkung, z.wirkung)
    e.arten.push(z.art)
    je.set(z.t, e)
  }
  const zeilen = [...je.values()].map((e) => {
    const t = nachKennung.get(e.t)
    return { ...e, name: t?.titleDe ?? t?.titleRomaji ?? '?', stufe: terminStufe(e.t, events, heute), alt: jahresGruppe(t) === 'alt', laeuft: t ? laeuft(t, heute) : false, rang: t?.tr ?? Infinity }
  })
  const reihe = (e) => [-e.wirkung, e.alt ? 1 : 0, e.stufe, e.laeuft ? 0 : 1, e.rang]
  zeilen.sort((a, b) => { const x = reihe(a), y = reihe(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return a.t - b.t })
  return zeilen.slice(0, n)
}

function main() {
  const args = process.argv.slice(2)
  const wert = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }
  const register = lies('data/maengel.json')
  if (args.includes('--top')) {
    const n = Number(wert('--top') ?? 10)
    const wer = wert('--wer')
    const titel = lies('public/data/titles.json')
    const events = lies('public/data/events.json')
    for (const e of nextTop(register, titel, events, register.stand, n, wer)) {
      console.log(`${String(e.t).padStart(9)}  W${e.wirkung}  ${['Termin ≤ 30 T', 'Termin später', 'kein Termin'][e.stufe].padEnd(13)}  ${e.laeuft ? 'laufend' : '       '}  ${e.name} — ${e.arten.join(', ')}`)
    }
    return
  }
  const titel = lies('public/data/titles.json')
  for (const zeile of [...uebersicht(register), ...blockiertZeilen(register), ...jahresZeilen(register, titel)]) console.log(zeile)
  const vorstand = vorstandLesen(wurzel, wert('--gegen'))
  const trend = vorstand.fehler ? [`Trend: ${vorstand.fehler}`] : [`Trend gegen ${vorstand.ref} (Stand ${vorstand.register.stand})`, ...trendZeilen(vorstand.register, register)]
  for (const zeile of trend) console.log(zeile)
  for (const zeile of alteHandZeilen(register)) console.log(zeile)
}

/** Eine offene Hand-Zeile (`wer: hand:…`), die länger als so viele Tage offen ist, gilt als liegengeblieben: Hand-Arbeit hat keinen täglichen Sammler, der sie abbaut (Befund 05.12.2026: 14 Folgenzahl-Widersprüche seit 16.11., in keiner Liste). */
export const ALT_TAGE_HAND = 14
const ALT_IDS_MAX = 8

/**
 * Reine Logik (Register → Zeilen): je Hand-Art eine ⚠-Zeile mit Zahl, ältestem `seit` und den ersten Titel-IDs, wenn mindestens eine offene Zeile älter als
 * `tage` (Standard {@link ALT_TAGE_HAND}) Tage ist (Alter = `register.stand` minus `seit`, genau 14 Tage zählt noch nicht). `behoben`/`abwesend` und auto/daniel-Arten zählen nie.
 */
export function alteHandZeilen(register, tage = ALT_TAGE_HAND) {
  const je = new Map()
  for (const z of register.zeilen) {
    if (z.status !== 'offen' || !z.wer.startsWith('hand:')) continue
    if ((Date.parse(register.stand) - Date.parse(z.seit)) / 86_400_000 <= tage) continue
    const e = je.get(z.art) ?? { wer: z.wer, ids: [], seit: z.seit }
    e.ids.push(z.t)
    if (z.seit < e.seit) e.seit = z.seit
    je.set(z.art, e)
  }
  return [...je].map(([art, e]) => {
    const ids = e.ids.sort((a, b) => a - b)
    const rest = ids.length > ALT_IDS_MAX ? ` … +${ids.length - ALT_IDS_MAX}` : ''
    return `⚠ WARNUNG Mängel alt: ${art} (${e.wer}) ${ids.length} offen seit mehr als ${tage} Tagen, älteste seit ${e.seit}, Titel ${ids.slice(0, ALT_IDS_MAX).join(', ')}${rest}`
  })
}

const git = (wurzel, ...argumente) => execFileSync('git', ['-C', wurzel, ...argumente], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] })

/** Vorstand lesen (nur Git-Lesen, `git show <ref>:data/maengel.json`). Ohne `ref`: der letzte Commit, der die Datei vor dem aktuellen Stand änderte (stimmt die Arbeitsfassung mit HEAD überein, der zweite der Datei-Historie, sonst der erste). Kein Abbruch: Unlesbares gibt `{ fehler }`. */
export function vorstandLesen(wurzel, ref) {
  try {
    if (!ref) {
      const hashes = git(wurzel, 'log', '--format=%H', '-n', '2', '--', 'data/maengel.json').split('\n').filter(Boolean)
      let gleich = false
      try { gleich = git(wurzel, 'show', 'HEAD:data/maengel.json') === readFileSync(join(wurzel, 'data/maengel.json'), 'utf8') } catch { /* Datei nicht in HEAD */ }
      ref = hashes[gleich ? 1 : 0]
      if (!ref) return { fehler: 'kein früherer Stand von data/maengel.json im Klon (flach? `git fetch --deepen=50 origin zug`)' }
    }
    return { ref, register: JSON.parse(git(wurzel, 'show', `${ref}:data/maengel.json`)) }
  } catch (e) {
    return { fehler: `Vorstand ${ref ?? ''} nicht lesbar (${String(e.stderr || e.message).split('\n')[0]})` }
  }
}

const mitVorzeichen = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n)

/** Reine Logik (Vorstand, Stand → Zeilen): je Art Δ offen, Δ Ausnahme, Δ behoben (Stand minus Vorstand); dazu eine Warnzeile, wenn „offen“ fiel, weil Ausnahmen stärker stiegen als behoben (Δ Ausnahme > 0 und > Δ behoben, Δ offen < 0). Arten ohne Änderung und Arten, die der Vorstand nicht kennt, fehlen. */
export function trendZeilen(vorstand, stand) {
  const zeilen = ['art'.padEnd(24) + 'Δoffen  Δausn  Δbeh']
  const warnungen = []
  for (const [art, z] of Object.entries(stand.zaehler)) {
    const v = vorstand.zaehler?.[art]
    if (!v) continue
    const dOffen = z.offen - v.offen
    const dAusnahme = z.ausnahme - v.ausnahme
    const dBehoben = z.behoben - v.behoben
    if (dOffen || dAusnahme || dBehoben) zeilen.push(art.padEnd(24) + [dOffen, dAusnahme, dBehoben].map((d) => mitVorzeichen(d).padStart(6)).join(' '))
    if (dOffen < 0 && dAusnahme > 0 && dAusnahme > dBehoben) warnungen.push(`⚠ WARNUNG Mängel ${art}: offen −${-dOffen} durch Ausnahme (+${dAusnahme}), behoben ${mitVorzeichen(dBehoben)}`)
    const dBlockiert = (z.blockiert ?? 0) - (v.blockiert ?? 0)
    if (dOffen < 0 && dBlockiert > 0 && dBlockiert > dBehoben) warnungen.push(`⚠ WARNUNG Mängel ${art}: offen −${-dOffen} durch Sperre (+${dBlockiert} blockiert), behoben ${mitVorzeichen(dBehoben)}`)
  }
  return [...zeilen, ...warnungen]
}

/**
 * Reine Logik (Register → Zeilen): die Mängel mit Status `blockiert` (Quelle gesperrt, Handliste `data/maengel-quelle-gesperrt.json`): sichtbar, nicht in „offen“, von `--top`
 * nicht vorgeschlagen. Eine Kopfzeile mit der Zahl, je Mangel Art, Kennung, Host, Grund und Beleg; ohne blockierte Zeile keine Ausgabe.
 */
export function blockiertZeilen(register) {
  const zeilen = register.zeilen.filter((z) => z.status === 'blockiert')
  if (!zeilen.length) return []
  return [`Blockiert, Quelle gesperrt (${zeilen.length}, nicht in „offen“, nicht lösbar vorgeschlagen):`, ...zeilen.map((z) => `  ${z.art} ${z.t}  ${z.quelle} — ${z.grund} (${z.beleg})`)]
}

/** Weg-Mängel getrennt nach Erstausgabe: die Summe bleibt die der Übersicht, diese Zeilen zeigen nur, wie sie sich teilt. */
export function jahresZeilen(register, titel) {
  const nachKennung = new Map(titel.map((t) => [t.id, t]))
  return WEG_ARTEN.map((art) => {
    const n = { alt: 0, neu: 0, ohneJahr: 0 }
    for (const z of register.zeilen) if (z.art === art && z.status === 'offen') n[jahresGruppe(nachKennung.get(z.t))]++
    return `${art}: ≤ ${ALT_BIS_JAHR} ${n.alt} · ab ${ALT_BIS_JAHR + 1} ${n.neu} · ohne Jahr ${n.ohneJahr}`
  })
}

/** Eine Zeile je Art; Wirkung und `wer` stammen aus dem Zähler, gelten also auch für Arten ohne offene Zeile. */
export function uebersicht(register) {
  const zeilen = [`Mängel am ${register.stand}`, 'art'.padEnd(24) + 'offen  neu  beh  rück  ausn  wirk  wer']
  for (const [art, z] of Object.entries(register.zaehler)) {
    zeilen.push(art.padEnd(24) + [z.offen, z.neu, z.behoben, z.rueckfall, z.ausnahme].map((x) => String(x).padStart(5)).join(' ') + `  W${z.wirkung}   ${z.wer}`)
  }
  if (register.hinweis) zeilen.push(`Hinweis: ${register.hinweis}`)
  return zeilen
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
