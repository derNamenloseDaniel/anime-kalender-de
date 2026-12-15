/**
 * Zusicherungen für die Erkennung neuer Fassungen (`web/src/lib/aktualisierung.ts`): Die Seite lädt nie selbst neu, sie setzt den Hinweis-Zustand
 * (`neue-version.ts`). Fake-Dokument, Attrappe-Uhr, keine echte Zeit. Läuft in `check:logic`.
 */
export {}
const g = globalThis as unknown as Record<string, unknown>
g.__APP_VERSION__ = 'alt-stand'

const { pruefeImTakt, pruefeVersionBeimLaden, ENTPRELL_MS, TAKT_MS } = await import('../web/src/lib/aktualisierung.ts')
const { neueVersionVerfuegbar, setzeNeueVersion } = await import('../web/src/lib/neue-version.ts')

let fehler = 0
let faelle = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  faelle++
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

function aufbau(verborgen = false) {
  let jetzt = 1_000_000
  const timer = new Map<number, { f: () => void; ms: number }>()
  let nr = 0
  const doc = { hidden: verborgen, hoerer: [] as Array<() => void>, addEventListener(_a: string, f: () => void) { this.hoerer.push(f) } }
  let geprueft = 0
  pruefeImTakt(doc as unknown as Document, () => void geprueft++, {
    jetzt: () => jetzt,
    setze: (f, ms) => { timer.set(++nr, { f, ms }); return nr },
    loesche: (id) => void timer.delete(id),
  })
  const wechsle = (hidden: boolean) => {
    doc.hidden = hidden
    doc.hoerer.forEach((h) => h())
  }
  /** Zeit vorstellen und den (einzigen) Timer feuern, wie der Browser es täte. */
  const takte = () => {
    const [id, t] = [...timer.entries()][0] ?? []
    if (id === undefined || !t) return false
    jetzt += t.ms
    timer.delete(id)
    t.f()
    return true
  }
  return { doc, timer, wechsle, takte, vor: (ms: number) => { jetzt += ms }, geprueft: () => geprueft }
}

{
  const t = aufbau()
  pruefe('sichtbar beim Start: sofort eine Anfrage und ein Takt-Timer über TAKT_MS', t.geprueft() === 1 && t.timer.size === 1 && [...t.timer.values()][0].ms === TAKT_MS, [t.geprueft(), [...t.timer.values()]])
  t.takte()
  pruefe('Takt feuert im sichtbaren Tab: nächste Anfrage, neuer Takt', t.geprueft() === 2 && t.timer.size === 1, t.geprueft())
}
{
  const t = aufbau(true)
  pruefe('verborgen beim Start: keine Anfrage, kein Timer', t.geprueft() === 0 && t.timer.size === 0, t.geprueft())
  t.wechsle(false)
  pruefe('erste Sichtbarkeit nach verborgenem Start fragt', t.geprueft() === 1 && t.timer.size === 1)
}
{
  const t = aufbau()
  t.wechsle(true)
  pruefe('Verbergen löscht den Timer: im verborgenen Tab läuft nichts', t.timer.size === 0 && t.geprueft() === 1, [t.timer.size, t.geprueft()])
  t.wechsle(true)
  pruefe('wiederholtes Verbergen setzt keinen Timer', t.timer.size === 0 && t.geprueft() === 1)
}
{
  const t = aufbau()
  t.wechsle(true)
  t.vor(ENTPRELL_MS - 1)
  t.wechsle(false)
  pruefe('Rückkehr nach weniger als ENTPRELL_MS fragt nicht (entprellt)', t.geprueft() === 1, t.geprueft())
  pruefe('…aber der Takt läuft wieder, genau ein Timer', t.timer.size === 1)
}
{
  const t = aufbau()
  t.wechsle(true)
  t.vor(ENTPRELL_MS)
  t.wechsle(false)
  pruefe('Rückkehr nach ENTPRELL_MS fragt', t.geprueft() === 2, t.geprueft())
  t.wechsle(false)
  pruefe('sofortiges zweites „sichtbar“ fragt nicht nochmal und lässt keinen zweiten Timer liegen', t.geprueft() === 2 && t.timer.size === 1, [t.geprueft(), t.timer.size])
}
{
  const t = aufbau()
  const einer = [...t.timer.values()][0]
  t.doc.hidden = true // verborgen, ohne dass der Hörer lief: der Takt darf dann nicht fragen
  einer.f()
  pruefe('Takt feuert, Tab ist aber verborgen → keine Anfrage und kein neuer Timer', t.geprueft() === 1 && t.timer.size === 1, [t.geprueft(), t.timer.size])
}

