/**
 * **Gemeldete Prime-Termine stehen ganz oben auf der Prüfliste der Erweiterung** (23.12.2026): Nur ein Magazin nennt sie, der Leser
 * auf der verlinkten Seite bestätigt oder widerlegt sie (Kanäle der Kaufbox). `vorrang: 0` sortiert vor alles andere (`akPrimeVergleich`).
 * Aus der Cloud antwortet Amazon mit CAPTCHA, darum liest sie ein Mensch mit der Erweiterung.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ASIN = /\/(?:dp|detail)\/([A-Z0-9]{10,26})/

const lies = (wurzel) => {
  try {
    return JSON.parse(readFileSync(resolve(wurzel, 'public/data/releases.json'), 'utf8'))
  } catch (e) {
    console.log(`Gemeldete Termine: releases.json nicht lesbar (${e.message}), Prüfliste ohne sie`)
    return []
  }
}

/** Trägt die gemeldeten Prime-Releases in `offen` ein (Schlüssel: ASIN); liefert ihre Zahl. */
export function ergaenzeGemeldete(offen, wurzel) {
  let zahl = 0
  let ohneSeite = 0
  for (const r of lies(wurzel)) {
    if (!r.gemeldet || r.platform !== 'primevideo') continue
    const url = r.meldungSeite ?? r.platformUrl
    const asin = ASIN.exec(url ?? '')?.[1]
    if (!asin) {
      ohneSeite++
      continue
    }
    const eintrag = { id: r.titleId, name: r.name, folgen: r.schedule?.episodeCount ?? null, offen: true }
    const bisher = offen[asin]
    offen[asin] = {
      ...bisher,
      titel: bisher?.titel ?? r.name,
      url,
      vorrang: 0,
      erneut: `Nur laut ${r.gemeldet}${r.kanal ? `: Führt ${r.kanal} den Titel?` : '.'} Bitte melden.`,
      eintraege: [...(bisher?.eintraege ?? []).filter((e) => e.id !== r.titleId), eintrag],
    }
    zahl++
  }
  if (ohneSeite) console.log(`  ${ohneSeite} gemeldete Termine ohne Amazon-Seite, nicht auf der Prüfliste`)
  return zahl
}
