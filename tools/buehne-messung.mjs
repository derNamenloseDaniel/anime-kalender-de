/**
 * Messungen im Zellenrahmen der Bühne: Tippziele (≥ 44 px) und Textkontrast (WCAG AA).
 *
 * Die Browser-Funktionen laufen im Rahmen (`frame.evaluate`) und müssen deshalb ohne Außenwelt auskommen. Kontrast ohne
 * axe-core: Es kommt nichts vom CDN (die Bühne hat kein Netz), und die Farben der Seite sind `oklch`/`color-mix` —
 * die Leinwand (`canvas`) rechnet jede CSS-Farbe nach sRGB und legt Hintergrundschichten und Text gleich richtig übereinander.
 */

/** Mindestseite eines Tippziels; 43,5 wie in `kopf-pruefen.mjs` (Rundung der Layoutmaße). */
export const MIN_TIPPZIEL = 43.5

/** Alles Anklickbare, das sichtbar und kein Fließtext-Link ist. Gibt `{ schluessel, w, h, art? }` je zu kleinem Ziel zurück. */
export function tippzieleImRahmen(minimum) {
  const ZIELE = 'a[href], button, [role="button"], [role="tab"], [role="link"], [role="switch"], input:not([type="hidden"]), select, textarea, summary'
  const beschreibung = (el) => {
    const text = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || '').trim().replace(/\s+/g, ' ').slice(0, 40)
    return `${el.tagName.toLowerCase()} „${text}“`
  }
  /* Wirksame Trefferfläche statt Elementbox: Ein Knopf mit unsichtbarer Erweiterung (`::after`, `ak-tz`) wird dort getroffen, wo der Daumen landet.
     Außerhalb des Fensters trifft `elementFromPoint` nichts. */
  /* Ausdehnung auf einer Achse samt `::after`: Dessen Ränder liegen oft nicht auf den halben Pixeln der Box (Kopfzeile: Box 39 px bei y 14,5, Fläche 12–56). */
  const ausdehnung = (traeger, r, achse) => {
    const quer = achse === 'w'
    const [von, bis] = quer ? [r.left, r.right] : [r.top, r.bottom]
    const a = getComputedStyle(traeger, '::after')
    if (a.content !== '""' || a.position !== 'absolute') return [von, bis]
    const rand = getComputedStyle(traeger)
    const schub = a.transform === 'none' ? null : new globalThis.DOMMatrix(a.transform)
    const anfang = von + parseFloat(quer ? rand.borderLeftWidth : rand.borderTopWidth) + parseFloat(quer ? a.left : a.top) + ((quer ? schub?.m41 : schub?.m42) ?? 0)
    return [Math.min(von, anfang), Math.max(bis, anfang + parseFloat(quer ? a.width : a.height))]
  }
  const wirksam = (ziel, traeger, achse) => {
    let r = traeger.getBoundingClientRect()
    const laenge = achse === 'w' ? r.width : r.height
    if (laenge >= minimum) return laenge
    /* Immer in die Mitte rollen: Unter einer festen Leiste oder einem klebenden Kopf träfe der Hit-Test diese und meldete die bloße Box. */
    traeger.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: 'instant' })
    r = traeger.getBoundingClientRect()
    /* `p` ist eine ganze Pixelzeile bzw. -spalte: Chromium trifft für y alles, was [y, y+1) schneidet; an halben Koordinaten zählte es 1 px zu viel. */
    const trifft = (p) => {
      const t = document.elementFromPoint(achse === 'w' ? p : r.left + r.width / 2, achse === 'w' ? r.top + r.height / 2 : p)
      return Boolean(t) && (ziel.contains(t) || (ziel.closest('label')?.contains(t) ?? false))
    }
    const mitte = Math.floor(achse === 'w' ? r.left + r.width / 2 : r.top + r.height / 2)
    /* Von der Mitte aus beide Richtungen ablaufen, solange das Ziel getroffen wird: Die Erweiterung darf außermittig liegen.
       Erst in 4-px-Schritten (weniger Hit-Tests; eine Lücke unter 4 px trennt keinen Finger), den Rand dann in 1-px-Schritten. */
    const weit = (richtung, hoechstens) => {
      let n = 0
      for (const schritt of [4, 1]) while (n < hoechstens && trifft(richtung < 0 ? mitte - n - schritt : mitte + n + schritt - 1)) n += schritt
      return n
    }
    /* Auf gebrochener Position berührt das Ziel eine Pixelzeile mehr, als es lang ist; dieser Rest zählt nicht (43 px gingen sonst als 44 durch). */
    const [von, bis] = ausdehnung(traeger, r, achse)
    const rest = Math.ceil(bis) - Math.floor(von) - (bis - von)
    const genug = minimum + rest
    const vor = weit(-1, genug)
    const strecke = vor + weit(1, genug - vor) - rest
    return strecke >= minimum ? minimum : Math.max(laenge, strecke)
  }
  /* Hinter einem offenen Dialog ist nichts bedienbar; dort träfe der Hit-Test nur die Abdunkelung und meldete die bloße Box. */
  const DIALOG = '[aria-modal="true"], [role="dialog"][data-panel]'
  const dialog = [...(document.querySelector?.(DIALOG) ? document.querySelectorAll(DIALOG) : [])].filter((d) => d.getBoundingClientRect().width > 0 && getComputedStyle(d).visibility !== 'hidden').at(-1)
  /* Begründete Kleinmaße (`ausgenommen` in `seiten-bedienung/layout.mjs`); die Sollwerte stehen in `treffer-44.test.mjs`. */
  const art = (el) => {
    if (el.matches?.('[data-monatscover]')) return 'monatscover'
    if (el.matches?.('.ak-tz-chip')) return 'chip'
    /* Kartenknöpfe mit engen Nachbarn (`tippziele.css`): Spalte auf der Datenbank-Karte, Reihe auf der Wochen-Kachel. */
    if (el.closest?.('.ak-tz-spalte')) return 'spalte'
    if (el.closest?.('.ak-tz-reihe')) return 'reihe'
    return el.matches?.('.ak-tz-aktionen > :first-child') && innerWidth < 364 ? 'aktion-eng' : undefined
  }
  const fehler = []
  for (const el of (dialog ?? document).querySelectorAll(ZIELE)) {
    const stil = getComputedStyle(el)
    /* Ein unsichtbar gemachtes Eingabefeld (sr-only) in einem Etikett: das Etikett ist das Tippziel. */
    const traeger = el.closest('label') ?? el
    const r = traeger.getBoundingClientRect()
    const sichtbar = r.width > 0 && r.height > 0 && stil.visibility !== 'hidden' && stil.display !== 'none'
    if (!sichtbar || stil.display === 'inline' || el.closest('[aria-hidden="true"]')) continue
    /* Ein deaktiviertes Ziel (`aria-disabled`) nimmt keine Treffer an und ist von WCAG 2.5.8 ausgenommen („inaktiv“). */
    if (el.closest('[aria-disabled="true"]')) continue
    const w = wirksam(el, traeger, 'w')
    const h = wirksam(el, traeger, 'h')
    if (w < minimum || h < minimum) fehler.push({ schluessel: beschreibung(el), w: Math.round(w), h: Math.round(h), ...(art(el) && { art: art(el) }), ...(globalThis.__akMitKlasse && { klasse: `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}` }) })
  }
  return fehler
}

