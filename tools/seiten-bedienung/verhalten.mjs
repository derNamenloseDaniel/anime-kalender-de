/**
 * Verhalten über mehrere Schritte: Zurück-Taste, Escape mit Fokus, Kalender-Zeichen nur für Künftiges, Merken über Neuladen und gleiches
 * Ergebnis in „Verpasst?“ auf Handy und PC.
 */
import { readFile } from 'node:fs/promises'
import { laden, neueSeite, ruhe, vermerkt } from './seite.mjs'

const PANEL = '[data-panel="titel"]'

/** Die Ansicht einer Adresse: aus der Raute, sonst aus dem Pfad (`/datenbank/`). */
export function ansichtVon(adresse) {
  const u = new URL(adresse, 'http://ak.test/')
  return /^#\/?([a-z]+)/.exec(u.hash)?.[1] ?? u.pathname.split('/')[1] ?? ''
}

/** Zurück führt zur vorigen Ansicht. */
export async function pruefeZurueck(seite, adressen) {
  const funde = []
  await laden(seite, adressen[0])
  let vorige = adressen[0]
  for (const adresse of adressen.slice(1)) {
    await seite.evaluate((a) => { location.hash = a }, adresse)
    await ruhe(seite)
    await seite.goBack()
    await ruhe(seite)
    const hier = ansichtVon(seite.url()) || 'woche'
    if (hier !== ansichtVon(vorige)) funde.push({ art: 'Zurück', text: `nach ${adresse} führt Zurück auf ${hier} statt ${vorige}` })
    await seite.evaluate((a) => { location.hash = a }, adresse)
    await ruhe(seite)
    vorige = adresse
  }
  return funde
}

/** Escape schließt das Panel, der Fokus landet nicht im Nichts eines versteckten Elements. */
export async function pruefeEscape(seite, adresse) {
  await laden(seite, adresse)
  if (!(await seite.locator(PANEL).count())) return []
  await seite.keyboard.press('Escape')
  await ruhe(seite)
  await seite.waitForTimeout(300)
  if (await seite.locator(PANEL).count()) return [{ art: 'Escape', text: 'Titelpanel bleibt nach Escape offen' }]
  const verloren = await seite.evaluate(() => {
    const f = document.activeElement
    return f && f !== document.body && !f.getClientRects().length
  })
  return verloren ? [{ art: 'Fokus', text: 'nach Escape liegt der Fokus auf einem unsichtbaren Element' }] : []
}

/** Die frühesten Starttage der Termine einer Kalenderdatei (`JJJJMMTT`). */
export const icsTage = (text) => [...text.matchAll(/^DTSTART[^:\r\n]*:(\d{8})/gm)].map((m) => m[1])

/** Jeder Kalender-Knopf im Panel liefert eine Datei, deren Termine alle nach heute liegen. */
export async function pruefeKalenderZeichen(seite, adresse, heute) {
  const funde = []
  await laden(seite, adresse)
  const knoepfe = seite.locator(`${PANEL} button[aria-label^="In den Kalender"]:visible`)
  const zahl = Math.min(await knoepfe.count(), 2)
  for (let i = 0; i < zahl; i += 1) {
    if (i > 0) await laden(seite, adresse)
    const wo = `${await knoepfe.nth(i).getAttribute('aria-label')} (${adresse.replace('#/datenbank?t=', 'Titel ')})`
    try {
      await knoepfe.nth(i).click()
      const datei = seite.waitForEvent('download', { timeout: 3000 })
      datei.catch(vermerkt('kein Download'))
      await seite.locator('button:text-is("Kalenderdatei (.ics)")').click()
      const tage = icsTage(await readFile(await (await datei).path(), 'utf8'))
      if (!tage.length || tage.some((t) => t <= heute.replaceAll('-', ''))) funde.push({ art: 'Kalender-Zeichen', text: `${wo}: Datei ohne künftigen Termin (${tage.slice(0, 3).join(', ') || 'leer'})` })
    } catch (e) {
      funde.push({ art: 'Kalender-Zeichen', text: `${wo} liefert keine Kalenderdatei: ${e.message.split('\n')[0]}` })
    }
  }
  return funde
}

const zustand = () => ({
  favoriten: localStorage.getItem('favorites'),
  gesehen: localStorage.getItem('gesehenBis'),
  hash: location.hash,
  gedrueckt: [...document.querySelectorAll('[aria-pressed="true"]')].map((e) => e.getAttribute('aria-label') || e.textContent.trim()).sort(),
})

/** Favorit und „gesehen“ per Klick setzen, Filter über die Adresse; nach dem Neuladen steht alles wieder so da. */
export async function pruefeMerken(seite, titelId) {
  const funde = []
  await laden(seite, `#/datenbank?t=${titelId}`)
  const stern = seite.locator(PANEL).getByRole('button', { name: 'Merken', exact: true }).first()
  if (!(await stern.count())) return [{ art: 'Merken', text: `Titel ${titelId}: kein Favoriten-Knopf im Panel` }]
  await stern.click()
  const zahl = seite.locator(`${PANEL} input[type="number"]`).first()
  if (await zahl.count()) await zahl.fill('1')
  else await seite.locator(`${PANEL} label:has-text("Gesehen") input[type="checkbox"]`).first().check().catch(vermerkt(`Titel ${titelId}: kein Gesehen-Haken`))
  await laden(seite, '#/datenbank?fsk=12&sort=titel')
  const vorher = await seite.evaluate(zustand)
  await seite.reload()
  await ruhe(seite)
  const nachher = await seite.evaluate(zustand)
  for (const [k, v] of Object.entries(vorher)) if (JSON.stringify(v) !== JSON.stringify(nachher[k])) funde.push({ art: 'Merken', text: `${k} nach Neuladen anders: ${JSON.stringify(v)} → ${JSON.stringify(nachher[k])}` })
  await laden(seite, `#/datenbank?t=${titelId}`)
  if (!(await seite.locator(PANEL).getByRole('button', { name: 'Gemerkt', exact: true }).count())) funde.push({ art: 'Merken', text: `Titel ${titelId}: Favorit nach Neuladen nicht markiert` })
  return funde
}

/** Die Zeilen von „Verpasst?“ als Liste der Überschriften. */
const verpasstZeilen = () => [...document.querySelectorAll('main h2, main h3')].map((e) => e.textContent.trim())

export async function pruefeVerpasstGleich(browser, dist, favoriten) {
  const speicher = { favorites: JSON.stringify(favoriten) }
  const ergebnis = []
  for (const breite of [390, 1280]) {
    const { kontext, seite } = await neueSeite(browser, { dist, breite, speicher })
    await laden(seite, '#/verpasst')
    ergebnis.push(await seite.evaluate(verpasstZeilen))
    await kontext.close()
  }
  const [handy, pc] = ergebnis
  return JSON.stringify(handy) === JSON.stringify(pc) ? [] : [{ art: 'Verpasst', text: `Handy und PC verschieden: ${handy.length} gegen ${pc.length} Überschriften (${handy.filter((z) => !pc.includes(z)).slice(0, 3).join(' | ')} / ${pc.filter((z) => !handy.includes(z)).slice(0, 3).join(' | ')})` }]
}
