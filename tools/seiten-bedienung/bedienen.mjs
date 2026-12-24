/* global sessionStorage */
/**
 * Betätigt jedes sichtbare Bedienelement einer Ansicht und prüft, ob sich etwas ändert (Seite, Adresse, Speicher, Fokus, Rollstand,
 * Download, Fenster, Teilen). Gleichartige Wiederholungen (mehr als `JE_ART` mit gleicher Marke und Klasse, etwa Karten einer Liste)
 * werden an drei Stellen geprüft. Ausnahmen ohne Klick: deaktiviert, schon gewählt (`aria-current`, `aria-selected`, gewählter Radio),
 * Texteingaben, Links nach außen (dort zählt nur die Adresse).
 */
import { URSPRUNG, laden, ruhe, vermerkt } from './seite.mjs'

const JE_ART = 6

/** Markiert die Ziele mit `data-ak-n` und beschreibt sie. Bei offenem Dialog oder Titelpanel nur dessen Inhalt. */
export function sammleImBrowser() {
  const ZIELE = 'a[href], button, [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], input[type="checkbox"], input[type="radio"], summary'
  const dialog = [...document.querySelectorAll('[aria-modal="true"]')].at(-1) ?? document.querySelector('[data-panel="titel"]')
  const liste = []
  let n = 0
  for (const el of (dialog ?? document).querySelectorAll(ZIELE)) {
    const traeger = el.matches('input') ? (el.closest('label') ?? el) : el
    const r = traeger.getBoundingClientRect()
    const s = getComputedStyle(traeger)
    if (r.width < 2 || r.height < 2 || s.visibility === 'hidden' || Number(s.opacity) === 0 || el.closest('[inert], [aria-hidden="true"]')) continue
    if (el.disabled || el.closest('[aria-disabled="true"]')) continue
    const gewaehlt = el.getAttribute('aria-current') === 'page' || el.getAttribute('aria-selected') === 'true' || ((el.type === 'radio' || el.getAttribute('role') === 'radio') && (el.checked || el.getAttribute('aria-checked') === 'true'))
    /* Gewählt in einer Auswahlgruppe: ein gedrückter Knopf neben nicht gedrückten. */
    const inGruppe = el.getAttribute('aria-pressed') === 'true' && [...el.parentElement.children].some((k) => k !== el && k.getAttribute('aria-pressed') === 'false')
    el.setAttribute('data-ak-n', String(n))
    const text = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || '').trim().replace(/\s+/g, ' ').slice(0, 40)
    liste.push({ n, name: `${el.tagName.toLowerCase()} „${text}“`, art: `${el.tagName}|${el.getAttribute('role') ?? ''}|${el.getAttribute('class') ?? ''}`, href: el.tagName === 'A' ? el.getAttribute('href') : null, gewaehlt: gewaehlt || inGruppe })
    n += 1
  }
  return liste
}

/** Aus jeder Art höchstens drei Stellen (erste, mittlere, letzte), wenn die Art mehr als `JE_ART` Stück hat. */
export function auswahl(liste, grenze = JE_ART) {
  const arten = new Map()
  for (const z of liste) arten.set(z.art, [...(arten.get(z.art) ?? []), z])
  return [...arten.values()].flatMap((g) => (g.length > grenze ? [g[0], g[g.length >> 1], g.at(-1)] : g)).sort((a, b) => a.n - b.n)
}

export const kennung = (z) => `${z.art}|${z.name.replace(/\d+/g, '#')}`

/** Vor dem Klick: Änderungen am Seitenbaum zählen und den Zustand festhalten. */
function beobachteImBrowser(n) {
  window.__akAenderungen = 0
  window.__akBeobachter?.disconnect()
  window.__akBeobachter = new MutationObserver((m) => {
    /* Fokus-Stile und Blasen am angeklickten Element selbst sind keine Wirkung. */
    window.__akAenderungen += m.filter((x) => !(x.type === 'attributes' && ['data-ak-n', 'style', 'aria-describedby'].includes(x.attributeName)) && !(x.target.closest?.('[role="tooltip"]') || [...x.addedNodes].some((k) => k.getAttribute?.('role') === 'tooltip'))).length
  })
  window.__akBeobachter.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true })
  const el = document.querySelector(`[data-ak-n="${n}"]`)
  const roll = () => [scrollX, scrollY, ...[...document.querySelectorAll('*')].filter((e) => e.scrollTop || e.scrollLeft).map((e) => `${e.scrollTop}/${e.scrollLeft}`)].join(',')
  window.__akRoll = roll
  return { url: location.href, speicher: JSON.stringify(localStorage) + JSON.stringify(sessionStorage), roll: roll(), wirkung: window.__akWirkung, angekreuzt: Boolean(el?.checked) }
}

