/**
 * Layout-Prüfungen für `tools/seiten-bedienung.mjs`: Inhalt über dem Rand, verdeckte Knöpfe, zu kleine Tippziele (Messung der Bühne:
 * `buehne-messung.mjs`). Die Funktionen mit `ImBrowser` laufen in der Seite und brauchen keine Außenwelt.
 */
import { MIN_TIPPZIEL, tippzieleImRahmen } from '../buehne-messung.mjs'
import { animationenFertig } from './seite.mjs'

/** Ragt etwas rechts oder links aus dem Fenster, ohne dass ein Vorfahr es abschneidet oder rollt? */
export function ueberstandImBrowser() {
  const breite = document.documentElement.clientWidth
  const haelt = (el) => {
    for (let k = el.parentElement; k && k !== document.body && k !== document.documentElement; k = k.parentElement) {
      if (getComputedStyle(k).overflowX !== 'visible') return true
    }
    return false
  }
  const name = (el) => `${el.tagName.toLowerCase()} „${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30)}“`
  const funde = []
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) continue
    if (r.right <= breite + 1 && r.left >= -1) continue
    const s = getComputedStyle(el)
    if (s.visibility === 'hidden' || Number(s.opacity) === 0 || el.closest('[aria-hidden="true"], [inert], .sr-only')) continue
    /* Ganz außerhalb = absichtlich geparkt (Menü neben dem Bild); nur Angeschnittenes zählt. */
    if (r.left >= breite || r.right <= 0 || haelt(el)) continue
    if (funde.some((f) => f.el.contains(el))) continue
    funde.push({ el, text: `${name(el)} ragt ${Math.round(Math.max(r.right - breite, -r.left))} px über den Rand` })
  }
  return funde.map((f) => f.text).slice(0, 8)
}

/** Knöpfe im Fenster, deren Mitte ein anderes Bedienelement trifft. Klickbare Karten mit Knopf darin (Vorfahr/Nachfahr) zählen nicht. */
export function verdecktImBrowser() {
  const ZIELE = 'a[href], button, [role="button"], [role="tab"], input:not([type="hidden"]), select, summary'
  const name = (el) => `${el.tagName.toLowerCase()} „${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30)}“`
  const funde = []
  const dialog = [...document.querySelectorAll('[aria-modal="true"]')].at(-1)
  for (const el of (dialog ?? document).querySelectorAll(ZIELE)) {
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2 || r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) continue
    const s = getComputedStyle(el)
    if (s.visibility === 'hidden' || Number(s.opacity) === 0 || el.closest('[aria-hidden="true"], [inert], [disabled]')) continue
    const oben = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    const anderes = oben?.closest(ZIELE)
    if (!anderes || anderes === el || el.contains(anderes) || anderes.contains(el) || el.closest('label')?.contains(anderes)) continue
    /* Feststehende Leisten über dem rollenden Inhalt sind kein Fehler: Dort rollt der Knopf frei. */
    /* Unter einem Rollpfeil am Rand einer quer rollenden Reihe: Die Reihe rollt den Knopf frei. */
    let fest = false
    for (let k = el.parentElement; k; k = k.parentElement) if (k.scrollWidth > k.clientWidth && getComputedStyle(k).overflowX !== 'visible' && !k.contains(anderes)) fest = true
    for (let k = anderes; k; k = k.parentElement) if (['fixed', 'sticky'].includes(getComputedStyle(k).position) && !k.contains(el)) fest = true
    if (!fest) funde.push(`${name(el)} liegt unter ${name(anderes)}`)
  }
  return funde.slice(0, 8)
}

/**
 * Begründete Ausnahmen: 1×1 ist der unsichtbare Detail-Knopf einer Karte (die Karte ist das Ziel, wie in `buehne-messen.mjs`);
 * ein Tag im Monatsraster mit sieben Spalten kann auf 320 px nicht 44 px breit sein, ein Cover dort ist 38 px breit (beide ab 36×44);
 * Anbieter-Chips stehen 32 px auseinander, die erste Abo-Aktion hat unter 364 px nur 38 px frei; die Knöpfe auf den Karten
 * stehen 32 px untereinander (Datenbank) bzw. 22 px nebeneinander (Woche) (`treffer-44.test.mjs`).
 */
export function ausgenommen({ schluessel, w, h, art }) {
  if (w <= 1 && h <= 1) return true
  if (art === 'chip') return w >= 44 && h >= 32
  if (art === 'spalte') return w >= 44 && h >= 32
  if (art === 'reihe') return w >= 22 && h >= 44
  if (art === 'aktion-eng') return w >= 44 && h >= 38
  return (art === 'monatscover' || /„\d\d\.\d\d\.\d{4}:/.test(schluessel)) && w >= 36 && h >= 44
}

/** Alle Layout-Funde der geladenen Seite. Tippziele nur bei Berührung. */
export async function pruefeLayout(seite, beruehrung) {
  const funde = []
  await animationenFertig(seite)
  for (const t of await seite.evaluate(ueberstandImBrowser)) funde.push({ art: 'Überstand', text: t })
  for (const t of await seite.evaluate(verdecktImBrowser)) funde.push({ art: 'verdeckt', text: t })
  if (beruehrung) {
    await seite.evaluate(() => { window.__akMitKlasse = true })
    for (const f of await seite.evaluate(tippzieleImRahmen, MIN_TIPPZIEL)) if (!ausgenommen(f)) funde.push({ art: 'Tippziel', text: `${f.schluessel} nur ${f.w}×${f.h} px`, gruppe: f.klasse })
    await seite.evaluate(() => scrollTo(0, 0))
  }
  return funde
}
