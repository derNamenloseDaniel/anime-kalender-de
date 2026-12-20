/**
 * Mängel-Register lesen (`data/maengel.json`, Entscheidung 16.11.2026, docs/wissen/maengel.md).
 *   node tools/maengel.mjs                          Übersicht je Art: offen, neu, behoben, Rückfall, Ausnahme, Wirkung, wer
 *                                                   dazu Trend je Art (Δ offen, Δ Ausnahme, Δ behoben) gegen den Vorstand: `--gegen <ref>`, Standard der letzte Commit, der data/maengel.json vor dem aktuellen Stand änderte; ⚠ WARNUNG, wenn „offen“ nur durch Umbuchung in Ausnahmen fiel
 *                                                   dazu die blockierten Mängel (Quelle gesperrt): zählen nicht als „offen“, `--top` schlägt sie nicht vor
 *   node tools/maengel.mjs --top 20 [--wer auto|hand|daniel]   die nächsten Titel nach Wirkung (nur Status `offen`); gleiche Wirkung: Erstausgabe ab 2021 vor 2020 und früher, Termin in 30 Tagen vor laufend vor Rang (`tr`)
 *   node tools/maengel.mjs --top 20 --loesbar       nur Mängel, die ohne gesperrte Quelle lösbar sind (Tabelle `LOESBAR`), an schon erschienenen Titeln; je Titel der Weg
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

/**
 * Einstufung je Mängelart für `--top --loesbar` (eine Stelle, keine Sonderfälle im Code). Gesperrt aus dieser Umgebung: aniSearch, amazon.de/Prime, fsk.de, aniverse.de,
 * Joyn, Synchronkartei, themoviedb.org-Webseite (TMDB nur über den Workflow), netflix.com, JustWatch (nie Beleg für die deutsche Tonspur).
 * `weg`: das Werkzeug oder der Ablageort, wenn lösbar; `sperre`: die gesperrte Quelle, an der es hängt; `vorab`: auch vor dem ersten Termin lösbar (sonst nur an erschienenen Titeln).
 * Grundlage der Einstufung: das Weg-Feld `wer` des Registers (`data/maengel.json`, Zähler je Art) und die Wege der Lösungskarte in docs/wissen/maengel.md; fehlt eine Art hier, gilt sie als nicht lösbar.
 */
export const LOESBAR = {
  'cover': { sperre: 'TMDB-Poster (wer auto:tmdb-poster)' },
  'banner': { sperre: 'TMDB-Banner (wer auto:tmdb-banner)' },
  'bild-fremdsprachig': { sperre: 'TMDB-Poster (wer auto:tmdb-poster)' },
  'titel-de': { sperre: 'zweite Quelle meist aniSearch oder TMDB (Handwert braucht zwei)' },
  'handlung-de': { weg: 'Eigentext in data/handlung-eigen.yaml (wer hand:handlung-eigen)', vorab: false },
  'folgentitel': { sperre: 'TMDB-Folgen und aniSearch (wer auto:tmdb)' },
  'folgenzahl': { sperre: 'AniList-Sammler (wer auto:anilist), kein Handgriff' },
  'fsk': { sperre: 'JustWatch und FSK-Datenbank (wer auto:justwatch)' },
  'wertung': { sperre: 'AniList-Sammler (wer auto:anilist), kein Handgriff' },
  'studio': { weg: 'Handwert in data/studio-von-hand.yaml, Beleg AniList oder Herstellerseite (wer hand:studio-von-hand)', vorab: true },
  'genre': { sperre: 'AniList-Sammler (wer auto:anilist), kein Handgriff' },
  'laufzeit': { sperre: 'aniSearch (wer auto:anisearch)' },
  'jahr': { sperre: 'AniList-Sammler (wer auto:anilist), kein Handgriff' },
  'sprecher': { sperre: 'aniSearch (wer auto:anisearch)' },
  'kein-weg': { sperre: 'Entscheidung Daniel (wer daniel), Anbieter meist Prime, Netflix, Joyn' },
  'erstausgabe-ohne-weg': { sperre: 'Entscheidung Daniel (wer daniel)' },
  'termin-fehlt-laufend': { sperre: 'Wochentakt nur von Anbieterseiten (wer auto:anbieterkalender)' },
  'sprachurteil-offen': { sperre: 'Prime-Tonspur (amazon.de) oder JustWatch (wer hand:synchro-belegen)' },
  'synchro-schwach': { sperre: 'Prime-Tonspur (amazon.de) (wer hand:synchro-belegen)' },
  'erschienen-ohne-weg': { sperre: 'Anbieterseiten Prime, Netflix, Joyn (wer hand:synchro-belegen)' },
  'termin-trotz-nein': { sperre: 'Prime-Tonspur (amazon.de) (wer hand:synchro-belegen)' },
  'termin-geschaetzt-ohne-weg': { sperre: 'Joyn, Prime (wer hand:synchro-belegen)' },
  'folgenzahl-widerspruch': { weg: 'Handbeleg aus de.wikipedia, ANN oder MAL, Ausnahme in pipeline/lib/folgenzahl-erklaerung.ts (wer hand:synchro-belegen)', vorab: false },
  'adresse-mehrfach': { weg: 'Titelseite je Titel bei Crunchyroll, Ablage data/verweise-von-hand.yaml (wer hand:synchro-belegen)', vorab: false },
  'staffel-zuordnung': { weg: 'Staffelzuordnung in den Handdateien, nur gespeicherte Daten (wer hand:synchro-belegen)', vorab: false },
  'herkunft-fremder-titel': { weg: 'Bau-Regel prüfen, nur gespeicherte Daten (wer auto:bau)', vorab: false },
  'weg-ohne-adresse': { sperre: 'Prime-Adresse bei amazon.de oder aniverse (wer auto:anbieterkalender)' },
  'tv-sichtung-ohne-folge': { sperre: 'Zuordnung der TMDB-Staffeln nicht belegt, Beleg nötig (maengel.md 06.12.2026; wer auto:bau)' },
}

