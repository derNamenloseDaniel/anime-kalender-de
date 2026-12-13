/**
 * Einzelfälle für `tools/auftrag-reservierung.mjs` (Mutationsliste `tools/mutationen/auftrag-reservierung.json`). Ergänzt
 * `auftrag-reservierung.test.mjs` (Doppelgriff gegen den Proxy-Server) um die Entscheidungen, die dort nicht einzeln hängen: Grenzen von
 * Frist und Besitzer, Fehlerwege von Lesen und Git-Ausgabe, Aufbau von Commit und Push, eigene Sitzung nach Ablauf, Freigabe ohne Frist.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { echtesGit, freigeben, griff, lesen, verlaengern, zweigName } from './auftrag-reservierung.mjs'

const LEERER_BAUM = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'
const ZWEIG = zweigName('7')
const REF = `refs/heads/${ZWEIG}`
const T0 = new Date('2026-11-28T10:00:00.000Z')
const zeit = (min) => () => new Date(T0.getTime() + min * 60_000)
const wer = (sitzung, fristMin = 30) => ({ besitzer: `b-${sitzung}`, sitzung, fristMin })
assert.equal(ZWEIG, 'claude/auftrag-7')

/** Einfacher Server: ein Zweig, Aufrufprotokoll, Schalter für Fehler. `nachricht` setzt den Commit-Text der Spitze vor dem ersten Lesen. */
function server({ nachricht = null, pushAblehnen = false, lsCode = 0, fetchCode = 0, leer = null } = {}) {
  const s = { ref: nachricht === null ? null : 'start', commits: new Map(), log: [], n: 0 }
  if (nachricht !== null) s.commits.set('start', { parent: null, msg: nachricht })
  s.git = async (args) => {
    s.log.push(args)
    const [cmd] = args
    if (cmd === 'ls-remote') return lsCode ? { code: lsCode, out: 'kaputt' } : { code: 0, out: s.ref ? `${s.ref}\t${args[2]}` : '' }
    if (cmd === 'fetch') return { code: fetchCode, out: fetchCode ? 'kein Netz' : '' }
    if (cmd === 'rev-parse') return leer === 'rev-parse' ? { code: 0, out: '' } : { code: 0, out: s.ref }
    if (cmd === 'log') return leer === 'log' ? { code: 0, out: '' } : { code: 0, out: s.commits.get(args[3]).msg }
    if (cmd === 'commit-tree') {
      const sha = `neu${++s.n}`
      const p = args.indexOf('-p')
      s.commits.set(sha, { parent: p >= 0 ? args[p + 1] : null, msg: args[args.indexOf('-m') + 1] })
      return { code: 0, out: sha }
    }
    if (cmd === 'push') {
      if (!pushAblehnen) s.ref = args[3].split(':')[0]
      return { code: 0, out: pushAblehnen ? 'Everything up-to-date' : '' }
    }
    throw new Error(`unbekannt: ${args.join(' ')}`)
  }
  return s
}
const eintrag = (zustand, sitzung, bis) => JSON.stringify({ besitzer: `b-${sitzung}`, sitzung, nonce: 'x', zustand, bis })
const BIS_30 = new Date(T0.getTime() + 30 * 60_000).toISOString()

// echtesGit: Ausgabe ohne Zeilenumbruch, Fehlercode des Prozesses, Stderr in der Ausgabe, feste Kennung für Commits.
{
  const v = await echtesGit(['--version'])
  assert.equal(v.code, 0)
  assert.match(v.out, /^git version \S+$/, 'ohne Zeilenumbruch am Ende')
  assert.equal((await echtesGit(['config', 'user.name'])).out, 'auftrag-reservierung')
  assert.equal((await echtesGit(['config', 'user.email'])).out, 'auftrag@invalid')
  const leer = mkdtempSync(join(tmpdir(), 'auftrag-res-'))
  try {
    const f = await echtesGit(['-C', leer, 'rev-parse', '--git-dir'])
    assert.equal(f.code, 128, 'Exit-Code von git, nicht pauschal 1')
    assert.match(f.out, /not a git repository/, 'Stderr steht in der Ausgabe')
    assert.equal(f.out, f.out.trim(), 'auch die Fehlerausgabe ohne Zeilenumbruch am Ende')
  } finally {
    rmSync(leer, { recursive: true, force: true })
  }
}

// echtesGit zwingt Git auf LC_ALL=C: eine Attrappe `git` antwortet auf Deutsch, solange LC_ALL nicht C ist (so ist es ohne Locale-Paket prüfbar).
if (process.platform !== 'win32') {
  const echtes = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8', timeout: 30000 }).trim()
  const bin = mkdtempSync(join(tmpdir(), 'auftrag-res-bin-'))
  writeFileSync(join(bin, 'git'), `#!/bin/sh\nif [ "$LC_ALL" != "C" ] || [ -n "$LANGUAGE" ]; then echo "fatal: kein Git-Repository" >&2; exit 128; fi\nexec "${echtes}" "$@"\n`, { mode: 0o755 })
  const pfad = process.env.PATH
  process.env.PATH = `${bin}${delimiter}${pfad}`
  const leer = mkdtempSync(join(tmpdir(), 'auftrag-res-'))
  try {
    const f = await echtesGit(['-C', leer, 'rev-parse', '--git-dir'])
    assert.match(f.out, /not a git repository/, 'der Kindprozess läuft mit LC_ALL=C und leerem LANGUAGE')
  } finally {
    process.env.PATH = pfad
    rmSync(leer, { recursive: true, force: true })
    rmSync(bin, { recursive: true, force: true })
  }
}

