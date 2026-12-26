/** Termine, deren Titel weder im Hauptbestand noch bei den westlichen Titeln (`cartoons.json`, `animationsfilme.json`, negative IDs) steht. */
export function zaehleVerwaisteTermine(events: { titleId?: number }[], titelIds: Iterable<number>, westlicheIds: Iterable<number>): number {
  const bekannt = new Set([...titelIds, ...westlicheIds])
  return events.filter((e) => e.titleId && e.titleId !== -1 && !bekannt.has(e.titleId)).length
}
