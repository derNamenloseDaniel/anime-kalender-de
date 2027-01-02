/**
 * Die Staffelnummer der Meldung gibt es in unserer Zählung der Reihe nicht: Wo gehört die Seite hin?
 * (Aufrufer: `fetch-pruefungen.ts`.)
 */
import { amazonTitelAdresse } from './amazon-adresse.js'
import { ordneUeberAnbieterstaffeln, vorhandenerBeleg, type ReiheMeldung, type ReiheUrteil } from './anbieterstaffeln-reihe.ts'
import type { DubCheck } from './dub-confirmed.ts'
import type { meldungsArchiv } from './meldungen-nachlesen.ts'
import { bekannteNetflixStaffeln } from './netflix-staffeln-bekannt.ts'
import { KEIN_GTI_URTEIL, titelUeberGti } from './prime-gti-titel.ts'
import type { ListenTitel, Pruefung } from './pruefungen-hilfen.ts'
import { eigenerSchnitt } from './pruefungen-je-staffel.ts'
import { hauptStaffeln, type Reiheneintrag } from './staffel-nummern.ts'
import { ordneUeberZeichen, type ZeichenUrteil } from './staffel-zeichen.ts'
import { leseAnbieterStaffeln } from './staffelsumme-gruppe.ts'
import { log } from './util.ts'
import { leseVerweiseVonHand } from './verweise-von-hand.ts'
import { wegAusMeldung } from './weg-aus-meldung.ts'
import { schluesselAdresse } from './zuordnung.ts'

export type OhneNummer =
  /** Genau ein Titel nimmt die Staffel auf. */
  | { art: 'titel'; ids: number[] }
  /** Die Staffelliste aus allen Meldungen der Adresse geht in der Reihe auf (`anbieterstaffeln-reihe.ts`). */
  | { art: 'reihe'; ids: number[]; urteil: ReiheUrteil }
  /** Die Liste sagt nur, was am Titel schon steht. */
  | { art: 'schon' }
  /** Netflix' eigene Aufteilung verteilt weiter unten. */
  | { art: 'netflix' }
  | { art: 'offen'; grund: string; zuTun: string }

interface Gruppe {
  p: Pruefung
  gruppe: Pruefung[]
  ids: number[]
  staffelNr: number
  reihe: Reiheneintrag[]
  liste: ListenTitel[]
  archiv: ReturnType<typeof meldungsArchiv>
}

let handwege: ReturnType<typeof leseVerweiseVonHand> | undefined

/** Die übrigen Zeichen für den Titel (`staffel-zeichen.ts`), wo die Staffelliste nicht aufgeht; ohne das Archiv keins. */
async function ueberZeichen({ p, gruppe, ids, staffelNr, reihe, liste, archiv }: Gruppe, seite: { kennung: string; ausWegen: number[] }, belege: DubCheck[]): Promise<ZeichenUrteil | null> {
  const alle = (await archiv(p.plattform, p.url)) as unknown as ReiheMeldung[] | null
  if (!alle) return null
  handwege ??= leseVerweiseVonHand()
  return ordneUeberZeichen({ gruppe, alle: [...alle, ...gruppe], plattform: p.plattform, url: p.url, ...seite, staffelNr, ids, reihe, liste, belege, handwege })
}

/** Nur Prime und Disney+ mit Titeladresse (eine Suchadresse schriebe je Staffel einen eigenen Weg); die Reihe beginnt beim Auftragstitel. */
async function ueberReihe({ p, gruppe, ids, staffelNr, reihe, liste, archiv }: Gruppe): Promise<ReiheUrteil | null> {
  if (!['primevideo', 'disneyplus'].includes(p.plattform) || /\/s\?/.test(p.url)) return null
  const haupt = hauptStaffeln(reihe)
  if (!haupt.length || !ids.includes(haupt[0]!.id)) return null
  const alle = await archiv(p.plattform, p.url)
  if (!alle) return null
  const kette = haupt.map((m) => {
    const t = liste.find((x) => x.id === m.id)
    return { id: m.id, folgen: t?.episodes, schnitt: t && eigenerSchnitt(t) }
  })
  const urteil = ordneUeberAnbieterstaffeln({ gruppe, alle: alle as unknown as Pruefung[], kette, staffelNr })
  if (!urteil) return null
  const folgetitel = !ids.includes(urteil.id)
  /* Mehrere Staffeln eines Folgetitels stünden an mehreren Seiten: ein Knopf je Staffel. */
  return folgetitel && urteil.teile > 1 ? null : { ...urteil, eigeneSeite: folgetitel }
}

