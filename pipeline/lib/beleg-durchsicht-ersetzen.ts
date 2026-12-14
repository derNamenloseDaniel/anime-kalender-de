/**
 * Eine neue Durchsicht (Browser-Meldung) mit derselben Adresse und demselben Bereich wie ein vorhandener Beleg
 * ersetzt diesen, statt einen zweiten anzulegen (N-379, Bestandsbau 13.12.2026, Lauf 49157057511: Undead Unluck,
 * Disney+, Folgen 1–25 standen zweimal; die Notiz der neuen Messung nannte andere Tonspuren, `belegSchluessel`
 * hielt sie deshalb für einen anderen Beleg, und `check-sonderfolgen` zählte zwei statt einen).
 *
 * Schlüssel „gleich“: Kennung, Plattform, Adresse und die Spannen von `dubRanges` (von–bis). Belege ohne Adresse
 * oder ohne Spannen haben keinen Schlüssel und werden nie ersetzt. Die neuere Messung gewinnt (`checkedAt`, bei
 * Gleichstand die später gemeldete); eine ältere Meldung wird verworfen, nicht angehängt. Von Hand gesetzte Felder
 * des alten Belegs (`sonderfolgen`, `staffeln`, `nichtImBestand`, `zweiteQuelle`), die die neue Messung nicht
 * nennt, wandern samt ihren Kommentarzeilen in den neuen Block.
 */
import yaml from 'js-yaml'

/** Felder, die nur von Hand gesetzt werden (dieselbe Liste wie in `belegSchluessel`). */
export const HANDFELDER = ['sonderfolgen', 'staffeln', 'nichtImBestand', 'zweiteQuelle']

type Eintrag = Record<string, unknown>

/** Ersatzschlüssel eines Belegs; `null`, wenn er keine Kennung, Plattform, Adresse oder Spanne hat. */
export function durchsichtSchluessel(eintrag: unknown): string | null {
  if (eintrag === null || typeof eintrag !== 'object') return null
  const e = eintrag as Eintrag
  if (typeof e.anilistId !== 'number' || typeof e.platform !== 'string' || typeof e.url !== 'string') return null
  if (!Array.isArray(e.dubRanges) || e.dubRanges.length === 0) return null
  const spannen = (e.dubRanges as Eintrag[]).map((r) => `${r?.from ?? ''}-${r?.to ?? ''}`).sort()
  return [e.anilistId, e.platform, e.url, spannen.join(','), unterscheidung(e.note)].join('|')
}

/**
 * Was in der Notiz eine Seite mit mehreren Staffeln unterscheidet: der Folgentitel („— Folge 10: Titel“, Netflix-Randprobe) und der
 * Zugang (`zugang=abo|kauf|…`, Amazon). Dieselbe Adresse mit gleicher Spanne, aber anderem Folgentitel oder Zugang ist ein anderer
 * Beleg (Bestand: Rick and Morty bei Netflix, sieben Belege 1–10 an einer Adresse, je eine Staffel).
 */
export function unterscheidung(note: unknown): string {
  const text = typeof note === 'string' ? note : ''
  const titel = /— (?:Durchlauf: )?(Folge \d+: .+)$/.exec(text)?.[1] ?? ''
  const zugang = /zugang=([\w-]+)/.exec(text)?.[1] ?? ''
  return `${titel}#${zugang}`
}

function tagVon(eintrag: unknown): string {
  const t = (eintrag as Eintrag | undefined)?.checkedAt
  return t instanceof Date ? t.toISOString().slice(0, 10) : String(t ?? '')
}

function lies(block: string[], ungelesen: string[]): Eintrag | null {
  try {
    const e = (yaml.load(block.join('\n')) as unknown[] | null)?.[0]
    return e && typeof e === 'object' ? (e as Eintrag) : null
  } catch (e) {
    ungelesen.push(`${block[0] ?? ''}: ${(e as Error).message.split('\n')[0]}`)
    return null
  }
}

type Stueck = { zeilen: string[]; beleg: boolean; schluessel: string | null; eintrag: Eintrag | null }

/** Zerlegt die Datei lückenlos in Belegblöcke und alles dazwischen (Kommentare, Leerzeilen). */
function zerlege(text: string, ungelesen: string[]): Stueck[] {
  const zeilen = text.split('\n')
  const teile: Stueck[] = []
  let i = 0
  const dazwischen = (z: string): void => {
    const letztes = teile[teile.length - 1]
    if (letztes && !letztes.beleg) letztes.zeilen.push(z)
    else teile.push({ zeilen: [z], beleg: false, schluessel: null, eintrag: null })
  }
  while (i < zeilen.length) {
    if (!(zeilen[i] ?? '').startsWith('- ')) {
      dazwischen(zeilen[i] ?? '')
      i++
      continue
    }
    let j = i + 1
    while (j < zeilen.length && ((zeilen[j] ?? '').startsWith(' ') || (zeilen[j] ?? '').trim() === '')) j++
    let ende = j
    while (ende > i + 1 && (zeilen[ende - 1] ?? '').trim() === '') ende--
    const block = zeilen.slice(i, ende)
    const eintrag = block.some((z) => z.includes('dubRanges')) ? lies(block, ungelesen) : null
    teile.push({ zeilen: block, beleg: true, schluessel: durchsichtSchluessel(eintrag), eintrag })
    for (let k = ende; k < j; k++) dazwischen(zeilen[k] ?? '')
    i = j
  }
  return teile
}

