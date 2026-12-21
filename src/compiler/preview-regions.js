// typst.ts 0.7 emits a formatted syntax tree. Use only its node kinds and
// source coordinates. Never display the AST as HTML or evaluate its content.
function ranges(source, ast) {
  // Typst reports Unicode scalar columns. Monaco and JS use UTF-16 offsets.
  const starts = [0]
  for (const newline of source.matchAll(/\r\n?|\n/g))
    starts.push(newline.index + newline[0].length)
  const columns = new Map()
  function at(row, col) {
    const start = starts[row - 1]
    if (start === undefined) return -1
    if (!columns.has(row)) {
      const line = source.slice(start, starts[row])
      if (!/[\uD800-\uDBFF]/.test(line)) columns.set(row, null)
      else {
        const offsets = [start]
        for (const c of line) offsets.push(offsets.at(-1) + c.length)
        columns.set(row, offsets)
      }
    }
    const offsets = columns.get(row)
    return offsets ? offsets[col] : start + Number(col)
  }
  const result = []
  const parents = []
  let covered = 0
  for (const line of ast.split('\n')) {
    const match =
      /^( +)- s: <span [^>]+>([^<]*)<\/span> &lt;(\d+):(\d+)~(\d+):(\d+)&gt;/.exec(
        line,
      )
    if (!match) continue
    const [, indent, kind, r, c, r2, c2] = match
    const depth = indent.length / 2
    parents[depth] = kind
    const math = kind === 'Marked::Equation'
    if (!math && kind !== 'Marked::FuncCall') continue
    const start = at(r, c),
      end = at(r2, c2)
    if (!(start >= covered && end > start && end <= source.length)) continue
    const call = source.slice(start, end)
    if (math) {
      if (!call.startsWith('$') || !call.endsWith('$')) continue
    } else if (
      !/^(?:[\w-]+\.)*(?:figure|image|canvas|diagram|circuit|rect|circle|ellipse|polygon|line)[(\[]/.test(
        call,
      )
    )
      continue
    const markup = depth === 1 || parents[depth - 1] === 'Marked::Markup'
    const hash = source[start - 1] === '#'
    if (markup && !math && !hash) continue
    const offset = hash ? start - 1 : start
    // Keep an adjacent label attached to its original figure/equation.
    const label = markup
      ? source.slice(end).match(/^[ \t]*<[^<>\s]+>/)?.[0]
      : ''
    covered = end + (label?.length ?? 0)
    result.push({
      start: offset,
      stop: covered,
      markup,
      offset: math ? start + 1 : offset,
      end: math ? end - 1 : end,
    })
  }
  return result
}

// Produce a private, throwaway copy only for hit testing. Link annotations
// give us the bounds after layout, including nested/scaled and repeated items.
export async function markRegions(compiler, files) {
  const copy = new Map(files)
  const spans = []
  const id = 'autotypst:' + crypto.randomUUID() + '/'
  const temp = '/preview-regions.typ'
  const decoder = new TextDecoder()
  for (const [path, data] of files) {
    if (!path.endsWith('.typ')) continue
    const source = typeof data === 'string' ? data : decoder.decode(data)
    if (
      !/\$|\b(?:figure|image|canvas|diagram|circuit|rect|circle|ellipse|polygon|line)[(\[]/.test(
        source,
      )
    )
      continue
    let ast
    compiler.addSource(temp, source)
    try {
      ast = await compiler.getAst(temp)
    } finally {
      compiler.unmapShadow(temp)
    }
    let pos = 0,
      marked = ''
    for (const { start, stop, markup, offset, end } of ranges(source, ast)) {
      const url = JSON.stringify(id + spans.length)
      spans.push({ path, offset, end })
      const body = source.slice(start, stop)
      marked +=
        source.slice(pos, start) +
        (markup
          ? '#link(' + url + ')[' + body + ']'
          : 'link(' + url + ', ' + body + ')')
      pos = stop
    }
    if (pos) copy.set(path, marked + source.slice(pos))
  }
  return { copy, spans, id }
}
