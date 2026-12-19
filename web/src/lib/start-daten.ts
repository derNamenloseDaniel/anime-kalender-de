import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DataMeta } from '@shared/types.ts'
import { wocheDeckt } from '@shared/wochen-datei.ts'
import { kopfGiltHeute } from '@shared/datenbank-kopf.ts'
import { saisonKopfGiltHeute } from '@shared/saison-kopf.ts'
import { loadDataset, loadDatenbankKopfStart, loadMeta, loadSaisonKopfStart, loadWochenStart, type DatenbankStart, type Dataset, type SaisonStart, type WochenStart } from './data.ts'
import { saisonLage, saisonStartMoeglich } from './saison-start.ts'
import { istVorgabe } from './datenbank-kopf-start.ts'
import { ecchiZeigen } from './ecchi.ts'
import { setzeTabTitelQuelle, type AppRoute } from './router.ts'
import { tabTitelFuerId } from '../components/detail/titelwechsel.ts'
import { nachladeVorwaermen } from './nachlade-vorwaermen.ts'
import { brauchtNurMeta, metaDataset } from './routen-daten.ts'

/** Nach dem Wochen-Start längstens so lange, bis das Nachladen der vollen Daten beginnt (Bilder der ersten Karten haben Vorrang). */
const NACHLADEN_SPAETESTENS_MS = 6000
/**
 * Frühestens so lange nach dem Wochen-Start beginnt das Nachladen ohne Bedienung (19.12.2026); `NACHLADEN_SPAETESTENS_MS` zählt erst danach. Die Wochenansicht steht aus
 * `woche-kacheln.json`, die vollen Dateien (≈ 480 KB) hatten in den ersten Sekunden kein Ziel und konkurrierten mit Bildern und Eingabe. Wer tippt, scrollt oder eine
 * andere Ansicht öffnet, löst sie sofort aus. Der Service Worker (ab 6 s) ist dann schon da und legt die Antworten beim einzigen Abruf ab.
 */
export const NACHLADEN_FRUEHESTENS_MS = 10000
const BILD_PRUEFUNG_MS = 300
const BEDIENUNG = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const

/** Ob die Adresse die Wochenansicht meint — nur dann kann die Wochen-Datei reichen (die Woche hat keine Suche mehr). */
const wochenansicht = (route: AppRoute): boolean => route.view === 'woche'

/** Beim Start zusätzlich ohne Panel: Ein geteilter Link auf einen Titel braucht die vollen Daten sofort. */
const wochenStartMoeglich = (route: AppRoute): boolean => wochenansicht(route) && route.title === undefined

/** Die beiden Schalter der Datenbank, die ihre Vorgabe mitbestimmen (`db-schalter.ts`). */
export interface DbSchalterLage {
  grouped: boolean
  zeigeOhneSynchro: boolean
}

const OHNE_SCHALTER: DbSchalterLage = { grouped: false, zeigeOhneSynchro: false }

/** Ob die Adresse samt Schaltern die Vorgabe der Datenbank meint, die `datenbank-kopf.json` trägt (`shared/datenbank-kopf.ts`). */
const datenbankVorgabe = (route: AppRoute, s: DbSchalterLage): boolean => istVorgabe({ view: route.view, filters: route.filters, sort: route.sort, ...s, ecchiZeigen: ecchiZeigen() })

/** Beim Start zusätzlich ohne Panel (ein geteilter Link auf einen Titel braucht die vollen Daten) und nur, wenn das Skript im Kopf der Seite die Kopfdatei vorgeladen hat. */
export const datenbankStartMoeglich = (route: AppRoute, s: DbSchalterLage): boolean =>
  route.title === undefined && datenbankVorgabe(route, s) && (window as { __akDbKopf?: boolean }).__akDbKopf !== false

/** Kommt die Kopfdatei so lange nicht (hängendes Netz), läuft der Start aus den vollen Dateien an: Die Seite bleibt nie auf dem Gerüst stehen. */
export const DB_KOPF_FRIST_MS = 4000

/**
 * Holt eine Kopfdatei (`lade`): Gilt sie heute (`gilt`, Vorgabe: Tag des Baus oder danach), ist sie der Datensatz der Ansicht (`setze`); sonst, bei einem Fehler und
 * nach der Frist startet der volle Weg. Gibt die Aufräumfunktion zurück.
 */
export function holeKopf<T extends { stand: string }>(heute: string, setze: (k: T) => void, starteVoll: () => void, lade: () => Promise<T>, gilt: (k: T, heute: string) => boolean = kopfGiltHeute): () => void {
  const frist = window.setTimeout(starteVoll, DB_KOPF_FRIST_MS)
  lade()
    .then((k) => {
      window.clearTimeout(frist)
      if (gilt(k, heute)) setze(k)
      else starteVoll()
    })
    .catch(() => {
      window.clearTimeout(frist)
      starteVoll()
    })
  return () => window.clearTimeout(frist)
}

