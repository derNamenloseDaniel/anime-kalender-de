import type { GespeicherterVorschlag } from './anime2you-bestand.ts'
import type { Vorschlag } from './meldungen.ts'
import { anbieterDesSammelartikels, sammelAnbieter } from './sammelartikel.ts'
import { spracheDerMeldung, type Sprachbefund } from './sprachbefund.ts'

/** Titel, Staffel und Anbieter → Tag der jüngsten Meldung, die dort ausdrücklich nur Untertitel nennt. */
export type NurUntertitel = Map<string, string>

const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')

/** Name und Staffel aus „»Hirayasumi« …“ oder „»Blue Box« – Staffel 2“; ohne Anführung gilt der ganze Text als Name. */
function schluessel(text: string, anbieter: string): string {
  const name = /»([^«]+)«/.exec(text)?.[1] ?? text.split(/\s[–-]\s/)[0]!
  const staffel = /staffel\s*(\d+)|(\d+)\.\s*staffel/i.exec(text)
  return `${glatt(name.replace(/\s*staffel\s*\d+\s*$/i, ''))}|${staffel?.[1] ?? staffel?.[2] ?? ''}|${anbieter}`
}

/** Sammelt alle Meldungen „nur Untertitel“: Einzelmeldungen, Sammelzeilen und Claudes Lesung. */
export function nurUntertitelMeldungen(meldungen: Vorschlag[], lesungen: Pick<GespeicherterVorschlag, 'titel' | 'plattform' | 'sprache' | 'veroeffentlicht'>[]): NurUntertitel {
  const stand: NurUntertitel = new Map()
  const merke = (text: string, anbieter: string, am: string): void => {
    const k = schluessel(text, anbieter)
    if (am > (stand.get(k) ?? '')) stand.set(k, am)
  }
  for (const v of meldungen) {
    const am = v.publishedAt?.slice(0, 10) ?? ''
    /* Nennt die Überschrift mehrere Titel, ist offen, welchen der Satz meint. */
    if (spracheDerMeldung(v) === 'nein' && v.articleTitle.match(/»[^«]+«/g)?.length === 1) for (const a of v.platforms ?? []) merke(v.articleTitle, a, am)
    for (const e of v.sammel ?? []) if (e.nurUntertitel) for (const a of sammelAnbieter(e, anbieterDesSammelartikels(v))) merke(`»${e.titel}« ${e.zusatz ?? ''}`, a, am)
  }
  for (const l of lesungen) if (l.sprache === 'omu' && l.plattform) merke(l.titel, l.plattform, l.veroeffentlicht.slice(0, 10))
  return stand
}

/**
 * Schlägt eine Meldung „nur Untertitel“ diese hier? Eine Meldung ohne Sprachangabe immer: Hirayasumi stand am 09.11.2026 mit „im Originalton mit Untertiteln“
 * da, die Terminmeldung vom 07.12. sagt zur Sprache nichts. Nennt die Quelle die Sprache später ausdrücklich offen, gilt das Neuere.
 */
export function nurUntertitelGilt(stand: NurUntertitel, m: { text: string; anbieter: string; am: string; sprache: Sprachbefund }): boolean {
  const nein = stand.get(schluessel(m.text, m.anbieter))
  return nein !== undefined && (m.sprache === 'unklar' || (m.sprache === 'offen' && nein > m.am.slice(0, 10)))
}
