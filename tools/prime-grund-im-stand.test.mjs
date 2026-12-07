/**
 * **Der Grund einer Prime-Wiedervorlage reist vom Paket über den Prüfstand und den Worker in die Erweiterung** (07.12.2026).
 *
 * Anlass (Daniel, 07.12.2026, 4.32.267): „22 Prime-Titel · Liste veraltet“, fast jede Zeile „… gemeldet“, kein Grund. Der Bau um 23:17 UTC
 * (00:17 in Berlin) machte 20 alte Nein fällig (28 Tage nach der Nachmessung vom 09.11.); 19 davon kannte das Paket der Erweiterung nicht.
 * `akPrimeStandEinarbeiten()` legte sie aus dem Worker-Stand an — mit Titel und Adresse, ohne Grund. Die Zeile zeigte deshalb den lokalen
 * Meldestand von früher statt des Grundes.
 *
 * Kette: `tools/pruefstand.mjs` (Ziel trägt `erneut`) → `rechneAnbieter()` im Worker (reicht das Ziel unverändert durch) →
 * `akPrimeStandEinarbeiten()` (Eintrag ohne Paket bekommt den Grund, Paket-Eintrag den neueren Grund).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rechneAnbieter } from '../worker/src/pruefung-stand-anbieter.ts'
import '../extension/prime-stand-ziele.js'

let fehler = 0
const pruefe = (ok, text, info) => {
  console.log(`  ${ok ? 'ok  ' : 'FEHL'} ${text}`)
  if (!ok) {
    fehler++
    if (info !== undefined) console.log('      ', JSON.stringify(info).slice(0, 400))
  }
}

const seite = (k) => `https://www.amazon.de/gp/video/detail/${k}`
const GRUND = 'Wiedervorlage: Das „nein“ vom 2026-09-09 ist 89 Tage alt — bitte erneut melden'
const paket = {
  B0FRB2TRSF: { titel: 'Bakemonogatari', url: seite('B0FRB2TRSF'), erneut: GRUND, eintraege: [{ id: 5081, name: 'Bakemonogatari', folgen: 15, offen: true }] },
  B0000000002: { titel: 'Ohne Grund', url: seite('B0000000002'), eintraege: [{ id: 2, name: 'Ohne Grund', folgen: 12, offen: true }] },
}

const wurzel = mkdtempSync(join(tmpdir(), 'prime-grund-im-stand-'))
const schreibe = (pfad, inhalt) => {
  mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
  writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
let stand
try {
  schreibe('public/data/titles.json', [])
  schreibe('public/data/cartoons.json', [])
  schreibe('public/data/releases.json', [])
  schreibe('data/anbieter-staffeln.json', {})
  schreibe('data/link-check.json', {})
  schreibe('data/pruefliste-regeln.json', { erweitert: true })
  schreibe('data/anisearch.json', {})
  schreibe('data/justwatch-audio.json', {})
  schreibe('data/dub-confirmed.yaml', '[]\n')
  schreibe('extension/offene-amazon.js', 'globalThis.AK_OFFENE_AMAZON = ' + JSON.stringify(paket) + '\n')
  const lauf = spawnSync(process.execPath, [fileURLToPath(new URL('./pruefstand.mjs', import.meta.url))], {
    env: { ...process.env, AK_ROOT: wurzel },
    encoding: 'utf8',
    timeout: 60000,
  })
  pruefe(lauf.status === 0, 'Prüfstand endet mit Exit 0', lauf.stderr.slice(0, 300))
  stand = JSON.parse(readFileSync(join(wurzel, 'public/data/pruefstand.json'), 'utf8')).anbieter.find((a) => a.plattform === 'primevideo')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

const ziel = (k) => stand?.ziele?.find((z) => z.url === seite(k))
pruefe(ziel('B0FRB2TRSF')?.erneut === GRUND, 'Prüfstand: das Ziel trägt den Grund', stand?.ziele)
pruefe(ziel('B0000000002') && !('erneut' in ziel('B0000000002')), 'Prüfstand: ein Auftrag ohne Grund bleibt ohne', ziel('B0000000002'))

const leer = new Map()
const worker = rechneAnbieter(stand, { unterwegs: leer, seitPruefstand: leer, staffeln: leer, wartendeStaffeln: leer })
pruefe(worker.ziele.find((z) => z.url === seite('B0FRB2TRSF'))?.erneut === GRUND, 'Worker: `?stand=1` reicht den Grund durch', worker.ziele)

/* Paket von gestern: kennt Bakemonogatari nicht. */
const altesPaket = { B0000000002: { ...paket.B0000000002 } }
globalThis.akPrimeStandEinarbeiten(worker.ziele, altesPaket, new Set())
const neu = Object.values(altesPaket).find((e) => e.url === seite('B0FRB2TRSF'))
pruefe(neu?.ausStand === true && neu.erneut === GRUND, 'Erweiterung: Eintrag nur aus dem Stand trägt den Grund', neu)
pruefe(!('erneut' in altesPaket.B0000000002), 'Erweiterung: Eintrag ohne Grund bekommt keinen', altesPaket.B0000000002)

/* Paket mit altem Grund: der Stand ist neuer. */
const mitAltemGrund = { B0FRB2TRSF: { ...paket.B0FRB2TRSF, erneut: 'Wiedervorlage: alt — bitte erneut melden' } }
globalThis.akPrimeStandEinarbeiten(worker.ziele, mitAltemGrund, new Set())
pruefe(mitAltemGrund.B0FRB2TRSF.erneut === GRUND, 'Erweiterung: der Grund aus dem Stand ersetzt den älteren des Pakets', mitAltemGrund.B0FRB2TRSF)

if (fehler) {
  console.log(`  ✖ ${fehler} Fehler`)
  process.exit(1)
}
console.log('  ✓ Grund reist vom Paket bis in die Erweiterung')
