/**
 * **Gegenprobe des Zuordners: Seiten, deren Titel feststeht, noch einmal fragen** (02.01.2027, fester Schritt in
 * `docs/wissen/datensatz/zuordner-pruefbereich-01-01-2027.md`). Eine Regel, die neue Meldungen zuordnet, muss hier schweigen oder recht
 * haben: „falsch“ muss 0 sein. Nur lesend, kein Abruf.
 *
 * - `name`: jede Prime-Seite mit Handbeleg unter den Namen ihrer Reihe (`titel-unter-mehreren.ts`).
 * - `nummer`: jede gemeldete Netflix-Staffel nur über Nummer und Folgenzahl (`staffel-abschnitt.ts`). Die Wahrheit nennen die Folgentitel
 *   (ab drei Treffern, 80 %), und die Regel bekommt sie nicht zu sehen.
 * - `titel`: dieselben Staffeln mit Folgentiteln gegen den Handbeleg der Adresse. Hier kann auch der Beleg falsch sein: jede Abweichung lesen.
 *
 * Aufruf: `npx tsx pipeline/zuordner-gegenprobe.ts [name|nummer|titel]` (ohne Angabe alle drei)
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { RohBestand } from './lib/anbieter-roh.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import { folgenZuTitel } from './lib/episodentitel-block.ts'
import { ladeYaml } from './lib/lauf-speicher.ts'
import { baueNachUrl } from './lib/nach-url.ts'
import { ratePerName } from './lib/namens-zuordnung.ts'
import { ladePruefTitel } from './lib/pruef-titel.ts'
import { abschnitteDerTitel, type AbschnittTitel } from './lib/pruefungen-abschnitt.ts'
import { findeAbschnitt, teileDerFolge, type Abschnitt, type StaffelFrage } from './lib/staffel-abschnitt.ts'
import { reiheJeTitel } from './lib/staffel-nummern.ts'
import { waehleTitel } from './lib/titel-unter-mehreren.ts'
import { folgenlisteVon } from './lib/titel-bloecke.ts'
import { ROOT } from './lib/util.ts'
import { schluesselAdresse, titelSchluessel } from './lib/zuordnung.ts'

const lies = <T>(datei: string): T => JSON.parse(readFileSync(resolve(ROOT, datei), 'utf8')) as T
const liste = ladePruefTitel<AbschnittTitel>(ROOT)
const jeId = new Map(liste.map((t) => [t.id, t]))
const reiheVon = reiheJeTitel(lies('public/data/franchises.json'))
const belege = ladeYaml(readFileSync(resolve(ROOT, 'data/dub-confirmed.yaml'), 'utf8')) as DubCheck[]
const nachUrl = baueNachUrl(liste, new Map())

interface Ergebnis {
  gefragt: number
  richtig: number
  falsch: string[]
}
const neu = (): Ergebnis => ({ gefragt: 0, richtig: 0, falsch: [] })
const werte = (e: Ergebnis, ist: string | null, soll: string, was: string): void => {
  e.gefragt++
  if (ist === soll) e.richtig++
  else if (ist !== null) e.falsch.push(`${was}: ${ist} statt ${soll}`)
}

interface PrimeSeite {
  ids: Set<number>
  folgen: number
  staffel: number | null
}

/** Prime-Seiten mit Handbeleg, deren Notiz Folgenzahl und (wo genannt) Staffel der Seite trägt. */
function primeSeiten(): Map<string, PrimeSeite> {
  const seiten = new Map<string, PrimeSeite>()
  for (const b of belege) {
    const m = /Amazon-Seite ([A-Z0-9]{10}): (?:alle|nur \d+ von) (\d+) Folgen/.exec(b.note ?? '')
    if (b.platform !== 'primevideo' || !m || !b.url?.includes(m[1]!) || Number(m[2]) < 2) continue
    const s = seiten.get(m[1]!) ?? { ids: new Set<number>(), folgen: Number(m[2]), staffel: Number(/laut Adresse Staffel (\d+)/.exec(b.note!)?.[1]) || null }
    s.ids.add(b.anilistId)
    seiten.set(m[1]!, s)
  }
  return seiten
}

