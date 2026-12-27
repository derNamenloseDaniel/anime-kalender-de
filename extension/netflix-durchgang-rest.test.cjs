/**
 * Netflix-Durchgang, Reste aus PR 4190 (Mutationsprobe): Knopf-Schreiber, Datum aus dem Erinnern-Fenster, Zähler der Schlusszeile.
 * Jeder Fall hält einen Mutanten aus `tools/mutationen/netflix-durchgang-rest.json` rot.
 */
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const vm = require('node:vm')

const lies = (n) => readFileSync(resolve(__dirname, n), 'utf8')
const kontext = { globalThis: null, console }
kontext.globalThis = kontext
vm.createContext(kontext)
vm.runInContext(lies('netflix-erinnern.js'), kontext)
for (const d of ['netflix-uebernahme.js', 'netflix-durchgang-steuerung.js']) vm.runInContext(lies(d), kontext)
const { akNetflixKnopfSchreiben, akNetflixDatumKurz, akNetflixEndeZeigen } = kontext

const element = (klassen = []) => {
  const _ = new Set(klassen)
  return {
    hidden: true,
    disabled: false,
    textContent: 'alt',
    classList: {
      add: (...n) => n.forEach((x) => _.add(x)),
      remove: (...n) => n.forEach((x) => _.delete(x)),
      contains: (n) => _.has(n),
      toggle: (n, an) => (an ? _.add(n) : _.delete(n)),
    },
    klassen: () => [..._].sort(),
  }
}

/* --- Knopf-Schreiber: die Klasse wechselt, nichts Altes bleibt --- */
for (const alt of ['ak-ja', 'ak-nein', 'ak-leer']) {
  const el = element([alt])
  akNetflixKnopfSchreiben(el, { text: 'Melden', klasse: 'ak-ja', aktiv: true }, '/title/1')
  assert.deepEqual(el.klassen(), ['ak-ja'], `von ${alt} nach ak-ja`)
  assert.equal(el.textContent, 'Melden')
  assert.equal(el.disabled, false)
  const el2 = element([alt])
  akNetflixKnopfSchreiben(el2, { text: 'Nein', klasse: 'ak-nein', aktiv: true }, '/title/1')
  assert.deepEqual(el2.klassen(), ['ak-nein'], `von ${alt} nach ak-nein`)
}
{
  const el = element(['ak-ja'])
  akNetflixKnopfSchreiben(el, null, '/title/1')
  assert.deepEqual(el.klassen(), ['ak-leer'])
  assert.equal(el.textContent, 'Nichts zu melden')
  assert.equal(el.disabled, true, 'ohne Text nicht klickbar')
  assert.equal(el.hidden, false, 'nie versteckt')
}
for (const rueck of ['ak-erfolg', 'ak-fehler']) {
  const el = element([rueck])
  el.textContent = 'Rückmeldung'
  akNetflixKnopfSchreiben(el, { text: 'Melden', klasse: 'ak-ja', aktiv: true }, '/title/1')
  /* Erster Aufruf: Pfad neu → Rückmeldung fällt weg; zweiter Aufruf auf derselben Adresse lässt sie stehen. */
  el.classList.add(rueck)
  el.textContent = 'Rückmeldung'
  akNetflixKnopfSchreiben(el, { text: 'Melden', klasse: 'ak-ja', aktiv: true }, '/title/1')
  assert.equal(el.textContent, 'Rückmeldung', `${rueck} bleibt auf derselben Adresse`)
  akNetflixKnopfSchreiben(el, { text: 'Melden', klasse: 'ak-ja', aktiv: true }, '/title/2')
  assert.equal(el.textContent, 'Melden', `${rueck} fällt bei Adresswechsel weg`)
  assert.ok(!el.classList.contains(rueck))
}

/* --- Datum: Monatskürzel, Schreibweisen --- */
const datum = [
  ['19. November', '19.11.'], ['3. Okt. 2026', '3.10.'], ['05. Dezember', '5.12.'], ['5. Juni', '5.6.'], ['5. Juli', '5.7.'],
  ['3. Mar. 2026', '3.3.'], ['3. März', '3.3.'], ['19.November', '19.11.'], ['1. JANUAR', '1.1.'], ['9. Feb', '9.2.'], ['9. Mai', '9.5.'],
  ['12. Sept.', '12.9.'], ['Ab 7. Aug.', '7.8.'], ['2. Apr', '2.4.'],
]
for (const [text, erwartet] of datum) assert.equal(akNetflixDatumKurz(text), erwartet, text)
assert.equal(akNetflixDatumKurz('nichts'), null)
assert.equal(akNetflixDatumKurz('3. Xyz'), null)

/* --- Schlussbericht (gemeinsamer Endkasten `durchgang-ende.js`): fertig oder abgebrochen, Bremse-Titel, Übersprungene --- */
vm.runInContext(lies('durchgang-ende.js'), kontext)
const GRUENDE = { 1: 'keine Folgenliste in 20 s', 2: 'Erinnern-Knopf mit Datum (19.11.)' }
const endeVon = (grund, uebersprungen) => kontext.akNetflixEndeDaten({ grund, uebersprungen, zaehlung: { besucht: 4, gemessen: 1, wartend: 0, uebersprungen: uebersprungen.length } }, 0, (id) => ({ titel: `T${id}`, grund: GRUENDE[id] }))
const stufe = (d) => kontext.akDurchgangEndeModell(d).stufe
const bremseUndZwei = endeVon('Netflix zeigte 3 Titel ohne Inhalt', ['1', '2'])
assert.equal(kontext.akDurchgangEndeText(bremseUndZwei), 'Durchgang fertig\n4 besucht · 1 gemessen · 0 warten auf Übernahme · 3 ohne Inhalt, bleiben offen\nübersprungen, bleiben offen (1):\n• T1 – keine Folgenliste in 20 s\nzurückgestellt (1):\n• T2 – Erinnern-Knopf mit Datum (19.11.)', 'Bremse-Titel als Zahl, Übersprungene und Erinnern-Knopf getrennt')
assert.equal(stufe(bremseUndZwei), 'pruefen', 'Bremse-Titel und Übersprungene: gelb')
assert.equal(stufe(endeVon('Netflix zeigte 3 Titel ohne Inhalt', [])), 'pruefen', 'nur Bremse-Titel: gelb')
assert.equal(stufe(endeVon('kein offener Auftrag mehr', ['2'])), 'gut', 'nur Erinnern-Knopf (zurückgestellt): grün')
assert.equal(stufe(endeVon('kein offener Auftrag mehr', [])), 'gut', 'nichts offen: grün')
const abbruch = endeVon('abgebrochen', ['1'])
assert.equal(abbruch.fertig, false, 'Abbruch ist nicht fertig')
assert.equal(kontext.akDurchgangEndeText(abbruch).split('\n')[0], 'Durchgang abgebrochen · abgebrochen', 'Abbruch nennt den Grund im Kopf')
assert.equal(stufe(endeVon('Schutz: zu viele Sprünge', [])), 'fehler', 'Abbruch durch Schutz: rot')
assert.equal(typeof akNetflixEndeZeigen, 'function')

console.log('netflix-durchgang-rest.test: ok (Knopf-Schreiber, Datum, Schlusszeile)')