/** Holt die Kopfdatei der Datenbank (`holeKopf`). */
export function holeDatenbankKopf(heute: string, setze: (k: DatenbankStart) => void, starteVoll: () => void, lade: () => Promise<DatenbankStart> = loadDatenbankKopfStart): () => void {
  return holeKopf(heute, setze, starteVoll, lade)
}

/** Ob die Karten im Sichtfeld ihr Bild haben: Dann hat die Leitung Platz für die vollen Daten. */
function sichtbareBilderFertig(bilder: string): boolean {
  const karten = [...document.querySelectorAll<HTMLImageElement>(bilder)].filter((b) => {
    const r = b.getBoundingClientRect()
    return r.top < window.innerHeight && r.bottom > 0
  })
  return karten.length > 0 && karten.every((b) => b.complete)
}

/**
 * Plant das Nachladen der vollen Daten: frühestens nach `NACHLADEN_FRUEHESTENS_MS`, sobald die sichtbaren Karten ihr Bild haben (danach höchstens 6 s), im Leerlauf — oder sofort,
 * wenn jemand die Seite bedient (Tippen, Scrollen, Taste). `uhr` liefert die Zeit in ms (Prüfungen reichen eine eigene hinein). Gibt die Aufräumfunktion zurück.
 */
export function planeNachladen(starte: () => void, bilder = 'article img', uhr: () => number = Date.now): () => void {
  const abbau: (() => void)[] = []
  const los = () => {
    abbau.forEach((a) => a())
    starte()
  }
  for (const ereignis of BEDIENUNG) {
    window.addEventListener(ereignis, los, { passive: true })
    abbau.push(() => window.removeEventListener(ereignis, los))
  }
  let takt = 0
  const warten = window.setTimeout(() => {
    const begonnen = uhr()
    takt = window.setInterval(() => pruefeBilder(begonnen), BILD_PRUEFUNG_MS)
  }, NACHLADEN_FRUEHESTENS_MS)
  const pruefeBilder = (begonnen: number) => {
    if (!sichtbareBilderFertig(bilder) && uhr() - begonnen < NACHLADEN_SPAETESTENS_MS) return
    window.clearInterval(takt)
    /* Safari kennt requestIdleCallback nicht. */
    const hatLeerlauf = 'requestIdleCallback' in window
    const leerlauf = hatLeerlauf ? window.requestIdleCallback(los, { timeout: 1500 }) : window.setTimeout(los, 100)
    abbau.push(() => (hatLeerlauf ? window.cancelIdleCallback(leerlauf) : window.clearTimeout(leerlauf)))
  }
  abbau.push(() => window.clearTimeout(warten))
  abbau.push(() => window.clearInterval(takt))
  return () => abbau.forEach((a) => a())
}

/**
 * **Die Daten der App: erst die Woche, dann alles.**
 *
 * Die Wochenansicht startet aus `woche-kacheln.json` (≈ 18 KB gzip, nur Kachelfelder, `shared/wochen-kacheln.ts`; 25.10.2026) statt aus den vollen Dateien (≈ 317 KB) und lädt die vollen Dateien danach im Hintergrund (`planeNachladen`).
 * `data` ist die Wochen-Datei nur, solange sie für diese Ansicht reicht (Woche und heute in ihrer Woche, Wochenansicht);
 * jede andere Ansicht und jedes Panel warten auf `voll` und lösen das Laden sofort aus. `voll` kommt als Übergang (`startTransition`): das Neuzeichnen mit allen Daten läuft in Zeitscheiben statt als eine lange Aufgabe. Fehlt oder veraltet die
 * Wochen-Datei, läuft der Start wie vorher.
 */
