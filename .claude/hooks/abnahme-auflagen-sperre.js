// PreToolUse(Bash): `gh pr comment <N>` mit Text „## Nachtrag (Abnahme Dirigent“ nur, wenn er jede Auflage des ersten
// Prüferurteils „ändern“ (Runde 1) als A<n> nennt. Warum: PR 6162 wurde gegen die Auflagen 1–4 von sieben abgenommen (06.12.2026);
// die Regel stand im Skill selbst-entscheiden-und-mergen, Text allein hielt nicht.
// Netzfehler, fehlendes gh, unlesbare Datei, kein erkennbarer PR: durchlassen, nie blockieren, wenn nicht geprüft werden kann.
const { execFileSync } = require('child_process')
const { readFileSync } = require('fs')
const { resolve } = require('path')
const REPO = 'derNamenloseDaniel/anime-kalender-de'

const ABNAHME_KOPF = /^## Nachtrag \(Abnahme Dirigent/
const URTEIL_KOPF = /^\s*\*\*Prüfer-Review\*\*\s+für/
const MIT_WERT = /^(-R|--repo|-b|--body|-F|--body-file)$/
const URTEIL_AENDERN = /Urteil:\s*\**\s*(aendern|ändern)/i
// Urteil ohne Modellaufruf (tools/pr-pruefer-mechanisch.mjs) ist keine Prüfrunde.
const MECHANISCH = /^<!-- pruefer-mechanisch: /m

