/**
 * Jede Kennung, unter der wir eine Prime-Seite kennen, steht mit Titel und Stand in `public/data/prime-bekannt.json`; was fehlt, zeigt die
 * Erweiterung als neu und lässt es melden.
 * Aufruf: node tools/prime-bekannt.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { bekanntePrimeSeiten, gepackt } from './prime-bekannt.mjs'

const detail = (k) => `https://www.amazon.de/gp/video/detail/${k}`
const GTI_A = 'amzn1.dv.gti.aaaaaaaa-1111-2222-3333-444444444444'
const GTI_B = 'amzn1.dv.gti.bbbbbbbb-1111-2222-3333-444444444444'
const weg = (url, dub) => ({ platform: 'primevideo', url, dub })
const beleg = (o) => ({ anilistId: 1, platform: 'primevideo', checkedAt: '2026-12-01', ...o })
const TITEL = { id: 1, titleDe: 'Probe', streams: [] }
const seiten = (o) => bekanntePrimeSeiten({ titel: [TITEL], belege: [], ...o })
const mitWegen = (...streams) => seiten({ titel: [{ ...TITEL, streams }] })

/* Wege */
assert.deepEqual(mitWegen(weg(detail('B0WEG00001'), true), weg('https://www.amazon.de/dp/B0WEG00002', false), weg(detail('0WEGLANG0000000000000000AB'))), {
  '0WEGLANG0000000000000000AB': ['Probe', null],
  B0WEG00001: ['Probe', 1],
  B0WEG00002: ['Probe', 0],
})
assert.deepEqual(mitWegen(weg(`https://watch.amazon.de/detail?gti=${GTI_A}`, true)), { [GTI_A]: ['Probe', 1] }, 'gti-Adresse')
assert.deepEqual(mitWegen(weg('https://www.amazon.de/s?k=Probe&i=instant-video'), { platform: 'disneyplus', url: 'https://www.disneyplus.com/detail/ABCDEFGHIJ' }, { platform: 'netflix' }), {}, 'Suche und andere Anbieter sind keine Prime-Seite')
assert.deepEqual(mitWegen({ platform: 'aniverse', url: detail('B0KANAL001'), dub: true }), { B0KANAL001: ['Probe', 1] }, 'ein Kanal liegt auf einer Amazon-Seite')
assert.deepEqual(Object.values(bekanntePrimeSeiten({ titel: [{ id: 2, titleEn: 'Nur englisch', streams: [weg(detail('B0WEG00003'))] }], belege: [] })), [['Nur englisch', null]])

/* Belege */
const NOTIZ = `Tonspuren: Deutsch — Amazon-Seite B0NOTIZ001: alle 12 Folgen geprüft, Seitenadresse: B0NOTIZ002, gti=${GTI_A}`
assert.deepEqual(seiten({ belege: [beleg({ url: detail('B0BELEG001'), dub: true, note: NOTIZ })] }), {
  B0BELEG001: ['Probe', 1],
  B0NOTIZ001: ['Probe', 1],
  B0NOTIZ002: ['Probe', 1],
  [GTI_A]: ['Probe', 1],
}, 'ein Beleg nennt bis zu vier Kennungen')
const zweimal = (a, b) => seiten({ belege: [beleg({ url: detail('B0BELEG001'), ...a }), beleg({ url: detail('B0BELEG001'), ...b })] }).B0BELEG001[1]
assert.equal(zweimal({ dub: true, checkedAt: '2026-12-02' }, { dub: false }), 1, 'der jüngste Beleg gilt, nicht der letzte in der Datei')
assert.equal(zweimal({ dub: false }, { checkedAt: '2026-12-02' }), 0, 'ein Beleg ohne Urteil löscht keines')
assert.deepEqual(seiten({ belege: [beleg({ url: detail('B0BELEG001'), anilistId: 9 }), beleg({ url: 'https://www.netflix.com/title/1', platform: 'netflix', note: 'Amazon-Seite B0FREMD001' })] }), {}, 'fremder Titel, fremder Anbieter')
const belegUndWeg = (b, w) => seiten({ titel: [{ ...TITEL, streams: [weg(detail('B0BEIDE001'), w)] }], belege: [beleg({ url: detail('B0BEIDE001'), dub: b })] }).B0BEIDE001[1]
assert.equal(belegUndWeg(false, true), 0, 'der Beleg schlägt den Weg')
assert.equal(belegUndWeg(undefined, true), 1, 'ohne Urteil im Beleg gilt der Weg')

assert.equal(zweimal({ dub: true }, { available: false, checkedAt: '2026-12-02' }), 'weg', 'nicht mehr im Angebot')
assert.equal(zweimal({ dub: true }, { staffelseiteGesperrt: true, dub: true, checkedAt: '2026-12-02' }), 'weg', 'eine Seite ohne Folgen ist nicht deutsch')
assert.equal(zweimal({ available: false }, { dub: true, checkedAt: '2026-12-02' }), 1, 'wieder da')

/* Entfernte Belege */
const entfernt = [
  { anilistId: 1, url: detail('B0LEER0001'), wegEntfaellt: true }, { anilistId: 1, url: detail('B0FALSCH01') },
  { anilistId: 9, url: detail('B0LEER0002'), wegEntfaellt: true }, { anilistId: 1, url: 'https://www.disneyplus.com/detail/ABCDEFGHIJ' }, { anilistId: 1 },
]
assert.deepEqual(seiten({ entfernt }), { B0FALSCH01: [null, 'liegt'], B0LEER0001: ['Probe', 'weg'], B0LEER0002: [null, 'weg'] })
assert.deepEqual(seiten({ entfernt, titel: [{ ...TITEL, streams: [weg(detail('B0FALSCH01'), true)] }] }).B0FALSCH01, ['Probe', 1], 'inzwischen richtig zugeordnet')