/**
 * Auslasslisten: Titel, die ein Mensch je Art schon als nicht lösbar geführt hat; `--loesbar` blendet sie aus und zählt sie am Ende. Nur eindeutige Listen: die Kommentarzeilen „# --- Runde … ausgelassen …“
 * in `data/handlung-eigen.yaml` (Kennungen mit 5 bis 8 Stellen). Für die übrigen Arten der Tabelle gibt es keine solche Liste (geprüft 19.12.2026, docs/wissen/maengel-loesbar-2026-12-19.md).
 */
export const AUSLASSLISTEN = { 'handlung-de': 'data/handlung-eigen.yaml' }

/** Kennungen aus den Kommentarzeilen „# --- Runde … ausgelassen …“ einer Handdatei (Text → Menge von Zahlen). */
export const ausgelasseneKennungen = (text) => new Set(text.split('\n').filter((z) => /^# --- .*ausgelassen/.test(z)).flatMap((z) => z.match(/\b\d{5,8}\b/g) ?? []).map(Number))

/** Weg einer offenen Zeile für `--loesbar`: Text des Weges, wenn die Art ohne gesperrte Quelle lösbar ist und der Titel erschienen ist (oder die Art `vorab` lösbar ist); sonst `null`. */
export const loesbarerWeg = (art, erschienen) => {
  const e = LOESBAR[art]
  return e?.weg && (erschienen || e.vorab) ? e.weg : null
}

/** Kennungen der erschienenen Titel: mindestens ein Termin vor `heute` (Disc, Stream, TV) oder eine deutsche Erstausgabe davor (`deErstausgabe.von`; nur ein Jahr zählt erst ab dem Folgejahr). */
export const erschieneneKennungen = (titel, events, heute) => {
  const jahr = Number(heute.slice(0, 4))
  const disc = (t) => (t.deErstausgabe?.von ? t.deErstausgabe.von < heute : (erstausgabeJahr(t) ?? jahr) < jahr)
  return new Set([...events.filter((e) => e.date < heute).map((e) => e.titleId), ...titel.filter(disc).map((t) => t.id)])
}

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
export function nextTop(register, titel, events, heute, n, wer, loesbar = false, ausgelassen = new Map()) {
  const nachKennung = new Map(titel.map((t) => [t.id, t]))
  const erschienen = loesbar ? erschieneneKennungen(titel, events, heute) : null
  const je = new Map()
  const verdeckt = new Set()
  for (const z of register.zeilen) {
    if (z.status !== 'offen' || (wer && klasse(z.wer) !== wer)) continue
    const weg = loesbar ? loesbarerWeg(z.art, erschienen.has(z.t)) : null
    if (loesbar && !weg) continue
    if (loesbar && ausgelassen.get(z.art)?.has(z.t)) { verdeckt.add(`${z.art}:${z.t}`); continue }
    const e = je.get(z.t) ?? { t: z.t, wirkung: 0, arten: [], wege: [] }
    e.wirkung = Math.max(e.wirkung, z.wirkung)
    e.arten.push(z.art)
    if (weg) e.wege.push(`${z.art}: ${weg}`)
    je.set(z.t, e)
  }
  const zeilen = [...je.values()].map((e) => {
    const t = nachKennung.get(e.t)
    return { ...e, name: t?.titleDe ?? t?.titleRomaji ?? '?', stufe: terminStufe(e.t, events, heute), alt: jahresGruppe(t) === 'alt', laeuft: t ? laeuft(t, heute) : false, rang: t?.tr ?? Infinity }
  })
  const reihe = (e) => [-e.wirkung, e.alt ? 1 : 0, e.stufe, e.laeuft ? 0 : 1, e.rang]
  zeilen.sort((a, b) => { const x = reihe(a), y = reihe(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return a.t - b.t })
  const ergebnis = zeilen.slice(0, n)
  if (loesbar) ergebnis.verdeckt = { zeilen: verdeckt.size, titel: new Set([...verdeckt].map((k) => k.split(':')[1])).size }
  return ergebnis
}

function main() {
  const args = process.argv.slice(2)
  const wert = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }
  const register = lies('data/maengel.json')
  if (args.includes('--top')) {
    const n = Number(wert('--top') ?? 10)
    const wer = wert('--wer')
    const loesbar = args.includes('--loesbar')
    const ausgelassen = new Map(loesbar ? Object.entries(AUSLASSLISTEN).map(([art, datei]) => [art, ausgelasseneKennungen(readFileSync(join(wurzel, datei), 'utf8'))]) : [])
    const titel = lies('public/data/titles.json')
    const events = lies('public/data/events.json')
    const top = nextTop(register, titel, events, register.stand, n, wer, loesbar, ausgelassen)
    for (const e of top) {
      console.log(`${String(e.t).padStart(9)}  W${e.wirkung}  ${['Termin ≤ 30 T', 'Termin später', 'kein Termin'][e.stufe].padEnd(13)}  ${e.laeuft ? 'laufend' : '       '}  ${e.name} — ${e.arten.join(', ')}`)
      for (const w of e.wege) console.log(`${' '.repeat(11)}Weg ${w}`)
    }
    if (loesbar) console.log(`verdeckt durch Auslassliste (${Object.values(AUSLASSLISTEN).join(', ')}): ${top.verdeckt.zeilen} Zeilen an ${top.verdeckt.titel} Titeln`)
    return
  }
  const titel = lies('public/data/titles.json')
  for (const zeile of [...uebersicht(register), ...blockiertZeilen(register), ...jahresZeilen(register, titel)]) console.log(zeile)
  const vorstand = vorstandLesen(wurzel, wert('--gegen'))
  const trend = vorstand.fehler ? [`Trend: ${vorstand.fehler}`] : [`Trend gegen ${vorstand.ref} (Stand ${vorstand.register.stand})`, ...trendZeilen(vorstand.register, register)]
  for (const zeile of trend) console.log(zeile)
  for (const zeile of alteHandZeilen(register)) console.log(zeile)
  for (const zeile of alteWegZeilen(register, titel)) console.log(zeile)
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

/** Ein Weg ohne Adresse, der länger als so viele Tage besteht, ist ein Befund mit Anbieter und Titel, auch wenn die Quelle gesperrt ist (20.12.2026: MHA Heroes Rising bei Joyn stand seit 18.12. als `blockiert`, in keiner Warnliste). */
export const ALT_TAGE_WEG = 1

/**
 * Reine Logik (Register, Titelliste → Zeilen): je Zeile `weg-ohne-adresse` mit Status `offen` oder `blockiert`, die länger als `tage` Tage besteht (Alter = `register.stand` minus
 * `seit`, genau `tage` Tage zählt noch nicht), eine ⚠-Zeile mit Titel, Kennung, den Anbietern der Wege ohne Adresse und Alter. `blockiert` zählt mit: Die Sperre erklärt den Mangel, behebt ihn nicht.
 */
export function alteWegZeilen(register, titel, tage = ALT_TAGE_WEG) {
  const nachKennung = new Map(titel.map((t) => [t.id, t]))
  return register.zeilen
    .filter((z) => z.art === 'weg-ohne-adresse' && (z.status === 'offen' || z.status === 'blockiert'))
    .map((z) => ({ z, alter: (Date.parse(register.stand) - Date.parse(z.seit)) / 86_400_000 }))
    .filter((e) => e.alter > tage)
    .sort((a, b) => b.alter - a.alter || a.z.t - b.z.t)
    .map(({ z, alter }) => {
      const t = nachKennung.get(z.t)
      const anbieter = [...new Set((t?.streams ?? []).filter((s) => !s.url).map((s) => s.platform))].join(', ') || 'Anbieter unbekannt'
      return `⚠ WARNUNG Weg ohne Adresse seit ${alter} Tagen: ${anbieter} — ${t?.titleDe ?? t?.titleEn ?? t?.titleRomaji ?? '?'} (${z.t}, ${z.status})`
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
