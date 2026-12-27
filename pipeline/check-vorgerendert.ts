/**
 * Zusicherungen zu `web/src/lib/vorgerendert.ts` (N-638, 19.12.2026): Das Gerüst einer geteilten Titel-Adresse zeigt Name und Kurzbeschreibung aus dem
 * vorgerenderten HTML. Das Fixture hat die Form der echten Seite (`dist/t/21/index.html`, geschrieben von `pipeline/build-share-pages.ts`):
 * `<meta name="description" content="…">` im Kopf, `<h1>` im Artikel in `#root`. Läuft in `check:logic`.
 */
import { readFileSync } from 'node:fs'
import { liesVorgerendert, vorgerendertFuer, type Vorgerendert } from '../web/src/lib/vorgerendert.ts'

let fehler = 0
const pruefe = (name: string, ok: boolean, detail?: unknown) => {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, detail === undefined ? '' : JSON.stringify(detail))
}

/** Mini-Dokument: nur die beiden Selektoren, die die Funktion fragt. */
function seite(h1: string | undefined, beschreibung: string | undefined) {
  return {
    querySelector: (sel: string) => {
      if (sel === '#root h1') return h1 === undefined ? null : { textContent: h1 }
      if (sel === 'meta[name="description"]') return beschreibung === undefined ? null : { getAttribute: (a: string) => (a === 'content' ? beschreibung : null) }
      return null
    },
  } as unknown as Pick<Document, 'querySelector'>
}

const BESCHREIBUNG = 'Erscheint am Freitag, 05.02.2027 auf DVD und Blu-ray. Action, Drama, Mecha. Mit deutscher Synchronisation.'
const v = liesVorgerendert(seite('  Neon Genesis Evangelion ', BESCHREIBUNG), '/t/21/')
pruefe('Titelseite: Kennung aus dem Pfad, Name getrimmt, Beschreibung aus dem Kopf', v?.id === 21 && v.name === 'Neon Genesis Evangelion' && v.beschreibung === BESCHREIBUNG, v)
pruefe('Pfad ohne Schrägstrich am Ende gilt auch', liesVorgerendert(seite('A', 'B'), '/t/8696')?.id === 8696)
pruefe('Startseite und Reiter-Seiten sind keine Titelseite', liesVorgerendert(seite('Anime-Kalender', 'x'), '/') === undefined && liesVorgerendert(seite('Titel von A bis Z', 'x'), '/titel/n/') === undefined)
pruefe('Ein Pfad unterhalb von /t/<zahl>/ ist keine Titelseite', liesVorgerendert(seite('A', 'B'), '/t/21/x') === undefined)
pruefe('Ohne Namen im Rohbau gibt es nichts zu zeigen', liesVorgerendert(seite(undefined, BESCHREIBUNG), '/t/21/') === undefined && liesVorgerendert(seite('   ', BESCHREIBUNG), '/t/21/') === undefined)
const ohne = liesVorgerendert(seite('A', undefined), '/t/5/')
pruefe('Ohne Beschreibung bleibt der Name, das Feld fehlt ganz', ohne?.name === 'A' && ohne.id === 5 && !('beschreibung' in ohne), ohne)
pruefe('Eine leere Beschreibung zählt als keine', !('beschreibung' in (liesVorgerendert(seite('A', '   '), '/t/5/') ?? { beschreibung: 1 })))
pruefe('Ohne Dokument (Node) leer', liesVorgerendert(undefined, '/t/21/') === undefined)

const vor: Vorgerendert = { id: 21, name: 'Neon Genesis Evangelion' }
pruefe('Die Adresse öffnet genau diesen Titel: das Vorgerenderte gilt', vorgerendertFuer(21, vor) === vor)
pruefe('Anderer Titel im Panel oder keiner: es gilt nicht', vorgerendertFuer(22, vor) === undefined && vorgerendertFuer(undefined, vor) === undefined)
pruefe('Ohne Vorgerendertes: nichts', vorgerendertFuer(21, undefined) === undefined)

/* Verdrahtung: Die App reicht das Vorgerenderte nur für die Titel-Adresse ans Gerüst, das Gerüst zeigt Name und Beschreibung. */
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')
const geruest = readFileSync(new URL('../web/src/components/StartGeruest.tsx', import.meta.url), 'utf8')
pruefe('App: das Gerüst bekommt das Vorgerenderte für den geöffneten Titel', app.includes('const vorgerendert = useVorgerendert(route.title)') && app.includes('StartGeruest({ kopf, titel: vorgerendert })'))
pruefe('Gerüst: Name als Überschrift und Beschreibung als Absatz', geruest.includes('{titel.name}</h1>') && geruest.includes('{titel.beschreibung}</p>'))

if (fehler) process.exit(1)
console.log('check-vorgerendert: ok')
