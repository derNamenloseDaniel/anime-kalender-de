/**
 * Inventur der „Sprache offen“-Zeilen (Daniel, 19.12.2026: „alle sprache offen pills klären und richtig anzeigen“).
 *
 * Zählt mit denselben Funktionen wie die App (`sortiereNachZugang` → `sichtbareWege` → `streamStatus` / `streamWegStatus`),
 * über `public/data/titles.json`, wie viele Anbieter-Zeilen stehen und wie viele davon „Sprache offen“ tragen,
 * und ordnet jede offene Zeile einer Ursache zu:
 *   A  Weg gehört zu einem anderen Titel derselben Reihe (`shared/weg-anderer-titel.ts`)
 *   B  Prime-Kanal („Amazon Prime (X)“, Verweis mit Kanal)
 *   C  Shop oder Anbieter ohne Abgleich (watchLinks, nicht A, nicht B)
 *   S  eigener Verweis (`streams`) ohne Beleg
 *
 * Aufruf: npx tsx tools/sprache-offen-inventur.ts [--liste] [--json] [--ursache=A|B|C|S] [--anbieter=<name>]
 *   --liste   jede offene Zeile (Titel, Anbieter, Adresse, Herkunft, Ursache)
 *   --json    Zahlen als JSON (für Vorher/Nachher)
 * Schreibt nichts.
 */
import { readFileSync } from 'node:fs'
import type { Release, Title } from '../shared/types.ts'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { sichtbareWege } from '../web/src/components/detail/wege-sichtbar.ts'
import { streamStatus, streamWegStatus } from '../web/src/components/detail/legende-zeilen.ts'
import { seitenKern } from '../shared/adresse-kern.ts'
import { belegteVerweisKerne, seitenKerne, staffelAusName, wegVonAnderemTitel, type Geschwister } from '../shared/weg-anderer-titel.ts'

export type Ursache = 'A' | 'B' | 'C' | 'S'
export interface OffeneZeile {
  titel: number
  name: string
  ursache: Ursache
  /** Bei A: warum (`adresse` | `staffel`); bei C `beide-offen`: dieselbe Seite hängt auch an einem Geschwister, ohne dass ein Katalog sie dort belegt (nicht entscheidbar). */
  grund?: string
  anbieter: string
  url: string
  herkunft: string
  zugang: string
}

const PRIME_KANAL_WEG = /^(?:Amazon Prime|Prime Video) \((.+)\)$/i

const lies = <T>(pfad: string): T => JSON.parse(readFileSync(pfad, 'utf8')) as T

/** Woher die Adresse am Titel stammt: aniSearch, JustWatch, TMDB oder Hand — gemessen an den Rohdateien, nicht geraten. */
function herkunftsIndex() {
  const ani = lies<Record<string, { streams?: { url: string }[] }>>('data/anisearch.json')
  const jw = lies<Record<string, { staffeln?: { angebote?: { url?: string }[] }[]; angebote?: { url?: string }[] }>>('data/justwatch-audio.json')
  const aniKerne = new Map<string, Set<string>>()
  for (const [id, e] of Object.entries(ani)) aniKerne.set(id, seitenKerne((e.streams ?? []).map((s) => s.url)))
  const jwKerne = new Map<string, Set<string>>()
  for (const [id, e] of Object.entries(jw)) {
    jwKerne.set(id, seitenKerne([...(e.angebote ?? []), ...(e.staffeln ?? []).flatMap((s) => s.angebote ?? [])].map((a) => a.url)))
  }
  return (id: number, url: string, ueberTmdb: boolean): string => {
    if (ueberTmdb) return 'tmdb'
    const k = seitenKern(url)
    const aus = [aniKerne.get(String(id))?.has(k) && 'anisearch', jwKerne.get(String(id))?.has(k) && 'justwatch'].filter(Boolean)
    return aus.length ? aus.join('+') : 'sonst'
  }
}

