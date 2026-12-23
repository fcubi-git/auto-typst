import { diffArrays } from 'diff'

// Text runs are taken from the SVG before its foreignObjects are discarded.
// This is a text alignment, not a source map for macro-generated geometry.
function resolve(parent, target) {
  const parts = target.startsWith('/') ? [] : parent.split('/').slice(0, -1)
  for (const part of target.split('/')) {
    if (part === '..') {
      if (!parts.length) return
      parts.pop()
    } else if (part && part !== '.') parts.push(part)
  }
  return parts.join('/')
}

function flatten(entry, read) {
  const words = []
  const stack = new Set()
  let budget = 10000
  function visit(path) {
    if (--budget < 0 || !path || stack.has(path) || stack.size >= 100) return
    const text = read(path)
    if (!text) return
    stack.add(path)
    // Keep literal includes in reading order, including repeated chapters.
    const re =
      /\/\/[^\n]*|\/\*[\s\S]*?\*\/|`{3}[\s\S]*?`{3}|`[^`\n]*`|#include\s+"([^"]+)"|#[\p{L}_][\p{L}\p{N}_.-]*|([\p{L}\p{M}\p{N}]+)/gu
    for (const m of text.matchAll(re)) {
      if (words.length >= 250000) break
      if (m[1]) visit(resolve(path, m[1]))
      else if (m[2] || m[0].startsWith('`')) {
        for (const token of m[0].matchAll(/[\p{L}\p{M}\p{N}]+/gu))
          words.push({ path, offset: m.index + token.index, word: token[0] })
      }
    }
    stack.delete(path)
  }
  visit(entry)
  return words
}

export function previewMap(entry, read, runs) {
  const source = flatten(entry, read)
  const rendered = []
  for (const { node, text } of runs) {
    for (const token of text.matchAll(/[\p{L}\p{M}\p{N}]+/gu))
      rendered.push({
        node,
        word: token[0],
        fraction: (token.index + token[0].length / 2) / text.length,
      })
  }
  const key = ({ word }) => word.normalize('NFKC').toLowerCase()
  const a = source.map(key),
    b = rendered.map(key)
  const byNode = new Map(),
    byPath = new Map()
  function link(i, j) {
    const { path, offset, word } = source[i]
    const { node, fraction } = rendered[j]
    const match = { path, offset, end: offset + word.length, node, fraction }
    if (!byNode.has(node)) byNode.set(node, [])
    if (!byPath.has(path)) byPath.set(path, [])
    byNode.get(node).push(match)
    byPath.get(path).push(match)
  }
  const changes = diffArrays(a, b, { timeout: 60, maxEditLength: 1200 })
  if (changes) {
    let i = 0,
      j = 0
    for (const change of changes) {
      if (change.added) j += change.count
      else if (change.removed) i += change.count
      else for (let n = 0; n < change.count; n++) link(i++, j++)
    }
  } else {
    // Bound comparison cost in long documents with many non-printing commands.
    const index = new Map()
    for (let i = 0; i < a.length; i++) {
      if (!index.has(a[i])) index.set(a[i], [])
      index.get(a[i]).push(i)
    }
    let next = 0
    for (let j = 0; j < b.length; j++) {
      const options = index.get(b[j])
      if (!options) continue
      let lo = 0,
        hi = options.length
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (options[mid] < next) lo = mid + 1
        else hi = mid
      }
      const i = options[lo]
      if (
        i != null &&
        (i - next < 32 || (j + 1 < b.length && a[i + 1] === b[j + 1]))
      ) {
        link(i, j)
        next = i + 1
      }
    }
  }
  return {
    atText(node, fraction) {
      return byNode
        .get(node)
        ?.reduce((best, item) =>
          Math.abs(item.fraction - fraction) <
          Math.abs(best.fraction - fraction)
            ? item
            : best,
        )
    },
    atCursor(path, offset, start, end) {
      const distance = (item) =>
        Math.max(0, offset - item.end, item.offset - offset)
      let best
      for (const item of byPath.get(path) ?? []) {
        if (item.offset < start || item.offset >= end) continue
        if (!best || distance(item) < distance(best)) best = item
      }
      return best
    },
  }
}
