#!/usr/bin/env node
/**
 * **Wie teuer ist die Erweiterung auf einer Prime-Seite?** Headless, unsichtbar, ohne Anmeldung.
 *
 * Anlass (Daniel, 16.12.2026, Clip): Ein Prime-Tab aus „Verpasst?" zog 100 % CPU. Seit F177 trug jeder Link
 * `?autoplay=0`, Amazon räumte den Parameter weg, die Erweiterung verwarf danach jede Antwort und rechnete
 * endlos im 500-ms-Takt (412 ms je Takt). Kein Test hat das gesehen, weil keiner die echte Seite lud.
 *
 * Pflicht vor dem Merge, wenn sich ändert, **wie wir Anbieterseiten öffnen** (Adressform, Parameter wie
 * `autoplay`, `ref_`, Hash) oder **wann der Takt der Erweiterung läuft**: einmal mit und ohne die neue Form
 * messen, Zahlen in den PR. Lokal und einzeln (Lehre „lokal leise"), nie in CI: Amazon blockt Rechenzentren.
 *
 * Aufruf: node tools/prime-last-messen.mjs [adresse …]
 *   ohne Adresse: Devils' Crest, je einmal mit und ohne `?autoplay=0`.
 * Ausgabe je Adresse: langsam (Sparmodus), taktMs/taktMax, gelesene Folgen; Exit 1, wenn das Budget reißt.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'

/* Budget: ein Takt über 50 ms blockiert Eingaben (web-best-practice „Budgets"); nach 40 s muss der Sparmodus stehen. */
const TAKT_BUDGET_MS = 50
const WARTEN_MS = 40000
const STANDARD = ['https://www.amazon.de/gp/video/detail/B0HKLZZ54Y?autoplay=0', 'https://www.amazon.de/gp/video/detail/B0HKLZZ54Y']

async function messe(adresse, ext) {
  const profil = mkdtempSync(join(tmpdir(), 'ak-prime-last-'))
  const ctx = await chromium.launchPersistentContext(profil, {
    channel: 'chromium',
    headless: true,
    acceptDownloads: true,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
    viewport: { width: 1600, height: 1000 },
  })
  try {
    const page = ctx.pages()[0] ?? (await ctx.newPage())
    await page.goto(adresse, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForTimeout(WARTEN_MS)
    /* `ak-report` lässt die Erweiterung ihren Diagnosebericht herunterladen (amazon.js, berichtHerunterladen). */
    const [dl] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }),
      page.evaluate(() => document.dispatchEvent(new Event('ak-report'))),
    ])
    const b = JSON.parse(readFileSync(await dl.path(), 'utf8'))
    const z = b.zustand ?? {}
    return {
      adresse,
      langsam: z.langsam,
      leerlauf: z.leerlauf,
      /* Rechenanteil: Arbeit je Takt durch Taktabstand (500 ms, im Sparmodus 4000 ms). */
      anteil: `${Math.round((100 * (z.taktMs ?? 0)) / (z.langsam ? 4000 : 500))} %`,
      taktMs: Math.round(z.taktMs ?? -1),
      taktMax: Math.round(z.taktMax ?? -1),
      folgen: `${b.zaehlstand?.nummern?.length ?? 0}/${b.zaehlstand?.gesamt ?? '?'}`,
    }
  } finally {
    await ctx.close()
    rmSync(profil, { recursive: true, force: true })
  }
}

const ext = resolve(import.meta.dirname, '..', 'extension')
const adressen = process.argv.slice(2).length ? process.argv.slice(2) : STANDARD
let gerissen = 0
for (const adresse of adressen) {
  const m = await messe(adresse, ext)
  const ok = m.langsam === true && m.taktMs <= TAKT_BUDGET_MS
  if (!ok) gerissen++
  console.log(`${ok ? 'ok ' : 'ROT'} ${JSON.stringify(m)}`)
}
if (gerissen) {
  console.error(`\n${gerissen} Adresse(n) über Budget (Takt > ${TAKT_BUDGET_MS} ms oder kein Sparmodus nach ${WARTEN_MS / 1000} s).`)
  process.exit(1)
}
