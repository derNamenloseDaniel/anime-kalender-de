import {
  deutscheFolgenNachDemEnde,
  beurteileNachFolgennummern,
  beurteileTeilblock,
  type CrDubData,
} from '../lib/crunchyroll-dub.ts'
import { beurteileJeBlock } from '../lib/crunchyroll-dub-je-block.ts'
import { beurteileBlockkettenOhneLuecke } from '../lib/cr-ja-deckung.ts'
import { log } from '../lib/util.ts'
import { type Title } from '../../shared/types.ts'
import { type KatalogEintrag } from '../lib/anilist.ts'
import { startetNachDerMessung, vorOmuStart } from '../lib/crunchyroll-vollstaendig.ts'
import { loadDubChecks, neinHandbelege } from '../lib/dub-confirmed.ts'
import { ordneGeschwisterBloeckeZu } from './09-4-2-1-geschwister.ts'
import { namensverzeichnis, nurFremdeBloecke } from '../lib/cr-fremde-serie.ts'

type CrSerie = CrDubData['serien'][number]
type SerienGruppe = { serie: CrSerie; titel: Map<number, Title> }
type SerienGruppen = Map<string, SerienGruppe>

/*
  **Was Crunchyroll je Folge weiß, gehört an den Verweis.**

  Daniel am 12.09.2026 an „Das Band der Unterwelt": Im Panel stand „8 von 24
  Folgen auf Deutsch", während Crunchyroll 19 führte. Die 8 kam von Disney+,
  wo ein Handbeleg Folgen 1–8 nennt — und die Regel im Panel lautet zu
  Recht: Sobald **ein** Verweis Bereiche belegt, entscheiden nur noch diese.
  Der Crunchyroll-Verweis trug keine.

  Gemessen am selben Tag: Von 625 Crunchyroll-Verweisen mit `dub: true`
  trugen **625 minus einen** keine Bereiche, obwohl `crunchyroll-dub.json`
  23.404 deutsche Folgen mit Nummern führt. Das Wissen lag im Haus und kam
  nie an — dieselbe Klasse wie „Eine Datei zu schreiben ist nicht dasselbe
  wie sie zu benutzen" (CLAUDE.md).

  **Streng, wie bei den Terminen.** Übernommen wird nur, wo nichts zu raten
  ist: genau ein Titel an dieser Adresse, genau ein Block mit deutschen
  Folgen, und dessen Folgenzahl passt zu unserer. Sonst entscheidet die
  Zuordnung über das Ergebnis, und eine falsche Bereichsangabe behauptet
  etwas über einzelne Folgen — schlimmer als gar keine.

  Ein Handbeleg wird nie überschrieben: Er ist gemessen, das hier ist
  abgeleitet.
*/
function ergaenzeBereicheAusDubBestand(crDub: CrDubData, nachUrl: Map<string, Title[]>) {
  let bereicheNeu = 0
  for (const serie of crDub.serien) {
    const unsere = nachUrl.get(serie.url) ?? []
    if (unsere.length !== 1) continue
    const title = unsere[0]!
    const stream = title.streams.find((s) => s.platform === 'crunchyroll' && s.url === serie.url)
    if (!stream || stream.dub !== true || stream.dubRanges?.length) continue
    const bloecke = (serie.staffeln ?? []).filter((st) => (st.deutscheFolgen ?? []).length)
    if (bloecke.length !== 1) continue
    const nummern = [
      ...new Set(
        (bloecke[0]!.deutscheFolgen ?? [])
          .map((f) => Number(f.nummer))
          .filter((n) => Number.isFinite(n) && n >= 1),
      ),
    ].sort((a, b) => a - b)
    if (!nummern.length) continue
    /* Mehr deutsche Folgen als der Titel hat, heißt: Der Block ist nicht seiner. */
    if (title.episodes && nummern[nummern.length - 1]! > title.episodes) continue
    /* Neu beginnende Nummern: Die laufende Nummer entscheidet (Captain Tsubasa, 17.09.2026). */
    if (deutscheFolgenNachDemEnde(bloecke, title.episodes)) continue
    const bereiche: { from: number; to: number; dub: boolean }[] = []
    for (const n of nummern) {
      const letzter = bereiche[bereiche.length - 1]
      if (letzter && n === letzter.to + 1) letzter.to = n
      else bereiche.push({ from: n, to: n, dub: true })
    }
    /* „Alle Folgen deutsch" sagt der Kasten ohnehin — ein Bereich über alles ist Ballast. */
    if (bereiche.length === 1 && bereiche[0]!.from === 1 && bereiche[0]!.to === (title.episodes ?? 0)) continue
    stream.dubRanges = bereiche
    bereicheNeu++
  }
  if (bereicheNeu) log(`${bereicheNeu} Crunchyroll-Verweise mit Folgenbereichen aus dem Dub-Bestand`)
}

