import { type IstTot } from '../lib/adresse-tot.ts'
import { readJson, log } from '../lib/util.ts'
import { type Title, type WatchLink } from '../../shared/types.ts'
import { todayIso } from '../../shared/time.ts'
import { stripAffiliate } from '../../shared/mappings-anbieter.ts'
import { loadDubChecks, neinHandbelege } from '../lib/dub-confirmed.ts'
import { setzeTelekomAnnahme, type JwAngebot } from '../lib/telekom-annahme.ts'
import { entfernteVerweise, ergaenzeWegeOhneWeg, type JwEintrag } from './11-2-2-wege-ohne-weg.ts'
import { crKatalogNeinAusDateien } from '../lib/cr-katalog-nein.ts'
import { kaufVerworfenZeile, mitStaffelTreffer, staffelOffenZeile, staffelPruefZeile, staffelSeitenZeile, staffelVerworfenZeile, type StaffelVerworfen } from './11-2-5-wege-nach-begrenzung.ts'
import { folgestaffelBilanz, folgestaffelZeile, mitFolgestaffelEintraegen, neueFolgestaffelIds, wegeZahlen } from './11-2-6-folgestaffel-eintraege.ts'
import { ergaenzeAboWege, handJaOhneAdresse, type JwAbo } from './11-2-3-abo-wege.ts'
import { ergaenzeJwWeitereWege } from './11-2-7-jw-weitere-wege.ts'
import { ergaenzeKaufWege, primeNeinTitel, type JwKauf } from './11-2-4-kauf-wege.ts'
import type { JwDateiAngebot, JwDateiTeil } from '../lib/jw-eintrag.ts'
import { jwBefund } from './11-2-10-jw-fremde-folgen.ts'

type Runde = {
  titles: Map<number, Title>
  tmdbMehrdeutig: Set<string>
  istTot: IstTot
}

/* Ein Nein-Handbeleg gilt für alle Runden, die Wege anlegen (Titel ohne Weg, Abo-Weg mit deutschem Ton, Prime-Kauf). */
function legeWegeAn({ titles, tmdbMehrdeutig, istTot }: Runde, basis: Record<string, JwEintrag>, spaeter: Record<string, JwEintrag>) {
  const handChecks = loadDubChecks()
  const handNein = neinHandbelege(handChecks)
  const jw = mitFolgestaffelEintraegen(basis, titles)
  const vorher = wegeZahlen(neueFolgestaffelIds(basis, jw), titles)
  const crNein = crKatalogNeinAusDateien()
  ergaenzeWegeOhneWeg({
    titles,
    jw,
    crNein,
    handNein,
    tmdbMehrdeutig,
    istTot,
    entfernt: entfernteVerweise(),
  })
  log(folgestaffelZeile('erste Runde', folgestaffelBilanz(vorher, titles)))

  ergaenzeAboWege({
    titles,
    jw: spaeter as Record<string, JwAbo>,
    crNein,
    handNein,
    handJa: handJaOhneAdresse(handChecks),
    tmdbMehrdeutig,
    istTot,
  })

  ergaenzeKaufWege({
    titles,
    jw: spaeter as Record<string, JwKauf>,
    handNein,
    primeNein: primeNeinTitel(),
    tmdbMehrdeutig,
    istTot,
    heute: todayIso(),
  })
}

type JwAnbieterAngebot = JwDateiTeil<JwDateiAngebot, 'anbieter', 'art' | 'url' | 'audio'>
type JwAngebote = Record<string, { angebote?: JwAnbieterAngebot[] }>
type JwAlle = Record<string, { angebote?: (JwAngebot & Partial<Pick<JwDateiAngebot, 'url'>>)[] }>
type DatenbankZaehler = { videoloadDirekt: number; youtubeDirekt: number; videoloadDeutsch: number; datenbankWege: number }

const kern = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, '')

