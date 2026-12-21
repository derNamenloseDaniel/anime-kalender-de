/**
 * Artefakt-Kette zwischen dem Bestandsbau (`bestand-bauen.yml`, lädt bei Rot `bau-eingaben-<run_id>` hoch) und dem Untersucher
 * (`claude-reparatur.yml`, lädt es nach `data/`): beide Enden müssen zusammenpassen, sonst fehlt dem Untersucher still der Cache.
 * Nur lesen: `artefaktVerstoesse` bekommt die beiden geparsten Workflows und nennt jeden Bruch als Text (leer = in Ordnung).
 * actions/upload-artifact@v4 legt die Dateien relativ zum gemeinsamen Elternordner aller Pfade ab; die Download-`path` muss genau er sein.
 */
export const ARTEFAKT_VORSATZ = 'bau-eingaben-'
/** Der rote Stand selbst (Kopie vor der Rücknahme, #7671); Quelle ist der Ordner, in den `bau_rot_sichern` kopiert. */
export const ROT_VORSATZ = 'bau-rot-'
export const ROT_QUELLE = '${{ runner.temp }}/bau-rot'
/** Alle Dateien direkt unter `data/`: dort schreiben die Schritte vor dem Bau (Zuordnung, Urteile, Meldungen). */
export const PFLICHT_MUSTER = ['data/*.json', 'data/*.yaml']
const UPLOAD = 'actions/upload-artifact'
const DOWNLOAD = 'actions/download-artifact'

function schritteMit(wf, aktion, vorsatz) {
  const treffer = []
  for (const job of Object.values(wf?.jobs ?? {})) {
    for (const s of job.steps ?? []) {
      if (String(s.uses ?? '').startsWith(`${aktion}@`) && String(s.with?.name ?? '').startsWith(vorsatz)) treffer.push(s)
    }
  }
  return treffer
}

/** Pfade eines Upload-Schritts: eine Zeile je Pfad, Ausschlüsse (`!…`) getrennt. */
export function uploadPfade(pfadText) {
  const zeilen = String(pfadText ?? '').split('\n').map((z) => z.trim()).filter(Boolean)
  return { ein: zeilen.filter((z) => !z.startsWith('!')), aus: zeilen.filter((z) => z.startsWith('!')).map((z) => z.slice(1)) }
}

/** Gemeinsamer Elternordner (ganze Pfadteile); eine Datei im Wurzelordner zählt als dessen Ordner. */
export function gemeinsamerOrdner(pfade) {
  const teile = pfade.map((p) => p.replace(/\/+$/, '').split('/').slice(0, -1))
  if (teile.length === 0) return ''
  const erster = teile[0]
  let n = 0
  while (n < erster.length && teile.every((t) => t[n] === erster[n])) n++
  return erster.slice(0, n).join('/')
}

export function artefaktVerstoesse(bauen, reparatur, commitData) {
  const fehler = []
  const hoch = schritteMit(bauen, UPLOAD, ARTEFAKT_VORSATZ)
  const runter = schritteMit(reparatur, DOWNLOAD, ARTEFAKT_VORSATZ)
  if (hoch.length !== 1) fehler.push(`bestand-bauen: ${hoch.length} Upload-Schritte mit Namen ${ARTEFAKT_VORSATZ}…, erwartet 1`)
  if (runter.length !== 1) fehler.push(`claude-reparatur: ${runter.length} Download-Schritte mit Namen ${ARTEFAKT_VORSATZ}…, erwartet 1`)
  if (fehler.length > 0) return fehler
  const [auf] = hoch
  const [ab] = runter
  if (auf.with.name !== `${ARTEFAKT_VORSATZ}\${{ github.run_id }}`) fehler.push(`Upload-Name ${auf.with.name} ist nicht ${ARTEFAKT_VORSATZ}\${{ github.run_id }}`)
  const lauf = '${{ github.event.workflow_run.id || inputs.lauf_id }}'
  if (ab.with.name !== `${ARTEFAKT_VORSATZ}${lauf}`) fehler.push(`Download-Name ${ab.with.name} nennt nicht den Bau-Lauf (${lauf})`)
  if (ab.with['run-id'] !== lauf) fehler.push(`Download-run-id ${ab.with['run-id']} ist nicht ${lauf}: ohne sie sucht der Download im eigenen Lauf`)
  const { ein, aus } = uploadPfade(auf.with.path)
  if (ein.length === 0) fehler.push('Upload ohne Pfade')
  const wurzel = gemeinsamerOrdner(ein)
  if (ab.with.path !== wurzel) fehler.push(`Download-path ${ab.with.path} ist nicht der gemeinsame Ordner der Upload-Pfade (${wurzel || 'Repo-Wurzel'})`)
  for (const a of aus) if (ein.every((p) => !a.startsWith(p))) fehler.push(`Ausschluss !${a} liegt unter keinem Upload-Pfad`)
  /* #7671 (21.12.2026): Eine Liste einzelner Dateien vergaß die Ausgaben der Schritte vor dem Bau; der rote Bau blieb unnachstellbar. */
  for (const muster of PFLICHT_MUSTER) if (!ein.includes(muster)) fehler.push(`Upload ohne ${muster}: Ausgaben der Schritte vor dem Bau fehlen dem Untersucher`)
  fehler.push(...rotVerstoesse(bauen, reparatur, commitData))
  return fehler
}