/** Auflagennummern eines Prüferurteils: A-Kennungen, sonst die nummerierten Zeilen im Abschnitt Befunde (ohne Abschnitt: im ganzen Urteil). Rein. */
function auflagen(urteil) {
  const ids = [...urteil.matchAll(/\bA(\d+)\b/g)].map((m) => Number(m[1]))
  if (ids.length) return [...new Set(ids)].sort((a, b) => a - b)
  const zeilen = urteil.split('\n')
  const start = zeilen.findIndex((z) => /^\s*(#{1,6}\s*|\*\*)Befunde\b/i.test(z))
  let bereich = zeilen
  if (start >= 0) {
    const rest = zeilen.slice(start + 1)
    const ende = rest.findIndex((z) => /^\s*#{1,6}\s/.test(z) || /^\s*\*\*[^*]+\*\*\s*:?\s*$/.test(z))
    bereich = ende < 0 ? rest : rest.slice(0, ende)
  }
  const nummern = bereich.map((z) => /^\s*(\d+)\./.exec(z)).filter(Boolean).map((m) => Number(m[1]))
  return [...new Set(nummern)].sort((a, b) => a - b)
}

/** Das erste Prüferurteil „ändern“ (Runde 1) aus Kommentaren ({body, created_at}), sonst null. Rein. */
function ersteAendern(kommentare) {
  const urteile = kommentare.filter((k) => URTEIL_KOPF.test(k.body || '') && URTEIL_AENDERN.test(k.body) && !MECHANISCH.test(k.body))
  urteile.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
  return urteile[0] || null
}

/** Entscheidung über den Abnahme-Text gegen die Kommentare des PR; rein, ohne Netz. */
function entscheide(pr, text, kommentare) {
  if (!ABNAHME_KOPF.test(String(text).trimStart())) return { erlaubt: true }
  const urteil = ersteAendern(kommentare)
  if (!urteil) return { erlaubt: true }
  const soll = auflagen(urteil.body)
  const genannt = new Set([...String(text).matchAll(/\bA(\d+)\b/g)].map((m) => Number(m[1])))
  const fehlt = soll.filter((n) => !genannt.has(n))
  if (!fehlt.length) return { erlaubt: true }
  return {
    erlaubt: false,
    grund: `PR ${pr}: In der Abnahme fehlen ${fehlt.map((n) => `A${n}`).join(', ')} (das erste Prüferurteil „ändern“ nennt ${soll.length} Auflagen: ${soll.map((n) => `A${n}`).join(', ')}). `
      + 'Abgenommen wird gegen das Prüferprotokoll der Runde 1 (Skill selbst-entscheiden-und-mergen); jede Auflage einzeln mit ja/nein und Beleg.',
  }
}

/** Zerlegt den Anfang eines Befehls in Wörter (Anführungszeichen entfernt) bis zum ersten ungequoteten Trenner. */
function woerter(s) {
  const w = []
  let cur = null
  let q = null
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (q) {
      if (c === q) q = null
      else if (c === '\\' && q === '"' && i + 1 < s.length) cur += s[++i]
      else cur += c
    } else if (c === '"' || c === "'") { q = c; cur = cur ?? '' }
    else if (/\s/.test(c) && c !== '\n') { if (cur !== null) w.push(cur); cur = null }
    else if (c === '\n' || c === ';' || c === '&' || c === '|') break
    else cur = (cur ?? '') + c
  }
  if (cur !== null) w.push(cur)
  return w
}

/** `$(cat <<'EOF' … EOF)` auf den Text darin zurückführen. */
function ohneHeredoc(t) {
  const m = /^\$\(\s*cat\s+<<-?\s*['"]?(\w+)['"]?\n([\s\S]*?)\n\s*\1\s*\)?\s*$/.exec(t)
  return m ? m[2] : t
}

/** Alle `gh pr comment`-Aufrufe eines Befehls: {pr, repo, text}; text null, wenn nicht lesbar (stdin, Datei fehlt). */
function aufrufe(befehl, cwd = process.cwd(), lesen = (p) => readFileSync(p, 'utf8')) {
  const out = []
  const ab = /\bgh\s+pr\s+comment\b/g
  let m
  while ((m = ab.exec(befehl))) {
    const w = woerter(befehl.slice(m.index + m[0].length))
    let pr = null
    let repo = REPO
    let text = null
    for (let i = 0; i < w.length; i++) {
      const a = w[i]
      const wert = (lang, kurz) => {
        if (a === lang || a === kurz) return w[i + 1]
        if (a.startsWith(`${lang}=`)) return a.slice(lang.length + 1)
        if (kurz && a.startsWith(kurz) && a.length > 2 && !a.startsWith('--')) return a.slice(2)
        return undefined
      }
      const r = wert('--repo', '-R')
      const f = wert('--body-file', '-F')
      const b = wert('--body', '-b')
      if (r !== undefined && /^[\w.-]+\/[\w.-]+$/.test(r)) repo = r
      else if (f !== undefined) { try { text = lesen(resolve(cwd, f)) } catch { text = null } }
      else if (b !== undefined) text = ohneHeredoc(b)
      else if (/^\d+$/.test(a) && pr === null && !MIT_WERT.test(w[i - 1] || '')) pr = Number(a)
    }
    if (pr !== null) out.push({ pr, repo, text })
  }
  return out
}

function api(repo, pfad) {
  return JSON.parse(execFileSync('gh', ['api', '--paginate', '--slurp', `repos/${repo}/${pfad}`], { encoding: 'utf8', timeout: 20000 })).flat()
}

const NETZ = { kommentare: (repo, pr) => api(repo, `issues/${pr}/comments`) }

/** Grund für die Ablehnung oder null; `quelle` ersetzt das Netz im Test. */
function pruefe(input, quelle = NETZ) {
  if (input?.tool_name !== 'Bash') return null
  const befehl = String(input.tool_input?.command || '')
  try {
    for (const { pr, repo, text } of aufrufe(befehl, input.cwd || process.cwd())) {
      if (text === null || !ABNAHME_KOPF.test(text.trimStart())) continue
      const r = entscheide(pr, text, quelle.kommentare(repo, pr))
      if (!r.erlaubt) return r.grund
    }
  } catch (err) {
    process.stderr.write(`abnahme-auflagen-sperre: nicht geprüft (${String(err.message).split('\n')[0]})\n`)
  }
  return null
}

module.exports = { pruefe, entscheide, auflagen, ersteAendern, aufrufe }
