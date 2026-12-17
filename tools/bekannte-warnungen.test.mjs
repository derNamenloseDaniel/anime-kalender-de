// Bekannte Warnungen: gültiger Eintrag nimmt ab, abgelaufener nicht, anderer Text bleibt sichtbar; dazu der echte Eintrag im Repo.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { abgelaufenZeile, baldAbZeile, bekanntZeile, ladeBekannte, nimmBekannteAb, wendeBekannteAn } from './bekannte-warnungen.mjs'

// Die Wache vergleicht mit der Art im Verlauf, und die ist der `name:` des Workflows (bestand-bauen.yml), nicht ein Kurzname.
const WF = 'Bestand — zusammenführen und bauen'
const EINTRAG = { workflow: WF, muster: 'Mängel Stillstand:.*— gestiegen: sprecher$', bis: '2026-11-30', notiz: 'sprecher bekannt, Besitzer Wochenlauf 30.11.' }
const SPRECHER = { workflow: WF, notiz: 'Mängel Stillstand: seit 2026-11-22: 1 gestiegen (Arten: Logzeile MAENGEL_STILLSTAND_ARTEN) — gestiegen: sprecher' }
const am = (iso) => Date.parse(iso)

const vorBis = wendeBekannteAn([EINTRAG], [SPRECHER], am('2026-11-30T23:00:00Z'))
assert.equal(vorBis.bekannt.length, 1, 'vor bis (auch am Tag selbst): abgenommen')
assert.equal(vorBis.abgelaufen.length, 0)
assert.equal(bekanntZeile(EINTRAG), 'bekannt bis 2026-11-30: sprecher bekannt, Besitzer Wochenlauf 30.11. (Bestand — zusammenführen und bauen)')

const nachBis = wendeBekannteAn([EINTRAG], [SPRECHER], am('2026-12-01T00:00:00Z'))
assert.equal(nachBis.bekannt.length, 0, 'nach bis: Warnung bleibt sichtbar')
assert.deepEqual(nachBis.abgelaufen, [EINTRAG], 'nach bis: Eintrag als abgelaufen gemeldet')
assert.match(abgelaufenZeile(EINTRAG), /^abgelaufen: Bestand — zusammenführen und bauen .*entfernen oder verlängern$/)

const jetzt = am('2026-11-26T00:00:00Z')
const andereArt = { ...SPRECHER, notiz: SPRECHER.notiz.replace('sprecher', 'sprecher; fsk') }
const andereZahl = { ...SPRECHER, notiz: SPRECHER.notiz + ' | ohne Abbau: fsk' }
const anderer = { workflow: WF, notiz: 'Crunchyroll-Folgen ohne Termin (2): Last Boss #1' }
const fremd = { ...SPRECHER, workflow: 'Deploy' }
const gemischt = wendeBekannteAn([EINTRAG], [andereArt, andereZahl, anderer, fremd, SPRECHER], jetzt)
assert.deepEqual(gemischt.bekannt.map((b) => b.warnung), [SPRECHER], 'nur der passende Text, nie ein Freibrief je Workflow')

