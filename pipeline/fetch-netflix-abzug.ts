/**
 * **Netflix-Abzüge holen und zuordnen** (28.12.2026, Issue 8582), nach `fetch-rohfolgen.ts`.
 *
 * Holt die Abzüge, die seit dem letzten Lauf ankamen (`?abzug=1`), hält sie ohne Beschreibung in `data/netflix-abzug.json` und ordnet
 * **alle** gespeicherten neu zu: Wird der Zuordner oder unser Bestand besser, braucht es keinen neuen Durchgang. Sicheres kommt nach
 * `data/prime-zugeordnet.json`, jedes Urteil samt Grund nach `data/netflix-abzug-zuordnung.json` (gelesen von `check-netflix-abzug-liste.ts`).
 * Die einzelnen Meldungen gehen unverändert über `fetch-rohfolgen.ts` und `fetch-pruefungen.ts`.
 *
 * Aufruf: `npm run data:netflix-abzug`
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { ohneBeiwerk, type NetflixAbzug } from '../shared/netflix-abzug.ts'
import { abzugText, ersetzeAbzugEintraege, verschiebeAbgewiesene, werteAbzuegeAus, type AbzugDatei } from './lib/netflix-abzug-ertrag.ts'
import type { AbzugBestand, BestandTitel } from './lib/netflix-abzug-bestand.ts'
import type { Zugeordnet } from './lib/rohfolgen-abschluss.ts'
import { log, readJson, ROOT, warn, writeJson, writeText } from './lib/util.ts'
import { trenneFremdImBestand } from './lib/zuordnung-riegel.ts'

const WORKER = process.env.LAUF_WORKER ?? 'https://newsletter.animekalender.workers.dev'
const TOKEN = process.env.LAUF_TOKEN ?? ''
const ABZUG_DATEI = 'data/netflix-abzug.json'
const LISTE_DATEI = 'data/netflix-abzug-zuordnung.json'
/** Notausgang gegen eine Endlosschleife: 200 Seiten zu 10 Titeln, mehr als Netflix-Titel in unserem Bestand. */
const SEITEN = 200

/** Die Abzüge ab `seit`; `null`: nicht abrufbar (gewarnt) oder der Worker kennt die Route noch nicht. */
async function holeAbzuege(seit: string): Promise<NetflixAbzug[] | null> {
  const aus: NetflixAbzug[] = []
  let nach = ''
  for (let seite = 0; seite < SEITEN; seite++) {
    const r = await fetch(`${WORKER}/pruefung?abzug=1&seit=${encodeURIComponent(seit)}&nach=${encodeURIComponent(nach)}`, { headers: { Authorization: `Bearer ${TOKEN}` } })
    if (!r.ok) {
      warn(`Netflix-Abzüge nicht abrufbar: HTTP ${r.status}`)
      process.exitCode = 1
      return null
    }
    const { abzuege, weiter } = (await r.json()) as { abzuege?: NetflixAbzug[]; weiter?: string | null }
    if (!abzuege) {
      log('Netflix-Abzüge: Der Worker kennt die Route noch nicht (Deploy steht aus)')
      return null
    }
    aus.push(...abzuege)
    if (!weiter) return aus
    nach = weiter
  }
  warn('Netflix-Abzüge: die Seitengrenze greift, der Rest fehlt in diesem Lauf')
  process.exitCode = 1
  return aus
}

const ladeBestand = (): AbzugBestand => ({
  titles: readJson<BestandTitel[]>('public/data/titles.json', []),
  cartoons: readJson<BestandTitel[]>('public/data/cartoons.json', []),
  reihen: readJson('public/data/franchises.json', {}),
  folgenVon: (id) => readJson<{ f?: [number, string][] }>(`public/data/folgen/${id}.json`, {}).f ?? [],
  cartoonFolgen: readJson('data/cartoon-folgen.json', {}),
})

function ordneZu(abzuege: AbzugDatei): void {
  const ertrag = werteAbzuegeAus(abzuege, ladeBestand())
  const { eigene, abgewiesen } = trenneFremdImBestand(ertrag.eintraege)
  const gruende = new Map(abgewiesen.map((a) => [a.url, a.grund]))
  const liste = verschiebeAbgewiesene(ertrag.liste, eigene, ertrag.eintraege, (url) => gruende.get(url) ?? 'Adresse gehört einem anderen Titel')
  writeJson('data/prime-zugeordnet.json', ersetzeAbzugEintraege(readJson<Record<string, Zugeordnet>>('data/prime-zugeordnet.json', {}), eigene))
  writeJson(LISTE_DATEI, liste, true)
  log(`Netflix-Abzüge: ${Object.keys(abzuege).length} Titel, ${liste.zugeordnet.length} Staffeln zugeordnet, ${liste.offen.length} offen, ${Object.keys(eigene).length} Einträge`)
  for (const o of liste.offen) log(`  offen: ${o.serientitel ?? o.reihe}, ${o.ueberschrift ?? `Staffel ${o.seasonId}`} (${o.folgen} Folgen): ${o.grund}`)
}

async function main(): Promise<void> {
  if (!TOKEN) return warn('LAUF_TOKEN fehlt — Netflix-Abzüge nicht geholt.')
  const abzuege = readJson<AbzugDatei>(ABZUG_DATEI, {})
  const seit = Object.values(abzuege).reduce((am, a) => ((a.am ?? '') > am ? a.am! : am), '')
  const neue = await holeAbzuege(seit)
  for (const a of neue ?? []) abzuege[a.reihe] = ohneBeiwerk(a)
  if (!Object.keys(abzuege).length) return log('Netflix-Abzüge: keine')
  if (neue?.length || !existsSync(resolve(ROOT, ABZUG_DATEI))) writeText(ABZUG_DATEI, abzugText(abzuege))
  ordneZu(abzuege)
}

await main()
