import type { Release, StreamLink, Title } from '../../shared/types.ts'
import { readJson, writeJson, log, warn } from '../lib/util.ts'
import { mitHandvorrang } from '../lib/tmdb-von-hand.ts'
import { findeZwillinge, HERKUNFT_GEPRUEFT, ohneKandidat, tmdbJeAnimeAus, ZWILLING_AUSNAHMEN } from '../lib/cartoon-zwilling.ts'
import { alsTitel, plattformVon, type CartoonEintrag } from '../lib/cartoons.ts'
import { ohneTote, SERIE_VON_HAND } from '../lib/cartoon-aufnahme.ts'
import { loadDubChecks, neinHandbelege, wegVerneint } from '../lib/dub-confirmed.ts'
import { ladeGeteilteFilme } from '../lib/tmdb-eindeutig.ts'
import { handVerweisSchluessel } from '../lib/verweise-von-hand.ts'
import { kanalAdressenOhneUrteil } from '../lib/kanal-titel.ts'
import { ladeKanalWissen } from '../lib/kanal-wissen.ts'
import { ladeQuarantaene } from '../lib/quarantaene.ts'
import { fuelleWegAdressen } from './11-2-8-weg-adresse-aus-jw.ts'
import { OUT } from './grundlagen.ts'
import { adressenAusJustwatch, kanalStattAnbieter } from './westlich-adressen.ts'
import { urteilJaJeWeg, urteilSchliesstSpaeteLuecken } from './urteil-schliesst-luecken.ts'

/** Gedächtnis der umgezogenen Cartoons als `[Cartoon-Kennung, Anime-Kennung]` (bei `SERIE_VON_HAND` die Kennung des bleibenden Cartoons); es wächst nur, damit gemerkte Titel auch nach einem Abruf ohne den Cartoon umziehen. */
export const UMZUG_DATEI = 'data/cartoon-umzug.json'

/** Die Dateien, in denen ein Anime-Titel steht (`titles-core.json` ist ein Ausschnitt von `titles.json`, `woche.json` wird danach aus ihm geschnitten). */
const ANIME_DATEIEN = ['titles.json', 'ohne-synchro.json', 'titles-core.json']

/**
 * Die Anbieter des Cartoons (TMDB, Deutschland), die dem Anime-Zwilling fehlen, als Weg ohne Sprachangabe: Der Cartoon nannte nur den Dienst,
 * ob dort Deutsch läuft, sagt allein der Dub-Stand des Anime-Titels. Hat der Anime den Anbieter schon (auch als „nicht mehr im Katalog"), bleibt er unberührt;
 * einen Anbieter, den ein Nein-Handbeleg des Anime-Titels verneint (`wegVerneint`), legt er nicht neu an. Ein Kanal-Weg (`westlich-adressen.ts`) behält
 * seinen Kanalnamen und entfällt, wenn der Anime den Anbieter hinter dem Kanal schon hat (Bakugan: Battle Planet bei RTL+).
 */
export function fehlendeAnbieter(cartoon: Pick<Title, 'streams'>, anime: Partial<Pick<Title, 'streams'>> & Pick<Title, 'id'>, handNein: ReadonlySet<string>): StreamLink[] {
  const hat = new Set((anime.streams ?? []).map((s) => s.platform))
  const hinterKanal = (s: StreamLink) => (s.kanal ? plattformVon(s.kanal) : undefined)
  return cartoon.streams
    .filter((s) => !hat.has(s.platform) && !hat.has(hinterKanal(s)!) && !wegVerneint(handNein, anime.id, s.platform, s.url))
    .map((s) => ({ platform: s.platform, url: s.url, herkunft: 'tmdb' as const, zugang: s.kanal ? ('abo' as const) : ('unbekannt' as const), ...(s.kanal ? { kanal: s.kanal } : {}) }))
}

/** Die Cartoons aus dem rohen TMDB-Stand, ein Amazon-Kanal schon als Prime-Weg benannt (`check-cartoon-zwilling-bestand.ts` misst mit denselben). */
export function cartoonsAusRoh(roh: Record<string, CartoonEintrag>, jw: AdressQuellen['jw']): Title[] {
  const titel = Object.values(roh).map(alsTitel)
  /* Wie `schreibeCartoons`: Hat der Anbieter selbst eine Adresse, bleibt sein Kanal weg (Knights of the Zodiac und Afro Samurai, 28.12.2026: die Prüfung
     erwartete einen Prime-Weg, den der Bau nicht anlegt). Die Adresse wählt danach `fuelleWegAdressen` für den Anime. */
  const leer = titel.flatMap((t) => t.streams.filter((s) => !s.url))
  adressenAusJustwatch(titel, jw)
  kanalStattAnbieter(titel, (t) => roh[String(t.id)]?.anbieterDe ?? [], (t) => jw[String(t.id)]?.angebote ?? [])
  for (const s of leer) s.url = ''
  return titel
}

