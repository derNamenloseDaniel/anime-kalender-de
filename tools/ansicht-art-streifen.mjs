/**
 * Pixelmessung des Art-Streifens am Poster im Detail-Panel (Issue 7914): am Handy (360 px), hell und dunkel, ein Film und eine Serie.
 * Dasselbe Poster einmal mit und einmal ohne Streifen (ausgeblendet): die Pixel außerhalb der Rundung, neben dem Poster und in der Zeile
 * darunter bleiben gleich, die Fläche des Streifens ändert sich. Dazu die Lage (bündig mit Unterkante und Seiten) und der Klick in der
 * Streifenmitte, der das Poster treffen muss. Fremde Bilder werden durch eine einfarbige Fläche ersetzt.
 */
import { pixelFehler } from './abzeichen-urteil.mjs'

const BREITE = 360
/** The Irregular at Magic High School: Film (8035) und Serie (7025). */
export const TITEL = [
  ['Film', 8035],
  ['Serie', 7025],
]
const COVER = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="180"><rect width="120" height="180" fill="#3a7a8a"/></svg>'

/** Lage und Klickziel. `p`, `s`: { l, t, r, b } von Poster und Streifen; `klick`: die Streifenmitte trifft das Poster. */
export function lageFehlerStreifen({ p, s, klick }) {
  const fehler = []
  if (Math.abs(s.b - p.b) > 0.5) fehler.push(`Unterkante ${s.b - p.b} px neben dem Poster`)
  if (Math.abs(s.l - p.l) > 0.5) fehler.push(`linke Kante ${s.l - p.l} px neben dem Poster`)
  if (Math.abs(s.r - p.r) > 0.5) fehler.push(`rechte Kante ${s.r - p.r} px neben dem Poster`)
  if (!klick) fehler.push('der Klick in der Streifenmitte trifft nicht das Poster')
  return fehler
}

/** Messpunkte im Ausschnitt; `rand` ist der Abstand des Ausschnitts um das Poster. */
export function punkteStreifen(breite, hoehe, rand) {
  const l = rand
  const r = rand + breite - 1
  const u = rand + hoehe - 1
  const mitte = rand + Math.round(breite / 2)
  return {
    gleich: [
      ['außerhalb der Rundung unten links', l, u],
      ['außerhalb der Rundung unten rechts', r, u],
      ['Zeile unter dem Poster (links)', l + 6, u + 4],
      ['Zeile unter dem Poster (Mitte)', mitte, u + 4],
      ['Zeile unter dem Poster (rechts)', r - 6, u + 4],
      ['neben dem Poster links', l - 4, u - 12],
      ['neben dem Poster rechts', r + 4, u - 12],
    ],
    sichtbar: [l + 6, u - 4],
  }
}

/** Läuft im Browser. */
function lage() {
  const poster = document.querySelector('[data-poster]')
  const streifen = document.querySelector('[data-titelart]')
  const kante = (e) => {
    const r = e.getBoundingClientRect()
    return { l: r.left, t: r.top, r: r.right, b: r.bottom }
  }
  const s = kante(streifen)
  const treffer = document.elementFromPoint((s.l + s.r) / 2, (s.t + s.b) / 2)
  return { p: kante(poster), s, klick: treffer === poster, wort: streifen.textContent }
}

async function messePoster(seite, lesePixel) {
  await seite.waitForSelector('[data-titelart]', { timeout: 20_000 })
  /* Die Einblendung des Panels abwarten. */
  await seite.waitForTimeout(600)
  const m = await seite.evaluate(lage)
  const rand = 8
  const clip = { x: m.p.l - rand, y: m.p.t - rand, width: m.p.r - m.p.l + 2 * rand, height: m.p.b - m.p.t + 2 * rand }
  const punkte = punkteStreifen(Math.round(m.p.r - m.p.l), Math.round(m.p.b - m.p.t), rand)
  const liste = [...punkte.gleich.map(([, x, y]) => [x, y]), punkte.sichtbar]
  const lies = async () => lesePixel({ png: (await seite.screenshot({ clip })).toString('base64'), punkte: liste })
  const mit = await lies()
  await seite.locator('[data-titelart]').evaluate((e) => {
    e.style.visibility = 'hidden'
  })
  const ohne = await lies()
  const gleich = Object.fromEntries(punkte.gleich.map(([name], i) => [name, [mit[i], ohne[i]]]))
  return { m, fehler: [...lageFehlerStreifen(m), ...pixelFehler({ gleich, sichtbar: [mit.at(-1), ohne.at(-1)] })], anzahl: punkte.gleich.length }
}

function mitCover(antworte) {
  return (route) => (new URL(route.request().url()).hostname === 'ak.test' ? antworte(route) : route.fulfill({ status: 200, contentType: 'image/svg+xml', body: COVER }))
}

/** Beide Themen, beide Titel; druckt die Ergebniszeilen und gibt wahr zurück, wenn etwas rot ist. */
export async function meldeArtStreifen({ chromium, antworte, lesePixel }) {
  const browser = await chromium.launch()
  const fehler = []
  console.log(`\nArt-Streifen am Poster im Panel (${BREITE} px, hell und dunkel)`)
  for (const thema of ['dunkel', 'hell']) {
    for (const [name, ak] of TITEL) {
      const kontext = await browser.newContext({ viewport: { width: BREITE, height: 800 }, isMobile: true, hasTouch: true, colorScheme: thema === 'dunkel' ? 'dark' : 'light' })
      const seite = await kontext.newPage()
      await seite.route('**/*', mitCover(antworte))
      try {
        await seite.goto(`http://ak.test/#/datenbank?t=${ak}`, { waitUntil: 'networkidle' })
        const r = await messePoster(seite, (a) => seite.evaluate(lesePixel, a))
        console.log(`  ${thema} ${name}: „${r.m.wort}“, Unterkante ${r.m.s.b - r.m.p.b} px, Seiten ${r.m.s.l - r.m.p.l}/${r.m.p.r - r.m.s.r} px, ${r.anzahl} Pixel außen und darunter gleich, Klick trifft Poster: ${r.m.klick}: ${r.fehler.length ? 'rot' : 'ok'}`)
        fehler.push(...r.fehler.map((f) => `${thema} ${name}: ${f}`))
      } catch (e) {
        fehler.push(`${thema} ${name}: nicht messbar (${String(e).slice(0, 80)})`)
      }
      await kontext.close()
    }
  }
  await browser.close()
  for (const f of fehler) console.log(`  ✕ ${f}`)
  return fehler.length > 0
}
