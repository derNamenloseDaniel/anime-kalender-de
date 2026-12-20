/**
 * Inventur der Stream-Pillen im Detail-Panel: wie viele zeigen weder Folgenbereich noch Datum, je Sprachstatus und Anbieter.
 * Gerechnet mit den Funktionen der App (`sortiereNachZugang` → `sichtbareWege` → `streamZeilen`), nicht mit einer Nachbildung.
 * Aufruf: `npx tsx tools/pillen-inventur.ts [heute] [--liste]` (`--liste` nennt die Pillen ohne Folgen oder Datum).
 */
import { isValidElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import type { Release, Title } from '../shared/types.ts'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { sichtbareWege } from '../web/src/components/detail/wege-sichtbar.ts'
import { streamZeilen } from '../web/src/components/detail/wege-zeilen.tsx'
import { folgenAuskunft } from '../web/src/components/detail/folgen-angabe.ts'
import { dubZeilenVon } from '../web/src/components/detail/dub-zeilen.ts'
import { Pille, AbBlase, DubStatus } from '../web/src/components/detail/pille.tsx'
import { translate } from '../web/src/lib/i18n.tsx'
import { TEXTE_ZEILEN } from '../web/src/lib/i18n-zeilen.ts'
import { legendeDerZeilen } from '../web/src/components/detail/legende-zeilen.ts'
import { festeUhr } from './feste-uhr.ts'
import { todayIso } from '../shared/time.ts'

const t = translate as never
const heute = process.argv.slice(2).find((a) => /^\d{4}-\d\d-\d\d$/.test(a)) ?? todayIso()
const liste = process.argv.includes('--liste')
festeUhr(`${heute}T12:00:00Z`)
const titel: Title[] = JSON.parse(readFileSync('public/data/titles.json', 'utf8'))
const jeTitel = new Map<number, Release[]>()
for (const r of JSON.parse(readFileSync('public/data/releases.json', 'utf8')) as (Release & { titleId: number })[]) {
  jeTitel.set(r.titleId, [...(jeTitel.get(r.titleId) ?? []), r])
}
const text = (n: unknown): string => renderToStaticMarkup(n as ReactElement).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
const FOLGEN = /(Fg\.|Folge|Staffel)/
const DATUM = /(seit|ab) (≈ )?\d\d\.\d\d\./

type Zeile = { status: string; anbieter: string; folgen: boolean; datum: boolean; film: boolean; titel: number; text: string }
const zeilen: Zeile[] = []
/** Titel, deren Legende „keine Quelle nennt sie“ trägt (fehlt der Satz im Stand davor, zählt die Inventur 0). */
const LEGENDE_OHNE_ANGABE = TEXTE_ZEILEN['detail.legendeOhneAngabe' as keyof typeof TEXTE_ZEILEN] ?? '\u0000'
let titelMitLegende = 0
for (const ti of titel) {
  const releases = jeTitel.get(ti.id) ?? []
  const sortiert = sichtbareWege(sortiereNachZugang({ title: ti }), ti, releases)
  const je = new Map<string, Release>()
  for (const r of releases) if (!je.has(r.platform)) je.set(r.platform, r)
  const folgenAngabeFuer = folgenAuskunft({ releases, title: ti, t, releaseJePlattform: je, today: heute, jetzt: new Date(`${heute}T12:00:00Z`) })
  const dubZeilen = dubZeilenVon({ title: ti, t, releases, today: heute })
  const els = streamZeilen({ sortiertNachZugang: sortiert, title: ti, t, today: heute, folgenAngabeFuer, dubZeilen, releaseJePlattform: je, streamReleases: [], releases, tvVorbei: [] })
  const leg = legendeDerZeilen({ sortiert, title: ti, releases, folgenAngabeFuer, t })
  if (leg?.includes(LEGENDE_OHNE_ANGABE)) titelMitLegende++
  for (const el of els) {
    if (!isValidElement(el) || el.type !== Pille) continue
    const p = el.props as { name: unknown; unten?: unknown; status?: unknown }
    const unten = p.unten ? text(p.unten) : ''
    const st = p.status as ReactElement<{ art?: string }> | undefined
    const ab = isValidElement(st) && st.type === AbBlase
    const art = isValidElement(st) && st.type === DubStatus ? (st.props.art ?? 'offen') : ab ? 'offen' : 'ohne'
    const film = ti.format === 'MOVIE' || ti.episodes === 1
    zeilen.push({ status: art, anbieter: text(p.name).replace(/ \(.*\)$/, ''), film, titel: ti.id, text: unten, folgen: FOLGEN.test(unten), datum: ab || DATUM.test(unten) })
  }
}
const zaehle = (f: (z: Zeile) => string) => {
  const m = new Map<string, { n: number; ohneFolgen: number; ohneDatum: number; ohneBeides: number }>()
  for (const z of zeilen) {
    const k = f(z)
    const e = m.get(k) ?? { n: 0, ohneFolgen: 0, ohneDatum: 0, ohneBeides: 0 }
    const fehltF = !z.film && !z.folgen
    e.n++
    if (fehltF) e.ohneFolgen++
    if (!z.datum) e.ohneDatum++
    if (fehltF && !z.datum) e.ohneBeides++
    m.set(k, e)
  }
  return Object.fromEntries([...m].sort((a, b) => b[1].n - a[1].n))
}
console.log(JSON.stringify({ heute, titelMitLegendeOhneAngabe: titelMitLegende, pillen: zeilen.length, filmOderEinfolgig: zeilen.filter((z) => z.film).length, gesamt: zaehle(() => 'alle').alle, jeStatus: zaehle((z) => z.status), jeAnbieter: zaehle((z) => z.anbieter) }, null, 1))
if (liste) for (const z of zeilen.filter((x) => (!x.film && !x.folgen) || !x.datum)) console.log(`${z.titel}\t${z.anbieter}\t${z.status}\t${z.film ? 'film' : ''}\t${z.folgen ? 'F' : '-'}${z.datum ? 'D' : '-'}\t${z.text}`)
