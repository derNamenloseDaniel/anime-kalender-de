/**
 * Verhaltensprobe zu Befund U-04 (N-90, 10.12.2026): Sind die Website-Daten gesperrt (Safari, Sandbox-iframe), wirft jeder Zugriff auf
 * `localStorage`/`sessionStorage` — schon das Lesen der Eigenschaft — einen `SecurityError`. Die Kulisse hier tut genau das (ein Getter, der
 * wirft) und schaltet auf einen funktionierenden Speicher um, damit auch „Verhalten bei offenem Speicher unverändert“ belegt ist.
 * Geprüft mit den echten Modulen: der Helfer `speicher.ts`, Staffel-Schalter der Datenbank (Zustandsinitialisierer und Setzer),
 * `createIdSet` (Favoriten/Ausgeblendete, Schreibweg), Newsletter-Verbindung (liest beim Import des Moduls), Reise-Speicher (Standardwert
 * des Parameters), Ecchi-Wahl und der Admin-Schlüssel. Läuft in `check:logic`.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AppRoute } from '../web/src/lib/router.ts'

let fehler = 0
let faelle = 0
function pruefe(name: string, ok: boolean, info?: unknown): void {
  faelle++
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${info === undefined ? '' : ` — gefunden: ${JSON.stringify(info)}`}`)
}
/** Läuft `f` ohne Wurf? Gibt Wurf oder Ergebnis zurück. */
function ohneWurf<T>(f: () => T): { ok: true; wert: T } | { ok: false; fehler: string } {
  try {
    return { ok: true, wert: f() }
  } catch (e) {
    return { ok: false, fehler: e instanceof Error ? `${e.name}: ${e.message}` : String(e) }
  }
}

let gesperrt = true
const lokal = new Map<string, string>()
const sitzung = new Map<string, string>()
const speicherVon = (m: Map<string, string>) => ({
  getItem: (k: string) => m.get(k) ?? null,
  setItem: (k: string, v: string) => void m.set(k, String(v)),
  removeItem: (k: string) => void m.delete(k),
})
function sperre(name: string, m: Map<string, string>): void {
  const echt = speicherVon(m)
  Object.defineProperty(globalThis, name, {
    configurable: true,
    get() {
      if (gesperrt) throw new DOMException('The operation is insecure.', 'SecurityError')
      return echt
    },
  })
}
sperre('localStorage', lokal)
sperre('sessionStorage', sitzung)

const ereignisse: string[] = []
Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: {
    location: { hash: '#/newsletter?admin=geheim', pathname: '/' },
    dispatchEvent: (e: Event) => void ereignisse.push(e.type),
    addEventListener() {},
    removeEventListener() {},
  },
})

// Module erst jetzt laden: newsletterSync liest beim Import (Modulebene) und darf dabei nicht werfen.
let importFehler: string | undefined
try {
  await import('../web/src/lib/newsletterSync.ts')
} catch (err) {
  importFehler = err instanceof Error ? `${err.name}: ${err.message}` : String(err)
}
pruefe('Import von newsletterSync wirft bei gesperrtem Speicher nicht (liest auf Modulebene)', importFehler === undefined, importFehler)
/** Ist der Import gescheitert, wirft jede Nutzung (die Prüfungen darunter werden dann rot, die übrigen laufen weiter). */
const nichtGeladen = (): never => {
  throw new Error('newsletterSync nicht geladen')
}
const sync: typeof import('../web/src/lib/newsletterSync.ts') = importFehler
  ? (new Proxy({}, { get: () => nichtGeladen }) as never)
  : await import('../web/src/lib/newsletterSync.ts')
const { speicherHandle, speicherLesen, speicherLoeschen, speicherSchreiben } = await import('../web/src/lib/speicher.ts')
const { ecchiSetzen, ecchiZeigen } = await import('../web/src/lib/ecchi.ts')
const { createIdSet } = await import('../web/src/lib/idSet.ts')
const { useDbSchalter } = await import('../web/src/lib/db-schalter.ts')
const { reiseMerken, reiseVergessen, reiseWiederherstellen } = await import('../web/src/lib/empfehlung-reise-speicher.ts')
const { readAdminToken } = await import('../web/src/lib/admin-token.ts')

