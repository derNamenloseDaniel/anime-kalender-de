/* Mausklick in Playwright-Tests auf einen Knopf, der noch einblendet: erst wenn er oben liegt und sich seine Lage nicht mehr ändert. */
import assert from 'node:assert/strict'

export const KLICK_FRIST_MS = 3000
const ABSTAND_MS = 100

/** Mitte des Knopfs und ob dort wirklich er liegt. */
const lage = (selektor) =>
  `(() => { const e = document.querySelector(${JSON.stringify(selektor)}); if (!e) return null
    const r = e.getBoundingClientRect(); const x = r.x + r.width / 2; const y = r.y + r.height / 2
    return { x, y, oben: document.elementFromPoint(x, y) === e || e.contains(document.elementFromPoint(x, y)) } })()`

export async function klick(seite, selektor, name, frist = KLICK_FRIST_MS) {
  const ende = Date.now() + frist
  let vorher = null
  for (;;) {
    const p = await seite.evaluate(lage(selektor))
    if (p?.oben && vorher?.oben && p.x === vorher.x && p.y === vorher.y) return seite.mouse.click(p.x, p.y)
    if (Date.now() >= ende) {
      assert.ok(p, `${name}: Knopf ${selektor} fehlt`)
      assert.ok(p.oben, `${name}: ${selektor} liegt nicht oben (Überlagerung)`)
      assert.fail(`${name}: ${selektor} kommt nicht zur Ruhe`)
    }
    vorher = p
    await seite.waitForTimeout(ABSTAND_MS)
  }
}