/* Zugeordnete und liegende Meldungen */
const zugeordnet = {
  [`${detail('B0ROH00001')}#1`]: { titleId: 1, plattform: 'primevideo', seite: 'B0ROH00002', asin: 'B0ROH00003', folgen: [{ sprachen: ['日本語'] }, { sprachen: ['Deutsch'] }] },
  [detail('B0ROH00004')]: { titleId: 1, plattform: 'primevideo', folgen: [{ sprachen: null }] },
  [detail('B0ROH00005')]: { titleId: 9, plattform: 'primevideo', folgen: [] },
  'https://www.netflix.com/title/1': { titleId: 1, plattform: 'netflix', seite: 'B0ROH00006', folgen: [] },
}
assert.deepEqual(seiten({ zugeordnet }), { B0ROH00001: ['Probe', 1], B0ROH00002: ['Probe', 1], B0ROH00003: ['Probe', 1], B0ROH00004: ['Probe', null] })
const liegt = { 'Seite B0LIEGT001 als Verweis an den Titel von Staffel 2 eintragen': [1], [`Seite ${detail('B0LIEGT002')} gehört schon einem anderen Titel: X`]: [2], 'Folgenzählung klären': [3] }
assert.deepEqual(seiten({ liegt, unzugeordnet: [{ url: detail('B0LIEGT003'), titel: 'Monster' }] }), { B0LIEGT001: [null, 'liegt'], B0LIEGT002: [null, 'liegt'], B0LIEGT003: ['Monster', 'liegt'] })
assert.deepEqual(seiten({ titel: [{ ...TITEL, streams: [weg(detail('B0LIEGT003'))] }], unzugeordnet: [{ url: detail('B0LIEGT003'), titel: 'Monster' }] }).B0LIEGT003, ['Probe', null], 'eine Seite mit Titel liegt nicht')

/* gti-Brücke */
const gti = { 'amazon:b0weg00001': GTI_A, 'amazon:b0andere01': GTI_B, 'amazon:b0fremd001': 'amzn1.dv.gti.cccccccc-1111-2222-3333-444444444444' }
const gebrueckt = seiten({ titel: [{ ...TITEL, streams: [weg(detail('B0WEG00001'), true), weg(`https://watch.amazon.de/detail?gti=${GTI_B}`, false)] }], gti })
assert.deepEqual([gebrueckt[GTI_A], gebrueckt.B0ANDERE01, Object.keys(gebrueckt).length], [['Probe', 1], ['Probe', 0], 4], 'in beide Richtungen, Unbekanntes kommt nicht dazu')

/* Gepackt */
assert.deepEqual(gepackt({ A: ['Eins', 1], B: ['Zwei', null], C: ['Eins', 'weg'], D: [null, 'liegt'] }), { titel: ['Eins', 'Zwei'], seiten: { A: [0, 1], B: [1, null], C: [0, 'weg'], D: [-1, 'liegt'] } })

/* Der Aufruf selbst: alle drei Titeldateien, fehlende Nebendateien stören nicht. */
const wurzel = mkdtempSync(join(tmpdir(), 'prime-bekannt-'))
try {
  for (const o of ['public/data', 'data']) mkdirSync(join(wurzel, o), { recursive: true })
  for (const [i, name] of ['titles', 'cartoons', 'animationsfilme'].entries()) {
    writeFileSync(join(wurzel, `public/data/${name}.json`), JSON.stringify([{ id: i + 1, titleDe: name, streams: [weg(detail(`B0DATEI00${i}`), true)] }]))
  }
  writeFileSync(join(wurzel, 'data/dub-confirmed.yaml'), `- anilistId: 2\n  platform: primevideo\n  url: ${detail('B0DATEI009')}\n  dub: false\n`)
  writeFileSync(join(wurzel, 'data/meldungen-liegen.json'), JSON.stringify({ liegt, verworfen: [] }))
  writeFileSync(join(wurzel, 'data/belege-entfernt.yaml'), `# Kopf\n- anilistId: 3\n  url: ${detail('B0LEER0003')}\n  wegEntfaellt: true\n`)
  /* Eine Seite, die diesem Titel entzogen ist, kommt auch über die Rohfolgen nicht zurück (`leseZugeordnet`). */
  const folgen = [{ sprachen: ['Deutsch'] }]
  const roh = (seite) => ({ titleId: 3, seite, plattform: 'primevideo', folgen })
  writeFileSync(join(wurzel, 'data/prime-zugeordnet.json'), JSON.stringify({ [`${detail('B0LEER0003')}#1`]: roh('B0LEER0003'), [`${detail('B0ROHF0003')}#1`]: roh('B0ROHF0003') }))
  const lauf = spawnSync(process.execPath, [resolve(import.meta.dirname, 'prime-bekannt.mjs')], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', windowsHide: true, timeout: 60_000 })
  assert.equal(lauf.status, 0, lauf.stderr)
  assert.deepEqual(JSON.parse(readFileSync(join(wurzel, 'public/data/prime-bekannt.json'), 'utf8')), {
    titel: ['titles', 'cartoons', 'animationsfilme'],
    seiten: { B0DATEI000: [0, 1], B0DATEI001: [1, 1], B0DATEI002: [2, 1], B0DATEI009: [1, 0], B0LEER0003: [2, 'weg'], B0LIEGT001: [-1, 'liegt'], B0LIEGT002: [-1, 'liegt'], B0ROHF0003: [2, 1] },
  })
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('Bekannte Prime-Seiten: jede Kennung mit Titel und Stand, nichts Fremdes.')
