/**
 * **Phase Staffel-Titel**: schneidet einen AniList-Sammeltitel in einen Titel je deutscher Staffel (`pipeline/lib/staffel-titel.ts`).
 *
 * Steht nach `schliesseWegeAb`/`stelleZurueck` und vor `baueMeta`: Bis hierhin laufen Quellen, Handbelege und Zuordnung gegen den
 * Sammeltitel (eine Kennung je Anime), danach sieht die Auslieferung nur noch normale Titel. Ohne `basis` in der Yaml geschieht nichts.
 *
 * **Riegel „vorher = nachher“** (Skill `stille-ausfaelle-verhindern`): Termine (samt unveränderter `ev.id`), Folgen der Wege und
 * TOGGO-Blöcke müssen nach dem Schnitt vollständig da sein, sonst bricht der Bau ab. TV-Termine ohne Folgentitel-Treffer bleiben an der
 * Basis und werden als Warnung gezählt.
 */
import type { Release, ReleaseEvent, Title } from '../../shared/types.ts'
import type { TvSendung } from '../fetch-tv-programm.ts'
import { ladeStaffelGrenzen } from '../lib/pokemon-staffeln.ts'
import { todayIso } from '../../shared/time.ts'
import { aktivTag, staffelPlaene, teileStreams, teileTitel, teileWatchLinks, type StaffelPlan } from '../lib/staffel-titel.ts'
import { folgentitelJeSendeplatz, staffelJeFolgentitel, teileTermine } from '../lib/staffel-termine.ts'
import type { WikiListen } from '../lib/tv-termine.ts'
import { log, readJson, warn, writeJson } from '../lib/util.ts'

/** Der Sammeltitel vor dem Schnitt samt seinen Releases: Die Folgenliste (`folgen-dateien.ts`) wird über ihn gebaut und danach geteilt. */
export type StaffelSammel = { plan: StaffelPlan; titel: Title; releases: Release[] }

export type StaffelEingaben = { plaene: StaffelPlan[]; sendungen: TvSendung[]; wiki: WikiListen }

export function ladeStaffelEingaben(): StaffelEingaben {
  const ohneTag = staffelPlaene(ladeStaffelGrenzen())
  if (!ohneTag.length) return { plaene: ohneTag, sendungen: [], wiki: {} }
  const vorher = readJson<Title[] | { titles: Title[] }>('public/data/titles.json', [])
  return {
    plaene: mitAktivTag(ohneTag, Array.isArray(vorher) ? vorher : vorher.titles, todayIso()),
    sendungen: Object.values(readJson<{ sendungen?: Record<string, TvSendung> }>('data/tv-programm.json', {}).sendungen ?? {}),
    wiki: readJson<{ titel?: WikiListen }>('data/wikipedia-folgen.json', {}).titel ?? {},
  }
}

/**
 * `aktiv` setzt der Bau aus dem zuletzt ausgelieferten Bestand (`aktivTag`), nicht eine Yaml-Zeile mit einem geratenen Merge-Tag. Eine Basis ab
 * Folge 1 (Mighty Nein Staffel 1) zählt in der Staffel wie durchlaufend: Sie braucht keinen Tag (ein Cartoon steht nie in `titles.json`, der
 * Tag spränge sonst bei jedem Bau auf morgen).
 */
export function mitAktivTag(plaene: StaffelPlan[], vorher: Title[], heute: string): StaffelPlan[] {
  return plaene.map((p) => (p.aktiv || p.staffeln.find((s) => s.nr === p.basis)!.von === 1 ? p : { ...p, aktiv: aktivTag(vorher, p.sammel, heute) }))
}

const wikiAdresse = (seite: string): string => `https://de.wikipedia.org/wiki/${encodeURI(seite.replace(/ /g, '_'))}`

/** TOGGO-Blöcke eines Titels (Riegel). */
function toggoBloecke(t: Title): number {
  return (t.watchLinks ?? []).reduce((n, w) => n + (w.toggo?.length ?? 0), 0)
}

/** Dieselben Termin-Kennungen vorher und nachher (`ev.id` ist die UID im Kalender der Abonnenten). */
export function gleicheKennungen(vorher: string[], nachher: Set<string>): boolean {
  return vorher.length === nachher.size && vorher.every((id) => nachher.has(id))
}

/** Bricht ab, wenn der Schnitt etwas verloren hat; `fehler` nennt jede Abweichung. */
export function pruefeSchnitt(name: string, z: { termineVorher: number; termineNachher: number; idsGleich: boolean; wegeVerloren: number; bloeckeVorher: number; bloeckeNachher: number; fremdeBloecke: number }): void {
  const fehler = [
    z.termineVorher !== z.termineNachher && `Termine ${z.termineVorher} vorher, ${z.termineNachher} nachher`,
    !z.idsGleich && 'Termin-Kennungen (ev.id) geändert',
    z.wegeVerloren !== 0 && `${z.wegeVerloren} Folgen der Wege in keiner Staffel`,
    z.bloeckeVorher !== z.bloeckeNachher && `TOGGO-Blöcke ${z.bloeckeVorher} vorher, ${z.bloeckeNachher} nachher`,
    z.fremdeBloecke !== 0 && `${z.fremdeBloecke} TOGGO-Blöcke einer unbekannten Staffel`,
  ].filter(Boolean)
  if (fehler.length) throw new Error(`Staffel-Titel ${name}: ${fehler.join('; ')}`)
}

