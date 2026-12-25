/**
 * **Deutsche Folgentitel aus den Episodenlisten der de.wikipedia** (`data/wikipedia-folgen.json`, schon geholt für die TV-Termine):
 * Sie füllen Folgen ohne Titel und hängen ausgestrahlte Folgen an, die die Liste der anderen Quellen nicht führt
 * (Pokémon Horizonte: aniSearch endet bei 122 und nennt ab 90 nur japanische Titel). Kein Abruf.
 *
 * Gilt nur mit Gegenprobe: Mindestens drei schon vorhandene deutsche Titel stimmen an derselben Nummer überein, und
 * Abweichungen bleiben die Ausnahme. Gezählt wird nur, was in Deutschland gelaufen ist (`ead` bis heute). Ein vorhandener
 * Titel bleibt, und ein Titel, den unsere Liste schon an anderer Nummer führt, wird nicht ein zweites Mal gesetzt (Pokémon 527:
 * „Revanche in Dukatia City“ steht bei uns unter 160, in der Liste unter 161). Die Nummern kommen schon versatzbereinigt an (`folgen-wiki-versatz.ts`).
 */
import { vergleichsform } from './folgentitel-englisch.ts'
import { istPlatzhalter } from './folgentitel-zeilen.ts'

type WikiFolge = { nr: number; dt?: string; ead?: string }
type Folge = { nr: number; de?: string; datum?: string }

const MIN_GLEICH = 3

/** Zum Vergleich: ohne den Zusatz „(De Ep 107)“, den unsere Conan-Titel für die abweichende deutsche Zählung tragen und die Liste nicht. */
const form = (titel: string): string => vergleichsform(titel.replace(/\(De Ep[^)]*\)\s*$/i, ''))

/** Nummer → ausgestrahlter deutscher Titel; „—" und Platzhalter sind kein Titel. */
function gelaufene(wiki: WikiFolge[], heute: string): Map<number, { dt: string; ead: string }> {
  return new Map(wiki.flatMap((w) => (w.dt && /\p{L}/u.test(w.dt) && !istPlatzhalter(w.dt) && w.ead && w.ead <= heute ? [[w.nr, { dt: w.dt, ead: w.ead }]] : [])))
}

/** Zählt die Liste wie unsere? Verglichen wird jede Nummer, die auf beiden Seiten einen deutschen Titel trägt. */
function nummernBelegt(f: Folge[], je: Map<number, { dt: string }>): boolean {
  let gleich = 0
  let ungleich = 0
  for (const x of f) {
    const w = je.get(x.nr)
    if (x.de && w) (form(x.de) === form(w.dt) ? gleich++ : ungleich++)
  }
  return gleich >= MIN_GLEICH && gleich > 4 * ungleich
}

/** Die Liste mit den Titeln aus Wikipedia; `ergaenzt` sagt, ob mindestens einer von dort kommt. Angehängt wird lückenlos und höchstens bis `folgenzahl`. */
export function mitWikiTiteln<T extends Folge>(f: T[] | undefined, wiki: WikiFolge[] | undefined, folgenzahl: number | undefined, heute: string): { folgen: T[] | undefined; ergaenzt: boolean } {
  if (!f?.length || !wiki?.length) return { folgen: f, ergaenzt: false }
  const je = gelaufene(wiki, heute)
  if (!nummernBelegt(f, je)) return { folgen: f, ergaenzt: false }
  const vorhanden = new Set(f.flatMap((x) => (x.de ? [form(x.de)] : [])))
  const neuer = (nr: number) => {
    const w = je.get(nr)
    return w && !vorhanden.has(form(w.dt)) ? w : undefined
  }
  let ergaenzt = false
  const folgen = f.map((x) => {
    const w = neuer(x.nr)
    if (x.de || !w) return x
    ergaenzt = true
    return { ...x, de: w.dt }
  })
  for (let nr = Math.max(...f.map((x) => x.nr)) + 1; nr <= (folgenzahl ?? 0); nr++) {
    const w = neuer(nr)
    if (!w) break
    ergaenzt = true
    folgen.push({ nr, de: w.dt, datum: w.ead } as T)
  }
  return { folgen, ergaenzt }
}