// lesen: Fehlerwege werfen, leere Git-Ausgabe auch (sonst würde Text zur SHA).
await assert.rejects(lesen('7', { git: server({ lsCode: 2 }).git }), /ls-remote fehlgeschlagen: kaputt/)
await assert.rejects(lesen('7', { git: server({ nachricht: '{}', fetchCode: 1 }).git }), /fetch fehlgeschlagen: kein Netz/)
await assert.rejects(lesen('7', { git: server({ nachricht: '{}', leer: 'rev-parse' }).git }), /rev-parse fehlgeschlagen/)
await assert.rejects(lesen('7', { git: server({ nachricht: '{}', leer: 'log' }).git }), /log fehlgeschlagen/)
{
  const leerMitCode = async () => ({ code: 3, out: 'text' })
  await assert.rejects(lesen('7', { git: async (a) => (a[0] === 'ls-remote' ? { code: 0, out: 'x\ty' } : a[0] === 'fetch' ? { code: 0, out: '' } : leerMitCode()) }), /rev-parse fehlgeschlagen: text/, 'Exit ≠ 0 trotz Text wirft')
}

// lesen: Status je Spitze.
assert.deepEqual(await lesen('7', { git: server().git }), { zweig: ZWEIG, spitze: null, eintrag: null, status: 'neu' })
{
  const s = await lesen('7', { git: server({ nachricht: `${eintrag('griff', 'A', BIS_30)}\nzweite Zeile` }).git, jetzt: zeit(0) })
  assert.equal(s.status, 'belegt', 'nur die erste Zeile ist JSON')
  assert.equal(s.eintrag.sitzung, 'A')
  assert.equal(s.spitze, 'start')
}
assert.equal((await lesen('7', { git: server({ nachricht: '{"besitzer":"x"}' }).git })).status, 'unlesbar', 'JSON ohne zustand')
assert.equal((await lesen('7', { git: server({ nachricht: 'null' }).git })).status, 'unlesbar', 'JSON null stürzt nicht ab')
assert.equal((await lesen('7', { git: server({ nachricht: 'kein JSON' }).git })).eintrag, null)
assert.equal((await lesen('7', { git: server({ nachricht: eintrag('frei', 'A', BIS_30) }).git, jetzt: zeit(0) })).status, 'frei', 'frei gilt vor der Frist')
// Grenze: genau zur Frist ist abgelaufen, eine Millisekunde davor belegt.
const grenze = (ms) => () => new Date(T0.getTime() + 30 * 60_000 + ms)
assert.equal((await lesen('7', { git: server({ nachricht: eintrag('griff', 'A', BIS_30) }).git, jetzt: grenze(0) })).status, 'abgelaufen')
assert.equal((await lesen('7', { git: server({ nachricht: eintrag('griff', 'A', BIS_30) }).git, jetzt: grenze(-1) })).status, 'belegt')
assert.equal((await lesen('7', { git: server({ nachricht: eintrag('griff', 'A', BIS_30) }).git, jetzt: grenze(1) })).status, 'abgelaufen')

// griff auf neuen Zweig: Aufbau von Commit und Push, Eintrag mit fester Frist und eigener Nonce.
{
  const s = server()
  const r = await griff('7', wer('A'), { git: s.git, jetzt: zeit(0) })
  assert.deepEqual([r.gewonnen, r.grund, r.spitze], [true, 'griff', 'neu1'])
  const ct = s.log.find((a) => a[0] === 'commit-tree')
  assert.deepEqual(ct.slice(0, 2), ['commit-tree', LEERER_BAUM])
  assert.equal(ct.includes('-p'), false, 'neuer Zweig ohne Eltern')
  assert.deepEqual(s.log.find((a) => a[0] === 'push'), ['push', '-q', 'origin', `neu1:${REF}`])
  const e = JSON.parse(s.commits.get('neu1').msg)
  assert.deepEqual({ ...e, nonce: 0 }, { besitzer: 'b-A', sitzung: 'A', nonce: 0, zustand: 'griff', bis: BIS_30 })
  assert.match(e.nonce, /^[0-9a-f]{12}$/)
  // Zweiter Griff derselben Sitzung (belegt, aber eigene): wieder „griff“, als Kind der Spitze, neue Nonce.
  const r2 = await griff('7', wer('A'), { git: s.git, jetzt: zeit(5) })
  assert.deepEqual([r2.gewonnen, r2.grund], [true, 'griff'], 'eigene Sitzung darf erneut greifen')
  assert.equal(s.commits.get('neu2').parent, 'neu1')
  assert.notEqual(JSON.parse(s.commits.get('neu2').msg).nonce, e.nonce)
  // Fremde Sitzung vor Ablauf: belegt, kein weiterer Push.
  const pushes = () => s.log.filter((a) => a[0] === 'push').length
  const vorher = pushes()
  const c = await griff('7', wer('B'), { git: s.git, jetzt: zeit(6) })
  assert.deepEqual([c.gewonnen, c.grund, pushes()], [false, 'belegt', vorher])
}

