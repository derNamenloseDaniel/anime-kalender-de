/**
 * Direkte Tests für `bannerEntfernen` und `sperreEntfernen` (`pipeline/lib/cookie-banner.ts`, Ratsche `tools/shared-ungetestet.mjs`, Bereich lib).
 *
 * Kein Browser: Die Seite ist eine Attrappe, deren `evaluate` den übergebenen Rückruf gegen einen kleinen Baum aus Knoten ausführt (`document`,
 * `getComputedStyle` als Globale). Der Baum bildet nur nach, was die Rückrufe lesen: Elternkette, `contains`, `position`, `z-index`, Rolle, Text,
 * `elementFromPoint`. Soll-Werte sind von Hand aus dem Code hergeleitet; je Weiche ein Fall, in dem nur sie entscheidet.
 */
import { bannerEntfernen, sperreEntfernen } from './lib/cookie-banner.ts'

const fehler: string[] = []
let pruefungen = 0
const gleich = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

interface Opt {
  position?: string
  zIndex?: string
  text?: string
  rolle?: string
  modal?: boolean
  selektoren?: string[]
}

class Knoten {
  kinder: Knoten[] = []
  entfernt = false
  parentElement: Knoten | null = null
  constructor(
    public name: string,
    public tag: string,
    public opt: Opt = {},
  ) {}
  get innerText() {
    return this.opt.text ?? ''
  }
  add(k: Knoten) {
    k.parentElement = this
    this.kinder.push(k)
    return k
  }
  contains(x: Knoten | null | undefined): boolean {
    for (let n = x; n; n = n.parentElement) if (n === this) return true
    return false
  }
  getAttribute(a: string) {
    if (a === 'role') return this.opt.rolle ?? null
    if (a === 'aria-modal') return this.opt.modal ? 'true' : null
    return null
  }
  nachfahren(): Knoten[] {
    return this.kinder.filter((k) => !k.entfernt).flatMap((k) => [k, ...k.nachfahren()])
  }
  querySelector(sel: string) {
    return this.nachfahren().find((k) => k.tag === sel) ?? null
  }
  remove() {
    this.entfernt = true
  }
}

/** Baut `document` und `getComputedStyle` als Globale; `treffer(x, y, durchgang)` sagt, was `elementFromPoint` liefert. */
function welt(baum: (body: Knoten, html: Knoten) => void, treffer: (x: number, y: number, durchgang: number) => Knoten | null) {
  const html = new Knoten('html', 'html')
  const body = html.add(new Knoten('body', 'body'))
  baum(body, html)
  const punkte: string[] = []
  const state = { durchgang: -1 }
  const g = globalThis as unknown as Record<string, unknown>
  g.document = {
    body,
    documentElement: html,
    querySelector: (sel: string) => html.nachfahren().find((k) => k.tag === sel) ?? null,
    querySelectorAll: (sel: string) => (sel === 'body *' ? body.nachfahren() : html.nachfahren().filter((k) => k.opt.selektoren?.includes(sel))),
    elementFromPoint: (x: number, y: number) => {
      punkte.push(`${x},${y}`)
      const k = treffer(x, y, state.durchgang)
      for (let n: Knoten | null = k; n; n = n.parentElement) if (n.entfernt) return null
      return k
    },
  }
  g.getComputedStyle = (k: Knoten) => ({ position: k.opt.position ?? 'static', zIndex: k.opt.zIndex ?? 'auto' })
  const seite = {
    aufrufe: [] as { skript: boolean; arg: unknown }[],
    evaluate: async (f: unknown, arg?: unknown) => {
      seite.aufrufe.push({ skript: typeof f === 'string', arg: typeof f === 'string' ? f : arg })
      if (typeof f === 'string') return undefined
      if (arg === undefined) state.durchgang++
      return (f as (a: unknown) => unknown)(arg)
    },
  }
  return { seite: seite as never, aufrufe: seite.aufrufe, punkte, html, body }
}

