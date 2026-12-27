/**
 * Jeder Reiter merkt sich seine Stelle (`web/src/lib/reiter-stelle.ts`), geprüft im Browser an der gebauten Seite: Die Datenbank steht nach einem Ausflug
 * in den Kalender wieder oben; tief in der aufgeklappten Liste steht nach den News dieselbe Karte an derselben Stelle; News beginnt beim ersten
 * Besuch oben; der Kalender springt beim zweiten Besuch nicht noch einmal zu heute.
 */
import { laden, ruhe, vermerkt } from './seite.mjs'

/** So weit scrollt die Prüfung den Kalender: weit genug, dass eine geerbte Stelle in der Datenbank auffällt. */
const KALENDER_Y = 700
const SPIEL = 2

/** Läuft in der Seite: Rollstand, Zahl der Karten und die erste Karte unter der Kopfleiste samt Abstand. */
function lageImBrowser() {
  const kopf = document.querySelector('header')?.getBoundingClientRect().height ?? 0
  const karten = [...document.querySelectorAll('main .ak-oeffnen')]
  const erste = karten.find((k) => k.parentElement.getBoundingClientRect().bottom > kopf + 1)
  return { y: Math.round(scrollY), karten: karten.length, karte: erste?.textContent.trim() ?? '', abstand: erste ? Math.round(erste.parentElement.getBoundingClientRect().top) : 0 }
}

async function wechsle(seite, name) {
  await seite.locator('header nav').getByText(name, { exact: true }).filter({ visible: true }).first().click()
  await ruhe(seite)
  /* Der Sprung zu heute und das Nachreichen der Karten kommen erst nach dem ersten Bild. */
  await seite.waitForTimeout(600)
  await seite.waitForFunction(() => !document.querySelector('[data-karte][aria-hidden]')).catch(vermerkt('Karten bleiben Platzhalter'))
}

const rolle = async (seite, y) => {
  await seite.evaluate((ziel) => scrollTo({ top: ziel, behavior: 'instant' }), y)
  await seite.waitForTimeout(200)
}

/** Klappt die Liste zweimal weiter auf; der Knopf steht als letzter unter den Karten. */
async function klappeAuf(seite) {
  for (let i = 0; i < 2; i += 1) {
    const vorher = await seite.locator('main .ak-oeffnen').count()
    await seite.locator('main button').filter({ hasText: /noch|weitere|mehr/i }).last().click()
    await seite.waitForFunction((n) => document.querySelectorAll('main .ak-oeffnen').length > n, vorher)
  }
}

/** Die Verstöße aus den gemessenen Lagen; rein gerechnet. */
export function urteile({ oben, tief, zurueck, news, kalender }) {
  const funde = []
  const melde = (text) => funde.push({ art: 'Scroll-Stelle', text })
  if (oben.y > SPIEL) melde(`Datenbank oben, Kalender, zurück: steht bei ${oben.y} statt oben`)
  if (news.y > SPIEL) melde(`News beginnt beim ersten Besuch bei ${news.y} statt oben`)
  if (zurueck.karten < tief.karten) melde(`Datenbank nach den News: ${zurueck.karten} statt ${tief.karten} aufgeklappte Karten`)
  if (zurueck.karte !== tief.karte || Math.abs(zurueck.abstand - tief.abstand) > SPIEL) melde(`Datenbank nach den News an anderer Stelle: ${zurueck.y} statt ${tief.y}`)
  if (Math.abs(kalender.nachher - kalender.vorher) > SPIEL) melde(`Kalender beim zweiten Besuch bei ${kalender.nachher} statt ${kalender.vorher}`)
  return funde
}

export async function pruefeScrollStelle(seite, start = '#/datenbank') {
  await laden(seite, start)
  await wechsle(seite, 'Kalender')
  await rolle(seite, KALENDER_Y)
  const vorher = await seite.evaluate(() => Math.round(scrollY))
  if (vorher <= SPIEL) return [{ art: 'Werkzeug', text: 'Scroll-Stelle: der Kalender lässt sich nicht scrollen, nichts geprüft' }]
  await wechsle(seite, 'Datenbank')
  const oben = await seite.evaluate(lageImBrowser)
  await rolle(seite, 0)
  await klappeAuf(seite)
  await rolle(seite, await seite.evaluate(() => Math.round(document.documentElement.scrollHeight * 0.7)))
  const tief = await seite.evaluate(lageImBrowser)
  await wechsle(seite, 'News')
  const news = await seite.evaluate(lageImBrowser)
  await wechsle(seite, 'Datenbank')
  const zurueck = await seite.evaluate(lageImBrowser)
  await wechsle(seite, 'Kalender')
  const nachher = await seite.evaluate(() => Math.round(scrollY))
  return urteile({ oben, tief, zurueck, news, kalender: { vorher, nachher } })
}