/** Die Zeilen des alten Blocks zu den Handfeldern, die der neue Eintrag nicht nennt (samt Kommentarzeilen davor). */
export function handZeilen(alt: string[], neu: Eintrag): string[] {
  const raus: string[] = []
  let kommentar: string[] = []
  let uebernehmen = false
  for (const z of alt.slice(1)) {
    if (/^ {2}#/.test(z)) {
      kommentar.push(z)
      continue
    }
    const feld = /^ {2}([A-Za-z]\w*):/.exec(z)
    if (feld) {
      uebernehmen = HANDFELDER.includes(feld[1]!) && !(feld[1]! in neu)
      if (uebernehmen) raus.push(...kommentar)
      kommentar = []
    }
    if (uebernehmen && !/^ {2}#/.test(z)) raus.push(z)
  }
  return raus
}

/** Der Block mit den Handfeldern des alten Belegs, ohne die Zeile `checkedAt` zu verschieben: die Handfelder kommen davor. */
function mitHandfeldern(neuerBlock: string[], hand: string[]): string[] {
  if (!hand.length) return neuerBlock
  const at = neuerBlock.findIndex((z) => /^ {2}checkedAt:/.test(z))
  const stelle = at < 0 ? neuerBlock.length : at
  return [...neuerBlock.slice(0, stelle), ...hand, ...neuerBlock.slice(stelle)]
}

export type DurchsichtErsatz = {
  /** Die Datei mit den ersetzten Belegen. */
  text: string
  /** Neue Blöcke, die keinen Beleg ersetzen (werden angehängt). */
  uebrig: string[][]
  ersetzt: number
  /** Meldungen, die älter sind als der vorhandene Beleg: weder ersetzt noch angehängt. */
  verworfen: number
  /** Blöcke, die sich nicht lesen ließen (kein Ersatz möglich, sie werden wie bisher angehängt). */
  ungelesen: string[]
}

/**
 * Setzt jede neue Durchsicht an die Stelle des vorhandenen Belegs mit demselben Schlüssel. Mehrere Treffer in der
 * Datei: ersetzt wird der jüngste, nichts sonst gestrichen. Zwei neue Blöcke mit demselben Schlüssel: der spätere
 * (bei gleichem Datum) bzw. der neuere gewinnt.
 */
export function ersetzeGleicheDurchsicht(alt: string, neueBloecke: string[][]): DurchsichtErsatz {
  const ungelesen: string[] = []
  const teile = zerlege(alt, ungelesen)
  const uebrig: { block: string[]; eintrag: Eintrag | null; schluessel: string | null }[] = []
  let ersetzt = 0
  let verworfen = 0
  for (const block of neueBloecke) {
    const eintrag = lies(block, ungelesen)
    const schluessel = durchsichtSchluessel(eintrag)
    if (!schluessel || !eintrag) {
      uebrig.push({ block, eintrag, schluessel: null })
      continue
    }
    const vorhanden = teile.filter((t) => t.schluessel === schluessel)
    const juengster = vorhanden.reduce<Stueck | null>((m, t) => (!m || tagVon(t.eintrag) >= tagVon(m.eintrag) ? t : m), null)
    const frueher = uebrig.findIndex((u) => u.schluessel === schluessel)
    if (juengster && tagVon(eintrag) < tagVon(juengster.eintrag)) {
      verworfen++
      continue
    }
    if (juengster) {
      juengster.zeilen = mitHandfeldern(block.filter((z, i) => i === 0 || z !== ''), handZeilen(juengster.zeilen, eintrag))
      juengster.eintrag = eintrag
      ersetzt++
      continue
    }
    if (frueher >= 0) {
      if (tagVon(eintrag) < tagVon(uebrig[frueher]!.eintrag)) verworfen++
      else uebrig[frueher] = { block, eintrag, schluessel }
      continue
    }
    uebrig.push({ block, eintrag, schluessel })
  }
  return { text: teile.flatMap((t) => t.zeilen).join('\n'), uebrig: uebrig.map((u) => u.block), ersetzt, verworfen, ungelesen }
}
