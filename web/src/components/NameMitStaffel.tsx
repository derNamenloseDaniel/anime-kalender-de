import type { ReactNode } from 'react'
import { kartenZusatz } from '@shared/staffel-zusatz.ts'
import { kuerzungsHinweis } from '../lib/titel-bei-kuerzung.ts'

/** Zeigt ein Stück des Namens; die Datenbank und der Kalender heben darin den Suchtreffer hervor. */
type Zeige = (text: string) => ReactNode

/** Der Name auf höchstens zwei Zeilen; Staffel, Teil oder Jahr am Ende werden nie gekürzt und stehen daneben, wo Platz ist, sonst darunter. */
export function NameMitStaffel({ name, zeige = (text) => text }: { name: string; zeige?: Zeige }) {
  const { kopf, zusatz } = kartenZusatz(name)
  return (
    <span className="flex min-w-0 flex-wrap gap-x-1">
      <span className="line-clamp-2 min-w-0" {...kuerzungsHinweis(name)}>{zeige(kopf)}</span>
      {zusatz && <span className="shrink-0">{zeige(zusatz)}</span>}
    </span>
  )
}

/** So viele Zeichen passen auch am Handy auf die zwei Zeilen einer Kachel. */
const PASST_IMMER = 40

/** Der Name einer Kachel: ein Stück wie bisher, nur ein langer mit Staffel, Teil oder Jahr am Ende in zweien. */
export function KachelName({ name, zeige = (text) => text }: { name: string; zeige?: Zeige }) {
  if (name.length > PASST_IMMER && kartenZusatz(name).zusatz) return <NameMitStaffel name={name} zeige={zeige} />
  return <span className="line-clamp-2" {...kuerzungsHinweis(name)}>{zeige(name)}</span>
}