// Segmente: der Stillstand-Satz steht immer hinten, davor stehen fremde Warnungen (` · `, bestand-bauen.yml). Ein fremdes Segment, davor oder danach, hält die ganze Warnung sichtbar.
const davor = { workflow: WF, notiz: `Datenqualität hart rot: Klammer · ${SPRECHER.notiz}` }
const davorCr = { workflow: WF, notiz: `Crunchyroll-Folgen ohne Termin (2): Last Boss #1 · ${SPRECHER.notiz}` }
const danach = { workflow: WF, notiz: `${SPRECHER.notiz} · Neue Meldungen zurückgestellt: x` }
const segmente = wendeBekannteAn([EINTRAG], [davor, davorCr, danach, SPRECHER], jetzt)
assert.deepEqual(segmente.bekannt.map((b) => b.warnung), [SPRECHER], 'nur der reine Stillstand-Satz wird abgenommen')
assert.deepEqual(segmente.unbekannt.map((u) => u.rest), [['Datenqualität hart rot: Klammer'], ['Crunchyroll-Folgen ohne Termin (2): Last Boss #1'], ['Neue Meldungen zurückgestellt: x']], 'unbekannter Rest wird genannt, das bekannte Segment nicht')
const vorangestellt = { workflow: WF, notiz: `Fremdtext ${SPRECHER.notiz}` }
assert.equal(wendeBekannteAn([EINTRAG], [vorangestellt], jetzt).bekannt.length, 0, 'Muster gilt ganz: Text vor dem Satz im selben Segment bleibt sichtbar')
const zweiter = {...EINTRAG, muster: 'Datenqualität hart rot: Klammer', notiz: 'Klammer bekannt' }
assert.equal(wendeBekannteAn([EINTRAG, zweiter], [davor], jetzt).bekannt.length, 1, 'jedes Segment bekannt: abgenommen')

// Verdrahtung: nimmBekannteAb sendet genau einmal, nur bei vollständig bekannter Warnung mit lauf_id, Token und ohne --trocken.
const lauf = (w, ...id) => ({ workflow: WF, notiz: w.notiz, laufId: id.length ? id[0] : 'L1', r: { art: WF, zustand: 'warnung', am: 'x', stunden: 1 } })
const fahre = async (warnungen, opt = {}) => {
  const gesendet = []
  const zeilen = []
  await nimmBekannteAb({
    eintraege: [EINTRAG],
    warnungen,
    jetztMs: jetzt,
    trocken: false,
    token: 'T',
    log: (z) => zeilen.push(z),
    senden: async (id, notiz) => gesendet.push([id, notiz]),
    zeigeWarnung: (w, rest) => `WARNUNG ${w.laufId}: ${rest}`,
    ...opt,
  })
  return { gesendet, zeilen }
}
const ok = await fahre([lauf(SPRECHER)])
assert.deepEqual(ok.gesendet, [['L1', 'bekannt bis 2026-11-30: sprecher bekannt, Besitzer Wochenlauf 30.11.']], 'passende Warnung: genau ein POST')
const trocken = await fahre([lauf(SPRECHER)], { trocken: true })
assert.equal(trocken.gesendet.length, 0, '--trocken: kein POST')
assert.match(trocken.zeilen[0], /\(trocken, nicht abgenommen\)$/)
assert.equal((await fahre([lauf(SPRECHER)], { token: '' })).gesendet.length, 0, 'ohne Token: kein POST')
const fremdLauf = await fahre([lauf(davor)])
assert.equal(fremdLauf.gesendet.length, 0, 'fremde Warnung: kein POST')
assert.deepEqual(fremdLauf.zeilen, ['WARNUNG L1: Datenqualität hart rot: Klammer'], 'fremde Warnung bleibt sichtbar, mit unbekanntem Rest')
for (const fehlt of [undefined, null]) {
  const ohneId = await fahre([lauf(SPRECHER, fehlt)])
  assert.equal(ohneId.gesendet.length, 0, 'ohne lauf_id: kein POST (nie mit undefined)')
  assert.match(ohneId.zeilen[0], /\(ohne lauf_id, nicht abgenommen\)$/)
}
const alt = await fahre([], { jetztMs: am('2026-12-01T00:00:00Z') })
assert.deepEqual(alt.zeilen, [abgelaufenZeile(EINTRAG)], 'abgelaufener Eintrag: gemeldet auch ohne Warnung')

