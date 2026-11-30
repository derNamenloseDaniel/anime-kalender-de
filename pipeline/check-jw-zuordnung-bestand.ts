/**
 * Bestandsteil der JustWatch-Zuordnung (30.11.2026): die Handliste `data/jw-zuordnung-von-hand.json` gegen die Titel (`pruefeHandliste`) und die Liste „anderes Werk“
 * (`data/jw-namenstreffer-andere-werke.json`) gegen den Abrufbestand — ein Eintrag, dessen Seite JustWatch unter unserer TMDB-Kennung führt und mit deutschem Ton anbietet,
 * ist kein anderes Werk (`widerlegteAndereWerke`). Liest `public/data`, gehört deshalb in `check:bestand`; Regeln und Fälle: `check-jw-handzuordnung.ts`.
 */
import type { Title } from '../shared/types.ts'
import { ladeHandzuordnung, pruefeHandliste } from './lib/jw-handzuordnung.ts'
import { ladeAndereWerke, widerlegteAndereWerke, type BefundMitKennung } from './lib/ohne-weg-andere-werke.ts'
import { melde } from './lib/quarantaene.ts'
import { readJson } from './lib/util.ts'

const titles = [...readJson<Title[]>('public/data/titles.json', []), ...readJson<Title[]>('public/data/cartoons.json', [])]
const tmdb = readJson<Record<string, { tmdbId?: number }>>('data/tmdb-titles.json', {})
const justwatch = readJson<Record<string, BefundMitKennung>>('data/justwatch-audio.json', {})
const tmdbVon = (id: number) => (titles.find((t) => t.id === id) as (Title & { tmdbId?: number }) | undefined)?.tmdbId ?? tmdb[String(id)]?.tmdbId

const hand = ladeHandzuordnung()
const andere = ladeAndereWerke()
const listenFehler = pruefeHandliste(hand, new Set(titles.map((t) => t.id)), andere)
const widerlegt = widerlegteAndereWerke(justwatch, andere, tmdbVon)
if (!hand.length && !andere.length) throw new Error('JustWatch-Zuordnung: beide Listen leer gelesen — Pfad oder Datei prüfen')

for (const f of listenFehler) melde(f.anilistId, 'jw-handliste-bestand', f.text)
for (const e of widerlegt) melde(e.anilistId, 'jw-andere-werke-bestand', `„anderes Werk“ (${e.jwId}) ist falsch: JustWatch führt die Seite unter unserer TMDB-Kennung ${tmdbVon(e.anilistId)} mit deutschem Ton`)

console.log(`JustWatch-Zuordnung: ${hand.length} Handeinträge (${listenFehler.length} Fehler), ${andere.length} Einträge „anderes Werk“ (${widerlegt.length} durch deutsches Angebot unter unserer Kennung widerlegt)`)
for (const f of listenFehler) console.error(`  ✖ ${f.text}`)
for (const e of widerlegt) console.error(`  ✖ Titel ${e.anilistId}: „anderes Werk“ ${e.jwId} (${e.jwPfad}) hat unter unserer TMDB-Kennung ein deutsches Angebot`)
const verstoesse = listenFehler.length + widerlegt.length
console.log(`VERSTÖSSE: ${verstoesse}`)
process.exit(verstoesse ? 1 : 0)
