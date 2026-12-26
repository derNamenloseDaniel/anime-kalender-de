import type { Title } from '../../shared/types.ts'
import { ankuendigungFrisch } from '../../shared/ankuendigung.ts'
import { todayIso } from '../../shared/time.ts'
import { meldungenFuerBau } from '../lib/deutsch-termin-offen.ts'
import { ladeKatalogEintraege } from '../lib/katalog-eingefroren.ts'
import type { GespeicherterVorschlag } from '../lib/anime2you-bestand.ts'
import { anbieterDerMeldung, cartoonPasstZumTermin, leereVerluste, releasesAus, terminDerMeldung, type Verluste, type Vorschlag } from '../lib/meldungen.ts'
import { nurUntertitelGilt, nurUntertitelMeldungen, type NurUntertitel } from '../lib/nur-untertitel-gemeldet.ts'
import { vorschlaegeAusAllenSammelartikeln } from '../lib/sammelartikel.ts'
import { spracheDerMeldung } from '../lib/sprachbefund.ts'
import { spracheOffenGenug } from '../lib/termin-sprache-offen.ts'
import { log, readJson } from '../lib/util.ts'
import { ANISEARCH_ID_BASIS } from './anisearch-titel.ts'
import { OUT } from './grundlagen.ts'
import { legeKatalogTitelAn } from './katalog-titel.ts'
import { ohneSynchroVonHand } from './ohne-beleg.ts'

/** Haupt- und Schalterbestand des letzten Baus: Namen und Reihen stehen dort schon fest. */
export interface ZuletztGebaut {
  haupt: Title[]
  hinter: Title[]
}

export const zuletztGebaut = (): ZuletztGebaut => ({
  haupt: readJson<Title[]>(`${OUT}/titles.json`, []),
  hinter: readJson<Title[]>(`${OUT}/ohne-synchro.json`, []),
})

/** Eine Meldung mit Tag, aus der kein Titel geholt wurde, mit dem Grund fürs Protokoll. */
export interface NichtGeholt {
  v: Vorschlag
  grund: string
}

const GRUND: Partial<Record<keyof Verluste, string>> = {
  ohneTitel: 'kein Titel dieses Namens und Jahres',
  mehrdeutig: 'Name mehrdeutig',
  ohneTeil: 'Staffel oder Teil unklar',
}

/**
 * Die Titel, die eine Meldung mit festem Tag und offener Sprache nennt. `haupt` und `hinter` sind die zuletzt gebauten Titel (Namen und Reihen stehen
 * dort schon fest); der Hauptbestand geht vor. Ein Titel dahinter zählt nur, wenn sein Jahr zum Termin passt (Dreamland, Film von 2018, ist nicht die
 * Serie von 2026). Auch ein Treffer im Hauptbestand zählt: Ein gestern geholter Titel steht heute dort und fiele sonst beim zweiten Bau wieder heraus.
 */
export function gemeldeteTitel(meldungen: Vorschlag[], haupt: Title[], hinter: Title[], heute: string, nurUt: NurUntertitel = new Map()): { ids: Set<number>; nicht: NichtGeholt[] } {
  const ids = new Set<number>()
  const nicht: NichtGeholt[] = []
  for (const v of meldungen) {
    const tag = terminDerMeldung(v)
    if (!tag || !spracheOffenGenug(v) || !ankuendigungFrisch(tag, heute)) continue
    if (nurUntertitelGilt(nurUt, { text: v.articleTitle, anbieter: anbieterDerMeldung(v)!, am: v.publishedAt, sprache: spracheDerMeldung(v) })) {
      nicht.push({ v, grund: 'andere Meldung: nur Untertitel' })
      continue
    }
    const verluste = leereVerluste()
    const [treffer] = [...releasesAus([v], haupt, [], heute), ...releasesAus([v], [...haupt, ...hinter.filter((t) => cartoonPasstZumTermin(t, tag))], [], heute, [], [], [], verluste)]
    if (treffer) ids.add(treffer.titleId)
    const grund = treffer ? undefined : (Object.keys(GRUND) as (keyof Verluste)[]).find((k) => verluste[k].length)
    if (grund) nicht.push({ v, grund: GRUND[grund]! })
  }
  return { ids, nicht }
}

/**
 * **Ein Titel ohne Synchro-Beleg kommt mit seinem gemeldeten Starttag in den Bestand** (GROTESQQQUE, 178972: gemeldet am 10.12.2026 für den 24.12. bei
 * Netflix, im Kalender erst am 25.12., weil Phase 08 nur Titel des Bestands kennt und er nur im Katalog lag). Der Termin entsteht in Phase 08 mit
 * `sprache: 'offen'`; hier kommt nur der Titel dazu. 60 Tage nach dem Start ohne Beleg holt ihn niemand mehr (`ankuendigungFrisch`). Ein Handurteil
 * „keine Synchro“ schließt aus. **Muss vor `ergaenzeAnisearchTitel` laufen**, sonst bekommt die aniSearch-Seite eine zweite Zeile.
 */
export function holeGemeldeteAusKatalog(titles: Map<number, Title>, jpStart: Map<number, string>, jpStartAnzeige: Map<number, string>, zuletzt: ZuletztGebaut, heute: string = todayIso()): number[] {
  const roh = meldungenFuerBau()
  const lesungen = readJson<{ vorschlaege?: GespeicherterVorschlag[] }>('data/proposals/anime2you-extraktion.json', {}).vorschlaege ?? []
  const { ids, nicht } = gemeldeteTitel([...roh, ...vorschlaegeAusAllenSammelartikeln(roh)], zuletzt.haupt, zuletzt.hinter, heute, nurUntertitelMeldungen(roh, lesungen))
  const handNein = ohneSynchroVonHand()
  /* aniSearch-Zeilen und Cartoons stehen nie im Katalog, sie legt ein späterer Schritt an. */
  const fehlen = [...ids].filter((id) => !titles.has(id) && id > 0 && id < ANISEARCH_ID_BASIS)
  const katalog = fehlen.length ? new Map(ladeKatalogEintraege().map((e) => [e.id, e])) : new Map()
  const geholt: number[] = []
  const ausgelassen: number[] = []
  for (const id of fehlen) {
    const e = katalog.get(id)
    if (!e || handNein.has(id)) {
      ausgelassen.push(id)
      continue
    }
    legeKatalogTitelAn({ titles, jpStart, jpStartAnzeige }, e)
    geholt.push(id)
  }
  log(`Starttag gemeldet, Sprache offen: ${geholt.length} Titel aus dem Katalog geholt (${geholt.join(', ')}), ${ausgelassen.length} ausgelassen (Handurteil oder nicht im Katalog: ${ausgelassen.join(', ')})`)
  log(`Starttag gemeldet, Sprache offen, nicht geholt: ${nicht.length}${nicht.length ? `: ${nicht.map(({ v, grund }) => `${v.articleTitle} (${terminDerMeldung(v)}, ${v.platforms?.join('/')}: ${grund})`).join(' | ')}` : ''}`)
  return geholt
}
