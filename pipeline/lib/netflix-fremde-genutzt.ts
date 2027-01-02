/**
 * Fremde Netflix-Meldungen, die in Staffelliste oder Handbeleg weiterleben (13.12.2026, Anlass Tougen Anki 177474: die Adresse
 * 81969861 stand in `data/netflix-fremde-meldungen.json`, und trotzdem trugen `data/anbieter-staffeln.json` und ein Netflix-Handbeleg
 * in `data/dub-confirmed.yaml` Messwerte unter ihr).
 *
 * Gemeint ist die Adresse (`url` eines Eintrags der Sperrliste): Staffelliste (Schlüssel = Adresse) und Handbeleg (Netflix-Adresse)
 * tragen keine Staffelkennung und keine gti, an der sich die fremde Zeile einzeln erkennen ließe. Das Ergebnis ist deshalb eine
 * Prüfaufgabe, kein Beweis: jede genannte Adresse ist gegen die richtige Adresse (`richtig`) zu messen. Bekannte Altfälle stehen mit
 * Grund in `BEKANNT` (Obergrenze: darf nur sinken), neue Fälle meldet `check-netflix-fremde-genutzt-bestand.ts`.
 */
import { existsSync, readFileSync } from 'node:fs'
import yaml from 'js-yaml'
import { ladeFremdeMeldungen } from './netflix-fremde-meldung.ts'
import { ROOT } from './util.ts'

export type Beleg = { anilistId: number; url?: string | null }

/** Eine Adresse der Sperrliste, die in der Staffelliste oder in Handbelegen vorkommt. */
export type GenutzteFremde = { adresse: string; richtig: string; staffelliste: boolean; belege: number[] }

/** Die Ziffern der Netflix-Titeladresse (auch mit Sprachteil `/de/`), sonst null. */
export function netflixAdresse(url: string | null | undefined): string | null {
  return /netflix\.com\/(?:[^/]+\/)?title\/(\d+)/.exec(url ?? '')?.[1] ?? null
}

/** Nennt ein Eintrag nur Staffelnummern, die es auf der Seite nicht gibt, kann keine davon in Staffelliste oder Beleg stecken. */
const nurFremdeStaffeln = (e: { kennungen?: string[]; gti?: string[]; staffeln?: number[] }): boolean => Boolean(e.staffeln?.length) && !e.kennungen?.length && !e.gti?.length

/** Die Sperrlisten-Adressen, die `staffelAdressen` (Schlüssel der Staffelliste) oder `belege` (Handbelege) nutzen; je Adresse eine Zeile, nach Adresse sortiert. */
export function findeGenutzteFremde(
  fremde: { url: string; richtig: string; kennungen?: string[]; gti?: string[]; staffeln?: number[] }[],
  staffelAdressen: Iterable<string>,
  belege: Beleg[],
): GenutzteFremde[] {
  const inStaffeln = new Set(staffelAdressen)
  const belegeJe = new Map<string, Set<number>>()
  for (const b of belege) {
    const a = netflixAdresse(b.url)
    if (a) belegeJe.set(a, (belegeJe.get(a) ?? new Set()).add(b.anilistId))
  }
  const funde = new Map<string, GenutzteFremde>()
  for (const e of fremde) {
    const adresse = netflixAdresse(e.url)
    if (!adresse || nurFremdeStaffeln(e)) continue
    const staffelliste = inStaffeln.has(adresse)
    const ids = [...(belegeJe.get(adresse) ?? [])].sort((x, y) => x - y)
    if (staffelliste || ids.length) funde.set(adresse, { adresse, richtig: e.richtig, staffelliste, belege: ids })
  }
  return [...funde.values()].sort((x, y) => (x.adresse < y.adresse ? -1 : x.adresse > y.adresse ? 1 : 0))
}

/** Liest die drei Dateien unter `wurzel` (Kulisse oder Repo); eine fehlende Datei zählt als leer. */
export function ladeGenutzteFremde(wurzel: string = ROOT): GenutzteFremde[] {
  const lies = (pfad: string): string | null => (existsSync(`${wurzel}/${pfad}`) ? readFileSync(`${wurzel}/${pfad}`, 'utf8') : null)
  const staffeln = lies('data/anbieter-staffeln.json')
  const belegText = lies('data/dub-confirmed.yaml')
  return findeGenutzteFremde(
    ladeFremdeMeldungen(wurzel),
    staffeln ? Object.keys(JSON.parse(staffeln) as Record<string, unknown>) : [],
    belegText ? ((yaml.load(belegText) as Beleg[] | null) ?? []) : [],
  )
}

