/*
  Kleinstes DOM für Tests (kein Test): genug für Bauer, die `createElement`, Klassen, Text, Attribute, Kinder und
  `querySelector('.klasse')` nutzen (`durchgang-ende.js`). Kein jsdom — die Erweiterung baut ihre Oberfläche mit
  einer Handvoll Aufrufen, und ein Test soll ohne Abhängigkeit laufen.
*/
const KNOTEN = {
  get firstChild() {
    return this.kinder[0] ?? null
  },
  get textContent() {
    return this.eigenText + this.kinder.map((k) => k.textContent).join('')
  },
  set textContent(t) {
    this.kinder = []
    this.eigenText = String(t)
  },
  get classList() {
    return { contains: (n) => this.className.split(' ').includes(n) }
  },
  setAttribute(n, w) {
    this.attribute[n] = String(w)
  },
  getAttribute(n) {
    return this.attribute[n] ?? null
  },
  addEventListener(art, f) {
    this.hoerer[art] = [...(this.hoerer[art] ?? []), f]
  },
  klick() {
    for (const f of this.hoerer.click ?? []) f({ target: this })
  },
  appendChild(k) {
    k.eltern?.entferne(k)
    k.eltern = this
    this.kinder.push(k)
    return k
  },
  insertBefore(k, vor) {
    k.eltern?.entferne(k)
    k.eltern = this
    const i = this.kinder.indexOf(vor)
    this.kinder.splice(i < 0 ? this.kinder.length : i, 0, k)
    return k
  },
  entferne(k) {
    this.kinder = this.kinder.filter((x) => x !== k)
    k.eltern = null
  },
  remove() {
    this.eltern?.entferne(this)
  },
  replaceChildren(...neu) {
    for (const k of this.kinder) k.eltern = null
    this.kinder = []
    for (const k of neu) this.appendChild(k)
  },
  alle(pruefen, aus = []) {
    for (const k of this.kinder) {
      if (pruefen(k)) aus.push(k)
      k.alle?.(pruefen, aus)
    }
    return aus
  },
  querySelectorAll(sel) {
    const kl = sel.replace(/^\./, '')
    return this.alle((k) => String(k.className ?? '').split(' ').includes(kl))
  },
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] ?? null
  },
}

function miniDom() {
  const doc = {}
  doc.createElement = (tag) =>
    Object.assign(Object.create(KNOTEN), {
      tagName: tag.toUpperCase(),
      ownerDocument: doc,
      kinder: [],
      eltern: null,
      className: '',
      attribute: {},
      dataset: {},
      hoerer: {},
      eigenText: '',
    })
  doc.createTextNode = (t) => ({ textContent: String(t), eltern: null })
  return doc
}

module.exports = { miniDom }
