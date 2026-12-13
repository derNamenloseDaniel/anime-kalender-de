import { test, expect } from 'claude-code/testing'

import { BERICHTE_ORDNER, berichtTitel, ladeBerichte } from './berichte'
import { berichteWelt, dateiWelt, zeilen, starte, PANE } from './testhilfe'

const W = 'W'
const inhalt: Record<string, string> = {
  'W/2026-12-13-token-diaet.md': 'Vorspann\n\n# Token-Diät: was sich ändert\n\n## Kurzfassung\n',
  'W/2026-12-13-wochenkontingent.md': '# Wochenkontingent\r\n\r\ntext\r\n# Zweite Überschrift\r\n',
  'W/2026-12-12-ohne-titel.md': 'nur Text, keine Überschrift\n## Unterpunkt\n',
}
const d = (namen: { name: string; kind: string }[]) => ({
  list: async () => namen,
  read: async (p: string) => inhalt[p] ?? Promise.reject(new Error('ENOENT')),
})

test('Titel: erste „# “-Überschrift, auch nach Vorspann und bei CRLF; „## “ zählt nicht; ohne Überschrift der Dateiname', () => {
  expect(berichtTitel(inhalt['W/2026-12-13-token-diaet.md']!, 'x.md')).toBe('Token-Diät: was sich ändert')
  expect(berichtTitel(inhalt['W/2026-12-13-wochenkontingent.md']!, 'x.md')).toBe('Wochenkontingent')
  expect(berichtTitel(inhalt['W/2026-12-12-ohne-titel.md']!, '2026-12-12-ohne-titel.md')).toBe('2026-12-12-ohne-titel')
  expect(berichtTitel('#kein Leerzeichen\n#  \n', 'a.MD')).toBe('a')
})

test('ladeBerichte: Dateiname absteigend (Neuestes zuerst), nur .md-Dateien, Pfad absolut', async () => {
  const r = await ladeBerichte(d([
    { name: '2026-12-12-ohne-titel.md', kind: 'file' },
    { name: 'notiz.txt', kind: 'file' },
    { name: '2026-12-13-wochenkontingent.md', kind: 'file' },
    { name: 'unter.md', kind: 'dir' },
    { name: '2026-12-13-token-diaet.md', kind: 'file' },
  ]), W)
  expect(r).toEqual([
    { titel: 'Wochenkontingent', pfad: 'W/2026-12-13-wochenkontingent.md' },
    { titel: 'Token-Diät: was sich ändert', pfad: 'W/2026-12-13-token-diaet.md' },
    { titel: '2026-12-12-ohne-titel', pfad: 'W/2026-12-12-ohne-titel.md' },
  ])
})

test('ladeBerichte: leerer oder fehlender Ordner ergibt nichts; unlesbare Datei fällt auf den Dateinamen', async () => {
  expect(await ladeBerichte(d([]), W)).toEqual([])
  expect(await ladeBerichte({ list: () => Promise.reject(new Error('ENOENT')), read: d([]).read }, W)).toEqual([])
  expect(await ladeBerichte(d([{ name: '2026-01-01-weg.md', kind: 'file' }]), W)).toEqual([{ titel: '2026-01-01-weg', pfad: 'W/2026-01-01-weg.md' }])
})

async function pane($: any, on: any, gestartet: string[][] = []) {
  on('process.run', (_$: any, e: any) => { gestartet.push([...e.argv]); return { value: { exitCode: 0, stdout: '', stderr: '' } } as never })
  starte(on, null)
  berichteWelt.push('2026-12-13-token-diaet.md', '2026-12-13-wochenkontingent.md')
  dateiWelt['berichte/zum-lesen/2026-12-13-token-diaet.md'] = '# Token-Diät\n'
  dateiWelt['berichte/zum-lesen/2026-12-13-wochenkontingent.md'] = '# Wochenkontingent\n'
  await $.session.start({ cwd: 'C:/x', surface: 'terminal', isInteractive: true })
  return $.ui.mount({ ...PANE, surface: 'terminal' })
}

test('Pane: „Berichte“ direkt unter „Jetzt“, je Datei ein Knopf „↗ Titel“, Neuestes (Dateiname absteigend) zuerst', async ($, on) => {
  const p = await pane($, on)
  const z = zeilen(await p.drawn())
  const i = z.findIndex(x => x.startsWith('▾ Berichte'))
  expect(z[i]).toBe('▾ Berichte 2')
  expect(z.slice(i + 1, i + 3)).toEqual(['  ↗ Wochenkontingent', '  ↗ Token-Diät'])
  expect(z.findIndex(x => x.includes('Jetzt'))).toBeLessThan(i)
  await p.unmount()
})

test('Pane: ein Druck öffnet die Datei im Explorer; Einklappen blendet die Knöpfe aus', async ($, on) => {
  const gestartet: string[][] = []
  const p = await pane($, on, gestartet)
  await p.press({ key: `bericht:${BERICHTE_ORDNER}/2026-12-13-token-diaet.md` })
  await new Promise(r => setTimeout(r, 30))
  expect(gestartet.map(([prog, pfad]) => [prog, pfad!.replace(/\\/g, '/')])).toEqual([['explorer.exe', `${BERICHTE_ORDNER}/2026-12-13-token-diaet.md`]])
  await p.press({ key: 'bereich:berichte' })
  expect(zeilen(await p.drawn()).some(x => x.includes('↗ Token-Diät'))).toBe(false)
  await p.unmount()
})

test('Pane: ohne Berichte kein Bereich', async ($, on) => {
  starte(on, null)
  await $.session.start({ cwd: 'C:/x', surface: 'terminal', isInteractive: true })
  const p = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(zeilen(await p.drawn()).join('\n')).not.toContain('Berichte')
  await p.unmount()
})