/**
 * Bekannte Altfälle (Stand 13.12.2026, gezählt am Stand der Sammelzug-Basis): Adresse, die die Sperrliste nennt und die Staffelliste oder
 * Handbeleg trotzdem nutzen. Nicht bereinigt, weil Staffelliste und Belege keine Kennung tragen: ob die fremde Zeile einfloss, ist je
 * Adresse erst an einer Messung zu belegen. Die Liste darf nur sinken (Test); ein Eintrag ohne Fund fällt als Warnung auf.
 */
export const BEKANNT: Record<string, string> = {
  '70171947': 'Handbeleg eines Cartoons; am 02.01.2027 an den Folgentiteln geprüft: „Folgen 1–10“ waren Archer und sind entfernt, 40–52 sind eigene.',
  '81091393': 'Staffelliste und Belege mehrerer Titel; die Sperrliste nennt nur eine Staffelkennung und gti. Ob die Staffelzahlen sie einschließen, ist ungemessen.',
  '81183924': 'Staffelliste und Cartoon-Beleg; gti-Liste der Sperrliste gegen die Staffelzahlen ungemessen.',
  '81227574': 'Staffelliste und Cartoon-Beleg; Staffelzahlen gegen die fremde Meldung ungemessen.',
  '81259476': 'Staffelliste und Cartoon-Beleg; Staffelzahlen gegen die fremde Meldung ungemessen.',
  '81279322': 'Staffelliste und Cartoon-Beleg; am 02.01.2027 an den Folgentiteln geprüft: zwei Belege waren CoComelon und sind entfernt.',
  '81499847': 'Die Staffelliste 13 + 12 ist die von Made in Abyss, am 02.01.2027 an den Folgentiteln geprüft; die Belege daraus sind entfernt.',
  '81788312': 'Staffelliste und Belege; Staffelzahlen gegen die fremde Meldung ungemessen.',
  '81969861': 'Tougen Anki (177474): Staffelliste und Beleg vom 28.09.; Entfernung steht in PR 6739 (offen). Eintrag nach dessen Merge streichen.',
}

/** Zerlegt die Funde in neue (nicht in `bekannt`) und bekannte Adressen ohne Fund (zum Streichen). */
export function teileFunde(funde: GenutzteFremde[], bekannt: Record<string, string> = BEKANNT, eigene: Record<string, EigeneSeite> = EIGENE): { neu: GenutzteFremde[]; veraltet: string[] } {
  const gefunden = new Set(funde.map((f) => f.adresse))
  return { neu: funde.filter((f) => !(f.adresse in bekannt)).filter((f) => !nurDerBesitzer(f, eigene[f.adresse])), veraltet: Object.keys(bekannt).filter((a) => !gefunden.has(a)) }
}

/** Der Titel, dem die Seite nachweislich gehört, und woran das gemessen ist. */
export type EigeneSeite = { titel: number; grund: string }

/**
 * Seiten, auf die zwar fremde Zeilen geraten sind (die Sperrliste nimmt sie an ihrer Kennung heraus), deren Messwerte aber dem Besitzer
 * gehören: an Folgentiteln und Folgenzahl gemessen (02.01.2027, Anlass Louds: Der Zuordner ordnete Staffel 3 richtig zu, der Bau stand).
 * Frei ist nur der Besitzer; ein Beleg eines anderen Titels an der Adresse bleibt ein Fund.
 */
export const EIGENE: Record<string, EigeneSeite> = {
  '81186971': {
    titel: -68073,
    grund: 'JustWatch nennt die Seite für „Willkommen bei den Louds“. Staffel 3 dort: 26 Folgen mit 48 Teilen, unsere Staffel 3 hat 48; 27 von 28 wiedergefundenen Folgentiteln stammen aus ihr. Die Barbie-Folgen stehen nur unter 81184735.',
  },
}

/** Nutzt nur der Besitzer der Seite die Adresse, ist sie kein Fund. */
const nurDerBesitzer = (f: GenutzteFremde, seite: EigeneSeite | undefined): boolean => seite !== undefined && f.belege.every((id) => id === seite.titel)