console.log('\nGesperrter Speicher (jeder Zugriff wirft SecurityError):')
pruefe('Kulisse wirft wirklich (lokal)', !ohneWurf(() => localStorage.getItem('a')).ok)
pruefe('Kulisse wirft wirklich (Sitzung)', !ohneWurf(() => sessionStorage.getItem('a')).ok)
const l = ohneWurf(() => speicherLesen('a'))
pruefe('speicherLesen wirft nicht und liefert undefined', l.ok && l.wert === undefined, l)
const lSitz = ohneWurf(() => speicherLesen('a', 'sitzung'))
pruefe('speicherLesen (Sitzung) wirft nicht und liefert undefined', lSitz.ok && lSitz.wert === undefined, lSitz)
const s = ohneWurf(() => speicherSchreiben('a', '1'))
pruefe('speicherSchreiben wirft nicht und meldet false', s.ok && s.wert === false, s)
const sSitz = ohneWurf(() => speicherSchreiben('a', '1', 'sitzung'))
pruefe('speicherSchreiben (Sitzung) wirft nicht und meldet false', sSitz.ok && sSitz.wert === false, sSitz)
const d = ohneWurf(() => speicherLoeschen('a'))
pruefe('speicherLoeschen wirft nicht und meldet false', d.ok && d.wert === false, d)
const dSitz = ohneWurf(() => speicherLoeschen('a', 'sitzung'))
pruefe('speicherLoeschen (Sitzung) wirft nicht und meldet false', dSitz.ok && dSitz.wert === false, dSitz)
const h = ohneWurf(() => speicherHandle('sitzung'))
pruefe('speicherHandle liefert einen leeren Speicher statt zu werfen', h.ok && ohneWurf(() => h.wert.getItem('a')).ok && h.ok && h.wert.getItem('a') === null, h)
pruefe('speicherHandle (lokal): Schreiben ins Leere wirft nicht', ohneWurf(() => speicherHandle().setItem('a', '1')).ok)

const e = ohneWurf(() => ecchiZeigen())
pruefe('ecchiZeigen: Vorgabe false, kein Wurf', e.ok && e.wert === false, e)
pruefe('ecchiSetzen wirft nicht', ohneWurf(() => ecchiSetzen(true)).ok)

const route = { view: 'datenbank' } as AppRoute
let schalter: ReturnType<typeof useDbSchalter> | undefined
const gesetzteRoute: Partial<AppRoute>[] = []
const Probe = () => {
  schalter = useDbSchalter(route, (n) => void gesetzteRoute.push(n))
  return null
}
const r = ohneWurf(() => renderToStaticMarkup(createElement(Probe)))
pruefe('Datenbank-Schalter: Rendern wirft nicht (Zustandsinitialisierer)', r.ok, r)
pruefe('Datenbank-Schalter: Vorgabe jede Staffel eigene Kachel (grouped false)', schalter?.grouped === false, schalter?.grouped)
const g = ohneWurf(() => schalter?.setGrouped(true))
pruefe('Datenbank-Schalter: setGrouped wirft nicht und gibt die Wahl an die Adresse weiter', g.ok && gesetzteRoute.some((n) => n.staffeln === true), { g, gesetzteRoute })

const ids = createIdSet('n90-ids')
pruefe('idSet.read: leere Menge, kein Wurf', ohneWurf(() => ids.read().size).ok)
const w = ohneWurf(() => ids.write(new Set([1, 2])))
pruefe('idSet.write wirft nicht', w.ok, w)
pruefe('idSet.write meldet die Änderung trotzdem an die Seite (Schalter im Detail bleiben im Gleichklang)', ereignisse.includes('n90-ids:changed'), ereignisse)

