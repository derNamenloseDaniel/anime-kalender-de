/**
 * Fällige Prime-Termine auf der Prüfliste der Erweiterung (23.12.2026): Prime sperrt Abrufe, nachsehen kann nur ein Browser. Sie stehen oben
 * (`faellig` = Termintag) mit direkter Titelseite und dem Grund. Ohne Titelseite kein Eintrag (die Zahl nennt der Aufrufer).
 *
 * **Auch ohne „≈“** (DRAMAtical Murder, 23.12.2026: zwei Tage als deutsch geführt, nie an der Seite gemessen, auf keiner Liste): Jeder gestartete Prime-Termin,
 * dessen Ton seit dem Start niemand gemessen hat und zu dem es auch vorher kein Ja gibt; mit „≈“ auch bei altem Ja, denn nur eine Messung seit dem Start
 * bestätigt ihn (`pipeline/lib/faellig-bestaetigung.ts`). Eine Meldung seit dem Termintag nimmt ihn herunter, gleich wie sie ausfällt.
 *
 * **Nur gemeldet** (`Release.gemeldet`, `shared/anbieter-stand.ts`): auch mit altem Ja, denn das sagt nichts über Kanal und Seite. Geöffnet
 * wird die Seite, die der Artikel verlinkt (`meldungSeite`), sonst die am Termin. Ist die des Artikels tot, kommt die am Termin dran (`seiteZuPruefen`).
 *
 * **Verdachtsfälle ohne Stream:** `tools/verdacht.mjs` nennt Titel, die trotz Beleg noch einmal drankommen. Die Liste kannte sie nur mit Prime-Weg am
 * Titel; ein Titel, der nur einen Termin mit Seite hat, fiel heraus.
 */
import { faelligeTermine } from '../pipeline/lib/faellige-termine.ts'
import { addDays } from '../shared/time.ts'
import { sagtEtwasZumTon } from './pruefliste-termin-ohne-weg.mjs'

/** So weit zurück kommt ein nie gemessener Prime-Start auf die Liste. */
export const UNGEMESSEN_TAGE = 120
const KEIN_STREAM = new Set(['disc', 'kino', 'tv'])

/** Dieselbe Kennung wie `extension/prime-stand-ziele.js`: ASIN, GTI oder JustWatchs `?gti=`. */
export const primeKennung = (url) =>
  /\/(?:dp|detail)\/([A-Z0-9]{10,32}|amzn1\.dv\.gti\.[a-z0-9-]+)/i.exec(url)?.[1] ?? /[?&]gti=(amzn1\.dv\.gti\.[a-z0-9-]+)/i.exec(url)?.[1]

/** Sagt der Beleg, dass seine Seite nichts zeigt? `staffelseiteGesperrt` gilt nur dieser Seite, und nur nach ihr wird hier gefragt. */
const istTotGemeldet = (b) => b.available === false || b.staffelseiteGesperrt === true

/**
 * Welche Seite eines Termins ist zu prüfen? Die des Artikels; ist sie als tot gemeldet und die am Termin eine andere, noch nicht tote, dann diese
 * (Hanasaku Iroha, 25.12.2026: Der Link im Artikel führt auf eine Fehlerseite, das sagt nichts über den Anbieter).
 */
export function seiteZuPruefen(r, belege) {
  const artikel = r?.meldungSeite && primeKennung(r.meldungSeite)
  const eigene = r?.platformUrl && primeKennung(r.platformUrl)
  const tot = (kennung) => belege.some((b) => istTotGemeldet(b) && b.anilistId === r.titleId && b.platform === r.platform && b.url && primeKennung(b.url) === kennung)
  if (artikel && eigene && eigene !== artikel && tot(artikel) && !tot(eigene)) return r.platformUrl
  return r?.meldungSeite ?? r?.platformUrl
}

/** Die Belege ohne die toten Artikelseiten, zu denen die eigene Seite noch zu prüfen ist: Sie beantworten den Termin nicht. */
export function ohneToteArtikelseiten(belege, releases) {
  const tot = new Set(releases.filter((r) => r.meldungSeite && seiteZuPruefen(r, belege) !== r.meldungSeite).map((r) => `${r.titleId}|${primeKennung(r.meldungSeite)}`))
  return tot.size ? belege.filter((b) => !(istTotGemeldet(b) && b.url && tot.has(`${b.anilistId}|${primeKennung(b.url)}`))) : belege
}

/** Die Messtage der Prime-Seiten je Titel aus den Handbelegen, dazu ob je ein Ja darunter war. */
function messungenJeTitel(belege) {
  const jeTitel = new Map()
  for (const b of belege) {
    if (b.platform !== 'primevideo' || !sagtEtwasZumTon(b)) continue
    const m = jeTitel.get(b.anilistId) ?? { zuletzt: '', ja: false }
    const am = String(b.checkedAt ?? '')
    if (am > m.zuletzt) m.zuletzt = am
    m.ja ||= b.dub === true || b.kanalMessung === 'ja'
    jeTitel.set(b.anilistId, m)
  }
  return jeTitel
}

/** Trägt der Komplettstart noch „≈“? Wochenfolgen führt `faelligeTermine` einzeln. */
const geschaetzt = (r) => Boolean(r.schedule.estimated) && r.releaseType !== 'weekly'