export function useStartdaten(route: AppRoute, heute: string, schalter: DbSchalterLage = OHNE_SCHALTER): { data?: Dataset; voll?: Dataset; dbStart?: DatenbankStart; error?: string; neuLaden: () => void } {
  const [voll, setVoll] = useState<Dataset>()
  const [teil, setTeil] = useState<WochenStart>()
  const [dbTeil, setDbTeil] = useState<DatenbankStart>()
  const [metaTeil, setMetaTeil] = useState<DataMeta>()
  const [saisonTeil, setSaisonTeil] = useState<SaisonStart>()
  const [error, setError] = useState<string>()
  const geladen = useRef(false)
  const startRoute = useRef(route)
  const startSchalter = useRef(schalter)

  const starteVoll = useCallback(() => {
    if (geladen.current) return
    geladen.current = true
    loadDataset()
      .then((d) => startTransition(() => setVoll(d)))
      .catch((e: Error) => {
        geladen.current = false /* ein späterer Anlass (Ansichtswechsel, Knopf) fragt neu */
        console.warn(e.message)
        setError(e.message)
      })
  }, [])

  /* „Erneut versuchen“ der Fehleranzeige: der Besucher bleibt auf der Seite, es läuft wieder der normale Ladezustand. */
  const neuLaden = useCallback(() => {
    geladen.current = false
    setError(undefined)
    starteVoll()
  }, [starteVoll])

  useEffect(() => {
    const erste = startRoute.current
    /* Abo, Quellen, Impressum, Datenschutz lesen höchstens `meta`: Sie zeichnen aus `meta.json` (`routen-daten.ts`), die vollen Dateien folgen im Hintergrund. */
    if (brauchtNurMeta(erste)) {
      loadMeta().then(setMetaTeil).catch(starteVoll)
      return
    }
    /* Die Datenbank in der Vorgabe startet aus der Kopfdatei; sie gilt am Tag ihres Baus und am Tag danach, sonst läuft der Start wie vorher. */
    if (datenbankStartMoeglich(erste, startSchalter.current)) return holeDatenbankKopf(heute, setDbTeil, starteVoll)
    /* Der Reiter „Jetzt“ der Saison startet aus ihrer Kopfdatei (`saison-start.ts`). */
    if (saisonStartMoeglich(erste)) return holeKopf(heute, setSaisonTeil, starteVoll, loadSaisonKopfStart, saisonKopfGiltHeute)
    /* Das Skript im Kopf der Seite hat schon entschieden, welche Dateien vorgeladen sind (`tools/vite-vorladen.ts`). */
    if (!wochenStartMoeglich(erste) || (window as { __akWoche?: boolean }).__akWoche === false) return starteVoll()
    loadWochenStart()
      .then((w) => (wocheDeckt(w, erste.date, heute) ? setTeil(w) : starteVoll()))
      .catch(starteVoll)
  }, [heute, starteVoll])

  const teilGueltig = teil !== undefined && wochenansicht(route) && wocheDeckt(teil, route.date, heute)
  /* Die Kopfdatei trägt nur die Vorgabe: ändert jemand Filter, Sortierung oder Schalter, braucht die Liste die vollen Dateien. */
  const dbGueltig = dbTeil !== undefined && kopfGiltHeute(dbTeil, heute) && datenbankVorgabe(route, schalter)
  /* Kopf und Leiste der Datenbank stehen mit der Kopfdatei auch dann, wenn die Liste schon etwas anderes verlangt: Sie zeigt dann die Ladeanzeige statt der ganzen Seite als Gerüst. */
  const dbAnsicht = dbTeil !== undefined && kopfGiltHeute(dbTeil, heute) && route.view === 'datenbank'
  /* Die Ansicht aus `meta.json` reicht nur, solange die Adresse nicht mehr verlangt (Ansichtswechsel, Panel). */
  const metaGueltig = metaTeil !== undefined && brauchtNurMeta(route)
  const saison = saisonLage(saisonTeil, route, heute)
  const verlangtVoll = (teil !== undefined && (!teilGueltig || route.title !== undefined)) || (dbTeil !== undefined && (!dbGueltig || route.title !== undefined)) || (metaTeil !== undefined && !metaGueltig) || (saisonTeil !== undefined && !saison.gueltig)
  useEffect(() => {
    if (verlangtVoll) starteVoll()
  }, [verlangtVoll, starteVoll])
  useEffect(() => {
    if ((!teil && !dbTeil && !metaTeil) || voll) return
    return planeNachladen(starteVoll, dbTeil ? 'main img' : undefined)
  }, [teil, dbTeil, metaTeil, voll, starteVoll])
  useEffect(() => (saisonTeil && !voll ? planeNachladen(starteVoll, 'main img') : undefined), [saisonTeil, voll, starteVoll])

  /* Erst wenn der volle Datensatz da ist, liegen die Nachlade-Pakete im Leerlauf bereit. */
  useEffect(() => (voll ? nachladeVorwaermen() : undefined), [voll])

  const metaAnsicht = useMemo(() => (metaGueltig && metaTeil ? metaDataset(metaTeil) : undefined), [metaGueltig, metaTeil])
  const data = voll ?? (teilGueltig ? teil.data : dbAnsicht ? dbTeil.data : undefined) ?? metaAnsicht ?? saison.data
  /* Der Tab heißt schon wie der Titel, wenn der Verlaufseintrag entsteht (`titelNachEintrag`). */
  useEffect(() => {
    setzeTabTitelQuelle(data ? (id) => tabTitelFuerId(data, id) : undefined)
    return () => setzeTabTitelQuelle(undefined)
  }, [data])

  return { data, voll, dbStart: dbTeil, error, neuLaden }
}
