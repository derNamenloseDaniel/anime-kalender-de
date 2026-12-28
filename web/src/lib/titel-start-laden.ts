import './i18n-spaet.ts' // Texte der nachgeladenen Ansichten
import { startTransition } from 'react'
import type { DataMeta } from '@shared/types.ts'
import { datenbankVorab } from '../components/DatenbankBereichLazy.tsx'
import { kalenderVorab } from '../components/kalender/KalenderBereichLazy.tsx'
import { reihenWurzel, TITEL_START_ELEMENT, type TitelStartDaten } from '@shared/titel-start.ts'
import { wocheDeckt } from '@shared/wochen-datei.ts'
import { baueDataset, ergaenzeReihenCover, ladeTitelBestand, loadMeta, type Dataset, type WochenStart } from './data.ts'
import { ladeKopfListe } from './datenbank-nach-kopf.ts'
import { metaDataset } from './routen-daten.ts'
import type { AppRoute } from './router.ts'
import { seiteMitStartdaten } from './geholte-titelseite.ts'
import { ladeWochenStart } from './wochen-rest.ts'
import { beiVoll, type TitelStartZiel } from './titel-start.ts'

/** Die eingebetteten Daten der Seite; wirft, wenn sie fehlen oder unlesbar sind (dann startet die Seite aus den vollen Dateien). */
export function liesTitelStart(seite: Pick<Document, 'getElementById'>, id: number): TitelStartDaten {
  const d = JSON.parse(seite.getElementById(TITEL_START_ELEMENT)?.textContent ?? 'null') as TitelStartDaten | null
  if (d?.id !== id) throw new Error(`Startdaten von Titel ${id} fehlen in der Seite`)
  ergaenzeReihenCover(d.reihe)
  return d
}

/** Trägt nach, was nur die Seite kennt (Titel außerhalb des Kerns, die Reihe): Sonst holte das offene Panel nach dem Nachladen `titles.json` für einen Titel, den es schon zeigt. */
export function ergaenzeTitel(data: Dataset, d: TitelStartDaten): void {
  for (const t of d.titles) if (!data.titleById.has(t.id)) data.titleById.set(t.id, t)
  data.reihen = { [reihenWurzel(d.titles.find((t) => t.id === d.id)!)]: d.reihe }
}

/**
 * Der Datensatz des Panels: in den Listen nur, was der Kern kennt; die übrigen Teile der Reihe sind nachschlagbar (wie nach `loadAllTitles`).
 * Öffnet jemand darin einen anderen Titel, wartet der auf den vollen Datensatz (`voll`), der ohnehin unterwegs ist, statt `titles.json` zu holen.
 */
export function titelDataset(d: TitelStartDaten, meta: DataMeta, voll: Promise<Dataset>): Dataset {
  const kern = new Set(d.kern)
  const data = baueDataset(d.titles.filter((t) => kern.has(t.id)), d.releases, d.events, meta)
  ergaenzeTitel(data, d)
  data.dannVoll = (f) => void voll.then(f)
  data.ladeTitel = async (id) => {
    const v = await voll
    if (!v.titleById.has(id)) await ladeTitelBestand(v, id)
    const titel = v.titleById.get(id)
    if (titel) data.titleById.set(id, titel)
    data.releasesByTitle.set(id, v.releasesByTitle.get(id) ?? [])
  }
  return data
}

/** Die Wochen-Datei, wenn das Skript im Kopf sie vorgeladen hat und sie für die Adresse reicht; `undefined` auch bei einem Fehler. */
async function ladeWoche(route: AppRoute, heute: string): Promise<WochenStart | undefined> {
  if ((window as { __akWoche?: boolean }).__akWoche === false) return undefined
  const w = await ladeWochenStart(route, heute).catch(() => undefined)
  return w && wocheDeckt(w, route.date, heute) ? w : undefined
}

/** Zeigt die Woche hinter dem Panel: am Handy erst, wenn der Riegel offen ist. */
async function zeigeWoche(woche: Promise<WochenStart | undefined>, ziel: TitelStartZiel): Promise<void> {
  const [w] = await Promise.all([woche, kalenderVorab()])
  if (!w) return
  await ziel.riegel.current?.frei
  startTransition(() => ziel.setWoche(w))
}

/**
 * Dasselbe für die Datenbank: Nach dem Bild des Panels laden ihre Kopfdatei und ihr Paket. Ohne sie kam die Liste am gedrosselten Handy 5,5 s nach dem Schließen,
 * weil Paket und Kachel-Datei erst dann auf den Weg gingen. Scheitert etwas, wartet die Ansicht auf den vollen Datensatz.
 */
async function zeigeDatenbank(heute: string, ziel: TitelStartZiel): Promise<void> {
  const setze = ziel.setDatenbank
  if (!setze) return
  const kopf = await ladeKopfListe(heute)
  await datenbankVorab()
  if (!kopf) return
  await ziel.riegel.current?.frei
  startTransition(() => setze(kopf))
}

/**
 * Fordert das Plakat an, bevor das Panel zeichnet (dieselbe Adresse wie `Posterkarte`, kein zweiter Abruf): Bei Titeln ohne Termin ist es das größte Bild (LCP).
 * Erst hier, nicht als `preload` im Kopf der Seite: Dort stritt es mit den Paketen um die Leitung, das Panel kam 0,4 s später.
 */
function holePlakat(d: TitelStartDaten): void {
  const bild = d.titles.find((t) => t.id === d.id)?.coverImage
  if (bild) new Image().src = bild
}

/**
 * Baut den Start aus der Seite. Das Panel zeichnet zuerst, die Woche dahinter als Übergang danach: In einem Zug hielte sie das Panel auf.
 * Fertig ist der Start mit dem Panel: Auf die Woche wartet er nicht, sonst liefe am Handy die Frist ab (`holeTitelStart`). Ohne Woche bleibt das Wochen-Skelett,
 * bis die vollen Dateien da sind.
 */
export async function ladeTitelStart(route: AppRoute, heute: string, ziel: TitelStartZiel): Promise<void> {
  const d = liesTitelStart(await seiteMitStartdaten(), route.title!)
  holePlakat(d)
  const woche = ladeWoche(route, heute)
  const meta = await loadMeta()
  const voll = new Promise<Dataset>((los) =>
    beiVoll((v) => {
      ergaenzeTitel(v, d)
      los(v)
    }),
  )
  ziel.setTitel({ id: d.id, view: route.view, data: titelDataset(d, meta, voll), hintergrund: metaDataset(meta) })
  void zeigeWoche(woche, ziel)
  void zeigeDatenbank(heute, ziel)
}