// Vorwarnung (N-438): ein gültiger Eintrag, der in höchstens einem Tag abläuft, erscheint als eigene ⚠ WARNUNG-Zeile (nie ALARM),
// nimmt aber weiter ab. Feste Uhr 16.12.2026 00:00 UTC; je Rolle zwei Einträge: abgelaufen, läuft morgen ab, läuft später ab.
const V = (muster, bis) => ({ workflow: WF, muster, bis, notiz: `Notiz ${muster}` })
const ALT_A = V('Alt A', '2026-12-15') // Ablauf 16.12. 00:00, genau jetzt: abgelaufen
const ALT_B = V('Alt B', '2026-12-01')
const BALD_A = V('Bald A', '2026-12-16') // Ablauf 17.12. 00:00, genau ein Tag: Vorwarnung
const BALD_B = V('Mängel Stillstand:.*— gestiegen: sprecher', '2026-12-16')
const SPAET_A = V('Spät A', '2026-12-17') // Ablauf 18.12. 00:00, zwei Tage: still
const SPAET_B = V('Spät B', '2027-01-31')
const VIER = [SPAET_A, BALD_A, ALT_A, SPAET_B, ALT_B, BALD_B]
const morgen = am('2026-12-16T00:00:00Z')
const vor = wendeBekannteAn(VIER, [SPRECHER], morgen)
assert.deepEqual(vor.baldAb, [BALD_A, BALD_B], 'läuft in höchstens einem Tag ab: beide, Reihenfolge der Liste')
assert.deepEqual(vor.abgelaufen, [ALT_A, ALT_B], 'abgelaufen: nie zugleich Vorwarnung')
assert.deepEqual(vor.bekannt.map((b) => b.eintraege), [[BALD_B]], 'Eintrag mit Vorwarnung nimmt weiter ab')
assert.equal(baldAbZeile(BALD_A), '⚠ WARNUNG bekannte Warnung läuft bald ab: Bestand — zusammenführen und bauen „Bald A“ (bis 2026-12-16) – verlängern oder entfernen')
// Grenzen: 1 ms früher hat BALD_A noch einen Tag und 1 ms (still), ALT_A noch 1 ms (Vorwarnung statt abgelaufen).
const knapp = wendeBekannteAn(VIER, [], morgen - 1)
assert.deepEqual(knapp.baldAb, [ALT_A], '1 ms vor Ablauf: Vorwarnung; ein Tag und 1 ms: still')
assert.deepEqual(knapp.abgelaufen, [ALT_B])
assert.deepEqual(wendeBekannteAn(VIER, [], am('2026-12-16T23:59:59.999Z')).baldAb, [BALD_A, BALD_B], 'letzte Millisekunde des bis-Tags: Vorwarnung')
assert.deepEqual(wendeBekannteAn([SPAET_A], [], am('2026-12-17T00:00:00Z')).baldAb, [SPAET_A], 'SPAET_A einen Tag vor Ablauf')
const vorAus = await fahre([], { eintraege: VIER, jetztMs: morgen })
assert.deepEqual(vorAus.zeilen, [abgelaufenZeile(ALT_A), abgelaufenZeile(ALT_B), baldAbZeile(BALD_A), baldAbZeile(BALD_B)], 'nimmBekannteAb druckt abgelaufene, dann Vorwarnungen')
assert.ok(vorAus.zeilen.every((z) => !z.startsWith('ALARM')), 'Vorwarnung ist kein ALARM (tools/alarm-issue.mjs)')
const vorPost = await fahre([lauf(SPRECHER)], { eintraege: VIER, jetztMs: morgen })
assert.deepEqual(vorPost.gesendet, [['L1', 'bekannt bis 2026-12-16: Notiz Mängel Stillstand:.*— gestiegen: sprecher']], 'mit Vorwarnung: weiter genau ein POST')