export function messeOffene(titel: Title[], releases: Release[]): { zeilen: OffeneZeile[]; alle: number } {
  const releasesJe = new Map<number, Release[]>()
  for (const r of releases) releasesJe.set(r.titleId, [...(releasesJe.get(r.titleId) ?? []), r])
  const jeReihe = new Map<number, Title[]>()
  for (const t of titel) if (t.franchiseId !== undefined) jeReihe.set(t.franchiseId, [...(jeReihe.get(t.franchiseId) ?? []), t])
  const herkunft = herkunftsIndex()
  const zeilen: OffeneZeile[] = []
  let alle = 0
  for (const t of titel) {
    const rels = releasesJe.get(t.id) ?? []
    const sichtbar = sichtbareWege(sortiereNachZugang({ title: t }), t, rels)
    const geschwister: Geschwister[] = (jeReihe.get(t.franchiseId ?? -1) ?? [])
      .filter((g) => g.id !== t.id)
      .map((g) => ({
        id: g.id,
        adressen: seitenKerne([...(g.streams ?? []).map((s) => s.url), ...(g.watchLinks ?? []).map((w) => w.url)]),
        verweise: belegteVerweisKerne(g.streams ?? []),
      }))
    const eigene = seitenKerne((t.streams ?? []).map((s) => s.url))
    const name = t.titleDe ?? t.titleEn ?? String(t.id)
    for (const g of sichtbar) {
      for (const s of g.plattformen) {
        alle++
        if (streamStatus(t, s, rels) !== 'offen') continue
        zeilen.push({ titel: t.id, name, ursache: 'S', anbieter: s.platform, url: s.url, herkunft: 'streams', zugang: g.art })
      }
      for (const w of g.streamWege) {
        alle++
        if (streamWegStatus(w, t) !== 'offen') continue
        const e = w.eintraege[0]!
        const prime = PRIME_KANAL_WEG.test(w.shop)
        const fremd = prime ? undefined : wegVonAnderemTitel(e.url, eigene, staffelAusName(t), geschwister)
        zeilen.push({
          titel: t.id,
          name,
          ursache: prime ? 'B' : fremd ? 'A' : 'C',
          ...(fremd ? { grund: fremd } : !prime && geschwister.some((g) => g.adressen.has(seitenKern(e.url))) ? { grund: 'beide-offen' } : {}),
          anbieter: w.shop,
          url: e.url,
          herkunft: herkunft(t.id, e.url, 'ueberTmdb' in e && Boolean(e.ueberTmdb)),
          zugang: g.art,
        })
      }
    }
  }
  return { zeilen, alle }
}

const zaehle = (zeilen: OffeneZeile[], schluessel: (z: OffeneZeile) => string): [string, number][] => {
  const m = new Map<string, number>()
  for (const z of zeilen) m.set(schluessel(z), (m.get(schluessel(z)) ?? 0) + 1)
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}

function main(): void {
  const args = process.argv.slice(2)
  const daten = lies<{ titles?: Title[] } | Title[]>('public/data/titles.json')
  const titel = Array.isArray(daten) ? daten : (daten.titles ?? [])
  const { zeilen, alle } = messeOffene(titel, lies<Release[]>('public/data/releases.json'))
  const filter = (args.find((a) => a.startsWith('--ursache='))?.slice(10) ?? '').toUpperCase()
  const anbieter = args.find((a) => a.startsWith('--anbieter='))?.slice(11).toLowerCase()
  const sicht = zeilen.filter((z) => (!filter || z.ursache === filter) && (!anbieter || z.anbieter.toLowerCase().includes(anbieter)))
  const bericht = {
    anbieterZeilen: alle,
    spracheOffen: zeilen.length,
    titelMitOffen: new Set(zeilen.map((z) => z.titel)).size,
    jeUrsache: Object.fromEntries(zaehle(zeilen, (z) => z.ursache)),
    jeUrsacheUndGrund: Object.fromEntries(zaehle(zeilen, (z) => (z.grund ? `${z.ursache}:${z.grund}` : z.ursache))),
    jeAnbieter: Object.fromEntries(zaehle(sicht, (z) => `${z.ursache} ${z.anbieter}`)),
    jeHerkunft: Object.fromEntries(zaehle(sicht, (z) => `${z.ursache} ${z.herkunft}`)),
  }
  if (args.includes('--json')) return void console.log(JSON.stringify(bericht, null, 2))
  console.log(`Anbieter-Zeilen: ${bericht.anbieterZeilen} · Sprache offen: ${bericht.spracheOffen} bei ${bericht.titelMitOffen} Titeln`)
  for (const [k, v] of Object.entries(bericht.jeUrsacheUndGrund)) console.log(`  ${k.padEnd(10)} ${v}`)
  console.log('\nJe Ursache und Anbieter:')
  for (const [k, v] of Object.entries(bericht.jeAnbieter)) console.log(`  ${String(v).padStart(5)}  ${k}`)
  console.log('\nJe Ursache und Herkunft:')
  for (const [k, v] of Object.entries(bericht.jeHerkunft)) console.log(`  ${String(v).padStart(5)}  ${k}`)
  if (args.includes('--liste')) {
    console.log('\nZeilen:')
    for (const z of sicht) console.log(`${z.ursache}${z.grund ? ':' + z.grund : ''}\t${z.titel}\t${z.name}\t${z.anbieter}\t${z.zugang}\t${z.herkunft}\t${z.url}`)
  }
}

if (process.argv[1]?.endsWith('sprache-offen-inventur.ts')) main()