/**
 * Zweite Runde: über die **Serienkennung** statt über die Adresse.
 *
 * Dieselbe Crunchyroll-Serie steht bei uns unter mehreren Schreibweisen —
 * `http://…/golden-kamuy`, `https://…/golden-kamuy` und
 * `…/series/GY8DWQN5Y/golden-kamuy` sind für die Zuordnung drei verschiedene
 * Töpfe, obwohl `seriesId` dreimal `GY8DWQN5Y` lautet. Unsere fünf
 * Golden-Kamuy-Staffeln verteilen sich genau so und kommen über die Adresse
 * nie zusammen.
 *
 * Erst zusammen ergeben sie die Summe, die `beurteileNachFolgennummern`
 * braucht: 12+12+12+13+13 = 62, und genau bis 62 zählt Crunchyroll dort
 * seine deutschen Folgen (Daniels Vorschlag vom 23.08.2026, die Zuordnung
 * episodenspezifisch statt über Blockgrößen zu machen).
 *
 * Diese Runde läuft **nach** der ersten und respektiert deren Ergebnis:
 * Was schon ein Urteil hat, wird nicht angefasst.
 */
function gruppiereNachSerienId(crDub: CrDubData, nachUrl: Map<string, Title[]>): SerienGruppen {
  const nachSerienId = new Map<string, SerienGruppe>()
  for (const serie of crDub.serien) {
    if (!serie.seriesId || serie.nichtVerfuegbar) continue
    const eintrag = nachSerienId.get(serie.seriesId) ?? { serie, titel: new Map<number, Title>() }
    // Der Eintrag mit den meisten Folgendaten gewinnt — je nach Abruf tragen Adressen verschieden viel.
    const bisher = (eintrag.serie.staffeln ?? []).reduce((n, s) => n + (s.deutscheFolgen?.length ?? 0), 0)
    const jetzt = (serie.staffeln ?? []).reduce((n, s) => n + (s.deutscheFolgen?.length ?? 0), 0)
    if (jetzt > bisher) eintrag.serie = serie
    // Ein Titel mit Untertitel-Start nach dem Abruf steht in dessen Blöcken nicht. Das Japan-Jahr nimmt ihn nicht aus der Gruppe: sonst rechnet die Kennung über weniger Einträge (Mashle).
    for (const t of nachUrl.get(serie.url) ?? []) if (!vorOmuStart(t, serie.geprueftAm)) eintrag.titel.set(t.id, t)
    nachSerienId.set(serie.seriesId, eintrag)
  }
  return nachSerienId
}

function urteileUeberNummern(nachSerienId: SerienGruppen, titles: Map<number, Title>) {
  let ueberNummern = 0
  for (const { serie, titel: gruppe } of nachSerienId.values()) {
    for (const urteil of beurteileNachFolgennummern(serie, [...gruppe.values()])) {
      const title = titles.get(urteil.titleId)
      const stream = title?.streams.find((s) => s.platform === 'crunchyroll')
      if (!stream || stream.dub !== undefined) continue
      stream.dub = urteil.dub
      ueberNummern++
    }
  }
  if (ueberNummern) log(`${ueberNummern} weitere über die durchgezählten Folgennummern belegt`)
}

