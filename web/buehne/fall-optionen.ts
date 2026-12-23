import type { Fall } from './faelle-bau.ts'

/** Alle Felder, aus denen das Panel die Tonspur einer Zeile liest (`streamStatus`, `streamWegStatus`, `streamNurOmu`). */
export const TONSPUR_FELDER = ['dub', 'dubRanges', 'dubQuelle', 'dubStand', 'dubHintOnly', 'dubAbgeleitet'] as const

/** Die Dateien eines Falls, die Titel samt Stream- und Kaufwegen tragen. */
const TITEL_DATEIEN = ['titles-core.json', 'titles.json']

/** Überschreibt Felder eines Falls; `tonspur: 'ohne-beleg'` löscht jeden Sprachbeleg an allen Wegen. */
export interface FallOptionen {
  tonspur?: 'ohne-beleg'
  /** Das Panel öffnet mit dem Umschalter auf „Disc“ (wie über einen Disc-Termin); die Daten bleiben gleich. */
  start?: 'disc'
  /** Das Panel öffnet einen anderen Titel derselben Reihe (ak-Kennung, im Bestand des Ausgangsfalls); die Daten bleiben gleich. */
  titel?: number
}

/** Die Disc-Fälle des Mockups `disc-bereich` (27.10.2026): gleiche Daten, Panel startet auf „Disc“. */
const DISC_FAELLE: Record<string, { von: string; name: string; optionen: FallOptionen }> = Object.fromEntries(
  [
    ['sakamoto-days', 'Sakamoto Days'],
    ['dan-da-dan', 'Dan Da Dan'],
    ['trigun-stampede', 'Trigun Stampede'],
    ['chihiro', 'Chihiros Reise ins Zauberland'],
    ['86', '86'],
    ['fernsehtag-detektiv-conan', 'Detektiv Conan'],
    ['one-piece', 'One Piece'],
    ['last-boss-queen', 'The Most Heretical Last Boss Queen'],
    ['bocchi-the-rock', 'Bocchi the Rock!'],
    ['banana-fish', 'Banana Fish'],
  ].map(([von, name]) => [`${von}-disc`, { von, name: `${name} – Panel auf „Disc“`, optionen: { start: 'disc' } }]),
)

/** Wahr für einen abgeleiteten Fall mit `start: 'disc'` — der Ausschnitt `detailpanel` übergibt dann `discZuerst`. */
export function startAufDisc(fallKennung: string | undefined, vorlage = OPTIONS_FAELLE): boolean {
  return vorlage[fallKennung ?? '']?.optionen.start === 'disc'
}