const namenVon = (t: AbschnittTitel): string[] => [t.titleDe, t.titleEn, t.titleRomaji].filter((n): n is string => Boolean(n))

async function ueberName(): Promise<Ergebnis> {
  const nachTitel = new Map<string, number[]>()
  for (const t of liste.filter((x) => !x.westfilm)) for (const k of namenVon(t).map(titelSchluessel).filter(Boolean)) nachTitel.set(k, [...(nachTitel.get(k) ?? []), t.id])
  const unserName = (id: number) => jeId.get(id)?.titleDe ?? jeId.get(id)?.titleEn ?? ''
  const e = neu()
  for (const [seite, { ids, folgen, staffel }] of primeSeiten()) {
    const id = [...ids][0]!
    const glieder = [id, ...(reiheVon.get(id) ?? []).map((r) => r.id)].flatMap((x) => jeId.get(x) ?? [])
    for (const name of new Set(glieder.flatMap(namenVon))) {
      const { treffer, exakt } = ratePerName(name, nachTitel, unserName)
      if (exakt) continue
      const p = { id: 1, plattform: 'primevideo', url: `https://www.amazon.de/dp/${seite}`, seiten_kennung: seite, befund: 'dub', folgen, folge_nr: null, staffel, staffeln: null, notiz: '', titel: name, serientitel: null, gemeldet_am: '2026-12-31T10:00:00Z', sprachen: null, teil_von: null, teil_bis: null }
      const w = await waehleTitel({ gruppe: [p] as never, name, vorschlag: treffer, nachTitel, nachUrl: new Map(), liste, reiheVon, adnStaffeln: () => ({}), katalog: () => [], archiv: async () => null })
      const soll = String(id)
      werte(e, w?.art === 'titel' ? (w.ids.some((x) => ids.has(x)) ? soll : w.ids.join()) : null, soll, `${seite} „${name}“, ${folgen} Folgen`)
    }
  }
  return e
}

const name = (a: Abschnitt): string => `${a.id}${a.nr === undefined ? '' : ` Staffel ${a.nr}`}`
const antwort = (frage: StaffelFrage, abschnitte: Abschnitt[], mitTiteln: boolean): string | null => {
  const u = findeAbschnitt(frage, abschnitte, mitTiteln ? folgenlisteVon : () => null)
  return u.art === 'abschnitt' ? name(u.abschnitt) : null
}

/** Der Abschnitt, in dem die Folgentitel liegen, ohne Blick auf Nummer und Folgenzahl. */
function laut(titel: readonly (string | null)[], abschnitte: Abschnitt[]): string | null {
  const je = new Map<string, number>()
  const ids = [...new Set(abschnitte.map((a) => a.id))]
  for (const teil of titel.flatMap((t) => (t ? teileDerFolge(t) : []))) {
    const treffer = ids.flatMap((id) => folgenZuTitel(teil, folgenlisteVon(id) ?? []).flatMap((nr) => abschnitte.filter((a) => a.id === id && a.von <= nr && nr <= a.bis)))
    if (treffer.length === 1) je.set(name(treffer[0]!), (je.get(name(treffer[0]!)) ?? 0) + 1)
  }
  const summe = [...je.values()].reduce((a, b) => a + b, 0)
  const [bester] = [...je].sort((a, b) => b[1] - a[1])
  return bester && bester[1] >= 3 && bester[1] / summe >= 0.8 ? bester[0] : null
}

interface NetflixStaffel {
  kennung: string
  abschnitte: Abschnitt[]
  frage: StaffelFrage
}

