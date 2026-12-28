import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReleaseEvent, Title } from '@shared/types.ts'
import { addDays, startOfWeek } from '@shared/time.ts'
import type { WochenErst } from '@shared/wochen-teil.ts'
import type { KopfZahlen } from '@shared/datenbank-kopf.ts'
import { loadDatenbankStart, loadOhneSynchro, type DatenbankStart, type Dataset } from './data.ts'
import { starteDatenbankLaden } from './datenbank-laden.ts'
import { istVorgabe } from './datenbank-kopf-start.ts'
import { ecchiZeigen } from './ecchi.ts'
import { kopfBildZuerst, kopfListeMoeglich, ladeDatenbankCartoons, ladeDatenbankTitel, ladeKopfListe, planeNachListe } from './datenbank-nach-kopf.ts'
import { erwarteGrosse } from './kopf-bild-signal.ts'
import { planeNachladen } from './start-daten.ts'
import { eventsFuerAnsichtGen, titelFuerAnsichtGen, type FilterState } from './filters.ts'
import { wertungNurMitVollenDaten } from './filter-wertung.ts'
import { useSprecherAuswahl } from './sprecher.ts'
import { stabileQuelle, titelQuelle } from './titel-quelle.ts'
import { leeresErgebnis, useZeitscheibe } from './use-zeitscheibe.ts'
import { useSuchVarianten } from './use-such-varianten.ts'
import { cacheCoversForOffline } from './pwa.ts'
import { coverBild, KACHEL_DICHTE } from './cover.ts'
import type { AppRoute, DbSort } from './router.ts'
import type { Fundstelle } from './search.ts'

/** Die Titel- und die Terminansicht, bevor etwas gerechnet ist. */
const LEERE_ANSICHT = { liste: [] as Title[], fundstellen: new Map<string, Fundstelle[]>() }
const LEERE_TERMINE: Termine = { liste: [] }

/** Cover der aktuellen und nächsten Woche für unterwegs sichern — dieselbe Größe wie die Kachel. */
export function useCoverSicherung(data: Dataset | undefined, today: string): void {
  useEffect(() => {
    if (!data) return
    const from = startOfWeek(today)
    const to = addDays(from, 13)
    const urls = data.events
      .filter((e) => e.date >= from && e.date <= to)
      .map((e) => coverBild(data.titleById.get(e.titleId)?.coverImage, 160, undefined, KACHEL_DICHTE).src)
      .filter((url): url is string => Boolean(url))
    cacheCoversForOffline(urls)
  }, [data, today])
}

