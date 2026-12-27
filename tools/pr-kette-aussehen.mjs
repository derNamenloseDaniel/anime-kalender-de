/**
 * Sollfassung des gemeinsamen Baus der Aussehen-Jobs (Issue 7874, 23.12.2026), Teil von `tools/pr-kette-pruefen.mjs`.
 * `aussehen-bau` baut einmal und legt `dist/` als Artefakt ab, jeder Teil der Matrix `aussehen` holt es. Ein eigener Bau neben dem Job `bau`, weil dieser mit
 * `VITE_NEWSLETTER_API` baut (Worker-Adresse in der Seite) und die Aussehen-Prüfungen seit jeher ohne sie messen.
 * Ein Teil, der das Artefakt nicht holt oder selbst baut, ist ein Verstoß. Entpackt wird mit `-m` (Zeit = jetzt): `tools/dist-frisch.mjs` hielte ein `dist/`, das
 * älter als der Checkout ist, für veraltet. Anbindung (`needs`, `if`) der Jobs: tools/pr-kette-schnellweg.mjs.
 */
import { isDeepStrictEqual } from 'node:util'
import { IF_AUSSEHEN, NEEDS_SCOPE } from './pr-kette-schnellweg.mjs'

const CHECKOUT = { uses: 'actions/checkout@v4', with: { 'fetch-depth': 2 } }
const ARTEFAKT = 'aussehen-dist'

export const SOLL_BAU = {
  name: 'PR-Aussehen – Bau',
  needs: NEEDS_SCOPE,
  if: IF_AUSSEHEN,
  'runs-on': 'ubuntu-latest',
  'timeout-minutes': 15,
  steps: [
    CHECKOUT,
    { uses: './.github/actions/kette-einrichten' },
    { run: 'npm run build' },
    { name: 'Bau packen', run: `tar -I 'gzip -1' -cf "$RUNNER_TEMP/dist.tar.gz" dist` },
    {
      name: 'Bau für die Aussehen-Teile ablegen',
      uses: 'actions/upload-artifact@v4',
      with: { name: ARTEFAKT, path: '${{ runner.temp }}/dist.tar.gz', 'compression-level': 0, 'if-no-files-found': 'error', overwrite: true, 'retention-days': 3 },
    },
  ],
}

/** Alle Schritte eines Aussehen-Teils. */
export const SOLL_SCHRITTE = [
  CHECKOUT,
  { uses: './.github/actions/kette-einrichten', with: { playwright: 'true' } },
  { name: 'Bau holen', uses: 'actions/download-artifact@v4', with: { name: ARTEFAKT, path: '${{ runner.temp }}/bau' } },
  { name: 'Bau entpacken', run: 'tar -xzmf "$RUNNER_TEMP/bau/dist.tar.gz"' },
  { name: 'Umfang der Bühne-Messung', id: 'umfang', if: 'matrix.scheibe', run: 'node tools/buehne-umfang.mjs HEAD^1 HEAD | tee -a "$GITHUB_OUTPUT"' },
  { env: { BUEHNE_MOCKUPS: '${{ steps.umfang.outputs.mockups }}', BUEHNE_SCHEIBE: '${{ matrix.scheibe || matrix.basisScheibe }}' }, run: '${{ matrix.befehl }}' },
]

/** Verstöße des Baujobs und der Schritte der Aussehen-Matrix gegen die Sollfassung. */
export function pruefeAussehen(jobs) {
  const fehler = []
  if (!isDeepStrictEqual(jobs['aussehen-bau'], SOLL_BAU)) fehler.push('Job "aussehen-bau" fehlt oder weicht von der Sollfassung in tools/pr-kette-aussehen.mjs ab')
  if (!isDeepStrictEqual(jobs.aussehen?.steps, SOLL_SCHRITTE)) fehler.push('Job "aussehen": Schritte weichen von der Sollfassung in tools/pr-kette-aussehen.mjs ab')
  return fehler
}
