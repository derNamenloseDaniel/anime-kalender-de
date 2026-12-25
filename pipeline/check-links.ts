/**
 * Prüft, ob die Anbieter-Verweise überhaupt noch irgendwohin führen.
 *
 * Anlass war eine Stichprobe am 20.08.2026: Von 41 Verweisen zu Joyn und
 * Aniverse antworteten **18 mit 404** — bei Joyn 9 von 11, bei Aniverse 9 von
 * 30. Ein toter Verweis ist schlimmer als keiner: Er verspricht ein Angebot und
 * führt auf eine Fehlerseite.
 *
 * **Amazon, Prime Video und Joyn werden nie abgerufen** (25.12.2026, „nie automatisch auslesen“; `lib/nie-abrufen.ts`).
 * Ihre alten Befunde in `link-check.json` bleiben stehen und gelten im Bau weiter; neu gemessen werden sie nicht.
 *
 * **Zwei Anbieter bleiben außerdem außen vor.** Crunchyroll und ADN
 * beantworten jede Anfrage ohne Browser mit `403` — für sie ist ein solcher
 * Test kein Befund, sondern nur der Nachweis, dass wir kein Browser sind. Sie
 * hier trotzdem zu prüfen hieße, reihenweise gültige Verweise zu verwerfen.
 * (Bei ADN ist das ohne Belang: Dessen Bestand kommt ohnehin aus der offiziellen
 * Schnittstelle, die sauber antwortet.)
 *
 * **Nur ein hartes 404 entfernt einen Verweis.** Zeitüberschreitung, 403 und Netzfehler beweisen nichts über den
 * Verweis, sondern etwas über den Weg dorthin; sie ändern nichts. Gestrichen wird nur, was eine Quelle
 * aktiv widerlegt.
 *
 * Aufruf: npm run data:links -- [--alter 30] [--limit 300] (ohne `--abrufen` oder GitHub Actions: Abbruch, `lib/abruf-sperre.ts`)
 */
import { readFileSync } from 'node:fs'
import type { PlatformId, Title } from '../shared/types.ts'
import { log, readJson, sleep, warn, writeJson } from './lib/util.ts'
import { recordSource } from './lib/health.ts'
import { netflixTonspurSchritt } from './lib/netflix-tonspur-schritt.ts'
import { fortschritt, passtInsBudget, waehleArbeit, ZEITBUDGET_SEKUNDEN, linkCheckEnde, zaehleBefund } from './lib/link-check-gesundheit.ts'
import { istFaellig, istTot, unklarGrenze } from './lib/link-befund.ts'
import { meldeWechsel, nimmBefund, zweitesNetflix404, type WechselPaar } from './lib/link-rauschen.ts'
import { pruefbare } from './lib/pruefbare-adresse.ts'
import { abrufeErlaubt, istNieAbrufen } from './lib/nie-abrufen.ts'
import { todayIso } from '../shared/time.ts'
import { verlangeAbruf } from './lib/abruf-sperre.ts'

const DATEI = 'data/link-check.json'

/**
 * Anbieter, deren Antwort auf eine schlichte Anfrage etwas bedeutet.
 *
 * YouTube fehlt hier mit Absicht: Dafür gibt es `check-youtube.ts`, das die
 * offizielle Schnittstelle fragt und dabei auch die Ländersperre sieht — die
 * ein Seitenabruf gar nicht zeigen würde.
 */
const PRUEFBAR = new Set<PlatformId>(['netflix', 'disneyplus', 'rtlplus', 'aniverse', 'wow'] as PlatformId[])
/** Anbieter, die nie abgerufen werden, egal wohin die Adresse zeigt (auch ein Umweg über JustWatch führt dorthin). */
const NIE_ANBIETER = new Set<PlatformId>(['primevideo', 'joyn'] as PlatformId[])

const args = process.argv.slice(2)
const zahl = (name: string, fallback: number) => {
  const i = args.indexOf(name)
  return i >= 0 ? Number(args[i + 1]) : fallback
}
const ALTER = zahl('--alter', 30)
const LIMIT = zahl('--limit', 0)
/** Zeitbudget in Sekunden (`--zeitbudget`, 0 = ohne): danach beginnt nichts Neues, der Rest bleibt fällig. */
const BUDGET = zahl('--zeitbudget', ZEITBUDGET_SEKUNDEN)
const START = Date.now()
/** Takt zwischen zwei Abrufen in Millisekunden (`--pause`), ±30 % Zufall: ein exakt gleichmäßiger Takt ist schon ein Bot-Merkmal. */
const PAUSE = zahl('--pause', 700)