const LANG = 'Wir verwenden Cookies, um Ihre Erfahrung zu verbessern und Inhalte zu personalisieren.'
const BEKANNT = [
  '#onetrust-consent-sdk',
  '#CybotCookiebotDialog',
  '#usercentrics-root',
  '[id^="sp_message_container"]',
  '.cc-window',
  '#cookie-banner',
  '[id*="cookie-consent"]',
  '[class*="cookie-banner"]',
  '[id*="contentpass" i]',
  '[class*="contentpass" i]',
  '[aria-modal="true"]',
  'dialog[open]',
]

async function banner() {
  gleich('Text für die Fälle ist länger als 60 Zeichen', LANG.length > 60, true)
  const w1 = welt(() => {}, () => null)
  gleich('banner: leere Seite entfernt nichts', await bannerEntfernen(w1.seite), 0)
  gleich('banner: erst der Hilfsaufruf `__name`, dann der Rückruf mit den zwölf bekannten Kennungen', [w1.aufrufe[0], w1.aufrufe[1]!.skript, w1.aufrufe[1]!.arg, w1.aufrufe.length], [{ skript: true, arg: 'window.__name = (f) => f' }, false, BEKANNT, 2])

  let k: Record<string, Knoten> = {}
  const w2 = welt((body) => {
    k = {
      onetrust: body.add(new Knoten('onetrust', 'div', { selektoren: ['#onetrust-consent-sdk'] })),
      dialog: body.add(new Knoten('dialog', 'dialog', { selektoren: ['dialog[open]', '[aria-modal="true"]'] })),
      fest: body.add(new Knoten('fest', 'div', { position: 'fixed', text: LANG })),
      klebt: body.add(new Knoten('klebt', 'div', { position: 'sticky', text: 'Einwilligung erforderlich, damit wir Ihnen Inhalte zeigen können. Bitte bestätigen.' })),
      englisch: body.add(new Knoten('englisch', 'div', { position: 'fixed', text: 'We need your CONSENT to show you personalised content on this page.' })),
      kurz: body.add(new Knoten('kurz', 'div', { position: 'fixed', text: 'Cookies akzeptieren' })),
      grenze: body.add(new Knoten('grenze', 'div', { position: 'fixed', text: `cookie${'x'.repeat(54)}` })),
      grenze61: body.add(new Knoten('grenze61', 'div', { position: 'fixed', text: `cookie${'x'.repeat(55)}` })),
      ohneStichwort: body.add(new Knoten('ohneStichwort', 'div', { position: 'fixed', text: 'Dies ist eine sehr lange Kopfzeile ohne jedes Stichwort, sie bleibt natürlich stehen.' })),
      normal: body.add(new Knoten('normal', 'div', { position: 'static', text: LANG })),
      absolut: body.add(new Knoten('absolut', 'div', { position: 'absolute', text: LANG })),
      mitH1: body.add(new Knoten('mitH1', 'div', { position: 'fixed', text: LANG })),
    }
    k.mitH1!.add(new Knoten('h1', 'h1'))
  }, () => null)
  gleich('banner: Länge der Grenzfälle (60 und 61 Zeichen)', [k.grenze!.innerText.length, k.grenze61!.innerText.length], [60, 61])
  gleich('banner: bekannte Kennungen (2) plus feste Wände mit Text (fest, klebt, englisch, grenze61)', await bannerEntfernen(w2.seite), 6)
  gleich('banner: entfernt sind genau diese', Object.values(k).filter((x) => x.entfernt).map((x) => x.name), ['onetrust', 'dialog', 'fest', 'klebt', 'englisch', 'grenze61'])
  gleich('banner: ein Element mit zwei Kennungen zählt einmal (dialog)', k.dialog!.entfernt, true)

  const w3 = welt((body) => {
    body.add(new Knoten('a', 'div', { selektoren: ['#cookie-banner', '#onetrust-consent-sdk'] }))
    body.add(new Knoten('b', 'div', { selektoren: ['[class*="contentpass" i]'] }))
    body.add(new Knoten('c', 'div', { selektoren: ['.cc-window'] }))
  }, () => null)
  gleich('banner: Kennung #cookie-banner, contentpass und .cc-window wirken; doppelt gefundenes Element zählt einmal', await bannerEntfernen(w3.seite), 3)
}

