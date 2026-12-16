/** Die Vorschaubilder der Reiter zeichnen (Inhalt und Kennung: `og-ansicht.ts`) und im Lauf von `build-og.ts` neu zeichnen, wenn ihre Kennung abweicht. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import sharp from 'sharp'
import type { OverlayOptions } from 'sharp'
import { ANSICHT_SEITEN } from '../../shared/ansicht-seiten.ts'
import { glutEbenen, GRUND, H, LEISE, TEXT, W } from './og-karte.ts'
import { bildMussNeu, liesKennungen, schreibKennungen } from './og-kennung.ts'
import { lockup } from './og-lockup.ts'
import { markup, text } from './og-text.ts'
import { ANSICHT_KENNUNG_DATEI, ansichtBildName, ansichtKarte, ansichtKennung, type AnsichtKarte } from './og-ansicht.ts'

const X = 80

export async function zeichneAnsicht(karte: AnsichtKarte, datei: string): Promise<void> {
  const ebenen: OverlayOptions[] = [...glutEbenen(), ...(await lockup(X, 56, 46, 30))]
  const reiter = await text(markup(karte.reiter), 'titel', 84, TEXT, 1040)
  ebenen.push({ input: reiter.input, top: 190, left: X })
  let y = 190 + reiter.hoehe + 8
  if (karte.zusatz) {
    const zusatz = await text(markup(karte.zusatz), 'halbfett', 40, LEISE, 1040)
    ebenen.push({ input: zusatz.input, top: y, left: X })
    y += zusatz.hoehe + 8
  }
  const beschreibung = await text(markup(karte.beschreibung), 'halbfett', 36, TEXT, 1000)
  ebenen.push({ input: beschreibung.input, top: y + 32, left: X })
  const adresse = await text(markup(karte.adresse), 'halbfett', 30, LEISE, 1000)
  ebenen.push({ input: adresse.input, top: 534, left: X })
  await sharp({ create: { width: W, height: H, channels: 4, background: GRUND } })
    .composite(ebenen)
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(datei)
}

/** Zeichnet je Reiter, dessen Bild fehlt oder dessen abgelegte Kennung nicht passt (oder bei `erzwungen`); gibt die Zahl der neuen Bilder zurück. */
export async function baueAnsichtBilder(outDir: string, heute: string, erzwungen: boolean): Promise<number> {
  const kennungsDatei = resolve(outDir, ANSICHT_KENNUNG_DATEI)
  const kennungen = liesKennungen(existsSync(kennungsDatei) ? readFileSync(kennungsDatei, 'utf8') : undefined)
  let neu = 0
  for (const ansicht of ANSICHT_SEITEN) {
    const karte = ansichtKarte(ansicht, heute)
    const kennung = ansichtKennung(karte)
    const datei = resolve(outDir, ansichtBildName(ansicht))
    if (!bildMussNeu(existsSync(datei), kennungen.get(ansicht), kennung, erzwungen)) continue
    await zeichneAnsicht(karte, datei)
    kennungen.set(ansicht, kennung)
    neu++
  }
  writeFileSync(kennungsDatei, schreibKennungen(kennungen))
  return neu
}
