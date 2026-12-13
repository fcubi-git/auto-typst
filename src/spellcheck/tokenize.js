// Consume non-markup spans without changing UTF-16 offsets used by Monaco.
export function words(source) {
  const tokens =
    /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|#(?:set|let|import|include)\b[^\n]*|#[-\w]+|@[-\w:]+|<[-\w:]+>|\$[^$]*(?:\$|$)|\x60[^\x60]*\x60|([\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*)/gu
  return [...source.matchAll(tokens)]
    .filter((m) => m[1])
    .map((m) => ({ word: m[1], offset: m.index }))
}