/** Ein Aufbau mit Artikel (h1 + p), Ergebnis und die Namen der entfernten Knoten. */
async function sperre(baum: (body: Knoten, art: Knoten) => void, treffer: (k: Record<string, Knoten>, x: number, y: number, durchgang: number) => Knoten | null, bekannt: Record<string, Knoten> = {}) {
  const k = bekannt
  const w = welt(
    (body) => {
      k.body = body
      k.art = body.add(new Knoten('art', 'article'))
      k.h1 = k.art.add(new Knoten('h1', 'h1', { text: 'Titel' }))
      k.p = k.art.add(new Knoten('p', 'p', { text: 'Absatz' }))
      baum(body, k.art)
    },
    (x, y, d) => treffer(k, x, y, d),
  )
  k.html = w.html
  const ergebnis = await sperreEntfernen(w.seite)
  const sammle = (n: Knoten): Knoten[] => [n, ...n.kinder.flatMap(sammle)]
  return { ergebnis, entfernt: sammle(w.html).filter((x) => x.entfernt).map((x) => x.name), w, k }
}

const RASTER = [100, 260, 420].flatMap((x) => [160, 300, 450, 600, 750].map((y) => `${x},${y}`))

async function sperreWeichen() {
  const leer = await sperre(() => {}, () => null)
  gleich('sperre: nichts im Weg, Ergebnis wahr', [leer.ergebnis, leer.entfernt], [true, []])
  gleich('sperre: abgetastet wird das Raster 3 x 5 in dieser Reihenfolge', leer.w.punkte, RASTER)
  gleich('sperre: ein Durchgang: Hilfsaufruf, Banner (zwei Aufrufe) und ein Abtast-Aufruf', leer.w.aufrufe.length, 3)

  const k1: Record<string, Knoten> = {}
  const wand1 = await sperre((body) => {
    const block = body.add(new Knoten('wand', 'div'))
    const dlg = block.add(new Knoten('dlg', 'div', { rolle: 'dialog' }))
    k1.knopf = dlg.add(new Knoten('knopf', 'button'))
  }, (_k, x, y) => (x === 260 && y === 450 ? k1.knopf! : null), k1)
  gleich('sperre: Dialog-Rolle außerhalb des Artikels: der oberste Block unter body fliegt raus', [wand1.ergebnis, wand1.entfernt], [true, ['wand']])

  const k2: Record<string, Knoten> = {}
  const modal = await sperre((body) => {
    const block = body.add(new Knoten('wand', 'div'))
    k2.knopf = block.add(new Knoten('modal', 'div', { modal: true })).add(new Knoten('knopf', 'button'))
  }, (_k, x, y) => (x === 100 && y === 160 ? k2.knopf! : null), k2)
  gleich('sperre: aria-modal gilt wie eine Dialog-Rolle (erstes Rasterfeld)', modal.entfernt, ['wand'])

  // Schicht mit Ebene: ab z-index 10 und nur bei fixed, sticky, absolute
  const ebene = async (position: string, zIndex: string) => {
    const k: Record<string, Knoten> = {}
    const r = await sperre((body) => {
      k.schicht = body.add(new Knoten('schicht', 'div', { position, zIndex }))
    }, (_k, x, y) => (x === 420 && y === 750 ? k.schicht! : null), k)
    return r.entfernt
  }
  gleich('sperre: fixed mit z-index 10 fliegt raus (letztes Rasterfeld)', await ebene('fixed', '10'), ['schicht'])
  gleich('sperre: sticky mit z-index 11 fliegt raus', await ebene('sticky', '11'), ['schicht'])
  gleich('sperre: absolute mit z-index 10 fliegt raus', await ebene('absolute', '10'), ['schicht'])
  gleich('sperre: fixed mit z-index 9 bleibt', await ebene('fixed', '9'), [])
  gleich('sperre: fixed ohne z-index (auto) bleibt', await ebene('fixed', 'auto'), [])
  gleich('sperre: static mit z-index 99 bleibt', await ebene('static', '99'), [])
  gleich('sperre: relative mit z-index 99 bleibt', await ebene('relative', '99'), [])
}

/** Der Treffer an der ersten Rasterstelle (100, 160). */
const erstePunkt = (k: Record<string, Knoten>, wen: string) => (_k: Record<string, Knoten>, x: number, y: number) => (x === 100 && y === 160 ? k[wen]! : null)

