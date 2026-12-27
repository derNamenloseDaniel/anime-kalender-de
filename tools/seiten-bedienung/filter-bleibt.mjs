/**
 * Ein Filter, am Handy im Filterfenster gewählt, bleibt nach dem Schließen (`web/src/lib/use-verlauf-eintrag.ts`), geprüft im Browser an der
 * gebauten Seite: Datenbank und Woche, je mit „Fertig“, Tippen daneben, Escape und Zurück. Danach führt ein Zurück nach „Fertig“ in der
 * Datenbank auf die Liste vor der Wahl.
 */
import { laden, neueSeite, ruhe, vermerkt } from './seite.mjs'

/** Eine Wahl, die es in beiden Fenstern gibt und die nicht von den Daten abhängt. */
const CHIP = /^ab 12/
const KNOPF = '[role=toolbar] button[aria-controls="ak-filter"]'
const FENSTER = '#ak-filter'

export const WEGE = {
  Fertig: (seite) => seite.locator(`${FENSTER} button`).filter({ hasText: /^Fertig$/ }).tap(),
  'Tippen daneben': (seite) => seite.touchscreen.tap(195, 20),
  Escape: (seite) => seite.keyboard.press('Escape'),
  Zurück: (seite) => seite.goBack(),
}

/** Läuft in der Seite: Adresse, gezählte Filter am Knopf und ob das Fenster offen ist. */
const lageImBrowser = ([knopf, fenster]) => ({
  adresse: location.pathname + location.hash,
  filter: Number(/\((\d+)\)/.exec(document.querySelector(knopf)?.getAttribute('aria-label') ?? '')?.[1] ?? 0),
  offen: Boolean(document.querySelector(fenster)),
})
const lage = (seite) => seite.evaluate(lageImBrowser, [KNOPF, FENSTER])

const abwarten = async (seite) => {
  await ruhe(seite)
  await seite.waitForTimeout(300)
}

/** Öffnen, wählen, auf dem genannten Weg schließen; `danach` ist die Lage nach einem weiteren Zurück. */
async function gehe(seite, start, weg) {
  await laden(seite, start)
  const vorher = await lage(seite)
  await seite.locator(KNOPF).tap()
  await seite.locator(`${FENSTER} button`).filter({ hasText: CHIP }).first().tap()
  await seite.waitForFunction(([knopf, alt]) => document.querySelector(knopf)?.getAttribute('aria-label') !== alt, [KNOPF, 'Filter']).catch(vermerkt('Wahl zählt nicht'))
  const gewaehlt = await lage(seite)
  await WEGE[weg](seite)
  await abwarten(seite)
  const zu = await lage(seite)
  if (weg !== 'Fertig' || gewaehlt.adresse === vorher.adresse) return { vorher, gewaehlt, zu }
  await seite.goBack()
  await abwarten(seite)
  return { vorher, gewaehlt, zu, danach: await lage(seite) }
}

/** Die Verstöße eines Wegs aus den gemessenen Lagen; rein gerechnet. */
export function urteile(wo, weg, { vorher, gewaehlt, zu, danach }) {
  if (gewaehlt.filter <= vorher.filter) return [{ art: 'Werkzeug', text: `Filterfenster ${wo}: die Wahl zählt nicht, nichts geprüft` }]
  const funde = []
  const melde = (text) => funde.push({ art: 'Merken', text: `Filterfenster ${wo}: ${text}` })
  if (zu.offen) melde(`nach ${weg} noch offen`)
  if (zu.filter !== gewaehlt.filter || zu.adresse !== gewaehlt.adresse) melde(`Filter nach ${weg} weg (${gewaehlt.filter} → ${zu.filter}, ${gewaehlt.adresse} → ${zu.adresse})`)
  if (danach && (danach.adresse !== vorher.adresse || danach.filter !== vorher.filter)) melde(`Zurück nach ${weg} führt auf ${danach.adresse} statt ${vorher.adresse}`)
  return funde
}

async function einWeg(browser, dist, wo, start, weg) {
  const { kontext, seite } = await neueSeite(browser, { dist, breite: 390 })
  try {
    return urteile(wo, weg, await gehe(seite, start, weg))
  } catch (e) {
    return [{ art: 'Werkzeug', text: `Filterfenster ${wo}, ${weg}: ${e.message.split('\n')[0]}` }]
  } finally {
    await kontext.close()
  }
}

/** Je Weg eine frische Seite, damit kein Filter aus dem Speicher mitzählt; die vier Wege einer Ansicht laufen nebeneinander. */
export async function pruefeFilterBleibt(browser, dist, ansichten = { Datenbank: '#/datenbank', Woche: '#/woche' }) {
  const funde = []
  for (const [wo, start] of Object.entries(ansichten)) funde.push(...(await Promise.all(Object.keys(WEGE).map((weg) => einWeg(browser, dist, wo, start, weg)))).flat())
  return funde
}
