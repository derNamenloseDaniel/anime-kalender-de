import type { Release, Title } from '../../shared/types.ts'
import { KEIN_STREAMING_FILM } from '../../shared/logic.ts'
import { wegVerneint } from '../lib/dub-confirmed.ts'
import { log } from '../lib/util.ts'
import { exklusivLaut, ladeExklusivBelege, type ExklusivBelege } from '../lib/weltweit-exklusiv.ts'
import { fruehererAnbieter, synchroAmTagGeprueft, synchroNeinAbTag, type SynchroPruefungen } from './erstausgabe-markieren.ts'

/**
 * Der Artikel, der diesen Start „weltweit exklusiv“ nennt (`exklusivLaut`), solange ihm nichts widerspricht: ein früherer Termin (auch Disc), ein anderer
 * Streaming-Anbieter bis zu diesem Tag oder mit deutschem Weg (belegt, nicht abgeleitet), eine frühere deutsche Ausgabe laut aniSearch,
 * oder eine Prüfung ab dem Tag ohne deutschen Ton (Bleach „The Calamity“).
 */
export function exklusivBelegFuer(release: Release, title: Title, geschwister: Release[], pruefungen: SynchroPruefungen, belege: ExklusivBelege): string | undefined {
  const tag = release.schedule.firstEpisodeDate
  const andererTermin = geschwister.some((o) => !o.widerlegt && o.platform !== release.platform && !KEIN_STREAMING_FILM.has(o.platform) && o.schedule.firstEpisodeDate <= tag)
  const andererWeg = title.streams?.some((s) => s.platform !== release.platform && s.dub === true && !s.dubAbgeleitet)
  const vorher = title.deErstausgabe?.von !== undefined && title.deErstausgabe.von < tag
  if (release.rueckkehr || fruehererAnbieter(release, geschwister) || andererTermin || andererWeg || vorher || synchroNeinAbTag(release, pruefungen)) return undefined
  return exklusivLaut(release, title, belege)
}

type Args = { alle: Release[]; pruefen: Release[]; titles: Map<number, Title>; handNein: ReadonlySet<string>; pruefungen?: SynchroPruefungen; belege?: ExklusivBelege }

/**
 * **„Weltweit exklusiv“ laut Quelle ist kein „Neu bei …“** (GROTESQQQUE, Netflix, 24.12.2026). Setzt `exklusivBeleg` an die Releases unter `pruefen` und
 * `erstausgabe` erst, wenn eine Prüfung am Tag deutschen Ton fand; liefert die Zahl der so belegten Erstveröffentlichungen. Läuft nach `markiereErstausgabe`.
 */
export function markiereExklusiv({ alle, pruefen, titles, handNein, pruefungen = new Map(), belege = ladeExklusivBelege() }: Args): number {
  let anzahl = 0
  for (const r of belege.size ? pruefen : []) {
    const title = titles.get(r.titleId)
    /* Erst die billige Frage nach dem Artikel: Nur die wenigen Treffer brauchen die Geschwister. */
    if (!title || !exklusivLaut(r, title, belege) || wegVerneint(handNein, r.titleId, r.platform, r.platformUrl)) continue
    const laut = exklusivBelegFuer(r, title, alle.filter((o) => o.titleId === r.titleId), pruefungen, belege)
    if (!laut) continue
    r.exklusivBeleg = laut
    if (r.erstausgabe || !synchroAmTagGeprueft(r, pruefungen)) continue
    r.erstausgabe = true
    anzahl++
  }
  if (anzahl) log(`${anzahl} Termine sind laut Quelle weltweit exklusiv und auf Deutsch gemessen: „Erstveröffentlichung“ statt „Neu bei“`)
  return anzahl
}