/** Nachgeladene Titellisten: alle (Datenbank), ohne Synchro (auf Wunsch) und Cartoons (Datenbank, direkt geöffneter Cartoon). */
export function useNachladeTitel(data: Dataset | undefined, voll: Dataset | undefined, route: AppRoute, zeigeOhneSynchro: boolean, dbStart?: DatenbankStart, kopfLage?: { heute: string; grouped: boolean }) {
  const [allTitles, setAllTitles] = useState<Title[]>()
  const [ohneSynchro, setOhneSynchro] = useState<Title[]>()
  const [cartoons, setCartoons] = useState<Title[]>()
  const [startTitel, setStartTitel] = useState<Title[]>()
  const [nachladenFrei, setNachladenFrei] = useState(false)
  const [kopfMerk, setKopfMerk] = useState<DatenbankStart>()
  const kopfZuerst = kopfBildZuerst(route, voll)
  /* Steht die Datenbank erst aus der Kopfdatei (`data` ist ihr kleiner Datensatz), zeigt die Liste deren Karten, bis die Kachel-Datei da ist; nachgeladen wird erst,
     wenn der volle Datensatz steht (`start-daten.ts` plant das nach den Bildern der ersten Karten). */
  const nurKopf = !!dbStart && !voll && data === dbStart.data
  /* Offenes Panel (`kopfZuerst`), Liste in der Vorgabe: Die erste Seite der Liste kommt aus der Kopfdatei statt aus `titles.json`; ihre Kachelbilder sind dann nicht mehr das,
     was am Ende der großen Dateien hängt (N-640). `titles.json` folgt nach diesen Bildern und ersetzt die Liste (`starteDatenbankLaden`). */
  const heute = kopfLage?.heute
  const kopfListe = !!kopfLage && kopfListeMoeglich(route, kopfZuerst, { grouped: kopfLage.grouped, zeigeOhneSynchro })
  /* Auch neben dem vollen Datensatz: Hinter dem Panel eines Titels liegen beide bereit, und die Kachel-Datei kommt erst nach dem Schließen (`zeigeDatenbank`). */
  if (dbStart && kopfMerk !== dbStart) setKopfMerk(dbStart)
  /* Die Datenbank startet aus der Kachel-Datei (`datenbank-laden.ts`); `titles.json`, Synonyme und Cartoons folgen, sobald die ersten Bilder da sind. Der Kalender führt nur die Titel mit Termin.
     Liegt ein Panel über der Liste (`kopfZuerst`), warten die großen Dateien zusätzlich auf dessen Kopfbild (N-442). */
  useEffect(() => {
    if (!data || allTitles || route.view !== 'datenbank' || nurKopf) return
    /* Die Cartoons kommen mit der Kachel-Datei und stehen im selben Zug in der Liste: kämen sie erst nach der ersten Liste, mischten sie sich in die Reihenfolge und
       verschöben die sichtbaren Karten ein zweites Mal (PR 7166: CLS der Seite „Titel“ 0,111 statt 0,056). Mit offenem Panel (`kopfZuerst`) gibt es keinen Kachel-Start:
       die Kachel-Datei stritte mit dem Kopfbild um die Leitung; `titles.json`, Synonyme und Cartoons warten auf das Kopfbild und danach auf die Bilder der Liste (`brauchtCartoons`,
       `starteDatenbankLaden`); die Liste steht bis dahin aus der Kopfdatei (`kopfListe`, N-640), und `franchises.json` wartet mit (`erwarteGrosse`). */
    let cartoonsZumStart: Title[] | undefined
    const grosseFrei = kopfZuerst ? erwarteGrosse() : undefined
    let aus = false
    const liste = kopfListe && heute ? ladeKopfListe(heute) : undefined
    void liste?.then((k) => {
      if (!aus && k) setKopfMerk(k)
    })
    const nachBildern = (los: () => void) => planeNachladen(los, 'main img')
    const abbruch = starteDatenbankLaden({
      start: kopfZuerst ? undefined : () => Promise.all([loadDatenbankStart(data), ladeDatenbankCartoons(data, false)]).then(([kacheln, c]) => { cartoonsZumStart = c; return kacheln }),
      /* Die Synonyme kommen mit — erst danach gilt die volle Liste, damit die Suche sie kennt. */
      voll: () => ladeDatenbankTitel(data, kopfZuerst).catch(() => data.titles),
      planen: (los) => (kopfZuerst ? planeNachListe(liste, los, nachBildern) : nachBildern(los)),
      zeigeStart: (kacheln) => {
        if (cartoonsZumStart) setCartoons(cartoonsZumStart)
        setStartTitel(kacheln)
      },
      zeigeVoll: setAllTitles,
      nachladenFrei: () => setNachladenFrei(true),
    })
    return () => {
      aus = true
      abbruch()
      grosseFrei?.()
    }
  }, [data, allTitles, route.view, kopfZuerst, nurKopf, kopfListe, heute])

  // Die Titel ohne Synchro kommen erst, wenn jemand sie sehen will — und dann genau einmal.
  useEffect(() => {
    if (!data || !zeigeOhneSynchro || ohneSynchro) return
    loadOhneSynchro(data).then(setOhneSynchro)
  }, [data, zeigeOhneSynchro, ohneSynchro])

  /* Cartoons mit Termin stehen schon im Kern; die übrigen lädt die Seite nur für die Datenbank und für einen direkt geöffneten Cartoon (18.09.2026). */
  const brauchtCartoons = (route.view === 'datenbank' && nachladenFrei) || (route.title !== undefined && !!voll && !voll.titleById.has(route.title))
  useEffect(() => {
    if (!data || cartoons || !brauchtCartoons) return
    ladeDatenbankCartoons(data, kopfZuerst).then(setCartoons)
  }, [data, cartoons, brauchtCartoons, kopfZuerst])
  /* Bis die Kachel-Datei da ist, stehen die Karten der Kopfdatei und deren Zahlen (`teil`) für die ganze Liste. */
  const ausKopf = !allTitles && !startTitel && kopfMerk !== undefined
  return { allTitles, startTitel: startTitel ?? (ausKopf ? kopfMerk.data.titles : undefined), ohneSynchro, cartoons, teil: ausKopf ? kopfMerk.gesamt : undefined }
}