/** Schneidet einen Sammeltitel; ersetzt ihn in `titles`, `releases` und `events` an Ort und Stelle. */
export function teileEinenSammeltitel(
  plan: StaffelPlan,
  { titles, releases, events }: { titles: Map<number, Title>; releases: Release[]; events: ReleaseEvent[] },
  eingaben: Omit<StaffelEingaben, 'plaene'>,
): StaffelSammel | undefined {
  const sammel = titles.get(plan.sammel)
  if (!sammel) {
    log(`Staffel-Titel ${plan.sammel}: nicht im Bau, nichts geteilt`)
    return undefined
  }
  const wiki = eingaben.wiki[String(plan.sammel)]
  const mitQuelle: StaffelPlan = wiki && !wiki.url ? { ...plan, quelle: wikiAdresse(wiki.seite) } : plan
  const vorher = { titel: structuredClone(sammel), releases: structuredClone(releases.filter((r) => r.titleId === plan.sammel)) }
  const idsVorher = events.filter((e) => e.titleId === plan.sammel).map((e) => e.id)
  const teil = teileTermine(releases, events, mitQuelle, folgentitelJeSendeplatz(eingaben.sendungen, plan.sammel), staffelJeFolgentitel(wiki?.folgen ?? [], plan))
  const kennungen = new Set(plan.staffeln.map((s) => s.kennung))
  const idsNachher = new Set(teil.events.filter((e) => kennungen.has(e.titleId)).map((e) => e.id))
  const neu = teileTitel(sammel, mitQuelle)
  pruefeSchnitt(plan.titel, {
    termineVorher: teil.vorher,
    termineNachher: teil.nachher,
    idsGleich: gleicheKennungen(idsVorher, idsNachher),
    wegeVerloren: teileStreams(sammel.streams ?? [], plan).verloren,
    bloeckeVorher: toggoBloecke(sammel),
    bloeckeNachher: neu.reduce((n, t) => n + toggoBloecke(t), 0),
    fremdeBloecke: teileWatchLinks(sammel.watchLinks ?? [], plan).fremd,
  })
  releases.splice(0, releases.length, ...teil.releases)
  events.splice(0, events.length, ...teil.events)
  ersetzeAnOrt(titles, plan.sammel, neu)
  const meld = teil.ohneTreffer ? warn : log
  meld(`Staffel-Titel ${plan.titel}: ${neu.length} Titel, ${teil.vorher} Termine, ${teil.ohneTreffer} TV-Termine ohne Folgentitel-Treffer (bleiben ohne Folge an der Basis)`)
  return { plan: mitQuelle, ...vorher }
}

/** Ersetzt einen Eintrag der Map durch mehrere an seiner Stelle: Die Reihenfolge der übrigen Titel (und damit der Ausgabe) bleibt. */
function ersetzeAnOrt(titles: Map<number, Title>, alt: number, neu: Title[]): void {
  const eintraege = [...titles.entries()]
  titles.clear()
  for (const [id, t] of eintraege) {
    if (id !== alt) titles.set(id, t)
    else for (const n of neu) titles.set(n.id, n)
  }
}

/**
 * Die Phase: jeder Sammeltitel mit `basis` in der Yaml. Gibt die Sammeltitel der Anime vor dem Schnitt zurück (für die Folgenlisten). Ein
 * Sammeltitel, der kein Anime des Baus ist, ist ein Cartoon: `cartoons.json` steht seit Phase 05 fertig da und wird hier geschnitten.
 */
export function teileStaffelTitel(
  bau: { titles: Map<number, Title>; releases: Release[]; events: ReleaseEvent[] },
  eingaben: StaffelEingaben = ladeStaffelEingaben(),
  cartoonDatei = 'public/data/cartoons.json',
): StaffelSammel[] {
  const cartoonPlaene = eingaben.plaene.filter((p) => !bau.titles.has(p.sammel))
  if (cartoonPlaene.length) {
    const cartoons = readJson<Title[]>(cartoonDatei, [])
    writeJson(cartoonDatei, teileCartoonStaffeln(cartoons, cartoonPlaene, bau, eingaben))
  }
  return eingaben.plaene.flatMap((plan) => {
    const s = bau.titles.has(plan.sammel) ? teileEinenSammeltitel(plan, bau, eingaben) : undefined
    return s ? [s] : []
  })
}

/** Schneidet die Cartoons mit Plan wie einen Anime (dieselbe Funktion, derselbe Riegel); Termine und Releases teilt es an Ort und Stelle. */
export function teileCartoonStaffeln(
  cartoons: Title[],
  plaene: StaffelPlan[],
  bau: { releases: Release[]; events: ReleaseEvent[] },
  eingaben: Omit<StaffelEingaben, 'plaene'>,
): Title[] {
  const titles = new Map(cartoons.map((t) => [t.id, t]))
  for (const plan of plaene) teileEinenSammeltitel(plan, { releases: bau.releases, events: bau.events, titles }, eingaben)
  return [...titles.values()]
}
