/**
 * Sperre gegen den versehentlichen Start eines Sammlers, der wie eine Prüfung heißt (`check-*`): Ohne ausdrücklichen Schalter oder GitHub Actions
 * endet der Prozess mit Exit 1, bevor etwas abgerufen wird. Die npm-Skripte in `package.json` setzen `--abrufen`, die Workflows laufen in Actions.
 * Zusicherung: `pipeline/check-abruf-sperre.ts`. Wirkt auch unter reinem `node` (`.mjs`-Aufrufer).
 */
export function verlangeAbruf(aufruf: string, schalter: string[] = ['--abrufen']): void {
  if (process.env.GITHUB_ACTIONS === 'true' || schalter.some((s) => process.argv.includes(s))) return
  console.error(`Abgebrochen, nichts abgerufen: Dieses Skript liest fremde Seiten. Absichtlich starten mit "${aufruf}".`)
  process.exit(1)
}