export function ergaenzeWegeAusJustwatch({ titles, tmdbMehrdeutig, istTot }: Runde) {
  /* Die Staffelwahl gilt für jede Runde, die Angebote liest: sonst legten die Abo- und die Kaufrunde die serienweiten Angebote an, die die erste Runde verwirft (Black Clover Staffel 2). */
  const verworfen: StaffelVerworfen = { angebote: 0, titel: new Set(), kauf: 0 }
  const roh = jwBefund(titles)
  const basis = mitStaffelTreffer(roh, titles, verworfen)
  log(staffelVerworfenZeile('erste Runde', verworfen))
  log(kaufVerworfenZeile('erste Runde', verworfen))
  log(staffelOffenZeile('erste Runde', verworfen))
  log(staffelPruefZeile('erste Runde', verworfen))
  log(staffelSeitenZeile('erste Runde', verworfen))
  const spaeter = mitStaffelTreffer(roh, titles, undefined, true)
  legeWegeAn({ titles, tmdbMehrdeutig, istTot }, basis, spaeter)
  verlinkeBezugswege({ titles, tmdbMehrdeutig, istTot }, spaeter as JwAngebote)
  richteDatenbankWege(titles, spaeter as JwAlle)
}

function verlinkeBezugswege({ titles, tmdbMehrdeutig, istTot }: Runde, jw: JwAngebote) {
  /*
    **Ein Bezugsweg führt zum Anbieter, nicht zu einer Datenbank.**

    Die Pille „maxdome · 2 Angebote" öffnete `themoviedb.org/movie/347200-3/watch`
    statt `store.maxdome.de/mo45163184` (Daniel, 16.09.2026, mit drei Bildern:
    „stattdessen direkt zu maxdome leiten → generisch fixen"). Der Kommentar an
    der erzeugenden Stelle nennt den Grund und war bis heute richtig: „Einen Link
    je Anbieter liefert TMDB nicht, nur eine Übersichtsseite."

    **JustWatch liefert ihn** — dieselbe Datenbasis, eine Ebene tiefer:
    `data/justwatch-audio.json` führt je Angebot eine Adresse beim Anbieter
    selbst. Gemessen am 16.09.2026: 1.187 Bezugswege zeigen auf themoviedb.org
    (Apple TV 248, freenet 213, MagentaTV 168, Videoload 148, maxdome 97 …),
    verteilt auf 364 Titel. Von den zehn, die JustWatch schon kennt, ließen sich
    16 von 20 Wegen ersetzen.

    Ersetzt wird nur, was zum selben Anbieter gehört. **Überholt am 22.09.2026:**
    Bis dahin blieb die Übersichtsseite stehen, wo JustWatch schwieg. Seitdem fällt
    sie weg (Videoload über die MagentaTV-Kennung ausgenommen) — siehe den Block
    „Kein Weg auf eine Datenbank" weiter unten.
  */
  const jwDirekt = ersetzeTmdbAdressen({ titles, tmdbMehrdeutig, istTot }, jw)
  const jwNeu = ergaenzeJwWeitereWege({ titles: titles.values(), jw, tmdbMehrdeutig, istTot })
  const jwFilmDe = belegeFilmDeutsch(titles, tmdbMehrdeutig, jw)
  if (jwFilmDe) log(`${jwFilmDe} Film-Bezugswege mit deutschem Ton belegt (JustWatch je Angebot)`)
  if (jwNeu) log(`${jwNeu} Bezugswege aus JustWatch bei Titeln ergänzt, die schon Wege hatten`)
  if (jwDirekt)
    log(`${jwDirekt} Bezugswege zeigen jetzt direkt zum Anbieter statt auf die TMDB-Übersicht`)
}

function ersetzeTmdbAdressen({ titles, tmdbMehrdeutig, istTot }: Runde, jw: JwAngebote): number {
  let jwDirekt = 0
  for (const title of titles.values()) {
    const wege = title.watchLinks
    if (!wege?.length) continue
    if (tmdbMehrdeutig.has(String(title.id))) continue
    const angebote = jw[String(title.id)]?.angebote ?? []
    if (!angebote.length) continue
    for (const w of wege) {
      if (!/themoviedb.org/.test(w.url)) continue
      const treffer = angebote.find(
        (a) => a.url && (kern(a.anbieter).includes(kern(w.name)) || kern(w.name).includes(kern(a.anbieter))),
      )
      if (!treffer?.url || istTot(treffer.url)) continue
      w.url = stripAffiliate(treffer.url)
      delete w.ueberTmdb
      jwDirekt++
    }
  }
  return jwDirekt
}

