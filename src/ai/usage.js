import { t } from '../i18n.js'

const count = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : undefined)

// Streaming events contain cumulative snapshots. Keep only reported counts.
export function recordUsage(trace, data) {
  const u = data?.usage ?? data?.usageMetadata
  if (!trace || !u) return
  const usage = (trace.usage ??= {})
  let input = count(u.prompt_tokens ?? u.promptTokenCount ?? u.input_tokens)
  // Anthropic reports uncached input separately from reads and writes.
  if (
    input !== undefined &&
    u.input_tokens !== undefined &&
    u.prompt_tokens === undefined
  )
    input +=
      (count(u.cache_read_input_tokens) ?? 0) +
      (count(u.cache_creation_input_tokens) ?? 0)
  usage.input = count(input) ?? usage.input
  usage.output =
    count(u.completion_tokens ?? u.candidatesTokenCount ?? u.output_tokens) ??
    usage.output
  usage.cached =
    count(
      u.prompt_cache_hit_tokens ??
        u.prompt_tokens_details?.cached_tokens ??
        u.input_tokens_details?.cached_tokens ??
        u.cachedContentTokenCount ??
        u.cache_read_input_tokens,
    ) ?? usage.cached
}

export function formatUsage({ input, output, cached } = {}) {
  const share =
    input && cached <= input
      ? ' (' + Math.round((100 * cached) / input) + ' %)'
      : ''
  return [
    input !== undefined && t('Tokens de entrada') + ' ' + input,
    output !== undefined && t('Tokens de salida') + ' ' + output,
    cached !== undefined && t('Tokens de caché') + ' ' + cached + share,
  ]
    .filter(Boolean)
    .join(' · ')
}
