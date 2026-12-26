/**
 * Tägliche Prüfung der Handlungssätze (`check:bestand`, 26.12.2026): Welcher Titel (Anime oder Cartoon) kam neu und hat keinen eigenen Satz, und
 * welcher Suchbefund aus `data/handlung-offen.json` ist wieder fällig? Je Fall eine Zeile „⚠ WARNUNG“ mit Titel und Kennung; `tools/commit-data.sh`
 * zeigt sie als Anmerkung des Laufs, dazu meldet das Mängel-Register die Kennung als „Mängel neu: handlung-satz“.
 *
 * Nur Warnung (Exit 0): Sammler bringen täglich neue Titel, Rot hielte den Bestandsbau an. Darum auch keine Quarantäne-Marke (`melde`): Wäre daneben
 * eine andere Prüfung rot, stellte der Bau einen richtigen Titel zurück. Test mit Wegwerf-Wurzel: `check-handlung-offen.ts`.
 *
 * Aufruf: npx tsx pipeline/check-handlung-offen-bestand.ts [--heute JJJJ-MM-TT]
 */
import { todayIso } from '../shared/time.ts'
import type { Release, Title } from '../shared/types.ts'
import { faelligeOffene, HANDLUNG_OFFEN_DATEI, type OffenListe } from '../tools/handlung-offen.mjs'
import { kennungenMitSatz, ordneOhneSatz, VORRAT_DATEI, type Vorrat } from './lib/handlung-ohne-satz.ts'
import { ladeSaetze } from './lib/handlung-satz.ts'
import { readJson } from './lib/util.ts'

/** Mehr Titel nennt eine Zeile nicht; die Zahl davor zählt alle. */
const HOECHSTENS = 20
const nachHeute = process.argv.indexOf('--heute')
const heute = nachHeute > 0 ? process.argv[nachHeute + 1]! : todayIso()

const anime = readJson<Title[]>('public/data/titles.json', [])
const cartoons = readJson<Title[]>('public/data/cartoons.json', [])
const offen = readJson<OffenListe>(HANDLUNG_OFFEN_DATEI, {})
const vorrat = readJson<Vorrat>(VORRAT_DATEI, { stand: '', start: 0, offen: [] })
const nachId = new Map([...anime, ...cartoons].map((t) => [t.id, t]))

const name = (id: number, zusatz = ''): string => {
  const t = nachId.get(id)
  return `${t?.titleDe ?? t?.titleEn ?? t?.titleRomaji ?? offen[id]?.titel ?? '?'} (${id}${zusatz})`
}

function warne(was: string, teile: string[]): void {
  if (!teile.length) return
  const rest = teile.length > HOECHSTENS ? `, … +${teile.length - HOECHSTENS}` : ''
  console.log(`  ⚠ WARNUNG ${was}: ${teile.length}: ${teile.slice(0, HOECHSTENS).join(', ')}${rest}`)
}

if (!anime.length || !cartoons.length) {
  console.log(`  ⚠ WARNUNG Handlungssatz: ${anime.length} Anime und ${cartoons.length} Cartoons gelesen, nichts geprüft`)
} else {
  const stand = ordneOhneSatz([...nachId.keys()], kennungenMitSatz(ladeSaetze()), vorrat.offen, offen)
  const faellig = faelligeOffene(offen, heute, readJson<Release[]>('public/data/releases.json', []), readJson('public/data/news.json', []))
  const ohne = stand.neu.length + stand.vorrat.length + stand.gesucht.length
  console.log(`Handlungssatz: ${ohne} von ${nachId.size} Titeln ohne eigenen Satz (${stand.neu.length} neu, ${stand.vorrat.length} aus dem Vorrat von ${vorrat.start}, ${stand.gesucht.length} vergeblich gesucht)`)
  warne('Neuer Titel ohne Handlungssatz (Rezept .claude/handgriffe/handlung/)', stand.neu.map((id) => name(id)))
  warne('Handlung erneut suchen', stand.gesucht.filter((id) => faellig.has(id)).map((id) => name(id, `, ${faellig.get(id)}`)))
  warne(`Handlungssatz vorhanden, Eintrag in ${HANDLUNG_OFFEN_DATEI} streichen`, stand.erledigt.map((id) => name(id)))
}
console.log('VERSTÖSSE: 0')
