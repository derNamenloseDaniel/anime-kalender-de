/**
 * ESLint-Regel `pfad/datei-url-pathname`: `.pathname` einer `file:`-Adresse ist kein Dateipfad. Es bleibt prozentkodiert
 * (Leerzeichen, Umlaute) und beginnt unter Windows mit `/C:/`; das Lesen scheitert dann oder die Liste ist still leer.
 * Richtig: `fileURLToPath(url)` oder die Adresse direkt an `readFileSync(new URL(…))` geben.
 *
 * `file:`-Adresse heißt: `pathToFileURL(…)`, `new URL(x, import.meta.url)`, `new URL(import.meta.url)`, `new URL('file:…')`,
 * eine Adresse relativ zu einer solchen, und ein Name, dem irgendwo so ein Wert zugewiesen wird (auch Parameter-Vorgabe).
 * Dazu `x.pathname` in einem Zweig unter `x instanceof URL` (Pfad-Argument von `fs`).
 * Web-Adressen (`location.pathname`, `new URL(r.url).pathname`) zählen nicht.
 * Nicht erkannt: Adressen, die aus einem Import oder als Argument kommen.
 *
 * Läuft in eslint.stumm.config.js; tools/stumme-pfade.mjs wertet jeden Fund als Fehler (keine Ratsche).
 */
export const REGEL = 'pfad/datei-url-pathname'

const WEB = /^https?:/i

const istImportMetaUrl = (n) => n?.type === 'MemberExpression' && n.object.type === 'MetaProperty' && n.property.name === 'url'

/** Anfang einer festen Zeichenkette oder Vorlage, sonst `''`. */
const textAnfang = (n) => {
  if (n?.type === 'Literal' && typeof n.value === 'string') return n.value
  return n?.type === 'TemplateLiteral' ? n.quasis[0].value.raw : ''
}

const eigenschaft = (n) => (n.computed ? textAnfang(n.property) : n.property.name)

/** Klammern von TypeScript (`as`, `!`, `satisfies`) abstreifen. */
const kern = (n) => (n && /^TS(As|NonNull|Satisfies|TypeAssertion)/.test(n.type) ? kern(n.expression) : n)

function variable(quelle, knoten) {
  for (let s = quelle.getScope(knoten); s; s = s.upper) {
    const v = s.set.get(knoten.name)
    if (v) return v
  }
  return null
}

/** Ist `n` ein URL-Objekt mit Schema `file:`? `gesehen` bricht Zuweisungsketten im Kreis ab. */
function istDateiUrl(quelle, roh, gesehen = new Set()) {
  const n = kern(roh)
  if (!n) return false
  if (n.type === 'CallExpression') return (n.callee.name ?? n.callee.property?.name) === 'pathToFileURL'
  if (n.type === 'NewExpression') return istDateiUrlAufbau(quelle, n, gesehen)
  if (n.type === 'ConditionalExpression') return istDateiUrl(quelle, n.consequent, gesehen) || istDateiUrl(quelle, n.alternate, gesehen)
  if (n.type === 'LogicalExpression') return istDateiUrl(quelle, n.left, gesehen) || istDateiUrl(quelle, n.right, gesehen)
  if (n.type !== 'Identifier') return false
  const v = variable(quelle, n)
  if (!v || gesehen.has(v)) return false
  gesehen.add(v)
  return v.references.some((r) => r.writeExpr && istDateiUrl(quelle, r.writeExpr, gesehen))
}

/** `new URL(ziel, basis)`: `file:` durch das Ziel selbst oder, bei relativem Ziel, durch die Basis. */
function istDateiUrlAufbau(quelle, n, gesehen) {
  if (n.callee.name !== 'URL') return false
  const [ziel, basis] = n.arguments
  if (WEB.test(textAnfang(ziel))) return false
  const fileQuelle = (x) => istImportMetaUrl(x) || textAnfang(x).startsWith('file:') || istDateiUrl(quelle, x, gesehen)
  return fileQuelle(ziel) || (basis !== undefined && fileQuelle(basis))
}

/** Steht `knoten` (`x.pathname`) in einem Zweig, den `x instanceof URL` bewacht? */
function unterInstanceofUrl(quelle, knoten) {
  const name = knoten.object.type === 'Identifier' ? knoten.object.name : null
  if (!name) return false
  const prueft = (t) =>
    (t.type === 'BinaryExpression' && t.operator === 'instanceof' && t.left.name === name && t.right.name === 'URL') ||
    (t.type === 'LogicalExpression' && t.operator === '&&' && (prueft(t.left) || prueft(t.right)))
  for (let kind = knoten; kind.parent; kind = kind.parent) {
    const p = kind.parent
    if ((p.type === 'ConditionalExpression' || p.type === 'IfStatement') && p.consequent === kind && prueft(p.test)) return true
    if (p.type === 'LogicalExpression' && p.operator === '&&' && p.right === kind && prueft(p.left)) return true
  }
  return false
}

const MELDUNG = '.pathname einer file:-Adresse ist kein Dateipfad (unter Windows ungültig, Leerzeichen bleiben %20): fileURLToPath(…) nehmen oder die Adresse direkt lesen.'

const regel = {
  meta: { type: 'problem', schema: [], messages: { pfad: MELDUNG } },
  create(context) {
    const quelle = context.sourceCode
    const melde = (node) => context.report({ node, messageId: 'pfad' })
    const zerlegt = (muster, wert) => {
      if (muster.type !== 'ObjectPattern' || !istDateiUrl(quelle, wert)) return
      for (const p of muster.properties) if (p.type === 'Property' && p.key.name === 'pathname') melde(p)
    }
    return {
      MemberExpression(n) {
        if (eigenschaft(n) === 'pathname' && (istDateiUrl(quelle, n.object) || unterInstanceofUrl(quelle, n))) melde(n)
      },
      VariableDeclarator: (n) => zerlegt(n.id, n.init),
      AssignmentExpression: (n) => zerlegt(n.left, n.right),
    }
  },
}

export default { rules: { 'datei-url-pathname': regel } }
