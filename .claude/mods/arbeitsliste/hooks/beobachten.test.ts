import { test, expect } from 'claude-code/testing'

import { BEOBACHTEN_ORDNER, ladeBeobachten } from './beobachten'
import { beobachtenWelt, dateiWelt, zeilen, starte, PANE } from './testhilfe'

const W = 'W'
const inhalt: Record<string, string> = {
  'W/b-lighthouse.md': 'Vorspann\n\n# Lighthouse-Werte beobachten\n\n## Stand\n',
  'W/a-quota.md': '# Wochenkontingent im Blick\r\n\r\ntext\r\n# Zweite Überschrift\r\n',
  'W/c-ohne-titel.md': 'nur Text, keine Überschrift\n## Unterpunkt\n',
  'W/README.md': '# So funktioniert der Ordner\n',
}
const d = (namen: { name: string; kind: string }[]) => ({
  list: async () => namen,
  read: async (p: string) => inhalt[p] ?? Promise.reject(new Error('ENOENT')),
})

test('ladeBeobachten: Dateiname aufsteigend, README und Nicht-.md-Dateien und Ordner fehlen, Titel aus erster „# “-Überschrift, sonst Dateiname', async () => {
  const r = await ladeBeobachten(d([
    { name: 'c-ohne-titel.md', kind: 'file' },
    { name: 'README.md', kind: 'file' },
    { name: 'notiz.txt', kind: 'file' },
    { name: 'b-lighthouse.md', kind: 'file' },
    { name: 'unter.md', kind: 'dir' },
    { name: 'a-quota.md', kind: 'file' },
    { name: 'readme.MD', kind: 'file' },
  ]), W)
  expect(r).toEqual([
    { titel: 'Wochenkontingent im Blick', pfad: 'W/a-quota.md' },
    { titel: 'Lighthouse-Werte beobachten', pfad: 'W/b-lighthouse.md' },
    { titel: 'c-ohne-titel', pfad: 'W/c-ohne-titel.md' },
  ])
})

test('ladeBeobachten: leerer oder fehlender Ordner ergibt nichts; unlesbare Datei fällt auf den Dateinamen', async () => {
  expect(await ladeBeobachten(d([{ name: 'README.md', kind: 'file' }]), W)).toEqual([])
  expect(await ladeBeobachten({ list: () => Promise.reject(new Error('ENOENT')), read: d([]).read }, W)).toEqual([])
  expect(await ladeBeobachten(d([{ name: 'weg.md', kind: 'file' }]), W)).toEqual([{ titel: 'weg', pfad: 'W/weg.md' }])
})

async function pane($: any, on: any, gestartet: string[][] = []) {
  on('process.run', (_$: any, e: any) => { gestartet.push([...e.argv]); return { value: { exitCode: 0, stdout: '', stderr: '' } } as never })
  starte(on, null)
  beobachtenWelt.push('a-quota.md', 'README.md', 'b-lighthouse.md')
  dateiWelt['beobachten/a-quota.md'] = '# Wochenkontingent im Blick\n'
  dateiWelt['beobachten/b-lighthouse.md'] = '# Lighthouse-Werte\n'
  dateiWelt['beobachten/README.md'] = '# Ordner\n'
  await $.session.start({ cwd: 'C:/x', surface: 'terminal', isInteractive: true })
  return $.ui.mount({ ...PANE, surface: 'terminal' })
}

test('Pane: „Beobachten“ direkt unter „Jetzt“, offen, je Datei (ohne README) ein Knopf „↗ Titel“', async ($, on) => {
  const p = await pane($, on)
  const z = zeilen(await p.drawn())
  const i = z.findIndex(x => x.startsWith('▾ Beobachten'))
  expect(z[i]).toBe('▾ Beobachten 2')
  expect(z.slice(i + 1, i + 3)).toEqual(['  ↗ Wochenkontingent im Blick', '  ↗ Lighthouse-Werte'])
  expect(z.findIndex(x => x.includes('Jetzt'))).toBeLessThan(i)
  expect(z.join('\n')).not.toContain('Ordner')
  await p.unmount()
})

test('Pane: ein Druck öffnet die Datei im Explorer; Einklappen blendet die Knöpfe aus', async ($, on) => {
  const gestartet: string[][] = []
  const p = await pane($, on, gestartet)
  await p.press({ key: `beobachten:${BEOBACHTEN_ORDNER}/b-lighthouse.md` })
  await new Promise(r => setTimeout(r, 30))
  expect(gestartet.map(([prog, pfad]) => [prog, pfad!.replace(/\\/g, '/')])).toEqual([['explorer.exe', `${BEOBACHTEN_ORDNER}/b-lighthouse.md`]])
  await p.press({ key: 'bereich:beobachten' })
  expect(zeilen(await p.drawn()).some(x => x.includes('↗ Lighthouse-Werte'))).toBe(false)
  await p.unmount()
})

test('Pane: ohne Dateien (Ordner fehlt oder nur README) kein Bereich', async ($, on) => {
  starte(on, null)
  beobachtenWelt.push('README.md')
  await $.session.start({ cwd: 'C:/x', surface: 'terminal', isInteractive: true })
  const p = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(zeilen(await p.drawn()).join('\n')).not.toContain('Beobachten')
  await p.unmount()
})