function belegeFilmDeutsch(titles: Runde['titles'], tmdbMehrdeutig: Runde['tmdbMehrdeutig'], jw: JwAngebote): number {
  /*
    **Bei einem Film ist JustWatchs Tonspur eine Aussage über das Werk** (17.09.2026).

    Für Serien gilt sie nicht als Beleg, und das bleibt so: Sie hängt am Titel, unsere
    Frage hängt an der Folge (07.09.2026). Ein Film hat genau eine Einheit — damit
    entfällt der Grund. Daniel an „Your Name.": „maxdome hat nachweislich deutsche
    synchro", während die Pille „DE ?" trug, obwohl JustWatch für dieses Angebot
    `audio: de` meldet.

    Gewertet wird nur das Angebot **dieses** Anbieters, und nur das Ja: Ein Angebot
    ohne deutschen Ton kann eine Ausgabe unter mehreren sein, und ein fehlendes „de"
    bleibt Schweigen. Gemessen: 435 Bezugswege in 231 Filmen.
  */
  let jwFilmDe = 0
  for (const title of titles.values()) {
    if (title.format !== 'MOVIE') continue
    if (tmdbMehrdeutig.has(String(title.id))) continue
    const angebote = jw[String(title.id)]?.angebote ?? []
    if (!angebote.length) continue
    for (const w of title.watchLinks ?? []) {
      if (w.dubRanges?.length) continue
      const passend = angebote.filter(
        (a) => kern(a.anbieter).includes(kern(w.name)) || kern(w.name).includes(kern(a.anbieter)),
      )
      if (!passend.some((a) => (a.audio ?? []).includes('de'))) continue
      w.dubRanges = [{ from: 1, to: 1, dub: true }]
      jwFilmDe++
    }
  }
  return jwFilmDe
}

/**
 * **Kein Weg auf eine Datenbank — Videoload über die MagentaTV-Kennung, der Rest fällt weg.**
 *
 * Daniel am 22.09.2026 an „Ame & Yuki": „videoload linkt auf tmdb, das ist falsch, es muss
 * direkt zum anbieter linken." Das kehrt die Entscheidung vom 16.09.2026 um („wo JustWatch
 * schweigt, bleibt die Übersichtsseite stehen").
 *
 * Gemessen am selben Tag: 389 Pillen bei 202 Titeln zeigten auf themoviedb.org (Videoload 146,
 * YouTube 100, Google Play 97, …). JustWatch hatte alle 202 Titel geprüft und nannte **keinen**
 * dieser Anbieter dafür — Videoload führt es gar nicht, obwohl es den Dienst gibt.
 *
 * **Videoload und MagentaTV sind derselbe Telekom-Katalog mit derselben Gracenote-Kennung:**
 * `magenta.tv/film/ame-and-yuki-die-wolfskinder/GN_MV026220360000` ↔
 * `videoload.de/film/ame-and-yuki-die-wolfskinder/GN_MV026220360000`. So ließen sich 136 der
 * 146 Videoload-Pillen richten. Die Seite ist eine Browser-Anwendung und antwortet auch auf
 * erfundene Kennungen mit 200 — belegt hat es deshalb Daniel von Hand, 4 von 4 (Wolfskinder,
 * Der Junge und der Reiher, Cowboy Bebop: Der Film, Final Fantasy VII: Advent Children).
 * **Videoload gilt als deutsch** — dieselbe Regel wie bei Joyn. Daniel am 22.09.2026:
 * „videoload hat .de als domain, und es ist telekom deutschland, und ich hab katalog
 * durchstöbert, wir können annehmen das alle de sind, bis wir irgendwann ein gegenteil
 * beweisen." Ein Weg mit eigener Angabe (`dubRanges`) behält sie.
 *
 * **Was danach noch auf TMDB zeigt, bleibt — gekennzeichnet** (`ueberTmdb`, Pille „… (über TMDB)").
 * Die Angebote sind echt: TMDBs Liste ist JustWatchs Partner-Export und vollständiger als unsere
 * JustWatch-Abfrage; nur die Adresse gibt TMDBs API nicht heraus, und die Übersichtsseite sperrt
 * Claude per robots.txt (docs/wissen/quellen.md). Daniel am 22.09.2026: „anbieter info haben wir,
 * also das als ersten weg umsetzen … youtube im label lassen, aber in klammern (über tmdb)".
 * Zuerst die direkte Adresse, erst dann der gekennzeichnete Umweg.
 */