/**
 * Die Überschrift aus dem Artikel nehmen und dorthin hängen, wo `ziel` sie haben will (`undefined`: aus dem Dokument).
 * Nötig, weil die Kette von Treffer nach oben bei jedem Element, das die Überschrift enthält, schon vorher abbricht (Zeile 65);
 * ohne diesen Umbau käme kein Fall bis zu den Regeln dahinter.
 */
function h1Umhaengen(k: Record<string, Knoten>, ziel: Knoten | undefined) {
  k.art!.kinder = k.art!.kinder.filter((x) => x !== k.h1)
  if (ziel) ziel.add(k.h1!)
  else k.h1!.entfernt = true
}

async function sperreText() {
  // Einwilligungstext außerhalb des Artikels, ohne Rolle und Ebene: nur der Text entscheidet
  const text = async (inhalt: string, imArtikel = false) => {
    const k: Record<string, Knoten> = {}
    const r = await sperre((body, art) => {
      if (imArtikel) h1Umhaengen(k, body)
      k.feld = (imArtikel ? art : body).add(new Knoten('feld', 'div', { text: inhalt }))
    }, (_k, x, y) => (x === 100 && y === 300 ? k.feld! : null), k)
    return r.entfernt
  }
  const f = (stichwort: string) => `${stichwort} ${'x'.repeat(61 - stichwort.length - 1)}`
  gleich('sperre: Länge des Grenztextes', [f('cookie').length, f('cookie').slice(0, -1).length], [61, 60])
  gleich('sperre: Text mit „cookie“, 61 Zeichen: raus', await text(f('cookie')), ['feld'])
  gleich('sperre: Text mit „cookie“, 60 Zeichen: bleibt', await text(f('cookie').slice(0, -1)), [])
  for (const wort of ['einwillig', 'consent', 'contentpass', 'mit werbung', 'COOKIE'])
    gleich(`sperre: Stichwort „${wort}“ in langem Text: raus`, await text(f(wort)), ['feld'])
  gleich('sperre: langer Text ohne Stichwort bleibt', await text(`${'x'.repeat(80)} ohne jeden Hinweis`), [])
  gleich('sperre: Text mit Stichwort innerhalb des Artikels bleibt', await text(f('cookie'), true), [])
  const kM: Record<string, Knoten> = {}
  const main = await sperre((b, a) => {
    h1Umhaengen(kM, b)
    a.tag = 'main'
    kM.feld = a.add(new Knoten('feld', 'div', { text: f('cookie') }))
  }, (_k, x, y) => (x === 100 && y === 300 ? kM.feld! : null), kM)
  gleich('sperre: ohne <article> gilt <main> als Artikel: Text mit Stichwort darin bleibt', main.entfernt, [])
  gleich('sperre: Stichwort „Zustimmung“ steht nicht in der Liste, bleibt', await text(f('Zustimmung')), [])
}

