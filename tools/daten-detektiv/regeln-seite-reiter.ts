/**
 * DD-28 (Seiten-Detektiv): Staffel-Reiter-Tooltip und Antwortkasten nennen zu jeder Zeit denselben nächsten Termin. Beide rechnen in der Oberfläche
 * getrennt (`reiterVon` → `staffelLageMitGrund` gegen `berechneAntwort` → `haupt`); der Fehler vom 20.12.2026 (Tooltip „Folge 10“, Kasten „Folge 11“:
 * Datum gegen Datum und Uhrzeit, behoben mit #7640) trat nur in den Stunden eines heutigen Termins auf. Darum wird an mehreren Zeitpunkten gerechnet:
 * jetzt sowie eine Minute vor und nach der Uhrzeit der nächsten Termine.
 */
import { berechneAntwort } from '../../web/src/components/detail/antwort-berechnen.ts'
import { staffelnVon } from '../../web/src/components/detail/folgen-staffeln.ts'
import { reiterVon } from '../../web/src/components/detail/staffel-reiter-liste.ts'
import { deutscheBereicheDerWege, folgeIstDeutsch } from '../../shared/folgen-flagge.ts'
import { berlinToUtc, toIsoDate } from '../../shared/time.ts'
import type { Release, ReleaseEvent, Title } from '../../shared/types.ts'
import type { SeitenBestand as Bestand, FolgenListeKurz } from './seite-hilfen.ts'
import { titelName } from './laden.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import { jeTitel, jetztVon, tagUndUhr } from './seite-hilfen.ts'

/** So viele der nächsten Termine eines Titels bekommen ein Zeitpaar (eine Minute davor, eine danach). */
const TERMINE_JE_TITEL = 3
const MINUTE = 60_000

/** Zeitpunkte der Gegenprobe: jetzt und, je künftigem Termin mit Uhrzeit, eine Minute davor und danach. */
export function probeZeitpunkte(jetzt: Date, termine: ReleaseEvent[]): Date[] {
  const heute = tagUndUhr(jetzt)
  const kuenftig = termine.filter((e) => e.time && (e.date > heute.heute || (e.date === heute.heute && e.time > heute.uhr))).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)).slice(0, TERMINE_JE_TITEL)
  const punkte = kuenftig.flatMap((e) => {
    const um = berlinToUtc(e.date, e.time).getTime()
    return [new Date(um - MINUTE), new Date(um + MINUTE)]
  })
  return [jetzt, ...punkte]
}

/** Der Reiter-Index, in dessen Staffel die Folge liegt (offene Staffel ohne Obergrenze). */
function reiterIndex(abschnitte: { von: number; bis: number; offen: boolean }[], folge: number): number {
  return abschnitte.findIndex((a) => folge >= a.von && (a.offen || folge <= a.bis))
}

/** Die Rechnung der Oberfläche, die der Reiter-Tooltip benutzt; der Test setzt eine fehlerhafte ein und zeigt so, dass die Regel einen Widerspruch findet. */
export interface Oberflaeche { reiterVon: typeof reiterVon }
const OBERFLAECHE: Oberflaeche = { reiterVon }

interface Gegenprobe { zeit: Date; kasten: { date: string; episode?: number }; reiter?: { date: string; episode?: number }; staffel: number }

/** Eine Zeitprobe eines Titels; `undefined`, wenn der Kasten keinen nächsten Termin einer Staffel nennt. */
function pruefeZeitpunkt(t: Title, rel: Release[], liste: FolgenListeKurz, zeit: Date, ui: Oberflaeche): Gegenprobe | undefined {
  const deutsch = (nr: number) => folgeIstDeutsch(nr, liste.de, deutscheBereicheDerWege(t))
  const abschnitte = staffelnVon(liste as Parameters<typeof staffelnVon>[0], liste.f, deutsch)
  if (abschnitte.length < 2) return undefined
  const antwort = berechneAntwort({ title: t, releases: rel, today: toIsoDate(zeit), jetzt: zeit })
  if (antwort?.art !== 'laeuft' || !antwort.haupt.episode) return undefined
  const i = reiterIndex(abschnitte, antwort.haupt.episode)
  if (i < 0) return undefined
  const reiter = ui.reiterVon(abschnitte, rel, zeit, liste.sn)[i]
  return { zeit, staffel: abschnitte[i]!.nr, kasten: { date: antwort.haupt.date, episode: antwort.haupt.episode }, reiter: reiter?.grund && { date: reiter.grund.date, episode: reiter.grund.episode } }
}

/** Zwei Angaben zum nächsten Termin gleich? Tag und Folge müssen beide stimmen; fehlt eine Seite, ist es ein Widerspruch. */
export function gleicherTermin(a: { date: string; episode?: number } | undefined, b: { date: string; episode?: number } | undefined): boolean {
  return a !== undefined && b !== undefined && a.date === b.date && a.episode === b.episode
}

const stand = (z: Date) => z.toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
const nennt = (x?: { date: string; episode?: number }) => (x ? `Folge ${x.episode ?? '?'} am ${x.date}` : 'keinen Termin')

export function reiterGegenKasten(b: Bestand, ui: Oberflaeche = OBERFLAECHE): Regel {
  const jetzt = jetztVon(b)
  const releases = jeTitel(b.releases)
  const termine = jeTitel(b.events)
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const t of b.titles) {
    const liste = b.folgenListe?.(t.id)
    if (!liste || !(liste.s?.length || liste.c)) continue
    const rel = releases.get(t.id) ?? []
    for (const zeit of probeZeitpunkte(jetzt, termine.get(t.id) ?? [])) {
      const g = pruefeZeitpunkt(t, rel, liste, zeit, ui)
      if (!g) continue
      geprueft++
      if (gleicherTermin(g.kasten, g.reiter)) continue
      treffer.push({ schluessel: `${t.id}|${g.staffel}`, text: `${titelName(t)}, Staffel ${g.staffel}, ${stand(zeit)}: Kasten nennt ${nennt(g.kasten)}, Reiter-Tooltip ${nennt(g.reiter)}`, ort: `/t/${t.slug}/` })
      break
    }
  }
  return regel('DD-28', 'Reiter-Tooltip und Kasten nennen verschiedene nächste Termine', 'Besucher liest zwei Folgen oder Tage für dasselbe „als Nächstes“', geprueft, treffer)
}