function richteDatenbankWege(titles: Runde['titles'], jwAlle: JwAlle) {
  const z: DatenbankZaehler = { videoloadDirekt: 0, youtubeDirekt: 0, videoloadDeutsch: 0, datenbankWege: 0 }
  /* YouTube-Kaufangebote aus `fetch-youtube-kauf.ts` — nur genaue Treffer („YouTube Movies", gleicher Titel). */
  const ytKaufListe = readJson<Record<string, { video?: string }>>('data/youtube-kauf.json', {})
  for (const title of titles.values()) {
    const wege = title.watchLinks
    if (!wege?.length) continue
    const angebote = jwAlle[String(title.id)]?.angebote ?? []
    for (const w of wege) {
      const ytVideo = ytKaufListe[String(title.id)]?.video
      if (richteYoutubeAufVideo(w, ytVideo)) z.youtubeDirekt++
      else if (richteVideoloadAufMagenta(w, wege, angebote)) z.videoloadDirekt++
    }
    /* Neben einem direkten Weg desselben Anbieters ist der TMDB-Weg doppelt (Videoload von Hand). */
    const direkt = new Set(wege.filter((w) => !/themoviedb\.org/.test(w.url)).map((w) => w.name))
    title.watchLinks = wege.filter((w) => !/themoviedb\.org/.test(w.url) || !direkt.has(w.name))
    for (const w of title.watchLinks) {
      if (!/themoviedb\.org/.test(w.url)) continue
      w.ueberTmdb = true
      z.datenbankWege++
    }
    z.videoloadDeutsch += setzeTelekomAnnahme(title, angebote)
  }
  logDatenbankWege(z)
}

function richteYoutubeAufVideo(w: WatchLink, ytVideo: string | undefined): boolean {
  if (w.name !== 'YouTube' || !ytVideo || !/themoviedb\.org/.test(w.url)) return false
  w.url = `https://www.youtube.com/watch?v=${ytVideo}`
  /* Ein Video von „YouTube Movies" ist Kauf oder Leihe (`zugangsart.ts`), auch wo TMDB „Abo" meldete. */
  w.zugang = 'kauf'
  delete w.ueberTmdb
  return true
}

function richteVideoloadAufMagenta(w: WatchLink, wege: WatchLink[], angebote: { url?: string }[]): boolean {
  if (w.name !== 'Videoload' || !/themoviedb\.org/.test(w.url)) return false
  /*
    Film: `magenta.tv/film/<slug>/GN_MV…`. Serie: `magenta.tv/serie/<slug>/staffel-1/GN_SEASON_…`
    — der Staffelteil geht mit (Evangelion von Hand belegt, 22.09.2026; Videoload schreibt
    selbst auf `staffel-01` um). Ohne ihn liefen die 7 Serien als „ohne Kennung" durch.
  */
  const magenta = [...wege.map((x) => x.url), ...angebote.map((a) => a.url ?? '')]
    .map((u) => /magenta\.tv\/((?:film|serie)\/[^/?#]+(?:\/staffel-\d+)?\/GN_[A-Z0-9_]+)/i.exec(u))
    .find(Boolean)
  if (!magenta) return false
  w.url = `https://www.videoload.de/${magenta[1]}`
  delete w.ueberTmdb
  return true
}

function logDatenbankWege({ videoloadDirekt, youtubeDirekt, videoloadDeutsch, datenbankWege }: DatenbankZaehler) {
  if (videoloadDirekt) log(`${videoloadDirekt} Videoload-Wege über die MagentaTV-Kennung direkt verlinkt`)
  if (youtubeDirekt) log(`${youtubeDirekt} YouTube-Wege direkt zum Kaufangebot verlinkt (data/youtube-kauf.json)`)
  if (videoloadDeutsch) log(`${videoloadDeutsch} Telekom-Wege (Videoload, MagentaTV) als „Deutsch angenommen“ gekennzeichnet`)
  if (datenbankWege) log(`${datenbankWege} Wege ohne direkte Anbieteradresse als „über TMDB" gekennzeichnet`)
}