async function sperreSchutz() {
  // Der Artikel selbst als Sperre (fixed, z 50), die Überschrift steht außerhalb: bleibt
  const kA: Record<string, Knoten> = {}
  const art = await sperre((body, a) => {
    a.opt.position = 'fixed'
    a.opt.zIndex = '50'
    h1Umhaengen(kA, body)
  }, erstePunkt(kA, 'art'), kA)
  gleich('sperre: der Artikel selbst als Sperre wird nicht entfernt', art.entfernt, [])
  // Ebene um den ganzen Artikel samt Überschrift: der Treffer im Artikel bleibt
  const kH: Record<string, Knoten> = {}
  const h1 = await sperre((_b, a) => {
    a.opt.position = 'fixed'
    a.opt.zIndex = '50'
  }, erstePunkt(kH, 'p'), kH)
  gleich('sperre: Treffer unter einer Ebene mit der Überschrift (Artikel fixed): nichts entfernt', h1.entfernt, [])
  // Dialog, der die einzige Überschrift trägt
  const kD: Record<string, Knoten> = {}
  const dlg = await sperre((body) => {
    const d = body.add(new Knoten('dlg', 'div', { rolle: 'dialog' }))
    h1Umhaengen(kD, d)
    kD.rest = d.add(new Knoten('rest', 'p', { text: LANG }))
  }, erstePunkt(kD, 'rest'), kD)
  gleich('sperre: Dialog, der selbst die Überschrift trägt: bleibt', dlg.entfernt, [])
  const kD2: Record<string, Knoten> = {}
  const dlg2 = await sperre((body) => {
    const d = body.add(new Knoten('dlg', 'div', { rolle: 'dialog' }))
    kD2.rest = d.add(new Knoten('rest', 'p', { text: LANG }))
  }, erstePunkt(kD2, 'rest'), kD2)
  gleich('sperre: derselbe Dialog ohne die Überschrift: fliegt raus', dlg2.entfernt, ['dlg'])
  // body und Wurzelelement werden nie angetastet, auch nicht mit Einwilligungstext (Überschrift gibt es hier keine)
  const kO: Record<string, Knoten> = {}
  const body = await sperre((b) => {
    b.opt.text = LANG
    h1Umhaengen(kO, undefined)
  }, erstePunkt(kO, 'body'), kO)
  gleich('sperre: Treffer auf body mit Einwilligungstext wird übergangen', body.entfernt, [])
  const kR: Record<string, Knoten> = {}
  const root = await sperre((b) => {
    b.parentElement!.opt.text = LANG
    h1Umhaengen(kR, undefined)
  }, erstePunkt(kR, 'html'), kR)
  gleich('sperre: Treffer auf das Wurzelelement wird übergangen', root.entfernt, [])
  const kI: Record<string, Knoten> = {}
  const innen = await sperre((_b, a) => {
    kI.leiste = a.add(new Knoten('leiste', 'div', { position: 'fixed', zIndex: '20' }))
    kI.treffer = kI.leiste.add(new Knoten('inhalt', 'span', { text: 'Hinweis' }))
  }, erstePunkt(kI, 'treffer'), kI)
  gleich('sperre: Ebene innerhalb des Artikels: nur das Element selbst fliegt raus, der Artikel bleibt', innen.entfernt, ['leiste'])
}

async function sperreDurchgaenge() {
  // Je Durchgang eine neue Wand: eine, zwei, drei. Ergebnis nach drei Durchgängen mit Funden ist falsch, auch wenn alles weg ist.
  const lauf = async (anzahl: number) => {
    const k: Record<string, Knoten> = {}
    const r = await sperre((body) => {
      for (let i = 0; i < anzahl; i++) k[`w${i}`] = body.add(new Knoten(`w${i}`, 'div', { rolle: 'dialog' }))
    }, (_kk, x, y) => (x === 100 && y === 160 ? (Object.entries(k).find(([n, v]) => /^w\d$/.test(n) && !v.entfernt)?.[1] ?? null) : null), k)
    return { ergebnis: r.ergebnis, entfernt: r.entfernt, aufrufe: r.w.aufrufe.length }
  }
  // Aufrufe: Hilfsaufruf + Banner (2) + je Durchgang ein Abtastaufruf; je Durchgang zusätzlich kein neuer Bannerlauf
  gleich('sperre: eine Wand, zwei Abtastungen (Fund, leer): wahr', await lauf(1), { ergebnis: true, entfernt: ['w0'], aufrufe: 4 })
  gleich('sperre: zwei Wände, drei Abtastungen: wahr', await lauf(2), { ergebnis: true, entfernt: ['w0', 'w1'], aufrufe: 5 })
  gleich('sperre: drei Wände, drei Abtastungen alle mit Fund: falsch', await lauf(3), { ergebnis: false, entfernt: ['w0', 'w1', 'w2'], aufrufe: 5 })
  gleich('sperre: vier Wände: nach drei Durchgängen Schluss, die vierte bleibt, falsch', await lauf(4), { ergebnis: false, entfernt: ['w0', 'w1', 'w2'], aufrufe: 5 })
}

async function main() {
  await banner()
  await sperreWeichen()
  await sperreText()
  await sperreSchutz()
  await sperreDurchgaenge()
  if (fehler.length) {
    console.error(`check-lib-cookie-banner: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
    process.exit(1)
  }
  console.log(`check-lib-cookie-banner: ${pruefungen} Prüfungen ok (bannerEntfernen, sperreEntfernen).`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
