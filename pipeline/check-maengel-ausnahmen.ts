/** Test der Mängel-Ausnahme „AniList selbst ohne Genre“ (`anilistOhneGenre`): leerer Eintrag zählt, Genres in der Quelle oder fehlender Eintrag lassen den Mangel offen. */
import type { Title } from '../shared/types.ts'
import { anilistOhneGenre, anilistStatus, type AnilistQuellen } from './lib/maengel-ausnahmen.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(gefunden)}`)
}

const titel = (id: number, malId?: number) => ({ id, malId, genres: [] }) as unknown as Title
const quellen = (ueber: Partial<AnilistQuellen> = {}): AnilistQuellen => ({ jeMal: {}, jeAniList: {}, eingefroren: new Map(), ...ueber })

pruefe('Eintrag je MAL-Kennung mit leerer Genre-Liste: Quelle ohne Genre', anilistOhneGenre(titel(10, 7), quellen({ jeMal: { 7: { genres: [] }, 8: { genres: ['Drama'] } } })))
pruefe('Rotprobe: Eintrag je MAL-Kennung mit Genres, im Bestand fehlen sie: offen', !anilistOhneGenre(titel(10, 8), quellen({ jeMal: { 7: { genres: [] }, 8: { genres: ['Drama'] } } })))
pruefe('Eintrag je AniList-Kennung mit leerer Liste zählt', anilistOhneGenre(titel(10), quellen({ jeAniList: { 10: { genres: [] } } })))
pruefe('eingefrorener Katalog mit leerer Liste zählt', anilistOhneGenre(titel(10), quellen({ eingefroren: new Map([[10, { genres: [] }]]) })))
pruefe('kein Eintrag in keiner Quelle: offen (Nichtauskunft ist kein Beleg)', !anilistOhneGenre(titel(10, 7), quellen()))
pruefe('Eintrag ohne Genre-Feld: offen', !anilistOhneGenre(titel(10, 7), quellen({ jeMal: { 7: {} } })))
pruefe('Quellen widersprechen sich (eine leer, eine mit Genres): offen', !anilistOhneGenre(titel(10, 7), quellen({ jeMal: { 7: { genres: [] } }, jeAniList: { 10: { genres: ['Action'] } } })))
pruefe('Eintrag eines anderen Titels ändert nichts', !anilistOhneGenre(titel(11), quellen({ jeAniList: { 10: { genres: [] } } })))

const stand = (status: string | undefined) => ({ status, genres: [] })
pruefe('anilistStatus: Eintrag je AniList-Kennung (Shin-chan 966)', anilistStatus(titel(966), quellen({ jeAniList: { 966: stand('RELEASING') } })) === 'RELEASING')
pruefe('anilistStatus: Eintrag je MAL-Kennung und eingefrorener Katalog gelten, die AniList-Kennung zuerst', anilistStatus(titel(10, 7), quellen({ jeMal: { 7: stand('FINISHED') } })) === 'FINISHED' && anilistStatus(titel(10), quellen({ eingefroren: new Map([[10, stand('CANCELLED')]]) })) === 'CANCELLED' && anilistStatus(titel(10, 7), quellen({ jeAniList: { 10: stand('RELEASING') }, jeMal: { 7: stand('FINISHED') } })) === 'RELEASING')
pruefe('anilistStatus: kein Eintrag, Eintrag ohne Status oder Eintrag eines anderen Titels: undefined (Nichtauskunft ist kein Status)', anilistStatus(titel(10, 7), quellen()) === undefined && anilistStatus(titel(10), quellen({ jeAniList: { 10: { genres: [] } } })) === undefined && anilistStatus(titel(11), quellen({ jeAniList: { 10: stand('RELEASING') } })) === undefined)
pruefe('anilistStatus: erste Quelle ohne Status, spätere mit: der erste vorhandene Status gilt', anilistStatus(titel(10, 7), quellen({ jeAniList: { 10: { genres: [] } }, jeMal: { 7: stand('RELEASING') } })) === 'RELEASING')
pruefe('anilistStatus: Rangfolge je MAL-Kennung vor eingefrorenem Katalog', anilistStatus(titel(10, 7), quellen({ jeMal: { 7: stand('FINISHED') }, eingefroren: new Map([[10, stand('RELEASING')]]) })) === 'FINISHED')

if (verletzt) {
  console.error(`${verletzt} Prüfung(en) verletzt`)
  process.exit(1)
}
console.log('check-maengel-ausnahmen: ok')