/** Abgeleitete Fälle: Kennung → Ausgangsfall, Anzeigename und Optionen. */
export const OPTIONS_FAELLE: Record<string, { von: string; name: string; optionen: FallOptionen }> = {
  ...DISC_FAELLE,
  '86-ohne-beleg': { von: '86', name: '86 – alle Zeilen ohne Sprachbeleg', optionen: { tonspur: 'ohne-beleg' } },
  /* Gleiche Daten, andere Ausgangslage: das Mockup öffnet die Datenbank hier mit einem Jahresfilter (`suchadressen`). */
  'hajime-no-ippo-jahr': { von: 'hajime-no-ippo', name: 'Hajime no Ippo – Suche mit Jahresfilter', optionen: {} },
  'tokyo-revengers-jahr': { von: 'tokyo-revengers', name: 'Tokyo Revengers – Suche mit Jahresfilter', optionen: {} },
  /* Mit „Staffeln zusammenfassen“ (Adresse `staffeln=1`) zählt der Suchhinweis Karten statt Titel. */
  'attack-on-titan-zusammen': { von: 'attack-on-titan', name: 'Attack on Titan – Staffeln zusammengefasst', optionen: {} },
  'hajime-no-ippo-zusammen': { von: 'hajime-no-ippo', name: 'Hajime no Ippo – Staffeln zusammengefasst', optionen: {} },
  /* Große Reihen (20.11.2026, Mockup `reihe-uebersicht` seit 21.11.2026 gelöscht): je Fall ein anderer geöffneter Titel; die Kennungen sind ak (Stand 20.11.2026). */
  'pokemon-film': { von: 'pokemon-horizonte', name: 'Pokémon: Der Film – Kyurem gegen den Ritter der Redlichkeit', optionen: { titel: 5726 } },
  'pokemon-concierge': { von: 'pokemon-horizonte', name: 'Die Pokémon-Concierge', optionen: { titel: 14945 } },
  'pokemon-sammeltitel': { von: 'pokemon-horizonte', name: 'Pokémon (Staffel 1–5)', optionen: { titel: 483 } },
  /* Ein Reiter weit rechts in der Pokémon-Hauptserie (Mockup `staffel-abschnitt`, F157). */
  'pokemon-reisen': { von: 'pokemon-horizonte', name: 'Pokémon Reisen (Staffel 23–25)', optionen: { titel: 10852 } },
  /* Katalogtitel mit Start ohne belegte Fassung (Mockup `ankuendigung-katalogtitel`, 06.12.2026): ak 26491 = AniList 220622, Netflix ab 25.06.2027; der Nachtrag der Daten steht in `tools/buehne-fall-nachtragen-jojo.ts`. */
  'jojo-sbr-4-6': { von: 'fernsehtag-jojo', name: 'Steel Ball Run 4th–6th Stage (nur im Katalog, Netflix ab 25.06.2027)', optionen: { titel: 26491 } },
  /* Reiter eines noch nicht erschienenen Teils (Mockup `probe-reiter-kuenftig`): das Panel öffnet Steel Ball Run Phase 1, Reiter 8 ist Teil 4–6 (erscheint 2027). */
  'jojo-reiter': { von: 'fernsehtag-jojo', name: 'JoJo – Steel Ball Run Phase 1 (Reiter 8 noch nicht erschienen)', optionen: { titel: 17588 } },
  'detektiv-conan-film': { von: 'fernsehtag-detektiv-conan', name: 'Detektiv Conan: Der Magier des letzten Jahrhunderts', optionen: { titel: 690 } },
  /* Film-Reiter (Mockup `film-reiter`, 20.12.2026): eine Reihe mit genau zwei Filmen. */
  /* Art eines Titels (Mockup `titelart`, Issue 7914): je Art ein Titel mit langem Namen; die Kennungen sind ak (Stand 23.12.2026). */
  'irregular-serie': { von: 'irregular', name: 'The Irregular at Magic High School (Serie)', optionen: { titel: 7025 } },
  'conan-special': { von: 'fernsehtag-detektiv-conan', name: 'Detektiv Conan: Episode One (Special)', optionen: { titel: 8566 } },
  'slime-ova': { von: 'fernsehtag-slime', name: 'Slime OAD (OVA mit fünf Folgen)', optionen: { titel: 10220 } },
  'conan-kurzserie': { von: 'fernsehtag-detektiv-conan', name: 'Detektiv Conan: The Culprit Hanzawa (Kurzserie)', optionen: { titel: 13488 } },
  'slime-ona-eine-folge': { von: 'fernsehtag-slime', name: 'Slime: Diablos Tagebuch (ONA mit einer Folge)', optionen: { titel: 18326 } },
  'slime-zwei-filme': { von: 'fernsehtag-slime', name: 'Slime: Der Film – Feuerrote Bande (Reihe mit zwei Filmen)', optionen: { titel: 13439 } },
}

type Weg = Record<string, unknown>

function ohneTonspur(weg: Weg): Weg {
  return Object.fromEntries(Object.entries(weg).filter(([feld]) => !(TONSPUR_FELDER as readonly string[]).includes(feld)))
}

function titelOhneTonspur(titel: Record<string, unknown>): Record<string, unknown> {
  const neu = { ...titel }
  for (const liste of ['streams', 'watchLinks']) {
    if (Array.isArray(neu[liste])) neu[liste] = (neu[liste] as Weg[]).map(ohneTonspur)
  }
  return neu
}

/** Eine Kopie des Falls mit den Optionen; der Ausgangsfall bleibt unverändert. */
export function mitOptionen(fall: Fall, optionen: FallOptionen, name: string): Fall {
  const kopie: Fall = { ...fall, name }
  if (optionen.titel !== undefined) kopie.titleId = optionen.titel
  if (optionen.tonspur === 'ohne-beleg') {
    for (const datei of TITEL_DATEIEN) {
      if (Array.isArray(fall[datei])) kopie[datei] = (fall[datei] as Record<string, unknown>[]).map(titelOhneTonspur)
    }
  }
  return kopie
}

/** Ergänzt `faelle` um die abgeleiteten Fälle aus `OPTIONS_FAELLE`. */
export function ergaenzeOptionsFaelle(faelle: Record<string, Fall>, vorlage = OPTIONS_FAELLE): void {
  for (const [kennung, spec] of Object.entries(vorlage)) {
    const von = faelle[spec.von]
    if (von) faelle[kennung] = mitOptionen(von, spec.optionen, spec.name)
  }
}