const v = ohneWurf(() => sync.useNewsletterVerbindung)
pruefe('Newsletter: Hook vorhanden', v.ok)
pruefe('Newsletter: getSyncToken undefined, kein Wurf', ohneWurf(() => sync.getSyncToken()).ok && sync.getSyncToken() === undefined)
pruefe('Newsletter: setSyncToken wirft nicht', ohneWurf(() => sync.setSyncToken('tok')).ok)
pruefe('Newsletter: setSyncMail wirft nicht', ohneWurf(() => sync.setSyncMail('a@b.de')).ok)
pruefe('Newsletter: gesendeterStand null, merkeGesendet und vergissAltenSendestand werfen nicht', ohneWurf(() => { sync.merkeGesendet('x'); sync.vergissAltenSendestand(); return sync.gesendeterStand() }).ok && sync.gesendeterStand() === null)
pruefe('Newsletter: clearSyncToken wirft nicht', ohneWurf(() => sync.clearSyncToken()).ok)
pruefe('Reise: reiseVergessen mit Standardspeicher wirft nicht', ohneWurf(() => reiseVergessen()).ok)
/* Der Standardwert eines Parameters wird vor dem Rumpf ausgewertet: auch der frühe Ausstieg (kein Kontext) greift schon auf den Speicher zu. */
pruefe('Reise: reiseMerken ohne Kontext wirft nicht (Standardwert des Speichers)', ohneWurf(() => reiseMerken({ phase: 'start' } as never, undefined)).ok)
const wieder = ohneWurf(() => reiseWiederherstellen(undefined as never, new Set()))
pruefe('Reise: reiseWiederherstellen wirft nicht und findet nichts', wieder.ok && wieder.wert === undefined, wieder)
const t = ohneWurf(() => readAdminToken())
pruefe('Admin-Schlüssel: aus der Adresse, auch ohne Sitzungsspeicher', t.ok && t.wert === 'geheim', t)

console.log('\nFunktionierender Speicher (Verhalten unverändert):')
gesperrt = false
pruefe('schreiben, lesen, löschen (lokal)', speicherSchreiben('k', 'v') && speicherLesen('k') === 'v' && lokal.get('k') === 'v' && speicherLoeschen('k') && speicherLesen('k') === undefined)
pruefe('Sitzung und lokal sind getrennt', speicherSchreiben('s', 'x', 'sitzung') && sitzung.get('s') === 'x' && !lokal.has('s') && speicherLesen('s') === undefined && speicherLesen('s', 'sitzung') === 'x')
pruefe('speicherHandle liefert den echten Speicher', speicherHandle().setItem('h', '1') === undefined && lokal.get('h') === '1')
ecchiSetzen(true)
pruefe('Ecchi: gesetzt, gelesen, wieder entfernt', ecchiZeigen() && lokal.get('ecchiZeigen') === '1' && (ecchiSetzen(false), !lokal.has('ecchiZeigen')))
ids.write(new Set([3, 4]))
pruefe('idSet: write legt die Liste ab, read liest sie', lokal.get('n90-ids') === '[3,4]' && [...ids.read()].join() === '3,4', lokal.get('n90-ids'))
schalter?.setGrouped(true)
pruefe('Datenbank-Schalter: gespeichertes 1 schaltet das Zusammenfassen ein', lokal.get('groupSeasons') === '1')
renderToStaticMarkup(createElement(Probe))
pruefe('Datenbank-Schalter: nächster Besuch liest das gespeicherte 1', schalter?.grouped === true, schalter?.grouped)
pruefe('Newsletter: Token und Mail liegen im Speicher, Verbindung gilt', ohneWurf(() => { sync.setSyncToken('tok'); sync.setSyncMail('a@b.de') }).ok && sync.getSyncToken() === 'tok' && lokal.get('newsletterMail') === 'a@b.de')
pruefe('Newsletter: clearSyncToken räumt auf', ohneWurf(() => sync.clearSyncToken()).ok && sync.getSyncToken() === undefined && !lokal.has('newsletterMail'))
pruefe('Admin-Schlüssel: kommt aus der Sitzung, wenn die Adresse ihn nicht mehr trägt', (() => {
  const win = (globalThis as unknown as { window: { location: { hash: string } } }).window
  readAdminToken()
  win.location.hash = '#/newsletter'
  return readAdminToken() === 'geheim' && sitzung.get('adminToken') === 'geheim'
})())

if (fehler) {
  console.error(`\n[speicher-gesperrt] ${fehler} von ${faelle} Prüfungen rot`)
  process.exit(1)
}
console.log(`\n[speicher-gesperrt] ${faelle} Prüfungen grün`)