// Ablauf: fremde Sitzung übernimmt, eigene Sitzung greift einfach wieder; nach Freigabe ist es ein normaler Griff.
{
  const abgelaufen = eintrag('griff', 'A', BIS_30)
  const fremd = await griff('7', wer('B'), { git: server({ nachricht: abgelaufen }).git, jetzt: zeit(30) })
  assert.deepEqual([fremd.gewonnen, fremd.grund], [true, 'uebernahme'])
  const eigen = await griff('7', wer('A'), { git: server({ nachricht: abgelaufen }).git, jetzt: zeit(30) })
  assert.deepEqual([eigen.gewonnen, eigen.grund], [true, 'griff'], 'eigener Ablauf ist keine Übernahme')
  const frei = await griff('7', wer('B'), { git: server({ nachricht: eintrag('frei', 'A', BIS_30) }).git, jetzt: zeit(1) })
  assert.deepEqual([frei.gewonnen, frei.grund], [true, 'griff'], 'nach Freigabe auch vor der alten Frist')
  const unlesbar = server({ nachricht: 'kein JSON' })
  const u = await griff('7', wer('A'), { git: unlesbar.git, jetzt: zeit(0) })
  assert.deepEqual([u.gewonnen, u.grund, unlesbar.log.some((a) => a[0] === 'push')], [false, 'unlesbar', false])
}

// Verlorenes Rennen: der Proxy quittiert still, die Remote-Spitze bleibt fremd.
{
  const g = await griff('7', wer('A'), { git: server({ pushAblehnen: true }).git, jetzt: zeit(0) })
  assert.deepEqual([g.gewonnen, g.grund], [false, 'verloren'])
  const v = await verlaengern('7', wer('A'), { git: server({ nachricht: eintrag('griff', 'A', BIS_30), pushAblehnen: true }).git, jetzt: zeit(1) })
  assert.deepEqual([v.gewonnen, v.grund], [false, 'verloren'])
}

// Herzschlag und Freigabe: nur der Besitzer; Zustand und Frist im neuen Eintrag.
{
  const noch = eintrag('griff', 'A', BIS_30)
  for (const [name, nachricht, w] of [
    ['kein Zweig', null, wer('A')],
    ['unlesbare Spitze', 'kein JSON', wer('A')],
    ['bereits frei (eigene Sitzung)', eintrag('frei', 'A', BIS_30), wer('A')],
    ['fremde Sitzung', noch, wer('B')],
  ]) {
    const s = server({ nachricht })
    const r = await verlaengern('7', w, { git: s.git, jetzt: zeit(1) })
    assert.deepEqual([name, r.gewonnen, r.grund, s.log.some((a) => a[0] === 'push')], [name, false, 'nicht-besitzer', false])
  }
  const s = server({ nachricht: eintrag('griff', 'A', BIS_30) })
  const v = await verlaengern('7', wer('A', 60), { git: s.git, jetzt: zeit(10) })
  assert.deepEqual([v.gewonnen, v.grund], [true, 'herzschlag'])
  const e = JSON.parse(s.commits.get(v.spitze).msg)
  assert.deepEqual([e.zustand, e.bis, s.commits.get(v.spitze).parent], ['herzschlag', new Date(T0.getTime() + 70 * 60_000).toISOString(), 'start'])
  // Eigener, schon abgelaufener Eintrag: der Besitzer darf noch verlängern.
  const alt = await verlaengern('7', wer('A'), { git: server({ nachricht: eintrag('griff', 'A', BIS_30) }).git, jetzt: zeit(45) })
  assert.deepEqual([alt.gewonnen, alt.grund], [true, 'herzschlag'])
  // Freigabe: Zustand frei, Frist = jetzt (fristMin 0, auch wenn wer eine Frist trägt).
  const f = server({ nachricht: eintrag('griff', 'A', BIS_30) })
  const fr = await freigeben('7', wer('A', 90), { git: f.git, jetzt: zeit(20) })
  assert.deepEqual([fr.gewonnen, fr.grund], [true, 'frei'])
  const fe = JSON.parse(f.commits.get(fr.spitze).msg)
  assert.deepEqual([fe.zustand, fe.bis], ['frei', new Date(T0.getTime() + 20 * 60_000).toISOString()])
  const fremdFrei = await freigeben('7', wer('B'), { git: server({ nachricht: noch }).git, jetzt: zeit(1) })
  assert.equal(fremdFrei.grund, 'nicht-besitzer')
}

console.log('auftrag-reservierung-faelle: ok')
