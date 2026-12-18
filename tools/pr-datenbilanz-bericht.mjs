/** Berichtstext der Datenbilanz (Job-Summary und PR-Kommentar): höchstens 30 Tabellenzeilen, offene zuerst, dazu eine Summenzeile. */
export const KOMMENTAR_MARKE = '<!-- pr-datenbilanz -->'
export const MAX_ZEILEN = 30
const ARTEN = ['termin', 'weg', 'sprache', 'titel']
const zelle = (rec, art) => (rec.arten[art] ? `${rec.arten[art].richtung}${rec.grund[art] ? '' : ' ⚠'}` : '')

/** Tabelle und Summe aus dem Urteil von `erklaere`; `basisArt` sagt, gegen welche Basis gemessen wurde. */
export function berichtText({ zeilen, sammel, frachtSammel = [], rest }, { basisArt = 'Basis', frachtZeilen = [] } = {}) {
  const kopf = [KOMMENTAR_MARKE, `## Datenbilanz gegen die Basis (${basisArt})`, '', ...(frachtZeilen.length ? [...frachtZeilen, ''] : [])]
  if (zeilen.length === 0) return [...kopf, 'Keine Änderung an Terminen, Wegen, Sprache oder Titeln — nichts zu erklären.', ''].join('\n')
  const sortiert = [...zeilen].sort((a, b) => b.offen.length - a.offen.length || a.id - b.id)
  const zeigen = sortiert.slice(0, MAX_ZEILEN)
  const tabelle = [
    '| Kennung | Titel | termin | weg | sprache | titel | Erklärt durch |',
    '|---|---|---|---|---|---|---|',
    ...zeigen.map((z) => {
      const gruende = [...new Set(Object.values(z.grund))].join(', ') || '**offen**'
      return `| ${z.id} | ${z.slug ?? '?'} | ${ARTEN.map((a) => zelle(z, a)).join(' | ')} | ${z.offen.length ? `**offen: ${z.offen.join(', ')}**` : gruende} |`
    }),
  ]
  const je = ARTEN.map((a) => `${a} ${zeilen.filter((z) => z.arten[a]).length}`).join(', ')
  const summe = `**Summe:** ${zeilen.length} geänderte Titel (${je}); erklärt ${zeilen.length - rest}, **unerklärt ${rest}**.${zeilen.length > zeigen.length ? ` Gezeigt: die ersten ${zeigen.length}.` : ''}`
  const sammelZeilen = sammel.map((s) => `- „${s.zeile}“: ${s.passt ? 'passt zur Messung' : `passt NICHT (gemessen ${s.gemessen}, davon offen ${s.offen})`}`)
  const frachtZ = frachtSammel.map((g) => `- Sammelzeilen der Unter-PRs (${g.art}${g.richtung ? ` ${g.richtung}` : ''}): ${g.zeilen} Zeile${g.zeilen === 1 ? '' : 'n'} aus ${g.prs.length} Unter-PR${g.prs.length === 1 ? '' : 's'} (${g.prs.map((n) => `PR ${n}`).join(', ')}), Summe ${g.summe}, gemessen ${g.gemessen}, davon offen ${g.offen}: ${g.passt ? 'passt' : 'passt NICHT'}`)
  const hinweis = rest > 0
    ? ['', '🔴 Jede Bilanzzeile gehört mit Begründung in den PR-Text: Kennung, Slug oder Titel nennen, die Handdatei ändern, die sie nennt, oder eine Sammelzeile „Bilanz: N Titel verlieren Händler-Weg“ (Zahl und Art wie gemessen).']
    : ['', '🟢 Jede Änderung ist erklärt.']
  return [...kopf, ...tabelle, '', summe, ...(sammelZeilen.length ? ['', ...sammelZeilen] : []), ...(frachtZ.length ? ['', ...frachtZ] : []), ...hinweis, ''].join('\n')
}
