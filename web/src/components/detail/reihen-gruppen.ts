import type { FranchiseMember } from '@shared/types.ts'
import { zaehlgruppen } from '@shared/titles.ts'

type GruppenText = 'detail.gruppeStaffeln' | 'detail.gruppeEigene' | 'detail.gruppeNeuverfilmung' | 'detail.gruppeUnterreihe' | 'detail.gruppeFilme' | 'detail.gruppeSpecials'

/** Teile mit deutscher Synchro vor denen ohne, innerhalb jedes Blocks die übergebene Ordnung (03.12.2026: Besucher suchen zuerst, was es auf Deutsch gibt). */
export function synchroZuerst(
  sortiere: (a: FranchiseMember, b: FranchiseMember) => number,
): (a: FranchiseMember, b: FranchiseMember) => number {
  return (a, b) => Number(Boolean(a.ohneSynchro)) - Number(Boolean(b.ohneSynchro)) || sortiere(a, b)
}

/**
 * Die Gruppen der Reihenliste: Hauptserie, eigene Serien (Fortsetzungen mit eigenem Titel, keine
 * Staffeln — Korra neben „Der Herr der Elemente", 11.10.2026), Filme, Specials. Eine Neuverfilmung samt
 * ihren Fortsetzungen steht in einer eigenen Gruppe unter der Hauptserie (Yaiba 2025, 26.10.2026).
 */
export function reihenGruppen(
  teile: FranchiseMember[],
  istHauptstaffel: (m: FranchiseMember) => boolean,
  sortiere: (a: FranchiseMember, b: FranchiseMember) => number,
  t: (schluessel: GruppenText) => string,
): { titel: string; teile: FranchiseMember[] }[] {
  /* Hauptserie und Neuverfilmung bleiben chronologisch (die Staffelfolge ist dort die Information), der Rest zeigt Synchro zuerst. */
  const beiwerk = synchroZuerst(sortiere)
  const eigen = (m: FranchiseMember) => Boolean(m.eigenesWerk)
  const [haupt = [], ...neuverfilmungen] = zaehlgruppen(teile.filter(istHauptstaffel))
  return [
    { titel: t('detail.gruppeStaffeln'), teile: haupt.sort(sortiere) },
    ...neuverfilmungen.map((g) => ({ titel: t(g.some((m) => m.remakeVon !== undefined) ? 'detail.gruppeNeuverfilmung' : 'detail.gruppeUnterreihe'), teile: g.sort(sortiere) })),
    { titel: t('detail.gruppeEigene'), teile: teile.filter(eigen).sort(beiwerk) },
    /* Filme vor Specials: Ein Film ist ein eigenständiges Werk der Reihe, ein Special ist Beiwerk. */
    { titel: t('detail.gruppeFilme'), teile: teile.filter((m) => !eigen(m) && m.format === 'MOVIE').sort(beiwerk) },
    {
      titel: t('detail.gruppeSpecials'),
      teile: teile.filter((m) => !istHauptstaffel(m) && !eigen(m) && m.format !== 'MOVIE').sort(beiwerk),
    },
  ].filter((g) => g.teile.length > 0)
}
