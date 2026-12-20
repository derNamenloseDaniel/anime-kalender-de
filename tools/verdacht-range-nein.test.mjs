/**
 * **Ein Stand, der am Ende „kein Deutsch“ sagt, kommt auf die Prüfliste, wenn JustWatch danach Deutsch nennt** (N-828, 20.12.2026).
 *
 * `justwatchWiderspruch` kannte nur `dub: false` und `available: false`. Ein Stand mit Bereichen, die mit Nein enden (`dub: true`, `dubRanges` 1-4 ja, 5-12 nein;
 * Form aus `data/dub-confirmed.yaml`: Mobile Suit Gundam GQuuuuuuX bei Prime), zählte als Ja und stand in keiner Prüfliste. Geprüft wird mit Dateien in einer Wegwerf-Wurzel
 * in der Form von `data/dub-confirmed.yaml` und `data/justwatch-audio.json`: zwei Anbieter (Prime, Disney+); Gegenglieder: JustWatch älter, gleich alt, ohne Ton, Ende Ja,
 * ein jüngerer Beleg mit Ende Ja, Kauf-Angebot, anderer Anbieter bei JustWatch.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { justwatchWiderspruch, verdachtHinweis, verdachtsfaelle } from './verdacht.mjs'

const w = mkdtempSync(join(tmpdir(), 'verdacht-range-nein-'))
mkdirSync(join(w, 'data'), { recursive: true })
const bereiche = (...paare) => paare.map(([von, bis, dub]) => `    - from: ${von}\n      to: ${bis}\n      dub: ${dub}\n`).join('')
const beleg = (id, plattform, am, ranges, kopf = 'dub: true') => `- anilistId: ${id}\n  platform: ${plattform}\n  ${kopf}\n${ranges ? `  dubRanges:\n${ranges}` : ''}  checkedAt: '${am}'\n`
const nein = bereiche([1, 4, true], [5, 12, false])
const neinUnsortiert = bereiche([5, 12, false], [1, 4, true])
const ja = bereiche([1, 4, true], [5, 12, true])
writeFileSync(
  join(w, 'data', 'dub-confirmed.yaml'),
  beleg(1, 'primevideo', '2026-08-25', nein) + // Ende Nein, JustWatch jünger
    beleg(2, 'disneyplus', '2026-08-25', nein) + // Ende Nein, anderer Anbieter, JustWatch jünger
    beleg(3, 'primevideo', '2026-08-25', nein) + // JustWatch älter
    beleg(4, 'primevideo', '2026-08-25', nein) + // JustWatch ohne Ton
    beleg(5, 'primevideo', '2026-08-25', ja) + // Ende Ja
    beleg(6, 'primevideo', '2026-08-25', nein) + // ein jüngerer Beleg mit Ende Ja löst ab
    beleg(6, 'primevideo', '2026-10-02', ja) +
    beleg(7, 'primevideo', '2026-08-25', nein) + // JustWatch am selben Tag: der Stand gilt
    beleg(8, 'primevideo', '2026-08-25', neinUnsortiert) + // Bereiche unsortiert: zählt der mit der höchsten Folge
    beleg(9, 'primevideo', '2026-08-25', nein) + // JustWatch nennt nur ein Kauf-Angebot
    beleg(10, 'primevideo', '2026-08-25', nein) + // JustWatch nennt Deutsch nur bei Disney+
    beleg(11, 'primevideo', '2026-08-25', null, 'dub: false'), // altes Nein ohne Bereiche bleibt erkannt
)
const angebot = (anbieter, art = 'FLATRATE', audio = ['de', 'ja']) => ({ anbieter, art, audio })
const PRIME = 'Amazon Prime Video'
const DISNEY = 'Disney Plus'
writeFileSync(
  join(w, 'data', 'justwatch-audio.json'),
  JSON.stringify({
    1: { geprueftAm: '2026-12-01', angebote: [angebot(PRIME)] },
    2: { geprueftAm: '2026-12-01', angebote: [angebot(DISNEY)] },
    3: { geprueftAm: '2026-08-01', angebote: [angebot(PRIME)] },
    4: { geprueftAm: '2026-12-01', angebote: [angebot(PRIME, 'FLATRATE', [])] },
    5: { geprueftAm: '2026-12-01', angebote: [angebot(PRIME)] },
    6: { geprueftAm: '2026-12-01', angebote: [angebot(PRIME)] },
    7: { geprueftAm: '2026-08-25', angebote: [angebot(PRIME)] },
    8: { geprueftAm: '2026-12-01', angebote: [angebot(PRIME)] },
    9: { geprueftAm: '2026-12-01', angebote: [angebot(PRIME, 'BUY')] },
    10: { geprueftAm: '2026-12-01', angebote: [angebot(DISNEY)] },
    11: { geprueftAm: '2026-12-01', angebote: [angebot(PRIME)] },
  }),
)

const fehler = []
const pruefe = (name, bedingung) => {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.log(`  ✗ ${name}`)
}
try {
  const prime = justwatchWiderspruch(w, 'primevideo')
  const disney = justwatchWiderspruch(w, 'disneyplus')
  console.log('Stand mit Bereichsende Nein gegen neuere JustWatch-Auskunft')
  pruefe('Prime: Ende Nein, JustWatch jünger mit Deutsch → gegenauskunft mit Datum', prime.get(1)?.gegenauskunft === 'JustWatch' && prime.get(1)?.seit === '2026-12-01')
  pruefe('Disney+: Ende Nein, JustWatch jünger mit Deutsch → gegenauskunft', disney.get(2)?.gegenauskunft === 'JustWatch' && disney.get(2)?.seit === '2026-12-01')
  pruefe('JustWatch älter als der Stand → kein Fall', !prime.has(3))
  pruefe('JustWatch ohne Ton (audio leer) → kein Fall', !prime.has(4))
  pruefe('Stand endet mit Deutsch → kein Fall', !prime.has(5))
  pruefe('ein jüngerer Beleg mit Ende Ja nimmt den Titel herunter', !prime.has(6))
  pruefe('JustWatch am selben Tag wie der Stand → kein Fall (der Stand gilt)', !prime.has(7))
  pruefe('Bereiche unsortiert: der mit der höchsten Folge zählt → Fall', prime.get(8)?.gegenauskunft === 'JustWatch')
  pruefe('Kauf-Angebot ist kein Widerspruch', !prime.has(9))
  pruefe('JustWatch nennt Deutsch nur bei Disney+: bei Prime kein Fall', !prime.has(10))
  pruefe('JustWatch nennt Deutsch bei Disney+: dort ein Fall', disney.has(10) === false && disney.has(2))
  pruefe('ein altes Nein ohne Bereiche (dub false) bleibt erkannt', prime.get(11)?.gegenauskunft === 'JustWatch')
  pruefe('Prime nennt keinen Titel, dessen Beleg bei Disney+ steht', !prime.has(2) && !disney.has(1))
  const faelle = verdachtsfaelle(w, 'primevideo')
  pruefe('verdachtsfaelle trägt den Fall mit dem Hinweistext „JustWatch nennt hier seit 2026-12-01 deutschen Ton“', /JustWatch nennt hier seit 2026-12-01 deutschen Ton/.test(verdachtHinweis(faelle.get(1) ?? {})))
} finally {
  rmSync(w, { recursive: true, force: true })
}
process.exitCode = fehler.length ? 1 : 0