interface Befund {
  /** HTTP-Status, oder ein Wort, wenn es gar nicht erst dazu kam. */
  status: number | string
  geprueftAm: string
  /** Netflix: Tag des ersten 404 einer Folge (`link-rauschen.ts`). */
  erstes404?: string
  /** Netflix: das 404 stammt aus einem verrauschten Lauf und bestätigt nichts (`meldeWechsel`). */
  rausch?: true
  /** Netflix-Film: Deutsch in der Audio-Zeile der Titelseite (`netflix-tonspur-schritt.ts`). */
  audio?: 'ja' | 'nein' | 'unbekannt'
  audioAm?: string
}

type Bestand = Record<string, Befund>

const heute = () => todayIso()

/** `null`: Adresse oder Weiterleitungsziel gehört zu den nie abgerufenen Hosts, es gibt keinen Befund. */
async function pruefe(url: string): Promise<Befund | null> {
  try {
    const res = await abrufeErlaubt(url, {
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'anime-kalender.de/1.0 (+https://anime-kalender.de; kontakt@anime-kalender.de)' },
    })
    return res && { status: res.status, geprueftAm: heute() }
  } catch (err) {
    return { status: (err as Error).name === 'TimeoutError' ? 'timeout' : 'fehler', geprueftAm: heute() }
  }
}

/** Zwischenstand und Schlusszeile schreiben gleich: neu einlesen, nur Neueres aus der Datei übernehmen (siehe Kommentar am Schluss von main). */
function schreibeBestand(bestand: Bestand): void {
  const inzwischen = readJson<Bestand>(DATEI, {})
  for (const [url, b] of Object.entries(inzwischen)) {
    const eigen = bestand[url]
    if (!eigen || (b.geprueftAm ?? '') > (eigen.geprueftAm ?? '')) bestand[url] = b
  }
  writeJson(DATEI, bestand)
}

function ladeTitles(): Title[] {
  const roh = JSON.parse(readFileSync('public/data/titles.json', 'utf8')) as unknown
  return (Array.isArray(roh) ? roh : Object.values(roh as object).find(Array.isArray)) as Title[]
}

/**
 * Vereinigung aus Datensatz und allem, was je geprüft wurde, getrennt nach abrufbar und ausgelassen.
 *
 * Ein als tot erkannter Verweis verschwindet aus `titles.json` — käme die
 * Schlange allein von dort, wäre er nie wieder prüfbar und ein Falschbefund
 * für immer einer. Genau diesen Fehler hatte `check-youtube.ts` beim ersten
 * Anlauf am 20.08.2026.
 *
 * `ausgelassen` (Amazon, Prime Video, Joyn) zählt nur für die Meldung: ihre Befunde in `link-check.json` bleiben unangetastet.
 */
function bekannteAdressen(titles: Title[], bestand: Bestand): { adressen: Set<string>; ausgelassen: Set<string> } {
  const adressen = new Set<string>()
  const ausgelassen = new Set<string>()
  const sortiere = (u: string) => (istNieAbrufen(u) ? ausgelassen : adressen).add(u)
  Object.keys(bestand).forEach(sortiere)
  for (const t of titles) {
    for (const s of t.streams ?? []) {
      const u = s.seite ?? s.url
      if (NIE_ANBIETER.has(s.platform)) {
        if (u) ausgelassen.add(u)
      } else if (PRUEFBAR.has(s.platform)) sortiere(u)
    }
    for (const w of t.watchLinks ?? []) if (istNieAbrufen(w.url)) ausgelassen.add(w.url)
  }
  return { adressen, ausgelassen }
}

/** Fällige Adressen in Prüfreihenfolge. */
function waehleFaellige(bestand: Bestand, adressen: Set<string>): { offen: string[]; arbeit: string[] } {
  const vorrang = new Set<string>()
  for (const u of zweitesNetflix404(bestand)) vorrang.add(u)

  const grenze = new Date(Date.now() - ALTER * 86_400_000).toISOString().slice(0, 10)
  const unklarAb = unklarGrenze(heute())
  /* `unklar` ist kein Befund, sondern eine offene Frage: schon nach 7 Tagen wieder fällig (`unklarGrenze`), nicht erst nach `--alter`. */
  const offen = pruefbare(adressen).filter((u) => istFaellig(bestand[u], grenze, unklarAb))
  /*
    Vorrang vor der Reihenfolge des Bestands: Ein Lauf mit `--limit` würde diese
    Adressen sonst nie erreichen — der wöchentliche Lauf prüft 400 von mehreren
    Tausend, und die neuen stehen hinten.
  */
  const arbeit = waehleArbeit(offen, (u) => bestand[u]?.geprueftAm, vorrang, LIMIT)
  log(`Verweise: ${adressen.size} bekannt, ${offen.length} fällig, ${arbeit.length} in diesem Lauf.`)
  return { offen, arbeit }
}