/** Textkontrast aller sichtbaren Textknoten gegen den tatsächlichen Hintergrund; gibt die Verstöße als `{ schluessel, verhaeltnis, soll }` zurück. */
export function kontrastImRahmen() {
  const leinwand = document.createElement('canvas')
  leinwand.width = leinwand.height = 1
  const stift = leinwand.getContext('2d', { willReadFrequently: true })
  const farbe = (css) => {
    stift.clearRect(0, 0, 1, 1)
    stift.fillStyle = '#000'
    stift.fillStyle = css
    stift.fillRect(0, 0, 1, 1)
    return [...stift.getImageData(0, 0, 1, 1).data]
  }
  /* Hintergrundschichten von der Wurzel zum Element übereinanderlegen; Bild oder Verlauf = nicht messbar. */
  const hintergrund = (el) => {
    const kette = []
    for (let k = el; k; k = k.parentElement) kette.unshift(k)
    stift.clearRect(0, 0, 1, 1)
    stift.fillStyle = document.documentElement.classList.contains('dark') ? '#000' : '#fff'
    stift.fillRect(0, 0, 1, 1)
    for (const k of kette) {
      const s = getComputedStyle(k)
      if (s.backgroundImage !== 'none') return undefined
      stift.fillStyle = s.backgroundColor
      stift.fillRect(0, 0, 1, 1)
    }
    return [...stift.getImageData(0, 0, 1, 1).data]
  }
  const hell = ([r, g, b]) => {
    const l = [r, g, b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]
  }
  const deckkraft = (el) => {
    let o = 1
    for (let k = el; k; k = k.parentElement) o *= Number(getComputedStyle(k).opacity)
    return o
  }
  /* Text auf einem Bild (Cover, Hero) hat keinen messbaren Hintergrund: überspringen statt falsch melden. */
  const bilder = [...document.querySelectorAll('*')]
    .filter((b) => ['IMG', 'VIDEO', 'CANVAS'].includes(b.tagName) || getComputedStyle(b).backgroundImage !== 'none')
    .map((b) => b.getBoundingClientRect())
  const aufBild = (r) => bilder.some((b) => r.left + r.width / 2 > b.left && r.left + r.width / 2 < b.right && r.top + r.height / 2 > b.top && r.top + r.height / 2 < b.bottom)
  const befunde = []
  const gesehen = new Set()
  const knoten = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let t = knoten.nextNode(); t; t = knoten.nextNode()) {
    const el = t.parentElement
    const text = t.textContent.trim().replace(/\s+/g, ' ')
    if (!text || gesehen.has(el) || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)) continue
    gesehen.add(el)
    const s = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    /* Deaktivierte Bedienelemente sind von WCAG 1.4.3 ausgenommen (`aus` = Zustand „deaktiviert“ der Design-Tafel). */
    const inaktiv = el.closest(':disabled, [aria-disabled="true"], [data-zustand="aus"]')
    if (inaktiv || r.width === 0 || r.height === 0 || s.visibility === 'hidden' || el.closest('[aria-hidden="true"]') || s.webkitTextFillColor === 'rgba(0, 0, 0, 0)') continue
    const grund = aufBild(r) ? undefined : hintergrund(el)
    const vorn = farbe(s.color)
    const alpha = (vorn[3] / 255) * deckkraft(el)
    if (!grund || alpha === 0) continue
    const text3 = vorn.slice(0, 3).map((v, i) => Math.round(v * alpha + grund[i] * (1 - alpha)))
    const [a, b] = [hell(text3), hell(grund)].sort((x, y) => y - x)
    const verhaeltnis = (a + 0.05) / (b + 0.05)
    const gross = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && Number(s.fontWeight) >= 700)
    const soll = gross ? 3 : 4.5
    if (verhaeltnis < soll - 0.01) befunde.push({ schluessel: `${el.tagName.toLowerCase()} „${text.slice(0, 40)}“`, verhaeltnis: Math.round(verhaeltnis * 100) / 100, soll })
  }
  return befunde
}

