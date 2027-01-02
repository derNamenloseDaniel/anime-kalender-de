import type { Release, StreamLink, Title } from '../../shared/types.ts'
import { PLATFORMS } from '../../shared/types.ts'
import { hatKeineEigeneSeite } from '../../shared/kanal-anbieter.ts'
import { log } from '../lib/util.ts'
import type { DubCheck } from '../lib/dub-confirmed.ts'
import { fuehrePrimeGleicheGtiZusammen, type GtiBelegt } from '../lib/prime-gleiche-gti.ts'
import { urteilStammtVonDerSeite } from '../lib/selbe-seite.ts'
import { istKeineTitelseite } from './11-7-wege-aus-terminen.ts'

/** Was der Schritt mit den Wegen der Anbieter ohne eigene Webseite getan hat; jeder Weg landet in genau einem Zähler. */
export interface KanalUmhaengung {
  /** Weg entfernt, Anbieter steht als Kanal an der Prime-Seite. */
  umgehaengt: number
  /** Termine ohne Adresse dieser Wege, die jetzt Prime-Termine mit Kanal sind (Adresse der Prime-Seite). */
  termine: number
  /** Weg bleibt: Der Titel hat keine Prime-Seite mit Adresse, an die er sich hängen ließe. */
  ohneZiel: number
  /** Weg bleibt: Mehr als eine Prime-Seite, wir wüssten nicht an welche. */
  mehrdeutig: number
  /** Weg bleibt: Er trägt ein eigenes Urteil gegen Deutsch (`dub: false`), eine Quelle weicht ab. */
  abweichend: number
  /** Weg bleibt: Er hat eine eigene Adresse (andere Amazon-Seite), also ist er keine Pille ohne Ziel. */
  mitAdresse: number
}

/** Ein Prime-Weg, an dessen Seite sich ein Kanal hängen lässt: geschaltet und mit echter Titeladresse. */
const primeSeite = (s: StreamLink): boolean => s.platform === 'primevideo' && !s.entferntAm && Boolean(s.url) && !istKeineTitelseite(s.url)

/**
 * **Ein Anbieter ohne eigene Webseite (Aniverse) ist Kanal der Prime-Pille, keine eigene Pille** (Daniel, 20.12.2026, Gunslinger Girl
 * Il Teatrino 3231: „Aniverse hat keine eigene Webseite, es gibt es nur als Prime-Kanal“). Ein solcher Weg *ohne Adresse* wird entfernt,
 * sein Name kommt an `kanaele` der einzigen Prime-Seite des Titels. Die Seite trägt das Deutsch-Schild für alle ihre Zugänge (gleiche
 * Amazon-Seite); darum bleibt ein Weg mit `dub: false` stehen (eine Quelle weicht ab), ebenso einer mit eigener Adresse (andere Seite),
 * einer ohne Prime-Seite und einer bei mehreren Prime-Seiten. Jeder Weg wird gezählt, keiner fällt still weg.
 */
export function ohneEigeneSeiteWirdKanal(titles: Iterable<Title>, releases: Release[] = []): KanalUmhaengung {
  const termineJeTitel = new Map<number, Release[]>()
  for (const r of releases) if (hatKeineEigeneSeite(r.platform) && !r.platformUrl) termineJeTitel.set(r.titleId, [...(termineJeTitel.get(r.titleId) ?? []), r])
  const z: KanalUmhaengung = { umgehaengt: 0, termine: 0, ohneZiel: 0, mehrdeutig: 0, abweichend: 0, mitAdresse: 0 }
  for (const t of titles) {
    const kandidaten = (t.streams ?? []).filter((s) => hatKeineEigeneSeite(s.platform) && !s.entferntAm)
    if (!kandidaten.length) continue
    const seiten = t.streams.filter(primeSeite)
    for (const s of kandidaten) {
      if (s.url) z.mitAdresse++
      else if (s.dub === false) z.abweichend++
      else if (seiten.length === 0) z.ohneZiel++
      else if (seiten.length > 1) z.mehrdeutig++
      else {
        const name = PLATFORMS[s.platform].name
        const ziel = seiten[0]!
        if (!ziel.kanaele?.includes(name)) ziel.kanaele = [...(ziel.kanaele ?? []), name]
        t.streams.splice(t.streams.indexOf(s), 1)
        z.umgehaengt++
        for (const r of termineJeTitel.get(t.id) ?? []) {
          if (r.platform !== s.platform) continue
          r.platform = 'primevideo'
          r.kanal = name
          r.platformUrl = ziel.url
          z.termine++
        }
      }
    }
  }
  return z
}

/** Die Protokollzeile des Schritts; leer, wenn es nichts zu melden gibt. */
export function kanalUmhaengungZeile(z: KanalUmhaengung): string {
  const bleiben = z.ohneZiel + z.mehrdeutig + z.abweichend + z.mitAdresse
  if (!z.umgehaengt && !bleiben) return ''
  return `${z.umgehaengt} Wege ohne eigene Webseite (Aniverse) als Kanal an die Prime-Seite gehängt (${z.termine} Termine dazu); ${bleiben} bleiben (${z.ohneZiel} ohne Prime-Seite, ${z.mehrdeutig} bei mehreren Prime-Seiten, ${z.abweichend} mit eigenem Nein, ${z.mitAdresse} mit eigener Adresse)`
}

/**
 * Die Prime-Seiten eines Titels im Abschluss: erst gleiche gti zusammenführen, dann die Kanäle anhängen — erst danach ist „die eine
 * Prime-Seite“ eindeutig. Ein Aufruf für beide, damit `schliesseWegeAb` (Funktionsgrenze) nicht wächst.
 */
export function fuehrePrimeSeitenZusammen(titles: Iterable<Title>, releases: Release[], gtiBelegt: GtiBelegt, belege: readonly DubCheck[] = []): void {
  const liste = [...titles]
  fuehrePrimeGleicheGtiZusammen(liste, gtiBelegt, urteilStammtVonDerSeite(belege))
  haengeWegeOhneEigeneSeiteAnPrime(liste, releases)
}

/** Bau-Schritt: hängt um und schreibt die Zeile ins Protokoll. */
export function haengeWegeOhneEigeneSeiteAnPrime(titles: Iterable<Title>, releases: Release[]): KanalUmhaengung {
  const z = ohneEigeneSeiteWirdKanal(titles, releases)
  const zeile = kanalUmhaengungZeile(z)
  if (zeile) log(zeile)
  return z
}