/** Zeilen (Nummern), die `name` als Aufruf tragen, nicht als Definition `name()`: allein oder mit Anhang wie `|| true`. */
function aufrufZeilen(text, name) {
  return String(text).split('\n').map((z, i) => [z.trim(), i]).filter(([z]) => z === name || z.startsWith(`${name} `)).map(([, i]) => i)
}

/**
 * #7671 (21.12.2026): `bau-rot-<run_id>` trägt den roten Stand; `bau-eingaben-` zeigt wegen `bau_lauf_zuruecknehmen` den Stand davor.
 * Verlangt beide Enden (Upload in bestand-bauen, Download in claude-reparatur, nicht über `data`) und in `commit-data.sh` die Kopie vor
 * der Rücknahme. `commitData` ist der Text von tools/commit-data.sh; ohne ihn entfällt nur die Reihenfolge.
 */
export function rotVerstoesse(bauen, reparatur, commitData) {
  const fehler = []
  const rotHoch = schritteMit(bauen, UPLOAD, ROT_VORSATZ)
  const rotRunter = schritteMit(reparatur, DOWNLOAD, ROT_VORSATZ)
  if (rotHoch.length !== 1) fehler.push(`bestand-bauen: ${rotHoch.length} Upload-Schritte mit Namen ${ROT_VORSATZ}…, erwartet 1`)
  if (rotRunter.length !== 1) fehler.push(`claude-reparatur: ${rotRunter.length} Download-Schritte mit Namen ${ROT_VORSATZ}…, erwartet 1`)
  if (rotHoch.length === 1) {
    const [rotAuf] = rotHoch
    if (rotAuf.with.name !== `${ROT_VORSATZ}\${{ github.run_id }}`) fehler.push(`Upload-Name ${rotAuf.with.name} ist nicht ${ROT_VORSATZ}\${{ github.run_id }}`)
    if (String(rotAuf.with.path ?? '').trim() !== ROT_QUELLE) fehler.push(`Upload-path ${rotAuf.with.path} ist nicht ${ROT_QUELLE} (dorthin kopiert commit-data.sh)`)
  }
  if (rotRunter.length === 1) {
    const [rotAb] = rotRunter
    const lauf = '${{ github.event.workflow_run.id || inputs.lauf_id }}'
    if (rotAb.with.name !== `${ROT_VORSATZ}${lauf}`) fehler.push(`Download-Name ${rotAb.with.name} nennt nicht den Bau-Lauf (${lauf})`)
    if (rotAb.with['run-id'] !== lauf) fehler.push(`Download-run-id ${rotAb.with['run-id']} ist nicht ${lauf}`)
    const ziel = String(rotAb.with.path ?? '').replace(/\/+$/, '')
    if (ziel === '' || ziel === '.' || ziel === 'data' || ziel.startsWith('data/')) fehler.push(`Download-path ${ziel || '(leer)'} läge über dem Stand vor dem Lauf (data/); eigener Ordner nötig`)
  }
  if (commitData !== undefined) {
    const kopie = aufrufZeilen(commitData, 'bau_rot_sichern')
    const rueck = aufrufZeilen(commitData, 'bau_lauf_zuruecknehmen')
    if (kopie.length !== 1) fehler.push(`commit-data.sh: ${kopie.length} Aufrufe von bau_rot_sichern, erwartet 1`)
    if (rueck.length !== 1) fehler.push(`commit-data.sh: ${rueck.length} Aufrufe von bau_lauf_zuruecknehmen, erwartet 1`)
    if (kopie.length === 1 && rueck.length === 1 && kopie[0] > rueck[0]) fehler.push('commit-data.sh: bau_rot_sichern steht hinter bau_lauf_zuruecknehmen; die Kopie zeigte den zurückgenommenen Stand')
  }
  return fehler
}