interface TitelAnsichtEingabe {
  data: Dataset | undefined
  filters: FilterState
  today: string
  favorites: Set<number>
  grouped: boolean
  setGrouped: (grouped: boolean) => void
  zeigeOhneSynchro: boolean
  setZeigeOhneSynchro: (an: boolean) => void
  nachgeladen: ReturnType<typeof useNachladeTitel>
  /** Die Sortierung aus der Adresse: Die Kopfdatei trägt nur die Relevanz. */
  sort?: DbSort
}

/** Was nur die Datenbank braucht. */
export interface DatenbankEingabe {
  geladen: boolean
  titles: { liste: Title[]; fundstellen: Map<string, Fundstelle[]> }
  quelle: Title[]
  grouped: boolean
  onGroupedChange: (grouped: boolean) => void
  ohneSynchro: boolean
  onOhneSynchroChange: (an: boolean) => void
  laedt: boolean
  /** Solange die Liste nur aus der Kopfdatei steht: die Zahlen der ganzen Liste (Kopfzeile, Gruppenköpfe); die Liste selbst ist noch kurz. */
  teil?: KopfZahlen
}

/** Die Titelliste der Datenbank samt Quelle und Sprecher-Auswahl. */
export function useTitelAnsicht(e: TitelAnsichtEingabe): DatenbankEingabe {
  const { data, filters, today, favorites, grouped, zeigeOhneSynchro } = e
  const { allTitles, ohneSynchro, cartoons } = e.nachgeladen
  /* Die Kopfdatei gilt nur für die Vorgabe: schon ein anderer Filter, eine andere Sortierung oder ein Schalter, und die Liste wartet auf die Kachel-Datei. */
  const kopfPasst = !e.nachgeladen.teil || istVorgabe({ view: 'datenbank', filters, sort: e.sort, grouped, zeigeOhneSynchro, ecchiZeigen: ecchiZeigen() })
  const startTitel = kopfPasst ? e.nachgeladen.startTitel : undefined
  const teil = kopfPasst ? e.nachgeladen.teil : undefined
  const sprecher = useSprecherAuswahl(filters)
  const neueQuelle = useMemo(() => titelQuelle(data?.titles ?? [], allTitles ?? startTitel, ohneSynchro, zeigeOhneSynchro, cartoons), [data, allTitles, startTitel, ohneSynchro, zeigeOhneSynchro, cartoons])
  /* Kommen die vollen Titel mit derselben Kennungsfolge wie die Kacheln, bleibt die Liste dieselbe (kein zweites Rechnen und Zeichnen; `stabileQuelle`). */
  const letzteQuelle = useRef<Title[] | undefined>(undefined)
  const quelle = stabileQuelle(letzteQuelle.current, neueQuelle, filters.search.trim() !== '')
  letzteQuelle.current = quelle
  const varianten = useSuchVarianten(filters.search)
  const { wert: titles, laeuft: titelRechnet, veraltet } = useZeitscheibe(
    () => (data ? titelFuerAnsichtGen(quelle, data, filters, today, favorites, grouped, sprecher.auswahl) : leeresErgebnis(LEERE_ANSICHT)),
    [data, quelle, filters, today, favorites, grouped, sprecher.auswahl, varianten],
    LEERE_ANSICHT,
  )
  /* Die Liste steht erst mit dem ersten Ergebnis aus den geladenen Titeln: Davor ist `titles` noch aus dem Kern gerechnet, und dessen Karten sprängen beim Tausch
     (Titelseite, CLS 0,29). Danach bleibt sie bei jeder neuen Rechnung stehen; fehlen die Titel wieder (Filter über der Kopfdatei), gilt es neu. */
  const listeSteht = useRef(false)
  listeSteht.current = !!(allTitles ?? startTitel) && (listeSteht.current || !veraltet)
  return {
    geladen: listeSteht.current,
    titles,
    quelle,
    grouped,
    onGroupedChange: e.setGrouped,
    ohneSynchro: zeigeOhneSynchro,
    onOhneSynchroChange: e.setZeigeOhneSynchro,
    laedt: (zeigeOhneSynchro && !ohneSynchro) || titelRechnet || sprecher.laedt,
    teil,
  }
}

