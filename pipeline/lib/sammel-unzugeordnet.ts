import type { Release } from '../../shared/types.ts'
import { terminDerMeldung, type Verluste, type Vorschlag } from './meldungen.ts'
import { anbieterDesSammelartikels, sammelAnbieter, sammelVerwurf, type SammelEintrag, type SammelVerwurf } from './sammelartikel.ts'
import { istBeigabe, mitZusatz } from './sammel-zeile.ts'
import { spracheDerMeldung } from './sprachbefund.ts'
import { log } from './util.ts'
import { writeJsonStand } from './stand-halten.ts'
import { todayIso } from '../../shared/time.ts'
import { ausserhalbVonHand, ohneAusserhalb, type Ausserhalb } from './ausserhalb-umfang.ts'

/**
 * **Was ein Sammelartikel meldet und der Bau keinem Titel zuordnen konnte** (04.10.2026): „Tokyo Revengers: War of the
 * Three Titan Arc" („Ab sofort", deutsch, Disney+) fand keinen Titel im Bestand und wurde still verworfen — der Start
 * fehlte im Kalender, bis Daniel ihn meldete. Diese Liste macht das Verworfene sichtbar (`data/proposals/nicht-zugeordnet.json`):
 * Titel, Artikel, Tag, Anbieter. Nur Meldungen mit deutschem Ton und Tag; alles andere ist kein verpasster Termin.
 */
export interface NichtZugeordnet {
  titel: string
  artikel: string
  tag: string
  anbieter: string[]
  quelle: string
  /** Gesetzt bei Verlusten der Claude-Lesung (`anime2you-uebernahme.ts`): warum kein Termin entstand. */
  grund?: string
  /** `tag` ist nur der Meldetag („ab sofort“), kein genannter Starttag. */
  tagGeschaetzt?: true
}

/** Deutsche Meldungen mit Tag, die keiner der neuen Termine nennt — vor der Frage, ob ein Handeintrag sie schon belegt. */
function ohneNeuenTermin(sammelVorschlaege: Vorschlag[], neueReleases: Release[]): Vorschlag[] {
  const behandelt = new Set(neueReleases.map((r) => r.herkunft ?? ''))
  return sammelVorschlaege
    .filter((v) => v.dub === 'zugesagt' && (v.dates ?? []).some((d) => d.iso))
    .filter((v) => ![...behandelt].some((h) => h.includes(v.articleTitle)))
}

const eintrag = (v: Vorschlag): NichtZugeordnet => {
  const tag = v.dates!.find((d) => d.iso)!
  return {
    titel: v.articleTitle.replace(/^»|«.*$/g, ''),
    artikel: v.articleUrl,
    tag: tag.iso!,
    anbieter: v.platforms ?? [],
    quelle: 'Sammelartikel',
    ...(tag.geschaetzt ? { tagGeschaetzt: true as const } : {}),
  }
}

/**
 * Einzelartikel zu Streaming mit Tag und deutschem Ton, aus denen `releasesAus` kein Release machte (kein Titel, Teil unklar, kein Anbieter):
 * dieselbe Liste wie die der Sammelartikel. Fernsehwiederholungen, Disc und Kino zählen nicht (`category`), sie sind kein Streaming-Termin.
 * Ein gelesener Sammelartikel (`sammel` gefüllt) zählt nicht als Einzelartikel: seine Zeilen stehen einzeln auf der Liste (Disney+ „Acht Anime-Neuzugänge“).
 */
export function einzelOhneRelease(verluste: Verluste, sammelVorschlaege: Vorschlag[]): NichtZugeordnet[] {
  return [...verluste.ohneTitel, ...verluste.mehrdeutig, ...verluste.ohneTeil, ...verluste.ohneAnbieter]
    .filter((v) => !sammelVorschlaege.includes(v) && !v.sammel?.length && v.category === 'streaming' && spracheDerMeldung(v) === 'ja')
    .map((v) => ({ titel: /»([^«]+)«/.exec(v.articleTitle)?.[1] ?? v.articleTitle, artikel: v.articleUrl, tag: terminDerMeldung(v)!, anbieter: v.platforms ?? [], quelle: 'Einzelartikel' }))
}

const teilOffen = (e: SammelEintrag, grund: SammelVerwurf | undefined): boolean => grund === 'Staffel unklar' || (!grund && istBeigabe(e.zusatz))

