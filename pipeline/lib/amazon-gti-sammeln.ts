import { resolve } from 'node:path'
import { ROOT, log } from './util.ts'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { adressKern } from './dub-confirmed.ts'
import { type Pruefung } from './pruefungen-hilfen.ts'

export function sammleAmazonGti({ pruefungen, TROCKEN }: {
  pruefungen: Pruefung[]
  TROCKEN: boolean
}) {
  const datei = resolve(ROOT, 'data/amazon-gti-belegt.json')
  const bisher = existsSync(datei) ? (JSON.parse(readFileSync(datei, 'utf8')) as Record<string, string>) : {}
  let neu = 0
  for (const p of pruefungen) {
    const gti = /\bgti=(amzn1\.dv\.gti\.[0-9a-f-]{36})/.exec(p.notiz ?? '')?.[1]
    const kennung = String(p.seiten_kennung ?? '').trim()
    if (p.plattform !== 'primevideo' || !gti || !/^[A-Z0-9]{10,26}$/i.test(kennung)) continue
    const k = adressKern(`https://www.amazon.de/dp/${kennung}`)
    if (bisher[k] === gti) continue
    bisher[k] = gti
    neu++
  }
  if (neu && !TROCKEN) {
    writeFileSync(datei, JSON.stringify(bisher, null, 2) + '\n')
    log(`${neu} Amazon-Seiten mit abgelesener gti`)
  }
}