/** Gestartete Prime-Termine, deren Ton zu messen ist (vorher nie mit Ja, oder noch „≈“), als Ereignisse; `ungemessen` ohne jedes Ja. */
function ungemesseneStarts(releases, messungen, heute) {
  const ab = addDays(heute, -UNGEMESSEN_TAGE)
  return releases
    .filter((r) => {
      const start = r.schedule?.firstEpisodeDate ?? ''
      if (KEIN_STREAM.has(r.releaseType) || r.widerlegt || r.sprache === 'omu') return false
      return start >= ab && start <= heute && (Boolean(r.gemeldet) || geschaetzt(r) || !messungen.get(r.titleId)?.ja)
    })
    .map((r) => ({
      releaseSlug: r.slug,
      titleId: r.titleId,
      name: r.name,
      platform: r.platform,
      date: r.schedule.firstEpisodeDate,
      episodeCount: r.schedule.episodeCount,
      ungemessen: !messungen.get(r.titleId)?.ja,
    }))
}

/** Die Verdachtsfälle, deren Prime-Seite nur am Termin steht (`verdacht`: Titel → Felder des Auftrags) und noch nicht auf der Liste ist. */
function verdachtOhneStream(liste, releases, verdacht) {
  const neu = {}
  for (const r of releases) {
    const felder = r.platform === 'primevideo' ? verdacht.get(r.titleId) : undefined
    const kennung = felder && r.platformUrl && primeKennung(r.platformUrl)
    if (!kennung || liste[kennung] || neu[kennung]) continue
    neu[kennung] = {
      ...felder,
      titel: r.name,
      url: r.platformUrl,
      eintraege: [{ id: r.titleId, name: r.name, folgen: r.schedule?.episodeCount ?? null, offen: true }],
    }
  }
  return neu
}

function grundVon(e, r) {
  if (r?.gemeldet) return `Seit ${deutsch(e.date)} nur laut ${r.gemeldet}: ${r.kanal ? `${r.kanal} führt den Titel` : 'Titel'} mit deutschem Ton da? Bitte melden`
  if (e.ungemessen) return `Seit ${deutsch(e.date)} als deutsch gemeldet, Ton nie an der Seite geprüft. Bitte melden`
  const folge = e.episode === undefined ? '' : `Folge ${e.episode} `
  return `Fällig seit ${deutsch(e.date)}: ${folge}${e.sprache ? 'mit deutschem Ton?' : 'mit deutschem Ton da? Bitte melden'}`
}

const deutsch = (iso) => `${iso.slice(8)}.${iso.slice(5, 7)}.`

/** Die fälligen und nie gemessenen Prime-Termine, deren Ton seit dem Termintag niemand gemessen hat: jüngste zuerst, je Termin einer. */
function offeneStarts(events, releases, heute, belege) {
  const messungen = messungenJeTitel(ohneToteArtikelseiten(belege, releases))
  const gesehen = new Set()
  return [...faelligeTermine(events, heute), ...ungemesseneStarts(releases, messungen, heute)]
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((e) => {
      if (e.platform !== 'primevideo' || gesehen.has(e.releaseSlug)) return false
      if ((messungen.get(e.titleId)?.zuletzt ?? '') >= e.date) return false
      return Boolean(gesehen.add(e.releaseSlug))
    })
}

/** Je Titel der jüngste Termintag, der auf eine Messung wartet; `beleg-datum-vorruecken.ts` rückt damit das Datum einer gleichen Meldung vor. */
export function primeFaelligSeit(events, releases, heute, belege = []) {
  const seit = new Map()
  for (const e of offeneStarts(events, releases, heute, belege)) if (!seit.has(e.titleId)) seit.set(e.titleId, e.date)
  return seit
}

/**
 * Setzt die fälligen Prime-Termine an den Anfang der Liste (jüngste zuerst); ein vorhandener Eintrag derselben Adresse behält seine Daten und
 * bekommt den Grund. `belege`: die Handbelege; was seit dem Termintag gemessen ist, kommt nicht wieder. Liefert die neue Liste und die Zahl der Termine
 * ohne Titelseite.
 */
export function mitFaelligen(offen, events, releases, heute, belege = [], verdacht = new Map()) {
  const jeSlug = new Map(releases.map((r) => [r.slug, r]))
  const vorn = {}
  let ohneSeite = 0
  for (const e of offeneStarts(events, releases, heute, belege)) {
    const r = jeSlug.get(e.releaseSlug)
    const url = seiteZuPruefen(r, belege)
    const kennung = url && primeKennung(url)
    if (!kennung) {
      ohneSeite++
      continue
    }
    if (vorn[kennung]) continue
    const grund = grundVon(e, r)
    const da = offen[kennung]
    /* Die Wache zählt ab `antwortAb`, sonst ab `faellig`: Ein älterer Verdachtstag am Eintrag zählte Meldungen, die diesen Termin nicht beantworten. */
    const antwortAb = da?.antwortAb && da.antwortAb < e.date ? { antwortAb: e.date } : {}
    vorn[kennung] = da
      ? { ...da, ...(url === r?.meldungSeite ? { url } : {}), erneut: grund, faellig: e.date, ...antwortAb }
      : { titel: e.name, url, erneut: grund, faellig: e.date, eintraege: [{ id: e.titleId, name: e.name, folgen: e.episodeCount ?? null, offen: true }] }
  }
  const liste = { ...vorn, ...Object.fromEntries(Object.entries(offen).filter(([k]) => !vorn[k])) }
  return { liste: { ...verdachtOhneStream(liste, releases, verdacht), ...liste }, ohneSeite }
}