/**
 * **Sammelzeilen mit deutschem Ton und Starttag, die `sammelVerwurf` wegen unklarer Staffel wegwirft** (One Punch Man „Staffel 1 und 2“, Disney+,
 * Anime2You 1075866, 25.11.2026: weder auf der Liste noch eine Warnung, der Disney+-Start fehlte unbemerkt). Kein Release wird erfunden, keine
 * Staffel geraten: die Zeile steht mit Grund auf der Liste, damit sie jemand von Hand zuordnet. Zeilen ohne deutschen Ton fehlen hier wie bisher.
 * Auch „X + OVA“ steht hier: Den Termin bekommt nur das Werk X, welcher Titel die OVA ist, sagt die Zeile nicht.
 */
export function staffelUnklarVerworfen(proposals: Vorschlag[]): NichtZugeordnet[] {
  return proposals.flatMap((p) =>
    (p.sammel ?? [])
      .filter((e) => e.deutsch && teilOffen(e, sammelVerwurf(e, anbieterDesSammelartikels(p))))
      .map((e) => ({
        titel: istBeigabe(e.zusatz) ? mitZusatz(e.titel, e.zusatz) : e.titel,
        artikel: p.articleUrl,
        tag: e.datum!,
        anbieter: sammelAnbieter(e, anbieterDesSammelartikels(p)),
        quelle: 'Sammelartikel',
        grund: `Staffel unklar: „${e.zusatz}“ — keine Staffel geraten, kein Release`,
      })),
  )
}

/** Die Liste für den Bau, dazu eine Zählzeile im Bau-Protokoll (auch bei 0): ein stiller Verwurf fiele sonst nicht auf. */
export function staffelUnklarMelden(proposals: Vorschlag[]): NichtZugeordnet[] {
  const liste = staffelUnklarVerworfen(proposals)
  log(`${liste.length} Sammelzeilen mit deutschem Ton wegen unklarer Staffel kein Termin — auf nicht-zugeordnet.json${liste.length ? `: ${liste.map((e) => `${e.titel} (${e.anbieter.join('/') || 'ohne Anbieter'}, ${e.tag})`).join(' | ')}` : ''}`)
  return liste
}

/** `abgedeckt`: Meldungen, deren Titel beim Anbieter schon ein Termin belegt (`releasesAus`) — sie sind zugeordnet, nur nicht neu. */
export function unzugeordnet(sammelVorschlaege: Vorschlag[], neueReleases: Release[], abgedeckt: Vorschlag[] = []): NichtZugeordnet[] {
  return ohneNeuenTermin(sammelVorschlaege, neueReleases)
    .filter((v) => !abgedeckt.includes(v))
    .map(eintrag)
}

/** Schreibt die Liste neben die übrigen Vorschläge und nennt sie im Log. */
export function schreibeUnzugeordnet(sammelVorschlaege: Vorschlag[], neueReleases: Release[], abgedeckt: Vorschlag[], verluste?: Verluste, weitere: NichtZugeordnet[] = [], ausschluss: Ausserhalb[] = ausserhalbVonHand()): void {
  const { bleibt: liste, raus } = ohneAusserhalb([...unzugeordnet(sammelVorschlaege, neueReleases, abgedeckt), ...(verluste ? einzelOhneRelease(verluste, sammelVorschlaege) : []), ...weitere], ausschluss)
  const ausgenommen = ohneNeuenTermin(sammelVorschlaege, neueReleases).filter((v) => abgedeckt.includes(v)).map(eintrag)
  if (ausgenommen.length) log(`${ausgenommen.length} Sammelartikel-Meldungen belegt schon ein Termin des Titels beim Anbieter — nicht in der Liste: ${ausgenommen.map((e) => `${e.titel} (${e.anbieter.join('/')})`).join(' | ')}`)
  if (raus.length) log(`${raus.length} Meldungen mit deutschem Ton gehören zu Titeln außerhalb des Umfangs (data/ausserhalb-umfang.yaml) — nicht in der Liste: ${[...new Set(raus.map((e) => e.titel))].join(' | ')}`)
  writeJsonStand('data/proposals/nicht-zugeordnet.json', { stand: todayIso(), eintraege: liste }, 'stand', true)
  if (liste.length) log(`${liste.length} Sammelartikel-Meldungen mit deutschem Ton keinem Titel zugeordnet (data/proposals/nicht-zugeordnet.json)`)
}
