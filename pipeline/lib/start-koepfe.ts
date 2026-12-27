/**
 * Schreibt die Kopfdateien von „News“ und „Entdecken“ (`shared/start-koepfe.ts`) in einen übersetzten Datenordner. Im Seitenbau statt im Datenbau: Sie sind reine
 * Ausschnitte der ausgelieferten Dateien und können so nie von ihnen abweichen. Muss vor den Inhalts-Kennungen laufen (`tools/vite-kennungen.ts`).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CARTOON_SEITEN_ORDNER, cartoonSeiten } from '../../shared/cartoon-seiten.ts'
import { baueEntdeckenKopf, baueNewsKopf, START_KOEPFE, type KopfAnsicht, type StartKopf } from '../../shared/start-koepfe.ts'

const QUELLEN: Record<KopfAnsicht, { dateien: string[]; baue: (...d: never[]) => StartKopf }> = {
  news: { dateien: ['titles-core', 'releases', 'news', 'meta'], baue: baueNewsKopf },
  entdecken: { dateien: ['titles-core', 'titles', 'empfehlung'], baue: baueEntdeckenKopf },
}

/** Liefert die Ansichten mit geschriebener Kopfdatei; fehlt eine Quelle, entsteht keine, und die Ansicht startet aus den vollen Dateien. */
export function ergaenzeStartKoepfe(datenOrdner: string): KopfAnsicht[] {
  const pfad = (name: string) => join(datenOrdner, `${name}.json`)
  const ansichten = (Object.keys(QUELLEN) as KopfAnsicht[]).filter((a) => QUELLEN[a].dateien.every((d) => existsSync(pfad(d))))
  for (const a of ansichten) {
    const { dateien, baue } = QUELLEN[a]
    writeFileSync(pfad(START_KOEPFE[a]), JSON.stringify(baue(...(dateien.map((d) => JSON.parse(readFileSync(pfad(d), 'utf8'))) as never[]))))
  }
  return ansichten
}

/** Schreibt `cartoon-seiten/` aus den Cartoons und westlichen Filmen des Ordners (dieselben Titel wie `liesWestliche` im Seitenbau). */
export function ergaenzeCartoonSeiten(datenOrdner: string): void {
  const lies = (datei: string) => {
    const pfad = join(datenOrdner, datei)
    return existsSync(pfad) ? JSON.parse(readFileSync(pfad, 'utf8')) : []
  }
  const ordner = join(datenOrdner, CARTOON_SEITEN_ORDNER)
  mkdirSync(ordner, { recursive: true })
  cartoonSeiten([...lies('cartoons.json'), ...lies('animationsfilme.json')], lies('ak-umleitung.json')).forEach((seiten, ziffer) => writeFileSync(join(ordner, `${ziffer}.json`), JSON.stringify(seiten)))
}
