/** Kindprozess von `check-folgentitel-wikipedia.ts`: schreibt die Folgenliste des Titels 900700 in die Kulisse (`AK_ROOT`, cwd gleich) und druckt die Datei. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Title } from '../../shared/types.ts'
import { schreibeFolgenDateien } from '../bau/folgen-dateien.ts'

const wurzel = process.env.AK_ROOT
if (!wurzel) throw new Error('AK_ROOT fehlt — der Lauf würde ins echte Repo schreiben')
const titel = { id: 900700, jpYear: 2023, episodes: 8, format: 'TV', streams: [] } as unknown as Title
schreibeFolgenDateien([titel], [])
console.log(JSON.stringify(JSON.parse(readFileSync(join(wurzel, 'public/data/folgen/900700.json'), 'utf8'))))