/** Umzüge, deren Cartoon tot ist (`tmdbTot`, kein ADN): `ohneTote` hält seine Anbieter vom Anime-Titel fern, der Umzug selbst bleibt. */
export function umzuegeMitTotemCartoon(umzug: [number, number][], roh: Record<string, CartoonEintrag>): [number, number][] {
  return umzug.filter(([c]) => roh[String(c)] && !ohneTote({ k: roh[String(c)]! }).k)
}

/** Doppelte Cartoons (`SERIE_VON_HAND`), deren bleibender Eintrag ausgeliefert wird: Ihre alte Kennung zieht auf ihn um. */
export function umzuegeDoppelter(cartoons: Pick<Title, 'id'>[], doppelt = SERIE_VON_HAND): [number, number][] {
  const da = new Set(cartoons.map((c) => c.id))
  return Object.entries(doppelt).flatMap(([weicht, bleibt]): [number, number][] => (da.has(bleibt) && !da.has(Number(weicht)) ? [[Number(weicht), bleibt]] : []))
}

/** Warnt vor Cartoons, die nach Herkunft oder Studio ein Anime sein könnten, aber keinen Kandidaten haben (`ohneKandidat`). */
function meldeOhneKandidat(cartoons: Title[], anime: Title[], roh: Record<string, CartoonEintrag>, erledigt: number[]): void {
  for (const id of ohneKandidat(cartoons, anime, (c) => roh[String(c)]?.land, new Set(erledigt))) {
    if (!(id in HERKUNFT_GEPRUEFT) && !(id in ZWILLING_AUSNAHMEN)) warn(`Cartoon ${id} nennt Japan oder ein Anime-Studio, trifft aber keinen Anime — zuordnen (ZWILLING_VON_HAND) oder in HERKUNFT_GEPRUEFT begründen`)
  }
}

/** Füllt die leeren Adressen der neuen Wege; verneint ein Handbeleg genau die gefundene Seite, entfällt der Weg wieder. */
function fuelleNeueWege(titel: Title[], neue: ReadonlyMap<number, StreamLink[]>, handNein: ReadonlySet<string>, quellen: AdressQuellen): void {
  fuelleWegAdressen({ ...quellen, titles: new Map(titel.map((t) => [t.id, t])), nur: neue })
  for (const t of titel) {
    const wege = neue.get(t.id)
    if (wege) t.streams = t.streams.filter((s) => !wege.includes(s) || !wegVerneint(handNein, t.id, s.platform, s.url))
  }
}

/** Womit `fuelleWegAdressen` die leeren Adressen der neuen Wege füllt. */
export type AdressQuellen = Omit<Parameters<typeof fuelleWegAdressen>[0], 'titles' | 'nur'>

/**
 * Trägt das gemessene Deutsch an den neuen Wegen ein. Sie entstehen nach `schliesseSpaeteLuecken` und blieben „Sprache offen“, obwohl die
 * Erweiterung Deutsch gemessen hatte (Miraculous bei Disney+, 26.12.2026): `spracheOffenTrotzMeldung` stellte den Titel zurück.
 */
type Belege = (wege: ReadonlyMap<number, StreamLink[]>) => void
function belegeAusUrteil(releases: Release[]): Belege {
  const jaJeWeg = urteilJaJeWeg()
  const kanal = kanalAdressenOhneUrteil(ladeKanalWissen())
  /* Nur die neuen Wege: Die Objekte sind dieselben wie am Titel. */
  return (wege) => void urteilSchliesstSpaeteLuecken([...wege].map(([id, streams]) => ({ id, streams }) as Title), releases, jaJeWeg, kanal)
}

/**
 * Schreibt die Anbieter in die Titel-Dateien von `ausgabe` (nur die Prüfung nimmt einen anderen Ordner als `OUT`). TMDB nennt nur den Dienst: Die Wege kommen nach
 * `11-2-8` dazu und standen ohne Ziel da (26.12.2026: My Daemon, Miraculous). Mit `quellen` nehmen sie hier die Seite, die JustWatch für den Anime nennt.
 */
export function uebernehmeAnbieter(umzug: [number, number][], cartoons: Map<number, Title>, ausgabe: string, quellen?: AdressQuellen, belege?: Belege): number {
  const handNein = neinHandbelege(loadDubChecks())
  const ergaenzt = new Set<number>()
  for (const datei of ANIME_DATEIEN) {
    const titel = readJson<Title[]>(`${ausgabe}/${datei}`, [])
    const neue = new Map<number, StreamLink[]>()
    for (const [cartoonId, animeId] of umzug) {
      const cartoon = cartoons.get(cartoonId)
      const anime = titel.find((t) => t.id === animeId)
      if (!cartoon || !anime) continue
      const neu = fehlendeAnbieter(cartoon, anime, handNein)
      if (!neu.length) continue
      anime.streams = [...(anime.streams ?? []), ...neu]
      ergaenzt.add(animeId)
      neue.set(animeId, [...(neue.get(animeId) ?? []), ...neu])
    }
    if (quellen) fuelleNeueWege(titel, neue, handNein, quellen)
    belege?.(neue)
    if (neue.size) writeJson(`${ausgabe}/${datei}`, titel)
  }
  return ergaenzt.size
}

