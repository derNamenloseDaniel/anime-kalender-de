/** Kindprozess von `check-cours-bau.ts`: fährt `schreibeFolgenDateien` in der Kulisse (`AK_ROOT`) und druckt die Detaildateien der drei Titel als eine JSON-Zeile. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Title } from '../../shared/types.ts'
import { schreibeFolgenDateien } from '../bau/folgen-dateien.ts'

const wurzel = process.env.AK_ROOT
if (!wurzel) throw new Error('AK_ROOT fehlt — der Lauf würde ins echte Repo schreiben')
const titel = (id: number) => ({ id, jpYear: 2026, streams: [] }) as unknown as Title
schreibeFolgenDateien([titel(900501), titel(900502), titel(900503)], [])
const datei = (id: number) => JSON.parse(readFileSync(join(wurzel, `public/data/folgen/${id}.json`), 'utf8')) as unknown
console.log(JSON.stringify({ 900501: datei(900501), 900502: datei(900502), 900503: datei(900503) }))