/**
 * Dritte Runde: **je Titel der passende Block**, wo die Gesamtrechnung
 * scheitert.
 *
 * Die beiden Runden davor verlangen, dass unsere Einträge die Blöcke einer
 * Serie vollständig decken. Das ist bei `dub: false` richtig und bei
 * `dub: true` zu streng: Gemessen am 26.08.2026 lag für 60 Titel die
 * deutsche Fassung in den Daten und bekam trotzdem kein Urteil, weil
 * irgendein Nachbarblock nicht aufging — „One-Punch Man" an einem
 * Ein-Folgen-Block, „PSYCHO-PASS 2" an einer gleich langen Extended Edition,
 * „Durarara!!" an 24 gegen 25 Folgen.
 *
 * Diese Runde setzt ausschließlich `true` und nur bei Namensgleichheit.
 * 23 Titel bekommen dadurch ein Urteil, das die Daten längst hergaben.
 */
function urteileJeBlock(nachSerienId: SerienGruppen, titles: Map<number, Title>) {
  let jeBlock = 0
  for (const { serie, titel: gruppe } of nachSerienId.values()) {
    const offene = [...gruppe.values()].filter((t) =>
      t.streams.some((s) => s.platform === 'crunchyroll' && s.dub === undefined),
    )
    if (!offene.length) continue
    for (const urteil of beurteileJeBlock(serie, offene)) {
      const title = titles.get(urteil.titleId)
      const stream = title?.streams.find((s) => s.platform === 'crunchyroll')
      if (!stream || stream.dub !== undefined) continue
      stream.dub = urteil.dub
      jeBlock++
    }
  }
  if (jeBlock) log(`${jeBlock} weitere über den Blocknamen belegt`)
}

/*
  **Vierte Runde: ein Block deckt mehrere unserer Staffeln.**

  Crunchyroll bündelt, wo wir trennen: „Dr. STONE Season 3" führt 22
  deutsche Folgen, bei uns sind das „New World" (11) und „New World Cour 2"
  (11). Für `beurteileNachFolgennummern` ist das nichts, weil dort jeder
  Block bei 1 zu zählen beginnt; für `beurteileJeBlock` auch nicht, weil
  der Name nicht passt.

  `beurteileBlockketten` legt die Blöcke der Reihe nach auf unsere nach
  Jahr sortierten Einträge und verlangt, dass die Summen **exakt** aufgehen.
  Gemessen am 29.08.2026 an fünfzehn offenen TV-Verweisen.
*/
function urteileUeberBlockketten(nachSerienId: SerienGruppen, titles: Map<number, Title>) {
  let ketten = 0
  for (const { serie, titel: gruppe } of nachSerienId.values()) {
    const offene = [...gruppe.values()].filter((t) =>
      t.streams.some((s) => s.platform === 'crunchyroll' && s.dub === undefined),
    )
    if (!offene.length) continue
    /* Die Kette rechnet über **alle** Einträge der Adresse, nicht nur die offenen. */
    for (const urteil of beurteileBlockkettenOhneLuecke(serie, [...gruppe.values()])) {
      const title = titles.get(urteil.titleId)
      const stream = title?.streams.find((s) => s.platform === 'crunchyroll')
      if (!stream || stream.dub !== undefined) continue
      stream.dub = urteil.dub
      ketten++
    }
  }
  if (ketten) log(`${ketten} weitere über Blockketten belegt (ein Block deckt mehrere Staffeln)`)
}

/*
  **Fünfte Runde: ein Block, den ein Titel und sein zweiter Teil zusammen füllen.**

  Die Kette oben bricht ab, sobald **ein** Block der Adresse unvollständig deutsch ist —
  bei Sword Art Online ist das „Alicization" (25 Folgen, 24 deutsch), und deshalb blieb
  „War of Underworld – Teil 2" ohne Urteil, obwohl sein Block restlos deutsch ist.
  `beurteileTeilblock` sieht jeden Block für sich an und verlangt Blocknamen, Teil-Namen
  und exakte Summe zugleich; gemessen am 23.09.2026: acht Treffer, sieben davon
  Bestätigungen vorhandener Urteile, kein Widerspruch.
*/
function urteileUeberTeilbloecke(nachSerienId: SerienGruppen, titles: Map<number, Title>) {
  let teilbloecke = 0
  for (const { serie, titel: gruppe } of nachSerienId.values()) {
    const offene = [...gruppe.values()].filter((t) =>
      t.streams.some((s) => s.platform === 'crunchyroll' && s.dub === undefined),
    )
    if (!offene.length) continue
    /* Gerechnet wird über **alle** Einträge der Adresse — der erste Teil hat oft schon ein Urteil. */
    for (const urteil of beurteileTeilblock(serie, [...gruppe.values()])) {
      const title = titles.get(urteil.titleId)
      const stream = title?.streams.find((s) => s.platform === 'crunchyroll')
      if (!stream || stream.dub !== undefined) continue
      stream.dub = urteil.dub
      teilbloecke++
    }
  }
  if (teilbloecke) log(`${teilbloecke} weitere über Teilblöcke belegt (Titel plus zweiter Teil füllen einen Block)`)
}