/** Die Eingaben der Terminrechnung in der Reihenfolge ihrer Abhängigkeiten (`useKalenderTermine`). */
interface Termine {
  liste: ReleaseEvent[]
  /** Aus demselben Datensatz wie die Liste: Solange er nur der Anfang der Woche ist, fehlen darin Tage (`shared/wochen-teil.ts`). */
  erst?: WochenErst
}

type Filterung = Parameters<typeof eventsFuerAnsichtGen> extends [Dataset, ...infer R] ? R : never
function* termineGen(data: Dataset, ...e: Filterung): Generator<void, Termine> {
  return { liste: (yield* eventsFuerAnsichtGen(data, ...e)).liste, erst: data.wocheErst }
}

type TerminEingabe = [Dataset | undefined, FilterState | undefined, Dataset | undefined, string | undefined, Set<number> | undefined, boolean | undefined]
const KEINE_TERMIN_EINGABE: TerminEingabe = [undefined, undefined, undefined, undefined, undefined, undefined]

/**
 * Die Termine von Woche und Monat, gefiltert, samt der Tage für die Datumsauswahl. Gerechnet wird nur, solange eine Kalenderansicht offen ist (`aktiv`):
 * Die Datenbank braucht sie nicht und rechnete sie vorher im selben Zug mit (N-614). Außerhalb bleiben die Eingaben die des letzten Kalenderbesuchs,
 * die Rechnung steht still; beim Zurückkehren rechnet nur neu, was sich seither geändert hat.
 */
export function useKalenderTermine(data: Dataset | undefined, voll: Dataset | undefined, kalenderFilters: FilterState, today: string, favorites: Set<number>, tvAus: boolean, aktiv: boolean) {
  const letzte = useRef<TerminEingabe>(KEINE_TERMIN_EINGABE)
  if (aktiv) letzte.current = [data, kalenderFilters, voll, today, favorites, tvAus]
  const eingabe = letzte.current
  const varianten = useSuchVarianten(kalenderFilters.search)
  const { wert: events, veraltet: eventsVeraltet } = useZeitscheibe(
    () => (eingabe[0] ? termineGen(eingabe[0], wertungNurMitVollenDaten(eingabe[1]!, !!eingabe[2]), eingabe[3]!, eingabe[4]!, eingabe[5]!) : leeresErgebnis(LEERE_TERMINE)),
    [...eingabe, varianten],
    LEERE_TERMINE,
  )
  const { liste: eventListe, erst } = events
  const datenFuerTage = eingabe[0]
  /* Für die Datumsauswahl: der Bereich aus allen Terminen, die Zählung aus der gefilterten Ansicht. */
  const termintage = useMemo(
    () => ({ alle: datenFuerTage ? datenFuerTage.events.map((e) => e.date) : [], sichtbar: eventListe.map((e) => e.date), erst }),
    [datenFuerTage, eventListe, erst],
  )
  return { eventListe, eventsVeraltet, termintage }
}
