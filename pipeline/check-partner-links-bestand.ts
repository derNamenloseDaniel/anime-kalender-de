/**
 * Bestandswache: **Kein Link läuft über einen Partner-Rechner.** Die Seite ist nichtkommerziell, fremde Partnerkennungen gehören nicht in unsere Links.
 * Anlass (28.12.2026): Kauflinks aus JustWatch liefen über awin1.com (bücher.de) und tradedoubler.com (Hugendubel).
 * Geprüft wird jede Adresse in den Titeldateien und Terminen. Eine einzige Ausnahme: Awins `pclick.php` für bücher.de (`m=14584`) nennt sein Ziel nicht;
 * sie wird gezählt und gemeldet. Jeder andere Partner-Rechner ist rot: Ziel in `stripAffiliate` herauslösen oder hier mit Grund ausnehmen.
 * Rot bei einer leeren Datei. Test: `check-partner-links.ts`.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { meldeTitel } from './lib/quarantaene.ts'
import { ROOT } from './lib/util.ts'

const TITELDATEIEN = ['titles', 'titles-core', 'cartoons', 'animationsfilme', 'ohne-synchro', 'releases']

/* Partnernetze (Awin, Tradedoubler, CJ, Rakuten, Impact, Adcell, Belboon, financeAds, Webgains, Skimlinks, ShareASale, Partnerize) und Kurzlinks, die eine Kennung verbergen. */
const PARTNER = /(?:^|\.)(?:awin1\.com|awin\.com|tradedoubler\.com|anrdoezrs\.net|dpbolvw\.net|jdoqocy\.com|tkqlhce\.com|kqzyfj\.com|linksynergy\.com|sjv\.io|pxf\.io|evyy\.net|adcell\.com|adcell\.de|belboon\.de|financeads\.net|webgains\.com|redirectingat\.com|shareasale\.com|zanox\.com|prf\.hn|tidd\.ly|amzn\.to|partner\.jpc\.de)$/i

export function istPartnerLink(adresse: string): 'offen' | 'partner' | undefined {
  if (!URL.canParse(adresse)) return undefined
  const u = new URL(adresse)
  if (!PARTNER.test(u.hostname)) return undefined
  return u.hostname === 'www.awin1.com' && u.pathname === '/pclick.php' && u.searchParams.get('m') === '14584' ? 'offen' : 'partner'
}

/** Jede Zeichenkette eines Eintrags, die eine Adresse ist: neue Linkfelder sind damit ohne Nachpflege dabei. */
function* adressen(wert: unknown): Generator<string> {
  if (typeof wert === 'string') {
    if (wert.startsWith('http')) yield wert
  } else if (wert && typeof wert === 'object') {
    for (const teil of Object.values(wert)) yield* adressen(teil)
  }
}

export function main(wurzel: string): number {
  const funde: { id: number; text: string }[] = []
  const leer: string[] = []
  const offen = new Set<string>()
  let alle = 0
  for (const name of TITELDATEIEN) {
    const eintraege = JSON.parse(readFileSync(join(wurzel, 'public', 'data', `${name}.json`), 'utf8')) as { id?: number; titleId?: number }[]
    if (!eintraege.length) leer.push(name)
    for (const e of eintraege) {
      const id = (e.titleId ?? e.id)!
      for (const adresse of adressen(e)) {
        alle++
        const art = istPartnerLink(adresse)
        if (art === 'offen') offen.add(adresse)
        else if (art) funde.push({ id, text: `${name} ${id}: ${adresse}` })
      }
    }
  }
  meldeTitel(funde.map((f) => f.id), 'partner-links', 'Link läuft über einen Partner-Rechner')
  for (const f of funde.slice(0, 20)) console.error(`  ✖ ${f.text}`)
  for (const name of leer) console.error(`  ✖ public/data/${name}.json ist leer`)
  if (offen.size) console.log(`  ⚠ WARNUNG: ${offen.size} Adressen bei bücher.de laufen über awin1.com und nennen ihr Ziel nicht`)
  if (!funde.length && !leer.length) console.log(`  ✓ ${alle} Adressen, keine weitere läuft über einen Partner-Rechner`)
  console.log(`VERSTÖSSE: ${funde.length + leer.length}`)
  return funde.length || leer.length ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1]!).href) {
  process.exit(main(process.argv[2] ?? ROOT))
}
