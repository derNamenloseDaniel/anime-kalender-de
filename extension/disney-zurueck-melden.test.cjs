/**
 * Disney+: Die Zurückstellungen des Durchgangs gehen an den Worker (13.12.2026), nur bei geänderter Menge und nach einem
 * Fehlschlag frühestens zehn Minuten später. Geprüft wird `akDisneyZurueckMelden` aus `disney-zurueck-melden.js` mit festem
 * Speicher, fester Uhr und einer Attrappe für den Abruf; den Rumpf nimmt der Worker an (`tools/worker-wie-erweiterung.test.ts`).
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')

const lies = (n) => readFileSync(`${__dirname}/${n}`, 'utf8')
const fehler = []
function pruefe(name, ok, gefunden) {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const JETZT = Date.parse('2026-12-13T17:00:00Z')
const TAG = 24 * 3600 * 1000
const k = { JSON, Math, Date, Intl, Object, Array, Number, String, Promise }
k.globalThis = k
vm.runInNewContext(lies('disney-durchgang.js'), k)
vm.runInNewContext(lies('disney-zurueck-melden.js'), k)

const speicher = (start) => {
  const m = new Map(Object.entries(start))
  return { getItem: (s) => (m.has(s) ? m.get(s) : null), setItem: (s, w) => m.set(s, String(w)), m }
}
const url = 'https://www.disneyplus.com/de-de/movies/children-of-the-sea/PPmmokvapG3T'
const serie = 'https://www.disneyplus.com/de-de/browse/entity-5973d358-1997-47d0-942d-e85b455ed9db'
const abgelaufen = 'https://www.disneyplus.com/de-de/series/aoashi/27OVvACG0ySD'

async function lauf() {
  const dauer = speicher({ 'ak-disney-zurueck': JSON.stringify({ [url]: JETZT - TAG, [serie]: JETZT, [abgelaufen]: JETZT - 8 * TAG }) })
  const rumpf = k.akDisneyZurueckRumpf(dauer, JETZT)
  pruefe('Rumpf: nur gültige Einträge, Kennung bis 64 Zeichen, sortiert', JSON.stringify(Object.keys(rumpf.eintraege)) === JSON.stringify(['PPmmokvapG3T', 'entity-5973d358-1997-47d0-942d-e85b455ed9db']), rumpf)
  pruefe('Rumpf: bis = Merkzeit + 7 Tage', rumpf.eintraege.PPmmokvapG3T.bis === JETZT + 6 * TAG, rumpf.eintraege.PPmmokvapG3T)

  let uhr = JETZT
  const gesendet = []
  let antwortOk = true
  const o = {
    dauer,
    jetzt: () => uhr,
    token: async () => 'tok',
    holen: async (adresse, opt) => {
      gesendet.push({ adresse, rumpf: JSON.parse(opt.body), token: opt.headers['X-Lauf-Token'] })
      return { ok: antwortOk }
    },
    version: () => '4.99.0',
  }
  const erst = await k.akDisneyZurueckMelden(o)
  pruefe('erste Meldung geht raus', erst.art === 'gesendet' && gesendet.length === 1, erst)
  pruefe('an ?zurueck=1 mit Token, Plattform und Version', gesendet[0].adresse.endsWith('/pruefung?zurueck=1') && gesendet[0].token === 'tok' && gesendet[0].rumpf.plattform === 'disneyplus' && gesendet[0].rumpf.version === '4.99.0', gesendet[0])
  const gleich = await k.akDisneyZurueckMelden(o)
  pruefe('unveränderte Menge: keine zweite Meldung', gleich.art === 'gleich' && gesendet.length === 1, gleich)

  /* Neue Zurückstellung, aber der Worker lehnt ab: zehn Minuten Pause, dann erneut. */
  dauer.setItem('ak-disney-zurueck', JSON.stringify({ [url]: JETZT - TAG, [serie]: JETZT, [abgelaufen]: JETZT }))
  antwortOk = false
  uhr += 11 * 60 * 1000
  const abgelehnt = await k.akDisneyZurueckMelden(o)
  pruefe('Ablehnung: Wiederholung in zehn Minuten', abgelehnt.art === 'abgelehnt' && abgelehnt.spaeter === 10 * 60 * 1000, abgelehnt)
  uhr += 60 * 1000
  const zuFrueh = await k.akDisneyZurueckMelden(o)
  pruefe('innerhalb der zehn Minuten: später', zuFrueh.art === 'spaeter' && zuFrueh.spaeter === 9 * 60 * 1000 && gesendet.length === 2, zuFrueh)
  antwortOk = true
  uhr += 9 * 60 * 1000
  const nach = await k.akDisneyZurueckMelden(o)
  pruefe('nach der Pause: gesendet', nach.art === 'gesendet' && gesendet.length === 3 && Object.keys(gesendet[2].rumpf.eintraege).length === 3, nach)

  const ohne = await k.akDisneyZurueckMelden({ ...o, dauer: speicher({ 'ak-disney-zurueck': JSON.stringify({ [url]: JETZT }) }), token: async () => null })
  pruefe('ohne Token: nichts gesendet', ohne.art === 'ohne-token' && gesendet.length === 3, ohne)
  const leer = await k.akDisneyZurueckMelden({ ...o, dauer: speicher({}) })
  pruefe('nie gemeldet und nichts zurückgestellt: nichts zu senden', leer.art === 'gleich', leer)

  if (fehler.length) {
    console.error(`\n${fehler.length} Fehler`)
    process.exit(1)
  }
  console.log('\nDisney+-Zurückstellungen: Meldung an den Worker ok')
}
lauf()
