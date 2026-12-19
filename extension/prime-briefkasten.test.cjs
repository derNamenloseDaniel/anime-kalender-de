/**
 * `akPrimeBriefkastenLesen` (prime-briefkasten.js) und seine Naht in `briefkastenHolen()` (amazon.js).
 *
 * Das Modul wird wirklich ausgeführt; `briefkastenHolen()` wird aus amazon.js geschnitten und mit
 * Attrappen für Abruf, Aufräumen und Stand gespielt. Erwartete Werte stehen als Literale da (aus dem
 * Stand vor der Auslagerung, Umbau-Vergleich alt gegen neu).
 */
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const { amazonQuelltext } = require('./test-lader.cjs')

const fehler = []
function pruefe(name, ok, gefunden) {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const modul = readFileSync(resolve(__dirname, 'prime-briefkasten.js'), 'utf8')
const amazon = amazonQuelltext()
const kasten = {}
new Function('globalThis', modul)(kasten)
const lesen = (daten) => kasten.akPrimeBriefkastenLesen(daten)
const alsListe = (menge) => (menge === null ? null : [...menge])

console.log('Briefkasten: Antwort lesen, Naht in briefkastenHolen\n')

const voll = lesen({ adressen: ['a1'], gemeldet: ['g1', 'g2'], gemeldeteSuchen: ['s1'], gemeldeteSeiten: ['p1', 'p2'], erwartungen: { k: ['x'] } })
pruefe('gemeldet gewinnt gegen adressen', JSON.stringify(alsListe(voll.adressen)) === '["g1","g2"]', alsListe(voll.adressen))
pruefe('Rückfall auf adressen ohne gemeldet', JSON.stringify(alsListe(lesen({ adressen: ['a1', 'a2'] }).adressen)) === '["a1","a2"]')
pruefe('gemeldet als Nicht-Liste: Rückfall auf adressen', JSON.stringify(alsListe(lesen({ adressen: ['a1'], gemeldet: 'x' }).adressen)) === '["a1"]')
pruefe('leeres gemeldet gilt (kein Rückfall)', alsListe(lesen({ adressen: ['a1'], gemeldet: [] }).adressen).length === 0)
pruefe('Suchen und Seiten als Mengen', JSON.stringify([alsListe(voll.suchen), alsListe(voll.seiten)]) === '[["s1"],["p1","p2"]]')
pruefe('Suchen und Seiten fehlen: null', lesen({ adressen: [] }).suchen === null && lesen({ adressen: [] }).seiten === null)
pruefe('Suchen und Seiten keine Liste: null', lesen({ adressen: [], gemeldeteSuchen: 'x', gemeldeteSeiten: 5 }).suchen === null && lesen({ adressen: [], gemeldeteSeiten: 5 }).seiten === null)
pruefe('Erwartungen: Objekt wird durchgereicht', voll.erwartungen.k[0] === 'x')
pruefe('Erwartungen: Text und null werden null', lesen({ adressen: [], erwartungen: 'x' }).erwartungen === null && lesen({ adressen: [], erwartungen: null }).erwartungen === null)

/* Naht: briefkastenHolen aus amazon.js, mit den Zuständen der Hülle */
function schneide() {
  const von = amazon.indexOf('  let briefkastenGeholtAm = 0')
  const bis = amazon.indexOf('  /**\n   * Ist unter dieser Adresse schon gemeldet worden?')
  return amazon.slice(von, bis)
}
async function hole(antwort, { stand = { ziele: 7 } } = {}) {
  const ruf = []
  const k = {
    ...kasten,
    AK_OFFENE_AMAZON_ERZEUGT: '2026-11-20T10:00:00Z',
    akGemeldetSeit: async (v) => ruf.push(['seit', v]),
    akPrimeAufraeumen: (erl) => ({ bereinigt: erl, entfernt: 0 }),
    akPrimeStandLaden: async () => { ruf.push(['stand']); return stand },
  }
  const ref = {}
  const fetchAttrappe = async () => ({ ok: true, json: async () => antwort })
  const rumpf = `let briefkastenAdressen = null; let briefkastenSuchen = 'alt'; let briefkastenSeiten = 'alt'; let briefkastenErwartungen = 'alt'
    let standZiele = { ziele: 1 }; let erledigt = {}
    ${schneide()}
    ref.s = () => ({ ad: alsListe(briefkastenAdressen), su: alsListe(briefkastenSuchen), se: alsListe(briefkastenSeiten), er: briefkastenErwartungen, st: standZiele })
    return briefkastenHolen`
  const holen = new Function('globalThis', 'fetch', 'WORKER', 'liste', 'frischGemeldet', 'speicherSchreiben', 'uebersichtZeichnen', 'ref', 'alsListe', rumpf)(
    k, fetchAttrappe, 'https://w.test', () => null, new Set(), () => {}, () => {}, ref, alsListe)
  await holen(true)
  return { zustand: ref.s(), ruf }
}
const eins = { adressen: ['a1'], gemeldet: ['g1'], gemeldeteSuchen: ['s1'], gemeldeteSeiten: ['p1'], erwartungen: { k: 1 } }
hole(eins).then(({ zustand }) => {
  pruefe('Naht: Adressen aus gemeldet', JSON.stringify(zustand.ad) === '["g1"]', zustand.ad)
  pruefe('Naht: Suchen, Seiten, Erwartungen gelangen in den Zustand', JSON.stringify([zustand.su, zustand.se, zustand.er]) === '[["s1"],["p1"],{"k":1}]', [zustand.su, zustand.se, zustand.er])
  pruefe('Naht: Stand kommt aus dem Worker', zustand.st.ziele === 7, zustand.st)
  return hole({ adressen: ['a1'] }, { stand: null })
}).then(({ zustand }) => {
  pruefe('Naht: ohne Felder werden Suchen, Seiten, Erwartungen null', zustand.su === null && zustand.se === null && zustand.er === null, zustand)
  pruefe('Naht: ohne Stand bleibt der ältere', zustand.st.ziele === 1, zustand.st)
  if (fehler.length) {
    console.error(`\n${fehler.length} Zusicherung(en) verletzt.`)
    process.exit(1)
  }
  console.log('\nAlle Zusicherungen erfüllt.')
})