/**
 * Titel, die in Japan nach der jüngsten Messung ihrer Adresse beginnen (`startetNachDerMessung`): Ihr Block steht in der Messung nicht.
 * Sie bleiben in der Gruppe der Kennung (die Rechnung über alle Einträge soll dieselbe bleiben, Mashle), bekommen aber kein Ja aus den Blöcken
 * (Issue 7221: MARRIAGETOXIN Staffel 2 bekam in der Runde über den Blocknamen das Ja von Staffel 1).
 */
function titelNachDerMessung(crDub: CrDubData, nachUrl: Map<string, Title[]>): Title[] {
  const stand = new Map<number, string>()
  const titel = new Map<number, Title>()
  for (const serie of crDub.serien) {
    for (const t of nachUrl.get(serie.url) ?? []) {
      titel.set(t.id, t)
      if ((serie.geprueftAm ?? '') > (stand.get(t.id) ?? '')) stand.set(t.id, serie.geprueftAm ?? '')
    }
  }
  return [...titel.values()].filter((t) => startetNachDerMessung(t, stand.get(t.id)))
}

/**
 * Titel, an deren Kennung jeder deutsche Block einem anderen Titel gehört (`nurFremdeBloecke`): Sie bekommen aus den Blöcken kein Ja.
 * „Steins;Gate“ hängt an der Serie `GYWE7W5GY`, die in Deutschland nur „Steins;Gate 0“ und eine OVA führt (23.12.2026).
 */
function titelNurFremdeBloecke(nachSerienId: SerienGruppen, titles: Map<number, Title>): Title[] {
  const namen = namensverzeichnis(titles.values())
  return [...nachSerienId.values()].flatMap(({ serie, titel }) => [...titel.values()].filter((t) => nurFremdeBloecke(serie.staffeln, t, namen)))
}

/** Merkt sich die Crunchyroll-Verweise ohne Urteil und gibt sie zurück, falls die Runden ihnen ein Ja gaben. */
function sperreJa(titel: Title[]): () => void {
  const vorher = titel.flatMap((t) => t.streams.filter((s) => s.platform === 'crunchyroll' && s.dub === undefined).map((s) => ({ s, kopie: { ...s } })))
  return () => {
    for (const { s, kopie } of vorher) {
      if (s.dub !== true) continue
      for (const k of Object.keys(s)) delete (s as unknown as Record<string, unknown>)[k]
      Object.assign(s, kopie)
    }
  }
}

export function ordneCrBloeckeZu({ crDub, nachUrl, titles, katalogEintraege }: {
  crDub: CrDubData
  nachUrl: Map<string, Title[]>
  titles: Map<number, Title>
  katalogEintraege: KatalogEintrag[]
}) {
  ergaenzeBereicheAusDubBestand(crDub, nachUrl)
  const nachSerienId = gruppiereNachSerienId(crDub, nachUrl)
  const nimmJaZurueck = sperreJa([...titelNachDerMessung(crDub, nachUrl), ...titelNurFremdeBloecke(nachSerienId, titles)])
  urteileUeberNummern(nachSerienId, titles)
  urteileJeBlock(nachSerienId, titles)
  urteileUeberBlockketten(nachSerienId, titles)
  urteileUeberTeilbloecke(nachSerienId, titles)
  ordneGeschwisterBloeckeZu({
    nachSerienId,
    titles,
    katalogEintraege,
    handNein: neinHandbelege(loadDubChecks()),
  })
  nimmJaZurueck()
}