/** Jede Netflix-Staffel, zu der alle Folgen im Rohbestand stehen. `NETFLIX_ROH` nennt eine größere Datei desselben Formats (ältere Stände vereinigt). */
function netflixStaffeln(): NetflixStaffel[] {
  const roh = (process.env.NETFLIX_ROH ? (JSON.parse(readFileSync(process.env.NETFLIX_ROH, 'utf8')) as RohBestand) : lies<RohBestand>('data/anbieter-roh.json')).netflix ?? {}
  return Object.entries(roh).flatMap(([kennung, seite]) => {
    const abschnitte = abschnitteDerTitel(nachUrl.get(schluesselAdresse(`https://www.netflix.com/title/${kennung}`)) ?? [], liste, reiheVon)
    return (seite.staffeln ?? []).flatMap(({ seq, folgen, erste }): NetflixStaffel[] => {
      const meldungen = Object.entries(seite.folgen).flatMap(([nr, f]) => (f.s === seq ? [{ befund: f.b, folge_nr: Number(nr.split(':').at(-1)), titel: f.t }] : []))
      return abschnitte.length && folgen > 1 && meldungen.length >= folgen ? [{ kennung, abschnitte, frage: { nr: seq, folgen, erste: erste ?? 1, nameBekannt: true, davor: seite.staffeln!.filter((s) => s.seq < seq).map((s) => ({ nr: s.seq, folgen: s.folgen })), meldungen } }] : []
    })
  })
}

function ueberNummer(): Ergebnis {
  const e = neu()
  for (const { kennung, abschnitte, frage } of netflixStaffeln()) {
    const soll = laut(frage.meldungen.map((m) => m.titel), abschnitte)
    if (soll) werte(e, antwort(frage, abschnitte, false), soll, `Netflix ${kennung} Staffel ${frage.nr}, ${frage.folgen} Folgen`)
  }
  return e
}

/** Mit Folgentiteln gegen den Handbeleg: Der Befund der Staffel muss in den Bereich fallen, den er schon trägt, oder an einen Titel, der ihn ganz trägt. */
function ueberTitel(): Ergebnis {
  const e = neu()
  for (const { kennung, abschnitte, frage } of netflixStaffeln()) {
    const u = findeAbschnitt(frage, abschnitte, folgenlisteVon)
    const eigene = belege.filter((b) => b.platform === 'netflix' && b.url?.endsWith(`/${kennung}`) && new RegExp(`Netflix: (?:St\\.|Staffel) ${frage.nr}(?!\\d)`).test(b.note ?? ''))
    if (!eigene.length) continue
    const passt = u.art === 'abschnitt' && eigene.some((b) => b.anilistId === u.abschnitt.id && (!b.dubRanges?.length || b.dubRanges.some((r) => r.from <= u.abschnitt.bis && r.to >= u.abschnitt.von)))
    const soll = eigene.map((b) => `${b.anilistId} ${(b.dubRanges ?? []).map((r) => `${r.from}–${r.to}`).join(', ')}`).join(' oder ')
    werte(e, u.art === 'abschnitt' ? (passt ? soll : `${name(u.abschnitt)} (${u.abschnitt.von}–${u.abschnitt.bis})`) : null, soll, `Netflix ${kennung} Staffel ${frage.nr}`)
  }
  return e
}

const welche = process.argv[2]
const zeige = (was: string, e: Ergebnis): void => {
  console.log(`${was}: ${e.gefragt} gefragt, ${e.richtig + e.falsch.length} Antworten, ${e.falsch.length} falsch`)
  for (const f of e.falsch) console.log(`  ✗ ${f}`)
}
if (!welche || welche === 'name') zeige('Name und zweites Merkmal (Prime)', await ueberName())
if (!welche || welche === 'nummer') zeige('Nummer und Folgenzahl (Netflix, Wahrheit: Folgentitel)', ueberNummer())
if (!welche || welche === 'titel') zeige('Folgentitel und Folgenzahl (Netflix, Wahrheit: Handbeleg)', ueberTitel())
