/**
 * Die Staffelnummer der Meldung gibt es in unserer Zählung der Reihe nicht: Wo gehört die Seite hin?
 * (Aufrufer: `fetch-pruefungen.ts`.)
 */
import { amazonTitelAdresse } from './amazon-adresse.js'
import { bekannteNetflixStaffeln } from './netflix-staffeln-bekannt.ts'
import { KEIN_GTI_URTEIL, titelUeberGti } from './prime-gti-titel.ts'
import type { Pruefung } from './pruefungen-hilfen.ts'
import { log } from './util.ts'
import { schluesselAdresse } from './zuordnung.ts'

export type OhneNummer =
  /** Genau ein Titel nimmt die Staffel auf. */
  | { art: 'titel'; ids: number[] }
  /** Netflix' eigene Aufteilung verteilt weiter unten. */
  | { art: 'netflix' }
  | { art: 'offen'; grund: string; zuTun: string }

export function ordneOhneNummer({ p, staffelNr, nachUrl, gtiLage, anbieterStruktur }: {
  p: Pruefung
  staffelNr: number
  nachUrl: ReadonlyMap<string, number[]>
  gtiLage: Parameters<typeof titelUeberGti>[1]
  anbieterStruktur: Record<string, unknown>
}): OhneNummer {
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
  if (bekannt.some((st) => st.seq === staffelNr)) {
    log(`Staffel ${staffelNr} von ${p.url}: über Netflix' Staffelaufteilung verteilt`)
    return { art: 'netflix' }
  }
  return { art: 'offen', grund: `Staffel ${staffelNr} in der Reihe nicht zu bestimmen`, zuTun: `Seite ${kennung || p.url} als Verweis an den Titel von Staffel ${staffelNr} eintragen` }
}
