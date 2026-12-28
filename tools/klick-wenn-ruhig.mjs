/* Mausklick in Playwright-Tests auf einen Knopf, der noch einblendet: erst wenn er oben liegt, seine Lage sich nicht mehr ändert und keine Einblendung mehr aussteht. */
import assert from 'node:assert/strict'

export const KLICK_FRIST_MS = 3000
const ABSTAND_MS = 100

/**
 * Mitte des Knopfs, ob dort wirklich er liegt und ob er oder ein Elternteil noch einblendet. Unter Last beginnt eine
 * Einblendung verspätet: Davor steht der Knopf still, wäre aber gleich woanders. Endlose Bewegungen zählen nicht.
 */
const lage = (selektor) =>
  `(() => { const e = document.querySelector(${JSON.stringify(selektor)}); if (!e) return null
    const r = e.getBoundingClientRect(); const x = r.x + r.width / 2; const y = r.y + r.height / 2
    const offen = (n) => !!n && (n.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime !== Infinity) || offen(n.parentElement))
    return { x, y, wandert: offen(e), oben: document.elementFromPoint(x, y) === e || e.contains(document.elementFromPoint(x, y)) } })()`

export async function klick(seite, selektor, name, frist = KLICK_FRIST_MS) {
  const ende = Date.now() + frist
  let vorher = null
  for (;;) {
    const p = await seite.evaluate(lage(selektor))
    if (p?.oben && !p.wandert && vorher?.oben && p.x === vorher.x && p.y === vorher.y) return seite.mouse.click(p.x, p.y)
    if (Date.now() >= ende) {
      assert.ok(p, `${name}: Knopf ${selektor} fehlt`)
      assert.ok(p.oben, `${name}: ${selektor} liegt nicht oben (Überlagerung)`)
      assert.fail(`${name}: ${selektor} kommt nicht zur Ruhe`)
    }
    vorher = p
    await seite.waitForTimeout(ABSTAND_MS)
  }
}
