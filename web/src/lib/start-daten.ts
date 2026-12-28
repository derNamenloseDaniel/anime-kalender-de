import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DataMeta } from '@shared/types.ts'
import { startOfWeek } from '@shared/time.ts'
import { wocheDeckt } from '@shared/wochen-datei.ts'
import { kopfGiltHeute } from '@shared/datenbank-kopf.ts'
import { saisonKopfGiltHeute } from '@shared/saison-kopf.ts'
import { loadDataset, loadDatenbankKopfStart, loadMeta, loadSaisonKopfStart, type DatenbankStart, type Dataset, type SaisonStart, type WochenStart } from './data.ts'
import { ladeWochenStart, useWochenRest } from './wochen-rest.ts'
import { saisonLage, saisonStartMoeglich } from './saison-start.ts'
import { ansichtLage, ansichtStartFuer, ladeAnsichtStart, listeBrauchtVoll, mitPaket, type AnsichtStart } from './ansicht-start.ts'
import { istVorgabe } from './datenbank-kopf-start.ts'
import { bildFertig } from './bild-fertig.ts'
import { ecchiZeigen } from './ecchi.ts'
import { setzeTabTitelQuelle, type AppRoute } from './router.ts'
import { tabTitelFuerId } from './tab-titel.ts'
import { nachladeVorwaermen } from './nachlade-vorwaermen.ts'
import { kalenderVorab } from '../components/kalender/KalenderBereichLazy.tsx'
import { brauchtNurMeta, metaDataset } from './routen-daten.ts'
import { holeTitelStart, meldeVoll, titelLage, titelNachladen, titelStartMoeglich, type Riegel, type TitelStart } from './titel-start.ts'

/** Nach dem Wochen-Start längstens so lange, bis das Nachladen der vollen Daten beginnt (Bilder der ersten Karten haben Vorrang). */
const NACHLADEN_SPAETESTENS_MS = 6000
const BILD_PRUEFUNG_MS = 300
const BEDIENUNG = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const

/** Ob die Adresse die Wochenansicht meint — nur dann kann die Wochen-Datei reichen (die Woche hat keine Suche mehr). */
const wochenansicht = (route: AppRoute): boolean => route.view === 'woche'

/** Beim Start zusätzlich ohne Panel (ein geteilter Link auf einen Titel braucht die vollen Daten sofort) und nur für die Woche von heute: Wechselt sie um Mitternacht, holt eine offene Seite nicht noch deren Startdatei. */
const wochenStartMoeglich = (route: AppRoute, heute: string): boolean => wochenansicht(route) && route.title === undefined && startOfWeek(route.date) === startOfWeek(heute)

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
  return karten.length > 0 && karten.every(bildFertig)
}

/**
 * Plant das Nachladen der vollen Daten: sobald die sichtbaren Karten ihr Bild haben (spätestens nach 6 s), im Leerlauf — oder sofort,
 * wenn jemand die Seite bedient (Tippen, Scrollen, Taste). `bilder === null`: nur bei Bedienung. Gibt die Aufräumfunktion zurück.
 */
export function planeNachladen(starte: () => void, bilder: string | null = 'article img'): () => void {
  const abbau: (() => void)[] = []
  const los = () => {
    abbau.forEach((a) => a())
    starte()
  }
  for (const ereignis of BEDIENUNG) {
    window.addEventListener(ereignis, los, { passive: true })
    abbau.push(() => window.removeEventListener(ereignis, los))
  }
  if (bilder === null) return () => abbau.forEach((a) => a())
  const begonnen = Date.now()
  const takt = window.setInterval(() => {
    if (!sichtbareBilderFertig(bilder) && Date.now() - begonnen < NACHLADEN_SPAETESTENS_MS) return
    window.clearInterval(takt)
    /* Safari kennt requestIdleCallback nicht. */
    const hatLeerlauf = 'requestIdleCallback' in window
    const leerlauf = hatLeerlauf ? window.requestIdleCallback(los, { timeout: 1500 }) : window.setTimeout(los, 100)
    abbau.push(() => (hatLeerlauf ? window.cancelIdleCallback(leerlauf) : window.clearTimeout(leerlauf)))
  }, BILD_PRUEFUNG_MS)
  abbau.push(() => window.clearInterval(takt))
  return () => abbau.forEach((a) => a())
}

