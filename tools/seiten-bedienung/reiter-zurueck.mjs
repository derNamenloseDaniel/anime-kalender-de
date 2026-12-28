/**
 * Zurück führt durch die Reiter, wie sie angetippt wurden (`navigiere` in `web/src/lib/router.ts`), geprüft im Browser an der gebauten Seite:
 * Datenbank → News → Saison → Kalender und dreimal zurück, danach steht die Datenbank an ihrer alten Stelle. Suche und Filter legen
 * dazwischen keinen Schritt an, und Zurück schließt das Titel-Panel, statt den Reiter zu verlassen.
 * `pruefeZurueck` (`verhalten.mjs`) schreibt die Raute selbst und sieht nicht, was ein Tipp auf den Reiter anlegt.
 */
import { laden, ruhe } from './seite.mjs'
import { ansichtVon } from './verhalten.mjs'

export const WEG = [['News', 'news'], ['Saison', 'saison'], ['Kalender', 'woche']]
const STELLE = 1500
const SPIEL = 2
const PANEL = '[data-panel="titel"]'

const lage = async (seite) => {
  const [y, laenge] = await seite.evaluate(() => [Math.round(scrollY), history.length])
  return { ansicht: ansichtVon(seite.url()), y, laenge }
}

const abwarten = async (seite) => {
  await ruhe(seite)
  await seite.waitForTimeout(500)
}

/** Tippt in die Suche; am Handy steckt das Feld hinter der Lupe, dort bleibt dieser Teil aus. */
async function sucheTippen(seite) {
  const feld = seite.locator('input[type="search"]').filter({ visible: true }).first()
  if (!(await feld.count())) return undefined
  await feld.click()
  const vorher = await lage(seite)
  await seite.keyboard.type('one', { delay: 100 })
  await abwarten(seite)
  const nachher = await lage(seite)
  await feld.fill('')
  await abwarten(seite)
  return nachher.laenge - vorher.laenge
}

async function titelAufUndZurueck(seite) {
  await seite.locator('main .ak-oeffnen').first().evaluate((k) => k.click())
  await seite.locator(PANEL).first().waitFor()
  await abwarten(seite)
  await seite.goBack()
  await abwarten(seite)
  return { offen: (await seite.locator(PANEL).count()) > 0, ansicht: ansichtVon(seite.url()) }
}

/** Die Verstöße aus den gemessenen Lagen; rein gerechnet. */
export function urteile({ suche, titel, start, hin, zurueck }) {
  const funde = []
  const melde = (text) => funde.push({ art: 'Zurück', text })
  if (suche) melde(`Suche in der Datenbank legt Schritte im Verlauf an: ${suche} für drei Buchstaben`)
  if (titel.offen) melde('Titel-Panel bleibt nach Zurück offen')
  if (titel.ansicht !== 'datenbank') melde(`Titel in der Datenbank, Zurück: steht in ${titel.ansicht || 'nichts'}`)
  const soll = [...hin.slice(0, -1).map((l) => l.ansicht).reverse(), 'datenbank']
  const ist = zurueck.map((l) => l.ansicht)
  if (ist.join() !== soll.join()) melde(`Reiter ${['datenbank', ...hin.map((l) => l.ansicht)].join(' → ')}, dreimal Zurück: ${ist.map((a) => a || 'Seite verlassen').join(' → ')}`)
  else if (Math.abs(zurueck.at(-1).y - start.y) > SPIEL) melde(`Datenbank nach dreimal Zurück bei ${zurueck.at(-1).y} statt ${start.y}`)
  return funde
}

export async function pruefeReiterZurueck(seite, adresse = '#/datenbank') {
  await laden(seite, adresse)
  const suche = await sucheTippen(seite)
  const titel = await titelAufUndZurueck(seite)
  await laden(seite, adresse)
  await seite.evaluate((ziel) => scrollTo({ top: ziel, behavior: 'instant' }), STELLE)
  await seite.waitForTimeout(200)
  const start = await lage(seite)
  if (start.y <= SPIEL) return [{ art: 'Werkzeug', text: 'Reiter und Zurück: die Datenbank lässt sich nicht scrollen, nichts geprüft' }]
  const hin = []
  for (const [name, ansicht] of WEG) {
    await seite.locator('header nav').getByText(name, { exact: true }).filter({ visible: true }).first().click()
    await abwarten(seite)
    hin.push(await lage(seite))
    if (hin.at(-1).ansicht !== ansicht) return [{ art: 'Werkzeug', text: `Reiter und Zurück: ${name} führt auf ${hin.at(-1).ansicht}, nichts geprüft` }]
  }
  const zurueck = []
  for (let i = 0; i < WEG.length; i += 1) {
    await seite.goBack()
    await seite.waitForTimeout(500)
    zurueck.push(await lage(seite))
    if (seite.url() === 'about:blank') break
  }
  return urteile({ suche, titel, start, hin, zurueck })
}