// Verdrahtung: neue Fassung → Zustand gesetzt, kein location.reload; gleiche Fassung → nichts; verborgener Tab → keine Anfrage
{
  const speicher = new Map<string, string>()
  let neuGeladen = 0
  let anfragen = 0
  let antwort = 'neuer-stand'
  const dokument = {
    hidden: false,
    hoerer: [] as Array<() => void>,
    addEventListener(_art: string, f: () => void) {
      this.hoerer.push(f)
    },
  }
  const fenster = {
    timer: [] as Array<{ f: () => void; ms: number }>,
    preloadFehler: [] as Array<(e: { preventDefault: () => void }) => void>,
    addEventListener(art: string, f: (e: { preventDefault: () => void }) => void) {
      if (art === 'vite:preloadError') this.preloadFehler.push(f)
    },
    setTimeout(f: () => void, ms: number) {
      this.timer.push({ f, ms })
      return this.timer.length
    },
    clearTimeout: () => undefined,
  }
  g.sessionStorage = {
    getItem: (k: string) => speicher.get(k) ?? null,
    setItem: (k: string, v: string) => void speicher.set(k, v),
    removeItem: (k: string) => void speicher.delete(k),
  }
  g.location = { pathname: '/', hash: '#/', reload: () => void neuGeladen++ }
  g.window = fenster
  g.document = dokument
  g.fetch = () => {
    anfragen++
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ v: antwort }) })
  }
  const warte = () => new Promise((fertig) => setTimeout(fertig, 20))

  // gleiche Fassung: nichts
  antwort = 'alt-stand'
  setzeNeueVersion(false)
  pruefeVersionBeimLaden()
  await warte()
  pruefe('gleiche Fassung: eine Anfrage, kein Hinweis, kein Neuladen', anfragen === 1 && !neueVersionVerfuegbar() && neuGeladen === 0, { anfragen, neu: neueVersionVerfuegbar(), neuGeladen })

  // neue Fassung bei der Rückkehr zum Tab (nach ENTPRELL_MS echter Zeit nicht abwartbar: Zustand der Uhr über Takt-Timer des Fensters)
  antwort = 'neuer-stand'
  fenster.timer.filter((t) => t.ms === TAKT_MS).forEach((t) => t.f())
  await warte()
  pruefe('neue Fassung im Takt → Hinweis-Zustand gesetzt', neueVersionVerfuegbar(), anfragen)
  pruefe('neue Fassung → kein location.reload', neuGeladen === 0, neuGeladen)
  const vorher = anfragen
  fenster.timer.filter((t) => t.ms === TAKT_MS).forEach((t) => t.f())
  await warte()
  pruefe('nach der Meldung keine weiteren Anfragen', anfragen === vorher, [anfragen, vorher])

  // verborgener Tab: Takt feuert, aber keine Anfrage
  setzeNeueVersion(false)
  dokument.hidden = true
  fenster.timer.length = 0
  dokument.hoerer.forEach((h) => h())
  const vorVerborgen = anfragen
  fenster.timer.filter((t) => t.ms === TAKT_MS).forEach((t) => t.f())
  await warte()
  pruefe('verborgener Tab: keine Anfrage, kein Hinweis, kein Neuladen', anfragen === vorVerborgen && !neueVersionVerfuegbar() && neuGeladen === 0, { anfragen, vorVerborgen })

  // veralteter Chunk: Hinweis statt Neuladen
  let verhindert = false
  fenster.preloadFehler.forEach((f) => f({ preventDefault: () => void (verhindert = true) }))
  pruefe('vite:preloadError: Ereignis verhindert, Hinweis gesetzt, kein Neuladen', verhindert && neueVersionVerfuegbar() && neuGeladen === 0, { verhindert, neuGeladen })
  pruefe('kein Schleifenmarker mehr im Speicher (nichts lädt von selbst neu)', speicher.size === 0, [...speicher.keys()])
}

if (fehler > 0) {
  console.error(`✖ ${fehler} Fehler`)
  process.exit(1)
}
console.log(`✔ aktualisierung: Hinweis statt Neuladen, Anfrage nur im sichtbaren Tab, Rückkehr entprellt, Takt, veralteter Chunk (${faelle} Fälle)`)