export interface Startdaten {
  data?: Dataset
  voll?: Dataset
  dbStart?: DatenbankStart
  /** Der Datensatz des Panels: der volle; auf einer Titelseite ihr Ausschnitt (`titel-start.ts`), auch noch nach dem Nachladen, solange ihr Titel offen ist (er trägt dasselbe, das Panel rechnet nicht noch einmal). */
  panel?: Dataset
  /** `data` trägt nur `meta`: Hinter dem Panel, das aus der Titelseite startete, steht das Skelett, bis Woche oder voller Datensatz da sind. */
  ohneTermine: boolean
  error?: string
  neuLaden: () => void
}

/** Was der Start schon hat, bevor der volle Datensatz da ist. */
interface Startteile {
  teil?: WochenStart
  dbTeil?: DatenbankStart
  metaTeil?: DataMeta
  saisonTeil?: SaisonStart
  kopfTeil?: AnsichtStart
  titelTeil?: TitelStart
}

/** Steht die Ansicht aus einem Startteil, folgen die vollen Dateien (`planeNachladen`) und danach die Nachlade-Pakete. */
function useNachladen({ teil, dbTeil, metaTeil, saisonTeil, kopfTeil, titelTeil }: Startteile, voll: Dataset | undefined, starteVoll: () => void): void {
  useEffect(() => {
    if ((!teil && !dbTeil && !metaTeil) || titelTeil || voll) return
    return planeNachladen(starteVoll, dbTeil ? 'main img' : undefined)
  }, [teil, dbTeil, metaTeil, titelTeil, voll, starteVoll])
  /* Auf der Titelseite haben die Bilder und die kleinen Dateien des Panels Vorrang, nicht die der Woche dahinter. */
  useEffect(() => (titelTeil && !voll ? planeNachladen(starteVoll, titelNachladen()) : undefined), [titelTeil, voll, starteVoll])
  useEffect(() => (saisonTeil && !voll ? planeNachladen(starteVoll, 'main img') : undefined), [saisonTeil, voll, starteVoll])
  useEffect(() => (kopfTeil && !voll ? planeNachladen(starteVoll, 'main img') : undefined), [kopfTeil, voll, starteVoll])

  /* Erst wenn der volle Datensatz da ist, liegen die Nachlade-Pakete im Leerlauf bereit. */
  useEffect(() => (voll ? nachladeVorwaermen() : undefined), [voll])
}

/** Der Tab heißt schon wie der Titel, wenn der Verlaufseintrag entsteht (`titelNachEintrag`). */
function useTabTitelQuelle(data: Dataset | undefined): void {
  useEffect(() => {
    setzeTabTitelQuelle(data ? (id) => tabTitelFuerId(data, id) : undefined)
    return () => setzeTabTitelQuelle(undefined)
  }, [data])
}

/** Der volle Datensatz: einmal geladen, nach einem Fehler auf Anlass oder per Knopf erneut. Gezeigt wird er erst, wenn der Riegel der Titelseite offen ist. */
function useVollenDatensatz(riegel: { current: Riegel | undefined }): { voll?: Dataset; error?: string; starteVoll: () => void; neuLaden: () => void } {
  const [voll, setVoll] = useState<Dataset>()
  const [error, setError] = useState<string>()
  const geladen = useRef(false)

  const starteVoll = useCallback(() => {
    if (geladen.current) return
    geladen.current = true
    /* Hier hat die Leitung Platz (oder jemand wechselt gerade die Ansicht): Der Kalender geht vor, dann steht er beim ersten Wechsel sofort da. */
    void kalenderVorab()
    loadDataset()
      .then(async (d) => {
        meldeVoll(d)
        await riegel.current?.frei
        startTransition(() => setVoll(d))
      })
      .catch((e: Error) => {
        geladen.current = false /* ein späterer Anlass (Ansichtswechsel, Knopf) fragt neu */
        console.warn(e.message)
        setError(e.message)
      })
  }, [riegel])

  /* „Erneut versuchen“ der Fehleranzeige: der Besucher bleibt auf der Seite, es läuft wieder der normale Ladezustand. */
  const neuLaden = useCallback(() => {
    geladen.current = false
    setError(undefined)
    starteVoll()
  }, [starteVoll])
  return { voll, error, starteVoll, neuLaden }
}

