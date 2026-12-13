/**
 * Zusicherungen zu `shared/prime-uebersicht.ts` und seiner Anwendung im Worker (F177, 13.12.2026): Amazons „Fortsetzen“ startet
 * den Player, wenn im Konto Fortschritt steht; `?autoplay=0` zeigt die Übersicht. Der Zusatz steht nur an der Ausgabe
 * (`ziel` des Prüfstands) — Vergleiche, `ziele` und gemeldete Adressen bleiben ohne. Läuft in `check:logic`.
 */
import { readFileSync } from 'node:fs'
import { primeUebersicht } from '../shared/prime-uebersicht.ts'
import { rechneAnbieter, type Gemeldet } from '../worker/src/pruefung-stand-anbieter.ts'
import { ohneZurueck } from '../worker/src/pruefung-zurueck.ts'

let fehler = 0
function pruefe(text: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) {
    fehler++
    console.error(`FEHLER ${text}:\n  ist  ${JSON.stringify(ist)}\n  soll ${JSON.stringify(soll)}`)
  }
}

const D = 'https://www.amazon.de/gp/video/detail/B09FRLPFK4'
pruefe('ohne Query', primeUebersicht(D), `${D}?autoplay=0`)
pruefe('mit Query bleibt sie', primeUebersicht(`${D}?ref_=atv_dl_rdr`), `${D}?ref_=atv_dl_rdr&autoplay=0`)
pruefe('mit #-Teil: Zusatz davor', primeUebersicht(`${D}#episodes`), `${D}?autoplay=0#episodes`)
pruefe('Query und #', primeUebersicht(`${D}?a=1#x`), `${D}?a=1&autoplay=0#x`)
pruefe('kein doppelter Parameter', primeUebersicht(`${D}?autoplay=0`), `${D}?autoplay=0`)
pruefe('autoplay=1 wird 0, Rest bleibt', primeUebersicht(`${D}?autoplay=1&b=2`), `${D}?autoplay=0&b=2`)
pruefe('zweimal angewendet = einmal', primeUebersicht(primeUebersicht(D)), `${D}?autoplay=0`)
pruefe('ohne www', primeUebersicht('https://amazon.de/gp/video/detail/B09FRLPFK4'), 'https://amazon.de/gp/video/detail/B09FRLPFK4?autoplay=0')
pruefe('Pfadteil dp bleibt unverändert', primeUebersicht('https://www.amazon.de/dp/B09FRLPFK4'), 'https://www.amazon.de/dp/B09FRLPFK4')
pruefe('Suchadresse bleibt', primeUebersicht('https://www.amazon.de/s?k=x&i=instant-video'), 'https://www.amazon.de/s?k=x&i=instant-video')
pruefe('anderer Anbieter bleibt', primeUebersicht('https://www.netflix.com/title/80057281'), 'https://www.netflix.com/title/80057281')
pruefe('Großschreibung des Hosts', primeUebersicht('https://WWW.AMAZON.DE/gp/video/detail/B09FRLPFK4'), 'https://WWW.AMAZON.DE/gp/video/detail/B09FRLPFK4?autoplay=0')
pruefe('leer / null', [primeUebersicht(''), primeUebersicht(null), primeUebersicht(undefined)], ['', null, undefined])

const gemeldet = (teil: Partial<Gemeldet> = {}): Gemeldet => ({ unterwegs: new Map(), seitPruefstand: new Map(), staffeln: new Map(), wartendeStaffeln: new Map(), ...teil })
const A = 'https://www.amazon.de/gp/video/detail/B0AAAAAAAA'
const roh = (ziele: { url: string; titel: string }[]) => ({ name: 'Prime Video', plattform: 'prime', offen: 2, gesamt: 2, gemeldet: 0, ziele })

const r = rechneAnbieter(roh([{ url: D, titel: 'Do, Re & Mi' }, { url: A, titel: 'A' }]), gemeldet())
pruefe('rechneAnbieter: ziel trägt autoplay=0', r.ziel, `${D}?autoplay=0`)
pruefe('rechneAnbieter: ziele bleiben ohne Zusatz (Schlüssel der Erweiterung)', r.ziele.map((z) => z.url), [D, A])

/* Eine ohne Zusatz gemeldete Adresse zählt als erledigt; das nächste Ziel trägt den Zusatz. */
const erledigt = rechneAnbieter(roh([{ url: D, titel: 'Do, Re & Mi' }, { url: A, titel: 'A' }]), gemeldet({ seitPruefstand: new Map([['prime', new Set([D])]]) }))
pruefe('erledigt greift weiter, nächstes Ziel mit Zusatz', [erledigt.titel, erledigt.ziel], [1, `${A}?autoplay=0`])

/* `ohneZurueck` setzt `ziel` neu: auch dort der Zusatz, `ziele` unverändert. */
const z = ohneZurueck(r, new Map())
pruefe('ohneZurueck: ziel mit Zusatz, ziele ohne', [z.ziel, z.ziele.map((x) => x.url)], [`${D}?autoplay=0`, [D, A]])
pruefe('ohne Ziel bleibt null', rechneAnbieter(roh([]), gemeldet()).ziel, null)
pruefe('Netflix-Ziel bleibt unverändert', rechneAnbieter({ ...roh([{ url: 'https://www.netflix.com/title/1', titel: 'N' }]), plattform: 'netflix' }, gemeldet()).ziel, 'https://www.netflix.com/title/1')

/* Die Erweiterung kann nichts importieren: ihre Kopie (`extension/prime-titelseite.js`) muss dasselbe liefern wie `shared/`. */
const welt: { akPrimeUebersicht?: (u: string | null | undefined) => string | null | undefined } = {}
new Function('globalThis', readFileSync(new URL('../extension/prime-titelseite.js', import.meta.url), 'utf8'))(welt)
const FAELLE = [D, `${D}?ref_=atv_dl_rdr`, `${D}#episodes`, `${D}?a=1#x`, `${D}?autoplay=0`, `${D}?autoplay=1&b=2`, `${D}?autoplay`, 'https://amazon.de/gp/video/detail/B09FRLPFK4',
  'https://www.amazon.de/dp/B09FRLPFK4', 'https://www.amazon.de/s?k=x&i=instant-video', 'https://www.netflix.com/title/80057281', '', null, undefined]
pruefe('Erweiterung liefert dasselbe wie shared (Kopie)', FAELLE.map((f) => welt.akPrimeUebersicht?.(f)), FAELLE.map((f) => primeUebersicht(f)))

if (fehler) process.exit(1)
console.log('check-prime-uebersicht: ok')