// Der echte Eintrag im Repo trifft den Text, den bestand-bauen.yml erzeugt, und nur ihn.
const echt = ladeBekannte()
// Der sprecher-Eintrag ist seit 01.12.2026 gestrichen (Ursache im Parser behoben): er darf keine sprecher-Warnung mehr abnehmen.
assert.equal(wendeBekannteAn(echt, [SPRECHER], jetzt).bekannt.length, 0, 'Repo: sprecher-Warnung bleibt sichtbar')
const TERMIN = { ...SPRECHER, notiz: SPRECHER.notiz.replace('sprecher', 'termin-fehlt-laufend') }
// Der termin-fehlt-laufend-Eintrag (Shin-chan, bis 13.12.2026) ist abgelaufen und gestrichen: die Warnung bleibt sichtbar.
assert.equal(wendeBekannteAn(echt, [TERMIN], jetzt).bekannt.length, 0, 'Repo: termin-fehlt-laufend-Warnung bleibt sichtbar')
assert.equal(wendeBekannteAn(echt, [andereArt], jetzt).bekannt.length, 0, 'Repo-Eintrag verschluckt keine weitere Art')
// folgentitel/fsk (bis 16.12.2026): nur der Satz ohne gestiegene oder weitere Arten wird abgenommen (Zeilenform aus maengel-stillstand.ts).
const STILL = { workflow: WF, notiz: 'Mängel Stillstand: seit 2026-11-29: 2 auto-Arten ohne Abbau (Arten: Logzeile MAENGEL_STILLSTAND_ARTEN) — ohne Abbau: folgentitel; fsk' }
const amTag = am('2026-12-02T12:00:00Z')
// Der Eintrag ist seit 17.12.2026 gestrichen (abgelaufen, Zahlen kaum gesunken): im Repo bleibt die Warnung sichtbar. Die
// Mustergrenzen prüft die eigene Kopie des früheren Eintrags mit fester Uhr, nie die echte Datei.
assert.equal(wendeBekannteAn(echt, [STILL], amTag).bekannt.length, 0, 'Repo: folgentitel/fsk-Warnung bleibt sichtbar')
const STILL_EINTRAG = [{ workflow: WF, muster: 'Mängel Stillstand: seit [0-9-]+: 2 auto-Arten ohne Abbau \\(Arten: Logzeile MAENGEL_STILLSTAND_ARTEN\\) — ohne Abbau: folgentitel; fsk', bis: '2026-12-16', notiz: 'Kopie des gestrichenen Eintrags' }]
assert.equal(wendeBekannteAn(STILL_EINTRAG, [STILL], amTag).bekannt.length, 1, 'Kopie: folgentitel/fsk allein abgenommen')
for (const notiz of [
  'Mängel Stillstand: seit 2026-11-29: 2 auto-Arten ohne Abbau, 2 gestiegen (Arten: Logzeile MAENGEL_STILLSTAND_ARTEN) — ohne Abbau: folgentitel; fsk | gestiegen: titel-de; staffel-zuordnung',
  STILL.notiz.replace('fsk', 'fsk; cover'),
  STILL.notiz.replace('folgentitel; ', ''),
  STILL.notiz.replace('auto-Arten', 'auto/hand-Arten') + ' | ohne Abbau: titel-de',
  `Fremdtext · ${STILL.notiz}`,
]) assert.equal(wendeBekannteAn(STILL_EINTRAG, [{ workflow: WF, notiz }], amTag).bekannt.length, 0, `Kopie: bleibt sichtbar: ${notiz}`)
assert.equal(wendeBekannteAn(STILL_EINTRAG, [STILL], am('2026-12-17T00:00:00Z')).bekannt.length, 0, 'Kopie: nach dem 16.12. sichtbar')
// Ein Kurzname („Bestandsbau“) traf nie eine Warnung (29.11.2026): jeder Eintrag nennt den `name:` eines Workflows.
const wfDir = new URL('../.github/workflows/', import.meta.url)
const namen = new Set(readdirSync(wfDir).filter((d) => d.endsWith('.yml')).map((d) => readFileSync(new URL(d, wfDir), 'utf8').match(/^name:\s*(.+)$/m)?.[1].trim()))
for (const e of echt) assert.ok(namen.has(e.workflow), `Eintrag „${e.muster}“: Workflow „${e.workflow}“ gibt es nicht (name: aus .github/workflows/*.yml)`)
console.log('bekannte-warnungen: ok')