/**
 * **Die Daten der App: erst die Woche, dann alles.**
 *
 * Die Wochenansicht startet aus `woche-start.json` (höchstens 10 KB gzip, nur Kachelfelder, `shared/wochen-teil.ts`; ab Montag 0 Uhr aus dem Paar der neuen Woche, `wochenPaar`) statt aus den vollen Dateien (≈ 317 KB), holt nach dem ersten Bild den Rest der Woche (`useWochenRest`) und danach im Hintergrund die vollen Dateien (`planeNachladen`).
 * `data` ist die Wochen-Datei nur, solange sie für diese Ansicht reicht (Woche und heute in ihrer Woche, Wochenansicht);
 * jede andere Ansicht und jedes Panel warten auf `voll` und lösen das Laden sofort aus. `voll` kommt als Übergang (`startTransition`): das Neuzeichnen mit allen Daten läuft in Zeitscheiben statt als eine lange Aufgabe. Fehlt oder veraltet die
 * Wochen-Datei, läuft der Start wie vorher.
 */
export function useStartdaten(route: AppRoute, heute: string, schalter: DbSchalterLage = OHNE_SCHALTER): Startdaten {
  const riegel = useRef<Riegel | undefined>(undefined)
  const { voll, error, starteVoll, neuLaden } = useVollenDatensatz(riegel)
  const [teil, setTeil] = useState<WochenStart>()
  const [dbTeil, setDbTeil] = useState<DatenbankStart>()
  const [metaTeil, setMetaTeil] = useState<DataMeta>()
  const [saisonTeil, setSaisonTeil] = useState<SaisonStart>()
  const [kopfTeil, setKopfTeil] = useState<AnsichtStart>()
  const [titelTeil, setTitelTeil] = useState<TitelStart>()
  const startRoute = useRef(route)
  const startSchalter = useRef(schalter)

  useEffect(() => {
    const erste = startRoute.current
    /* Abo, Quellen, Impressum, Datenschutz lesen höchstens `meta`, „Verpasst?“ ohne Favoriten auch: Sie zeichnen aus `meta.json` (`routen-daten.ts`), die vollen Dateien folgen im Hintergrund. */
    if (brauchtNurMeta(erste)) {
      mitPaket(loadMeta, erste.view)().then(setMetaTeil).catch(starteVoll)
      if (listeBrauchtVoll(erste)) starteVoll()
      return
    }
    /* Die Datenbank in der Vorgabe startet aus der Kopfdatei; sie gilt am Tag ihres Baus und am Tag danach, sonst läuft der Start wie vorher. */
    if (datenbankStartMoeglich(erste, startSchalter.current)) return holeDatenbankKopf(heute, setDbTeil, starteVoll)
    /* Der Reiter „Jetzt“ der Saison startet aus ihrer Kopfdatei (`saison-start.ts`). */
    if (saisonStartMoeglich(erste)) return holeKopf(heute, setSaisonTeil, starteVoll, mitPaket<SaisonStart>(loadSaisonKopfStart, 'saison'), saisonKopfGiltHeute)
    /* „News“ und „Entdecken“ starten aus ihrer Kopfdatei (`ansicht-start.ts`). */
    const kopfAnsicht = ansichtStartFuer(erste)
    if (kopfAnsicht) return holeKopf(heute, setKopfTeil, starteVoll, mitPaket<AnsichtStart>(() => ladeAnsichtStart(kopfAnsicht), kopfAnsicht), () => true)
    /* Die Titelseite trägt ihren Titel selbst, einem Titel in der Raute holt sie das Skript im Kopf (`titel-start.ts`). */
    if (titelStartMoeglich(erste)) return holeTitelStart(erste, heute, { setTitel: setTitelTeil, setWoche: setTeil, setDatenbank: datenbankVorgabe(erste, startSchalter.current) ? setDbTeil : undefined, starteVoll, riegel, beiBedienung: (f) => planeNachladen(f, null) })
    /* Das Skript im Kopf der Seite hat schon entschieden, welche Dateien vorgeladen sind (`tools/vite-vorladen.ts`). */
    if (!wochenStartMoeglich(erste, heute) || (window as { __akWoche?: boolean }).__akWoche === false) return starteVoll()
    mitPaket(() => ladeWochenStart(erste, heute), 'woche')()
      .then((w) => (wocheDeckt(w, erste.date, heute) ? setTeil(w) : starteVoll()))
      .catch(starteVoll)
  }, [heute, starteVoll])

  const teilGueltig = teil !== undefined && wochenansicht(route) && wocheDeckt(teil, route.date, heute)
  useWochenRest(teil, teilGueltig && !voll, setTeil, starteVoll)
  /* Die Kopfdatei trägt nur die Vorgabe: ändert jemand Filter, Sortierung oder Schalter, braucht die Liste die vollen Dateien. */
  const dbGueltig = dbTeil !== undefined && kopfGiltHeute(dbTeil, heute) && datenbankVorgabe(route, schalter)
  /* Kopf und Leiste der Datenbank stehen mit der Kopfdatei auch dann, wenn die Liste schon etwas anderes verlangt: Sie zeigt dann die Ladeanzeige statt der ganzen Seite als Gerüst. */
  const dbAnsicht = dbTeil !== undefined && kopfGiltHeute(dbTeil, heute) && route.view === 'datenbank'
  /* Die Ansicht aus `meta.json` reicht nur, solange die Adresse nicht mehr verlangt (Ansichtswechsel, Panel, eine Liste ohne ihre vollen Dateien). */
  const metaGueltig = metaTeil !== undefined && brauchtNurMeta(route) && !(error !== undefined && listeBrauchtVoll(route))
  const saison = saisonLage(saisonTeil, route, heute)
  const kopf = ansichtLage(kopfTeil, route, error !== undefined)
  const titel = titelLage(titelTeil, route, error !== undefined)
  const wocheReicht = teilGueltig && route.title === undefined
  const verlangtVoll = ((teil !== undefined || titelTeil !== undefined) && !wocheReicht && !titel.gueltig) || (dbTeil !== undefined && (route.title === undefined ? !dbGueltig : !titel.gueltig)) || (metaTeil !== undefined && !metaGueltig) || (saisonTeil !== undefined && !saison.gueltig) || (kopfTeil !== undefined && !kopf.gueltig)
  useEffect(() => {
    if (!verlangtVoll) return
    riegel.current?.auf()
    starteVoll()
  }, [verlangtVoll, starteVoll])
  useNachladen({ teil, dbTeil, metaTeil, saisonTeil, kopfTeil, titelTeil }, voll, starteVoll)

  const metaAnsicht = useMemo(() => (metaGueltig && metaTeil ? metaDataset(metaTeil) : undefined), [metaGueltig, metaTeil])
  const data = voll ?? (teilGueltig ? teil.data : dbAnsicht ? dbTeil.data : undefined) ?? metaAnsicht ?? saison.data ?? kopf.data ?? titel.hintergrund
  useTabTitelQuelle(data)

  return { data, voll, dbStart: dbTeil, panel: titel.gueltig ? titel.panel : voll ?? titel.panel, ohneTermine: data !== undefined && data === titel.hintergrund, error, neuLaden }
}