/**
 * Reiter auf dem Rand einer Karte (`[data-reiter]`, z. B. „Heute“ in „Verpasst?“, 11.12.2026): mittig auf der Karte (± 1 px),
 * mit mindestens 16 px zu beiden Kartenecken (Rundung 12 px) und im Fenster, und er überdeckt weder Titel noch Cover, Schlagwörter
 * oder Knopf der Karte. Gibt je Verstoß `{ schluessel, wert }` zurück; ohne Reiter nichts.
 */
export function reiterImRahmen() {
  const fehler = []
  const kasten = (e) => e.getBoundingClientRect()
  for (const reiter of document.querySelectorAll('[data-reiter]')) {
    const name = `„${reiter.textContent.trim()}“`
    const karte = reiter.parentElement
    const r = kasten(reiter)
    const k = kasten(karte)
    const versatz = Math.abs((r.left + r.right) / 2 - (k.left + k.right) / 2)
    if (versatz > 1) fehler.push({ schluessel: `${name} nicht mittig`, wert: `${versatz.toFixed(1)} px Versatz` })
    const ecke = Math.min(r.left - k.left, k.right - r.right)
    if (ecke < 16) fehler.push({ schluessel: `${name} zu nah an der Kartenecke`, wert: `${ecke.toFixed(1)} px (soll 16)` })
    if (r.left < 0 || r.right > innerWidth) fehler.push({ schluessel: `${name} ragt aus dem Fenster`, wert: `${r.left.toFixed(1)}…${r.right.toFixed(1)} px` })
    for (const inhalt of karte.querySelectorAll('b, img, span[class*="rounded-md"], button[aria-label]')) {
      const i = kasten(inhalt)
      if (i.width && i.height && r.left < i.right && r.right > i.left && r.top < i.bottom && r.bottom > i.top) {
        fehler.push({ schluessel: `${name} überdeckt ${inhalt.tagName.toLowerCase()} „${(inhalt.textContent || '').trim().slice(0, 30)}“`, wert: `Reiter unten ${r.bottom.toFixed(1)}, Inhalt oben ${i.top.toFixed(1)} px` })
      }
    }
  }
  return fehler
}