function geaendertImBrowser({ vorher, n }) {
  const el = document.querySelector(`[data-ak-n="${n}"]`)
  const fokus = document.activeElement
  /* Reiner Hinweisknopf: Die Blase zeigt seine eigene Beschriftung, mehr soll er nicht. */
  const marke = el?.getAttribute('aria-label')
  if (marke && [...document.querySelectorAll('[role="tooltip"]')].some((t) => t.textContent && marke.startsWith(t.textContent.trim().slice(0, 20)))) return true
  return (
    location.href !== vorher.url ||
    window.__akAenderungen > 0 ||
    window.__akWirkung !== vorher.wirkung ||
    JSON.stringify(localStorage) + JSON.stringify(sessionStorage) !== vorher.speicher ||
    Boolean(el?.checked) !== vorher.angekreuzt ||
    window.__akRoll() !== vorher.roll ||
    Boolean(fokus && fokus !== document.body && fokus !== el && !el?.contains(fokus))
  )
}

/** Ein Klick; liefert den Fund oder `null`. */
export async function klickeUndPruefe(seite, ziel) {
  const feld = seite.locator(`[data-ak-n="${ziel.n}"]`)
  /* Ein Schalter im Etikett wird am Etikett getippt, das Eingabefeld selbst ist nur gezeichnet. */
  const el = (await feld.evaluate((e) => e.matches('input') && Boolean(e.closest('label')))) ? feld.locator('xpath=ancestor::label[1]') : feld
  await el.evaluate((e) => e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }))
  const vorher = await seite.evaluate(beobachteImBrowser, ziel.n)
  let download = false
  const beiDownload = () => { download = true }
  seite.once('download', beiDownload)
  try {
    await el.click({ timeout: 2000 })
  } catch (e) {
    const blocker = /<([^>]{0,60})[^\n]*intercepts pointer events/.exec(e.message)
    return { art: 'nicht klickbar', text: `${ziel.name}${blocker ? ` wird von <${blocker[1]}> verdeckt` : ' nimmt keinen Klick an'}` }
  }
  let wirkt = false
  for (const warten of [150, 500, 900]) {
    await seite.waitForTimeout(warten)
    wirkt = download || (await seite.evaluate(geaendertImBrowser, { vorher, n: ziel.n }).catch(() => true))
    if (wirkt) break
  }
  seite.off('download', beiDownload)
  return wirkt ? null : { art: 'ohne Wirkung', text: ziel.name }
}

/** Ein toter Verweis hat keine Adresse; Verweise nach außen werden nicht angeklickt. */
export function linkUrteil(ziel) {
  if (ziel.href === null) return 'klicken'
  if (ziel.href === '' || ziel.href === '#' || /^javascript:/i.test(ziel.href)) return 'tot'
  return /^(https?:|mailto:|webcal:|tel:)/i.test(ziel.href) && !ziel.href.startsWith(URSPRUNG) ? 'aussen' : 'klicken'
}

/**
 * Alle Ziele der Ansicht durchklicken. `vorbereiten` bringt die Seite nach jedem verändernden Klick wieder in den Ausgangszustand
 * (Dialog öffnen o. Ä.); `ende` begrenzt die Zeit, was nicht mehr geprüft wurde, wird gemeldet.
 */
export async function bedieneAnsicht(seite, adresse, { vorbereiten, ende = Infinity, erledigt = new Set() } = {}) {
  const start = async () => {
    await seite.evaluate(() => { localStorage.clear(); sessionStorage.clear() }).catch(vermerkt('Speicher nicht geleert'))
    await laden(seite, adresse)
    if (vorbereiten) { await vorbereiten(seite); await ruhe(seite) }
  }
  await start()
  /* Neu geladen wird erst vor dem nächsten Klick: Nach dem letzten wäre es eine Ladung, die niemand prüft. */
  let frisch = true
  /* Dasselbe Element (Kopfleiste, Fußzeile, Knopf im Panel) zählt je Breite einmal, nicht je Ansicht. */
  const ziele = auswahl(await seite.evaluate(sammleImBrowser)).filter((z) => !erledigt.has(kennung(z)))
  for (const z of ziele) erledigt.add(kennung(z))
  const funde = []
  let geprueft = 0
  for (const ziel of ziele) {
    if (Date.now() > ende) break
    const link = linkUrteil(ziel)
    geprueft += 1
    if (link === 'tot') funde.push({ art: 'ohne Wirkung', text: `${ziel.name} (Verweis ohne Ziel)` })
    if (link !== 'klicken' || ziel.gewaehlt) continue
    if (!frisch) await start()
    frisch = true
    /* Nach dem Neuladen neu zählen: Die Nummer kann sich verschieben, die Kennung nicht. */
    const jetzt = await seite.evaluate(sammleImBrowser)
    const hier = jetzt.find((z) => z.n === ziel.n && kennung(z) === kennung(ziel)) ?? jetzt.find((z) => kennung(z) === kennung(ziel))
    if (!hier) continue
    frisch = false
    const fund = await klickeUndPruefe(seite, hier).catch((e) => ({ art: 'nicht klickbar', text: `${ziel.name}: ${e.message.split('\n')[0]}` }))
    if (fund) funde.push(fund)
  }
  return { funde, geprueft, offen: ziele.length - geprueft }
}
