import { staffelZusatz } from '@shared/staffel-zusatz.ts'
import { kuerzungsHinweis } from '../lib/titel-bei-kuerzung.ts'

/** Der Name auf höchstens zwei Zeilen; die Staffel wird nie gekürzt und steht daneben, wo Platz ist, sonst darunter. */
export function NameMitStaffel({ name }: { name: string }) {
  const { kopf, zusatz } = staffelZusatz(name)
  return (
    <span className="flex min-w-0 flex-wrap gap-x-1">
      <span className="line-clamp-2 min-w-0" {...kuerzungsHinweis(name)}>{kopf}</span>
      {zusatz && <span className="shrink-0">{zusatz}</span>}
    </span>
  )
}
