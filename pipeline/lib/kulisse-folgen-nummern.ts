/** Kindprozess von `check-folgen-nummern-bau.ts`: schreibt die Folgenliste eines Titels in die Kulisse (`AK_ROOT`, Titel `TITEL_ID`, sonst 900001; `TITEL` ergänzt Felder als JSON) und druckt `f` und die Bau-Logzeile. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Title } from '../../shared/types.ts'
import { schreibeFolgenDateien } from '../bau/folgen-dateien.ts'

const wurzel = process.env.AK_ROOT
if (!wurzel) throw new Error('AK_ROOT fehlt — der Lauf würde ins echte Repo schreiben')
const id = Number(process.env.TITEL_ID ?? 900001)
const titel = { id, jpYear: 2020, jpEnd: '2020-12-31', streams: [], ...JSON.parse(process.env.TITEL ?? '{}') } as unknown as Title
schreibeFolgenDateien([titel], [])
console.log(JSON.stringify(JSON.parse(readFileSync(join(wurzel, `public/data/folgen/${id}.json`), 'utf8')).f))
