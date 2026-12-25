/**
 * **Stand je Beleg ohne Fundstelle** (24.12.2026): Die Liste „Belege ohne Fundstelle" sagt, welche Lesung keine Stelle fand, nicht, ob die Angabe deshalb unsicher ist.
 * Dieser Stand kommt aus zwei Quellen: von Hand geprüft (`data/belege-geprueft.yaml`) oder eine andere Adresse desselben Titels mit demselben Tag hat eine Fundstelle.
 * Beides entfernt keinen Beleg und ändert keinen Termin.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import { ROOT } from './util.ts'
import { BILD_FASSUNG } from './beleg-bild.ts'
import type { BelegGedaechtnis } from './beleg-lesung.ts'
import type { Gruppe } from './beleg-suche.ts'

const DATEI = 'data/belege-geprueft.yaml'
const ISO_TAG = /^\d{4}-\d{2}-\d{2}$/
const STAENDE = ['belegt', 'unsicher'] as const

export interface HandPruefung {
  url: string
  titel: number[]
  stand: (typeof STAENDE)[number]
  am: string
  grund: string
}

/** Ein Eintrag ohne eines der Felder wäre still wirkungslos: Er wirft. */
export function pruefeHandEintraege(roh: unknown): HandPruefung[] {
  if (roh === undefined || roh === null) return []
  if (!Array.isArray(roh)) throw new Error(`${DATEI}: erwartet eine Liste`)
  return roh.map((e: Partial<HandPruefung>, i) => {
    const titelOk = Array.isArray(e?.titel) && e.titel.length > 0 && e.titel.every((t) => Number.isInteger(t))
    const ok = /^https?:\/\//.test(e?.url ?? '') && titelOk && STAENDE.includes(e.stand!) && ISO_TAG.test(e.am ?? '') && Boolean(e.grund?.trim())
    if (!ok) throw new Error(`${DATEI}: Eintrag ${i + 1} unvollständig (url, titel, stand ${STAENDE.join('|')}, am, grund)`)
    return e as HandPruefung
  })
}

export function ladeHandPruefungen(): HandPruefung[] {
  const pfad = resolve(ROOT, DATEI)
  return existsSync(pfad) ? pruefeHandEintraege(yaml.load(readFileSync(pfad, 'utf8'), { schema: yaml.JSON_SCHEMA })) : []
}

/** Formfehler der Handdatei für `data:validate`; ohne dieses Tor fiele ein kaputter Eintrag erst im Beleg-Lauf auf. */
export function handPruefungFehler(): string[] {
  try {
    ladeHandPruefungen()
    return []
  } catch (err) {
    const text = (err as Error).message.split('\n')[0]!
    return [text.startsWith(DATEI) ? text : `${DATEI}: ${text}`]
  }
}

/** Handeinträge, deren Adresse den Titel nicht (mehr) belegt: Tippfehler oder entfernter Beleg, sie wirken nicht. */
export function ohneGruppe(gruppen: Map<string, Gruppe[]>, hand: HandPruefung[]): string[] {
  return hand.flatMap((h) => h.titel.filter((id) => !gruppen.get(h.url)?.some((g) => g.id === id)).map((id) => `${h.url} (${id})`))
}

/** Ob die jüngste gültige Lesung die Stelle des Titels kennt (markiert oder nur außerhalb des Ausschnitts). */
function hatFundstelle(gedaechtnis: BelegGedaechtnis, url: string, gruppen: Gruppe[], id: number): boolean {
  const l = gedaechtnis[url]?.lesungen.filter((x) => x.qs === 'ok' && x.bild).at(-1)
  if (!l || (l.bildfassung ?? 1) < BILD_FASSUNG) return false
  return gruppen.length > 1 ? Boolean(l.markierungen?.[id]) || l.ohneMarke?.[id] === 'ausserhalb' : Boolean(l.markierung)
}

export interface BelegStand {
  art: 'belegt' | 'unsicher' | 'anderswo' | 'ungeprueft'
  am?: string
  grund?: string
}

/**
 * Die Funktion baut den Index einmal und gibt den Nachschlag je (Adresse, Titel) zurück. Von Hand geht vor. „Anderswo" verlangt denselben Titel **und** einen gemeinsamen Tag:
 * sonst deckte der Artikel zur Disc den Start beim Streamingdienst, und eine Adresse ohne Tag (nur Meldung) wäre von jedem Artikel gedeckt.
 */
export function standNachschlag(gedaechtnis: BelegGedaechtnis, gruppen: Map<string, Gruppe[]>, hand: HandPruefung[]): (url: string, id: number) => BelegStand {
  const vonHand = new Map(hand.flatMap((h) => h.titel.map((id) => [`${id} ${h.url}`, h] as const)))
  const gedeckt = new Map<number, Set<string>>()
  for (const [url, g] of gruppen)
    for (const x of g)
      if (hatFundstelle(gedaechtnis, url, g, x.id)) for (const tag of x.tage ?? []) gedeckt.set(x.id, (gedeckt.get(x.id) ?? new Set()).add(tag))
  return (url, id) => {
    const h = vonHand.get(`${id} ${url}`)
    if (h) return { art: h.stand, am: h.am, grund: h.grund }
    const tage = gruppen.get(url)?.find((x) => x.id === id)?.tage ?? []
    return tage.some((t) => gedeckt.get(id)?.has(t)) ? { art: 'anderswo' } : { art: 'ungeprueft' }
  }
}

export function standZusatz(s: BelegStand): string {
  if (s.art === 'ungeprueft') return ''
  return s.art === 'anderswo' ? ' [anderswo markiert]' : ` [${s.art} ${s.am}: ${s.grund}]`
}

export function standSumme(staende: BelegStand[]): string {
  const n = (art: BelegStand['art']): number => staende.filter((s) => s.art === art).length
  return `Stand je Titel (${staende.length}): ${n('anderswo')} durch eine andere Adresse mit demselben Tag markiert, ${n('belegt')} von Hand belegt, ${n('unsicher')} unsicher, ${n('ungeprueft')} ungeprüft.`
}
