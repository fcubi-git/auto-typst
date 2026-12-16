// Use the compiler's parser, even for an incomplete document. This never
// evaluates the file or follows its imports.
export async function words(compiler, source) {
  if (!source) return []
  const mainFilePath = '/spellcheck.typ'
  const { tokenTypes, tokenModifiers } = await compiler.getSemanticTokenLegend()
  const math = 1 << tokenModifiers.indexOf('math')
  compiler.addSource(mainFilePath, source)
  try {
    const { data } = await compiler.getSemanticTokens({
      mainFilePath,
      offsetEncoding: 'utf-16',
    })
    return prose(source, data, tokenTypes, math)
  } finally {
    compiler.unmapShadow(mainFilePath)
  }
}

function prose(source, data, types, math) {
  const tokens = []
  const lines = [0]
  for (const match of source.matchAll(/\r\n?|\n/g))
    lines.push(match.index + match[0].length)

  // Join adjacent text spans first: Typst may split l'escola into three.
  let start = 0,
    end = 0
  function flush() {
    const pattern = /[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu
    for (const match of source.slice(start, end).matchAll(pattern))
      tokens.push({ word: match[0], offset: start + match.index })
  }

  // LSP delta-encoded positions use the same UTF-16 units as Monaco.
  let row = 0,
    column = 0,
    rawEnd = 0
  for (let i = 0; i < data.length; i += 5) {
    row += data[i]
    column = (data[i] ? 0 : column) + data[i + 1]
    const offset = lines[row] + column
    const length = data[i + 2]
    const type = types[data[i + 3]]
    // Raw blocks also emit nested text for the language and literal body.
    if (type === 'raw') rawEnd = Math.max(rawEnd, offset + length)
    if (type !== 'text' || offset < rawEnd || data[i + 4] & math) continue
    // typst.ts currently emits the context keyword as a standalone text token.
    if (
      length === 7 &&
      source.startsWith('context', offset) &&
      /[#:=({,]\s*$/.test(source.slice(0, offset))
    )
      continue
    if (offset !== end) {
      flush()
      start = offset
    }
    end = offset + length
  }
  flush()
  return tokens
}