/** Zählstand der Prüfschleife. */
interface LaufStand {
  zaehler: { tot: number; auskuenfte: number }
  geprueft: number
  /** Adressen, die zu einem nie abgerufenen Host weiterleiten: nicht gefolgt, kein Befund. */
  weitergeleitet: number
  wechsel: WechselPaar[]
}

async function pruefeArbeit(arbeit: string[], bestand: Bestand, sichere: () => void): Promise<LaufStand> {
  const lauf: LaufStand = { zaehler: { tot: 0, auskuenfte: 0 }, geprueft: 0, weitergeleitet: 0, wechsel: [] }
  for (const url of arbeit) {
    if (!passtInsBudget(START, Date.now(), BUDGET)) break
    const neu = await pruefe(url)
    if (!neu) {
      lauf.weitergeleitet++
      continue
    }
    nimmBefund(bestand, url, neu, lauf.wechsel)
    /* Gezählt wird, was dieser Lauf gefunden hat — nicht, was schon dastand. */
    zaehleBefund(lauf.zaehler, neu.status)
    fortschritt(++lauf.geprueft, arbeit.length, lauf.zaehler.tot, bestand, log, sichere)
    await sleep(Math.round(PAUSE * (0.7 + Math.random() * 0.6)))
  }
  return lauf
}

/**
 * **Vor dem Schreiben wird neu eingelesen** (17.09.2026). Der Lauf hält seinen
 * Stand vom Start und schreibt ihn am Ende zurück; läuft daneben ein zweiter,
 * verliert der spätere Schreiber die Befunde des früheren. Genau so sind an
 * diesem Abend 401 Befunde eines Laufs unter 148 eines zweiten verschwunden —
 * derselbe Mechanismus wie bei einem Datenlauf, der auf `main` committet, nur
 * innerhalb einer Datei. Was inzwischen dazukam, bleibt stehen; nur dieser
 * Lauf hat neuere Auskünfte über die Adressen, die er selbst gefragt hat.
 */
function schliesseLauf(lauf: LaufStand, bestand: Bestand, offen: string[], sichere: () => void): void {
  meldeWechsel(bestand, lauf.wechsel, warn)
  sichere()
  const gesamtTot = Object.values(bestand).filter((b) => istTot(b.status)).length
  log(`Verweise: ${lauf.geprueft} geprüft, ${lauf.zaehler.tot} davon unbrauchbar. Im Bestand insgesamt ${gesamtTot} unbrauchbar.`)
  if (lauf.weitergeleitet) log(`${lauf.weitergeleitet} Adressen leiten zu Amazon, Prime Video oder Joyn weiter: nicht gefolgt, kein Befund.`)
  if (!lauf.geprueft && offen.length) warn('Nichts geprüft, obwohl etwas fällig war — Aufruf prüfen.')
  /* Nichts faellig ist der Normalfall, sobald alle Adressen geprueft sind —
     kein Grund, den Lauf als stumm zu melden (29.08.2026). */
  recordSource('link-check', ...linkCheckEnde(lauf.geprueft, lauf.zaehler.auskuenfte))
}

async function main(): Promise<void> {
  const titles = ladeTitles()
  const bestand = readJson<Bestand>(DATEI, {})
  const sichere = () => schreibeBestand(bestand)
  const { adressen, ausgelassen } = bekannteAdressen(titles, bestand)
  log(`${ausgelassen.size} Adressen von Amazon, Prime Video und Joyn ausgelassen: sie werden nie automatisch abgerufen, alte Befunde bleiben stehen.`)
  const { offen, arbeit } = waehleFaellige(bestand, adressen)
  const lauf = await pruefeArbeit(arbeit, bestand, sichere)
  schliesseLauf(lauf, bestand, offen, sichere)
}

/** Nach der Linkprüfung: Tonspur der offenen Netflix-Filme. Ein Fehler hier lässt die Linkprüfung nicht scheitern. */
async function netflixFilmTonspuren(): Promise<void> {
  try {
    const roh = JSON.parse(readFileSync('public/data/titles.json', 'utf8')) as unknown
    const titles = (Array.isArray(roh) ? roh : Object.values(roh as object).find(Array.isArray)) as Title[]
    const bestand = readJson<Bestand>(DATEI, {})
    const pause = () => sleep(Math.round(5000 * (0.7 + Math.random() * 0.6)))
    await netflixTonspurSchritt({ titles, bestand, heute: heute(), pause, weiter: () => passtInsBudget(START, Date.now(), BUDGET), log, warn })
    schreibeBestand(bestand)
  } catch (err) {
    warn(`Netflix-Filme (Tonspur) übersprungen: ${(err as Error).stack ?? err}`)
  }
}

verlangeAbruf('npm run data:links')
main().then(netflixFilmTonspuren).catch((err) => {
  console.error(err)
  process.exit(1)
})