export async function ordneOhneNummer({ p, gruppe, ids, staffelNr, reihe, liste, archiv, nachUrl, gtiLage, anbieterStruktur, belege }: Gruppe & {
  belege: DubCheck[]
  nachUrl: ReadonlyMap<string, number[]>
  gtiLage: Parameters<typeof titelUeberGti>[1]
  anbieterStruktur: Record<string, unknown>
}): Promise<OhneNummer> {
  /*
    **Die Seite der Staffel kennt den Titel, auch wenn die Zählung ihn nicht kennt.**

    Unsere Staffelnamen ergeben nicht immer eine Nummer: „KonoSuba 2" trägt die Zwei,
    „KonoSuba: God's Blessing on This Wonderful World! 2" aber erst am Ende eines
    langen Namens, und `staffelNummern()` findet sie dort nicht. Die Meldung lag
    deshalb seit dem 19.09.2026 im Briefkasten, obwohl der Weg zur Staffel-2-Seite
    von Hand eingetragen war. Steht `seiten_kennung` als Verweis an genau einem
    Titel, ist die Frage beantwortet (20.09.2026).
  */
  const kennung = String(p.seiten_kennung ?? '').trim()
  const ausSeite = /^[A-Z0-9]{10,26}$/.test(kennung)
    ? (nachUrl.get(schluesselAdresse(amazonTitelAdresse(kennung))) ?? [])
    : []
  const seitenGti = ausSeite.length || !kennung ? KEIN_GTI_URTEIL : titelUeberGti({ url: amazonTitelAdresse(kennung), deutsch: false }, gtiLage)
  const eindeutig = seitenGti.art === 'titel' ? [seitenGti.id] : [...new Set(ausSeite)]
  /*
    **Kennt die Adresse Netflix' eigene Staffelaufteilung, verteilt die weiter unten**
    (22.09.2026). Haikyu!! TO THE TOP ist bei Netflix „Staffel 4" (E1–13, E14–25, OVA
    E26–27); unsere Titel heißen „To the Top" ohne Zahl, `staffelNummern()` findet keine 4,
    und 25 Meldungen blieben liegen — obwohl `anbieter-staffeln.json` die Aufteilung kennt
    und `ordneMeldungZu()` genau damit am 10.09.2026 richtig zugeordnet hatte.
  */
  const bekannt = bekannteNetflixStaffeln(p.url, anbieterStruktur)
  if (eindeutig.length === 1) {
    log(`Staffel ${staffelNr} von ${p.url}: Seite ${kennung} gehört zu ${eindeutig[0]}`)
    return { art: 'titel', ids: eindeutig }
  }
  /* Ein Cartoon hat eigene Staffeln, seine Reihe sind andere Serien (Die Louds und die Casagrandes): Nennt die Meldung die Staffelliste mit, gilt die. */
  const mitgemeldet = p.plattform === 'netflix' && ids.length === 1 && ids[0]! < 0 && leseAnbieterStaffeln(gruppe)?.some((st) => st.seq === staffelNr)
  if (mitgemeldet || bekannt.some((st) => st.seq === staffelNr)) {
    log(`Staffel ${staffelNr} von ${p.url}: über Netflix' Staffelaufteilung verteilt`)
    return { art: 'netflix' }
  }
  const urteil = await ueberReihe({ p, gruppe, ids, staffelNr, reihe, liste, archiv })
  if (urteil) {
    const url = wegAusMeldung(urteil.eigeneSeite ? p : { ...p, seiten_kennung: null })
    const stand = vorhandenerBeleg(belege, { id: urteil.id, plattform: p.plattform, url, bereiche: urteil.bereiche, folgetitel: Boolean(urteil.eigeneSeite) })
    if (stand === 'schon') {
      log(`Staffel ${staffelNr} von ${p.url}: steht schon am Titel ${urteil.id}`)
      return { art: 'schon' }
    }
    if (stand === 'offen') return { art: 'offen', grund: `Staffel ${staffelNr}: Die Staffelliste des Anbieters widerspräche dem Beleg am Titel ${urteil.id}`, zuTun: `Beleg am Titel ${urteil.id} prüfen` }
    log(`Staffel ${staffelNr} von ${p.url}: laut Staffelliste des Anbieters in Titel ${urteil.id}`)
    return { art: 'reihe', ids: [urteil.id], urteil }
  }
  const zeichen = await ueberZeichen({ p, gruppe, ids, staffelNr, reihe, liste, archiv }, { kennung, ausWegen: ausSeite }, belege)
  if (zeichen?.art === 'offen') return { ...zeichen, grund: `Staffel ${staffelNr}: ${zeichen.grund}` }
  if (zeichen) {
    log(`Staffel ${staffelNr} von ${p.url}: ${zeichen.art === 'schon' ? 'steht schon an' : 'gehört zu'} ${zeichen.ids.join(', ')}`)
    return zeichen.art === 'schon' ? { art: 'schon' } : zeichen
  }
  return { art: 'offen', grund: `Staffel ${staffelNr} in der Reihe nicht zu bestimmen`, zuTun: `Seite ${kennung || p.url} als Verweis an den Titel von Staffel ${staffelNr} eintragen` }
}
