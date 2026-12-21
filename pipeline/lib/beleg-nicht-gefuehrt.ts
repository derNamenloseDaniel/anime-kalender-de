/** Der Beleg „available: false" für einen Titel, den der Anbieter unter der gemeldeten Adresse nicht führt (Ausgabe wie vorher inline in `fetch-pruefungen.ts`). */
export function nichtGefuehrtZeilen(
  id: number,
  titel: string | undefined,
  plattform: string,
  datum: string,
  anbieterStaffeln: number,
): string[] {
  return [
    '',
    `- anilistId: ${id}`,
    ...(titel ? [`  title: ${JSON.stringify(titel)}`] : []),
    `  platform: ${plattform}`,
    '  available: false',
    `  checkedAt: '${datum}'`,
    `  note: ${JSON.stringify(`Der Anbieter führt unter dieser Adresse nur ${anbieterStaffeln} Staffel(n); diese ist nicht darunter`)}`,
  ]
}

/**
 * Trägt der Titel bei diesem Anbieter schon ein gemessenes Ja? Dann darf „diese Staffel führt der Anbieter nicht“
 * keinen Beleg `available: false` ohne Adresse schreiben: Er gilt dem ganzen Weg und löschte ihn trotz des Ja
 * (21.12.2026, „Der freundliche Spider-Man aus der Nachbarschaft“, Disney+: Staffel 1 Ja Folgen 1–10, die Meldung
 * meinte eine andere Staffel; `check-ja-hat-weg-bestand` rot, Issue 7671). Die Meldung bleibt Rohmeldung ohne Wirkung.
 */
export function hatGemessenesJa(
  belege: { anilistId: number; platform: string; dub?: boolean; available?: boolean; dubRanges?: { dub?: boolean }[] }[],
  id: number,
  plattform: string,
): boolean {
  return belege.some(
    (b) => b.anilistId === id && b.platform === plattform && b.available !== false && (b.dub === true || Boolean(b.dubRanges?.some((r) => r.dub))),
  )
}