/**
 * **Cartoons, die auch als Anime geführt werden, aus `cartoons.json` nehmen** (Regel und Anlass: `lib/cartoon-zwilling.ts`).
 *
 * Läuft nach `ohne-synchro.json`, denn nur ein Zwilling, der tatsächlich ausgeliefert wird (Hauptbestand oder hinter dem Toggle), darf den
 * Cartoon ersetzen: Ein Vorfilter verschiebt, er löscht nicht. Die Kennung des Cartoons wandert nach `UMZUG_DATEI`; `ausgabe-kennung.ts`
 * macht daraus Einträge in `ak-umleitung.json`. Seine Anbieter gehen nicht verloren (Projektziel 4): `uebernehmeAnbieter`.
 *
 * Steht der Anime in der Titel-Quarantäne, fehlt er mit Grund: Sein Cartoon bleibt trotzdem weg. Sonst stünde das Werk für einen Bau unter der
 * alten Kennung da, und `check-cartoon-zwilling-bestand` sperrte den ganzen Datensatz (Lauf 51999236200).
 */
export function ordneCartoonsZuAnime(istTot: AdressQuellen['istTot'], releases: Release[]): void {
  const alle = readJson<Title[]>(`${OUT}/cartoons.json`, [])
  if (!alle.length) return
  const anime = [...readJson<Title[]>(`${OUT}/titles.json`, []), ...readJson<Title[]>(`${OUT}/ohne-synchro.json`, [])]
  const bisher = readJson<[number, number][]>(UMZUG_DATEI, [])
  const zurueck = new Set(ladeQuarantaene().map((e) => e.titleId))
  const wartet = new Set(bisher.filter(([, a]) => zurueck.has(a)).map(([c]) => c))
  const cartoons = alle.filter((c) => !wartet.has(c.id))
  const tmdbTitel = mitHandvorrang(readJson('data/tmdb-titles.json', {}))
  const { zwillinge, unsicher } = findeZwillinge(cartoons, anime, tmdbJeAnimeAus(tmdbTitel), new Map(bisher))
  for (const u of unsicher) {
    if (!(u.cartoonId in ZWILLING_AUSNAHMEN)) warn(`Cartoon ${u.cartoonId} hat Anime-Kandidaten ${u.kandidaten.join(', ')}, aber ${u.grund} — in ZWILLING_AUSNAHMEN begründen`)
  }
  const weg = new Set(zwillinge.map((z) => z.cartoonId))
  const mitBeleg = loadDubChecks().filter((b) => weg.has(b.anilistId))
  if (mitBeleg.length) warn(`Handbeleg(e) für umgezogene Cartoons ${[...new Set(mitBeleg.map((b) => b.anilistId))].join(', ')} — auf den Anime-Titel umhängen`)
  if (weg.size || cartoons.length < alle.length) writeJson(`${OUT}/cartoons.json`, cartoons.filter((c) => !weg.has(c.id)))
  const bekannt = new Set(bisher.map(([c]) => c))
  const neue = [...zwillinge.map((z): [number, number] => [z.cartoonId, z.zwilling]), ...umzuegeDoppelter(cartoons)]
  const umzug = [...bisher, ...neue.filter(([c]) => !bekannt.has(c))]
  if (umzug.length !== bisher.length) writeJson(UMZUG_DATEI, umzug)
  /* Die Anbieter kommen aus dem Cartoon (mit JustWatch-Adresse); ist er schon aus `cartoons.json`, aus dem rohen TMDB-Eintrag. */
  const rohAlle = readJson<Record<string, CartoonEintrag>>('data/cartoons.json', {})
  meldeOhneKandidat(cartoons, anime, rohAlle, [...zwillinge, ...unsicher].map((z) => z.cartoonId))
  const tot = umzuegeMitTotemCartoon(umzug, rohAlle)
  if (tot.length) warn(`Umzug: Cartoon mit toter TMDB-Kennung, seine Anbieter kommen nicht an den Anime-Titel: ${tot.map(([c, a]) => `${c}→${a}`).join(', ')}`)
  const roh = ohneTote(rohAlle)
  const jw = readJson<AdressQuellen['jw']>('data/justwatch-audio.json', {})
  const quellen = new Map<number, Title>(cartoonsAusRoh(roh, jw).map((t) => [t.id, t]))
  for (const c of cartoons) quellen.set(c.id, c)
  const mitAnbieter = uebernehmeAnbieter(umzug, quellen, OUT, { jw, tmdbMehrdeutig: ladeGeteilteFilme(tmdbTitel), istTot, handVerweise: handVerweisSchluessel() }, belegeAusUrteil(releases))
  if (weg.size) log(`${weg.size} Cartoons sind auch Anime und stehen dort: ${zwillinge.map((z) => `${z.cartoonId}→${z.zwilling}`).join(', ')}; ${mitAnbieter} Anime-Titel bekamen Anbieter des Cartoons dazu`)
}
